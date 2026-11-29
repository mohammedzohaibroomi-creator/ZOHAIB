import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Heart,
  MapPin,
  ShieldCheck,
  ShoppingBag,
  Star,
  Store,
  Truck,
  Zap,
} from 'lucide-react';
import { apiFetch, formatINR } from '../lib/api.ts';
import { useMarketplace } from '../context/MarketplaceContext.tsx';
import type { PincodeQuote, Product, ProductReview } from '../types/marketplace.ts';
import { SafeImage } from './SafeImage.tsx';

interface ProductDetailViewProps {
  slug: string;
  onBack: () => void;
  onBuyNow: () => void;
  onNavigateSeller: (sellerId: number) => void;
}

interface ProductDetailResponse {
  product: Product;
  seller: {
    id: number;
    shopName: string;
    ownerName: string;
    city: string;
    state: string;
    pincode: string;
    contactNumber: string;
    fssaiLicense: string;
    status: string;
    businessDescription: string;
  } | null;
  reviews: ProductReview[];
}

export function ProductDetailView({
  slug,
  onBack,
  onBuyNow,
  onNavigateSeller,
}: ProductDetailViewProps) {
  const {
    profile,
    signInWithGoogle,
    addToCart,
    setBuyNowDraft,
    wishlistIds,
    toggleWishlist,
    notify,
  } = useMarketplace();

  const [data, setData] = useState<ProductDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedFlavor, setSelectedFlavor] = useState('');
  const [selectedSize, setSelectedSize] = useState('');
  const [quantity, setQuantity] = useState(1);

  const [pincode, setPincode] = useState('500018');
  const [pincodeQuote, setPincodeQuote] = useState<PincodeQuote | null>(null);
  const [checkingPincode, setCheckingPincode] = useState(false);

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    apiFetch<ProductDetailResponse>(`/api/products/${encodeURIComponent(slug)}`)
      .then((res) => {
        if (!active) return;
        setData(res);
        setSelectedFlavor(res.product.flavors[0] || 'Standard');
        setSelectedSize(res.product.sizes[0] || 'Standard');
        document.title = `${res.product.name} | MUSCLE MAFIA`;
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Unable to load product.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  const checkDelivery = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setCheckingPincode(true);
    try {
      const subtotal = (data?.product.discountPrice || 0) * quantity;
      const quote = await apiFetch<PincodeQuote>(
        `/api/delivery/check?pincode=${encodeURIComponent(pincode)}&subtotal=${subtotal}`
      );
      setPincodeQuote(quote);
    } catch {
      notify('Could not verify pincode right now.', 'error');
    } finally {
      setCheckingPincode(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) return;
    if (!profile) {
      await signInWithGoogle();
      return;
    }
    setSubmittingReview(true);
    try {
      const created = await apiFetch<ProductReview>(`/api/products/${data.product.id}/reviews`, {
        method: 'POST',
        requireToken: true,
        body: JSON.stringify({
          rating: reviewRating,
          title: reviewTitle,
          comment: reviewComment,
        }),
      });
      setData((prev) =>
        prev
          ? {
              ...prev,
              reviews: [created, ...prev.reviews],
              product: {
                ...prev.product,
                reviewCount: prev.product.reviewCount + 1,
                avgRating:
                  Math.round(
                    ((prev.product.avgRating * prev.product.reviewCount + created.rating) /
                      (prev.product.reviewCount + 1)) *
                      10
                  ) / 10,
              },
            }
          : prev
      );
      setReviewTitle('');
      setReviewComment('');
      notify('Review published.', 'success');
    } catch (err: any) {
      notify(err?.message || 'Unable to submit review.', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <div className="h-[520px] rounded-xl bg-[#141418] animate-pulse" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-20 text-center space-y-4">
        <p className="text-lg font-semibold text-white">{error || 'Product not found'}</p>
        <button
          type="button"
          onClick={onBack}
          className="px-5 py-2.5 rounded-md bg-[#E0231C] text-white text-sm font-semibold cursor-pointer"
        >
          Back to Catalog
        </button>
      </div>
    );
  }

  const { product, seller, reviews } = data;
  const isWishlisted = wishlistIds.has(product.id);
  const discountPct =
    product.mrp > product.discountPrice
      ? Math.round(((product.mrp - product.discountPrice) / product.mrp) * 100)
      : 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 pb-24 lg:pb-16">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-xs font-medium text-zinc-400 hover:text-white mb-6 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Supplements</span>
      </button>

      {/* Main Two-Column Contiguous Purchase Module */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Sticky Product Gallery Left */}
        <div className="lg:col-span-6 lg:sticky lg:top-24 space-y-4">
          <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-[#141418] border border-white/[0.08]">
            <SafeImage
              src={product.imageUrl}
              alt={`${product.brand} ${product.name}`}
              className="w-full h-full object-cover"
            />
            {product.isSampleListing && (
              <span className="absolute top-4 left-4 text-xs font-medium text-zinc-200 bg-[#0A0A0C]/85 px-2.5 py-1 rounded">
                Sample Catalog Listing
              </span>
            )}
          </div>

          {/* Authenticity & Batch Dossier */}
          <div className="p-6 rounded-xl bg-[#141418] border border-white/[0.08] space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <ShieldCheck className="w-5 h-5 text-[#D4A017]" />
              <span>Authenticity &amp; Batch Verification</span>
            </div>
            <p className="text-xs text-zinc-400 leading-relaxed">
              {product.authenticityNote ||
                'Supplied through verified distributor channels. Inspect neck seal and batch number upon delivery.'}
            </p>
            <dl className="grid grid-cols-2 gap-4 pt-2 border-t border-white/[0.06] text-xs">
              <div>
                <dt className="text-zinc-500">Batch Number</dt>
                <dd className="font-mono text-zinc-200 mt-0.5">{product.batchNumber || 'Printed on tub'}</dd>
              </div>
              <div>
                <dt className="text-zinc-500">Expiry Date</dt>
                <dd className="font-mono text-zinc-200 mt-0.5">{product.expiryDate || 'Minimum 12+ months'}</dd>
              </div>
              <div>
                <dt className="text-zinc-500">Manufacturer</dt>
                <dd className="text-zinc-200 mt-0.5">{product.manufacturer || product.brand}</dd>
              </div>
              <div>
                <dt className="text-zinc-500">Distributor</dt>
                <dd className="text-zinc-200 mt-0.5">{product.distributor || seller?.shopName}</dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Contiguous Purchase Module Right */}
        <div className="lg:col-span-6 space-y-6">
          <div className="p-6 sm:p-8 rounded-xl bg-[#141418] border border-white/[0.08] space-y-6">
            <div>
              <div className="flex items-center gap-2 text-xs text-zinc-400">
                <span className="font-semibold text-[#F97316]">{product.brand}</span>
                <span>·</span>
                <span>{product.categoryName}</span>
                <span>·</span>
                <span className={product.stock > 0 ? 'text-emerald-400' : 'text-red-400'}>
                  {product.stock > 0 ? `In Stock (${product.stock} units)` : 'Out of Stock'}
                </span>
              </div>

              <h1 className="font-display text-3xl sm:text-4xl font-bold text-white mt-2 leading-tight">
                {product.name}
              </h1>

              <div className="mt-3 flex items-center gap-2 text-xs text-zinc-300">
                <Star className="w-4 h-4 text-[#D4A017] fill-[#D4A017]" />
                <span className="font-mono tabular-nums font-semibold">
                  {product.reviewCount > 0 ? product.avgRating.toFixed(1) : 'No ratings yet'}
                </span>
                <span className="text-zinc-500">
                  ({product.reviewCount} {product.reviewCount === 1 ? 'review' : 'reviews'})
                </span>
              </div>
            </div>

            {/* Pricing */}
            <div className="pt-4 border-t border-white/[0.08]">
              <div className="flex items-baseline gap-3">
                <span className="font-mono tabular-nums text-3xl font-bold text-white">
                  {formatINR(product.discountPrice)}
                </span>
                {discountPct > 0 && (
                  <>
                    <span className="font-mono tabular-nums text-base text-zinc-500 line-through">
                      {formatINR(product.mrp)}
                    </span>
                    <span className="text-sm font-semibold text-[#F97316] tabular-nums">
                      {discountPct}% off
                    </span>
                  </>
                )}
              </div>
              <p className="text-xs text-zinc-500 mt-1">Inclusive of all taxes · Eligible for Cash on Delivery</p>
            </div>

            {/* Flavors */}
            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-2">
                Flavour: <span className="text-white">{selectedFlavor}</span>
              </label>
              <div className="flex flex-wrap gap-2">
                {product.flavors.map((flavor) => (
                  <button
                    key={flavor}
                    type="button"
                    onClick={() => setSelectedFlavor(flavor)}
                    className={`px-3.5 py-2 text-xs rounded-md border transition-colors cursor-pointer ${
                      selectedFlavor === flavor
                        ? 'bg-[#E0231C]/15 border-[#E0231C] text-white font-semibold'
                        : 'bg-[#0A0A0C] border-white/[0.1] text-zinc-300 hover:border-white/[0.25]'
                    }`}
                  >
                    {flavor}
                  </button>
                ))}
              </div>
            </div>

            {/* Sizes */}
            <div>
              <label className="block text-xs font-semibold text-zinc-300 mb-2">
                Pack Size: <span className="text-white">{selectedSize}</span>
              </label>
              <div className="flex flex-wrap gap-2">
                {product.sizes.map((size) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => setSelectedSize(size)}
                    className={`px-3.5 py-2 text-xs rounded-md border transition-colors cursor-pointer ${
                      selectedSize === size
                        ? 'bg-[#E0231C]/15 border-[#E0231C] text-white font-semibold'
                        : 'bg-[#0A0A0C] border-white/[0.1] text-zinc-300 hover:border-white/[0.25]'
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>

            {/* Quantity & Primary Actions */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center gap-3">
                <label className="text-xs font-semibold text-zinc-400">Quantity</label>
                <select
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                  className="bg-[#0A0A0C] border border-white/[0.12] rounded-md px-3 py-2 text-xs font-mono tabular-nums text-white"
                >
                  {Array.from({ length: Math.min(10, Math.max(1, product.stock)) }).map((_, i) => (
                    <option key={i + 1} value={i + 1}>
                      {i + 1}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={product.stock <= 0}
                  onClick={() => addToCart(product, selectedFlavor, selectedSize, quantity)}
                  className="inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-md bg-[#E0231C] hover:bg-[#c81e18] disabled:opacity-40 text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>Add to Cart</span>
                </button>
                <button
                  type="button"
                  disabled={product.stock <= 0}
                  onClick={() => {
                    setBuyNowDraft({
                      product,
                      flavor: selectedFlavor,
                      size: selectedSize,
                      quantity,
                    });
                    onBuyNow();
                  }}
                  className="inline-flex items-center justify-center gap-2 py-3.5 px-5 rounded-md bg-[#F97316] hover:bg-[#ea660d] disabled:opacity-40 text-[#0A0A0C] text-sm font-bold transition-colors cursor-pointer"
                >
                  <Zap className="w-4 h-4" />
                  <span>Buy Now</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => toggleWishlist(product.id)}
                className="w-full py-2.5 px-4 rounded-md border border-white/[0.1] hover:border-white/[0.22] text-xs font-medium text-zinc-300 hover:text-white inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-[#E0231C] text-[#E0231C]' : ''}`} />
                <span>{isWishlisted ? 'Saved in Wishlist' : 'Save to Wishlist'}</span>
              </button>
            </div>

            {/* Pincode Delivery Availability Checker */}
            <div className="pt-5 border-t border-white/[0.08] space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <Truck className="w-4 h-4 text-[#F97316]" />
                <span>Check Indian Pincode Delivery &amp; Store Pickup</span>
              </div>
              <form onSubmit={checkDelivery} className="flex gap-2">
                <input
                  type="text"
                  maxLength={6}
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))}
                  placeholder="Enter 6-digit pincode"
                  className="flex-1 px-3.5 py-2 text-xs font-mono tabular-nums bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white focus:outline-none focus:border-[#E0231C]"
                />
                <button
                  type="submit"
                  disabled={checkingPincode}
                  className="px-4 py-2 text-xs font-semibold bg-[#1C1C22] hover:bg-[#272730] border border-white/[0.12] text-white rounded-md cursor-pointer"
                >
                  {checkingPincode ? 'Checking...' : 'Check'}
                </button>
              </form>

              {pincodeQuote && (
                <div
                  className={`p-3.5 rounded-md text-xs space-y-1.5 border ${
                    pincodeQuote.valid
                      ? 'bg-[#0D0D11] border-white/[0.1] text-zinc-300'
                      : 'bg-red-950/30 border-red-500/30 text-red-300'
                  }`}
                >
                  <p className="font-semibold text-white">{pincodeQuote.regionLabel}</p>
                  <p>{pincodeQuote.message}</p>
                  {pincodeQuote.valid && (
                    <div className="pt-1 flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-mono tabular-nums text-zinc-400">
                      <span>ETA: {pincodeQuote.estimatedDays}</span>
                      {pincodeQuote.localDeliveryAvailable && (
                        <span>
                          Hyd Local: {pincodeQuote.deliveryCharges.local_delivery === 0 ? 'FREE' : formatINR(pincodeQuote.deliveryCharges.local_delivery)}
                        </span>
                      )}
                      <span>
                        Pan-India: {pincodeQuote.deliveryCharges.pan_india_shipping === 0 ? 'FREE' : formatINR(pincodeQuote.deliveryCharges.pan_india_shipping)}
                      </span>
                      <span className="text-emerald-400">Store Pickup: FREE</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Product Description */}
          <div className="p-6 rounded-xl bg-[#141418] border border-white/[0.08] space-y-3">
            <h2 className="font-display text-2xl font-bold text-white">Product Overview</h2>
            <p className="text-sm text-zinc-300 leading-relaxed">{product.description}</p>
            <p className="text-xs text-zinc-500 pt-2 border-t border-white/[0.06]">
              Nutritional supplements are intended to complement a balanced diet and exercise routine. Always verify seal integrity and consult a qualified professional for specific dietary needs.
            </p>
          </div>

          {/* Seller Information Card */}
          {seller && (
            <div className="p-6 rounded-xl bg-[#141418] border border-white/[0.08] space-y-3">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 text-xs text-[#D4A017] font-medium">
                    <Store className="w-4 h-4" />
                    <span>{seller.status === 'approved' ? 'Verified Seller' : 'Seller'}</span>
                  </div>
                  <h3 className="text-base font-semibold text-white mt-1">{seller.shopName}</h3>
                  <p className="text-xs text-zinc-400 mt-0.5 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-zinc-500" />
                    <span>
                      {seller.city}, {seller.state} ({seller.pincode})
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateSeller(seller.id)}
                  className="text-xs font-semibold text-[#F97316] hover:text-white whitespace-nowrap cursor-pointer"
                >
                  All Store Items →
                </button>
              </div>
              {seller.fssaiLicense && (
                <p className="text-xs text-zinc-400 font-mono">
                  FSSAI License: {seller.fssaiLicense}
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Reviews & Ratings Section */}
      <section className="mt-14 pt-12 border-t border-white/[0.08] grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-5">
          <h2 className="font-display text-2xl font-bold text-white">Write a Customer Review</h2>
          <p className="text-xs text-zinc-400 mt-1 mb-5">
            Share batch seal verification feedback, mixability, and delivery experience.
          </p>
          <form
            onSubmit={handleReviewSubmit}
            className="p-6 rounded-xl bg-[#141418] border border-white/[0.08] space-y-4"
          >
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">Rating</label>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setReviewRating(star)}
                    className="p-1 cursor-pointer"
                    aria-label={`Rate ${star} stars`}
                  >
                    <Star
                      className={`w-5 h-5 ${
                        star <= reviewRating ? 'text-[#D4A017] fill-[#D4A017]' : 'text-zinc-600'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">Headline</label>
              <input
                type="text"
                required
                value={reviewTitle}
                onChange={(e) => setReviewTitle(e.target.value)}
                placeholder="e.g., Authentic batch seal & timely delivery"
                className="w-full px-3.5 py-2 text-xs bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white focus:outline-none focus:border-[#E0231C]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">Review</label>
              <textarea
                rows={3}
                required
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Describe packaging, authenticity check, and product experience..."
                className="w-full px-3.5 py-2 text-xs bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white focus:outline-none focus:border-[#E0231C]"
              />
            </div>
            <button
              type="submit"
              disabled={submittingReview}
              className="w-full py-2.5 px-4 rounded-md bg-[#E0231C] hover:bg-[#c81e18] text-white text-xs font-semibold cursor-pointer"
            >
              {profile ? (submittingReview ? 'Submitting...' : 'Publish Review') : 'Sign In to Review'}
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <h2 className="font-display text-2xl font-bold text-white">
            Customer Reviews ({reviews.length})
          </h2>
          {reviews.length === 0 ? (
            <div className="p-8 rounded-xl bg-[#141418] border border-white/[0.08] text-sm text-zinc-400">
              No reviews yet for this listing. Be the first to review it after trying it.
            </div>
          ) : (
            reviews.map((rev) => (
              <div
                key={rev.id}
                className="p-5 rounded-xl bg-[#141418] border border-white/[0.08] space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1 text-[#D4A017]">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`w-3.5 h-3.5 ${i < rev.rating ? 'fill-[#D4A017]' : 'text-zinc-700'}`}
                      />
                    ))}
                  </div>
                  <span className="text-[11px] font-mono text-zinc-500">
                    {new Date(rev.createdAt).toLocaleDateString('en-IN')}
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-white">{rev.title}</h3>
                <p className="text-xs text-zinc-300 leading-relaxed">{rev.comment}</p>
                <p className="text-[11px] text-zinc-500 flex items-center gap-1.5 pt-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                  <span>{rev.reviewerName}</span>
                </p>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Sticky Mobile Bottom Buy Bar (<= 15% mobile height) */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#111115]/95 backdrop-blur-md border-t border-white/[0.1] px-4 py-3 flex items-center justify-between gap-3">
        <div>
          <p className="font-mono tabular-nums text-base font-bold text-white">
            {formatINR(product.discountPrice)}
          </p>
          <p className="text-[11px] text-zinc-400 truncate max-w-[140px]">{selectedSize}</p>
        </div>
        <button
          type="button"
          disabled={product.stock <= 0}
          onClick={() => addToCart(product, selectedFlavor, selectedSize, quantity)}
          className="px-5 py-2.5 rounded-md bg-[#E0231C] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
        >
          Add to Cart
        </button>
      </div>
    </div>
  );
}
