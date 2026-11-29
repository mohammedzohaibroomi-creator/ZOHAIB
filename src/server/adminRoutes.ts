import { Router } from 'express';
import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import { desc, eq, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  banners,
  categories,
  inventoryLogs,
  offers,
  orderItems,
  orders,
  paymentTransactions,
  products,
  sellers,
  storeSettings,
  supportMessages,
  users,
} from '../db/schema.ts';
import { ensureSeeded } from '../db/seed.ts';
import { requireAdmin, requireAuth, type AuthRequest } from '../middleware/auth.ts';
import {
  closeRazorpayQr,
  generateQrDataUrl,
  getGatewayEnvStatus,
  refundRazorpayPayment,
} from '../lib/payments.ts';
import {
  autoExpireTransactionIfPast,
  enrichProducts,
  getStoreSettings,
  isSafeMediaUrl,
  restockOrderInventoryIfDeducted,
  serializeTransaction,
  slugify,
} from './marketplaceHelpers.ts';

export const adminRouter = Router();

const UPLOADS_DIR = path.resolve(process.cwd(), 'public', 'assets', 'uploads');

function escapeCsvCell(val: unknown): string {
  let str = String(val ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

adminRouter.use('/api/admin', requireAuth, requireAdmin);

adminRouter.get('/api/admin/overview', async (_req, res) => {
  try {
    await ensureSeeded();
    const [
      allUsers,
      allSellers,
      allCategories,
      allProductsRaw,
      allOrders,
      allOrderItems,
      allTxsRaw,
      allInvLogs,
      allOffers,
      allBanners,
      allSupport,
      settings,
    ] = await Promise.all([
      db.select().from(users).orderBy(desc(users.createdAt)),
      db.select().from(sellers).orderBy(desc(sellers.createdAt)),
      db.select().from(categories).orderBy(categories.displayOrder),
      db.select().from(products).orderBy(desc(products.createdAt)),
      db.select().from(orders).orderBy(desc(orders.createdAt)),
      db.select().from(orderItems),
      db.select().from(paymentTransactions).orderBy(desc(paymentTransactions.createdAt)),
      db.select().from(inventoryLogs).orderBy(desc(inventoryLogs.createdAt)).limit(100),
      db.select().from(offers).orderBy(desc(offers.createdAt)),
      db.select().from(banners).orderBy(banners.displayOrder),
      db.select().from(supportMessages).orderBy(desc(supportMessages.createdAt)),
      getStoreSettings(),
    ]);

    // Auto-expire any overdue pending QR transactions before reporting
    const allTxs = await Promise.all(allTxsRaw.map((t) => autoExpireTransactionIfPast(t)));

    const enrichedProducts = await enrichProducts(allProductsRaw);
    const prodMap = new Map(enrichedProducts.map((p) => [p.id, p]));
    const userMap = new Map(allUsers.map((u) => [u.id, u]));

    const itemsByOrder = new Map<number, typeof allOrderItems>();
    for (const item of allOrderItems) {
      const list = itemsByOrder.get(item.orderId) || [];
      list.push(item);
      itemsByOrder.set(item.orderId, list);
    }

    const txByOrder = new Map(allTxs.map((t) => [t.orderId, serializeTransaction(t, userMap)]));

    const customerOrderStats = new Map<number, { count: number; spent: number }>();
    for (const o of allOrders) {
      const cur = customerOrderStats.get(o.userId) || { count: 0, spent: 0 };
      cur.count += 1;
      if (o.status !== 'cancelled') cur.spent += o.totalAmount;
      customerOrderStats.set(o.userId, cur);
    }

    const totalRevenue = allOrders
      .filter((o) => o.status !== 'cancelled' && (o.paymentStatus === 'paid' || o.paymentMethod === 'cod'))
      .reduce((sum, o) => sum + o.totalAmount, 0);
    const totalCommissions = allOrderItems.reduce((sum, i) => sum + i.commissionAmount, 0);

    // Build 7-day sales analytics series
    const dayBuckets = new Map<string, { date: string; revenue: number; orders: number }>();
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
      dayBuckets.set(key, { date: label, revenue: 0, orders: 0 });
    }
    for (const o of allOrders) {
      if (o.status === 'cancelled') continue;
      const key = o.createdAt.toISOString().slice(0, 10);
      const bucket = dayBuckets.get(key);
      if (bucket) {
        bucket.orders += 1;
        bucket.revenue += o.totalAmount;
      }
    }

    // Category catalog & sales breakdown
    const catSalesMap = new Map<string, { category: string; products: number; stock: number; revenue: number }>();
    for (const c of allCategories) {
      catSalesMap.set(c.name, { category: c.name, products: 0, stock: 0, revenue: 0 });
    }
    for (const p of enrichedProducts) {
      const name = p.categoryName || 'Supplements';
      const entry = catSalesMap.get(name) || { category: name, products: 0, stock: 0, revenue: 0 };
      entry.products += 1;
      entry.stock += p.stock;
      catSalesMap.set(name, entry);
    }
    for (const line of allOrderItems) {
      const p = prodMap.get(line.productId);
      const name = p?.categoryName || 'Supplements';
      const entry = catSalesMap.get(name);
      if (entry) entry.revenue += line.unitPrice * line.quantity;
    }

    const pendingPayments = allTxs.filter((t) => t.status === 'pending' || t.status === 'processing').length;
    const completedPayments = allTxs.filter((t) => t.status === 'paid').length;
    const failedPayments = allTxs.filter((t) => t.status === 'failed' || t.status === 'expired').length;
    const refundedPayments = allTxs.filter((t) => t.status === 'refunded').length;

    const lowStockProducts = enrichedProducts.filter((p) => p.stock > 0 && p.stock <= 10).length;
    const outOfStockProducts = enrichedProducts.filter((p) => p.stock === 0).length;

    res.json({
      metrics: {
        totalCustomers: allUsers.filter((u) => u.role === 'customer').length,
        totalUsers: allUsers.length,
        totalSellers: allSellers.length,
        pendingSellers: allSellers.filter((s) => s.status === 'pending').length,
        approvedSellers: allSellers.filter((s) => s.status === 'approved').length,
        totalProducts: enrichedProducts.length,
        activeProducts: enrichedProducts.filter((p) => p.isActive).length,
        lowStockProducts,
        outOfStockProducts,
        totalOrders: allOrders.length,
        totalRevenue,
        totalCommissions,
        pendingPayments,
        completedPayments,
        failedPayments,
        refundedPayments,
        openSupportTickets: allSupport.filter((s) => s.status === 'open').length,
      },
      analytics: {
        revenueByDay: Array.from(dayBuckets.values()),
        byCategory: Array.from(catSalesMap.values()),
      },
      gatewayStatus: getGatewayEnvStatus(),
      storeSettings: {
        ...settings,
        updatedAt: settings.updatedAt.toISOString(),
      },
      customers: allUsers.map((u) => ({
        ...u,
        createdAt: u.createdAt.toISOString(),
        orderCount: customerOrderStats.get(u.id)?.count || 0,
        totalSpent: customerOrderStats.get(u.id)?.spent || 0,
      })),
      sellers: allSellers.map((s) => ({
        ...s,
        createdAt: s.createdAt.toISOString(),
        productCount: enrichedProducts.filter((p) => p.sellerId === s.id).length,
      })),
      categories: allCategories,
      products: enrichedProducts,
      orders: allOrders.map((o) => ({
        ...o,
        shippingAddress: JSON.parse(o.shippingAddressJson),
        createdAt: o.createdAt.toISOString(),
        customerEmail: userMap.get(o.userId)?.email || '',
        customerName: userMap.get(o.userId)?.fullName || '',
        items: (itemsByOrder.get(o.id) || []).map((it) => ({
          ...it,
          productImage: prodMap.get(it.productId)?.imageUrl || '',
        })),
        transaction: txByOrder.get(o.id) || null,
      })),
      transactions: allTxs.map((t) => serializeTransaction(t, userMap)),
      inventoryLogs: allInvLogs.map((l) => ({
        ...l,
        productName: prodMap.get(l.productId)?.name || `Product #${l.productId}`,
        productSku: prodMap.get(l.productId)?.sku || '',
        createdAt: l.createdAt.toISOString(),
      })),
      offers: allOffers,
      banners: allBanners,
      supportMessages: allSupport.map((m) => ({ ...m, createdAt: m.createdAt.toISOString() })),
    });
  } catch (error) {
    console.error('Admin overview failed:', error);
    res.status(500).json({ error: 'Unable to load admin console data.' });
  }
});

// Secure image upload for products & store logo
adminRouter.post('/api/admin/upload-image', async (req, res) => {
  try {
    const dataUrl = String(req.body?.dataUrl || '');
    const match = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      return res.status(400).json({ error: 'Only JPEG, PNG, and WEBP image uploads are allowed.' });
    }
    const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.byteLength > 3 * 1024 * 1024) {
      return res.status(400).json({ error: 'Image file size must be under 3 MB.' });
    }

    await fs.mkdir(UPLOADS_DIR, { recursive: true });
    const fileName = `mm_${Date.now()}_${crypto.randomBytes(6).toString('hex')}.${ext}`;
    const targetPath = path.resolve(UPLOADS_DIR, fileName);
    if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
      return res.status(400).json({ error: 'Invalid upload destination.' });
    }
    await fs.writeFile(targetPath, buffer);
    res.status(201).json({ url: `/assets/uploads/${fileName}` });
  } catch (error) {
    console.error('Admin image upload failed:', error);
    res.status(500).json({ error: 'Failed to upload image.' });
  }
});

