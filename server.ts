import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from './src/db/index.ts';
import {
  addresses,
  banners,
  cartItems,
  categories,
  offers,
  orderItems,
  orders,
  products,
  reviews,
  sellers,
  supportMessages,
  users,
  wishlistItems,
} from './src/db/schema.ts';
import { ensureSeeded } from './src/db/seed.ts';
import {
  optionalAuth,
  requireApprovedSeller,
  requireAuth,
  type AuthRequest,
} from './src/middleware/auth.ts';
import { evaluatePincode } from './src/lib/pincode.ts';
import type { OrderStatus } from './src/types/marketplace.ts';
import { enrichProducts, isSafeMediaUrl, slugify } from './src/server/marketplaceHelpers.ts';
import { paymentRouter } from './src/server/paymentRoutes.ts';
import { adminRouter } from './src/server/adminRoutes.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(
  express.json({
    limit: '5mb',
    verify: (req, _res, buf) => {
      (req as any).rawBody = buf;
    },
  })
);
app.use('/src/assets/images', express.static(path.resolve(__dirname, 'src', 'assets', 'images')));
app.use('/assets', express.static(path.resolve(__dirname, 'public', 'assets')));

app.use(paymentRouter);
app.use(adminRouter);

// ============================================================================
// PUBLIC STOREFRONT ROUTES
// ============================================================================

app.get('/api/delivery/check', (req, res) => {
  const pincode = String(req.query.pincode || '');
  const subtotal = Number(req.query.subtotal || 0);
  res.json(evaluatePincode(pincode, Number.isFinite(subtotal) ? subtotal : 0));
});

