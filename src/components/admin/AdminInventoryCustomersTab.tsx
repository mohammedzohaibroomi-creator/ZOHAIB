import { useMemo, useState } from 'react';
import { AlertTriangle, ChevronDown, ChevronUp, History, Minus, Plus, Search } from 'lucide-react';
import { apiFetch, formatINR } from '../../lib/api.ts';
import type { AdminOverviewData, AdminThemeClasses } from './adminTypes.ts';

interface AdminInventoryCustomersTabProps {
  mode: 'inventory' | 'customers';
  data: AdminOverviewData;
  theme: AdminThemeClasses;
  globalSearch: string;
  onRefresh: () => Promise<void>;
  onNotify: (text: string, type?: 'success' | 'error' | 'info') => void;
}

export function AdminInventoryCustomersTab({
  mode,
  data,
  theme,
  globalSearch,
  onRefresh,
  onNotify,
}: AdminInventoryCustomersTabProps) {
  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'out'>('all');
  const [roleFilter, setRoleFilter] = useState<'all' | 'customer' | 'seller' | 'admin'>('all');
  const [expandedUserId, setExpandedUserId] = useState<number | null>(null);
  const [adjustingId, setAdjustingId] = useState<number | null>(null);

  const query = (search || globalSearch).trim().toLowerCase();

  const filteredProducts = useMemo(() => {
    return data.products
      .filter((p) => {
        if (stockFilter === 'low' && (p.stock === 0 || p.stock > 10)) return false;
        if (stockFilter === 'out' && p.stock !== 0) return false;
        if (!query) return true;
        return (
          p.name.toLowerCase().includes(query) ||
          (p.sku || '').toLowerCase().includes(query) ||
          p.brand.toLowerCase().includes(query)
        );
      })
      .sort((a, b) => a.stock - b.stock);
  }, [data.products, stockFilter, query]);

  const filteredCustomers = useMemo(() => {
    return data.customers.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (!query) return true;
      return (
        u.fullName.toLowerCase().includes(query) ||
        u.email.toLowerCase().includes(query) ||
        (u.phone || '').toLowerCase().includes(query)
      );
    });
  }, [data.customers, roleFilter, query]);

  const adjustStock = async (productId: number, payload: { delta?: number; setStock?: number }) => {
    setAdjustingId(productId);
    try {
      await apiFetch(`/api/admin/inventory/${productId}/adjust`, {
        method: 'POST',
        requireToken: true,
        body: JSON.stringify({ ...payload, reason: 'admin_adjustment' }),
      });
      await onRefresh();
      onNotify('Inventory stock updated and logged.', 'success');
    } catch (err: any) {
      onNotify(err?.message || 'Unable to adjust stock.', 'error');
    } finally {
      setAdjustingId(null);
    }
  };

  if (mode === 'customers') {
    return (
      <div className="space-y-5">
        <div className={`p-4 rounded-xl flex flex-wrap items-center gap-3 ${theme.card}`}>
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${theme.muted}`} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search customer name, email, phone..."
              className={`w-full pl-8 pr-3 py-2 text-xs rounded-md ${theme.input}`}
            />
          </div>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as any)}
            className={`px-3 py-2 text-xs rounded-md ${theme.input}`}
          >
            <option value="all">All Roles</option>
            <option value="customer">Customers</option>
            <option value="seller">Sellers</option>
            <option value="admin">Admins</option>
          </select>
          <span className={`text-xs ml-auto font-mono ${theme.muted}`}>
            {filteredCustomers.length} users
          </span>
        </div>

        <div className={`overflow-x-auto rounded-xl ${theme.card}`}>
          <table className="w-full text-left text-xs">
            <thead className={theme.tableHead}>
              <tr>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Contact</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4 text-right">Orders</th>
                <th className="py-3 px-4 text-right">Total Spend</th>
                <th className="py-3 px-4 text-right">Joined</th>
                <th className="py-3 px-4 text-right">History</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${theme.divider}`}>
              {filteredCustomers.map((u) => {
                const userOrders = data.orders.filter((o) => o.userId === u.id);
                const isExpanded = expandedUserId === u.id;
                return (
                  <tr key={u.id} className={theme.tableRowHover}>
                    <td className="py-3 px-4">
                      <p className={`font-semibold ${theme.heading}`}>{u.fullName}</p>
                      <p className={`text-[11px] ${theme.muted}`}>{u.email}</p>
                      {isExpanded && (
                        <div className={`mt-3 p-3 rounded-lg space-y-2 ${theme.subCard}`}>
                          <p className={`text-[11px] font-semibold ${theme.heading}`}>
                            Order History ({userOrders.length})
                          </p>
                          {userOrders.length === 0 ? (
                            <p className={`text-[11px] ${theme.muted}`}>No orders placed yet.</p>
                          ) : (
                            userOrders.map((ord) => (
                              <div
                                key={ord.id}
                                className="flex flex-wrap items-center justify-between gap-2 text-[11px] pt-1 border-t border-white/[0.06]"
                              >
                                <span className="font-mono font-semibold text-[#F97316]">
                                  {ord.orderNumber}
                                </span>
                                <span className={theme.muted}>
                                  {ord.items.length} item(s) · {ord.paymentMethod} ({ord.paymentStatus})
                                </span>
                                <span className={`font-mono font-bold ${theme.heading}`}>
                                  {formatINR(ord.totalAmount)}
                                </span>
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </td>
                    <td className={`py-3 px-4 font-mono ${theme.text}`}>{u.phone || '—'}</td>
                    <td className="py-3 px-4 capitalize text-[#D4A017] font-semibold">{u.role}</td>
                    <td className={`py-3 px-4 text-right font-mono ${theme.heading}`}>
                      {u.orderCount || 0}
                    </td>
                    <td className={`py-3 px-4 text-right font-mono font-semibold ${theme.heading}`}>
                      {formatINR(u.totalSpent || 0)}
                    </td>
                    <td className={`py-3 px-4 text-right font-mono ${theme.muted}`}>
                      {new Date(u.createdAt).toLocaleDateString('en-IN')}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setExpandedUserId(isExpanded ? null : u.id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer ${theme.subCard} ${theme.heading}`}
                      >
                        <span>Orders</span>
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // Inventory Management View
  return (
    <div className="space-y-6">
      {/* Stock Health Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className={`p-4 rounded-xl ${theme.card}`}>
          <p className={`text-xs ${theme.muted}`}>Total Tracked SKUs</p>
          <p className={`font-mono text-2xl font-bold mt-1 ${theme.heading}`}>
            {data.metrics.totalProducts}
          </p>
        </div>
        <div className={`p-4 rounded-xl ${theme.card}`}>
          <p className={`text-xs flex items-center gap-1.5 text-amber-400`}>
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Low Stock (1–10 units)</span>
          </p>
          <p className="font-mono text-2xl font-bold text-amber-400 mt-1">
            {data.metrics.lowStockProducts}
          </p>
        </div>
        <div className={`p-4 rounded-xl ${theme.card}`}>
          <p className="text-xs text-red-400">Out of Stock (0 units)</p>
          <p className="font-mono text-2xl font-bold text-red-400 mt-1">
            {data.metrics.outOfStockProducts}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className={`p-4 rounded-xl flex flex-wrap items-center gap-3 ${theme.card}`}>
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${theme.muted}`} />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter SKU, product, or brand..."
            className={`w-full pl-8 pr-3 py-2 text-xs rounded-md ${theme.input}`}
          />
        </div>
        <div className="flex items-center gap-1.5">
          {(
            [
              { id: 'all', label: 'All SKUs' },
              { id: 'low', label: 'Low Stock' },
              { id: 'out', label: 'Out of Stock' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStockFilter(f.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                stockFilter === f.id
                  ? 'bg-[#E0231C] text-white'
                  : `${theme.subCard} ${theme.text}`
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Stock Adjustment Table */}
      <div className={`overflow-x-auto rounded-xl ${theme.card}`}>
        <table className="w-full text-left text-xs">
          <thead className={theme.tableHead}>
            <tr>
              <th className="py-3 px-4">Product &amp; SKU</th>
              <th className="py-3 px-4">Category</th>
              <th className="py-3 px-4">Stock Status</th>
              <th className="py-3 px-4 text-right">Available Qty</th>
              <th className="py-3 px-4 text-right">Quick Stock Adjust</th>
            </tr>
          </thead>
          <tbody className={`divide-y ${theme.divider}`}>
            {filteredProducts.map((p) => (
              <tr key={p.id} className={theme.tableRowHover}>
                <td className="py-3 px-4">
                  <p className={`font-semibold ${theme.heading}`}>{p.name}</p>
                  <p className={`text-[11px] font-mono ${theme.muted}`}>
                    {p.sku} · {p.brand}
                  </p>
                </td>
                <td className={`py-3 px-4 ${theme.text}`}>{p.categoryName}</td>
                <td className="py-3 px-4">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                      p.stock === 0
                        ? 'bg-red-500/15 text-red-400'
                        : p.stock <= 10
                          ? 'bg-amber-500/15 text-amber-400'
                          : 'bg-emerald-500/15 text-emerald-400'
                    }`}
                  >
                    {p.stock === 0 ? 'Out of Stock' : p.stock <= 10 ? 'Low Stock' : 'In Stock'}
                  </span>
                </td>
                <td className={`py-3 px-4 text-right font-mono tabular-nums font-bold ${theme.heading}`}>
                  {p.stock}
                </td>
                <td className="py-3 px-4 text-right whitespace-nowrap">
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={adjustingId === p.id || p.stock <= 0}
                      onClick={() => adjustStock(p.id, { delta: -1 })}
                      className={`p-1.5 rounded border cursor-pointer disabled:opacity-40 ${theme.subCard}`}
                      title="-1 unit"
                    >
                      <Minus className="w-3.5 h-3.5 text-red-400" />
                    </button>
                    <button
                      type="button"
                      disabled={adjustingId === p.id}
                      onClick={() => adjustStock(p.id, { delta: 5 })}
                      className={`px-2.5 py-1 rounded border text-[11px] font-semibold cursor-pointer ${theme.subCard} ${theme.heading}`}
                    >
                      +5
                    </button>
                    <button
                      type="button"
                      disabled={adjustingId === p.id}
                      onClick={() => adjustStock(p.id, { delta: 20 })}
                      className="inline-flex items-center gap-0.5 px-2.5 py-1 rounded bg-emerald-600/20 text-emerald-400 hover:bg-emerald-600/30 text-[11px] font-semibold cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>20</span>
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Inventory History Log */}
      <div className={`p-5 rounded-xl space-y-4 ${theme.card}`}>
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-[#F97316]" />
          <h3 className={`text-sm font-semibold ${theme.heading}`}>
            Inventory Movement History ({data.inventoryLogs.length})
          </h3>
        </div>
        {data.inventoryLogs.length === 0 ? (
          <p className={`text-xs ${theme.muted}`}>
            Stock adjustments, verified online order deductions, and cancellation restocks will be recorded here automatically.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className={theme.tableHead}>
                <tr>
                  <th className="py-2 px-3">Date</th>
                  <th className="py-2 px-3">Product</th>
                  <th className="py-2 px-3">Reason</th>
                  <th className="py-2 px-3">Actor</th>
                  <th className="py-2 px-3 text-right">Change</th>
                  <th className="py-2 px-3 text-right">Stock Level</th>
                </tr>
              </thead>
              <tbody className={`divide-y ${theme.divider}`}>
                {data.inventoryLogs.slice(0, 25).map((log) => (
                  <tr key={log.id}>
                    <td className={`py-2 px-3 font-mono text-[11px] ${theme.muted}`}>
                      {new Date(log.createdAt).toLocaleString('en-IN')}
                    </td>
                    <td className={`py-2 px-3 font-medium ${theme.heading}`}>{log.productName}</td>
                    <td className={`py-2 px-3 capitalize ${theme.text}`}>
                      {log.reason.replace(/_/g, ' ')}
                    </td>
                    <td className={`py-2 px-3 ${theme.muted}`}>{log.actorName}</td>
                    <td
                      className={`py-2 px-3 text-right font-mono font-bold ${
                        log.changeDelta >= 0 ? 'text-emerald-400' : 'text-red-400'
                      }`}
                    >
                      {log.changeDelta >= 0 ? `+${log.changeDelta}` : log.changeDelta}
                    </td>
                    <td className={`py-2 px-3 text-right font-mono ${theme.heading}`}>
                      {log.previousStock} → {log.newStock}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
