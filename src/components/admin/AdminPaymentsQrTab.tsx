import { useMemo, useState } from 'react';
import {
  Ban,
  Download,
  FileSpreadsheet,
  Printer,
  QrCode,
  RefreshCw,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { apiFetch, formatINR } from '../../lib/api.ts';
import { auth } from '../../lib/firebase.ts';
import type { PaymentTransaction } from '../../types/marketplace.ts';
import {
  downloadDataUrlAsFile,
  type AdminOverviewData,
  type AdminThemeClasses,
} from './adminTypes.ts';

interface AdminPaymentsQrTabProps {
  mode: 'payments' | 'qrcodes';
  data: AdminOverviewData;
  theme: AdminThemeClasses;
  globalSearch: string;
  onRefresh: () => Promise<void>;
  onNotify: (text: string, type?: 'success' | 'error' | 'info') => void;
}

const STATUS_BADGE: Record<string, string> = {
  paid: 'bg-emerald-500/15 text-emerald-400',
  pending: 'bg-amber-500/15 text-amber-400',
  processing: 'bg-sky-500/15 text-sky-400',
  failed: 'bg-red-500/15 text-red-400',
  expired: 'bg-zinc-500/20 text-zinc-400',
  cancelled: 'bg-red-900/30 text-red-300',
  refunded: 'bg-purple-500/15 text-purple-400',
};

export function AdminPaymentsQrTab({
  mode,
  data,
  theme,
  globalSearch,
  onRefresh,
  onNotify,
}: AdminPaymentsQrTabProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [inspectQr, setInspectQr] = useState<PaymentTransaction | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [downloadingCsv, setDownloadingCsv] = useState(false);

  const query = (search || globalSearch).trim().toLowerCase();

  const filteredTransactions = useMemo(() => {
    return data.transactions.filter((t) => {
      if (mode === 'qrcodes' && !t.qrImageUrl) return false;
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (!query) return true;
      return (
        t.transactionRef.toLowerCase().includes(query) ||
        t.orderNumber.toLowerCase().includes(query) ||
        (t.gatewayPaymentId || '').toLowerCase().includes(query) ||
        (t.customerName || '').toLowerCase().includes(query) ||
        (t.customerEmail || '').toLowerCase().includes(query)
      );
    });
  }, [data.transactions, mode, statusFilter, query]);

  const handleDownloadCsv = async () => {
    setDownloadingCsv(true);
    try {
      const token = await auth.currentUser?.getIdToken();
      const resp = await fetch('/api/admin/payments/report.csv', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!resp.ok) throw new Error('Unable to export CSV report.');
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `muscle-mafia-payments-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onNotify('Payment report downloaded (CSV).', 'success');
    } catch (err: any) {
      onNotify(err?.message || 'Failed to download report.', 'error');
    } finally {
      setDownloadingCsv(false);
    }
  };

  const handleCheckGateway = async (tx: PaymentTransaction) => {
    setBusyId(tx.id);
    try {
      const res = await apiFetch<{ status: string; message: string }>(
        `/api/payments/${encodeURIComponent(tx.orderNumber)}/check-status`,
        { method: 'POST', requireToken: true }
      );
      await onRefresh();
      onNotify(res.message, res.status === 'paid' ? 'success' : 'info');
    } catch (err: any) {
      onNotify(err?.message || 'Status verification failed.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleExpireQr = async (tx: PaymentTransaction) => {
    setBusyId(tx.id);
    try {
      await apiFetch(`/api/admin/payments/${tx.id}/expire`, {
        method: 'POST',
        requireToken: true,
      });
      await onRefresh();
      onNotify(`QR for ${tx.orderNumber} has been invalidated.`, 'info');
    } catch (err: any) {
      onNotify(err?.message || 'Unable to invalidate QR.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleRefund = async (tx: PaymentTransaction) => {
    setBusyId(tx.id);
    try {
      await apiFetch(`/api/admin/payments/${tx.id}/refund`, {
        method: 'POST',
        requireToken: true,
      });
      await onRefresh();
      onNotify(`Refund initiated for ${tx.orderNumber}.`, 'success');
    } catch (err: any) {
      onNotify(err?.message || 'Refund failed.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Summary Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className={`p-4 rounded-xl ${theme.card}`}>
          <p className={`text-[11px] ${theme.muted}`}>Completed (Paid)</p>
          <p className="font-mono text-xl font-bold text-emerald-400 mt-1">
            {data.metrics.completedPayments}
          </p>
        </div>
        <div className={`p-4 rounded-xl ${theme.card}`}>
          <p className={`text-[11px] ${theme.muted}`}>Pending / Processing</p>
          <p className="font-mono text-xl font-bold text-amber-400 mt-1">
            {data.metrics.pendingPayments}
          </p>
        </div>
        <div className={`p-4 rounded-xl ${theme.card}`}>
          <p className={`text-[11px] ${theme.muted}`}>Failed / Expired</p>
          <p className="font-mono text-xl font-bold text-red-400 mt-1">
            {data.metrics.failedPayments}
          </p>
        </div>
        <div className={`p-4 rounded-xl ${theme.card}`}>
          <p className={`text-[11px] ${theme.muted}`}>Refunded</p>
          <p className="font-mono text-xl font-bold text-purple-400 mt-1">
            {data.metrics.refundedPayments}
          </p>
        </div>
      </div>

      {/* Controls Bar */}
      <div className={`p-4 rounded-xl flex flex-wrap items-center justify-between gap-3 ${theme.card}`}>
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[220px]">
          <div className="relative flex-1 min-w-[180px] max-w-sm">
            <Search className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${theme.muted}`} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Transaction ID, Order ID, Customer..."
              className={`w-full pl-8 pr-3 py-2 text-xs rounded-md ${theme.input}`}
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className={`px-3 py-2 text-xs rounded-md ${theme.input}`}
          >
            <option value="all">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="processing">Processing</option>
            <option value="paid">Paid</option>
            <option value="failed">Failed</option>
            <option value="expired">Expired</option>
            <option value="cancelled">Cancelled</option>
            <option value="refunded">Refunded</option>
          </select>
        </div>

        <button
          type="button"
          onClick={handleDownloadCsv}
          disabled={downloadingCsv}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#E0231C] hover:bg-[#c81e18] text-white text-xs font-semibold cursor-pointer"
        >
          <FileSpreadsheet className="w-3.5 h-3.5" />
          <span>{downloadingCsv ? 'Exporting...' : 'Download Payment Report (CSV)'}</span>
        </button>
      </div>

      {mode === 'qrcodes' ? (
        /* Dedicated QR Code Management Grid */
        filteredTransactions.length === 0 ? (
          <div className={`p-10 rounded-xl text-center text-xs ${theme.card} ${theme.muted}`}>
            No order dynamic QR codes generated yet. When customers checkout using Dynamic UPI QR, each single-use QR appears here linked 1:1 to its Order ID and exact payable total.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {filteredTransactions.map((tx) => {
              const isInactive =
                tx.status === 'expired' || tx.status === 'cancelled' || tx.status === 'failed';
              return (
                <div key={tx.id} className={`p-5 rounded-xl space-y-4 ${theme.card}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className={`font-mono text-xs font-bold ${theme.heading}`}>{tx.orderNumber}</p>
                      <p className={`text-[11px] font-mono ${theme.muted}`}>{tx.transactionRef}</p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                        STATUS_BADGE[tx.status] || 'bg-zinc-700 text-zinc-200'
                      }`}
                    >
                      {tx.status}
                    </span>
                  </div>

                  <div className="bg-white rounded-lg p-3 flex flex-col items-center">
                    <img
                      src={tx.qrImageUrl}
                      alt={`QR ${tx.orderNumber}`}
                      className={`w-40 h-40 object-contain ${isInactive ? 'opacity-25 grayscale' : ''}`}
                    />
                    <p className="font-mono text-base font-extrabold text-zinc-950 mt-1">
                      {formatINR(tx.amount)}
                    </p>
                    <p className="text-[10px] text-zinc-500">
                      Single-use · {tx.gatewayMode === 'live' ? 'Live Razorpay QR' : 'Gateway Test QR'}
                    </p>
                  </div>

                  <div className={`text-[11px] space-y-1 ${theme.muted}`}>
                    <p>
                      Customer: <span className={theme.heading}>{tx.customerName || tx.customerEmail}</span>
                    </p>
                    {tx.expiresAt && (
                      <p className="font-mono">
                        Expires: {new Date(tx.expiresAt).toLocaleString('en-IN')}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-2 border-t border-white/[0.08]">
                    <button
                      type="button"
                      onClick={() => setInspectQr(tx)}
                      className={`flex-1 py-1.5 px-2.5 rounded text-[11px] font-semibold cursor-pointer ${theme.subCard} ${theme.heading}`}
                    >
                      View / Print
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadDataUrlAsFile(tx.qrImageUrl, `${tx.orderNumber}-payment-qr.png`)
                      }
                      className={`py-1.5 px-2.5 rounded text-[11px] font-semibold cursor-pointer ${theme.subCard} ${theme.heading}`}
                      title="Download PNG"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                    {(tx.status === 'pending' || tx.status === 'processing') && (
                      <button
                        type="button"
                        disabled={busyId === tx.id}
                        onClick={() => handleExpireQr(tx)}
                        className="py-1.5 px-2.5 rounded bg-red-500/15 text-red-400 hover:bg-red-500/25 text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1"
                      >
                        <Ban className="w-3 h-3" />
                        <span>Invalidate</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : (
        /* Full Payment Transactions Table */
        <div className={`overflow-x-auto rounded-xl ${theme.card}`}>
          <table className="w-full text-left text-xs">
            <thead className={theme.tableHead}>
              <tr>
                <th className="py-3 px-4">Transaction ID</th>
                <th className="py-3 px-4">Order ID</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Method &amp; Gateway</th>
                <th className="py-3 px-4 text-right">Amount</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${theme.divider}`}>
              {filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={7} className={`py-10 text-center ${theme.muted}`}>
                    No payment transactions recorded yet.
                  </td>
                </tr>
              ) : (
                filteredTransactions.map((tx) => (
                  <tr key={tx.id} className={theme.tableRowHover}>
                    <td className="py-3 px-4">
                      <p className={`font-mono font-semibold ${theme.heading}`}>{tx.transactionRef}</p>
                      {tx.gatewayPaymentId && (
                        <p className="text-[10px] font-mono text-emerald-400">{tx.gatewayPaymentId}</p>
                      )}
                      <p className={`text-[10px] ${theme.muted}`}>
                        {new Date(tx.createdAt).toLocaleString('en-IN')}
                      </p>
                    </td>
                    <td className={`py-3 px-4 font-mono font-bold ${theme.heading}`}>
                      {tx.orderNumber}
                    </td>
                    <td className="py-3 px-4">
                      <p className={theme.heading}>{tx.customerName || 'Customer'}</p>
                      <p className={`text-[11px] ${theme.muted}`}>{tx.customerEmail}</p>
                    </td>
                    <td className={`py-3 px-4 uppercase ${theme.text}`}>
                      <p className="font-semibold">{tx.paymentMethod.replace(/_/g, ' ')}</p>
                      <p className={`text-[10px] ${theme.muted}`}>
                        {tx.gateway} · {tx.gatewayMode === 'live' ? 'Live' : 'Test Mode'}
                      </p>
                    </td>
                    <td className={`py-3 px-4 text-right font-mono tabular-nums font-bold ${theme.heading}`}>
                      {formatINR(tx.amount)}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                          STATUS_BADGE[tx.status] || 'bg-zinc-700 text-zinc-200'
                        }`}
                      >
                        {tx.status}
                      </span>
                      {tx.failureReason && (
                        <p className="text-[10px] text-red-400 mt-0.5 max-w-[160px] truncate">
                          {tx.failureReason}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {tx.qrImageUrl && (
                          <button
                            type="button"
                            onClick={() => setInspectQr(tx)}
                            title="View Order QR"
                            className={`p-1.5 rounded border cursor-pointer ${theme.subCard}`}
                          >
                            <QrCode className="w-3.5 h-3.5 text-[#F97316]" />
                          </button>
                        )}
                        {(tx.status === 'pending' || tx.status === 'processing') && tx.gateway !== 'cod' && (
                          <button
                            type="button"
                            disabled={busyId === tx.id}
                            onClick={() => handleCheckGateway(tx)}
                            title="Verify with Gateway"
                            className={`p-1.5 rounded border cursor-pointer ${theme.subCard}`}
                          >
                            <RefreshCw
                              className={`w-3.5 h-3.5 text-sky-400 ${busyId === tx.id ? 'animate-spin' : ''}`}
                            />
                          </button>
                        )}
                        {tx.status === 'paid' && tx.gateway === 'razorpay' && (
                          <button
                            type="button"
                            disabled={busyId === tx.id}
                            onClick={() => handleRefund(tx)}
                            title="Refund via Razorpay"
                            className="p-1.5 rounded bg-purple-500/15 text-purple-300 hover:bg-purple-500/25 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Inspect / Print QR Modal */}
      {inspectQr && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className={`w-full max-w-md rounded-xl p-6 space-y-4 ${theme.card}`}>
            <div className="flex items-center justify-between">
              <div>
                <h3 className={`text-base font-bold ${theme.heading}`}>Order Payment QR</h3>
                <p className={`text-xs font-mono ${theme.muted}`}>
                  {inspectQr.orderNumber} · {inspectQr.transactionRef}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInspectQr(null)}
                className="p-1 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 rounded-xl bg-white text-zinc-950 flex flex-col items-center text-center">
              <img
                src={inspectQr.qrImageUrl}
                alt={inspectQr.orderNumber}
                className="w-60 h-60 object-contain"
              />
              <p className="font-mono text-2xl font-extrabold text-zinc-950 mt-2">
                {formatINR(inspectQr.amount)}
              </p>
              <p className="text-xs font-semibold text-zinc-700 mt-0.5">
                Order #{inspectQr.orderNumber} · Status: {inspectQr.status.toUpperCase()}
              </p>
              <p className="text-[10px] font-mono text-zinc-500 mt-1 break-all">
                {inspectQr.qrPayload}
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() =>
                  downloadDataUrlAsFile(inspectQr.qrImageUrl, `${inspectQr.orderNumber}-qr.png`)
                }
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-md bg-[#E0231C] text-white text-xs font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download PNG</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-md text-xs font-semibold cursor-pointer ${theme.subCard} ${theme.heading}`}
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print QR</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