// Admin full Product CRUD + Product QR
adminRouter.post('/api/admin/products', async (req: AuthRequest, res) => {
  try {
    const body = req.body || {};
    const {
      sellerId,
      categoryId,
      sku,
      name,
      brand,
      description,
      mrp,
      discountPrice,
      flavors,
      sizes,
      stock,
      imageUrl,
      batchNumber,
      expiryDate,
      manufacturer,
      distributor,
      authenticityNote,
      isActive = true,
      isFeatured = false,
      isBestSeller = false,
      isTrending = false,
    } = body;

    if (!name?.trim() || !brand?.trim() || !description?.trim() || !Number(categoryId)) {
      return res.status(400).json({ error: 'Product name, brand, category, and description are required.' });
    }
    const mrpNum = Math.round(Number(mrp));
    const priceNum = Math.round(Number(discountPrice));
    const stockNum = Math.max(0, Math.round(Number(stock || 0)));
    if (!Number.isFinite(mrpNum) || mrpNum <= 0 || !Number.isFinite(priceNum) || priceNum <= 0 || priceNum > mrpNum) {
      return res.status(400).json({ error: 'Discount price must be positive and not exceed MRP.' });
    }

    let resolvedSellerId = Number(sellerId);
    if (!resolvedSellerId) {
      const [firstSeller] = await db.select().from(sellers).where(eq(sellers.status, 'approved')).limit(1);
      if (!firstSeller) return res.status(400).json({ error: 'No approved seller found.' });
      resolvedSellerId = firstSeller.id;
    }

    const safeImg =
      typeof imageUrl === 'string' && isSafeMediaUrl(imageUrl)
        ? imageUrl.trim()
        : '/src/assets/images/product_whey_protein_1795886735928.jpg';

    const uniqueSlug = `${slugify(String(name))}-${crypto.randomBytes(2).toString('hex')}`;
    const generatedSku =
      typeof sku === 'string' && sku.trim()
        ? sku.trim().toUpperCase().slice(0, 40)
        : `MM-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    const [created] = await db
      .insert(products)
      .values({
        sellerId: resolvedSellerId,
        categoryId: Number(categoryId),
        sku: generatedSku,
        name: String(name).trim().slice(0, 160),
        slug: uniqueSlug,
        brand: String(brand).trim().slice(0, 80),
        description: String(description).trim().slice(0, 2000),
        mrp: mrpNum,
        discountPrice: priceNum,
        flavorsJson: JSON.stringify(
          Array.isArray(flavors) && flavors.length > 0 ? flavors.map(String) : ['Unflavoured']
        ),
        sizesJson: JSON.stringify(
          Array.isArray(sizes) && sizes.length > 0 ? sizes.map(String) : ['1 kg']
        ),
        stock: stockNum,
        imageUrl: safeImg,
        batchNumber: String(batchNumber || '').trim().slice(0, 80),
        expiryDate: String(expiryDate || '').trim().slice(0, 40),
        manufacturer: String(manufacturer || '').trim().slice(0, 140),
        distributor: String(distributor || 'Muscle Mafia Flagship — Hyderabad').trim().slice(0, 140),
        authenticityNote: String(
          authenticityNote || 'Factory-sealed product supplied via Muscle Mafia Flagship.'
        )
          .trim()
          .slice(0, 300),
        isActive: Boolean(isActive),
        isFeatured: Boolean(isFeatured),
        isBestSeller: Boolean(isBestSeller),
        isTrending: Boolean(isTrending),
        isSampleListing: false,
        popularityScore: 95,
      })
      .returning();

    if (stockNum > 0) {
      await db.insert(inventoryLogs).values({
        productId: created.id,
        orderId: null,
        changeDelta: stockNum,
        previousStock: 0,
        newStock: stockNum,
        reason: 'admin_adjustment',
        actorName: req.dbUser?.fullName || 'Admin',
      });
    }

    const [enriched] = await enrichProducts([created]);
    res.status(201).json(enriched);
  } catch (error) {
    console.error('Admin create product failed:', error);
    res.status(500).json({ error: 'Failed to create product.' });
  }
});

adminRouter.put('/api/admin/products/:id', async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const [existing] = await db.select().from(products).where(eq(products.id, id)).limit(1);
    if (!existing) return res.status(404).json({ error: 'Product not found.' });

    const body = req.body || {};
    const updates: Partial<typeof products.$inferInsert> = {};

    if (typeof body.sku === 'string' && body.sku.trim()) updates.sku = body.sku.trim().toUpperCase().slice(0, 40);
    if (typeof body.name === 'string' && body.name.trim()) updates.name = body.name.trim().slice(0, 160);
    if (typeof body.brand === 'string' && body.brand.trim()) updates.brand = body.brand.trim().slice(0, 80);
    if (typeof body.description === 'string' && body.description.trim()) {
      updates.description = body.description.trim().slice(0, 2000);
    }
    if (Number.isFinite(Number(body.categoryId)) && Number(body.categoryId) > 0) {
      updates.categoryId = Number(body.categoryId);
    }
    if (Number.isFinite(Number(body.mrp)) && Number(body.mrp) > 0) updates.mrp = Math.round(Number(body.mrp));
    if (Number.isFinite(Number(body.discountPrice)) && Number(body.discountPrice) > 0) {
      updates.discountPrice = Math.round(Number(body.discountPrice));
    }
    if (Number.isFinite(Number(body.stock)) && Number(body.stock) >= 0) {
      updates.stock = Math.round(Number(body.stock));
    }
    if (typeof body.imageUrl === 'string' && isSafeMediaUrl(body.imageUrl)) {
      updates.imageUrl = body.imageUrl.trim();
    }
    if (Array.isArray(body.flavors) && body.flavors.length > 0) {
      updates.flavorsJson = JSON.stringify(body.flavors.map(String));
    }
    if (Array.isArray(body.sizes) && body.sizes.length > 0) {
      updates.sizesJson = JSON.stringify(body.sizes.map(String));
    }
    if (typeof body.batchNumber === 'string') updates.batchNumber = body.batchNumber.trim().slice(0, 80);
    if (typeof body.expiryDate === 'string') updates.expiryDate = body.expiryDate.trim().slice(0, 40);
    if (typeof body.isActive === 'boolean') updates.isActive = body.isActive;
    if (typeof body.isFeatured === 'boolean') updates.isFeatured = body.isFeatured;
    if (typeof body.isBestSeller === 'boolean') updates.isBestSeller = body.isBestSeller;
    if (typeof body.isTrending === 'boolean') updates.isTrending = body.isTrending;

    const [updated] = await db.update(products).set(updates).where(eq(products.id, id)).returning();

    if (updates.stock !== undefined && updates.stock !== existing.stock) {
      await db.insert(inventoryLogs).values({
        productId: id,
        orderId: null,
        changeDelta: updates.stock - existing.stock,
        previousStock: existing.stock,
        newStock: updates.stock,
        reason: 'admin_adjustment',
        actorName: req.dbUser?.fullName || 'Admin',
      });
    }

    const [enriched] = await enrichProducts([updated]);
    res.json(enriched);
  } catch (error) {
    console.error('Admin update product failed:', error);
    res.status(500).json({ error: 'Failed to update product.' });
  }
});

adminRouter.patch('/api/admin/products/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { isActive, isFeatured, isBestSeller, isTrending } = req.body || {};
    const updates: Partial<typeof products.$inferInsert> = {};
    if (typeof isActive === 'boolean') updates.isActive = isActive;
    if (typeof isFeatured === 'boolean') updates.isFeatured = isFeatured;
    if (typeof isBestSeller === 'boolean') updates.isBestSeller = isBestSeller;
    if (typeof isTrending === 'boolean') updates.isTrending = isTrending;

    const [updated] = await db.update(products).set(updates).where(eq(products.id, id)).returning();
    if (!updated) return res.status(404).json({ error: 'Product not found.' });
    res.json(updated);
  } catch (error) {
    console.error('Admin product toggle failed:', error);
    res.status(500).json({ error: 'Failed to update product.' });
  }
});

adminRouter.delete('/api/admin/products/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const deleted = await db.delete(products).where(eq(products.id, id)).returning();
    if (deleted.length === 0) return res.status(404).json({ error: 'Product not found.' });
    res.json({ ok: true });
  } catch {
    res.status(400).json({
      error: 'Cannot delete a product that is linked to existing orders. Unpublish (deactivate) it instead.',
    });
  }
});

adminRouter.post('/api/admin/products/:id/qr', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [prod] = await db.select().from(products).where(eq(products.id, id)).limit(1);
    if (!prod) return res.status(404).json({ error: 'Product not found.' });

    const baseUrl = (process.env.APP_URL || '').replace(/\/$/, '');
    const sku = prod.sku || `MM-SKU-${String(prod.id).padStart(4, '0')}`;
    const qrPayload = baseUrl
      ? `${baseUrl}/?product=${encodeURIComponent(prod.slug)}&sku=${encodeURIComponent(sku)}`
      : `MUSCLE-MAFIA-PRODUCT|SKU=${sku}|SLUG=${prod.slug}|INR=${prod.discountPrice}`;
    const qrImageUrl = await generateQrDataUrl(qrPayload);

    res.json({
      productId: prod.id,
      sku,
      name: prod.name,
      brand: prod.brand,
      price: prod.discountPrice,
      qrPayload,
      qrImageUrl,
    });
  } catch (error) {
    console.error('Product QR generation failed:', error);
    res.status(500).json({ error: 'Failed to generate product QR code.' });
  }
});

// Inventory Stock Adjustment
adminRouter.post('/api/admin/inventory/:productId/adjust', async (req: AuthRequest, res) => {
  try {
    const productId = Number(req.params.productId);
    const [prod] = await db.select().from(products).where(eq(products.id, productId)).limit(1);
    if (!prod) return res.status(404).json({ error: 'Product not found.' });

    const { delta, setStock, reason } = req.body || {};
    let nextStock = prod.stock;
    if (setStock !== undefined && Number.isFinite(Number(setStock))) {
      nextStock = Math.max(0, Math.round(Number(setStock)));
    } else if (delta !== undefined && Number.isFinite(Number(delta))) {
      nextStock = Math.max(0, prod.stock + Math.round(Number(delta)));
    } else {
      return res.status(400).json({ error: 'Provide either delta or setStock.' });
    }

    const changeDelta = nextStock - prod.stock;
    await db.update(products).set({ stock: nextStock }).where(eq(products.id, productId));
    const [log] = await db
      .insert(inventoryLogs)
      .values({
        productId,
        orderId: null,
        changeDelta,
        previousStock: prod.stock,
        newStock: nextStock,
        reason: String(reason || 'admin_adjustment').slice(0, 60),
        actorName: req.dbUser?.fullName || 'Admin',
      })
      .returning();

    res.json({ productId, previousStock: prod.stock, newStock: nextStock, log });
  } catch (error) {
    console.error('Inventory adjust failed:', error);
    res.status(500).json({ error: 'Failed to adjust inventory.' });
  }
});

// Orders Management
adminRouter.patch('/api/admin/orders/:id', async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const [existing] = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
    if (!existing) return res.status(404).json({ error: 'Order not found.' });

    const { status, trackingNumber, courierName } = req.body || {};
    const updates: Partial<typeof orders.$inferInsert> = {};
    const allowedStatuses = [
      'pending',
      'placed',
      'confirmed',
      'processing',
      'packed',
      'shipped',
      'out_for_delivery',
      'delivered',
      'cancelled',
    ];
    if (status && allowedStatuses.includes(status)) {
      updates.status = status;
    }
    if (typeof trackingNumber === 'string') updates.trackingNumber = trackingNumber.trim().slice(0, 80);
    if (typeof courierName === 'string') updates.courierName = courierName.trim().slice(0, 80);

    const [updated] = await db.update(orders).set(updates).where(eq(orders.id, id)).returning();

    if (updates.status === 'cancelled' && existing.status !== 'cancelled') {
      await restockOrderInventoryIfDeducted(id, req.dbUser?.fullName || 'Admin');
      const [tx] = await db
        .select()
        .from(paymentTransactions)
        .where(eq(paymentTransactions.orderId, id))
        .limit(1);
      if (tx && (tx.status === 'pending' || tx.status === 'processing')) {
        if (tx.gatewayQrId) await closeRazorpayQr(tx.gatewayQrId);
        await db
          .update(paymentTransactions)
          .set({ status: 'cancelled', failureReason: 'Order cancelled by Admin.', updatedAt: new Date() })
          .where(eq(paymentTransactions.id, tx.id));
        await db.update(orders).set({ paymentStatus: 'cancelled' }).where(eq(orders.id, id));
      }
    }

    res.json(updated);
  } catch (error) {
    console.error('Admin order update failed:', error);
    res.status(500).json({ error: 'Failed to update order.' });
  }
});

// Payment & QR Management
adminRouter.post('/api/admin/payments/:id/expire', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [tx] = await db.select().from(paymentTransactions).where(eq(paymentTransactions.id, id)).limit(1);
    if (!tx) return res.status(404).json({ error: 'Transaction not found.' });
    if (tx.status !== 'pending' && tx.status !== 'processing') {
      return res.status(400).json({ error: `Cannot expire a transaction with status "${tx.status}".` });
    }
    if (tx.gatewayQrId) await closeRazorpayQr(tx.gatewayQrId);
    const [updated] = await db
      .update(paymentTransactions)
      .set({
        status: 'expired',
        failureReason: 'QR code manually invalidated by Admin.',
        updatedAt: new Date(),
      })
      .where(eq(paymentTransactions.id, id))
      .returning();

    await db
      .update(orders)
      .set({ paymentStatus: 'expired', status: 'cancelled' })
      .where(eq(orders.id, tx.orderId));

    res.json(serializeTransaction(updated));
  } catch (error) {
    console.error('Admin expire QR failed:', error);
    res.status(500).json({ error: 'Failed to expire QR code.' });
  }
});

adminRouter.post('/api/admin/payments/:id/refund', async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const [tx] = await db.select().from(paymentTransactions).where(eq(paymentTransactions.id, id)).limit(1);
    if (!tx) return res.status(404).json({ error: 'Transaction not found.' });
    if (tx.status !== 'paid') {
      return res.status(400).json({ error: 'Only verified Paid transactions can be refunded.' });
    }
    const env = getGatewayEnvStatus();
    if (!env.razorpayConfigured || !tx.gatewayPaymentId) {
      return res.status(400).json({
        error: 'Gateway refund requires live Razorpay credentials and a verified gateway payment ID.',
      });
    }

    const refund = await refundRazorpayPayment(tx.gatewayPaymentId, tx.amount);
    const [updated] = await db
      .update(paymentTransactions)
      .set({
        status: 'refunded',
        failureReason: `Refunded via Razorpay (${refund.refundId})`,
        updatedAt: new Date(),
      })
      .where(eq(paymentTransactions.id, id))
      .returning();

    await db
      .update(orders)
      .set({ paymentStatus: 'refunded', status: 'cancelled' })
      .where(eq(orders.id, tx.orderId));

    await restockOrderInventoryIfDeducted(tx.orderId, req.dbUser?.fullName || 'Admin');
    res.json({ refund, transaction: serializeTransaction(updated) });
  } catch (error: any) {
    console.error('Admin refund failed:', error);
    res.status(500).json({ error: error?.message || 'Unable to process refund.' });
  }
});

adminRouter.get('/api/admin/payments/report.csv', async (_req, res) => {
  try {
    const [allTxs, allUsers] = await Promise.all([
      db.select().from(paymentTransactions).orderBy(desc(paymentTransactions.createdAt)),
      db.select().from(users),
    ]);
    const userMap = new Map(allUsers.map((u) => [u.id, u]));
    const headers = [
      'Transaction Ref',
      'Gateway Payment ID',
      'Order Number',
      'Customer Name',
      'Customer Email',
      'Gateway',
      'Mode',
      'Method',
      'Amount (INR)',
      'Status',
      'Paid At',
      'Created At',
    ];
    const rows = allTxs.map((t) => {
      const u = userMap.get(t.userId);
      return [
        t.transactionRef,
        t.gatewayPaymentId || '',
        t.orderNumber,
        u?.fullName || '',
        u?.email || '',
        t.gateway,
        t.gatewayMode,
        t.paymentMethod,
        t.amount,
        t.status,
        t.paidAt ? t.paidAt.toISOString() : '',
        t.createdAt.toISOString(),
      ]
        .map(escapeCsvCell)
        .join(',');
    });

    const csv = [headers.join(','), ...rows].join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="muscle-mafia-payments-${Date.now()}.csv"`);
    res.send(csv);
  } catch (error) {
    console.error('Export payments CSV failed:', error);
    res.status(500).json({ error: 'Unable to export payment report.' });
  }
});

