import type { Request, Response, NextFunction } from 'express';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { sellers, users } from '../db/schema.ts';

const ADMIN_EMAILS = new Set([
  'mohammedzohaibroomi@gmail.com',
  'salar.rehman@musclemafia.in',
]);

export interface AuthenticatedDbUser {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  phone: string;
  role: string;
}

export interface AuthRequest extends Request {
  dbUser?: AuthenticatedDbUser;
  firebaseUid?: string;
}

async function upsertUserFromToken(uid: string, email: string, name?: string): Promise<AuthenticatedDbUser> {
  const normalizedEmail = email.toLowerCase();
  const isDefaultAdmin = ADMIN_EMAILS.has(normalizedEmail);
  const displayName = (name && name.trim()) || normalizedEmail.split('@')[0] || 'Member';

  try {
    const existing = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (existing.length > 0) {
      const current = existing[0];
      if (isDefaultAdmin && current.role !== 'admin') {
        const updated = await db
          .update(users)
          .set({ role: 'admin', email: normalizedEmail })
          .where(eq(users.id, current.id))
          .returning();
        return {
          id: updated[0].id,
          uid: updated[0].uid,
          email: updated[0].email,
          fullName: updated[0].fullName,
          phone: updated[0].phone || '',
          role: updated[0].role,
        };
      }
      return {
        id: current.id,
        uid: current.uid,
        email: current.email,
        fullName: current.fullName,
        phone: current.phone || '',
        role: current.role,
      };
    }

    const inserted = await db
      .insert(users)
      .values({
        uid,
        email: normalizedEmail,
        fullName: displayName,
        phone: '',
        role: isDefaultAdmin ? 'admin' : 'customer',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email: normalizedEmail },
      })
      .returning();

    return {
      id: inserted[0].id,
      uid: inserted[0].uid,
      email: inserted[0].email,
      fullName: inserted[0].fullName,
      phone: inserted[0].phone || '',
      role: inserted[0].role,
    };
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Authentication profile sync failed.', { cause: error });
  }
}

export async function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return res.status(401).json({ error: 'Missing authentication token.' });
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.firebaseUid = decoded.uid;
    req.dbUser = await upsertUserFromToken(
      decoded.uid,
      decoded.email || `${decoded.uid}@musclemafia.local`,
      decoded.name
    );
    return next();
  } catch (error) {
    console.error('Token verification error:', error);
    return res.status(401).json({ error: 'Invalid or expired authentication session.' });
  }
}

export async function optionalAuth(req: AuthRequest, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return next();

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.firebaseUid = decoded.uid;
    req.dbUser = await upsertUserFromToken(
      decoded.uid,
      decoded.email || `${decoded.uid}@musclemafia.local`,
      decoded.name
    );
  } catch {
    // Ignore invalid optional tokens on public routes
  }
  return next();
}

export function requireAdmin(req: AuthRequest, res: Response, next: NextFunction) {
  if (!req.dbUser) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  if (req.dbUser.role !== 'admin') {
    return res.status(403).json({ error: 'Admin privileges required for this action.' });
  }
  return next();
}

export async function requireApprovedSeller(req: AuthRequest, res: Response, next: NextFunction) {
  if (!req.dbUser) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  try {
    const [seller] = await db
      .select()
      .from(sellers)
      .where(eq(sellers.userId, req.dbUser.id))
      .limit(1);
    if (!seller) {
      return res.status(403).json({ error: 'Seller profile not found. Complete seller registration first.' });
    }
    if (seller.status !== 'approved') {
      return res.status(403).json({
        error: `Seller account status is "${seller.status}". Admin verification approval is required to manage inventory.`,
      });
    }
    (req as AuthRequest & { sellerRecord?: typeof seller }).sellerRecord = seller;
    return next();
  } catch (error) {
    console.error('Seller lookup failed:', error);
    return res.status(500).json({ error: 'Unable to verify seller account.' });
  }
}
