import { Router } from 'express';
import crypto from 'crypto';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  cartItems,
  offers,
  orderItems,
  orders,
  paymentTransactions,
  products,
  sellers,
} from '../db/schema.ts';
import { requireAuth, type AuthRequest } from '../middleware/auth.ts';
import {
  buildUpiIntentUri,
  closeRazorpayQr,
  createRazorpayDynamicQr,
  createRazorpayOrder,
  fetchRazorpayOrderCapturedPayment,
  fetchRazorpayQrCapturedPayment,
  generateQrDataUrl,
  getGatewayEnvStatus,
  verifyRazorpayCheckoutSignature,
  verifyRazorpayWebhookSignature,
} from '../lib/payments.ts';
import {
  autoExpireTransactionIfPast,
  computeConfiguredDelivery,
  deductOrderInventoryOnce,
  getStoreSettings,
  markOrderPaidVerified,
  restockOrderInventoryIfDeducted,
  serializeTransaction,
} from './marketplaceHelpers.ts';
import type { DeliveryMode } from '../types/marketplace.ts';

export const paymentRouter = Router();

paymentRouter.get('/api/config/payments', async (_req, res) => {
  try {
    const settings = await getStoreSettings();
    const env = getGatewayEnvStatus();
    res.json({
      razorpayConfigured: env.razorpayConfigured,
      razorpayWebhookConfigured: env.razorpayWebhookConfigured,
      razorpayKeyId: env.razorpayPublicKeyId,
      cashfreeConfigured: env.cashfreeConfigured,
      upiVpaConfigured: Boolean(settings.upiVpa?.trim()),
      upiMerchantName: settings.upiMerchantName,
      activeGateway: settings.activeGateway,
      codEnabled: true,
      taxPercent: settings.taxPercent,
      localDeliveryCharge: settings.localDeliveryCharge,
      panIndiaDeliveryCharge: settings.panIndiaDeliveryCharge,
      freeShippingThreshold: settings.freeShippingThreshold,
      qrExpiryMinutes: settings.qrExpiryMinutes,
      supportedOnlineMethods: [
        'Dynamic UPI QR',
        'PhonePe',
        'Google Pay',
        'Paytm',
        'BHIM UPI',
        'Debit & Credit Cards',
        'NetBanking',
      ],
    });
  } catch (error) {
    console.error('Payment config fetch failed:', error);
    res.status(500).json({ error: 'Unable to load payment configuration.' });
  }
});