// Store & Payment Settings
adminRouter.get('/api/admin/settings', async (_req, res) => {
  try {
    const settings = await getStoreSettings();
    res.json({
      settings: { ...settings, updatedAt: settings.updatedAt.toISOString() },
      gatewayStatus: getGatewayEnvStatus(),
    });
  } catch (error) {
    console.error('Fetch store settings failed:', error);
    res.status(500).json({ error: 'Failed to load store settings.' });
  }
});

adminRouter.patch('/api/admin/settings', async (req, res) => {
  try {
    const current = await getStoreSettings();
    const b = req.body || {};

    if (typeof b.upiVpa === 'string' && b.upiVpa.trim()) {
      if (!/^[a-zA-Z0-9._-]{2,}@[a-zA-Z0-9]{2,}$/.test(b.upiVpa.trim())) {
        return res.status(400).json({ error: 'Enter a valid UPI ID (e.g., merchant@ybl or shop@okaxis).' });
      }
    }

    const updates: Partial<typeof storeSettings.$inferInsert> = { updatedAt: new Date() };
    if (typeof b.storeName === 'string' && b.storeName.trim()) updates.storeName = b.storeName.trim().slice(0, 80);
    if (typeof b.tagline === 'string') updates.tagline = b.tagline.trim().slice(0, 120);
    if (typeof b.logoUrl === 'string' && (b.logoUrl === '' || isSafeMediaUrl(b.logoUrl))) {
      updates.logoUrl = b.logoUrl.trim().slice(0, 300);
    }
    if (typeof b.ownerName === 'string' && b.ownerName.trim()) updates.ownerName = b.ownerName.trim().slice(0, 80);
    if (typeof b.contactPhone === 'string' && b.contactPhone.trim()) updates.contactPhone = b.contactPhone.trim().slice(0, 30);
    if (typeof b.contactEmail === 'string' && b.contactEmail.trim()) updates.contactEmail = b.contactEmail.trim().slice(0, 120);
    if (typeof b.storeAddress === 'string' && b.storeAddress.trim()) updates.storeAddress = b.storeAddress.trim().slice(0, 300);
    if (typeof b.upiVpa === 'string') updates.upiVpa = b.upiVpa.trim().slice(0, 100);
    if (typeof b.upiMerchantName === 'string' && b.upiMerchantName.trim()) {
      updates.upiMerchantName = b.upiMerchantName.trim().slice(0, 80);
    }
    if (b.activeGateway === 'razorpay' || b.activeGateway === 'cashfree') {
      updates.activeGateway = b.activeGateway;
    }
    if (Number.isFinite(Number(b.taxPercent))) {
      updates.taxPercent = Math.max(0, Math.min(28, Math.round(Number(b.taxPercent))));
    }
    if (Number.isFinite(Number(b.localDeliveryCharge))) {
      updates.localDeliveryCharge = Math.max(0, Math.min(2000, Math.round(Number(b.localDeliveryCharge))));
    }
    if (Number.isFinite(Number(b.panIndiaDeliveryCharge))) {
      updates.panIndiaDeliveryCharge = Math.max(0, Math.min(2000, Math.round(Number(b.panIndiaDeliveryCharge))));
    }
    if (Number.isFinite(Number(b.freeShippingThreshold))) {
      updates.freeShippingThreshold = Math.max(0, Math.round(Number(b.freeShippingThreshold)));
    }
    if (Number.isFinite(Number(b.qrExpiryMinutes))) {
      updates.qrExpiryMinutes = Math.max(5, Math.min(60, Math.round(Number(b.qrExpiryMinutes))));
    }

    const [updated] = await db
      .update(storeSettings)
      .set(updates)
      .where(eq(storeSettings.id, current.id))
      .returning();

    res.json({
      settings: { ...updated, updatedAt: updated.updatedAt.toISOString() },
      gatewayStatus: getGatewayEnvStatus(),
    });
  } catch (error) {
    console.error('Update store settings failed:', error);
    res.status(500).json({ error: 'Failed to update store settings.' });
  }
});

