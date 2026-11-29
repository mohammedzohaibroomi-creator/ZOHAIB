import { and, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  categories,
  inventoryLogs,
  orderItems,
  orders,
  paymentTransactions,
  products,
  reviews,
  sellers,
  storeSettings,
  users,
} from '../db/schema.ts';
import { closeRazorpayQr } from '../lib/payments.ts';
import { evaluatePincode } from '../lib/pincode.ts';
import type { DeliveryMode, PaymentStatus, SellerStatus } from '../types/marketplace.ts';

export function safeJsonArray(raw: string | null | undefined, fallback: string[]): string[] {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed.map(String) : fallback;
  } catch {
    return fallback;
  }
}

export function isSafeMediaUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

export async function getStoreSettings() {
  const existing = await db.select().from(storeSettings).limit(1);
  if (existing.length > 0) {
    return existing[0];
  }
  const [created] = await db
    .insert(storeSettings)
    .values({
      storeName: 'MUSCLE MAFIA',
      tagline: 'FUEL YOUR STRENGTH.',
      logoUrl: '',
      ownerName: 'Salar Rehman',
      contactPhone: '63012 62601',
      contactEmail: 'support@musclemafia.in',
      storeAddress: 'Natraj Nagar, Erragadda, Borabanda, Hyderabad, Telangana — 500018',
      upiVpa: '',
      upiMerchantName: 'SALEH UR REHMAN KHAN',
      activeGateway: 'razorpay',
      taxPercent: 0,
      localDeliveryCharge: 49,
      panIndiaDeliveryCharge: 99,
      freeShippingThreshold: 1999,
      qrExpiryMinutes: 15,
    })
    .returning();
  return created;
}

export function computeConfiguredDelivery(
  pincode: string,
  mode: DeliveryMode,
  subtotal: number,
  settings: typeof storeSettings.$inferSelect
): { valid: boolean; charge: number; eta: string; error?: string } {
  if (mode === 'store_pickup') {
    return { valid: true, charge: 0, eta: 'Ready in 2 hours (Natraj Nagar, Hyderabad)' };
  }
  const quote = evaluatePincode(pincode, subtotal);
  if (!quote.valid || !quote.serviceable) {
    return { valid: false, charge: 0, eta: '', error: quote.message };
  }
  if (mode === 'local_delivery' && !quote.localDeliveryAvailable) {
    return {
      valid: false,
      charge: 0,
      eta: '',
      error: 'Local delivery is available for Hyderabad pincodes (500xxx–502xxx). Choose Pan-India Shipping instead.',
    };
  }
  const freeDelivery = subtotal >= settings.freeShippingThreshold;
  const charge = freeDelivery
    ? 0
    : mode === 'local_delivery'
      ? settings.localDeliveryCharge
      : settings.panIndiaDeliveryCharge;
  return {
    valid: true,
    charge,
    eta: mode === 'local_delivery' ? 'Same Day / Next Day' : quote.estimatedDays,
  };
}

