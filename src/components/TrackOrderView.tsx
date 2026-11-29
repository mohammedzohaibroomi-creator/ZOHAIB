import { useEffect, useState } from 'react';
import { CheckCircle2, Package, Search, Truck } from 'lucide-react';
import { apiFetch, formatINR } from '../lib/api.ts';
import type { OrderStatus } from '../types/marketplace.ts';

interface TrackOrderViewProps {
  initialOrderNumber?: string;
}

interface TrackingResult {
  orderNumber: string;
  status: OrderStatus;
  deliveryMode: string;
  paymentMethod: string;
  paymentStatus: string;
  deliveryPincode: string;
  trackingNumber: string;
  courierName: string;
  estimatedDelivery: string;
  totalAmount: number;
  itemCount: number;
  createdAt: string;
  items: Array<{ productName: string; quantity: number; flavor: string; size: string }>;
}

const STEPS: Array<{ key: OrderStatus; label: string }> = [
  { key: 'placed', label: 'Order Placed' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'processing', label: 'Processing' },
  { key: 'packed', label: 'Batch Packed' },
  { key: 'shipped', label: 'Dispatched' },
  { key: 'delivered', label: 'Delivered' },
];

function getStepIndex(status: OrderStatus): number {
  if (status === 'pending') return 0;
  if (status === 'out_for_delivery') return 4;
  return STEPS.findIndex((s) => s.key === status);
}

export function TrackOrderView({ initialOrderNumber }: TrackOrderViewProps) {
  const [orderNum, setOrderNum] = useState(initialOrderNumber || '');
  const [result, setResult] = useState<TrackingResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lookup = async (target: string) => {
    const clean = target.trim().toUpperCase();
    if (!clean) return;
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<TrackingResult>(`/api/orders/track/${encodeURIComponent(clean)}`);
      setResult(data);
    } catch (err: any) {
      setResult(null);
      setError(err?.message || 'No shipment found for this order number.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialOrderNumber) {
      setOrderNum(initialOrderNumber);
      lookup(initialOrderNumber);
    }
  }, [initialOrderNumber]);

  const currentIdx = result ? getStepIndex(result.status) : -1;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div>
        <h1 className="font-display text-4xl font-bold text-white">Track Your Order</h1>
        <p className="text-sm text-zinc-400 mt-1">
          Enter your Muscle Mafia order number to inspect live fulfillment status, payment verification, and courier tracking details.
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          lookup(orderNum);
        }}
        className="flex flex-col sm:flex-row gap-3"
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={orderNum}
            onChange={(e) => setOrderNum(e.target.value.toUpperCase())}
            placeholder="Enter Order ID (e.g. MM-XXXXXX-123)"
            className="w-full pl-10 pr-4 py-3 text-sm font-mono bg-[#141418] border border-white/[0.12] rounded-md text-white uppercase focus:outline-none focus:border-[#E0231C]"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="px-6 py-3 rounded-md bg-[#E0231C] hover:bg-[#c81e18] text-white text-sm font-semibold whitespace-nowrap cursor-pointer"
        >
          {loading ? 'Searching...' : 'Track Shipment'}
        </button>
      </form>

      {error && (
        <div className="p-5 rounded-lg bg-red-950/30 border border-red-500/30 text-sm text-red-300">
          {error}
        </div>
      )}

      {result && (
        <div className="p-6 sm:p-8 rounded-xl bg-[#141418] border border-white/[0.08] space-y-8">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-6 border-b border-white/[0.08]">
            <div>
              <p className="text-xs text-zinc-400">Order Number</p>
              <h2 className="font-mono text-2xl font-bold text-white mt-0.5">{result.orderNumber}</h2>
              <p className="text-xs text-zinc-500 mt-1">
                Placed {new Date(result.createdAt).toLocaleString('en-IN')} · Pincode {result.deliveryPincode}
              </p>
              <div className="flex flex-wrap items-center gap-2 mt-2">
                <span className="text-[11px] font-mono uppercase px-2 py-0.5 rounded bg-white/[0.06] text-zinc-300">
                  {result.paymentMethod.replace(/_/g, ' ')}
                </span>
                <span
                  className={`text-[11px] font-semibold uppercase px-2 py-0.5 rounded ${
                    result.paymentStatus === 'paid'
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : result.paymentStatus === 'pending' || result.paymentStatus === 'processing'
                        ? 'bg-amber-500/15 text-amber-300'
                        : result.paymentStatus === 'cod_pending'
                          ? 'bg-sky-500/15 text-sky-300'
                          : 'bg-red-500/15 text-red-300'
                  }`}
                >
                  Payment: {result.paymentStatus.replace(/_/g, ' ')}
                </span>
              </div>
            </div>
            <div className="text-right">
              <p className="text-xs text-zinc-400">Order Total</p>
              <p className="font-mono tabular-nums text-xl font-bold text-white mt-0.5">
                {formatINR(result.totalAmount)}
              </p>
              <p className="text-xs text-[#F97316] capitalize mt-0.5">
                {result.deliveryMode.replace(/_/g, ' ')}
              </p>
            </div>
          </div>

          {/* Progress Steps */}
          {result.status === 'cancelled' ? (
            <div className="p-4 rounded-lg bg-red-950/30 border border-red-500/30 text-sm text-red-300">
              This order has been cancelled. Contact Muscle Mafia Support (+91 63012 62601) for assistance.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
              {STEPS.map((step, idx) => {
                const done = idx <= currentIdx;
                return (
                  <div
                    key={step.key}
                    className={`p-3 rounded-lg border text-xs ${
                      done
                        ? 'bg-[#E0231C]/15 border-[#E0231C]/60 text-white'
                        : 'bg-[#0A0A0C] border-white/[0.06] text-zinc-500'
                    }`}
                  >
                    <CheckCircle2
                      className={`w-4 h-4 mb-2 ${done ? 'text-[#E0231C]' : 'text-zinc-700'}`}
                    />
                    <p className="font-medium leading-snug">{step.label}</p>
                  </div>
                );
              })}
            </div>
          )}

          {/* Courier Metadata */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-lg bg-[#0A0A0C] border border-white/[0.08] text-xs">
            <div>
              <p className="text-zinc-500 flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-[#F97316]" />
                <span>Courier / Dispatch</span>
              </p>
              <p className="text-zinc-200 font-medium mt-1">{result.courierName}</p>
            </div>
            <div>
              <p className="text-zinc-500 flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5 text-[#D4A017]" />
                <span>AWB / Tracking Code</span>
              </p>
              <p className="font-mono text-zinc-200 font-medium mt-1">{result.trackingNumber}</p>
            </div>
            <div>
              <p className="text-zinc-500">Estimated Delivery</p>
              <p className="text-zinc-200 font-medium mt-1">{result.estimatedDelivery}</p>
            </div>
          </div>

          {/* Items */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-zinc-400">Items in Shipment ({result.itemCount})</h3>
            {result.items.map((item, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between text-xs py-2 border-b border-white/[0.06] last:border-b-0"
              >
                <span className="text-zinc-200">
                  {item.productName} <span className="text-zinc-500">({item.flavor} · {item.size})</span>
                </span>
                <span className="font-mono tabular-nums text-zinc-400">×{item.quantity}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
