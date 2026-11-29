import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
  Printer,
  QrCode,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { apiFetch, formatINR } from '../lib/api.ts';
import { SafeImage } from './SafeImage.tsx';
import type { Order, PaymentStatus, PaymentTransaction } from '../types/marketplace.ts';

interface DynamicQrPaymentViewProps {
  order: Order;
  initialTransaction: PaymentTransaction;
  razorpayConfigured: boolean;
  razorpayKeyId?: string | null;
  upiMerchantName?: string;
  onTrackOrder: (order: Order) => void;
  onContinueShopping: () => void;
  onNotify: (text: string, type?: 'success' | 'error' | 'info') => void;
}

const STATUS_META: Record<
  string,
  { label: string; badgeClass: string; desc: string }
> = {
  pending: {
    label: 'Pending',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
    desc: 'Scan the QR code with PhonePe, Google Pay, Paytm, or BHIM UPI to pay the exact pre-filled amount.',
  },
  processing: {
    label: 'Processing',
    badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
    desc: 'Verifying payment confirmation with the gateway...',
  },
  paid: {
    label: 'Paid',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
    desc: 'Payment verified securely by the server. Your order is confirmed and inventory has been reserved.',
  },
  failed: {
    label: 'Failed',
    badgeClass: 'bg-red-500/15 text-red-300 border-red-500/35',
    desc: 'Payment could not be completed or failed gateway verification.',
  },
  expired: {
    label: 'Expired',
    badgeClass: 'bg-zinc-700/40 text-zinc-300 border-zinc-600/50',
    desc: 'This payment QR code has expired and has been invalidated. Place a fresh order to generate a new QR.',
  },
  cancelled: {
    label: 'Cancelled',
    badgeClass: 'bg-red-950/60 text-red-300 border-red-500/30',
    desc: 'Payment was cancelled and this order QR code has been permanently invalidated.',
  },
  refunded: {
    label: 'Refunded',
    badgeClass: 'bg-purple-500/15 text-purple-300 border-purple-500/35',
    desc: 'This payment has been refunded via the payment gateway.',
  },
};

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if ((window as any).Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function DynamicQrPaymentView({
  order: initialOrder,
  initialTransaction,
  razorpayConfigured,
  razorpayKeyId,
  upiMerchantName,
  onTrackOrder,
  onContinueShopping,
  onNotify,
}: DynamicQrPaymentViewProps) {
  const [order, setOrder] = useState<Order>(initialOrder);
  const [tx, setTx] = useState<PaymentTransaction>(initialTransaction);
  const [checking, setChecking] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [openingCheckout, setOpeningCheckout] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [secondsLeft, setSecondsLeft] = useState<number>(() => {
    if (!initialTransaction.expiresAt) return 0;
    return Math.max(0, Math.floor((new Date(initialTransaction.expiresAt).getTime() - Date.now()) / 1000));
  });

  const checkStatus = useCallback(
    async (silent = false) => {
      if (!silent) setChecking(true);
      try {
        const res = await apiFetch<{
          status: PaymentStatus;
          message: string;
          orderStatus: Order['status'];
          paymentStatus: PaymentStatus;
          transaction: PaymentTransaction;
        }>(`/api/payments/${encodeURIComponent(order.orderNumber)}/check-status`, {
          method: 'POST',
          requireToken: true,
        });
        setTx(res.transaction);
        setOrder((prev) => ({
          ...prev,
          status: res.orderStatus,
          paymentStatus: res.paymentStatus,
        }));
        setStatusMessage(res.message);
        if (!silent) {
          if (res.status === 'paid') {
            onNotify('Payment verified and order confirmed!', 'success');
          } else if (res.status === 'expired' || res.status === 'failed') {
            onNotify(res.message, 'error');
          } else {
            onNotify(res.message, 'info');
          }
        }
      } catch (err: any) {
        if (!silent) onNotify(err?.message || 'Unable to check payment status.', 'error');
      } finally {
        if (!silent) setChecking(false);
      }
    },
    [order.orderNumber, onNotify]
  );

  // Countdown timer
  useEffect(() => {
    if (tx.status !== 'pending' && tx.status !== 'processing') return;
    if (!tx.expiresAt) return;

    const tick = () => {
      const remaining = Math.max(
        0,
        Math.floor((new Date(tx.expiresAt!).getTime() - Date.now()) / 1000)
      );
      setSecondsLeft(remaining);
      if (remaining === 0) {
        checkStatus(true);
      }
    };
    tick();
    const interval = window.setInterval(tick, 1000);
    return () => window.clearInterval(interval);
  }, [tx.expiresAt, tx.status, checkStatus]);

  // Automatic background polling when Live Razorpay QR is pending
  useEffect(() => {
    if (tx.status !== 'pending' || tx.gatewayMode !== 'live') return;
    const poll = window.setInterval(() => {
      checkStatus(true);
    }, 8000);
    return () => window.clearInterval(poll);
  }, [tx.status, tx.gatewayMode, checkStatus]);

  const handleCancelPayment = async () => {
    setCancelling(true);
    try {
      const res = await apiFetch<{ cancelled: boolean; transaction: PaymentTransaction }>(
        `/api/payments/${encodeURIComponent(order.orderNumber)}/cancel`,
        {
          method: 'POST',
          requireToken: true,
        }
      );
      setTx(res.transaction);
      setOrder((prev) => ({ ...prev, status: 'cancelled', paymentStatus: 'cancelled' }));
      setStatusMessage('Payment cancelled and QR code invalidated.');
      onNotify('Payment cancelled. This QR code can no longer be used.', 'info');
    } catch (err: any) {
      onNotify(err?.message || 'Failed to cancel payment.', 'error');
    } finally {
      setCancelling(false);
    }
  };

  const handleOpenRazorpayCheckout = async () => {
    if (!razorpayConfigured || !razorpayKeyId || !tx.gatewayOrderId) {
      onNotify('Live Razorpay credentials are not configured on the server.', 'error');
      return;
    }
    setOpeningCheckout(true);
    try {
      const loaded = await loadRazorpayScript();
      if (!loaded) {
        onNotify('Unable to load Razorpay Checkout script.', 'error');
        return;
      }
      const RazorpayCtor = (window as any).Razorpay;
      const rzp = new RazorpayCtor({
        key: razorpayKeyId,
        amount: tx.amount * 100,
        currency: 'INR',
        name: 'MUSCLE MAFIA',
        description: `Order ${order.orderNumber}`,
        order_id: tx.gatewayOrderId,
        prefill: {
          name: order.shippingAddress.recipientName,
          contact: order.shippingAddress.phone,
        },
        theme: { color: '#E0231C' },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            const verified = await apiFetch<{
              verified: boolean;
              transaction: PaymentTransaction;
            }>(`/api/payments/${encodeURIComponent(order.orderNumber)}/verify`, {
              method: 'POST',
              requireToken: true,
              body: JSON.stringify(response),
            });
            setTx(verified.transaction);
            setOrder((prev) => ({ ...prev, status: 'confirmed', paymentStatus: 'paid' }));
            setStatusMessage('Payment signature verified securely by server.');
            onNotify('Payment verified! Your order is confirmed.', 'success');
          } catch (err: any) {
            onNotify(err?.message || 'Server payment verification failed.', 'error');
          }
        },
      });
      rzp.open();
    } finally {
      setOpeningCheckout(false);
    }
  };

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');
  const statusInfo = STATUS_META[tx.status] || STATUS_META.pending;
  const isTerminalInvalid =
    tx.status === 'expired' || tx.status === 'cancelled' || tx.status === 'failed';
  const isPaid = tx.status === 'paid';
  const totalQty = order.items.reduce((sum, i) => sum + i.quantity, 0);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-white/[0.08]">
        <div>
          <p className="text-xs font-semibold text-[#F97316] tracking-wider uppercase">
            Dynamic UPI &amp; Gateway Payment
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-white mt-1">
            {isPaid ? 'Payment Verified & Confirmed' : `Complete Payment — ${order.orderNumber}`}
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-semibold ${statusInfo.badgeClass}`}
          >
            {isPaid ? (
              <CheckCircle2 className="w-3.5 h-3.5" />
            ) : isTerminalInvalid ? (
              <XCircle className="w-3.5 h-3.5" />
            ) : (
              <Clock className="w-3.5 h-3.5" />
            )}
            <span>Payment Status: {statusInfo.label}</span>
          </span>
        </div>
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Dynamic QR Card / Verified Receipt */}
        <div className="lg:col-span-6 p-6 sm:p-7 rounded-xl bg-[#141418] border border-white/[0.1] space-y-6">
          {isPaid ? (
            <div className="text-center space-y-5 py-4">
              <div className="w-16 h-16 rounded-full bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-9 h-9 text-emerald-400" />
              </div>
              <div>
                <h2 className="font-display text-2xl font-bold text-white">
                  {formatINR(tx.amount)} Paid Successfully
                </h2>
                <p className="text-xs text-zinc-400 mt-1">
                  Verified through payment gateway · Inventory reserved automatically
                </p>
              </div>

              <div className="text-left p-4 rounded-lg bg-[#0A0A0C] border border-white/[0.08] space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-zinc-500">Order ID</span>
                  <span className="font-mono text-white font-semibold">{order.orderNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-zinc-500">Transaction Ref</span>
                  <span className="font-mono text-zinc-200">{tx.transactionRef}</span>
                </div>
                {tx.gatewayPaymentId && (
                  <div className="flex justify-between">
                    <span className="text-zinc-500">Gateway Payment ID</span>
                    <span className="font-mono text-emerald-400">{tx.gatewayPaymentId}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-zinc-500">Paid At</span>
                  <span className="font-mono text-zinc-300">
                    {tx.paidAt ? new Date(tx.paidAt).toLocaleString('en-IN') : 'Confirmed'}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => onTrackOrder(order)}
                  className="px-5 py-2.5 rounded-md bg-[#E0231C] hover:bg-[#c81e18] text-white text-xs font-semibold cursor-pointer"
                >
                  Track Shipment
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-md border border-white/[0.15] text-zinc-200 hover:text-white text-xs font-semibold cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Receipt</span>
                </button>
                <button
                  type="button"
                  onClick={onContinueShopping}
                  className="px-4 py-2.5 rounded-md border border-white/[0.12] text-zinc-300 text-xs font-semibold cursor-pointer"
                >
                  Continue Shopping
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <QrCode className="w-5 h-5 text-[#F97316]" />
                  <div>
                    <h2 className="text-sm font-semibold text-white">Scan &amp; Pay with UPI</h2>
                    <p className="text-[11px] text-zinc-400">
                      Payee: {upiMerchantName || 'MUSCLE MAFIA'}
                    </p>
                  </div>
                </div>

                {(tx.status === 'pending' || tx.status === 'processing') && tx.expiresAt && (
                  <div
                    className={`px-3 py-1.5 rounded-md border font-mono tabular-nums text-xs font-bold flex items-center gap-1.5 ${
                      secondsLeft <= 120
                        ? 'bg-red-500/15 border-red-500/40 text-red-300'
                        : 'bg-[#0A0A0C] border-white/[0.12] text-[#D4A017]'
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5" />
                    <span>
                      {mins}:{secs}
                    </span>
                  </div>
                )}
              </div>

              {/* QR Display Container */}
              <div className="relative flex flex-col items-center justify-center p-6 rounded-xl bg-white text-zinc-950">
                <div className="flex items-center gap-2 text-[11px] font-bold tracking-wider uppercase text-zinc-700 mb-3">
                  <span>PhonePe</span>
                  <span>·</span>
                  <span>Google Pay</span>
                  <span>·</span>
                  <span>Paytm</span>
                  <span>·</span>
                  <span>BHIM UPI</span>
                </div>

                {tx.qrImageUrl ? (
                  <div className="relative">
                    <img
                      src={tx.qrImageUrl}
                      alt={`Dynamic payment QR for order ${order.orderNumber}`}
                      className={`w-60 h-60 object-contain rounded-lg border border-zinc-200 ${
                        isTerminalInvalid ? 'opacity-20 blur-[2px]' : ''
                      }`}
                    />
                    {isTerminalInvalid && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-4">
                        <XCircle className="w-10 h-10 text-red-600 mb-1" />
                        <span className="text-sm font-bold text-red-700 uppercase">
                          QR {tx.status}
                        </span>
                        <span className="text-[11px] text-zinc-700 mt-0.5">
                          Invalidated — Single-use QR cannot be reused
                        </span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="w-60 h-60 flex items-center justify-center bg-zinc-100 rounded-lg text-xs text-zinc-500">
                    QR unavailable
                  </div>
                )}

                <div className="mt-4 text-center">
                  <p className="text-[11px] text-zinc-500 uppercase tracking-wider">
                    Pre-Filled Exact Payable Amount
                  </p>
                  <p className="font-mono tabular-nums text-2xl font-extrabold text-zinc-950">
                    {formatINR(tx.amount)}
                  </p>
                  <p className="font-mono text-[11px] text-zinc-600 mt-0.5">
                    Order: {order.orderNumber} · Ref: {tx.transactionRef}
                  </p>
                </div>
              </div>

              {/* Gateway Mode Honesty Notice */}
              {tx.gatewayMode === 'test_unconfigured' ? (
                <div className="p-3.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 space-y-1">
                  <p className="font-semibold flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" />
                    <span>Gateway Test / Pre-Live Mode</span>
                  </p>
                  <p className="text-amber-100/80 leading-relaxed">
                    This single-use dynamic QR is cryptographically bound to Order{' '}
                    <strong className="font-mono">{order.orderNumber}</strong> for{' '}
                    <strong className="font-mono">{formatINR(tx.amount)}</strong>. Automated payment
                    verification &amp; instant settlement activate once{' '}
                    <code className="font-mono text-amber-300">RAZORPAY_KEY_ID</code>,{' '}
                    <code className="font-mono text-amber-300">RAZORPAY_KEY_SECRET</code>, and{' '}
                    <code className="font-mono text-amber-300">RAZORPAY_WEBHOOK_SECRET</code> are
                    configured on the server. Payments are never simulated or falsely marked as Paid.
                  </p>
                </div>
              ) : (
                <div className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-200 flex items-start gap-2">
                  <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-400 mt-0.5" />
                  <span>
                    Live Razorpay UPI QR active. Status refreshes automatically once your UPI app
                    confirms settlement.
                  </span>
                </div>
              )}

              {statusMessage && (
                <p className="text-xs text-zinc-300 bg-[#0A0A0C] border border-white/[0.08] rounded-md px-3.5 py-2.5">
                  {statusMessage}
                </p>
              )}

              {/* Actions */}
              <div className="space-y-2.5">
                {!isTerminalInvalid && (
                  <button
                    type="button"
                    onClick={() => checkStatus(false)}
                    disabled={checking}
                    className="w-full py-3 px-4 rounded-md bg-[#E0231C] hover:bg-[#c81e18] disabled:opacity-50 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {checking ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <RefreshCw className="w-4 h-4" />
                    )}
                    <span>{checking ? 'Verifying with Gateway...' : 'Check Payment Status'}</span>
                  </button>
                )}

                {!isTerminalInvalid && razorpayConfigured && tx.gatewayOrderId && (
                  <button
                    type="button"
                    onClick={handleOpenRazorpayCheckout}
                    disabled={openingCheckout}
                    className="w-full py-2.5 px-4 rounded-md bg-[#1C1C22] hover:bg-[#272730] border border-white/[0.12] text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <CreditCard className="w-4 h-4 text-[#D4A017]" />
                    <span>
                      {openingCheckout
                        ? 'Opening Razorpay...'
                        : 'Pay with Cards / NetBanking / UPI Apps (Razorpay)'}
                    </span>
                  </button>
                )}

                {!isTerminalInvalid ? (
                  <button
                    type="button"
                    onClick={handleCancelPayment}
                    disabled={cancelling}
                    className="w-full py-2.5 px-4 rounded-md border border-red-500/35 text-red-300 hover:bg-red-950/30 text-xs font-semibold cursor-pointer"
                  >
                    {cancelling ? 'Cancelling & Invalidating QR...' : 'Cancel Payment'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onContinueShopping}
                    className="w-full py-3 px-4 rounded-md bg-[#1C1C22] hover:bg-[#272730] text-white text-xs font-semibold cursor-pointer"
                  >
                    Return to Storefront
                  </button>
                )}
              </div>
            </>
          )}
        </div>

        {/* Right Column: Full Order & Price Breakdown */}
        <div className="lg:col-span-6 p-6 sm:p-7 rounded-xl bg-[#141418] border border-white/[0.08] space-y-6">
          <div>
            <h2 className="font-display text-2xl font-bold text-white">Order Breakdown</h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Order ID <span className="font-mono text-zinc-200">{order.orderNumber}</span> ·{' '}
              {totalQty} {totalQty === 1 ? 'unit' : 'units'} · Server-locked payable total
            </p>
          </div>

          {/* Product Items with Images */}
          <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
            {order.items.map((item) => (
              <div
                key={item.id}
                className="flex items-center gap-3.5 p-3 rounded-lg bg-[#0A0A0C] border border-white/[0.06]"
              >
                <div className="w-14 h-14 rounded-md overflow-hidden bg-[#18181D] shrink-0">
                  <SafeImage
                    src={item.productImage || '/src/assets/images/product_whey_protein_1795886735928.jpg'}
                    alt={item.productName}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-white truncate">{item.productName}</p>
                  <p className="text-[11px] text-zinc-400 mt-0.5">
                    {item.flavor} · {item.size}
                  </p>
                  <p className="text-[11px] font-mono text-zinc-400 mt-0.5">
                    {formatINR(item.unitPrice)} × {item.quantity}
                  </p>
                </div>
                <div className="text-right font-mono tabular-nums text-xs font-bold text-white shrink-0">
                  {formatINR(item.unitPrice * item.quantity)}
                </div>
              </div>
            ))}
          </div>

          {/* Exact Payable Summary */}
          <div className="pt-4 border-t border-white/[0.08] space-y-2.5 text-xs">
            <div className="flex justify-between text-zinc-400">
              <span>Product Subtotal ({totalQty} items)</span>
              <span className="font-mono tabular-nums text-zinc-100">{formatINR(order.subtotal)}</span>
            </div>
            <div className="flex justify-between text-emerald-400">
              <span>Discount</span>
              <span className="font-mono tabular-nums">
                {order.discountAmount > 0 ? `-${formatINR(order.discountAmount)}` : '₹0'}
              </span>
            </div>
            <div className="flex justify-between text-zinc-400">
              <span>Applicable GST / Tax</span>
              <span className="font-mono tabular-nums text-zinc-100">
                {order.taxAmount > 0 ? formatINR(order.taxAmount) : 'Included (₹0)'}
              </span>
            </div>
            <div className="flex justify-between text-zinc-400">
              <span>Delivery Charges ({order.deliveryMode.replace(/_/g, ' ')})</span>
              <span className="font-mono tabular-nums text-zinc-100">
                {order.deliveryCharge === 0 ? 'FREE' : formatINR(order.deliveryCharge)}
              </span>
            </div>
            <div className="flex justify-between text-base font-bold text-white pt-3 border-t border-white/[0.1]">
              <span>Total Payable Amount</span>
              <span className="font-mono tabular-nums text-[#D4A017]">{formatINR(order.totalAmount)}</span>
            </div>
          </div>

          {/* Delivery & Security Guarantees */}
          <div className="p-4 rounded-lg bg-[#0A0A0C] border border-white/[0.08] space-y-2 text-xs text-zinc-400">
            <p className="text-zinc-200 font-semibold">Delivery &amp; Payment Security</p>
            <p>
              Ship to: <span className="text-zinc-200">{order.shippingAddress.recipientName}</span>,{' '}
              {order.shippingAddress.line1}, {order.shippingAddress.city}, {order.shippingAddress.state}{' '}
              — <span className="font-mono">{order.deliveryPincode}</span>
            </p>
            <p className="text-[11px] text-zinc-500">
              Amount is locked server-side and cannot be altered. Each QR code is bound 1-to-1 to Order{' '}
              {order.orderNumber} and verified via server-side gateway APIs &amp; HMAC-SHA256 webhooks.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
