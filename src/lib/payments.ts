import crypto from 'crypto';
import QRCode from 'qrcode';

export interface RazorpayConfigStatus {
  razorpayConfigured: boolean;
  razorpayWebhookConfigured: boolean;
  cashfreeConfigured: boolean;
  razorpayPublicKeyId: string | null;
}

export function getGatewayEnvStatus(): RazorpayConfigStatus {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim() || '';
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || '';
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim() || '';
  const cfAppId = process.env.CASHFREE_APP_ID?.trim() || '';
  const cfSecret = process.env.CASHFREE_SECRET_KEY?.trim() || '';

  const razorpayConfigured = Boolean(keyId && keySecret);
  return {
    razorpayConfigured,
    razorpayWebhookConfigured: Boolean(webhookSecret),
    cashfreeConfigured: Boolean(cfAppId && cfSecret),
    razorpayPublicKeyId: razorpayConfigured ? keyId : null,
  };
}

function getRazorpayAuthHeader(): string {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim() || '';
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || '';
  return `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`;
}

export function buildUpiIntentUri(params: {
  vpa: string;
  merchantName: string;
  orderNumber: string;
  transactionRef: string;
  amountInr: number;
}): string {
  const query = new URLSearchParams({
    pa: params.vpa.trim(),
    pn: params.merchantName.trim().slice(0, 60) || 'MUSCLE MAFIA',
    tr: params.transactionRef,
    tn: `Muscle Mafia Order ${params.orderNumber}`,
    am: params.amountInr.toFixed(2),
    cu: 'INR',
  });
  return `upi://pay?${query.toString()}`;
}

export async function generateQrDataUrl(payload: string): Promise<string> {
  return QRCode.toDataURL(payload, {
    errorCorrectionLevel: 'M',
    margin: 2,
    width: 340,
    color: {
      dark: '#0A0A0C',
      light: '#FFFFFF',
    },
  });
}

export async function createRazorpayOrder(params: {
  amountInr: number;
  orderNumber: string;
  transactionRef: string;
  customerEmail?: string;
}): Promise<{ id: string; amount: number; currency: string; status: string }> {
  const resp = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: getRazorpayAuthHeader(),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: Math.round(params.amountInr * 100),
      currency: 'INR',
      receipt: params.orderNumber,
      notes: {
        orderNumber: params.orderNumber,
        transactionRef: params.transactionRef,
        ...(params.customerEmail ? { customerEmail: params.customerEmail } : {}),
      },
    }),
  });

  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || !data?.id) {
    throw new Error(data?.error?.description || 'Failed to create Razorpay order.');
  }
  return {
    id: String(data.id),
    amount: Number(data.amount),
    currency: String(data.currency || 'INR'),
    status: String(data.status || 'created'),
  };
}

export async function createRazorpayDynamicQr(params: {
  amountInr: number;
  orderNumber: string;
  transactionRef: string;
  merchantName: string;
  closeByUnix: number;
}): Promise<{
  id: string;
  imageUrl: string;
  status: string;
  closeBy: number;
}> {
  const resp = await fetch('https://api.razorpay.com/v1/payments/qr_codes', {
    method: 'POST',
    headers: {
      Authorization: getRazorpayAuthHeader(),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      type: 'upi_qr',
      name: params.merchantName.slice(0, 60) || 'MUSCLE MAFIA',
      usage: 'single_use',
      fixed_amount: true,
      payment_amount: Math.round(params.amountInr * 100),
      description: `Order ${params.orderNumber}`,
      close_by: params.closeByUnix,
      notes: {
        orderNumber: params.orderNumber,
        transactionRef: params.transactionRef,
      },
    }),
  });

  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || !data?.id) {
    throw new Error(data?.error?.description || 'Failed to generate Razorpay dynamic UPI QR code.');
  }
  return {
    id: String(data.id),
    imageUrl: String(data.image_url || ''),
    status: String(data.status || 'active'),
    closeBy: Number(data.close_by || params.closeByUnix),
  };
}

