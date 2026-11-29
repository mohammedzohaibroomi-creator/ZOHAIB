import { useEffect, useState } from 'react';
import {
  BarChart3,
  Bell,
  Boxes,
  Check,
  CreditCard,
  Image as ImageIcon,
  Menu,
  MessageSquare,
  Moon,
  Package,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Store,
  Sun,
  Tag,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import { useMarketplace } from '../context/MarketplaceContext.tsx';
import type { SellerStatus } from '../types/marketplace.ts';
import {
  getAdminTheme,
  type AdminOverviewData,
  type AdminTab,
} from './admin/adminTypes.ts';
import { AdminOverviewTab } from './admin/AdminOverviewTab.tsx';
import { AdminProductsTab } from './admin/AdminProductsTab.tsx';
import { AdminOrdersTab } from './admin/AdminOrdersTab.tsx';
import { AdminPaymentsQrTab } from './admin/AdminPaymentsQrTab.tsx';
import { AdminInventoryCustomersTab } from './admin/AdminInventoryCustomersTab.tsx';
import { AdminSettingsTab } from './admin/AdminSettingsTab.tsx';

interface AdminDashboardProps {
  initialTab?: AdminTab;
  openAddProductNonce?: number;
}

export function AdminDashboard({ initialTab, openAddProductNonce }: AdminDashboardProps = {}) {
  const { profile, signInWithGoogle, refreshStorefront, notify } = useMarketplace();
  const [tab, setTab] = useState<AdminTab>(initialTab || 'overview');
  const [addProductNonce, setAddProductNonce] = useState<number>(openAddProductNonce || 0);
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(false);
  const [isLightMode, setIsLightMode] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);

  useEffect(() => {
    if (initialTab) setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (openAddProductNonce) {
      setTab('products');
      setAddProductNonce(openAddProductNonce);
    }
  }, [openAddProductNonce]);

  // Marketing forms
  const [offerCode, setOfferCode] = useState('');
  const [offerTitle, setOfferTitle] = useState('');
  const [offerDesc, setOfferDesc] = useState('');
  const [offerPct, setOfferPct] = useState('15');
  const [offerMin, setOfferMin] = useState('2500');
  const [bannerTitle, setBannerTitle] = useState('');
  const [bannerSubtitle, setBannerSubtitle] = useState('');
  const [bannerCta, setBannerCta] = useState('Shop Now');

  const theme = getAdminTheme(isLightMode);

  const loadAdmin = async () => {
    if (!profile || profile.role !== 'admin') return;
    setLoading(true);
    try {
      const res = await apiFetch<AdminOverviewData>('/api/admin/overview', { requireToken: true });
      setData(res);
    } catch (err: any) {
      notify(err?.message || 'Unable to load admin console.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const refreshAll = async () => {
    await Promise.all([loadAdmin(), refreshStorefront()]);
  };

  useEffect(() => {
    if (profile?.role === 'admin') loadAdmin();
  }, [profile]);

  if (!profile) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-20 text-center space-y-4">
        <ShieldCheck className="w-10 h-10 text-[#D4A017] mx-auto" />
        <h1 className="font-display text-4xl font-bold text-white">Admin Operations Console</h1>
        <p className="text-sm text-zinc-400">
          Sign in with an authorized Muscle Mafia Admin account to manage products, orders, dynamic QR payments, inventory, customers, and settings.
        </p>
        <button
          type="button"
          onClick={signInWithGoogle}
          className="px-6 py-3 rounded-md bg-[#E0231C] text-white text-sm font-semibold cursor-pointer"
        >
          Admin Sign In
        </button>
      </div>
    );
  }

  if (profile.role !== 'admin') {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-20 text-center space-y-4">
        <ShieldAlert className="w-10 h-10 text-red-400 mx-auto" />
        <h1 className="font-display text-3xl font-bold text-white">Admin Access Restricted</h1>
        <p className="text-sm text-zinc-400">
          Your signed-in account ({profile.email}) holds the{' '}
          <strong className="text-white">{profile.role}</strong> role. Only authorized administrators may access this console.
        </p>
      </div>
    );
  }

  const updateSeller = async (id: number, payload: { status?: SellerStatus; commissionRate?: number }) => {
    try {
      await apiFetch(`/api/admin/sellers/${id}`, {
        method: 'PATCH',
        requireToken: true,
        body: JSON.stringify(payload),
      });
      await refreshAll();
      notify('Seller updated.', 'success');
    } catch (err: any) {
      notify(err?.message || 'Failed to update seller.', 'error');
    }
  };

  const handleAddOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/offers', {
        method: 'POST',
        requireToken: true,
        body: JSON.stringify({
          code: offerCode,
          title: offerTitle,
          description: offerDesc,
          discountPercent: Number(offerPct),
          minOrderAmount: Number(offerMin),
        }),
      });
      setOfferCode('');
      setOfferTitle('');
      setOfferDesc('');
      await refreshAll();
      notify('Offer published.', 'success');
    } catch (err: any) {
      notify(err?.message || 'Failed to create offer.', 'error');
    }
  };

  const handleAddBanner = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/banners', {
        method: 'POST',
        requireToken: true,
        body: JSON.stringify({
          title: bannerTitle,
          subtitle: bannerSubtitle,
          ctaLabel: bannerCta,
          ctaLink: '/shop',
          imageUrl: '/src/assets/images/muscle_mafia_hero_banner_1795886735924.jpg',
        }),
      });
      setBannerTitle('');
      setBannerSubtitle('');
      await refreshAll();
      notify('Homepage banner created.', 'success');
    } catch (err: any) {
      notify(err?.message || 'Failed to create banner.', 'error');
    }
  };

  const navItems: Array<{ id: AdminTab; label: string; icon: any; badge?: number }> = [
    { id: 'overview', label: 'Overview & Analytics', icon: BarChart3 },
    { id: 'products', label: 'Products', icon: Package, badge: data?.metrics.totalProducts },
    { id: 'orders', label: 'Orders', icon: Truck, badge: data?.metrics.totalOrders },
    { id: 'payments', label: 'Payments', icon: CreditCard, badge: data?.metrics.pendingPayments || undefined },
    { id: 'qrcodes', label: 'QR Codes', icon: QrCode },
    {
      id: 'inventory',
      label: 'Inventory',
      icon: Boxes,
      badge: (data?.metrics.lowStockProducts || 0) + (data?.metrics.outOfStockProducts || 0) || undefined,
    },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'sellers', label: 'Sellers', icon: Store, badge: data?.metrics.pendingSellers || undefined },
    { id: 'marketing', label: 'Offers & Banners', icon: Tag },
    { id: 'support', label: 'Support', icon: MessageSquare, badge: data?.metrics.openSupportTickets || undefined },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const notifications: Array<{ title: string; detail: string; targetTab: AdminTab }> = [];
  if (data) {
    if (data.metrics.pendingPayments > 0) {
      notifications.push({
        title: `${data.metrics.pendingPayments} Pending Payment(s)`,
        detail: 'Awaiting gateway confirmation or QR payment.',
        targetTab: 'payments',
      });
    }
    if (data.metrics.outOfStockProducts > 0 || data.metrics.lowStockProducts > 0) {
      notifications.push({
        title: `${data.metrics.lowStockProducts + data.metrics.outOfStockProducts} Low / Out-of-Stock SKU(s)`,
        detail: 'Restock products to avoid missed orders.',
        targetTab: 'inventory',
      });
    }
    if (data.metrics.pendingSellers > 0) {
      notifications.push({
        title: `${data.metrics.pendingSellers} Seller Application(s) Pending`,
        detail: 'Review GST & FSSAI verification documents.',
        targetTab: 'sellers',
      });
    }
    if (data.metrics.openSupportTickets > 0) {
      notifications.push({
        title: `${data.metrics.openSupportTickets} Open Support Ticket(s)`,
        detail: 'Customer inquiries awaiting response.',
        targetTab: 'support',
      });
    }
  }

  return (
    <div className={`min-h-[calc(100vh-4rem)] transition-colors ${theme.pageBg}`}>
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6">
        {/* Top Bar */}
        <div
          className={`p-4 rounded-xl flex flex-wrap items-center justify-between gap-3 mb-6 ${theme.card}`}
        >
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen((v) => !v)}
              className={`lg:hidden p-2 rounded-md cursor-pointer ${theme.subCard} ${theme.heading}`}
              aria-label="Toggle admin navigation"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div>
              <p className="text-[11px] font-semibold text-[#D4A017] tracking-wider uppercase">
                {data?.storeSettings.storeName || 'MUSCLE MAFIA'} · ADMIN PANEL
              </p>
              <h1 className={`font-display text-2xl sm:text-3xl font-bold leading-tight ${theme.heading}`}>
                {navItems.find((n) => n.id === tab)?.label}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 flex-1 sm:flex-initial justify-end">
            <button
              type="button"
              onClick={() => {
                setTab('products');
                setAddProductNonce(Date.now());
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#E0231C] hover:bg-[#c81e18] text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Product</span>
            </button>

            <div className="relative w-full sm:w-56">
              <Search className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${theme.muted}`} />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Quick search..."
                className={`w-full pl-8 pr-3 py-2 text-xs rounded-md ${theme.input}`}
              />
            </div>

            {/* Notifications Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                className={`relative p-2 rounded-md cursor-pointer ${theme.subCard} ${theme.heading}`}
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {notifications.length > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#E0231C] text-white text-[10px] font-bold flex items-center justify-center">
                    {notifications.length}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div
                  className={`absolute right-0 mt-2 w-72 rounded-xl p-3 shadow-2xl z-40 space-y-2 ${theme.card}`}
                >
                  <div className="flex items-center justify-between pb-2 border-b border-white/[0.08]">
                    <span className={`text-xs font-bold ${theme.heading}`}>Alerts &amp; Notifications</span>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-zinc-400 hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {notifications.length === 0 ? (
                    <p className={`text-xs py-2 ${theme.muted}`}>All store operations are clear.</p>
                  ) : (
                    notifications.map((n) => (
                      <button
                        key={n.title}
                        type="button"
                        onClick={() => {
                          setTab(n.targetTab);
                          setNotifOpen(false);
                        }}
                        className={`w-full text-left p-2.5 rounded-lg text-xs cursor-pointer ${theme.subCard} hover:border-[#E0231C]/50`}
                      >
                        <p className={`font-semibold ${theme.heading}`}>{n.title}</p>
                        <p className={`text-[11px] mt-0.5 ${theme.muted}`}>{n.detail}</p>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Dark / Light Mode Toggle */}
            <button
              type="button"
              onClick={() => setIsLightMode((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold cursor-pointer ${theme.subCard} ${theme.heading}`}
              title="Toggle Admin Dark / Light Mode"
            >
              {isLightMode ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5 text-[#D4A017]" />}
              <span className="hidden sm:inline">{isLightMode ? 'Dark' : 'Light'}</span>
            </button>

            <button
              type="button"
              onClick={loadAdmin}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold cursor-pointer ${theme.subCard} ${theme.heading}`}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
          </div>
        </div>

        {/* Main Workspace: Sidebar + Content */}
        <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-6 items-start">
          <aside
            className={`${
              sidebarOpen ? 'block' : 'hidden lg:block'
            } rounded-xl p-3 space-y-1 lg:sticky lg:top-20 ${theme.card}`}
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTab(item.id);
                    setSidebarOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#E0231C] text-white'
                      : `${theme.text} ${theme.isLight ? 'hover:bg-zinc-100' : 'hover:bg-white/[0.05]'}`
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`px-1.5 py-0.5 rounded font-mono text-[10px] ${
                        active
                          ? 'bg-white/20 text-white'
                          : theme.isLight
                            ? 'bg-zinc-200 text-zinc-700'
                            : 'bg-white/[0.08] text-zinc-300'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </aside>

          <div className="min-w-0">
            {loading && !data ? (
              <div className={`h-80 rounded-xl animate-pulse ${theme.card}`} />
            ) : !data ? null : tab === 'overview' ? (
              <AdminOverviewTab data={data} theme={theme} onNavigateTab={setTab} />
            ) : tab === 'products' ? (
              <AdminProductsTab
                data={data}
                theme={theme}
                globalSearch={globalSearch}
                autoOpenAddNonce={addProductNonce}
                onRefresh={refreshAll}
                onNotify={notify}
              />
            ) : tab === 'orders' ? (
              <AdminOrdersTab
                data={data}
                theme={theme}
                globalSearch={globalSearch}
                onRefresh={refreshAll}
                onNotify={notify}
              />
            ) : tab === 'payments' || tab === 'qrcodes' ? (
              <AdminPaymentsQrTab
                mode={tab}
                data={data}
                theme={theme}
                globalSearch={globalSearch}
                onRefresh={refreshAll}
                onNotify={notify}
              />
            ) : tab === 'inventory' || tab === 'customers' ? (
              <AdminInventoryCustomersTab
                mode={tab}
                data={data}
                theme={theme}
                globalSearch={globalSearch}
                onRefresh={refreshAll}
                onNotify={notify}
              />
            ) : tab === 'settings' ? (
              <AdminSettingsTab
                data={data}
                profile={profile}
                theme={theme}
                onRefresh={refreshAll}
                onNotify={notify}
              />
            ) : tab === 'sellers' ? (
              <div className="space-y-4">
                {data.sellers.map((s) => (
                  <div key={s.id} className={`p-6 rounded-xl space-y-4 ${theme.card}`}>
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2 text-xs">
                          <span
                            className={`font-semibold uppercase ${
                              s.status === 'approved'
                                ? 'text-emerald-400'
                                : s.status === 'pending'
                                  ? 'text-amber-400'
                                  : 'text-red-400'
                            }`}
                          >
                            {s.status}
                          </span>
                          <span className={theme.muted}>·</span>
                          <span className={theme.muted}>
                            {s.city}, {s.state} ({s.pincode})
                          </span>
                        </div>
                        <h3 className={`text-base font-semibold mt-1 ${theme.heading}`}>{s.shopName}</h3>
                        <p className={`text-xs mt-0.5 ${theme.muted}`}>
                          Owner: {s.ownerName} · Phone: {s.contactNumber} · {s.productCount || 0} products
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {s.status !== 'approved' && (
                          <button
                            type="button"
                            onClick={() => updateSeller(s.id, { status: 'approved' })}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Approve</span>
                          </button>
                        )}
                        {s.status === 'pending' && (
                          <button
                            type="button"
                            onClick={() => updateSeller(s.id, { status: 'rejected' })}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded bg-red-600/80 hover:bg-red-600 text-white text-xs font-semibold cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>Reject</span>
                          </button>
                        )}
                        {s.status === 'approved' && (
                          <button
                            type="button"
                            onClick={() => updateSeller(s.id, { status: 'suspended' })}
                            className="px-3 py-1.5 rounded border border-red-500/40 text-red-400 hover:bg-red-950/30 text-xs font-semibold cursor-pointer"
                          >
                            Suspend Seller
                          </button>
                        )}
                      </div>
                    </div>

                    <div className={`grid grid-cols-1 sm:grid-cols-4 gap-3 pt-3 border-t text-xs ${theme.border}`}>
                      <div>
                        <span className={`block ${theme.muted}`}>GSTIN</span>
                        <span className={`font-mono ${theme.heading}`}>{s.gstNumber || 'Not provided'}</span>
                      </div>
                      <div>
                        <span className={`block ${theme.muted}`}>FSSAI License</span>
                        <span className={`font-mono ${theme.heading}`}>{s.fssaiLicense || 'Not provided'}</span>
                      </div>
                      <div>
                        <span className={`block ${theme.muted}`}>Doc Ref</span>
                        <span className={`font-mono ${theme.heading}`}>{s.documentRef || '—'}</span>
                      </div>
                      <div>
                        <span className={`block ${theme.muted}`}>Commission %</span>
                        <input
                          type="number"
                          min={0}
                          max={40}
                          defaultValue={s.commissionRate}
                          onBlur={(e) => updateSeller(s.id, { commissionRate: Number(e.target.value) })}
                          className={`mt-0.5 w-20 px-2 py-1 text-xs font-mono rounded ${theme.input}`}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : tab === 'marketing' ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className={`p-6 rounded-xl space-y-4 ${theme.card}`}>
                  <h2 className={`text-sm font-semibold ${theme.heading}`}>Offers &amp; Discount Codes</h2>
                  <div className="space-y-2">
                    {data.offers.map((of) => (
                      <div
                        key={of.id}
                        className={`p-3 rounded flex items-center justify-between text-xs ${theme.subCard}`}
                      >
                        <div>
                          <span className="font-mono font-bold text-[#D4A017]">{of.code}</span>
                          <span className={`ml-2 ${theme.muted}`}>
                            {of.discountPercent}% off (min ₹{of.minOrderAmount})
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/admin/offers/${of.id}`, {
                              method: 'PATCH',
                              requireToken: true,
                              body: JSON.stringify({ isActive: !of.isActive }),
                            });
                            await refreshAll();
                          }}
                          className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                            of.isActive ? 'bg-emerald-600/20 text-emerald-400' : 'bg-zinc-600/20 text-zinc-400'
                          }`}
                        >
                          {of.isActive ? 'Active' : 'Paused'}
                        </button>
                      </div>
                    ))}
                  </div>
                  <form onSubmit={handleAddOffer} className={`space-y-2.5 pt-3 border-t ${theme.border}`}>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        required
                        value={offerCode}
                        onChange={(e) => setOfferCode(e.target.value.toUpperCase())}
                        placeholder="CODE (e.g. MAFIA15)"
                        className={`px-3 py-2 text-xs font-mono rounded ${theme.input}`}
                      />
                      <input
                        type="number"
                        required
                        min={1}
                        max={60}
                        value={offerPct}
                        onChange={(e) => setOfferPct(e.target.value)}
                        placeholder="% Off"
                        className={`px-3 py-2 text-xs font-mono rounded ${theme.input}`}
                      />
                    </div>
                    <input
                      type="text"
                      required
                      value={offerTitle}
                      onChange={(e) => setOfferTitle(e.target.value)}
                      placeholder="Offer Headline"
                      className={`w-full px-3 py-2 text-xs rounded ${theme.input}`}
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={offerDesc}
                        onChange={(e) => setOfferDesc(e.target.value)}
                        placeholder="Description"
                        className={`px-3 py-2 text-xs rounded ${theme.input}`}
                      />
                      <input
                        type="number"
                        value={offerMin}
                        onChange={(e) => setOfferMin(e.target.value)}
                        placeholder="Min Order ₹"
                        className={`px-3 py-2 text-xs font-mono rounded ${theme.input}`}
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full py-2 rounded bg-[#E0231C] text-white text-xs font-semibold cursor-pointer"
                    >
                      Create Offer Code
                    </button>
                  </form>
                </div>

                <div className={`p-6 rounded-xl space-y-4 ${theme.card}`}>
                  <h2 className={`text-sm font-semibold flex items-center gap-2 ${theme.heading}`}>
                    <ImageIcon className="w-4 h-4 text-[#F97316]" />
                    <span>Homepage Campaign Banners</span>
                  </h2>
                  <div className="space-y-2">
                    {data.banners.map((b) => (
                      <div
                        key={b.id}
                        className={`p-3 rounded flex items-center justify-between gap-2 text-xs ${theme.subCard}`}
                      >
                        <div className="min-w-0">
                          <p className={`font-semibold truncate ${theme.heading}`}>{b.title}</p>
                          <p className={`text-[11px] truncate ${theme.muted}`}>{b.subtitle}</p>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/admin/banners/${b.id}`, {
                              method: 'PATCH',
                              requireToken: true,
                              body: JSON.stringify({ isActive: !b.isActive }),
                            });
                            await refreshAll();
                          }}
                          className={`px-2.5 py-1 rounded text-[11px] font-semibold shrink-0 cursor-pointer ${
                            b.isActive ? 'bg-emerald-600/20 text-emerald-400' : 'bg-zinc-600/20 text-zinc-400'
                          }`}
                        >
                          {b.isActive ? 'Active' : 'Hidden'}
                        </button>
                      </div>
                    ))}
                  </div>
                  <form onSubmit={handleAddBanner} className={`space-y-2.5 pt-3 border-t ${theme.border}`}>
                    <input
                      type="text"
                      required
                      value={bannerTitle}
                      onChange={(e) => setBannerTitle(e.target.value)}
                      placeholder="Banner Headline"
                      className={`w-full px-3 py-2 text-xs rounded ${theme.input}`}
                    />
                    <input
                      type="text"
                      required
                      value={bannerSubtitle}
                      onChange={(e) => setBannerSubtitle(e.target.value)}
                      placeholder="Banner Subtitle"
                      className={`w-full px-3 py-2 text-xs rounded ${theme.input}`}
                    />
                    <input
                      type="text"
                      value={bannerCta}
                      onChange={(e) => setBannerCta(e.target.value)}
                      placeholder="CTA Button Text"
                      className={`w-full px-3 py-2 text-xs rounded ${theme.input}`}
                    />
                    <button
                      type="submit"
                      className="w-full py-2 rounded bg-[#E0231C] text-white text-xs font-semibold cursor-pointer"
                    >
                      Publish Banner
                    </button>
                  </form>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {data.supportMessages.length === 0 ? (
                  <div className={`p-10 rounded-xl text-center text-sm ${theme.card} ${theme.muted}`}>
                    No support inquiries yet.
                  </div>
                ) : (
                  data.supportMessages.map((msg) => (
                    <div key={msg.id} className={`p-5 rounded-xl space-y-2 ${theme.card}`}>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className={`font-semibold ${theme.heading}`}>{msg.subject}</span>
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/admin/support/${msg.id}`, {
                              method: 'PATCH',
                              requireToken: true,
                              body: JSON.stringify({
                                status: msg.status === 'resolved' ? 'open' : 'resolved',
                              }),
                            });
                            await loadAdmin();
                          }}
                          className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                            msg.status === 'resolved'
                              ? 'bg-emerald-600/20 text-emerald-400'
                              : 'bg-amber-500/20 text-amber-400'
                          }`}
                        >
                          {msg.status === 'resolved' ? 'Resolved' : 'Mark Resolved'}
                        </button>
                      </div>
                      <p className={`text-xs ${theme.text}`}>{msg.message}</p>
                      <p className={`text-[11px] ${theme.muted}`}>
                        {msg.name} · {msg.email} {msg.phone ? `· ${msg.phone}` : ''}
                      </p>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