app.get('/api/storefront', async (_req, res) => {
  try {
    await ensureSeeded();
    const [allCats, allSellers, activeProducts, activeOffers, activeBanners, latestReviews] =
      await Promise.all([
        db.select().from(categories).orderBy(categories.displayOrder),
        db.select().from(sellers).where(eq(sellers.status, 'approved')).orderBy(sellers.id),
        db.select().from(products).where(eq(products.isActive, true)).orderBy(desc(products.popularityScore)),
        db.select().from(offers).where(eq(offers.isActive, true)).orderBy(desc(offers.discountPercent)),
        db.select().from(banners).where(eq(banners.isActive, true)).orderBy(banners.displayOrder),
        db.select().from(reviews).orderBy(desc(reviews.createdAt)).limit(6),
      ]);

    const approvedSellerIds = new Set(allSellers.map((s) => s.id));
    const visibleProducts = activeProducts.filter((p) => approvedSellerIds.has(p.sellerId));
    const enriched = await enrichProducts(visibleProducts);

    const productCountByCat = new Map<number, number>();
    const productCountBySeller = new Map<number, number>();
    for (const p of enriched) {
      productCountByCat.set(p.categoryId, (productCountByCat.get(p.categoryId) || 0) + 1);
      productCountBySeller.set(p.sellerId, (productCountBySeller.get(p.sellerId) || 0) + 1);
    }

    const brands = Array.from(new Set(enriched.map((p) => p.brand))).sort();

    res.json({
      categories: allCats.map((c) => ({
        ...c,
        productCount: productCountByCat.get(c.id) || 0,
      })),
      sellers: allSellers.map((s) => ({
        ...s,
        createdAt: s.createdAt.toISOString(),
        productCount: productCountBySeller.get(s.id) || 0,
      })),
      products: enriched,
      brands,
      offers: activeOffers,
      banners: activeBanners,
      reviews: latestReviews.map((r) => ({
        ...r,
        createdAt: r.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    console.error('Storefront load failed:', error);
    res.status(500).json({ error: 'Unable to load storefront catalog right now.' });
  }
});

app.get('/api/products', async (req, res) => {
  try {
    await ensureSeeded();
    const q = String(req.query.q || '').trim().toLowerCase();
    const categorySlug = String(req.query.category || '').trim().toLowerCase();
    const brand = String(req.query.brand || '').trim().toLowerCase();
    const sellerId = req.query.sellerId ? Number(req.query.sellerId) : null;
    const minPrice = req.query.minPrice ? Number(req.query.minPrice) : null;
    const maxPrice = req.query.maxPrice ? Number(req.query.maxPrice) : null;
    const minRating = req.query.minRating ? Number(req.query.minRating) : null;
    const collection = String(req.query.collection || '').trim().toLowerCase();
    const sort = String(req.query.sort || 'popular');

    const [approvedSellers, rawProducts] = await Promise.all([
      db.select().from(sellers).where(eq(sellers.status, 'approved')),
      db.select().from(products).where(eq(products.isActive, true)),
    ]);

    const approvedSet = new Set(approvedSellers.map((s) => s.id));
    let list = await enrichProducts(rawProducts.filter((p) => approvedSet.has(p.sellerId)));

    if (q) {
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          (p.categoryName || '').toLowerCase().includes(q) ||
          (p.sellerName || '').toLowerCase().includes(q)
      );
    }
    if (categorySlug && categorySlug !== 'all') {
      list = list.filter((p) => p.categorySlug === categorySlug);
    }
    if (brand && brand !== 'all') {
      list = list.filter((p) => p.brand.toLowerCase() === brand);
    }
    if (sellerId && Number.isFinite(sellerId)) {
      list = list.filter((p) => p.sellerId === sellerId);
    }
    if (minPrice !== null && Number.isFinite(minPrice)) {
      list = list.filter((p) => p.discountPrice >= minPrice);
    }
    if (maxPrice !== null && Number.isFinite(maxPrice)) {
      list = list.filter((p) => p.discountPrice <= maxPrice);
    }
    if (minRating !== null && Number.isFinite(minRating) && minRating > 0) {
      list = list.filter((p) => p.avgRating >= minRating);
    }
    if (collection === 'featured') list = list.filter((p) => p.isFeatured);
    if (collection === 'bestsellers') list = list.filter((p) => p.isBestSeller);
    if (collection === 'trending') list = list.filter((p) => p.isTrending);

    switch (sort) {
      case 'price_asc':
        list.sort((a, b) => a.discountPrice - b.discountPrice);
        break;
      case 'price_desc':
        list.sort((a, b) => b.discountPrice - a.discountPrice);
        break;
      case 'newest':
        list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        break;
      default:
        list.sort((a, b) => b.popularityScore - a.popularityScore);
        break;
    }

    res.json(list);
  } catch (error) {
    console.error('Products query failed:', error);
    res.status(500).json({ error: 'Unable to query products.' });
  }
});

app.get('/api/products/:idOrSlug', async (req, res) => {
  try {
    await ensureSeeded();
    const param = req.params.idOrSlug;
    const isNumeric = /^\d+$/.test(param);
    const [found] = await db
      .select()
      .from(products)
      .where(isNumeric ? eq(products.id, Number(param)) : eq(products.slug, param))
      .limit(1);

    if (!found) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    const [enriched] = await enrichProducts([found]);
    const [sellerRecord] = await db
      .select()
      .from(sellers)
      .where(eq(sellers.id, found.sellerId))
      .limit(1);
    const productReviews = await db
      .select()
      .from(reviews)
      .where(eq(reviews.productId, found.id))
      .orderBy(desc(reviews.createdAt));

    res.json({
      product: enriched,
      seller: sellerRecord
        ? {
            id: sellerRecord.id,
            shopName: sellerRecord.shopName,
            ownerName: sellerRecord.ownerName,
            city: sellerRecord.city,
            state: sellerRecord.state,
            pincode: sellerRecord.pincode,
            contactNumber: sellerRecord.contactNumber,
            fssaiLicense: sellerRecord.fssaiLicense,
            status: sellerRecord.status,
            businessDescription: sellerRecord.businessDescription,
          }
        : null,
      reviews: productReviews.map((r) => ({
        ...r,
        createdAt: r.createdAt.toISOString(),
      })),
    });
  } catch (error) {
    console.error('Product detail failed:', error);
    res.status(500).json({ error: 'Unable to load product details.' });
  }
});

app.get('/api/orders/track/:orderNumber', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const orderNum = String(req.params.orderNumber || '').trim().toUpperCase();
    if (!orderNum) return res.status(400).json({ error: 'Order number is required.' });

    const [order] = await db
      .select()
      .from(orders)
      .where(eq(orders.orderNumber, orderNum))
      .limit(1);

    if (!order) {
      return res.status(404).json({ error: 'No order found matching that order number.' });
    }

    const items = await db.select().from(orderItems).where(eq(orderItems.orderId, order.id));
    const isOwnerOrAdmin =
      req.dbUser && (req.dbUser.id === order.userId || req.dbUser.role === 'admin');

    res.json({
      orderNumber: order.orderNumber,
      status: order.status,
      deliveryMode: order.deliveryMode,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      deliveryPincode: order.deliveryPincode,
      trackingNumber: order.trackingNumber || 'Awaiting courier scan',
      courierName: order.courierName || (order.deliveryMode === 'store_pickup' ? 'Natraj Nagar Flagship Counter' : 'Muscle Mafia Dispatch'),
      estimatedDelivery: order.estimatedDelivery || 'Pending confirmation',
      totalAmount: order.totalAmount,
      itemCount: items.reduce((sum, i) => sum + i.quantity, 0),
      createdAt: order.createdAt.toISOString(),
      items: isOwnerOrAdmin ? items : items.map((i) => ({ productName: i.productName, quantity: i.quantity, size: i.size, flavor: i.flavor })),
    });
  } catch (error) {
    console.error('Order tracking lookup failed:', error);
    res.status(500).json({ error: 'Unable to track order.' });
  }
});

app.post('/api/support', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const { name, email, phone, subject, message } = req.body || {};
    if (!name?.trim() || !email?.trim() || !subject?.trim() || !message?.trim()) {
      return res.status(400).json({ error: 'Name, email, subject, and message are required.' });
    }
    const [created] = await db
      .insert(supportMessages)
      .values({
        userId: req.dbUser?.id || null,
        name: String(name).trim().slice(0, 120),
        email: String(email).trim().slice(0, 160),
        phone: String(phone || '').trim().slice(0, 30),
        subject: String(subject).trim().slice(0, 160),
        message: String(message).trim().slice(0, 2000),
      })
      .returning();

    res.status(201).json({
      id: created.id,
      status: created.status,
      message: 'Support request submitted. Our Hyderabad team will contact you shortly.',
    });
  } catch (error) {
    console.error('Support submit failed:', error);
    res.status(500).json({ error: 'Unable to submit support inquiry.' });
  }
});

