import { useEffect, useState } from 'react';
import { MarketplaceProvider, useMarketplace } from './context/MarketplaceContext.tsx';
import { Navbar, type AppRoute } from './components/Navbar.tsx';
import { HomeView } from './components/HomeView.tsx';
import { ShopCatalogView } from './components/ShopCatalogView.tsx';
import { ProductDetailView } from './components/ProductDetailView.tsx';
import { CheckoutView } from './components/CheckoutView.tsx';
import { TrackOrderView } from './components/TrackOrderView.tsx';
import { CustomerDashboard } from './components/CustomerDashboard.tsx';
import { SellerDashboard } from './components/SellerDashboard.tsx';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { InfoPagesView } from './components/InfoPagesView.tsx';
import { CartDrawer } from './components/CartDrawer.tsx';
import { Footer } from './components/Footer.tsx';

function ToastHost() {
  const { toasts } = useMarketplace();
  if (toasts.length === 0) return null;
  return (
    <div className="fixed bottom-5 right-5 z-50 space-y-2 max-w-sm pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`px-4 py-3 rounded-lg border text-xs font-medium shadow-2xl ${
            t.type === 'error'
              ? 'bg-[#221012] border-red-500/40 text-red-200'
              : t.type === 'success'
                ? 'bg-[#101F18] border-emerald-500/40 text-emerald-200'
                : 'bg-[#141418] border-white/[0.15] text-zinc-100'
          }`}
        >
          {t.text}
        </div>
      ))}
    </div>
  );
}

function AppShell() {
  const [route, setRoute] = useState<AppRoute>({ page: 'home' });

  const navigate = (next: AppRoute) => {
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    if (route.page === 'home') {
      document.title = 'MUSCLE MAFIA — Fuel Your Strength | Authentic Supplements Marketplace India';
    } else if (route.page === 'shop') {
      document.title = 'Shop Verified Supplements | MUSCLE MAFIA';
    } else if (route.page === 'seller') {
      document.title = 'Seller Dashboard & Registration | MUSCLE MAFIA';
    } else if (route.page === 'admin') {
      document.title = 'Admin Operations Console | MUSCLE MAFIA';
    } else if (route.page === 'customer') {
      document.title = 'Customer Dashboard | MUSCLE MAFIA';
    } else if (route.page === 'track') {
      document.title = 'Track Order | MUSCLE MAFIA';
    } else if (route.page === 'checkout') {
      document.title = 'Secure Checkout | MUSCLE MAFIA';
    }
  }, [route]);

  return (
    <div className="min-h-screen flex flex-col bg-[#0A0A0C] text-[#F4F4F6]">
      <Navbar route={route} onNavigate={navigate} />

      <main className="flex-1">
        {route.page === 'home' && <HomeView onNavigate={navigate} />}

        {route.page === 'shop' && (
          <ShopCatalogView
            initialCategory={route.category}
            initialQuery={route.query}
            initialSellerId={route.sellerId}
            onSelectProduct={(slug) => navigate({ page: 'product', slug })}
            onAddProduct={() =>
              navigate({ page: 'admin', initialTab: 'products', openAddProduct: Date.now() })
            }
          />
        )}

        {route.page === 'product' && (
          <ProductDetailView
            slug={route.slug}
            onBack={() => navigate({ page: 'shop' })}
            onBuyNow={() => navigate({ page: 'checkout' })}
            onNavigateSeller={(sellerId) => navigate({ page: 'shop', sellerId })}
          />
        )}

        {route.page === 'checkout' && (
          <CheckoutView
            onOrderComplete={(order) =>
              navigate({ page: 'track', orderNumber: order.orderNumber })
            }
            onContinueShopping={() => navigate({ page: 'shop' })}
          />
        )}

        {route.page === 'track' && (
          <TrackOrderView initialOrderNumber={route.orderNumber} />
        )}

        {route.page === 'customer' && (
          <CustomerDashboard
            onSelectProduct={(slug) => navigate({ page: 'product', slug })}
            onTrackOrder={(orderNumber) => navigate({ page: 'track', orderNumber })}
          />
        )}

        {route.page === 'seller' && (
          <SellerDashboard
            onAdminAddProduct={() =>
              navigate({ page: 'admin', initialTab: 'products', openAddProduct: Date.now() })
            }
          />
        )}

        {route.page === 'admin' && (
          <AdminDashboard
            initialTab={route.initialTab}
            openAddProductNonce={route.openAddProduct}
          />
        )}

        {route.page === 'info' && (
          <InfoPagesView
            section={route.section}
            onChangeSection={(section) => navigate({ page: 'info', section })}
          />
        )}
      </main>

      <Footer onNavigate={navigate} />

      <CartDrawer
        onCheckout={() => navigate({ page: 'checkout' })}
        onSelectProduct={(slug) => navigate({ page: 'product', slug })}
      />
      <ToastHost />
    </div>
  );
}

export default function App() {
  return (
    <MarketplaceProvider>
      <AppShell />
    </MarketplaceProvider>
  );
}
