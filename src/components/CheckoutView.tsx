import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Lock,
  MapPin,
  QrCode,
  Store,
  Truck,
} from 'lucide-react';
import { apiFetch, formatINR } from '../lib/api.ts';
import { useMarketplace } from '../context/MarketplaceContext.tsx';
import { evaluatePincode } from '../lib/pincode.ts';
import { DynamicQrPaymentView } from './DynamicQrPaymentView.tsx';
import type { Address, DeliveryMode, Order, PaymentTransaction } from '../types/marketplace.ts';

interface CheckoutViewProps {
  onOrderComplete: (order: Order) => void;
  onContinueShopping: () => void;
}

interface OrderCreateResponse extends Order {
  transaction?: PaymentTransaction | null;
  razorpayKeyId?: string | null;
}

export function CheckoutView({ onOrderComplete, onContinueShopping }: CheckoutViewProps) {
  const {
    profile,
    signInWithGoogle,
    cart,
    buyNowDraft,
    setBuyNowDraft,
    refreshCart,
    refreshStorefront,
    paymentConfig,
    storefront,
    notify,
  } = useMarketplace();

  const [savedAddresses, setSavedAddresses] = useState<Address[]>([]);
  const [deliveryMode, setDeliveryMode] = useState<DeliveryMode>('pan_india_shipping');
  const [paymentMethod, setPaymentMethod] = useState<'upi_qr' | 'razorpay' | 'cod'>('upi_qr');

  const [recipientName, setRecipientName] = useState(profile?.fullName || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [line1, setLine1] = useState('');
  const [line2, setLine2] = useState('');
  const [city, setCity] = useState('Hyderabad');
  const [stateName, setStateName] = useState('Telangana');
  const [pincode, setPincode] = useState('500018');

  const [offerCode, setOfferCode] = useState('');
  const [appliedOfferCode, setAppliedOfferCode] = useState('');
  const [placing, setPlacing] = useState(false);

  const [confirmedCodOrder, setConfirmedCodOrder] = useState<Order | null>(null);
  const [activeQrPayment, setActiveQrPayment] = useState<{
    order: Order;
    transaction: PaymentTransaction;
    razorpayKeyId?: string | null;
  } | null>(null);

  const checkoutLines = useMemo(() => {
    if (buyNowDraft) {
      return [
        {
          key: `buynow-${buyNowDraft.product.id}`,
          productId: buyNowDraft.product.id,
          name: buyNowDraft.product.name,
          flavor: buyNowDraft.flavor,
          size: buyNowDraft.size,
          quantity: buyNowDraft.quantity,
          unitPrice: buyNowDraft.product.discountPrice,
        },
      ];
    }
    return cart.map((item) => ({
      key: `cart-${item.id}`,
      productId: item.productId,
      name: item.product.name,
      flavor: item.flavor,
      size: item.size,
      quantity: item.quantity,
      unitPrice: item.product.discountPrice,
    }));
  }, [buyNowDraft, cart]);

  const subtotal = checkoutLines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0);

  const matchedOffer = useMemo(() => {
    if (!appliedOfferCode) return null;
    const found = storefront.offers.find(
      (o) => o.code.toUpperCase() === appliedOfferCode.toUpperCase() && o.isActive
    );
    if (!found || subtotal < found.minOrderAmount) return null;
    return found;
  }, [appliedOfferCode, storefront.offers, subtotal]);

  const discountAmount = matchedOffer ? Math.round((subtotal * matchedOffer.discountPercent) / 100) : 0;

  const deliveryInfo = useMemo(() => {
    if (deliveryMode === 'store_pickup') {
      return { valid: true, charge: 0, eta: 'Ready in 2 hours (Natraj Nagar, Hyderabad)', error: '' };
    }
    const quote = evaluatePincode(pincode, subtotal);
    if (!quote.valid || !quote.serviceable) {
      return { valid: false, charge: 0, eta: '', error: quote.message };
    }
    if (deliveryMode === 'local_delivery' && !quote.localDeliveryAvailable) {
      return {
        valid: false,
        charge: 0,
        eta: '',
        error: 'Local delivery is available for Hyderabad pincodes (500xxx–502xxx). Choose Pan-India Shipping instead.',
      };
    }
    const threshold = paymentConfig.freeShippingThreshold ?? 1999;
    const free = subtotal >= threshold;
    const charge = free
      ? 0
      : deliveryMode === 'local_delivery'
        ? (paymentConfig.localDeliveryCharge ?? 49)
        : (paymentConfig.panIndiaDeliveryCharge ?? 99);
    return {
      valid: true,
      charge,
      eta: deliveryMode === 'local_delivery' ? 'Same Day / Next Day' : quote.estimatedDays,
      error: '',
    };
  }, [pincode, deliveryMode, subtotal, paymentConfig]);

  const taxPercent = paymentConfig.taxPercent ?? 0;
  const taxableAmount = Math.max(0, subtotal - discountAmount);
  const taxAmount = taxPercent > 0 ? Math.round((taxableAmount * taxPercent) / 100) : 0;
  const finalTotal = Math.max(1, taxableAmount + taxAmount + (deliveryInfo.valid ? deliveryInfo.charge : 0));

  useEffect(() => {
    if (!profile) return;
    setRecipientName((prev) => prev || profile.fullName);
    setPhone((prev) => prev || profile.phone);
    apiFetch<Address[]>('/api/addresses', { requireToken: true })
      .then((list) => {
        setSavedAddresses(list);
        if (list.length > 0) {
          const def = list.find((a) => a.isDefault) || list[0];
          setRecipientName(def.recipientName);
          setPhone(def.phone);
          setLine1(def.line1);
          setLine2(def.line2 || '');
          setCity(def.city);
          setStateName(def.state);
          setPincode(def.pincode);
        }
      })
      .catch(() => {});
  }, [profile]);

  const applyPromo = () => {
    const clean = offerCode.trim().toUpperCase();
    const found = storefront.offers.find((o) => o.code.toUpperCase() === clean && o.isActive);
    if (!found) {
      notify('Invalid or inactive offer code.', 'error');
      return;
    }
    if (subtotal < found.minOrderAmount) {
      notify(`Minimum order of ${formatINR(found.minOrderAmount)} required for ${found.code}.`, 'error');
      return;
    }
    setAppliedOfferCode(found.code);
    notify(`Applied ${found.code} (${found.discountPercent}% off).`, 'success');
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) {
      await signInWithGoogle();
      return;
    }
    if (paymentMethod === 'razorpay' && !paymentConfig.razorpayConfigured) {
      notify('Razorpay Card/NetBanking checkout requires live server credentials. Select Dynamic UPI QR or COD.', 'error');
      return;
    }
    if (!deliveryInfo.valid) {
      notify(deliveryInfo.error || 'Enter a valid 6-digit Indian pincode.', 'error');
      return;
    }

    setPlacing(true);
    try {
      const res = await apiFetch<OrderCreateResponse>('/api/orders', {
        method: 'POST',
        requireToken: true,
        body: JSON.stringify({
          deliveryMode,
          paymentMethod,
          offerCode: appliedOfferCode || undefined,
          shippingAddress: {
            recipientName,
            phone,
            line1,
            line2,
            city,
            state: stateName,
            pincode,
          },
          ...(buyNowDraft
            ? {
                items: [
                  {
                    productId: buyNowDraft.product.id,
                    flavor: buyNowDraft.flavor,
                    size: buyNowDraft.size,
                    quantity: buyNowDraft.quantity,
                  },
                ],
              }
            : {}),
        }),
      });

      setBuyNowDraft(null);
      await Promise.all([refreshCart(), refreshStorefront()]);

      if (paymentMethod === 'cod' || !res.transaction) {
        setConfirmedCodOrder(res);
        notify(`COD Order ${res.orderNumber} placed successfully.`, 'success');
      } else {
        setActiveQrPayment({
          order: res,
          transaction: res.transaction,
          razorpayKeyId: res.razorpayKeyId ?? paymentConfig.razorpayKeyId,
        });
        notify(`Dynamic QR generated for Order ${res.orderNumber}.`, 'info');
      }
    } catch (err: any) {
      notify(err?.message || 'Unable to place order.', 'error');
    } finally {
      setPlacing(false);
    }
  };

  if (activeQrPayment) {
    return (
      <DynamicQrPaymentView
        order={activeQrPayment.order}
        initialTransaction={activeQrPayment.transaction}
        razorpayConfigured={paymentConfig.razorpayConfigured}
        razorpayKeyId={activeQrPayment.razorpayKeyId}
        upiMerchantName={paymentConfig.upiMerchantName}
        onTrackOrder={onOrderComplete}
        onContinueShopping={onContinueShopping}
        onNotify={notify}
      />
    );
  }

  if (confirmedCodOrder) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-16">
        <div className="p-8 rounded-xl bg-[#141418] border border-emerald-500/30 space-y-6">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-8 h-8 text-emerald-400 shrink-0" />
            <div>
              <h1 className="font-display text-3xl font-bold text-white">
                Order #{confirmedCodOrder.orderNumber} Placed
              </h1>
              <p className="text-xs text-zinc-400 mt-0.5">
                Payment Mode: Cash on Delivery (Pay upon delivery/pickup) · Status: Placed
              </p>
            </div>
          </div>

          <div className="p-4 rounded-lg bg-[#0A0A0C] border border-white/[0.08] space-y-2 text-xs text-zinc-300">
            <div className="flex justify-between">
              <span className="text-zinc-500">Delivery Mode</span>
              <span className="capitalize">{confirmedCodOrder.deliveryMode.replace(/_/g, ' ')}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Estimated Delivery</span>
              <span>{confirmedCodOrder.estimatedDelivery}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">Total Payable</span>
              <span className="font-mono tabular-nums font-bold text-white">
                {formatINR(confirmedCodOrder.totalAmount)}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onOrderComplete(confirmedCodOrder)}
              className="px-5 py-2.5 rounded-md bg-[#E0231C] text-white text-xs font-semibold cursor-pointer"
            >
              Track This Order
            </button>
            <button
              type="button"
              onClick={onContinueShopping}
              className="px-5 py-2.5 rounded-md border border-white/[0.15] text-zinc-200 text-xs font-semibold cursor-pointer"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (checkoutLines.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-4 sm:px-6 py-20 text-center space-y-4">
        <h1 className="font-display text-3xl font-bold text-white">Your Cart Is Empty</h1>
        <p className="text-sm text-zinc-400">Add supplements to your cart before proceeding to checkout.</p>
        <button
          type="button"
          onClick={onContinueShopping}
          className="px-6 py-3 rounded-md bg-[#E0231C] text-white text-sm font-semibold cursor-pointer"
        >
          Browse Supplements
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
      <h1 className="font-display text-4xl font-bold text-white mb-2">Secure Checkout</h1>
      <p className="text-sm text-zinc-400 mb-8">
        Select delivery mode, verify your Indian pincode, and pay securely via Dynamic UPI QR, Razorpay, or Cash on Delivery.
      </p>

      {!profile && (
        <div className="mb-8 p-5 rounded-lg bg-[#141418] border border-[#F97316]/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-white">Sign in required to place your order</p>
            <p className="text-xs text-zinc-400 mt-0.5">
              Your cart will be preserved and linked to your order history, dynamic QR payment session, and shipment tracking.
            </p>
          </div>
          <button
            type="button"
            onClick={signInWithGoogle}
            className="px-5 py-2.5 rounded-md bg-[#E0231C] text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            Sign In with Google
          </button>
        </div>
      )}

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Delivery & Payment */}
        <div className="lg:col-span-7 space-y-6">
          {/* 1. Delivery Mode */}
          <div className="p-6 rounded-xl bg-[#141418] border border-white/[0.08] space-y-4">
            <h2 className="text-base font-semibold text-white">1. Delivery Method</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {(
                [
                  {
                    id: 'pan_india_shipping',
                    label: 'Pan-India Shipping',
                    desc: 'Insured courier across India',
                    icon: Truck,
                  },
                  {
                    id: 'local_delivery',
                    label: 'Hyderabad Local',
                    desc: 'Same/Next day (500xxx–502xxx)',
                    icon: MapPin,
                  },
                  {
                    id: 'store_pickup',
                    label: 'Store Pickup (Free)',
                    desc: 'Natraj Nagar, Erragadda',
                    icon: Store,
                  },
                ] as const
              ).map((opt) => {
                const Icon = opt.icon;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDeliveryMode(opt.id)}
                    className={`p-4 rounded-lg border text-left transition-colors cursor-pointer ${
                      deliveryMode === opt.id
                        ? 'bg-[#E0231C]/15 border-[#E0231C] text-white'
                        : 'bg-[#0A0A0C] border-white/[0.1] text-zinc-300 hover:border-white/[0.22]'
                    }`}
                  >
                    <Icon className="w-4 h-4 text-[#F97316] mb-2" />
                    <p className="text-xs font-semibold">{opt.label}</p>
                    <p className="text-[11px] text-zinc-400 mt-0.5">{opt.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Shipping / Contact Details */}
          <div className="p-6 rounded-xl bg-[#141418] border border-white/[0.08] space-y-4">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-base font-semibold text-white">
                2. {deliveryMode === 'store_pickup' ? 'Pickup Contact Details' : 'Delivery Address'}
              </h2>
              {savedAddresses.length > 0 && deliveryMode !== 'store_pickup' && (
                <select
                  onChange={(e) => {
                    const addr = savedAddresses.find((a) => a.id === Number(e.target.value));
                    if (addr) {
                      setRecipientName(addr.recipientName);
                      setPhone(addr.phone);
                      setLine1(addr.line1);
                      setLine2(addr.line2 || '');
                      setCity(addr.city);
                      setStateName(addr.state);
                      setPincode(addr.pincode);
                    }
                  }}
                  className="bg-[#0A0A0C] border border-white/[0.12] rounded-md px-3 py-1.5 text-xs text-zinc-200"
                >
                  <option value="">Use Saved Address...</option>
                  {savedAddresses.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.label} — {a.city} ({a.pincode})
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white focus:outline-none focus:border-[#E0231C]"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Mobile Number</label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="10-digit Indian mobile"
                  className="w-full px-3.5 py-2.5 text-xs font-mono bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white focus:outline-none focus:border-[#E0231C]"
                />
              </div>
            </div>

            {deliveryMode === 'store_pickup' ? (
              <div className="p-4 rounded-lg bg-[#0A0A0C] border border-white/[0.08] text-xs text-zinc-300 space-y-1">
                <p className="font-semibold text-white">Muscle Mafia Flagship Pickup Counter</p>
                <p>Natraj Nagar, Erragadda, Borabanda, Hyderabad, Telangana — 500018</p>
                <p className="text-zinc-400">Contact: 63012 62601 · Bring your Order Number at pickup.</p>
              </div>
            ) : (
              <>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Address Line 1</label>
                  <input
                    type="text"
                    required
                    value={line1}
                    onChange={(e) => setLine1(e.target.value)}
                    placeholder="House / Flat No., Street, Locality"
                    className="w-full px-3.5 py-2.5 text-xs bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white focus:outline-none focus:border-[#E0231C]"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Landmark / Line 2 (Optional)</label>
                  <input
                    type="text"
                    value={line2}
                    onChange={(e) => setLine2(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-xs bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white focus:outline-none focus:border-[#E0231C]"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">City</label>
                    <input
                      type="text"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-xs bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white focus:outline-none focus:border-[#E0231C]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">State</label>
                    <input
                      type="text"
                      required
                      value={stateName}
                      onChange={(e) => setStateName(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-xs bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white focus:outline-none focus:border-[#E0231C]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1">6-Digit Pincode</label>
                    <input
                      type="text"
                      required
                      maxLength={6}
                      value={pincode}
                      onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))}
                      className="w-full px-3.5 py-2.5 text-xs font-mono tabular-nums bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white focus:outline-none focus:border-[#E0231C]"
                    />
                  </div>
                </div>
                {!deliveryInfo.valid && (
                  <p className="text-xs text-red-400 flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{deliveryInfo.error}</span>
                  </p>
                )}
              </>
            )}
          </div>

          {/* 3. Payment Method */}
          <div className="p-6 rounded-xl bg-[#141418] border border-white/[0.08] space-y-3.5">
            <h2 className="text-base font-semibold text-white">3. Payment Method</h2>

            {/* Option 1: Dynamic UPI QR Code */}
            <label
              className={`flex items-start gap-3 p-4 rounded-lg border cursor-pointer transition-colors ${
                paymentMethod === 'upi_qr'
                  ? 'bg-[#E0231C]/12 border-[#E0231C]'
                  : 'bg-[#0A0A0C] border-white/[0.1] hover:border-white/[0.2]'
              }`}
            >
              <input
                type="radio"
                name="paymentMethod"
                checked={paymentMethod === 'upi_qr'}
                onChange={() => setPaymentMethod('upi_qr')}
                className="mt-1 accent-[#E0231C]"
              />
              <div className="flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-white flex items-center gap-2">
                    <QrCode className="w-4 h-4 text-[#F97316]" />
                    <span>Dynamic UPI QR (PhonePe, Google Pay, Paytm, BHIM)</span>
                  </p>
                  <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-[#1C1C22] text-[#D4A017] border border-white/[0.08]">
                    {paymentConfig.razorpayConfigured ? 'Live Gateway' : 'Test / Pre-Live Mode'}
                  </span>
                </div>
                <p className="text-xs text-zinc-400 mt-1">
                  Generates a unique single-use QR code bound to your Order ID with{' '}
                  <strong className="text-zinc-200 font-mono">{formatINR(finalTotal)}</strong> pre-filled and a{' '}
                  {paymentConfig.qrExpiryMinutes || 15}-minute expiry timer.
                </p>
              </div>
            </label>

            {/* Option 2: Razorpay Standard Checkout (Cards / NetBanking / UPI) */}
            <div
              className={`p-4 rounded-lg border ${
                paymentConfig.razorpayConfigured
                  ? paymentMethod === 'razorpay'
                    ? 'bg-[#E0231C]/12 border-[#E0231C]'
                    : 'bg-[#0A0A0C] border-white/[0.12]'
                  : 'bg-[#0D0D10] border-white/[0.06] opacity-75'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <CreditCard className="w-5 h-5 text-zinc-400 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-zinc-200">
                      Razorpay Checkout (Debit / Credit Cards, NetBanking &amp; UPI)
                    </p>
                    {paymentConfig.razorpayConfigured ? (
                      <p className="text-xs text-emerald-400 mt-1">
                        Live Razorpay checkout ready with server-side HMAC signature verification.
                      </p>
                    ) : (
                      <p className="text-xs text-amber-400 mt-1 flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          Cards &amp; NetBanking unlock automatically once RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are set in server secrets.
                        </span>
                      </p>
                    )}
                  </div>
                </div>
                {paymentConfig.razorpayConfigured && (
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === 'razorpay'}
                    onChange={() => setPaymentMethod('razorpay')}
                    className="mt-1 accent-[#E0231C]"
                  />
                )}
              </div>
            </div>

            {/* Option 3: Cash on Delivery */}
            <label
              className={`flex items-start gap-3 p-4 rounded-lg border cursor-pointer transition-colors ${
                paymentMethod === 'cod'
                  ? 'bg-[#E0231C]/12 border-[#E0231C]'
                  : 'bg-[#0A0A0C] border-white/[0.1] hover:border-white/[0.2]'
              }`}
            >
              <input
                type="radio"
                name="paymentMethod"
                checked={paymentMethod === 'cod'}
                onChange={() => setPaymentMethod('cod')}
                className="mt-1 accent-[#E0231C]"
              />
              <div>
                <p className="text-sm font-semibold text-white">
                  Cash on Delivery (COD) / Pay at Store Pickup
                </p>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Inspect sealed batch packaging on arrival and pay {formatINR(finalTotal)} at your doorstep or Erragadda store counter.
                </p>
              </div>
            </label>
          </div>
        </div>

        {/* Right: Order Summary */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 p-6 rounded-xl bg-[#141418] border border-white/[0.08] space-y-5">
          <h2 className="font-display text-2xl font-bold text-white">Order Summary</h2>

          <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
            {checkoutLines.map((line) => (
              <div key={line.key} className="flex items-start justify-between gap-3 text-xs">
                <div>
                  <p className="font-medium text-white">{line.name}</p>
                  <p className="text-zinc-400 mt-0.5">
                    {line.flavor} · {line.size} · Qty {line.quantity}
                  </p>
                </div>
                <span className="font-mono tabular-nums text-zinc-200 shrink-0">
                  {formatINR(line.unitPrice * line.quantity)}
                </span>
              </div>
            ))}
          </div>

          {/* Promo Code */}
          <div className="pt-4 border-t border-white/[0.08] flex gap-2">
            <input
              type="text"
              value={offerCode}
              onChange={(e) => setOfferCode(e.target.value.toUpperCase())}
              placeholder="Offer code (e.g. STRENGTH10)"
              className="flex-1 px-3 py-2 text-xs font-mono bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white uppercase focus:outline-none focus:border-[#E0231C]"
            />
            <button
              type="button"
              onClick={applyPromo}
              className="px-4 py-2 text-xs font-semibold bg-[#1C1C22] hover:bg-[#272730] text-white rounded-md border border-white/[0.1] cursor-pointer"
            >
              Apply
            </button>
          </div>

          <div className="pt-4 border-t border-white/[0.08] space-y-2 text-xs">
            <div className="flex justify-between text-zinc-400">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums text-white">{formatINR(subtotal)}</span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-emerald-400">
                <span>Offer ({appliedOfferCode})</span>
                <span className="font-mono tabular-nums">-{formatINR(discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between text-zinc-400">
              <span>GST / Tax ({taxPercent > 0 ? `${taxPercent}%` : 'Included'})</span>
              <span className="font-mono tabular-nums text-white">{formatINR(taxAmount)}</span>
            </div>
            <div className="flex justify-between text-zinc-400">
              <span>Delivery ({deliveryInfo.eta})</span>
              <span className="font-mono tabular-nums text-white">
                {deliveryInfo.charge === 0 ? 'FREE' : formatINR(deliveryInfo.charge)}
              </span>
            </div>
            <div className="flex justify-between text-base font-bold text-white pt-3 border-t border-white/[0.08]">
              <span>Total Payable</span>
              <span className="font-mono tabular-nums text-[#D4A017]">{formatINR(finalTotal)}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={placing || !deliveryInfo.valid}
            className="w-full py-3.5 px-5 rounded-md bg-[#E0231C] hover:bg-[#c81e18] disabled:opacity-40 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            {profile
              ? placing
                ? 'Creating Order...'
                : paymentMethod === 'cod'
                  ? `Confirm COD Order · ${formatINR(finalTotal)}`
                  : paymentMethod === 'upi_qr'
                    ? `Generate Dynamic UPI QR · ${formatINR(finalTotal)}`
                    : `Proceed to Razorpay · ${formatINR(finalTotal)}`
              : 'Sign In to Place Order'}
          </button>
        </div>
      </form>
    </div>
  );
}
