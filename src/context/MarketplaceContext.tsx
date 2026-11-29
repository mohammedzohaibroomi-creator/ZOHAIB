import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase.ts';
import { apiFetch } from '../lib/api.ts';
import type {
  Banner,
  CartItem,
  Category,
  Offer,
  PaymentConfig,
  Product,
  ProductReview,
  SellerProfile,
  UserProfile,
} from '../types/marketplace.ts';

export interface ToastMessage {
  id: number;
  type: 'success' | 'error' | 'info';
  text: string;
}

export interface BuyNowDraft {
  product: Product;
  flavor: string;
  size: string;
  quantity: number;
}

interface StorefrontData {
  categories: Category[];
  sellers: SellerProfile[];
  products: Product[];
  brands: string[];
  offers: Offer[];
  banners: Banner[];
  reviews: ProductReview[];
}

interface MarketplaceContextValue {
  firebaseUser: User | null;
  authLoading: boolean;
  profile: UserProfile | null;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;

  storefront: StorefrontData;
  storefrontLoading: boolean;
  storefrontError: string | null;
  refreshStorefront: () => Promise<void>;
  paymentConfig: PaymentConfig;

  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  cartDrawerOpen: boolean;
  setCartDrawerOpen: (open: boolean) => void;
  addToCart: (product: Product, flavor: string, size: string, quantity?: number) => Promise<void>;
  updateCartQty: (itemId: number, quantity: number) => Promise<void>;
  removeCartItem: (itemId: number) => Promise<void>;
  refreshCart: () => Promise<void>;

  buyNowDraft: BuyNowDraft | null;
  setBuyNowDraft: (draft: BuyNowDraft | null) => void;

  wishlistIds: Set<number>;
  toggleWishlist: (productId: number) => Promise<void>;

  toasts: ToastMessage[];
  notify: (text: string, type?: 'success' | 'error' | 'info') => void;
}

const emptyStorefront: StorefrontData = {
  categories: [],
  sellers: [],
  products: [],
  brands: [],
  offers: [],
  banners: [],
  reviews: [],
};

const MarketplaceContext = createContext<MarketplaceContextValue | null>(null);

