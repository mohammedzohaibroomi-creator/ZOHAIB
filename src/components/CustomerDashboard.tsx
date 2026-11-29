import { useEffect, useState } from 'react';
import { Heart, MapPin, Package, Plus, QrCode, Trash2, User, X } from 'lucide-react';
import { apiFetch, formatINR } from '../lib/api.ts';
import { useMarketplace } from '../context/MarketplaceContext.tsx';
import type { Address, Order, PaymentTransaction, Product } from '../types/marketplace.ts';
import { ProductCard } from './ProductCard.tsx';
import { DynamicQrPaymentView } from './DynamicQrPaymentView.tsx';

interface CustomerDashboardProps {
  onSelectProduct: (slug: string) => void;
  onTrackOrder: (orderNumber: string) => void;
}

type Tab = 'orders' | 'profile' | 'addresses' | 'wishlist';

export function CustomerDashboard({ onSelectProduct, onTrackOrder }: CustomerDashboardProps) {
  const { profile, signInWithGoogle, refreshProfile, paymentConfig, notify } = useMarketplace();
  const [tab, setTab] = useState<Tab>('orders');

  const [orders, setOrders] = useState<Order[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [wishlist, setWishlist] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeQrOrder, setActiveQrOrder] = useState<{
    order: Order;
    transaction: PaymentTransaction;
  } | null>(null);
  const [openingQrFor, setOpeningQrFor] = useState<string | null>(null);

  const [fullName, setFullName] = useState(profile?.fullName || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [savingProfile, setSavingProfile] = useState(false);

  // New Address Form
  const [label, setLabel] = useState('Home');
  const [recipientName, setRecipientName] = useState('');
  const [addrPhone, setAddrPhone] = useState('');
  const [line1, setLine1] = useState('');
  const [line2, setLine2] = useState('');
  const [city, setCity] = useState('Hyderabad');
  const [stateName, setStateName] = useState('Telangana');
  const [pincode, setPincode] = useState('500018');
  const [savingAddr, setSavingAddr] = useState(false);

  const loadData = async () => {
    if (!profile) return;
    setLoading(true);
    try {
      const [ord, addrs, wish] = await Promise.all([
        apiFetch<Order[]>('/api/orders/mine', { requireToken: true }),
        apiFetch<Address[]>('/api/addresses', { requireToken: true }),
        apiFetch<Product[]>('/api/wishlist', { requireToken: true }),
      ]);
      setOrders(ord);
      setAddresses(addrs);
      setWishlist(wish);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (profile) {
      setFullName(profile.fullName);
      setPhone(profile.phone);
      setRecipientName(profile.fullName);
      setAddrPhone(profile.phone);
      loadData();
    }
  }, [profile]);

  if (!profile) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-20 text-center space-y-5">
        <User className="w-10 h-10 text-[#E0231C] mx-auto" />
        <h1 className="font-display text-4xl font-bold text-white">Customer Account</h1>
        <p className="text-sm text-zinc-400">
          Sign in with Google to view your order history, track shipments, manage saved Indian addresses, and access your wishlist.
        </p>
        <button
          type="button"
          onClick={signInWithGoogle}
          className="px-6 py-3 rounded-md bg-[#E0231C] hover:bg-[#c81e18] text-white text-sm font-semibold cursor-pointer"
        >
          Sign In with Google
        </button>
      </div>
    );
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await apiFetch('/api/me', {
        method: 'PATCH',
        requireToken: true,
        body: JSON.stringify({ fullName, phone }),
      });
      await refreshProfile();
      notify('Profile updated.', 'success');
    } catch (err: any) {
      notify(err?.message || 'Unable to save profile.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAddr(true);
    try {
      await apiFetch('/api/addresses', {
        method: 'POST',
        requireToken: true,
        body: JSON.stringify({
          label,
          recipientName,
          phone: addrPhone,
          line1,
          line2,
          city,
          state: stateName,
          pincode,
          isDefault: addresses.length === 0,
        }),
      });
      setLine1('');
      setLine2('');
      await loadData();
      notify('Address saved.', 'success');
    } catch (err: any) {
      notify(err?.message || 'Unable to save address.', 'error');
    } finally {
      setSavingAddr(false);
    }
  };

  const handleDeleteAddress = async (id: number) => {
    try {
      await apiFetch(`/api/addresses/${id}`, { method: 'DELETE', requireToken: true });
      setAddresses((prev) => prev.filter((a) => a.id !== id));
      notify('Address removed.', 'info');
    } catch {
      notify('Unable to remove address.', 'error');
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
      <div className="pb-6 border-b border-white/[0.08]">
        <h1 className="font-display text-4xl font-bold text-white">Customer Dashboard</h1>
        <p className="text-sm text-zinc-400 mt-1">
          {profile.fullName} · {profile.email}
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-8 items-start">
        <aside className="bg-[#141418] border border-white/[0.08] rounded-lg p-3 space-y-1">
          {(
            [
              { id: 'orders', label: `Orders (${orders.length})`, icon: Package },
              { id: 'wishlist', label: `Wishlist (${wishlist.length})`, icon: Heart },
              { id: 'addresses', label: `Addresses (${addresses.length})`, icon: MapPin },
              { id: 'profile', label: 'Profile Settings', icon: User },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  tab === item.id
                    ? 'bg-[#E0231C] text-white'
                    : 'text-zinc-300 hover:bg-white/[0.05]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </aside>

        <div>
          {loading ? (
            <div className="h-64 rounded-lg bg-[#141418] animate-pulse" />
          ) : tab === 'orders' ? (
            <div className="space-y-4">
              {orders.length === 0 ? (
                <div className="p-10 rounded-xl bg-[#141418] border border-white/[0.08] text-center text-sm text-zinc-400">
                  You have not placed any orders yet.
                </div>
              ) : (
                orders.map((ord) => {
                  const canOpenQr =
                    ord.paymentMethod !== 'cod' &&
                    ord.paymentStatus !== 'cod_pending';
                  return (
                    <div
                      key={ord.id}
                      className="p-6 rounded-xl bg-[#141418] border border-white/[0.08] space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-white/[0.06]">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-mono text-sm font-bold text-white">{ord.orderNumber}</p>
                            <span
                              className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded ${
                                ord.paymentStatus === 'paid'
                                  ? 'bg-emerald-500/15 text-emerald-300'
                                  : ord.paymentStatus === 'pending' || ord.paymentStatus === 'processing'
                                    ? 'bg-amber-500/15 text-amber-300'
                                    : ord.paymentStatus === 'cod_pending'
                                      ? 'bg-sky-500/15 text-sky-300'
                                      : 'bg-red-500/15 text-red-300'
                              }`}
                            >
                              {ord.paymentStatus.replace(/_/g, ' ')}
                            </span>
                          </div>
                          <p className="text-xs text-zinc-400 mt-0.5">
                            {new Date(ord.createdAt).toLocaleString('en-IN')} ·{' '}
                            <span className="capitalize text-[#F97316]">{ord.status.replace(/_/g, ' ')}</span>
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-3">
                          <span className="font-mono tabular-nums text-base font-bold text-white">
                            {formatINR(ord.totalAmount)}
                          </span>
                          {canOpenQr && (
                            <button
                              type="button"
                              disabled={openingQrFor === ord.orderNumber}
                              onClick={async () => {
                                setOpeningQrFor(ord.orderNumber);
                                try {
                                  const res = await apiFetch<{
                                    order: Order;
                                    transaction: PaymentTransaction | null;
                                  }>(`/api/payments/${encodeURIComponent(ord.orderNumber)}`, {
                                    requireToken: true,
                                  });
                                  if (res.transaction) {
                                    setActiveQrOrder({
                                      order: res.order,
                                      transaction: res.transaction,
                                    });
                                  } else {
                                    notify('No dynamic QR transaction found for this order.', 'info');
                                  }
                                } catch (err: any) {
                                  notify(err?.message || 'Unable to load payment QR.', 'error');
                                } finally {
                                  setOpeningQrFor(null);
                                }
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#E0231C]/15 border border-[#E0231C]/50 hover:bg-[#E0231C] text-xs font-semibold text-white cursor-pointer transition-colors"
                            >
                              <QrCode className="w-3.5 h-3.5" />
                              <span>
                                {openingQrFor === ord.orderNumber
                                  ? 'Loading...'
                                  : ord.paymentStatus === 'pending'
                                    ? 'Pay via QR'
                                    : 'Payment Receipt'}
                              </span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onTrackOrder(ord.orderNumber)}
                            className="px-3.5 py-1.5 rounded-md border border-white/[0.15] hover:border-[#E0231C] text-xs font-semibold text-white cursor-pointer"
                          >
                            Track
                          </button>
                        </div>
                      </div>

                      <div className="space-y-2">
                        {ord.items.map((item) => (
                          <div key={item.id} className="flex justify-between text-xs text-zinc-300">
                            <span>
                              {item.productName}{' '}
                              <span className="text-zinc-500">
                                ({item.flavor} · {item.size}) × {item.quantity}
                              </span>
                            </span>
                            <span className="font-mono tabular-nums">
                              {formatINR(item.unitPrice * item.quantity)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          ) : tab === 'wishlist' ? (
            wishlist.length === 0 ? (
              <div className="p-10 rounded-xl bg-[#141418] border border-white/[0.08] text-center text-sm text-zinc-400">
                Your wishlist is empty. Tap the heart icon on any supplement to save it here.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {wishlist.map((prod) => (
                  <ProductCard key={prod.id} product={prod} onSelect={onSelectProduct} />
                ))}
              </div>
            )
          ) : tab === 'addresses' ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="space-y-4">
                <h2 className="text-sm font-semibold text-white">Saved Addresses</h2>
                {addresses.length === 0 ? (
                  <p className="text-xs text-zinc-400 p-6 rounded-lg bg-[#141418] border border-white/[0.08]">
                    No saved addresses yet. Add your home or gym address for faster checkout.
                  </p>
                ) : (
                  addresses.map((addr) => (
                    <div
                      key={addr.id}
                      className="p-5 rounded-lg bg-[#141418] border border-white/[0.08] flex items-start justify-between gap-4"
                    >
                      <div className="text-xs space-y-1">
                        <p className="font-semibold text-white">
                          {addr.label} · {addr.recipientName}
                        </p>
                        <p className="text-zinc-300">
                          {addr.line1}
                          {addr.line2 ? `, ${addr.line2}` : ''}
                        </p>
                        <p className="text-zinc-400">
                          {addr.city}, {addr.state} — <span className="font-mono">{addr.pincode}</span>
                        </p>
                        <p className="font-mono text-zinc-500">{addr.phone}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteAddress(addr.id)}
                        className="p-1.5 text-zinc-500 hover:text-red-400 cursor-pointer"
                        aria-label="Delete address"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))
                )}
              </div>

              <form
                onSubmit={handleAddAddress}
                className="p-6 rounded-xl bg-[#141418] border border-white/[0.08] space-y-3"
              >
                <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                  <Plus className="w-4 h-4 text-[#E0231C]" />
                  <span>Add New Delivery Address</span>
                </h2>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    placeholder="Label (Home / Gym)"
                    className="px-3 py-2 text-xs bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white"
                  />
                  <input
                    type="text"
                    required
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    placeholder="Recipient Name"
                    className="px-3 py-2 text-xs bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white"
                  />
                </div>
                <input
                  type="tel"
                  required
                  value={addrPhone}
                  onChange={(e) => setAddrPhone(e.target.value)}
                  placeholder="Phone Number"
                  className="w-full px-3 py-2 text-xs font-mono bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white"
                />
                <input
                  type="text"
                  required
                  value={line1}
                  onChange={(e) => setLine1(e.target.value)}
                  placeholder="Street / Flat / Building"
                  className="w-full px-3 py-2 text-xs bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white"
                />
                <input
                  type="text"
                  value={line2}
                  onChange={(e) => setLine2(e.target.value)}
                  placeholder="Landmark (Optional)"
                  className="w-full px-3 py-2 text-xs bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white"
                />
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="City"
                    className="px-3 py-2 text-xs bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white"
                  />
                  <input
                    type="text"
                    required
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    placeholder="State"
                    className="px-3 py-2 text-xs bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white"
                  />
                  <input
                    type="text"
                    required
                    maxLength={6}
                    value={pincode}
                    onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))}
                    placeholder="Pincode"
                    className="px-3 py-2 text-xs font-mono bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingAddr}
                  className="w-full py-2.5 rounded-md bg-[#E0231C] text-white text-xs font-semibold cursor-pointer"
                >
                  {savingAddr ? 'Saving...' : 'Save Address'}
                </button>
              </form>
            </div>
          ) : (
            <form
              onSubmit={handleSaveProfile}
              className="max-w-lg p-6 rounded-xl bg-[#141418] border border-white/[0.08] space-y-4"
            >
              <h2 className="text-base font-semibold text-white">Profile Information</h2>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Email (Google Account)</label>
                <input
                  type="email"
                  disabled
                  value={profile.email}
                  className="w-full px-3.5 py-2.5 text-xs bg-[#0D0D10] border border-white/[0.06] rounded-md text-zinc-500"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Contact Phone</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="10-digit Indian mobile"
                  className="w-full px-3.5 py-2.5 text-xs font-mono bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white"
                />
              </div>
              <button
                type="submit"
                disabled={savingProfile}
                className="px-5 py-2.5 rounded-md bg-[#E0231C] text-white text-xs font-semibold cursor-pointer"
              >
                {savingProfile ? 'Saving...' : 'Save Changes'}
              </button>
            </form>
          )}
        </div>
      </div>

      {activeQrOrder && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm overflow-y-auto p-4 sm:p-6">
          <div className="max-w-5xl mx-auto">
            <div className="flex justify-end mb-2">
              <button
                type="button"
                onClick={() => {
                  setActiveQrOrder(null);
                  loadData();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#141418] border border-white/[0.15] text-xs font-semibold text-zinc-200 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
                <span>Close Payment View</span>
              </button>
            </div>
            <DynamicQrPaymentView
              order={activeQrOrder.order}
              initialTransaction={activeQrOrder.transaction}
              razorpayConfigured={paymentConfig.razorpayConfigured}
              razorpayKeyId={paymentConfig.razorpayKeyId}
              upiMerchantName={paymentConfig.upiMerchantName}
              onTrackOrder={(ord) => {
                setActiveQrOrder(null);
                onTrackOrder(ord.orderNumber);
              }}
              onContinueShopping={() => {
                setActiveQrOrder(null);
                loadData();
              }}
              onNotify={notify}
            />
          </div>
        </div>
      )}
    </div>
  );
}