// ============================================================================
// AUTHENTICATED CUSTOMER ROUTES
// ============================================================================

app.get('/api/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.dbUser!;
    const [seller] = await db.select().from(sellers).where(eq(sellers.userId, user.id)).limit(1);
    res.json({
      ...user,
      seller: seller ? { ...seller, createdAt: seller.createdAt.toISOString() } : null,
    });
  } catch (error) {
    console.error('Fetch /api/me failed:', error);
    res.status(500).json({ error: 'Failed to load profile.' });
  }
});

app.patch('/api/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { fullName, phone } = req.body || {};
    const updates: Partial<typeof users.$inferInsert> = {};
    if (typeof fullName === 'string' && fullName.trim()) {
      updates.fullName = fullName.trim().slice(0, 120);
    }
    if (typeof phone === 'string') {
      updates.phone = phone.trim().slice(0, 30);
    }
    const [updated] = await db
      .update(users)
      .set(updates)
      .where(eq(users.id, req.dbUser!.id))
      .returning();
    res.json(updated);
  } catch (error) {
    console.error('Profile update failed:', error);
    res.status(500).json({ error: 'Failed to update profile.' });
  }
});

app.get('/api/addresses', requireAuth, async (req: AuthRequest, res) => {
  try {
    const list = await db
      .select()
      .from(addresses)
      .where(eq(addresses.userId, req.dbUser!.id))
      .orderBy(desc(addresses.isDefault), desc(addresses.createdAt));
    res.json(list);
  } catch (error) {
    console.error('Address fetch failed:', error);
    res.status(500).json({ error: 'Failed to fetch saved addresses.' });
  }
});