export async function enrichProducts(rawProducts: (typeof products.$inferSelect)[]) {
  if (rawProducts.length === 0) return [];
  const [allCategories, allSellers, allReviews] = await Promise.all([
    db.select().from(categories),
    db.select().from(sellers),
    db.select().from(reviews),
  ]);

  const catMap = new Map(allCategories.map((c) => [c.id, c]));
  const sellerMap = new Map(allSellers.map((s) => [s.id, s]));
  const reviewsByProduct = new Map<number, number[]>();
  for (const r of allReviews) {
    const list = reviewsByProduct.get(r.productId) || [];
    list.push(r.rating);
    reviewsByProduct.set(r.productId, list);
  }

  return rawProducts.map((p) => {
    const cat = catMap.get(p.categoryId);
    const sel = sellerMap.get(p.sellerId);
    const ratings = reviewsByProduct.get(p.id) || [];
    const avgRating = ratings.length
      ? Math.round((ratings.reduce((a, b) => a + b, 0) / ratings.length) * 10) / 10
      : 0;

    return {
      id: p.id,
      sellerId: p.sellerId,
      categoryId: p.categoryId,
      sku: p.sku || `MM-SKU-${String(p.id).padStart(4, '0')}`,
      name: p.name,
      slug: p.slug,
      brand: p.brand,
      description: p.description,
      mrp: p.mrp,
      discountPrice: p.discountPrice,
      flavors: safeJsonArray(p.flavorsJson, ['Unflavoured']),
      sizes: safeJsonArray(p.sizesJson, ['Standard']),
      stock: p.stock,
      imageUrl: p.imageUrl,
      batchNumber: p.batchNumber || '',
      expiryDate: p.expiryDate || '',
      manufacturer: p.manufacturer || '',
      distributor: p.distributor || '',
      authenticityNote: p.authenticityNote || '',
      isFeatured: p.isFeatured,
      isBestSeller: p.isBestSeller,
      isTrending: p.isTrending,
      isSampleListing: p.isSampleListing,
      isActive: p.isActive,
      popularityScore: p.popularityScore,
      createdAt: p.createdAt.toISOString(),
      categoryName: cat?.name || 'Supplements',
      categorySlug: cat?.slug || 'supplements',
      sellerName: sel?.shopName || 'Verified Seller',
      sellerCity: sel?.city || 'Hyderabad',
      sellerState: sel?.state || 'Telangana',
      sellerStatus: (sel?.status || 'pending') as SellerStatus,
      avgRating,
      reviewCount: ratings.length,
    };
  });
}

export function serializeTransaction(
  tx: typeof paymentTransactions.$inferSelect,
  userMap?: Map<number, typeof users.$inferSelect>
) {
  const u = userMap?.get(tx.userId);
  return {
    id: tx.id,
    transactionRef: tx.transactionRef,
    orderId: tx.orderId,
    orderNumber: tx.orderNumber,
    userId: tx.userId,
    gateway: tx.gateway,
    gatewayMode: tx.gatewayMode,
    gatewayOrderId: tx.gatewayOrderId || '',
    gatewayPaymentId: tx.gatewayPaymentId || '',
    gatewayQrId: tx.gatewayQrId || '',
    paymentMethod: tx.paymentMethod,
    amount: tx.amount,
    currency: tx.currency,
    status: tx.status as PaymentStatus,
    qrPayload: tx.qrPayload || '',
    qrImageUrl: tx.qrImageUrl || '',
    upiVpa: tx.upiVpa || '',
    expiresAt: tx.expiresAt ? tx.expiresAt.toISOString() : null,
    paidAt: tx.paidAt ? tx.paidAt.toISOString() : null,
    failureReason: tx.failureReason || '',
    createdAt: tx.createdAt.toISOString(),
    updatedAt: tx.updatedAt.toISOString(),
    ...(u ? { customerName: u.fullName, customerEmail: u.email } : {}),
  };
}

/**
 * Atomically deducts inventory for an order exactly ONCE (prevents duplicate webhook/poll deduction).
 */
export async function deductOrderInventoryOnce(
  orderId: number,
  reason: 'order_paid' | 'cod_order',
  actorName: string
): Promise<boolean> {
  const claimed = await db
    .update(orders)
    .set({ inventoryDeducted: true })
    .where(and(eq(orders.id, orderId), eq(orders.inventoryDeducted, false)))
    .returning({ id: orders.id });

  if (claimed.length === 0) {
    return false;
  }

  const lines = await db.select().from(orderItems).where(eq(orderItems.orderId, orderId));
  for (const line of lines) {
    const [prod] = await db.select().from(products).where(eq(products.id, line.productId)).limit(1);
    if (!prod) continue;
    const prevStock = prod.stock;
    const nextStock = Math.max(0, prevStock - line.quantity);
    await db
      .update(products)
      .set({
        stock: nextStock,
        popularityScore: prod.popularityScore + line.quantity * 2,
      })
      .where(eq(products.id, prod.id));

    await db.insert(inventoryLogs).values({
      productId: prod.id,
      orderId,
      changeDelta: -(prevStock - nextStock),
      previousStock: prevStock,
      newStock: nextStock,
      reason,
      actorName,
    });
  }
  return true;
}