export async function closeRazorpayQr(qrId: string): Promise<void> {
  if (!qrId || !getGatewayEnvStatus().razorpayConfigured) return;
  await fetch(`https://api.razorpay.com/v1/payments/qr_codes/${encodeURIComponent(qrId)}/close`, {
    method: 'POST',
    headers: { Authorization: getRazorpayAuthHeader() },
  }).catch(() => {});
}

export async function fetchRazorpayQrCapturedPayment(qrId: string): Promise<{
  paid: boolean;
  paymentId?: string;
  amountPaise?: number;
  method?: string;
  failedReason?: string;
}> {
  if (!qrId || !getGatewayEnvStatus().razorpayConfigured) {
    return { paid: false };
  }
  const resp = await fetch(
    `https://api.razorpay.com/v1/payments/qr_codes/${encodeURIComponent(qrId)}/payments`,
    {
      headers: { Authorization: getRazorpayAuthHeader() },
    }
  );
  if (!resp.ok) return { paid: false };
  const data = await resp.json().catch(() => ({}));
  const items = Array.isArray(data?.items) ? data.items : [];
  const captured = items.find((p: any) => p.status === 'captured');
  if (captured) {
    return {
      paid: true,
      paymentId: String(captured.id),
      amountPaise: Number(captured.amount),
      method: String(captured.method || 'upi'),
    };
  }
  const failed = items.find((p: any) => p.status === 'failed');
  if (failed) {
    return {
      paid: false,
      failedReason: String(failed.error_description || failed.error_reason || 'Payment failed at gateway.'),
    };
  }
  return { paid: false };
}

export async function fetchRazorpayOrderCapturedPayment(gatewayOrderId: string): Promise<{
  paid: boolean;
  paymentId?: string;
  amountPaise?: number;
  method?: string;
}> {
  if (!gatewayOrderId || !getGatewayEnvStatus().razorpayConfigured) {
    return { paid: false };
  }
  const resp = await fetch(
    `https://api.razorpay.com/v1/orders/${encodeURIComponent(gatewayOrderId)}/payments`,
    {
      headers: { Authorization: getRazorpayAuthHeader() },
    }
  );
  if (!resp.ok) return { paid: false };
  const data = await resp.json().catch(() => ({}));
  const items = Array.isArray(data?.items) ? data.items : [];
  const captured = items.find((p: any) => p.status === 'captured');
  if (captured) {
    return {
      paid: true,
      paymentId: String(captured.id),
      amountPaise: Number(captured.amount),
      method: String(captured.method || 'razorpay'),
    };
  }
  return { paid: false };
}

export async function refundRazorpayPayment(paymentId: string, amountInr?: number): Promise<{
  refundId: string;
  status: string;
}> {
  const resp = await fetch(
    `https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}/refund`,
    {
      method: 'POST',
      headers: {
        Authorization: getRazorpayAuthHeader(),
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(amountInr ? { amount: Math.round(amountInr * 100) } : {}),
    }
  );
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || !data?.id) {
    throw new Error(data?.error?.description || 'Unable to initiate gateway refund.');
  }
  return { refundId: String(data.id), status: String(data.status || 'processed') };
}

export function verifyRazorpayCheckoutSignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
}): boolean {
  const secret = process.env.RAZORPAY_KEY_SECRET?.trim() || '';
  if (!secret || !params.orderId || !params.paymentId || !params.signature) {
    return false;
  }
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${params.orderId}|${params.paymentId}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const receivedBuf = Buffer.from(params.signature.trim(), 'utf8');
  if (expectedBuf.length !== receivedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}

export function verifyRazorpayWebhookSignature(rawBody: Buffer | string, signature: string): boolean {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim() || '';
  if (!secret || !signature) return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const expectedBuf = Buffer.from(expected, 'utf8');
  const receivedBuf = Buffer.from(signature.trim(), 'utf8');
  if (expectedBuf.length !== receivedBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, receivedBuf);
}