app.post('/api/addresses', requireAuth, async (req: AuthRequest, res) => {
  try {
    const { label, recipientName, phone, line1, line2, city, state, pincode, isDefault } = req.body || {};
    if (!recipientName?.trim() || !phone?.trim() || !line1?.trim() || !city?.trim() || !state?.trim() || !/^[1-9][0-9]{5}$/.test(String(pincode || '').trim())) {
      return res.status(400).json({ error: 'Complete address details and a valid 6-digit Indian pincode are required.' });
    }
    if (isDefault) {
      await db.update(addresses).set({ isDefault: false }).where(eq(addresses.userId, req.dbUser!.id));
    }
    const [created] = await db
      .insert(addresses)
      .values({
        userId: req.dbUser!.id,
        label: String(label || 'Home').trim().slice(0, 40),
        recipientName: String(recipientName).trim().slice(0, 120),
        phone: String(phone).trim().slice(0, 30),
        line1: String(line1).trim().slice(0, 200),
        line2: String(line2 || '').trim().slice(0, 200),
        city: String(city).trim().slice(0, 80),
        state: String(state).trim().slice(0, 80),
        pincode: String(pincode).trim(),
        isDefault: Boolean(isDefault),
      })
      .returning();
    res.status(201).json(created);
  } catch (error) {
    console.error('Create address failed:', error);
    res.status(500).json({ error: 'Failed to save address.' });
  }
});

app.delete('/api/addresses/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    await db
      .delete(addresses)
      .where(and(eq(addresses.id, id), eq(addresses.userId, req.dbUser!.id)));
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete address failed:', error);
    res.status(500).json({ error: 'Failed to remove address.' });
  }
});

app.get('/api/wishlist', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(wishlistItems)
      .where(eq(wishlistItems.userId, req.dbUser!.id))
      .orderBy(desc(wishlistItems.createdAt));

    if (rows.length === 0) return res.json([]);
    const productIds = rows.map((r) => r.productId);
    const prods = await db.select().from(products).where(inArray(products.id, productIds));
    const enriched = await enrichProducts(prods);
    res.json(enriched);
  } catch (error) {
    console.error('Wishlist fetch failed:', error);
    res.status(500).json({ error: 'Failed to fetch wishlist.' });
  }
});

app.post('/api/wishlist/toggle', requireAuth, async (req: AuthRequest, res) => {
  try {
    const productId = Number(req.body?.productId);
    if (!Number.isInteger(productId) || productId <= 0) {
      return res.status(400).json({ error: 'Valid productId is required.' });
    }
    const existing = await db
      .select()
      .from(wishlistItems)
      .where(and(eq(wishlistItems.userId, req.dbUser!.id), eq(wishlistItems.productId, productId)))
      .limit(1);

    if (existing.length > 0) {
      await db.delete(wishlistItems).where(eq(wishlistItems.id, existing[0].id));
      return res.json({ wishlisted: false });
    }
    await db.insert(wishlistItems).values({ userId: req.dbUser!.id, productId });
    res.json({ wishlisted: true });
  } catch (error) {
    console.error('Wishlist toggle failed:', error);
    res.status(500).json({ error: 'Failed to update wishlist.' });
  }
});

app.get('/api/cart', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(cartItems)
      .where(eq(cartItems.userId, req.dbUser!.id))
      .orderBy(desc(cartItems.createdAt));

    if (rows.length === 0) return res.json([]);
    const prodIds = Array.from(new Set(rows.map((r) => r.productId)));
    const prods = await db.select().from(products).where(inArray(products.id, prodIds));
    const enriched = await enrichProducts(prods);
    const prodMap = new Map(enriched.map((p) => [p.id, p]));

    const result = rows
      .filter((r) => prodMap.has(r.productId))
      .map((r) => ({
        id: r.id,
        productId: r.productId,
        flavor: r.flavor,
        size: r.size,
        quantity: r.quantity,
        product: prodMap.get(r.productId)!,
      }));
    res.json(result);
  } catch (error) {
    console.error('Cart fetch failed:', error);
    res.status(500).json({ error: 'Failed to load shopping cart.' });
  }
});

