import { useMemo, useState } from 'react';
import { Eye, Printer, Search, X } from 'lucide-react';
import { apiFetch, formatINR } from '../../lib/api.ts';
import type { Order } from '../../types/marketplace.ts';
import type { AdminOverviewData, AdminThemeClasses } from './adminTypes.ts';

interface AdminOrdersTabProps {
  data: AdminOverviewData;
  theme: AdminThemeClasses;
  globalSearch: string;
  onRefresh: () => Promise<void>;
  onNotify: (text: string, type?: 'success' | 'error' | 'info') => void;
}

const ORDER_STATUSES = [
  'pending',
  'placed',
  'confirmed',
  'processing',
  'packed',
  'shipped',
  'out_for_delivery',
  'delivered',
  'cancelled',
] as const;

export function AdminOrdersTab({
  data,
  theme,
  globalSearch,
  onRefresh,
  onNotify,
}: AdminOrdersTabProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  const query = (search || globalSearch).trim().toLowerCase();

  const filteredOrders = useMemo(() => {
    return data.orders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (!query) return true;
      return (
        o.orderNumber.toLowerCase().includes(query) ||
        (o.customerName || '').toLowerCase().includes(query) ||
        (o.customerEmail || '').toLowerCase().includes(query) ||
        o.deliveryPincode.includes(query) ||
        o.items.some((i) => i.productName.toLowerCase().includes(query))
      );
    });
  }, [data.orders, query, statusFilter]);

  const updateOrder = async (id: number, status: string, trackingNumber?: string) => {
    try {
      await apiFetch(`/api/admin/orders/${id}`, {
        method: 'PATCH',
        requireToken: true,
        body: JSON.stringify({
          status,
          ...(trackingNumber !== undefined ? { trackingNumber } : {}),
        }),
      });
      await onRefresh();
      onNotify('Order status updated.', 'success');
    } catch (err: any) {
      onNotify(err?.message || 'Unable to update order.', 'error');
    }
  };

  return (
    <div className="space-y-5">
      {/* Search & Status Filters */}
      <div className={`p-4 rounded-xl flex flex-wrap items-center gap-3 ${theme.card}`}>
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${theme.muted}`} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Order ID, customer, product..."
            className={`w-full pl-8 pr-3 py-2 text-xs rounded-md ${theme.input}`}
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className={`px-3 py-2 text-xs rounded-md ${theme.input}`}
        >
          <option value="all">All Order Statuses</option>
          {ORDER_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s.replace(/_/g, ' ').toUpperCase()}
            </option>
          ))}
        </select>
        <span className={`text-xs ml-auto font-mono ${theme.muted}`}>
          {filteredOrders.length} orders
        </span>
      </div>

      {/* Orders Table */}
      <div className={`overflow-x-auto rounded-xl ${theme.card}`}>
        <table className="w-full text-left text-xs">
          <thead className={theme.tableHead}>
            <tr>
              <th className="py-3 px-4">Order ID &amp; Date</th>
              <th className="py-3 px-4">Customer</th>
              <th className="py-3 px-4">Products &amp; Qty</th>
              <th className="py-3 px-4">Payment</th>
              <th className="py-3 px-4 text-right">Amount</th>
              <th className="py-3 px-4">Fulfillment Status</th>
              <th className="py-3 px-4 text-right">Invoice</th>
            </tr>
          </thead>
          <tbody className={`divide-y ${theme.divider}`}>
            {filteredOrders.length === 0 ? (
              <tr>
                <td colSpan={7} className={`py-10 text-center ${theme.muted}`}>
                  No orders match your current filter.
                </td>
              </tr>
            ) : (
              filteredOrders.map((o) => {
                const qtyTotal = o.items.reduce((s, i) => s + i.quantity, 0);
                return (
                  <tr key={o.id} className={theme.tableRowHover}>
                    <td className="py-3 px-4">
                      <p className={`font-mono font-bold ${theme.heading}`}>{o.orderNumber}</p>
                      <p className={`text-[11px] ${theme.muted}`}>
                        {new Date(o.createdAt).toLocaleString('en-IN', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <p className={`font-semibold ${theme.heading}`}>
                        {o.customerName || o.shippingAddress.recipientName}
                      </p>
                      <p className={`text-[11px] ${theme.muted}`}>
                        {o.shippingAddress.city} ({o.deliveryPincode})
                      </p>
                    </td>
                    <td className={`py-3 px-4 ${theme.text}`}>
                      <p className="truncate max-w-[200px]">
                        {o.items[0]?.productName || 'Supplements'}
                        {o.items.length > 1 ? ` +${o.items.length - 1} more` : ''}
                      </p>
                      <p className={`text-[11px] font-mono ${theme.muted}`}>Qty: {qtyTotal}</p>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                          o.paymentStatus === 'paid'
                            ? 'bg-emerald-500/15 text-emerald-400'
                            : o.paymentStatus === 'failed' ||
                                o.paymentStatus === 'cancelled' ||
                                o.paymentStatus === 'expired'
                              ? 'bg-red-500/15 text-red-400'
                              : 'bg-amber-500/15 text-amber-400'
                        }`}
                      >
                        {o.paymentMethod} · {o.paymentStatus}
                      </span>
                    </td>
                    <td className={`py-3 px-4 text-right font-mono tabular-nums font-bold ${theme.heading}`}>
                      {formatINR(o.totalAmount)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5">
                        <select
                          value={o.status}
                          onChange={(e) => updateOrder(o.id, e.target.value)}
                          className={`px-2 py-1 text-[11px] rounded ${theme.input}`}
                        >
                          {ORDER_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st.replace(/_/g, ' ')}
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          defaultValue={o.trackingNumber}
                          placeholder="AWB #"
                          onBlur={(e) => {
                            if (e.target.value !== o.trackingNumber) {
                              updateOrder(o.id, o.status, e.target.value);
                            }
                          }}
                          className={`w-24 px-2 py-1 text-[11px] font-mono rounded ${theme.input}`}
                        />
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelectedOrder(o)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded text-[11px] font-semibold cursor-pointer ${theme.subCard} ${theme.heading} hover:border-[#F97316]`}
                      >
                        <Eye className="w-3.5 h-3.5 text-[#F97316]" />
                        <span>Details / Print</span>
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Detailed Order & Printable Tax Invoice Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-xl bg-white text-zinc-950 p-6 sm:p-8 space-y-6 my-8 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-zinc-200 pb-4">
              <div>
                <p className="text-xs font-extrabold tracking-widest uppercase text-[#E0231C]">
                  {data.storeSettings.storeName} · TAX INVOICE &amp; RECEIPT
                </p>
                <h3 className="font-mono text-xl font-extrabold text-zinc-950 mt-1">
                  Order #{selectedOrder.orderNumber}
                </h3>
                <p className="text-xs text-zinc-600 mt-0.5">
                  Date: {new Date(selectedOrder.createdAt).toLocaleString('en-IN')}
                </p>
              </div>
              <div className="flex items-center gap-2 print:hidden">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#E0231C] text-white text-xs font-semibold cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Invoice</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  className="p-2 rounded-md bg-zinc-100 hover:bg-zinc-200 text-zinc-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-3.5 rounded-lg bg-zinc-50 border border-zinc-200 space-y-1">
                <p className="font-bold text-zinc-900 uppercase text-[11px]">Billed &amp; Shipped To</p>
                <p className="font-semibold">{selectedOrder.shippingAddress.recipientName}</p>
                <p>{selectedOrder.shippingAddress.line1}</p>
                {selectedOrder.shippingAddress.line2 && <p>{selectedOrder.shippingAddress.line2}</p>}
                <p>
                  {selectedOrder.shippingAddress.city}, {selectedOrder.shippingAddress.state} —{' '}
                  <span className="font-mono">{selectedOrder.deliveryPincode}</span>
                </p>
                <p className="font-mono">Phone: {selectedOrder.shippingAddress.phone}</p>
              </div>
              <div className="p-3.5 rounded-lg bg-zinc-50 border border-zinc-200 space-y-1">
                <p className="font-bold text-zinc-900 uppercase text-[11px]">Merchant &amp; Payment</p>
                <p className="font-semibold">{data.storeSettings.storeName}</p>
                <p>{data.storeSettings.storeAddress}</p>
                <p className="font-mono">Contact: {data.storeSettings.contactPhone}</p>
                <p className="pt-1">
                  Method: <strong className="uppercase">{selectedOrder.paymentMethod}</strong> · Status:{' '}
                  <strong className="uppercase">{selectedOrder.paymentStatus}</strong>
                </p>
                {selectedOrder.transaction?.transactionRef && (
                  <p className="font-mono text-[11px] text-zinc-600">
                    TXN: {selectedOrder.transaction.transactionRef}
                  </p>
                )}
              </div>
            </div>

            <table className="w-full text-left text-xs border border-zinc-200 rounded-lg overflow-hidden">
              <thead className="bg-zinc-100 text-zinc-700">
                <tr>
                  <th className="py-2.5 px-3">Item</th>
                  <th className="py-2.5 px-3">Variant</th>
                  <th className="py-2.5 px-3 text-right">Qty</th>
                  <th className="py-2.5 px-3 text-right">Unit Price</th>
                  <th className="py-2.5 px-3 text-right">Line Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200">
                {selectedOrder.items.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2.5 px-3 font-medium">{item.productName}</td>
                    <td className="py-2.5 px-3 text-zinc-600">
                      {item.flavor} · {item.size}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono">{item.quantity}</td>
                    <td className="py-2.5 px-3 text-right font-mono">{formatINR(item.unitPrice)}</td>
                    <td className="py-2.5 px-3 text-right font-mono font-semibold">
                      {formatINR(item.unitPrice * item.quantity)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="flex justify-end">
              <div className="w-64 space-y-1.5 text-xs">
                <div className="flex justify-between text-zinc-600">
                  <span>Subtotal</span>
                  <span className="font-mono">{formatINR(selectedOrder.subtotal)}</span>
                </div>
                {selectedOrder.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount</span>
                    <span className="font-mono">-{formatINR(selectedOrder.discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-zinc-600">
                  <span>GST / Tax</span>
                  <span className="font-mono">{formatINR(selectedOrder.taxAmount || 0)}</span>
                </div>
                <div className="flex justify-between text-zinc-600">
                  <span>Delivery Charges</span>
                  <span className="font-mono">
                    {selectedOrder.deliveryCharge === 0
                      ? 'FREE'
                      : formatINR(selectedOrder.deliveryCharge)}
                  </span>
                </div>
                <div className="flex justify-between text-sm font-extrabold text-zinc-950 pt-2 border-t border-zinc-300">
                  <span>Grand Total</span>
                  <span className="font-mono">{formatINR(selectedOrder.totalAmount)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