// Sellers, Categories, Offers, Banners, Support
adminRouter.patch('/api/admin/sellers/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { status, commissionRate, adminNotes } = req.body || {};
    const updates: Partial<typeof sellers.$inferInsert> = {};

    if (status && ['pending', 'approved', 'rejected', 'suspended'].includes(status)) {
      updates.status = status;
    }
    if (commissionRate !== undefined && Number.isFinite(Number(commissionRate))) {
      updates.commissionRate = Math.max(0, Math.min(40, Math.round(Number(commissionRate))));
    }
    if (typeof adminNotes === 'string') {
      updates.adminNotes = adminNotes.trim().slice(0, 500);
    }

    const [updated] = await db.update(sellers).set(updates).where(eq(sellers.id, id)).returning();
    if (!updated) return res.status(404).json({ error: 'Seller not found.' });

    if (updated.status === 'approved') {
      const [owner] = await db.select().from(users).where(eq(users.id, updated.userId)).limit(1);
      if (owner && owner.role === 'customer') {
        await db.update(users).set({ role: 'seller' }).where(eq(users.id, owner.id));
      }
    }

    res.json({ ...updated, createdAt: updated.createdAt.toISOString() });
  } catch (error) {
    console.error('Admin seller update failed:', error);
    res.status(500).json({ error: 'Failed to update seller.' });
  }
});

