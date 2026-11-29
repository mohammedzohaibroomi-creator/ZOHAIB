import { useState } from 'react';
import { Menu, Plus, ShoppingBag, User, X, ShieldCheck, Store, LogOut } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext.tsx';

export type AppRoute =
  | { page: 'home' }
  | { page: 'shop'; category?: string; query?: string; sellerId?: number }
  | { page: 'product'; slug: string }
  | { page: 'checkout' }
  | { page: 'track'; orderNumber?: string }
  | { page: 'customer' }
  | { page: 'seller' }
  | { page: 'admin'; initialTab?: 'overview' | 'products' | 'orders' | 'payments' | 'qrcodes' | 'inventory' | 'customers' | 'sellers' | 'marketing' | 'support' | 'settings'; openAddProduct?: number }
  | { page: 'info'; section: 'about' | 'contact' | 'faq' | 'privacy' | 'terms' | 'returns' | 'shipping' };

interface NavbarProps {
  route: AppRoute;
  onNavigate: (next: AppRoute) => void;
}

export function Navbar({ route, onNavigate }: NavbarProps) {
  const { profile, signInWithGoogle, logout, cartCount, setCartDrawerOpen } = useMarketplace();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  const navItems: Array<{ label: string; active: boolean; target: AppRoute }> = [
    { label: 'Shop', active: route.page === 'shop', target: { page: 'shop' } },
    {
      label: 'Track Order',
      active: route.page === 'track',
      target: { page: 'track' },
    },
    {
      label: 'Sell With Us',
      active: route.page === 'seller',
      target: { page: 'seller' },
    },
    {
      label: 'About',
      active: route.page === 'info' && route.section === 'about',
      target: { page: 'info', section: 'about' },
    },
    {
      label: 'Support',
      active: route.page === 'info' && route.section === 'contact',
      target: { page: 'info', section: 'contact' },
    },
  ];

  const handleNav = (target: AppRoute) => {
    setMobileOpen(false);
    setAccountMenuOpen(false);
    onNavigate(target);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#0A0A0C]/95 backdrop-blur-md border-b border-white/[0.08]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
        {/* Zone 1: Single-element Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleNav({ page: 'home' })}
          className="font-display text-2xl font-bold tracking-[0.06em] text-white hover:text-[#E0231C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          MUSCLE <span className="text-[#E0231C]">MAFIA</span>
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-zinc-300">
          {navItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => handleNav(item.target)}
              className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                item.active
                  ? 'border-[#E0231C] text-white'
                  : 'border-transparent hover:text-white hover:border-zinc-600'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: Admin Quick Add + Cart + Account Action */}
        <div className="flex items-center gap-2.5 shrink-0">
          {profile?.role === 'admin' && (
            <button
              type="button"
              onClick={() =>
                handleNav({ page: 'admin', initialTab: 'products', openAddProduct: Date.now() })
              }
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#D4A017]/15 text-[#D4A017] hover:bg-[#D4A017] hover:text-black border border-[#D4A017]/40 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Product</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setCartDrawerOpen(true)}
            aria-label="Open shopping cart"
            className="relative inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold text-zinc-200 hover:text-white border border-white/[0.1] rounded-md hover:border-white/[0.22] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4" />
            <span className="hidden sm:inline">Cart</span>
            <span className="font-mono tabular-nums text-[#F97316]">{cartCount}</span>
          </button>

          {profile ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setAccountMenuOpen((v) => !v)}
                className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold bg-[#E0231C] text-white rounded-md hover:bg-[#c81e18] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <User className="w-3.5 h-3.5" />
                <span className="max-w-[110px] truncate">{profile.fullName.split(' ')[0]}</span>
              </button>

              {accountMenuOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-[#141418] border border-white/[0.1] rounded-lg shadow-2xl py-2 z-50">
                  <div className="px-4 py-2 border-b border-white/[0.08]">
                    <p className="text-xs font-semibold text-white truncate">{profile.fullName}</p>
                    <p className="text-[11px] text-zinc-400 truncate">{profile.email}</p>
                    <p className="text-[11px] text-[#D4A017] mt-0.5 capitalize">{profile.role} account</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleNav({ page: 'customer' })}
                    className="w-full text-left px-4 py-2 text-xs text-zinc-200 hover:bg-white/[0.05] flex items-center gap-2.5 cursor-pointer"
                  >
                    <User className="w-3.5 h-3.5 text-zinc-400" />
                    <span>Customer Dashboard</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleNav({ page: 'seller' })}
                    className="w-full text-left px-4 py-2 text-xs text-zinc-200 hover:bg-white/[0.05] flex items-center gap-2.5 cursor-pointer"
                  >
                    <Store className="w-3.5 h-3.5 text-[#F97316]" />
                    <span>Seller Dashboard</span>
                  </button>

                  {profile.role === 'admin' && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          handleNav({
                            page: 'admin',
                            initialTab: 'products',
                            openAddProduct: Date.now(),
                          })
                        }
                        className="w-full text-left px-4 py-2 text-xs text-emerald-400 hover:bg-white/[0.05] flex items-center gap-2.5 cursor-pointer font-semibold"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add New Product</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleNav({ page: 'admin' })}
                        className="w-full text-left px-4 py-2 text-xs text-[#D4A017] hover:bg-white/[0.05] flex items-center gap-2.5 cursor-pointer"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Admin Console</span>
                      </button>
                    </>
                  )}

                  <div className="border-t border-white/[0.08] mt-1 pt-1">
                    <button
                      type="button"
                      onClick={async () => {
                        setAccountMenuOpen(false);
                        await logout();
                      }}
                      className="w-full text-left px-4 py-2 text-xs text-zinc-400 hover:text-white hover:bg-white/[0.05] flex items-center gap-2.5 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={signInWithGoogle}
              className="px-4 py-2 text-xs font-semibold bg-[#E0231C] text-white rounded-md hover:bg-[#c81e18] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle mobile menu"
            className="md:hidden p-2 text-zinc-300 hover:text-white cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-white/[0.08] bg-[#101014] px-4 py-4 space-y-2">
          {navItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => handleNav(item.target)}
              className="block w-full text-left px-3 py-2.5 text-sm font-medium text-zinc-200 hover:bg-white/[0.05] rounded-md cursor-pointer"
            >
              {item.label}
            </button>
          ))}
          {profile && (
            <div className="pt-2 border-t border-white/[0.08] space-y-1">
              <button
                type="button"
                onClick={() => handleNav({ page: 'customer' })}
                className="block w-full text-left px-3 py-2 text-sm text-zinc-300 hover:bg-white/[0.05] rounded-md"
              >
                Customer Dashboard
              </button>
              {profile.role === 'admin' && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      handleNav({
                        page: 'admin',
                        initialTab: 'products',
                        openAddProduct: Date.now(),
                      })
                    }
                    className="block w-full text-left px-3 py-2 text-sm font-semibold text-emerald-400 hover:bg-white/[0.05] rounded-md"
                  >
                    + Add New Product
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNav({ page: 'admin' })}
                    className="block w-full text-left px-3 py-2 text-sm text-[#D4A017] hover:bg-white/[0.05] rounded-md"
                  >
                    Admin Console
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </header>
  );
}
