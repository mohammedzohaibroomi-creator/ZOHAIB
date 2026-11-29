import { useEffect, useState } from 'react';
import { Plus, RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import { useMarketplace } from '../context/MarketplaceContext.tsx';
import type { Product } from '../types/marketplace.ts';
import { ProductCard } from './ProductCard.tsx';

interface ShopCatalogViewProps {
  initialCategory?: string;
  initialQuery?: string;
  initialSellerId?: number;
  onSelectProduct: (slug: string) => void;
  onAddProduct?: () => void;
}

export function ShopCatalogView({
  initialCategory,
  initialQuery,
  initialSellerId,
  onSelectProduct,
  onAddProduct,
}: ShopCatalogViewProps) {
  const { storefront, profile } = useMarketplace();
  const [query, setQuery] = useState(initialQuery || '');
  const [category, setCategory] = useState(initialCategory || 'all');
  const [brand, setBrand] = useState('all');
  const [sellerId, setSellerId] = useState<string>(initialSellerId ? String(initialSellerId) : 'all');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [minRating, setMinRating] = useState('0');
  const [sort, setSort] = useState('popular');

  const [results, setResults] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setCategory(initialCategory || 'all');
  }, [initialCategory]);

  useEffect(() => {
    setQuery(initialQuery || '');
  }, [initialQuery]);

  useEffect(() => {
    setSellerId(initialSellerId ? String(initialSellerId) : 'all');
  }, [initialSellerId]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (query.trim()) params.set('q', query.trim());
        if (category !== 'all') params.set('category', category);
        if (brand !== 'all') params.set('brand', brand);
        if (sellerId !== 'all') params.set('sellerId', sellerId);
        if (minPrice) params.set('minPrice', minPrice);
        if (maxPrice) params.set('maxPrice', maxPrice);
        if (Number(minRating) > 0) params.set('minRating', minRating);
        params.set('sort', sort);

        const data = await apiFetch<Product[]>(`/api/products?${params.toString()}`);
        if (!controller.signal.aborted) {
          setResults(data);
        }
      } catch (err: any) {
        if (!controller.signal.aborted) {
          setError(err?.message || 'Unable to filter products.');
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 180);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [query, category, brand, sellerId, minPrice, maxPrice, minRating, sort]);

  const resetFilters = () => {
    setQuery('');
    setCategory('all');
    setBrand('all');
    setSellerId('all');
    setMinPrice('');
    setMaxPrice('');
    setMinRating('0');
    setSort('popular');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-8 border-b border-white/[0.08]">
        <div>
          <h1 className="font-display text-4xl font-bold text-white tracking-wide">
            Supplements Marketplace
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Filter verified listings across all 8 nutrition categories, brands, prices, ratings, and Indian sellers.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {profile?.role === 'admin' && onAddProduct && (
            <button
              type="button"
              onClick={onAddProduct}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#E0231C] hover:bg-[#c81e18] text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Add Product</span>
            </button>
          )}
          <span className="text-xs text-zinc-400 font-mono tabular-nums">
            {results.length} {results.length === 1 ? 'product' : 'products'}
          </span>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            aria-label="Sort products"
            className="bg-[#141418] border border-white/[0.12] rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#E0231C]"
          >
            <option value="popular">Sort: Popularity</option>
            <option value="newest">Sort: Newest Arrivals</option>
            <option value="price_asc">Sort: Price Low to High</option>
            <option value="price_desc">Sort: Price High to Low</option>
          </select>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-8 items-start">
        {/* Filter Sidebar */}
        <aside className="bg-[#141418] border border-white/[0.08] rounded-lg p-5 space-y-6 lg:sticky lg:top-24">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <SlidersHorizontal className="w-4 h-4 text-[#E0231C]" />
              <span>Filters</span>
            </div>
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs text-zinc-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          </div>

          {/* Search input */}
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">
              Search Product / Brand
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Whey, Creatine, ON..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-[#0A0A0C] border border-white/[0.1] rounded-md text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#E0231C]"
              />
            </div>
          </div>

          {/* Category */}
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">Category</label>
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => setCategory('all')}
                className={`w-full text-left px-2.5 py-1.5 rounded text-xs transition-colors cursor-pointer ${
                  category === 'all'
                    ? 'bg-[#E0231C] text-white font-semibold'
                    : 'text-zinc-300 hover:bg-white/[0.05]'
                }`}
              >
                All Categories
              </button>
              {storefront.categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.slug)}
                  className={`w-full text-left px-2.5 py-1.5 rounded text-xs flex items-center justify-between transition-colors cursor-pointer ${
                    category === cat.slug
                      ? 'bg-[#E0231C] text-white font-semibold'
                      : 'text-zinc-300 hover:bg-white/[0.05]'
                  }`}
                >
                  <span className="truncate">{cat.name}</span>
                  <span className="font-mono tabular-nums opacity-70">{cat.productCount || 0}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Brand */}
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">Brand</label>
            <select
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              className="w-full bg-[#0A0A0C] border border-white/[0.1] rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#E0231C]"
            >
              <option value="all">All Brands</option>
              {storefront.brands.map((b) => (
                <option key={b} value={b.toLowerCase()}>
                  {b}
                </option>
              ))}
            </select>
          </div>

          {/* Seller */}
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">Verified Seller</label>
            <select
              value={sellerId}
              onChange={(e) => setSellerId(e.target.value)}
              className="w-full bg-[#0A0A0C] border border-white/[0.1] rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#E0231C]"
            >
              <option value="all">All Verified Sellers</option>
              {storefront.sellers.map((s) => (
                <option key={s.id} value={String(s.id)}>
                  {s.shopName}
                </option>
              ))}
            </select>
          </div>

          {/* Price Range */}
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">Price Range (₹)</label>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min={0}
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                placeholder="Min ₹"
                className="w-full px-2.5 py-2 text-xs font-mono tabular-nums bg-[#0A0A0C] border border-white/[0.1] rounded-md text-white focus:outline-none focus:border-[#E0231C]"
              />
              <input
                type="number"
                min={0}
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                placeholder="Max ₹"
                className="w-full px-2.5 py-2 text-xs font-mono tabular-nums bg-[#0A0A0C] border border-white/[0.1] rounded-md text-white focus:outline-none focus:border-[#E0231C]"
              />
            </div>
          </div>

          {/* Minimum Rating */}
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1.5">Minimum Rating</label>
            <select
              value={minRating}
              onChange={(e) => setMinRating(e.target.value)}
              className="w-full bg-[#0A0A0C] border border-white/[0.1] rounded-md px-3 py-2 text-xs text-white focus:outline-none focus:border-[#E0231C]"
            >
              <option value="0">Any Rating</option>
              <option value="4">4★ &amp; Above</option>
              <option value="4.5">4.5★ &amp; Above</option>
            </select>
          </div>
        </aside>

        {/* Product Grid */}
        <div>
          {error ? (
            <div className="p-8 rounded-lg bg-[#141418] border border-red-500/30 text-sm text-red-300">
              {error}
            </div>
          ) : loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="h-[410px] rounded-lg bg-[#141418] animate-pulse" />
              ))}
            </div>
          ) : results.length === 0 ? (
            <div className="p-12 rounded-lg bg-[#141418] border border-white/[0.08] text-center space-y-3">
              <p className="text-base font-semibold text-white">No matching supplements found</p>
              <p className="text-xs text-zinc-400">
                Try clearing one or more filters or searching by a different brand or category.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="px-4 py-2 text-xs font-semibold rounded-md bg-[#E0231C] text-white cursor-pointer"
              >
                Clear All Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
              {results.map((product) => (
                <ProductCard key={product.id} product={product} onSelect={onSelectProduct} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