/**
 * Atomically restocks inventory if an order that already deducted inventory is cancelled/refunded.
 */
export async function restockOrderInventoryIfDeducted(
  orderId: number,
  actorName: string
): Promise<boolean> {
  const claimed = await db
    .update(orders)
    .set({ inventoryDeducted: false })
    .where(and(eq(orders.id, orderId), eq(orders.inventoryDeducted, true)))
    .returning({ id: orders.id });

  if (claimed.length === 0) {
    return false;
  }

  const lines = await db.select().from(orderItems).where(eq(orderItems.orderId, orderId));
  for (const line of lines) {
    const [prod] = await db.select().from(products).where(eq(products.id, line.productId)).limit(1);
    if (!prod) continue;
    const prevStock = prod.stock;
    const nextStock = prevStock + line.quantity;
    await db.update(products).set({ stock: nextStock }).where(eq(products.id, prod.id));
    await db.insert(inventoryLogs).values({
      productId: prod.id,
      orderId,
      changeDelta: line.quantity,
      previousStock: prevStock,
      newStock: nextStock,
      reason: 'order_cancelled_restock',
      actorName,
    });
  }
  return true;
}

/**
 * Server-verified payment settlement (called ONLY after verified Razorpay HMAC signature / gateway capture).
 */
export async function markOrderPaidVerified(params: {
  transactionId: number;
  gatewayPaymentId: string;
  paymentMethod?: string;
  actorName?: string;
}) {
  const [tx] = await db
    .select()
    .from(paymentTransactions)
    .where(eq(paymentTransactions.id, params.transactionId))
    .limit(1);

  if (!tx) return null;
  if (tx.status === 'paid' || tx.status === 'refunded') {
    return tx;
  }

  const now = new Date();
  const [updatedTx] = await db
    .update(paymentTransactions)
    .set({
      status: 'paid',
      gatewayPaymentId: params.gatewayPaymentId || tx.gatewayPaymentId,
      paymentMethod: params.paymentMethod || tx.paymentMethod,
      paidAt: now,
      failureReason: '',
      updatedAt: now,
    })
    .where(eq(paymentTransactions.id, tx.id))
    .returning();

  const [existingOrder] = await db
    .select()
    .from(orders)
    .where(eq(orders.id, tx.orderId))
    .limit(1);

  if (existingOrder) {
    const nextOrderStatus =
      existingOrder.status === 'pending' || existingOrder.status === 'placed'
        ? 'confirmed'
        : existingOrder.status;

    await db
      .update(orders)
      .set({
        paymentStatus: 'paid',
        status: nextOrderStatus,
      })
      .where(eq(orders.id, existingOrder.id));

    await deductOrderInventoryOnce(
      existingOrder.id,
      'order_paid',
      params.actorName || 'Payment Gateway'
    );
  }

  return updatedTx;
}

/**
 * Checks whether a pending QR transaction has passed its expiry time, expiring & closing it cleanly.
 */
export async function autoExpireTransactionIfPast(
  tx: typeof paymentTransactions.$inferSelect
): Promise<typeof paymentTransactions.$inferSelect> {
  if (
    (tx.status === 'pending' || tx.status === 'processing') &&
    tx.expiresAt &&
    tx.expiresAt.getTime() <= Date.now()
  ) {
    if (tx.gatewayQrId) {
      await closeRazorpayQr(tx.gatewayQrId);
    }
    const now = new Date();
    const [expiredTx] = await db
      .update(paymentTransactions)
      .set({
        status: 'expired',
        failureReason: 'Payment QR code expired before confirmation.',
        updatedAt: now,
      })
      .where(eq(paymentTransactions.id, tx.id))
      .returning();

    await db
      .update(orders)
      .set({
        paymentStatus: 'expired',
        status: 'cancelled',
      })
      .where(and(eq(orders.id, tx.orderId), eq(orders.paymentStatus, 'pending')));

    return expiredTx || tx;
  }
  return tx;
}