adminRouter.post('/api/admin/categories', async (req, res) => {
  try {
    const { name, description } = req.body || {};
    if (!name?.trim()) return res.status(400).json({ error: 'Category name is required.' });
    const slug = slugify(String(name));
    const [{ maxOrder }] = await db
      .select({ maxOrder: sql<number>`COALESCE(MAX(${categories.displayOrder}), 0)` })
      .from(categories);
    const [created] = await db
      .insert(categories)
      .values({
        name: String(name).trim().slice(0, 80),
        slug,
        description: String(description || '').trim().slice(0, 300),
        displayOrder: Number(maxOrder) + 1,
      })
      .returning();
    res.status(201).json(created);
  } catch {
    res.status(400).json({ error: 'Category already exists or invalid.' });
  }
});

adminRouter.delete('/api/admin/categories/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    await db.delete(categories).where(eq(categories.id, id));
    res.json({ ok: true });
  } catch {
    res.status(400).json({ error: 'Cannot delete a category that still contains products.' });
  }
});

adminRouter.post('/api/admin/offers', async (req, res) => {
  try {
    const { code, title, description, discountPercent, minOrderAmount } = req.body || {};
    if (!code?.trim() || !title?.trim() || !Number(discountPercent)) {
      return res.status(400).json({ error: 'Offer code, title, and discount percentage are required.' });
    }
    const [created] = await db
      .insert(offers)
      .values({
        code: String(code).trim().toUpperCase().slice(0, 24),
        title: String(title).trim().slice(0, 120),
        description: String(description || '').trim().slice(0, 300),
        discountPercent: Math.max(1, Math.min(60, Math.round(Number(discountPercent)))),
        minOrderAmount: Math.max(0, Math.round(Number(minOrderAmount || 0))),
        isActive: true,
      })
      .returning();
    res.status(201).json(created);
  } catch {
    res.status(400).json({ error: 'Offer code already exists or invalid.' });
  }
});

