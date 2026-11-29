import { Heart, ShieldCheck, ShoppingBag, Star } from 'lucide-react';
import type { Product } from '../types/marketplace.ts';
import { formatINR } from '../lib/api.ts';
import { useMarketplace } from '../context/MarketplaceContext.tsx';
import { SafeImage } from './SafeImage.tsx';

interface ProductCardProps {
  product: Product;
  onSelect: (slug: string) => void;
}

export function ProductCard({ product, onSelect }: ProductCardProps) {
  const { addToCart, wishlistIds, toggleWishlist } = useMarketplace();
  const isWishlisted = wishlistIds.has(product.id);
  const discountPct =
    product.mrp > product.discountPrice
      ? Math.round(((product.mrp - product.discountPrice) / product.mrp) * 100)
      : 0;

  return (
    <article className="group flex flex-col bg-[#141418] border border-white/[0.08] rounded-lg overflow-hidden transition-transform duration-200 hover:-translate-y-0.5 hover:border-white/[0.16]">
      <div className="relative aspect-[4/3] w-full bg-[#101014] overflow-hidden">
        <button
          type="button"
          onClick={() => onSelect(product.slug)}
          className="block w-full h-full text-left cursor-pointer"
        >
          <SafeImage
            src={product.imageUrl}
            alt={`${product.brand} ${product.name}`}
            fallbackLabel={product.name}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </button>

        <button
          type="button"
          onClick={() => toggleWishlist(product.id)}
          aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
          className="absolute top-3 right-3 w-9 h-9 rounded-full bg-[#0A0A0C]/80 border border-white/[0.12] flex items-center justify-center text-zinc-300 hover:text-[#E0231C] transition-colors cursor-pointer"
        >
          <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-[#E0231C] text-[#E0231C]' : ''}`} />
        </button>

        {product.isSampleListing && (
          <span className="absolute bottom-3 left-3 text-[11px] font-medium tracking-wide text-zinc-300 bg-[#0A0A0C]/85 px-2 py-0.5 rounded">
            Sample Listing
          </span>
        )}
      </div>

      <div className="p-5 flex-1 flex flex-col">
        {/* Clean unboxed typographic metadata */}
        <div className="flex items-center flex-wrap gap-x-2 gap-y-0.5 text-xs text-zinc-400">
          <span className="font-medium text-zinc-300">{product.brand}</span>
          <span aria-hidden="true">·</span>
          <span>{product.categoryName}</span>
        </div>

        <button
          type="button"
          onClick={() => onSelect(product.slug)}
          className="mt-2 text-left text-base font-semibold text-white group-hover:text-[#F97316] transition-colors line-clamp-2 cursor-pointer"
        >
          {product.name}
        </button>

        <div className="mt-2 flex items-center gap-2 text-xs text-zinc-400">
          {product.sellerStatus === 'approved' && (
            <ShieldCheck className="w-3.5 h-3.5 text-[#D4A017] shrink-0" />
          )}
          <span className="truncate">{product.sellerName}</span>
          <span aria-hidden="true">·</span>
          <span className="shrink-0">{product.sellerCity}</span>
        </div>

        <div className="mt-2 flex items-center gap-1.5 text-xs text-zinc-400">
          <Star className="w-3.5 h-3.5 text-[#D4A017] fill-[#D4A017]" />
          <span className="font-mono tabular-nums text-zinc-200">
            {product.reviewCount > 0 ? product.avgRating.toFixed(1) : 'New'}
          </span>
          {product.reviewCount > 0 && (
            <span className="text-zinc-500">({product.reviewCount})</span>
          )}
          <span aria-hidden="true" className="text-zinc-600">·</span>
          <span className={product.stock > 0 ? 'text-emerald-400' : 'text-red-400'}>
            {product.stock > 0 ? `${product.stock} in stock` : 'Out of stock'}
          </span>
        </div>

        <div className="mt-auto pt-4 flex items-end justify-between gap-3 border-t border-white/[0.06]">
          <div>
            <div className="flex items-baseline gap-2">
              <span className="font-mono tabular-nums text-lg font-semibold text-white">
                {formatINR(product.discountPrice)}
              </span>
              {discountPct > 0 && (
                <span className="font-mono tabular-nums text-xs text-zinc-500 line-through">
                  {formatINR(product.mrp)}
                </span>
              )}
            </div>
            {discountPct > 0 && (
              <p className="text-[11px] font-medium text-[#F97316] tabular-nums">
                Save {discountPct}%
              </p>
            )}
          </div>

          <button
            type="button"
            disabled={product.stock <= 0}
            onClick={() =>
              addToCart(product, product.flavors[0] || 'Standard', product.sizes[0] || 'Standard', 1)
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md bg-[#E0231C] text-white hover:bg-[#c81e18] disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Add to Cart</span>
          </button>
        </div>
      </div>
    </article>
  );
}
