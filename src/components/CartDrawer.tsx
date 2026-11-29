import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext.tsx';
import { formatINR } from '../lib/api.ts';
import { SafeImage } from './SafeImage.tsx';

interface CartDrawerProps {
  onCheckout: () => void;
  onSelectProduct: (slug: string) => void;
}

const FREE_SHIPPING_THRESHOLD = 2499;

export function CartDrawer({ onCheckout, onSelectProduct }: CartDrawerProps) {
  const {
    cart,
    cartSubtotal,
    cartDrawerOpen,
    setCartDrawerOpen,
    updateCartQty,
    removeCartItem,
    setBuyNowDraft,
  } = useMarketplace();

  if (!cartDrawerOpen) return null;

  const remainingForFree = Math.max(0, FREE_SHIPPING_THRESHOLD - cartSubtotal);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-xs"
        onClick={() => setCartDrawerOpen(false)}
      />
      <aside className="relative z-10 w-full max-w-md bg-[#111115] border-l border-white/[0.1] h-full flex flex-col">
        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#E0231C]" />
            <h2 className="font-display text-xl font-bold tracking-wide text-white">
              Shopping Cart
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setCartDrawerOpen(false)}
            aria-label="Close cart"
            className="p-2 text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Free shipping progress */}
        <div className="px-6 py-3 bg-[#16161B] border-b border-white/[0.06] text-xs text-zinc-300">
          {remainingForFree === 0 ? (
            <span className="text-emerald-400 font-medium">
              Eligible for Free Pan-India & Hyderabad Delivery.
            </span>
          ) : (
            <span>
              Add <strong className="font-mono tabular-nums text-white">{formatINR(remainingForFree)}</strong> more for free Pan-India delivery (or choose free Erragadda Store Pickup).
            </span>
          )}
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <ShoppingBag className="w-10 h-10 text-zinc-600 mb-3" />
              <p className="text-sm font-medium text-zinc-300">Your cart is empty</p>
              <p className="text-xs text-zinc-500 mt-1 max-w-xs">
                Browse verified Whey Protein, Creatine, Pre-Workout, and accessories to build your stack.
              </p>
            </div>
          ) : (
            cart.map((item) => (
              <div
                key={item.id}
                className="flex gap-4 pb-4 border-b border-white/[0.08] last:border-b-0"
              >
                <button
                  type="button"
                  onClick={() => {
                    setCartDrawerOpen(false);
                    onSelectProduct(item.product.slug);
                  }}
                  className="w-20 h-20 rounded-md overflow-hidden bg-[#18181D] shrink-0 cursor-pointer"
                >
                  <SafeImage
                    src={item.product.imageUrl}
                    alt={item.product.name}
                    className="w-full h-full object-cover"
                  />
                </button>

                <div className="flex-1 min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      setCartDrawerOpen(false);
                      onSelectProduct(item.product.slug);
                    }}
                    className="text-sm font-semibold text-white hover:text-[#F97316] text-left line-clamp-2 cursor-pointer"
                  >
                    {item.product.name}
                  </button>
                  <p className="text-xs text-zinc-400 mt-0.5 truncate">
                    {item.flavor} · {item.size}
                  </p>
                  <p className="font-mono tabular-nums text-sm font-semibold text-white mt-1.5">
                    {formatINR(item.product.discountPrice * item.quantity)}
                  </p>

                  <div className="mt-2.5 flex items-center justify-between">
                    <div className="inline-flex items-center border border-white/[0.12] rounded-md">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.id, item.quantity - 1)}
                        className="p-1.5 text-zinc-300 hover:text-white cursor-pointer"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-3 text-xs font-mono tabular-nums text-white">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.id, item.quantity + 1)}
                        className="p-1.5 text-zinc-300 hover:text-white cursor-pointer"
                        aria-label="Increase quantity"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeCartItem(item.id)}
                      className="text-zinc-500 hover:text-red-400 p-1.5 cursor-pointer"
                      aria-label="Remove item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {cart.length > 0 && (
          <div className="p-6 border-t border-white/[0.08] bg-[#0D0D11] space-y-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-zinc-400">Subtotal</span>
              <span className="font-mono tabular-nums text-lg font-bold text-white">
                {formatINR(cartSubtotal)}
              </span>
            </div>
            <p className="text-xs text-zinc-500">
              Delivery charges & promo codes calculated at checkout based on your Indian pincode.
            </p>
            <button
              type="button"
              onClick={() => {
                setBuyNowDraft(null);
                setCartDrawerOpen(false);
                onCheckout();
              }}
              className="w-full py-3 px-4 rounded-md bg-[#E0231C] hover:bg-[#c81e18] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              Proceed to Checkout
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