adminRouter.patch('/api/admin/offers/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [updated] = await db
      .update(offers)
      .set({ isActive: Boolean(req.body?.isActive) })
      .where(eq(offers.id, id))
      .returning();
    res.json(updated);
  } catch (error) {
    console.error('Admin offer toggle failed:', error);
    res.status(500).json({ error: 'Failed to update offer.' });
  }
});

adminRouter.post('/api/admin/banners', async (req, res) => {
  try {
    const { title, subtitle, ctaLabel, ctaLink, imageUrl } = req.body || {};
    if (!title?.trim() || !subtitle?.trim()) {
      return res.status(400).json({ error: 'Banner title and subtitle are required.' });
    }
    const safeImg =
      typeof imageUrl === 'string' && isSafeMediaUrl(imageUrl)
        ? imageUrl.trim()
        : '/src/assets/images/muscle_mafia_hero_banner_1795886735924.jpg';
    const [created] = await db
      .insert(banners)
      .values({
        title: String(title).trim().slice(0, 120),
        subtitle: String(subtitle).trim().slice(0, 300),
        ctaLabel: String(ctaLabel || 'Shop Now').trim().slice(0, 40),
        ctaLink: String(ctaLink || '/shop').trim().slice(0, 120),
        imageUrl: safeImg,
        isActive: true,
      })
      .returning();
    res.status(201).json(created);
  } catch (error) {
    console.error('Create banner failed:', error);
    res.status(500).json({ error: 'Failed to create banner.' });
  }
});

adminRouter.patch('/api/admin/banners/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const updates: Partial<typeof banners.$inferInsert> = {};
    if (typeof req.body?.isActive === 'boolean') updates.isActive = req.body.isActive;
    if (typeof req.body?.title === 'string' && req.body.title.trim()) updates.title = req.body.title.trim();
    if (typeof req.body?.subtitle === 'string' && req.body.subtitle.trim()) updates.subtitle = req.body.subtitle.trim();
    const [updated] = await db.update(banners).set(updates).where(eq(banners.id, id)).returning();
    res.json(updated);
  } catch (error) {
    console.error('Update banner failed:', error);
    res.status(500).json({ error: 'Failed to update banner.' });
  }
});

adminRouter.patch('/api/admin/support/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const status = req.body?.status === 'resolved' ? 'resolved' : 'open';
    const [updated] = await db
      .update(supportMessages)
      .set({ status })
      .where(eq(supportMessages.id, id))
      .returning();
    res.json(updated);
  } catch (error) {
    console.error('Update support status failed:', error);
    res.status(500).json({ error: 'Failed to update support message.' });
  }
});
