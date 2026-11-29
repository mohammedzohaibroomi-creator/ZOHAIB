import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  IndianRupee,
  Package,
  ShoppingBag,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatINR } from '../../lib/api.ts';
import type { AdminOverviewData, AdminTab, AdminThemeClasses } from './adminTypes.ts';

interface AdminOverviewTabProps {
  data: AdminOverviewData;
  theme: AdminThemeClasses;
  onNavigateTab: (tab: AdminTab) => void;
}

export function AdminOverviewTab({ data, theme, onNavigateTab }: AdminOverviewTabProps) {
  const { metrics, analytics } = data;
  const lowStockList = data.products.filter((p) => p.stock <= 10).sort((a, b) => a.stock - b.stock);

  const kpiCards = [
    {
      label: 'Total Revenue',
      value: formatINR(metrics.totalRevenue),
      sub: `Commissions: ${formatINR(metrics.totalCommissions)}`,
      icon: IndianRupee,
      accent: 'text-emerald-400',
      tab: 'payments' as AdminTab,
    },
    {
      label: 'Total Orders',
      value: String(metrics.totalOrders),
      sub: `${metrics.completedPayments} paid · ${metrics.pendingPayments} pending`,
      icon: ShoppingBag,
      accent: 'text-[#F97316]',
      tab: 'orders' as AdminTab,
    },
    {
      label: 'Total Products',
      value: String(metrics.totalProducts),
      sub: `${metrics.activeProducts} published SKUs`,
      icon: Package,
      accent: 'text-sky-400',
      tab: 'products' as AdminTab,
    },
    {
      label: 'Pending Payments',
      value: String(metrics.pendingPayments),
      sub: `${metrics.failedPayments} failed / expired`,
      icon: Clock,
      accent: 'text-amber-400',
      tab: 'payments' as AdminTab,
    },
    {
      label: 'Completed Payments',
      value: String(metrics.completedPayments),
      sub: `${metrics.refundedPayments} refunded`,
      icon: CheckCircle2,
      accent: 'text-emerald-400',
      tab: 'payments' as AdminTab,
    },
    {
      label: 'Low Stock Alerts',
      value: String(metrics.lowStockProducts + metrics.outOfStockProducts),
      sub: `${metrics.outOfStockProducts} out of stock`,
      icon: AlertTriangle,
      accent: metrics.outOfStockProducts > 0 ? 'text-red-400' : 'text-amber-400',
      tab: 'inventory' as AdminTab,
    },
    {
      label: 'Registered Customers',
      value: String(metrics.totalUsers),
      sub: `${metrics.approvedSellers} verified sellers`,
      icon: Users,
      accent: 'text-[#D4A017]',
      tab: 'customers' as AdminTab,
    },
    {
      label: 'Gateway Status',
      value: data.gatewayStatus.razorpayConfigured ? 'LIVE' : 'TEST MODE',
      sub: data.gatewayStatus.razorpayConfigured ? 'Razorpay API active' : 'Configure API keys for live UPI',
      icon: TrendingUp,
      accent: data.gatewayStatus.razorpayConfigured ? 'text-emerald-400' : 'text-amber-400',
      tab: 'settings' as AdminTab,
    },
  ];

  const axisStroke = theme.isLight ? '#71717a' : '#a1a1aa';
  const gridStroke = theme.isLight ? '#e4e4e7' : 'rgba(255,255,255,0.08)';
  const tooltipStyle = {
    backgroundColor: theme.isLight ? '#ffffff' : '#141418',
    borderColor: theme.isLight ? '#e4e4e7' : 'rgba(255,255,255,0.12)',
    color: theme.isLight ? '#09090b' : '#f4f4f6',
    borderRadius: '8px',
    fontSize: '12px',
  };

  return (
    <div className="space-y-6">
      {/* 8 KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => onNavigateTab(card.tab)}
              className={`text-left p-5 rounded-xl transition-colors cursor-pointer ${theme.card} hover:border-[#E0231C]/50`}
            >
              <div className="flex items-center justify-between">
                <p className={`text-xs font-medium ${theme.muted}`}>{card.label}</p>
                <Icon className={`w-4 h-4 ${card.accent}`} />
              </div>
              <p className={`font-mono tabular-nums text-2xl font-bold mt-2 ${theme.heading}`}>
                {card.value}
              </p>
              <p className={`text-[11px] mt-1 ${theme.muted}`}>{card.sub}</p>
            </button>
          );
        })}
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* 7-Day Revenue & Orders Chart */}
        <div className={`xl:col-span-7 p-6 rounded-xl ${theme.card}`}>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className={`text-sm font-semibold ${theme.heading}`}>7-Day Sales Analytics</h2>
              <p className={`text-xs ${theme.muted}`}>Daily non-cancelled gross order value (INR)</p>
            </div>
            <span className="text-[11px] font-mono text-[#D4A017]">LIVE DB</span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={analytics.revenueByDay}>
                <defs>
                  <linearGradient id="mmRevGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#E0231C" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#E0231C" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis dataKey="date" stroke={axisStroke} fontSize={11} />
                <YAxis stroke={axisStroke} fontSize={11} />
                <Tooltip contentStyle={tooltipStyle} />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  name="Revenue (₹)"
                  stroke="#E0231C"
                  strokeWidth={2}
                  fill="url(#mmRevGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Category Inventory & Catalog Breakdown */}
        <div className={`xl:col-span-5 p-6 rounded-xl ${theme.card}`}>
          <div className="mb-4">
            <h2 className={`text-sm font-semibold ${theme.heading}`}>Inventory Stock by Category</h2>
            <p className={`text-xs ${theme.muted}`}>Available units across all supplement categories</p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.byCategory.slice(0, 8)} layout="vertical" margin={{ left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                <XAxis type="number" stroke={axisStroke} fontSize={11} />
                <YAxis
                  type="category"
                  dataKey="category"
                  stroke={axisStroke}
                  fontSize={10}
                  width={100}
                />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="stock" name="Units in Stock" fill="#F97316" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Split: Recent Orders + Low Stock Alerts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className={`xl:col-span-8 p-6 rounded-xl ${theme.card}`}>
          <div className="flex items-center justify-between mb-4">
            <h2 className={`text-sm font-semibold ${theme.heading}`}>Recent Orders</h2>
            <button
              type="button"
              onClick={() => onNavigateTab('orders')}
              className="text-xs font-semibold text-[#F97316] hover:underline cursor-pointer"
            >
              View All Orders →
            </button>
          </div>
          {data.orders.length === 0 ? (
            <p className={`text-xs py-6 text-center ${theme.muted}`}>
              No customer orders have been placed yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className={theme.tableHead}>
                  <tr>
                    <th className="py-2.5 px-3">Order ID</th>
                    <th className="py-2.5 px-3">Customer</th>
                    <th className="py-2.5 px-3">Payment</th>
                    <th className="py-2.5 px-3">Order Status</th>
                    <th className="py-2.5 px-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className={`divide-y ${theme.divider}`}>
                  {data.orders.slice(0, 7).map((o) => (
                    <tr key={o.id} className={theme.tableRowHover}>
                      <td className={`py-2.5 px-3 font-mono font-semibold ${theme.heading}`}>
                        {o.orderNumber}
                      </td>
                      <td className={`py-2.5 px-3 ${theme.text}`}>
                        {o.customerName || o.customerEmail}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                            o.paymentStatus === 'paid'
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : o.paymentStatus === 'failed' || o.paymentStatus === 'cancelled'
                                ? 'bg-red-500/15 text-red-400'
                                : 'bg-amber-500/15 text-amber-400'
                          }`}
                        >
                          {o.paymentMethod} · {o.paymentStatus}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 capitalize text-[#F97316] font-medium">
                        {o.status.replace(/_/g, ' ')}
                      </td>
                      <td className={`py-2.5 px-3 text-right font-mono tabular-nums font-semibold ${theme.heading}`}>
                        {formatINR(o.totalAmount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className={`xl:col-span-4 p-6 rounded-xl ${theme.card}`}>
          <div className="flex items-center justify-between mb-4">
            <h2 className={`text-sm font-semibold ${theme.heading}`}>Low Stock Products</h2>
            <button
              type="button"
              onClick={() => onNavigateTab('inventory')}
              className="text-xs font-semibold text-[#F97316] hover:underline cursor-pointer"
            >
              Manage Stock →
            </button>
          </div>
          {lowStockList.length === 0 ? (
            <p className={`text-xs py-6 text-center ${theme.muted}`}>
              All SKUs are comfortably stocked (&gt; 10 units).
            </p>
          ) : (
            <div className="space-y-2.5">
              {lowStockList.slice(0, 6).map((p) => (
                <div
                  key={p.id}
                  className={`p-3 rounded-lg flex items-center justify-between gap-3 text-xs ${theme.subCard}`}
                >
                  <div className="min-w-0">
                    <p className={`font-semibold truncate ${theme.heading}`}>{p.name}</p>
                    <p className={`text-[11px] font-mono ${theme.muted}`}>{p.sku}</p>
                  </div>
                  <span
                    className={`px-2 py-1 rounded font-mono font-bold text-[11px] shrink-0 ${
                      p.stock === 0
                        ? 'bg-red-500/20 text-red-400'
                        : 'bg-amber-500/20 text-amber-400'
                    }`}
                  >
                    {p.stock === 0 ? 'OUT' : `${p.stock} left`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