app.post('/api/cart', requireAuth, async (req: AuthRequest, res) => {
  try {
    const productId = Number(req.body?.productId);
    const flavor = String(req.body?.flavor || 'Standard').trim();
    const size = String(req.body?.size || 'Standard').trim();
    const quantity = Math.max(1, Math.min(20, Number(req.body?.quantity || 1)));

    const [prod] = await db.select().from(products).where(eq(products.id, productId)).limit(1);
    if (!prod || !prod.isActive) return res.status(404).json({ error: 'Product unavailable.' });
    if (prod.stock < quantity) {
      return res.status(400).json({ error: `Only ${prod.stock} units currently in stock.` });
    }

    const existing = await db
      .select()
      .from(cartItems)
      .where(
        and(
          eq(cartItems.userId, req.dbUser!.id),
          eq(cartItems.productId, productId),
          eq(cartItems.flavor, flavor),
          eq(cartItems.size, size)
        )
      )
      .limit(1);

    if (existing.length > 0) {
      const nextQty = Math.min(prod.stock, existing[0].quantity + quantity);
      await db.update(cartItems).set({ quantity: nextQty }).where(eq(cartItems.id, existing[0].id));
    } else {
      await db.insert(cartItems).values({
        userId: req.dbUser!.id,
        productId,
        flavor,
        size,
        quantity,
      });
    }
    res.status(201).json({ ok: true });
  } catch (error) {
    console.error('Add to cart failed:', error);
    res.status(500).json({ error: 'Failed to add item to cart.' });
  }
});

app.patch('/api/cart/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const quantity = Number(req.body?.quantity || 1);
    if (quantity <= 0) {
      await db.delete(cartItems).where(and(eq(cartItems.id, id), eq(cartItems.userId, req.dbUser!.id)));
      return res.json({ ok: true });
    }
    const [existing] = await db
      .select()
      .from(cartItems)
      .where(and(eq(cartItems.id, id), eq(cartItems.userId, req.dbUser!.id)))
      .limit(1);
    if (!existing) return res.status(404).json({ error: 'Cart item not found.' });

    const [prod] = await db.select().from(products).where(eq(products.id, existing.productId)).limit(1);
    if (prod && quantity > prod.stock) {
      return res.status(400).json({ error: `Only ${prod.stock} units available in stock.` });
    }
    await db
      .update(cartItems)
      .set({ quantity: Math.min(20, quantity) })
      .where(eq(cartItems.id, existing.id));
    res.json({ ok: true });
  } catch (error) {
    console.error('Cart update failed:', error);
    res.status(500).json({ error: 'Failed to update cart quantity.' });
  }
});

app.delete('/api/cart/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    await db.delete(cartItems).where(and(eq(cartItems.id, id), eq(cartItems.userId, req.dbUser!.id)));
    res.json({ ok: true });
  } catch (error) {
    console.error('Cart delete failed:', error);
    res.status(500).json({ error: 'Failed to remove item.' });
  }
});

app.post('/api/products/:id/reviews', requireAuth, async (req: AuthRequest, res) => {
  try {
    const productId = Number(req.params.id);
    const rating = Number(req.body?.rating);
    const title = String(req.body?.title || '').trim();
    const comment = String(req.body?.comment || '').trim();

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ error: 'Rating must be between 1 and 5.' });
    }
    if (!title || !comment) {
      return res.status(400).json({ error: 'Review title and comment are required.' });
    }

    const [created] = await db
      .insert(reviews)
      .values({
        productId,
        userId: req.dbUser!.id,
        reviewerName: req.dbUser!.fullName,
        rating,
        title: title.slice(0, 120),
        comment: comment.slice(0, 1500),
      })
      .returning();

    res.status(201).json({ ...created, createdAt: created.createdAt.toISOString() });
  } catch (error) {
    console.error('Submit review failed:', error);
    res.status(500).json({ error: 'Failed to publish review.' });
  }
});

// Order creation & /api/orders/mine are mounted via paymentRouter above.

// ============================================================================
// MULTI-VENDOR SELLER ROUTES
// ============================================================================