paymentRouter.post('/api/orders', requireAuth, async (req: AuthRequest, res) => {
  try {
    const {
      deliveryMode = 'pan_india_shipping',
      paymentMethod = 'upi_qr',
      shippingAddress,
      offerCode,
      items: directItems,
    } = req.body || {};

    const method = String(paymentMethod || 'upi_qr');
    if (!['upi_qr', 'razorpay', 'cod'].includes(method)) {
      return res.status(400).json({ error: 'Unsupported payment method.' });
    }

    const env = getGatewayEnvStatus();
    if (method === 'razorpay' && !env.razorpayConfigured) {
      return res.status(400).json({
        error:
          'Razorpay standard checkout requires RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in server secrets. You can still generate an Order Dynamic QR or use Cash on Delivery.',
      });
    }

    const mode = deliveryMode as DeliveryMode;
    if (!['local_delivery', 'store_pickup', 'pan_india_shipping'].includes(mode)) {
      return res.status(400).json({ error: 'Invalid delivery mode.' });
    }

    const addr = shippingAddress || {};
    const pincode = mode === 'store_pickup' ? '500018' : String(addr.pincode || '').trim();
    if (!addr.recipientName?.trim() || !addr.phone?.trim()) {
      return res.status(400).json({ error: 'Recipient name and contact phone number are required.' });
    }
    if (mode !== 'store_pickup' && (!addr.line1?.trim() || !addr.city?.trim() || !addr.state?.trim())) {
      return res.status(400).json({ error: 'Full delivery address is required.' });
    }

    // Load items strictly from DB or direct Buy Now IDs (never trust client-sent prices!)
    let requestedLines: Array<{ productId: number; flavor: string; size: string; quantity: number }> = [];
    let orderedFromCart = false;

    if (Array.isArray(directItems) && directItems.length > 0) {
      requestedLines = directItems.map((i: any) => ({
        productId: Number(i.productId),
        flavor: String(i.flavor || 'Standard'),
        size: String(i.size || 'Standard'),
        quantity: Math.max(1, Math.min(20, Math.round(Number(i.quantity || 1)))),
      }));
    } else {
      const dbCart = await db
        .select()
        .from(cartItems)
        .where(eq(cartItems.userId, req.dbUser!.id));
      requestedLines = dbCart.map((c) => ({
        productId: c.productId,
        flavor: c.flavor,
        size: c.size,
        quantity: c.quantity,
      }));
      orderedFromCart = true;
    }

    if (requestedLines.length === 0) {
      return res.status(400).json({ error: 'Your cart is empty.' });
    }

    const productIds = Array.from(new Set(requestedLines.map((l) => l.productId)));
    const dbProducts = await db.select().from(products).where(inArray(products.id, productIds));
    const prodMap = new Map(dbProducts.map((p) => [p.id, p]));

    const sellerIds = Array.from(new Set(dbProducts.map((p) => p.sellerId)));
    const dbSellers = await db.select().from(sellers).where(inArray(sellers.id, sellerIds));
    const sellerMap = new Map(dbSellers.map((s) => [s.id, s]));

    let subtotal = 0;
    const preparedItems: Array<{
      product: typeof products.$inferSelect;
      seller: typeof sellers.$inferSelect;
      flavor: string;
      size: string;
      quantity: number;
      unitPrice: number;
      commissionRate: number;
      commissionAmount: number;
      sellerEarnings: number;
    }> = [];

    for (const line of requestedLines) {
      const prod = prodMap.get(line.productId);
      if (!prod || !prod.isActive) {
        return res.status(400).json({ error: 'One or more products in your order are no longer available.' });
      }
      const sel = sellerMap.get(prod.sellerId);
      if (!sel || sel.status !== 'approved') {
        return res.status(400).json({ error: `Seller for ${prod.name} is not currently verified.` });
      }
      if (prod.stock < line.quantity) {
        return res.status(400).json({ error: `Insufficient stock for ${prod.name} (${prod.stock} remaining).` });
      }
      const lineTotal = prod.discountPrice * line.quantity;
      subtotal += lineTotal;
      const commRate = sel.commissionRate;
      const commAmount = Math.round((lineTotal * commRate) / 100);
      preparedItems.push({
        product: prod,
        seller: sel,
        flavor: line.flavor,
        size: line.size,
        quantity: line.quantity,
        unitPrice: prod.discountPrice,
        commissionRate: commRate,
        commissionAmount: commAmount,
        sellerEarnings: lineTotal - commAmount,
      });
    }

    const settings = await getStoreSettings();
    const deliveryQuote = computeConfiguredDelivery(pincode, mode, subtotal, settings);
    if (!deliveryQuote.valid) {
      return res.status(400).json({ error: deliveryQuote.error || 'Pincode is not serviceable.' });
    }

    let discountAmount = 0;
    if (offerCode && String(offerCode).trim()) {
      const [foundOffer] = await db
        .select()
        .from(offers)
        .where(and(eq(offers.code, String(offerCode).trim().toUpperCase()), eq(offers.isActive, true)))
        .limit(1);
      if (foundOffer && subtotal >= foundOffer.minOrderAmount) {
        discountAmount = Math.round((subtotal * foundOffer.discountPercent) / 100);
      }
    }

    const taxableSubtotal = Math.max(0, subtotal - discountAmount);
    const taxAmount = settings.taxPercent > 0 ? Math.round((taxableSubtotal * settings.taxPercent) / 100) : 0;
    const totalAmount = Math.max(1, taxableSubtotal + taxAmount + deliveryQuote.charge);

    const uniqueSuffix = crypto.randomBytes(3).toString('hex').toUpperCase();
    const orderNumber = `MM-${Date.now().toString(36).toUpperCase()}-${uniqueSuffix}`;
    const transactionRef = `TXN-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    const [createdOrder] = await db
      .insert(orders)
      .values({
        orderNumber,
        userId: req.dbUser!.id,
        status: method === 'cod' ? 'placed' : 'pending',
        deliveryMode: mode,
        paymentMethod: method,
        paymentStatus: method === 'cod' ? 'cod_pending' : 'pending',
        shippingAddressJson: JSON.stringify({
          recipientName: String(addr.recipientName).trim(),
          phone: String(addr.phone).trim(),
          line1:
            mode === 'store_pickup'
              ? `Store Pickup — ${settings.storeAddress}`
              : String(addr.line1).trim(),
          line2: String(addr.line2 || '').trim(),
          city: mode === 'store_pickup' ? 'Hyderabad' : String(addr.city).trim(),
          state: mode === 'store_pickup' ? 'Telangana' : String(addr.state).trim(),
          pincode,
        }),
        deliveryPincode: pincode,
        subtotal,
        deliveryCharge: deliveryQuote.charge,
        discountAmount,
        taxAmount,
        totalAmount,
        inventoryDeducted: false,
        trackingNumber: '',
        courierName:
          mode === 'store_pickup'
            ? 'Muscle Mafia Flagship Pickup'
            : mode === 'local_delivery'
              ? 'Hyderabad Local Runner'
              : 'Pan-India Insured Courier',
        estimatedDelivery: deliveryQuote.eta,
      })
      .returning();

    const createdItems = await db
      .insert(orderItems)
      .values(
        preparedItems.map((item) => ({
          orderId: createdOrder.id,
          productId: item.product.id,
          sellerId: item.seller.id,
          productName: item.product.name,
          flavor: item.flavor,
          size: item.size,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          commissionRate: item.commissionRate,
          commissionAmount: item.commissionAmount,
          sellerEarnings: item.sellerEarnings,
        }))
      )
      .returning();

    let createdTransaction: typeof paymentTransactions.$inferSelect;

    if (method === 'cod') {
      // COD reserves stock immediately & creates a pending COD ledger transaction
      await deductOrderInventoryOnce(createdOrder.id, 'cod_order', req.dbUser!.fullName);
      const [codTx] = await db
        .insert(paymentTransactions)
        .values({
          transactionRef,
          orderId: createdOrder.id,
          orderNumber,
          userId: req.dbUser!.id,
          gateway: 'cod',
          gatewayMode: 'live',
          paymentMethod: 'cod',
          amount: totalAmount,
          currency: 'INR',
          status: 'pending',
        })
        .returning();
      createdTransaction = codTx;
    } else {
      // Online Payment / Dynamic UPI QR (Inventory deducted ONLY after verified payment!)
      const expiryMinutes = Math.max(5, Math.min(60, settings.qrExpiryMinutes || 15));
      const expiresAt = new Date(Date.now() + expiryMinutes * 60 * 1000);
      const closeByUnix = Math.floor(expiresAt.getTime() / 1000);

      let gateway = settings.activeGateway || 'razorpay';
      let gatewayMode: 'live' | 'test_unconfigured' = 'test_unconfigured';
      let gatewayOrderId = '';
      let gatewayQrId = '';
      let qrPayload = '';
      let qrImageUrl = '';
      const configuredVpa = (settings.upiVpa || '').trim();

      if (env.razorpayConfigured) {
        // Real live Razorpay API calls (single-use fixed-amount UPI QR + Razorpay Order)
        const [rzpOrder, rzpQr] = await Promise.all([
          createRazorpayOrder({
            amountInr: totalAmount,
            orderNumber,
            transactionRef,
            customerEmail: req.dbUser!.email,
          }),
          createRazorpayDynamicQr({
            amountInr: totalAmount,
            orderNumber,
            transactionRef,
            merchantName: settings.upiMerchantName || settings.storeName,
            closeByUnix,
          }).catch(() => null),
        ]);
        gateway = 'razorpay';
        gatewayMode = 'live';
        gatewayOrderId = rzpOrder.id;
        if (rzpQr) {
          gatewayQrId = rzpQr.id;
          qrImageUrl = rzpQr.imageUrl;
          qrPayload = `razorpay_qr:${rzpQr.id}|order:${orderNumber}|amount:${totalAmount}`;
        } else {
          qrPayload = configuredVpa
            ? buildUpiIntentUri({
                vpa: configuredVpa,
                merchantName: settings.upiMerchantName || settings.storeName,
                orderNumber,
                transactionRef,
                amountInr: totalAmount,
              })
            : `razorpay_order:${rzpOrder.id}|order:${orderNumber}|amount:${totalAmount}`;
          qrImageUrl = await generateQrDataUrl(qrPayload);
        }
      } else {
        // Gateway Test / Pre-Live Mode: Real dynamic order-bound QR generated server-side, never falsely marked paid
        gateway = configuredVpa ? 'upi_qr' : 'razorpay';
        gatewayMode = 'test_unconfigured';
        qrPayload = configuredVpa
          ? buildUpiIntentUri({
              vpa: configuredVpa,
              merchantName: settings.upiMerchantName || settings.storeName,
              orderNumber,
              transactionRef,
              amountInr: totalAmount,
            })
          : `MM-GATEWAY-TEST-QR|ORDER=${orderNumber}|TXN=${transactionRef}|AMOUNT=INR_${totalAmount.toFixed(2)}|MERCHANT=${encodeURIComponent(settings.upiMerchantName || settings.storeName)}`;
        qrImageUrl = await generateQrDataUrl(qrPayload);
      }

      const [onlineTx] = await db
        .insert(paymentTransactions)
        .values({
          transactionRef,
          orderId: createdOrder.id,
          orderNumber,
          userId: req.dbUser!.id,
          gateway,
          gatewayMode,
          gatewayOrderId,
          gatewayQrId,
          paymentMethod: method,
          amount: totalAmount,
          currency: 'INR',
          status: 'pending',
          qrPayload,
          qrImageUrl,
          upiVpa: configuredVpa,
          expiresAt,
        })
        .returning();
      createdTransaction = onlineTx;
    }

    if (orderedFromCart) {
      await db.delete(cartItems).where(eq(cartItems.userId, req.dbUser!.id));
    }

    const enrichedItems = createdItems.map((it) => ({
      ...it,
      productImage: prodMap.get(it.productId)?.imageUrl || '',
    }));

    res.status(201).json({
      ...createdOrder,
      shippingAddress: JSON.parse(createdOrder.shippingAddressJson),
      createdAt: createdOrder.createdAt.toISOString(),
      items: enrichedItems,
      transaction: serializeTransaction(createdTransaction),
      razorpayKeyId: env.razorpayPublicKeyId,
    });
  } catch (error: any) {
    console.error('Create order failed:', error);
    res.status(500).json({ error: error?.message || 'Unable to create order right now.' });
  }
});

paymentRouter.get('/api/payments/:orderNumber', requireAuth, async (req: AuthRequest, res) => {
  try {
    const orderNum = String(req.params.orderNumber || '').trim().toUpperCase();
    const [order] = await db.select().from(orders).where(eq(orders.orderNumber, orderNum)).limit(1);
    if (!order) return res.status(404).json({ error: 'Order not found.' });

    if (order.userId !== req.dbUser!.id && req.dbUser!.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized to access this payment session.' });
    }

    const [txRaw] = await db
      .select()
      .from(paymentTransactions)
      .where(eq(paymentTransactions.orderId, order.id))
      .limit(1);
    if (!txRaw) return res.status(404).json({ error: 'Payment record not found for this order.' });

    const tx = await autoExpireTransactionIfPast(txRaw);
    const [refreshedOrder] = await db.select().from(orders).where(eq(orders.id, order.id)).limit(1);
    const lines = await db.select().from(orderItems).where(eq(orderItems.orderId, order.id));
    const prodIds = Array.from(new Set(lines.map((l) => l.productId)));
    const prods = prodIds.length > 0 ? await db.select().from(products).where(inArray(products.id, prodIds)) : [];
    const prodImgMap = new Map(prods.map((p) => [p.id, p.imageUrl]));

    const env = getGatewayEnvStatus();
    const settings = await getStoreSettings();

    res.json({
      order: {
        ...(refreshedOrder || order),
        shippingAddress: JSON.parse((refreshedOrder || order).shippingAddressJson),
        createdAt: (refreshedOrder || order).createdAt.toISOString(),
        items: lines.map((l) => ({ ...l, productImage: prodImgMap.get(l.productId) || '' })),
      },
      transaction: serializeTransaction(tx),
      razorpayConfigured: env.razorpayConfigured,
      razorpayKeyId: env.razorpayPublicKeyId,
      upiMerchantName: settings.upiMerchantName,
    });
  } catch (error) {
    console.error('Get payment session failed:', error);
    res.status(500).json({ error: 'Unable to load payment details.' });
  }
});

paymentRouter.post('/api/payments/:orderNumber/check-status', requireAuth, async (req: AuthRequest, res) => {
  try {
    const orderNum = String(req.params.orderNumber || '').trim().toUpperCase();
    const [order] = await db.select().from(orders).where(eq(orders.orderNumber, orderNum)).limit(1);
    if (!order) return res.status(404).json({ error: 'Order not found.' });

    if (order.userId !== req.dbUser!.id && req.dbUser!.role !== 'admin') {
      return res.status(403).json({ error: 'Unauthorized payment status check.' });
    }

    const [txRaw] = await db
      .select()
      .from(paymentTransactions)
      .where(eq(paymentTransactions.orderId, order.id))
      .limit(1);
    if (!txRaw) return res.status(404).json({ error: 'Transaction not found.' });

    let tx = await autoExpireTransactionIfPast(txRaw);
    const env = getGatewayEnvStatus();
    let verificationMessage = '';

    if (tx.status === 'paid') {
      verificationMessage = 'Payment verified and confirmed.';
    } else if (tx.status === 'expired' || tx.status === 'cancelled' || tx.status === 'refunded') {
      verificationMessage = `Payment session is ${tx.status}.`;
    } else if (env.razorpayConfigured && tx.gatewayMode === 'live') {
      // Live server-side verification against Razorpay REST API (never trust client!)
      const qrResult = tx.gatewayQrId
        ? await fetchRazorpayQrCapturedPayment(tx.gatewayQrId)
        : { paid: false };
      const orderResult =
        !qrResult.paid && tx.gatewayOrderId
          ? await fetchRazorpayOrderCapturedPayment(tx.gatewayOrderId)
          : { paid: false };

      const captured = qrResult.paid ? qrResult : orderResult.paid ? orderResult : null;

      if (captured && captured.paymentId) {
        const expectedPaise = order.totalAmount * 100;
        if (captured.amountPaise && captured.amountPaise !== expectedPaise) {
          await db
            .update(paymentTransactions)
            .set({
              status: 'failed',
              failureReason: 'Captured amount mismatch detected during server verification.',
              updatedAt: new Date(),
            })
            .where(eq(paymentTransactions.id, tx.id));
          await db.update(orders).set({ paymentStatus: 'failed' }).where(eq(orders.id, order.id));
          verificationMessage = 'Amount mismatch detected. Payment flagged as Failed.';
        } else {
          const settled = await markOrderPaidVerified({
            transactionId: tx.id,
            gatewayPaymentId: captured.paymentId,
            paymentMethod: captured.method || tx.paymentMethod,
            actorName: 'Razorpay API Verification',
          });
          if (settled) tx = settled;
          verificationMessage = 'Payment verified via Razorpay gateway. Order confirmed!';
        }
      } else if (qrResult.failedReason) {
        const [failedTx] = await db
          .update(paymentTransactions)
          .set({
            status: 'failed',
            failureReason: qrResult.failedReason,
            updatedAt: new Date(),
          })
          .where(eq(paymentTransactions.id, tx.id))
          .returning();
        await db.update(orders).set({ paymentStatus: 'failed' }).where(eq(orders.id, order.id));
        if (failedTx) tx = failedTx;
        verificationMessage = qrResult.failedReason;
      } else {
        verificationMessage = 'Awaiting payment confirmation from Razorpay UPI gateway...';
      }
    } else {
      // Strictly honest: never simulate or falsely mark Paid without real gateway verification
      verificationMessage =
        'Gateway Test Mode active: payment stays Pending until live Razorpay API credentials and webhook secret are configured in server secrets for automated verification.';
    }

    const [refreshedOrder] = await db.select().from(orders).where(eq(orders.id, order.id)).limit(1);
    const [refreshedTx] = await db
      .select()
      .from(paymentTransactions)
      .where(eq(paymentTransactions.id, tx.id))
      .limit(1);

    res.json({
      status: (refreshedTx || tx).status,
      message: verificationMessage,
      orderStatus: (refreshedOrder || order).status,
      paymentStatus: (refreshedOrder || order).paymentStatus,
      transaction: serializeTransaction(refreshedTx || tx),
    });
  } catch (error) {
    console.error('Check payment status failed:', error);
    res.status(500).json({ error: 'Unable to verify payment status right now.' });
  }
});

paymentRouter.post('/api/payments/:orderNumber/verify', requireAuth, async (req: AuthRequest, res) => {
  try {
    const orderNum = String(req.params.orderNumber || '').trim().toUpperCase();
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body || {};

    if (!getGatewayEnvStatus().razorpayConfigured) {
      return res.status(400).json({
        error: 'Live Razorpay credentials are not configured on the server.',
      });
    }

    const [order] = await db.select().from(orders).where(eq(orders.orderNumber, orderNum)).limit(1);
    if (!order) return res.status(404).json({ error: 'Order not found.' });
    if (order.userId !== req.dbUser!.id && req.dbUser!.role !== 'admin') {
      return res.status(403).json({ error: 'Unauthorized payment verification.' });
    }

    const [tx] = await db
      .select()
      .from(paymentTransactions)
      .where(eq(paymentTransactions.orderId, order.id))
      .limit(1);
    if (!tx) return res.status(404).json({ error: 'Transaction not found.' });

    if (tx.status === 'paid') {
      return res.json({ verified: true, transaction: serializeTransaction(tx) });
    }

    if (!tx.gatewayOrderId || tx.gatewayOrderId !== String(razorpay_order_id || '')) {
      return res.status(400).json({ error: 'Gateway order ID does not match this order.' });
    }

    const valid = verifyRazorpayCheckoutSignature({
      orderId: String(razorpay_order_id || ''),
      paymentId: String(razorpay_payment_id || ''),
      signature: String(razorpay_signature || ''),
    });

    if (!valid) {
      await db
        .update(paymentTransactions)
        .set({
          status: 'failed',
          failureReason: 'Invalid cryptographic payment signature.',
          updatedAt: new Date(),
        })
        .where(eq(paymentTransactions.id, tx.id));
      await db.update(orders).set({ paymentStatus: 'failed' }).where(eq(orders.id, order.id));
      return res.status(400).json({ error: 'Payment signature verification failed.' });
    }

    const settled = await markOrderPaidVerified({
      transactionId: tx.id,
      gatewayPaymentId: String(razorpay_payment_id),
      paymentMethod: 'razorpay',
      actorName: 'Razorpay Signature Verification',
    });

    res.json({
      verified: true,
      transaction: serializeTransaction(settled || tx),
    });
  } catch (error) {
    console.error('Payment signature verification error:', error);
    res.status(500).json({ error: 'Unable to verify payment.' });
  }
});

paymentRouter.post('/api/payments/:orderNumber/cancel', requireAuth, async (req: AuthRequest, res) => {
  try {
    const orderNum = String(req.params.orderNumber || '').trim().toUpperCase();
    const [order] = await db.select().from(orders).where(eq(orders.orderNumber, orderNum)).limit(1);
    if (!order) return res.status(404).json({ error: 'Order not found.' });

    if (order.userId !== req.dbUser!.id && req.dbUser!.role !== 'admin') {
      return res.status(403).json({ error: 'Unauthorized cancellation.' });
    }

    const [tx] = await db
      .select()
      .from(paymentTransactions)
      .where(eq(paymentTransactions.orderId, order.id))
      .limit(1);
    if (!tx) return res.status(404).json({ error: 'Transaction not found.' });

    if (tx.status === 'paid' || tx.status === 'refunded') {
      return res.status(400).json({ error: 'Cannot cancel a completed or refunded payment.' });
    }

    if (tx.gatewayQrId) {
      await closeRazorpayQr(tx.gatewayQrId);
    }

    const now = new Date();
    const [cancelledTx] = await db
      .update(paymentTransactions)
      .set({
        status: 'cancelled',
        failureReason: 'Cancelled by user. QR invalidated.',
        updatedAt: now,
      })
      .where(eq(paymentTransactions.id, tx.id))
      .returning();

    await db
      .update(orders)
      .set({
        status: 'cancelled',
        paymentStatus: 'cancelled',
      })
      .where(eq(orders.id, order.id));

    await restockOrderInventoryIfDeducted(order.id, req.dbUser!.fullName);

    res.json({
      cancelled: true,
      transaction: serializeTransaction(cancelledTx || tx),
    });
  } catch (error) {
    console.error('Cancel payment failed:', error);
    res.status(500).json({ error: 'Unable to cancel payment.' });
  }
});

/**
 * Razorpay Server-to-Server Webhook Endpoint (HMAC-SHA256 verified against RAZORPAY_WEBHOOK_SECRET)
 */
paymentRouter.post('/api/webhooks/razorpay', async (req, res) => {
  try {
    const signature = String(req.headers['x-razorpay-signature'] || '');
    const rawBody: Buffer | undefined = (req as any).rawBody;

    if (!process.env.RAZORPAY_WEBHOOK_SECRET?.trim()) {
      return res.status(503).json({ error: 'RAZORPAY_WEBHOOK_SECRET is not configured on server.' });
    }
    if (!rawBody || !verifyRazorpayWebhookSignature(rawBody, signature)) {
      return res.status(401).json({ error: 'Invalid webhook signature.' });
    }

    const payload = req.body || {};
    const event = String(payload.event || '');
    const paymentEntity = payload?.payload?.payment?.entity;
    const qrEntity = payload?.payload?.qr_code?.entity;

    if (event === 'qr_code.credited' || event === 'payment.captured') {
      const qrId = qrEntity?.id ? String(qrEntity.id) : '';
      const rzpOrderId = paymentEntity?.order_id ? String(paymentEntity.order_id) : '';
      const rzpPaymentId = paymentEntity?.id ? String(paymentEntity.id) : '';
      const amountPaise = Number(paymentEntity?.amount || 0);
      const method = String(paymentEntity?.method || 'upi');

      let matchedTx: typeof paymentTransactions.$inferSelect | undefined;
      if (qrId) {
        const [found] = await db
          .select()
          .from(paymentTransactions)
          .where(eq(paymentTransactions.gatewayQrId, qrId))
          .limit(1);
        matchedTx = found;
      }
      if (!matchedTx && rzpOrderId) {
        const [found] = await db
          .select()
          .from(paymentTransactions)
          .where(eq(paymentTransactions.gatewayOrderId, rzpOrderId))
          .limit(1);
        matchedTx = found;
      }

      if (matchedTx) {
        if (amountPaise > 0 && amountPaise !== matchedTx.amount * 100) {
          await db
            .update(paymentTransactions)
            .set({
              status: 'failed',
              failureReason: 'Webhook payment amount did not match exact order total.',
              updatedAt: new Date(),
            })
            .where(eq(paymentTransactions.id, matchedTx.id));
          await db.update(orders).set({ paymentStatus: 'failed' }).where(eq(orders.id, matchedTx.orderId));
        } else {
          await markOrderPaidVerified({
            transactionId: matchedTx.id,
            gatewayPaymentId: rzpPaymentId,
            paymentMethod: method,
            actorName: `Razorpay Webhook (${event})`,
          });
        }
      }
    } else if (event === 'payment.failed' && paymentEntity?.order_id) {
      const [matchedTx] = await db
        .select()
        .from(paymentTransactions)
        .where(eq(paymentTransactions.gatewayOrderId, String(paymentEntity.order_id)))
        .limit(1);
      if (matchedTx && matchedTx.status !== 'paid') {
        await db
          .update(paymentTransactions)
          .set({
            status: 'failed',
            failureReason: String(paymentEntity.error_description || 'Payment failed at bank/UPI app.'),
            updatedAt: new Date(),
          })
          .where(eq(paymentTransactions.id, matchedTx.id));
        await db.update(orders).set({ paymentStatus: 'failed' }).where(eq(orders.id, matchedTx.orderId));
      }
    } else if (event === 'qr_code.closed' && qrEntity?.id) {
      const [matchedTx] = await db
        .select()
        .from(paymentTransactions)
        .where(eq(paymentTransactions.gatewayQrId, String(qrEntity.id)))
        .limit(1);
      if (matchedTx && matchedTx.status === 'pending') {
        await db
          .update(paymentTransactions)
          .set({ status: 'expired', updatedAt: new Date() })
          .where(eq(paymentTransactions.id, matchedTx.id));
        await db
          .update(orders)
          .set({ paymentStatus: 'expired', status: 'cancelled' })
          .where(eq(orders.id, matchedTx.orderId));
      }
    } else if (event === 'refund.created' && paymentEntity?.id) {
      const [matchedTx] = await db
        .select()
        .from(paymentTransactions)
        .where(eq(paymentTransactions.gatewayPaymentId, String(paymentEntity.id)))
        .limit(1);
      if (matchedTx) {
        await db
          .update(paymentTransactions)
          .set({ status: 'refunded', updatedAt: new Date() })
          .where(eq(paymentTransactions.id, matchedTx.id));
        await db.update(orders).set({ paymentStatus: 'refunded' }).where(eq(orders.id, matchedTx.orderId));
      }
    }

    res.json({ received: true });
  } catch (error) {
    console.error('Razorpay webhook processing failed:', error);
    res.status(500).json({ error: 'Webhook processing error.' });
  }
});

// Customer's own orders enriched with transaction info
paymentRouter.get('/api/orders/mine', requireAuth, async (req: AuthRequest, res) => {
  try {
    const myOrders = await db
      .select()
      .from(orders)
      .where(eq(orders.userId, req.dbUser!.id))
      .orderBy(desc(orders.createdAt));

    if (myOrders.length === 0) return res.json([]);
    const ids = myOrders.map((o) => o.id);
    const [items, txs] = await Promise.all([
      db.select().from(orderItems).where(inArray(orderItems.orderId, ids)),
      db.select().from(paymentTransactions).where(inArray(paymentTransactions.orderId, ids)),
    ]);

    const itemsByOrder = new Map<number, typeof items>();
    for (const item of items) {
      const list = itemsByOrder.get(item.orderId) || [];
      list.push(item);
      itemsByOrder.set(item.orderId, list);
    }
    const txByOrder = new Map(txs.map((t) => [t.orderId, serializeTransaction(t)]));

    res.json(
      myOrders.map((o) => ({
        ...o,
        shippingAddress: JSON.parse(o.shippingAddressJson),
        createdAt: o.createdAt.toISOString(),
        items: itemsByOrder.get(o.id) || [],
        transaction: txByOrder.get(o.id) || null,
      }))
    );
  } catch (error) {
    console.error('Fetch my orders failed:', error);
    res.status(500).json({ error: 'Failed to load order history.' });
  }
});
