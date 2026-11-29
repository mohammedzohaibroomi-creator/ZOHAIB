import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  MapPin,
  Search,
  ShieldCheck,
  Star,
  Store,
  Truck,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext.tsx';
import type { AppRoute } from './Navbar.tsx';
import { ProductCard } from './ProductCard.tsx';
import { SafeImage } from './SafeImage.tsx';

interface HomeViewProps {
  onNavigate: (next: AppRoute) => void;
}

type CollectionTab = 'featured' | 'bestsellers' | 'trending';

const HERO_BANNER_FALLBACK = '/src/assets/images/muscle_mafia_hero_banner_1795886735924.jpg';

export function HomeView({ onNavigate }: HomeViewProps) {
  const { storefront, storefrontLoading, storefrontError, refreshStorefront, notify } =
    useMarketplace();
  const [collectionTab, setCollectionTab] = useState<CollectionTab>('featured');
  const [heroSearch, setHeroSearch] = useState('');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const primaryBanner = storefront.banners[0];

  const displayedProducts = useMemo(() => {
    const all = storefront.products;
    if (collectionTab === 'featured') {
      const f = all.filter((p) => p.isFeatured);
      return (f.length ? f : all).slice(0, 6);
    }
    if (collectionTab === 'bestsellers') {
      const b = all.filter((p) => p.isBestSeller);
      return (b.length ? b : all).slice(0, 6);
    }
    const t = all.filter((p) => p.isTrending);
    return (t.length ? t : all).slice(0, 6);
  }, [storefront.products, collectionTab]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onNavigate({ page: 'shop', query: heroSearch.trim() });
  };

  const copyOfferCode = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(code);
    notify(`Offer code ${code} copied. Apply it at checkout.`, 'success');
    window.setTimeout(() => setCopiedCode(null), 2000);
  };

  return (
    <div className="bg-[#0A0A0C]">
      {/* Muscle Mafia Hero Banner ("FUEL YOUR STRENGTH.") */}
      <section className="relative overflow-hidden border-b border-white/[0.08]">
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-12 lg:pt-10 lg:pb-16">
          <div className="relative rounded-xl overflow-hidden border border-white/[0.1] bg-[#141418] min-h-[500px] lg:min-h-[540px] flex items-center">
            <SafeImage
              src={primaryBanner?.imageUrl || HERO_BANNER_FALLBACK}
              alt="Muscle Mafia Gym Supplements Campaign"
              className="absolute inset-0 w-full h-full object-cover object-center"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#0A0A0C]/95 via-[#0A0A0C]/80 to-[#0A0A0C]/25" />

            <div className="relative z-10 max-w-2xl px-6 sm:px-12 py-12 space-y-6">
              <p className="text-xs font-semibold tracking-[0.2em] text-[#D4A017]">
                HYDERABAD FLAGSHIP · PAN-INDIA VERIFIED MARKETPLACE
              </p>
              <h1 className="font-display text-5xl sm:text-6xl lg:text-7xl font-bold tracking-tight text-white leading-[0.98]">
                {primaryBanner?.title || 'FUEL YOUR STRENGTH.'}
              </h1>
              <p className="text-base text-zinc-300 leading-relaxed max-w-xl">
                {primaryBanner?.subtitle ||
                  'Authentic gym supplements directly from admin-verified Indian retailers. Batch-transparent listings, Natraj Nagar Erragadda pickup, and insured Pan-India shipping.'}
              </p>

              {/* Inline Search + Primary Shop Now CTA */}
              <form
                onSubmit={handleSearchSubmit}
                className="flex flex-col sm:flex-row gap-3 pt-1 max-w-xl"
              >
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={heroSearch}
                    onChange={(e) => setHeroSearch(e.target.value)}
                    placeholder="Search Whey Protein, Creatine, Brands..."
                    className="w-full pl-10 pr-4 py-3 text-sm bg-[#0A0A0C]/90 border border-white/[0.15] rounded-md text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#E0231C]"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-md bg-[#E0231C] hover:bg-[#c81e18] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Shop Now</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-zinc-300">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#D4A017]" />
                  <span>Batch &amp; Expiry Disclosed</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Truck className="w-4 h-4 text-[#F97316]" />
                  <span>All-India Shipping &amp; COD</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-[#E0231C]" />
                  <span>Erragadda, Hyderabad Store Pickup</span>
                </span>
              </div>
            </div>
          </div>

          {/* 8 Supplement Categories Bar */}
          <div className="mt-10">
            <div className="flex items-end justify-between gap-4 mb-5">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-wide">
                  Shop by Category
                </h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Eight dedicated supplement and training gear aisles
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate({ page: 'shop' })}
                className="text-xs font-semibold text-[#F97316] hover:text-white inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <span>Browse All Catalog</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {storefront.categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onNavigate({ page: 'shop', category: cat.slug })}
                  className="group text-left p-4 rounded-lg bg-[#141418] border border-white/[0.08] hover:border-[#E0231C]/60 transition-colors cursor-pointer"
                >
                  <p className="text-sm font-semibold text-white group-hover:text-[#F97316] transition-colors">
                    {cat.name}
                  </p>
                  <p className="text-xs text-zinc-500 mt-1 font-mono tabular-nums">
                    {cat.productCount || 0} listings
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 3. Curated Supplement Showcase (Featured / Best Sellers / Trending) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 border-b border-white/[0.08]">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
          <div>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-white tracking-wide">
              Verified Supplement Catalog
            </h2>
            <p className="text-sm text-zinc-400 mt-1">
              Initial starter products are clearly marked as Sample Listings until sellers publish live inventory.
            </p>
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#141418] border border-white/[0.08] self-start">
            {(
              [
                { id: 'featured', label: 'Featured' },
                { id: 'bestsellers', label: 'Best Sellers' },
                { id: 'trending', label: 'Trending' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCollectionTab(tab.id)}
                className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  collectionTab === tab.id
                    ? 'bg-[#E0231C] text-white'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {storefrontError ? (
          <div className="p-8 rounded-lg bg-[#141418] border border-red-500/30 text-center space-y-3">
            <p className="text-sm text-red-300">{storefrontError}</p>
            <button
              type="button"
              onClick={refreshStorefront}
              className="px-4 py-2 text-xs font-semibold rounded-md bg-[#E0231C] text-white cursor-pointer"
            >
              Retry Loading Catalog
            </button>
          </div>
        ) : storefrontLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="h-[420px] rounded-lg bg-[#141418] border border-white/[0.06] animate-pulse"
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {displayedProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                onSelect={(slug) => onNavigate({ page: 'product', slug })}
              />
            ))}
          </div>
        )}

        <div className="mt-10 flex justify-center">
          <button
            type="button"
            onClick={() => onNavigate({ page: 'shop' })}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-md border border-white/[0.15] text-sm font-semibold text-white hover:border-[#E0231C] hover:text-[#F97316] transition-colors cursor-pointer"
          >
            <span>Explore Full Supplement Marketplace</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* 4. Special Offers + Featured Brands + Verified Sellers */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 border-b border-white/[0.08] space-y-16">
        {/* Active Offers */}
        {storefront.offers.length > 0 && (
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-wide mb-5">
              Active Marketplace Offers
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {storefront.offers.map((offer) => (
                <div
                  key={offer.id}
                  className="p-6 rounded-lg bg-[#141418] border border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <p className="text-xs font-semibold text-[#F97316] font-mono tabular-nums">
                      {offer.discountPercent}% OFF · MIN ORDER ₹{offer.minOrderAmount.toLocaleString('en-IN')}
                    </p>
                    <h3 className="text-lg font-semibold text-white mt-1">{offer.title}</h3>
                    <p className="text-xs text-zinc-400 mt-1">{offer.description}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyOfferCode(offer.code)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#1C1C22] border border-white/[0.12] hover:border-[#D4A017] text-xs font-mono font-semibold text-[#D4A017] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copiedCode === offer.code ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>{offer.code}</span>
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Featured Brands */}
        {storefront.brands.length > 0 && (
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-wide mb-5">
              Featured Nutrition Brands
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
              {storefront.brands.map((brand) => (
                <button
                  key={brand}
                  type="button"
                  onClick={() => onNavigate({ page: 'shop', query: brand })}
                  className="px-4 py-4 rounded-lg bg-[#141418] border border-white/[0.08] hover:border-white/[0.22] text-sm font-semibold text-zinc-200 hover:text-white transition-colors text-center cursor-pointer"
                >
                  {brand}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Verified Local & Pan-India Sellers */}
        <div>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-wide">
                Verified Local &amp; Regional Sellers
              </h2>
              <p className="text-sm text-zinc-400 mt-1">
                Every seller undergoes Admin GST &amp; FSSAI document inspection before listing supplements.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate({ page: 'seller' })}
              className="text-xs font-semibold text-[#D4A017] hover:text-white inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Store className="w-4 h-4" />
              <span>Register Your Supplement Shop</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {storefront.sellers.map((seller) => (
              <div
                key={seller.id}
                className="p-6 rounded-lg bg-[#141418] border border-white/[0.08] flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs text-[#D4A017] font-medium">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>Admin Verified Seller</span>
                  </div>
                  <h3 className="text-base font-semibold text-white">{seller.shopName}</h3>
                  <p className="text-xs text-zinc-400 leading-relaxed line-clamp-3">
                    {seller.businessDescription}
                  </p>
                </div>
                <div className="pt-4 border-t border-white/[0.06] flex items-center justify-between gap-3 text-xs">
                  <span className="text-zinc-400">
                    {seller.city}, {seller.state} · {seller.productCount || 0} items
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate({ page: 'shop', sellerId: seller.id })}
                    className="font-semibold text-[#F97316] hover:text-white whitespace-nowrap cursor-pointer"
                  >
                    View Store →
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Customer Reviews */}
      {storefront.reviews.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
          <div className="mb-8">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-wide">
              Verified Buyer Feedback
            </h2>
            <p className="text-sm text-zinc-400 mt-1">
              Recent reviews focused on seal authenticity, batch transparency, and delivery speed.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {storefront.reviews.slice(0, 3).map((review) => (
              <div
                key={review.id}
                className="p-6 rounded-lg bg-[#141418] border border-white/[0.08] flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-1 text-[#D4A017] mb-3">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`w-3.5 h-3.5 ${i < review.rating ? 'fill-[#D4A017]' : 'text-zinc-700'}`}
                      />
                    ))}
                  </div>
                  <h3 className="text-sm font-semibold text-white">{review.title}</h3>
                  <p className="text-xs text-zinc-400 leading-relaxed mt-2">{review.comment}</p>
                </div>
                <p className="text-xs text-zinc-500 pt-3 border-t border-white/[0.06]">
                  {review.reviewerName}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