app.post('/api/seller/register', requireAuth, async (req: AuthRequest, res) => {
  try {
    const {
      shopName,
      ownerName,
      businessDescription,
      address,
      city,
      state,
      pincode,
      contactNumber,
      gstNumber,
      fssaiLicense,
      documentRef,
    } = req.body || {};

    if (
      !shopName?.trim() ||
      !ownerName?.trim() ||
      !address?.trim() ||
      !city?.trim() ||
      !state?.trim() ||
      !/^[1-9][0-9]{5}$/.test(String(pincode || '').trim()) ||
      !contactNumber?.trim()
    ) {
      return res.status(400).json({
        error: 'Shop name, owner name, full address, valid 6-digit Indian pincode, and contact number are required.',
      });
    }

    const existing = await db
      .select()
      .from(sellers)
      .where(eq(sellers.userId, req.dbUser!.id))
      .limit(1);

    if (existing.length > 0) {
      const current = existing[0];
      const nextStatus = current.status === 'approved' ? 'approved' : 'pending';
      const [updated] = await db
        .update(sellers)
        .set({
          shopName: String(shopName).trim(),
          ownerName: String(ownerName).trim(),
          businessDescription: String(businessDescription || '').trim(),
          address: String(address).trim(),
          city: String(city).trim(),
          state: String(state).trim(),
          pincode: String(pincode).trim(),
          contactNumber: String(contactNumber).trim(),
          gstNumber: String(gstNumber || '').trim(),
          fssaiLicense: String(fssaiLicense || '').trim(),
          documentRef: String(documentRef || '').trim(),
          status: nextStatus,
        })
        .where(eq(sellers.id, current.id))
        .returning();

      return res.json({
        ...updated,
        createdAt: updated.createdAt.toISOString(),
      });
    }

    // Never auto-verify newly registered sellers; always require Admin approval
    const [created] = await db
      .insert(sellers)
      .values({
        userId: req.dbUser!.id,
        shopName: String(shopName).trim(),
        ownerName: String(ownerName).trim(),
        businessDescription: String(businessDescription || '').trim(),
        address: String(address).trim(),
        city: String(city).trim(),
        state: String(state).trim(),
        pincode: String(pincode).trim(),
        contactNumber: String(contactNumber).trim(),
        gstNumber: String(gstNumber || '').trim(),
        fssaiLicense: String(fssaiLicense || '').trim(),
        documentRef: String(documentRef || 'Submitted via Seller Onboarding Form').trim(),
        status: 'pending',
        adminNotes: 'Pending document & business verification by Muscle Mafia Admin.',
        commissionRate: 10,
      })
      .returning();

    res.status(201).json({
      ...created,
      createdAt: created.createdAt.toISOString(),
    });
  } catch (error) {
    console.error('Seller registration failed:', error);
    res.status(500).json({ error: 'Unable to submit seller registration.' });
  }
});

app.get('/api/seller/dashboard', requireAuth, async (req: AuthRequest, res) => {
  try {
    await ensureSeeded();
    const [seller] = await db
      .select()
      .from(sellers)
      .where(eq(sellers.userId, req.dbUser!.id))
      .limit(1);

    if (!seller) {
      return res.json({ registered: false, seller: null, products: [], orders: [], stats: null });
    }

    const [sellerProducts, sellerOrderLines] = await Promise.all([
      db.select().from(products).where(eq(products.sellerId, seller.id)).orderBy(desc(products.createdAt)),
      db.select().from(orderItems).where(eq(orderItems.sellerId, seller.id)),
    ]);

    const enrichedProducts = await enrichProducts(sellerProducts);
    const orderIds = Array.from(new Set(sellerOrderLines.map((l) => l.orderId)));
    const relatedOrders =
      orderIds.length > 0
        ? await db.select().from(orders).where(inArray(orders.id, orderIds)).orderBy(desc(orders.createdAt))
        : [];

    const sellerOrders = relatedOrders.map((o) => ({
      ...o,
      shippingAddress: JSON.parse(o.shippingAddressJson),
      createdAt: o.createdAt.toISOString(),
      items: sellerOrderLines.filter((l) => l.orderId === o.id),
    }));

    const grossSales = sellerOrderLines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0);
    const totalCommission = sellerOrderLines.reduce((sum, l) => sum + l.commissionAmount, 0);
    const netEarnings = sellerOrderLines.reduce((sum, l) => sum + l.sellerEarnings, 0);

    res.json({
      registered: true,
      seller: { ...seller, createdAt: seller.createdAt.toISOString() },
      products: enrichedProducts,
      orders: sellerOrders,
      stats: {
        totalProducts: enrichedProducts.length,
        lowStockCount: enrichedProducts.filter((p) => p.stock <= 5).length,
        totalOrders: sellerOrders.length,
        grossSales,
        totalCommission,
        netEarnings,
      },
    });
  } catch (error) {
    console.error('Seller dashboard load failed:', error);
    res.status(500).json({ error: 'Unable to load seller dashboard.' });
  }
});