export function MarketplaceProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  const [storefront, setStorefront] = useState<StorefrontData>(emptyStorefront);
  const [storefrontLoading, setStorefrontLoading] = useState(true);
  const [storefrontError, setStorefrontError] = useState<string | null>(null);
  const [paymentConfig, setPaymentConfig] = useState<PaymentConfig>({
    razorpayConfigured: false,
    codEnabled: true,
    supportedOnlineMethods: ['Razorpay', 'UPI', 'PhonePe', 'Google Pay', 'Debit / Credit Cards'],
  });

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [buyNowDraft, setBuyNowDraft] = useState<BuyNowDraft | null>(null);
  const [wishlistIds, setWishlistIds] = useState<Set<number>>(new Set());
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((text: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-3), { id, type, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const refreshStorefront = useCallback(async () => {
    setStorefrontLoading(true);
    setStorefrontError(null);
    try {
      const [data, payCfg] = await Promise.all([
        apiFetch<StorefrontData>('/api/storefront'),
        apiFetch<PaymentConfig>('/api/config/payments'),
      ]);
      setStorefront(data);
      setPaymentConfig(payCfg);
    } catch (err: any) {
      setStorefrontError(err?.message || 'Unable to load storefront data.');
    } finally {
      setStorefrontLoading(false);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!auth.currentUser) {
      setProfile(null);
      return;
    }
    try {
      const data = await apiFetch<UserProfile>('/api/me', { requireToken: true });
      setProfile(data);
    } catch {
      setProfile(null);
    }
  }, []);

  const refreshCart = useCallback(async () => {
    if (!auth.currentUser) return;
    try {
      const items = await apiFetch<CartItem[]>('/api/cart', { requireToken: true });
      setCart(items);
    } catch {
      // Keep current state on transient error
    }
  }, []);

  const refreshWishlist = useCallback(async () => {
    if (!auth.currentUser) {
      setWishlistIds(new Set());
      return;
    }
    try {
      const items = await apiFetch<Product[]>('/api/wishlist', { requireToken: true });
      setWishlistIds(new Set(items.map((p) => p.id)));
    } catch {
      // Ignore
    }
  }, []);

  useEffect(() => {
    refreshStorefront();
  }, [refreshStorefront]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthLoading(false);
      if (user) {
        await Promise.all([refreshProfile(), refreshCart(), refreshWishlist()]);
      } else {
        setProfile(null);
        setWishlistIds(new Set());
      }
    });
    return () => unsub();
  }, [refreshProfile, refreshCart, refreshWishlist]);

  const signInWithGoogle = useCallback(async () => {
    try {
      const guestCartSnapshot = !auth.currentUser ? [...cart] : [];
      await signInWithPopup(auth, googleAuthProvider);
      await refreshProfile();
      // Merge any guest cart items into DB cart after sign-in
      if (guestCartSnapshot.length > 0) {
        for (const item of guestCartSnapshot) {
          await apiFetch('/api/cart', {
            method: 'POST',
            requireToken: true,
            body: JSON.stringify({
              productId: item.productId,
              flavor: item.flavor,
              size: item.size,
              quantity: item.quantity,
            }),
          }).catch(() => {});
        }
      }
      await Promise.all([refreshCart(), refreshWishlist()]);
      notify('Signed in to Muscle Mafia.', 'success');
    } catch (err: any) {
      if (err?.code !== 'auth/popup-closed-by-user') {
        notify(err?.message || 'Sign-in could not be completed.', 'error');
      }
    }
  }, [cart, notify, refreshCart, refreshProfile, refreshWishlist]);

  const logout = useCallback(async () => {
    await signOut(auth);
    setProfile(null);
    setCart([]);
    setWishlistIds(new Set());
    setBuyNowDraft(null);
    notify('Signed out.', 'info');
  }, [notify]);

  const addToCart = useCallback(
    async (product: Product, flavor: string, size: string, quantity = 1) => {
      if (product.stock < 1) {
        notify('This item is currently out of stock.', 'error');
        return;
      }
      if (auth.currentUser) {
        try {
          await apiFetch('/api/cart', {
            method: 'POST',
            requireToken: true,
            body: JSON.stringify({ productId: product.id, flavor, size, quantity }),
          });
          await refreshCart();
          setCartDrawerOpen(true);
          notify(`Added ${product.name} to cart.`, 'success');
        } catch (err: any) {
          notify(err?.message || 'Could not add item to cart.', 'error');
        }
      } else {
        setCart((prev) => {
          const existingIdx = prev.findIndex(
            (i) => i.productId === product.id && i.flavor === flavor && i.size === size
          );
          if (existingIdx >= 0) {
            const updated = [...prev];
            updated[existingIdx] = {
              ...updated[existingIdx],
              quantity: Math.min(product.stock, updated[existingIdx].quantity + quantity),
            };
            return updated;
          }
          return [
            ...prev,
            {
              id: Date.now() + Math.floor(Math.random() * 1000),
              productId: product.id,
              flavor,
              size,
              quantity: Math.min(product.stock, quantity),
              product,
            },
          ];
        });
        setCartDrawerOpen(true);
        notify(`Added ${product.name} to cart.`, 'success');
      }
    },
    [notify, refreshCart]
  );

  const updateCartQty = useCallback(
    async (itemId: number, quantity: number) => {
      if (auth.currentUser) {
        try {
          await apiFetch(`/api/cart/${itemId}`, {
            method: 'PATCH',
            requireToken: true,
            body: JSON.stringify({ quantity }),
          });
          await refreshCart();
        } catch (err: any) {
          notify(err?.message || 'Unable to update quantity.', 'error');
        }
      } else {
        setCart((prev) =>
          quantity <= 0
            ? prev.filter((i) => i.id !== itemId)
            : prev.map((i) => (i.id === itemId ? { ...i, quantity: Math.min(i.product.stock, quantity) } : i))
        );
      }
    },
    [notify, refreshCart]
  );

  const removeCartItem = useCallback(
    async (itemId: number) => {
      if (auth.currentUser) {
        try {
          await apiFetch(`/api/cart/${itemId}`, { method: 'DELETE', requireToken: true });
          await refreshCart();
        } catch (err: any) {
          notify(err?.message || 'Unable to remove item.', 'error');
        }
      } else {
        setCart((prev) => prev.filter((i) => i.id !== itemId));
      }
    },
    [notify, refreshCart]
  );

  const toggleWishlist = useCallback(
    async (productId: number) => {
      if (!auth.currentUser) {
        notify('Sign in with Google to save items to your wishlist.', 'info');
        return;
      }
      try {
        const res = await apiFetch<{ wishlisted: boolean }>('/api/wishlist/toggle', {
          method: 'POST',
          requireToken: true,
          body: JSON.stringify({ productId }),
        });
        setWishlistIds((prev) => {
          const next = new Set(prev);
          if (res.wishlisted) next.add(productId);
          else next.delete(productId);
          return next;
        });
        notify(res.wishlisted ? 'Saved to wishlist.' : 'Removed from wishlist.', 'info');
      } catch (err: any) {
        notify(err?.message || 'Could not update wishlist.', 'error');
      }
    },
    [notify]
  );

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartSubtotal = cart.reduce((sum, item) => sum + item.product.discountPrice * item.quantity, 0);

  return (
    <MarketplaceContext.Provider
      value={{
        firebaseUser,
        authLoading,
        profile,
        signInWithGoogle,
        logout,
        refreshProfile,
        storefront,
        storefrontLoading,
        storefrontError,
        refreshStorefront,
        paymentConfig,
        cart,
        cartCount,
        cartSubtotal,
        cartDrawerOpen,
        setCartDrawerOpen,
        addToCart,
        updateCartQty,
        removeCartItem,
        refreshCart,
        buyNowDraft,
        setBuyNowDraft,
        wishlistIds,
        toggleWishlist,
        toasts,
        notify,
      }}
    >
      {children}
    </MarketplaceContext.Provider>
  );
}

export function useMarketplace() {
  const ctx = useContext(MarketplaceContext);
  if (!ctx) throw new Error('useMarketplace must be used within MarketplaceProvider');
  return ctx;
}