app.post('/api/seller/products', requireAuth, requireApprovedSeller, async (req: AuthRequest & { sellerRecord?: typeof sellers.$inferSelect }, res) => {
  try {
    const seller = req.sellerRecord!;
    const {
      categoryId,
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
    } = req.body || {};

    if (!name?.trim() || !brand?.trim() || !description?.trim() || !Number(categoryId)) {
      return res.status(400).json({ error: 'Category, product name, brand, and description are required.' });
    }
    const mrpNum = Number(mrp);
    const priceNum = Number(discountPrice);
    const stockNum = Math.max(0, Number(stock || 0));
    if (!Number.isFinite(mrpNum) || mrpNum <= 0 || !Number.isFinite(priceNum) || priceNum <= 0 || priceNum > mrpNum) {
      return res.status(400).json({ error: 'Discount price must be a positive INR figure not exceeding MRP.' });
    }

    const safeImg =
      typeof imageUrl === 'string' && isSafeMediaUrl(imageUrl)
        ? imageUrl.trim()
        : '/src/assets/images/product_whey_protein_1795886735928.jpg';

    const uniqueSlug = `${slugify(String(name))}-${Date.now().toString(36)}`;
    const flavorList = Array.isArray(flavors) && flavors.length > 0 ? flavors.map(String) : ['Unflavoured'];
    const sizeList = Array.isArray(sizes) && sizes.length > 0 ? sizes.map(String) : ['1 kg'];

    const [created] = await db
      .insert(products)
      .values({
        sellerId: seller.id,
        categoryId: Number(categoryId),
        name: String(name).trim().slice(0, 160),
        slug: uniqueSlug,
        brand: String(brand).trim().slice(0, 80),
        description: String(description).trim().slice(0, 2000),
        mrp: Math.round(mrpNum),
        discountPrice: Math.round(priceNum),
        flavorsJson: JSON.stringify(flavorList),
        sizesJson: JSON.stringify(sizeList),
        stock: Math.round(stockNum),
        imageUrl: safeImg,
        batchNumber: String(batchNumber || '').trim().slice(0, 80),
        expiryDate: String(expiryDate || '').trim().slice(0, 40),
        manufacturer: String(manufacturer || '').trim().slice(0, 140),
        distributor: String(distributor || '').trim().slice(0, 140),
        authenticityNote: String(authenticityNote || 'Batch sealed product supplied by verified seller.').trim().slice(0, 300),
        isSampleListing: false,
        isActive: true,
      })
      .returning();

    const [enriched] = await enrichProducts([created]);
    res.status(201).json(enriched);
  } catch (error) {
    console.error('Create seller product failed:', error);
    res.status(500).json({ error: 'Failed to create product listing.' });
  }
});

app.patch('/api/seller/products/:id', requireAuth, requireApprovedSeller, async (req: AuthRequest & { sellerRecord?: typeof sellers.$inferSelect }, res) => {
  try {
    const seller = req.sellerRecord!;
    const productId = Number(req.params.id);
    const [existing] = await db
      .select()
      .from(products)
      .where(and(eq(products.id, productId), eq(products.sellerId, seller.id)))
      .limit(1);

    if (!existing) {
      return res.status(404).json({ error: 'Product not found in your store inventory.' });
    }

    const body = req.body || {};
    const updates: Partial<typeof products.$inferInsert> = {};
    if (typeof body.name === 'string' && body.name.trim()) updates.name = body.name.trim().slice(0, 160);
    if (typeof body.brand === 'string' && body.brand.trim()) updates.brand = body.brand.trim().slice(0, 80);
    if (typeof body.description === 'string' && body.description.trim()) updates.description = body.description.trim().slice(0, 2000);
    if (Number.isFinite(Number(body.mrp)) && Number(body.mrp) > 0) updates.mrp = Math.round(Number(body.mrp));
    if (Number.isFinite(Number(body.discountPrice)) && Number(body.discountPrice) > 0) {
      updates.discountPrice = Math.round(Number(body.discountPrice));
    }
    if (Number.isFinite(Number(body.stock)) && Number(body.stock) >= 0) updates.stock = Math.round(Number(body.stock));
    if (typeof body.batchNumber === 'string') updates.batchNumber = body.batchNumber.trim();
    if (typeof body.expiryDate === 'string') updates.expiryDate = body.expiryDate.trim();
    if (typeof body.isActive === 'boolean') updates.isActive = body.isActive;
    if (Array.isArray(body.flavors) && body.flavors.length > 0) updates.flavorsJson = JSON.stringify(body.flavors);
    if (Array.isArray(body.sizes) && body.sizes.length > 0) updates.sizesJson = JSON.stringify(body.sizes);

    const [updated] = await db.update(products).set(updates).where(eq(products.id, existing.id)).returning();
    const [enriched] = await enrichProducts([updated]);
    res.json(enriched);
  } catch (error) {
    console.error('Update seller product failed:', error);
    res.status(500).json({ error: 'Failed to update product.' });
  }
});

app.delete('/api/seller/products/:id', requireAuth, requireApprovedSeller, async (req: AuthRequest & { sellerRecord?: typeof sellers.$inferSelect }, res) => {
  try {
    const seller = req.sellerRecord!;
    const productId = Number(req.params.id);
    const deleted = await db
      .delete(products)
      .where(and(eq(products.id, productId), eq(products.sellerId, seller.id)))
      .returning();
    if (deleted.length === 0) {
      return res.status(404).json({ error: 'Product not found in your store.' });
    }
    res.json({ ok: true });
  } catch (error) {
    console.error('Delete seller product failed:', error);
    res.status(400).json({ error: 'Cannot delete a product linked to existing orders. Deactivate it instead.' });
  }
});

app.patch('/api/seller/orders/:orderId/status', requireAuth, requireApprovedSeller, async (req: AuthRequest & { sellerRecord?: typeof sellers.$inferSelect }, res) => {
  try {
    const seller = req.sellerRecord!;
    const orderId = Number(req.params.orderId);
    const { status, trackingNumber, courierName } = req.body || {};

    const allowed: OrderStatus[] = ['confirmed', 'packed', 'shipped', 'out_for_delivery', 'delivered'];
    if (!allowed.includes(status)) {
      return res.status(400).json({ error: 'Invalid seller order status.' });
    }

    const sellerLines = await db
      .select()
      .from(orderItems)
      .where(and(eq(orderItems.orderId, orderId), eq(orderItems.sellerId, seller.id)));

    if (sellerLines.length === 0) {
      return res.status(403).json({ error: 'Order does not belong to your store.' });
    }

    const [updated] = await db
      .update(orders)
      .set({
        status,
        ...(typeof trackingNumber === 'string' ? { trackingNumber: trackingNumber.trim().slice(0, 80) } : {}),
        ...(typeof courierName === 'string' && courierName.trim() ? { courierName: courierName.trim().slice(0, 80) } : {}),
      })
      .where(eq(orders.id, orderId))
      .returning();

    res.json(updated);
  } catch (error) {
    console.error('Seller order status update failed:', error);
    res.status(500).json({ error: 'Failed to update order status.' });
  }
});

// Admin console routes are mounted via adminRouter above.

// ============================================================================
// VITE DEV MIDDLEWARE / PRODUCTION STATIC SERVING
// ============================================================================

async function startServer() {
  const PORT = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Muscle Mafia server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
