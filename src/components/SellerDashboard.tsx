import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Clock,
  IndianRupee,
  Package,
  Plus,
  ShieldCheck,
  Store,
  Trash2,
  Truck,
} from 'lucide-react';
import { apiFetch, formatINR } from '../lib/api.ts';
import { useMarketplace } from '../context/MarketplaceContext.tsx';
import type { Order, OrderStatus, Product, SellerProfile } from '../types/marketplace.ts';

interface SellerDashboardData {
  registered: boolean;
  seller: SellerProfile | null;
  products: Product[];
  orders: Order[];
  stats: {
    totalProducts: number;
    lowStockCount: number;
    totalOrders: number;
    grossSales: number;
    totalCommission: number;
    netEarnings: number;
  } | null;
}

const PRESET_IMAGES = [
  { label: 'MuscleTech Mass-Tech Extreme 2000 (AI Studio)', url: '/src/assets/images/ai_muscletech_masstech_1795936400835.jpg' },
  { label: 'Optimum Nutrition Serious Mass (AI Studio)', url: '/src/assets/images/ai_on_serious_mass_1795936402724.jpg' },
  { label: 'GNC Pro Weight Gainer (AI Studio)', url: '/src/assets/images/ai_gnc_weight_gainer_1795936403043.jpg' },
  { label: 'Kevin Levrone Anabolic Mass (AI Studio)', url: '/src/assets/images/ai_levrone_anabolic_mass_1795936405854.jpg' },
  { label: 'Muscle Blast Prime Nitro Whey (AI Studio)', url: '/src/assets/images/ai_muscleblast_nitro_whey_1795936406856.jpg' },
  { label: 'Muscle Blast Pure Creatine (AI Studio)', url: '/src/assets/images/ai_muscleblast_creatine_1795936407586.jpg' },
  { label: 'Whey Protein Studio', url: '/src/assets/images/product_whey_protein_1795886735928.jpg' },
  { label: 'Mass Gainer Studio', url: '/src/assets/images/product_mass_gainer_1795886737415.jpg' },
  { label: 'Creatine Monohydrate Studio', url: '/src/assets/images/product_creatine_1795886738594.jpg' },
  { label: 'Pre-Workout Studio', url: '/src/assets/images/product_preworkout_1795886739226.jpg' },
  { label: 'BCAA & Accessories Studio', url: '/src/assets/images/product_bcaa_accessories_1795886740819.jpg' },
];

interface SellerDashboardProps {
  onAdminAddProduct?: () => void;
}

export function SellerDashboard({ onAdminAddProduct }: SellerDashboardProps = {}) {
  const { profile, signInWithGoogle, storefront, refreshStorefront, refreshProfile, notify } =
    useMarketplace();

  const [data, setData] = useState<SellerDashboardData | null>(null);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<'inventory' | 'add' | 'orders' | 'profile'>('inventory');

  // Seller Registration Form
  const [shopName, setShopName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [businessDescription, setBusinessDescription] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('Hyderabad');
  const [stateName, setStateName] = useState('Telangana');
  const [pincode, setPincode] = useState('500018');
  const [contactNumber, setContactNumber] = useState('');
  const [gstNumber, setGstNumber] = useState('');
  const [fssaiLicense, setFssaiLicense] = useState('');
  const [documentRef, setDocumentRef] = useState('');
  const [submittingSeller, setSubmittingSeller] = useState(false);

  // Add Product Form
  const [categoryId, setCategoryId] = useState<string>('');
  const [prodName, setProdName] = useState('');
  const [brand, setBrand] = useState('');
  const [description, setDescription] = useState('');
  const [mrp, setMrp] = useState('3499');
  const [discountPrice, setDiscountPrice] = useState('2799');
  const [flavorsText, setFlavorsText] = useState('Double Rich Chocolate, Vanilla');
  const [sizesText, setSizesText] = useState('1 kg, 2 kg');
  const [stock, setStock] = useState('25');
  const [imageUrl, setImageUrl] = useState(PRESET_IMAGES[0].url);
  const [batchNumber, setBatchNumber] = useState('');
  const [expiryDate, setExpiryDate] = useState('2028-06');
  const [manufacturer, setManufacturer] = useState('');
  const [distributor, setDistributor] = useState('');
  const [savingProduct, setSavingProduct] = useState(false);

  const loadDashboard = async () => {
    if (!profile) return;
    setLoading(true);
    try {
      const res = await apiFetch<SellerDashboardData>('/api/seller/dashboard', { requireToken: true });
      setData(res);
      if (res.seller) {
        setShopName(res.seller.shopName);
        setOwnerName(res.seller.ownerName);
        setBusinessDescription(res.seller.businessDescription);
        setAddress(res.seller.address);
        setCity(res.seller.city);
        setStateName(res.seller.state);
        setPincode(res.seller.pincode);
        setContactNumber(res.seller.contactNumber);
        setGstNumber(res.seller.gstNumber);
        setFssaiLicense(res.seller.fssaiLicense);
        setDocumentRef(res.seller.documentRef);
      } else {
        setOwnerName(profile.fullName);
        setContactNumber(profile.phone);
      }
    } catch (err: any) {
      notify(err?.message || 'Unable to load seller dashboard.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (profile) loadDashboard();
  }, [profile]);

  useEffect(() => {
    if (!categoryId && storefront.categories.length > 0) {
      setCategoryId(String(storefront.categories[0].id));
    }
  }, [storefront.categories, categoryId]);

  if (!profile) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-20 text-center space-y-5">
        <Store className="w-10 h-10 text-[#F97316] mx-auto" />
        <h1 className="font-display text-4xl font-bold text-white">Sell on Muscle Mafia</h1>
        <p className="text-sm text-zinc-400 leading-relaxed">
          Register your supplement shop from anywhere in India. Submit your GST &amp; FSSAI license details for Admin verification to list verified products, manage stock, fulfill orders, and track earnings.
        </p>
        <button
          type="button"
          onClick={signInWithGoogle}
          className="px-6 py-3 rounded-md bg-[#E0231C] hover:bg-[#c81e18] text-white text-sm font-semibold cursor-pointer"
        >
          Sign In with Google to Register or Access Seller Dashboard
        </button>
      </div>
    );
  }

  const handleSellerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingSeller(true);
    try {
      await apiFetch('/api/seller/register', {
        method: 'POST',
        requireToken: true,
        body: JSON.stringify({
          shopName,
          ownerName,
          businessDescription,
          address,
          city,
          state: stateName,
          pincode,
          contactNumber,
          gstNumber,
          fssaiLicense,
          documentRef,
        }),
      });
      await Promise.all([loadDashboard(), refreshProfile()]);
      notify('Seller application submitted for Admin document verification.', 'success');
    } catch (err: any) {
      notify(err?.message || 'Unable to submit seller registration.', 'error');
    } finally {
      setSubmittingSeller(false);
    }
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProduct(true);
    try {
      await apiFetch('/api/seller/products', {
        method: 'POST',
        requireToken: true,
        body: JSON.stringify({
          categoryId: Number(categoryId),
          name: prodName,
          brand,
          description,
          mrp: Number(mrp),
          discountPrice: Number(discountPrice),
          flavors: flavorsText.split(',').map((s) => s.trim()).filter(Boolean),
          sizes: sizesText.split(',').map((s) => s.trim()).filter(Boolean),
          stock: Number(stock),
          imageUrl,
          batchNumber,
          expiryDate,
          manufacturer,
          distributor,
        }),
      });
      setProdName('');
      setBrand('');
      setDescription('');
      setBatchNumber('');
      await Promise.all([loadDashboard(), refreshStorefront()]);
      setTab('inventory');
      notify('New supplement product published to your store.', 'success');
    } catch (err: any) {
      notify(err?.message || 'Failed to publish product.', 'error');
    } finally {
      setSavingProduct(false);
    }
  };

  const quickUpdateStockPrice = async (prod: Product, nextStock: number, nextPrice: number) => {
    try {
      await apiFetch(`/api/seller/products/${prod.id}`, {
        method: 'PATCH',
        requireToken: true,
        body: JSON.stringify({ stock: Math.max(0, nextStock), discountPrice: Math.max(1, nextPrice) }),
      });
      await Promise.all([loadDashboard(), refreshStorefront()]);
      notify(`Updated ${prod.name}.`, 'success');
    } catch (err: any) {
      notify(err?.message || 'Unable to update product.', 'error');
    }
  };

  const handleDeleteProduct = async (id: number) => {
    try {
      await apiFetch(`/api/seller/products/${id}`, { method: 'DELETE', requireToken: true });
      await Promise.all([loadDashboard(), refreshStorefront()]);
      notify('Product removed.', 'info');
    } catch (err: any) {
      notify(err?.message || 'Unable to remove product.', 'error');
    }
  };

  const handleOrderStatus = async (orderId: number, status: OrderStatus, trackingNumber: string) => {
    try {
      await apiFetch(`/api/seller/orders/${orderId}/status`, {
        method: 'PATCH',
        requireToken: true,
        body: JSON.stringify({ status, trackingNumber }),
      });
      await loadDashboard();
      notify('Order fulfillment updated.', 'success');
    } catch (err: any) {
      notify(err?.message || 'Unable to update order.', 'error');
    }
  };

  if (loading && !data) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <div className="h-80 rounded-xl bg-[#141418] animate-pulse" />
      </div>
    );
  }

  const seller = data?.seller;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      {profile.role === 'admin' && onAdminAddProduct && (
        <div className="p-4 rounded-xl bg-[#D4A017]/10 border border-[#D4A017]/35 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs">
            <p className="font-semibold text-[#D4A017]">Signed in as Muscle Mafia Admin</p>
            <p className="text-zinc-300 mt-0.5">
              You can add products directly to Muscle Mafia Flagship without registering a separate seller account.
            </p>
          </div>
          <button
            type="button"
            onClick={onAdminAddProduct}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#E0231C] hover:bg-[#c81e18] text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Product Now</span>
          </button>
        </div>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-white/[0.08]">
        <div>
          <h1 className="font-display text-4xl font-bold text-white">
            {seller ? seller.shopName : 'Multi-Vendor Seller Registration'}
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            {seller
              ? `${seller.city}, ${seller.state} · Commission Rate: ${seller.commissionRate}%`
              : 'Onboard your Indian supplement retail shop onto the Muscle Mafia marketplace.'}
          </p>
        </div>

        {seller && (
          <div className="text-xs font-semibold px-3.5 py-2 rounded-md border border-white/[0.12] bg-[#141418] flex items-center gap-2">
            {seller.status === 'approved' ? (
              <>
                <ShieldCheck className="w-4 h-4 text-[#D4A017]" />
                <span className="text-emerald-400">Verified &amp; Approved Seller</span>
              </>
            ) : seller.status === 'pending' ? (
              <>
                <Clock className="w-4 h-4 text-amber-400" />
                <span className="text-amber-300">Pending Admin Verification</span>
              </>
            ) : (
              <>
                <AlertTriangle className="w-4 h-4 text-red-400" />
                <span className="text-red-300 capitalize">Status: {seller.status}</span>
              </>
            )}
          </div>
        )}
      </div>

      {/* Unregistered OR Pending / Rejected / Suspended View */}
      {!seller || seller.status !== 'approved' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form
            onSubmit={handleSellerSubmit}
            className="lg:col-span-8 p-6 sm:p-8 rounded-xl bg-[#141418] border border-white/[0.08] space-y-5"
          >
            <h2 className="font-display text-2xl font-bold text-white">
              {seller ? 'Update Seller Verification Application' : 'Business & Verification Details'}
            </h2>
            {seller && (
              <div className="p-4 rounded-lg bg-[#0A0A0C] border border-amber-500/30 text-xs text-amber-200 space-y-1">
                <p className="font-semibold">
                  Current Status: <span className="uppercase">{seller.status}</span>
                </p>
                <p className="text-zinc-300">
                  {seller.adminNotes ||
                    'Your FSSAI and GST credentials are awaiting review by Muscle Mafia Admin. Inventory publishing unlocks immediately upon approval.'}
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Shop / Business Name *</label>
                <input
                  type="text"
                  required
                  value={shopName}
                  onChange={(e) => setShopName(e.target.value)}
                  placeholder="e.g., Deccan Protein Hub"
                  className="w-full px-3.5 py-2.5 text-xs bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Owner / Proprietor Name *</label>
                <input
                  type="text"
                  required
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">Business Description</label>
              <textarea
                rows={2}
                value={businessDescription}
                onChange={(e) => setBusinessDescription(e.target.value)}
                placeholder="Authorized distributor details, years in business, brands stocked..."
                className="w-full px-3.5 py-2.5 text-xs bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white"
              />
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">Shop Full Address *</label>
              <input
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Shop No., Complex, Road, Locality"
                className="w-full px-3.5 py-2.5 text-xs bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">City *</label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">State *</label>
                <input
                  type="text"
                  required
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Pincode *</label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))}
                  className="w-full px-3.5 py-2.5 text-xs font-mono bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs text-zinc-400 mb-1">Contact Number *</label>
                <input
                  type="tel"
                  required
                  value={contactNumber}
                  onChange={(e) => setContactNumber(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-xs font-mono bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">GSTIN</label>
                <input
                  type="text"
                  value={gstNumber}
                  onChange={(e) => setGstNumber(e.target.value.toUpperCase())}
                  placeholder="15-char GSTIN"
                  className="w-full px-3.5 py-2.5 text-xs font-mono bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1">FSSAI License No.</label>
                <input
                  type="text"
                  value={fssaiLicense}
                  onChange={(e) => setFssaiLicense(e.target.value)}
                  placeholder="14-digit FSSAI"
                  className="w-full px-3.5 py-2.5 text-xs font-mono bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-zinc-400 mb-1">
                Verification Document Reference (Shop License / Distributor Invoice ID)
              </label>
              <input
                type="text"
                required
                value={documentRef}
                onChange={(e) => setDocumentRef(e.target.value)}
                placeholder="e.g., FSSAI-CERT-2026-HYD / Authorized Importer Invoice Ref"
                className="w-full px-3.5 py-2.5 text-xs font-mono bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white"
              />
            </div>

            <button
              type="submit"
              disabled={submittingSeller}
              className="px-6 py-3 rounded-md bg-[#E0231C] hover:bg-[#c81e18] text-white text-sm font-semibold cursor-pointer"
            >
              {submittingSeller ? 'Submitting...' : 'Submit for Admin Verification'}
            </button>
          </form>

          <div className="lg:col-span-4 p-6 rounded-xl bg-[#141418] border border-white/[0.08] space-y-4 text-xs text-zinc-300">
            <h3 className="text-sm font-semibold text-white">Seller Verification Standards</h3>
            <p className="text-zinc-400 leading-relaxed">
              Muscle Mafia enforces zero tolerance for counterfeit supplements. No seller is auto-verified.
            </p>
            <ul className="space-y-2.5 text-zinc-300">
              <li>1. Submit shop address, GSTIN, and FSSAI registration details.</li>
              <li>2. Admin inspects credentials via the Admin Console verification queue.</li>
              <li>3. Once approved, publish authentic batch-tracked supplements and fulfill orders across India.</li>
            </ul>
          </div>
        </div>
      ) : (
        /* Approved Seller Full Workspace */
        <div className="space-y-8">
          {/* Seller KPI Metrics */}
          {data?.stats && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="p-5 rounded-lg bg-[#141418] border border-white/[0.08]">
                <p className="text-xs text-zinc-400">Active Listings</p>
                <p className="font-mono tabular-nums text-2xl font-bold text-white mt-1">
                  {data.stats.totalProducts}
                </p>
                <p className="text-[11px] text-zinc-500 mt-1">
                  {data.stats.lowStockCount} low stock alerts
                </p>
              </div>
              <div className="p-5 rounded-lg bg-[#141418] border border-white/[0.08]">
                <p className="text-xs text-zinc-400">Total Orders</p>
                <p className="font-mono tabular-nums text-2xl font-bold text-white mt-1">
                  {data.stats.totalOrders}
                </p>
              </div>
              <div className="p-5 rounded-lg bg-[#141418] border border-white/[0.08]">
                <p className="text-xs text-zinc-400">Gross Sales</p>
                <p className="font-mono tabular-nums text-2xl font-bold text-white mt-1">
                  {formatINR(data.stats.grossSales)}
                </p>
                <p className="text-[11px] text-zinc-500 mt-1">
                  Commission: {formatINR(data.stats.totalCommission)}
                </p>
              </div>
              <div className="p-5 rounded-lg bg-[#141418] border border-white/[0.08]">
                <p className="text-xs text-zinc-400 flex items-center gap-1">
                  <IndianRupee className="w-3.5 h-3.5 text-[#D4A017]" />
                  <span>Net Seller Earnings</span>
                </p>
                <p className="font-mono tabular-nums text-2xl font-bold text-emerald-400 mt-1">
                  {formatINR(data.stats.netEarnings)}
                </p>
              </div>
            </div>
          )}

          {/* Seller Tabs */}
          <div className="flex flex-wrap gap-2 border-b border-white/[0.08] pb-3">
            {(
              [
                { id: 'inventory', label: `Inventory (${data?.products.length || 0})`, icon: Package },
                { id: 'add', label: 'Add Supplement', icon: Plus },
                { id: 'orders', label: `Orders (${data?.orders.length || 0})`, icon: Truck },
                { id: 'profile', label: 'Shop Details', icon: Store },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold cursor-pointer ${
                    tab === t.id
                      ? 'bg-[#E0231C] text-white'
                      : 'bg-[#141418] text-zinc-300 border border-white/[0.08] hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {tab === 'inventory' && (
            <div className="overflow-x-auto rounded-lg border border-white/[0.08] bg-[#141418]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#101014] text-zinc-400 border-b border-white/[0.08]">
                  <tr>
                    <th className="py-3 px-4">Product</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4 text-right">Price (₹)</th>
                    <th className="py-3 px-4 text-right">Stock</th>
                    <th className="py-3 px-4 text-right">Quick Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {data?.products.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-zinc-400">
                        No products listed yet. Click "Add Supplement" to publish your first SKU.
                      </td>
                    </tr>
                  ) : (
                    data?.products.map((prod) => (
                      <tr key={prod.id} className="hover:bg-white/[0.02]">
                        <td className="py-3 px-4">
                          <p className="font-semibold text-white">{prod.name}</p>
                          <p className="text-[11px] text-zinc-500">
                            {prod.brand} · Batch {prod.batchNumber || '—'}
                          </p>
                        </td>
                        <td className="py-3 px-4 text-zinc-300">{prod.categoryName}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-white">
                          {formatINR(prod.discountPrice)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-zinc-200">
                          {prod.stock}
                        </td>
                        <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => quickUpdateStockPrice(prod, prod.stock + 10, prod.discountPrice)}
                            className="px-2.5 py-1 rounded bg-[#1C1C22] hover:bg-[#272730] text-zinc-200 cursor-pointer"
                          >
                            +10 Stock
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteProduct(prod.id)}
                            className="p-1.5 text-zinc-500 hover:text-red-400 cursor-pointer align-middle"
                            aria-label="Delete product"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'add' && (
            <form
              onSubmit={handleAddProduct}
              className="max-w-3xl p-6 sm:p-8 rounded-xl bg-[#141418] border border-white/[0.08] space-y-4"
            >
              <h2 className="font-display text-2xl font-bold text-white">Add New Supplement Product</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Category *</label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full px-3 py-2.5 text-xs bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white"
                  >
                    {storefront.categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Brand *</label>
                  <input
                    type="text"
                    required
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    placeholder="e.g., Optimum Nutrition"
                    className="w-full px-3 py-2.5 text-xs bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">Product Name *</label>
                <input
                  type="text"
                  required
                  value={prodName}
                  onChange={(e) => setProdName(e.target.value)}
                  className="w-full px-3 py-2.5 text-xs bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white"
                />
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">Description (Factual Nutrition &amp; Usage) *</label>
                <textarea
                  rows={3}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2.5 text-xs bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">MRP (₹) *</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={mrp}
                    onChange={(e) => setMrp(e.target.value)}
                    className="w-full px-3 py-2.5 text-xs font-mono bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Selling Price (₹) *</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={discountPrice}
                    onChange={(e) => setDiscountPrice(e.target.value)}
                    className="w-full px-3 py-2.5 text-xs font-mono bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Stock Units *</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    className="w-full px-3 py-2.5 text-xs font-mono bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Flavours (comma-separated)</label>
                  <input
                    type="text"
                    value={flavorsText}
                    onChange={(e) => setFlavorsText(e.target.value)}
                    className="w-full px-3 py-2.5 text-xs bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Pack Sizes (comma-separated)</label>
                  <input
                    type="text"
                    value={sizesText}
                    onChange={(e) => setSizesText(e.target.value)}
                    className="w-full px-3 py-2.5 text-xs bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Batch Number</label>
                  <input
                    type="text"
                    value={batchNumber}
                    onChange={(e) => setBatchNumber(e.target.value)}
                    className="w-full px-3 py-2.5 text-xs font-mono bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Expiry Date (YYYY-MM)</label>
                  <input
                    type="text"
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                    className="w-full px-3 py-2.5 text-xs font-mono bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Manufacturer</label>
                  <input
                    type="text"
                    value={manufacturer}
                    onChange={(e) => setManufacturer(e.target.value)}
                    className="w-full px-3 py-2.5 text-xs bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-zinc-400 mb-1">Authorized Distributor</label>
                  <input
                    type="text"
                    value={distributor}
                    onChange={(e) => setDistributor(e.target.value)}
                    className="w-full px-3 py-2.5 text-xs bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-zinc-400 mb-1">Product Studio Photography</label>
                <select
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  className="w-full px-3 py-2.5 text-xs bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white"
                >
                  {PRESET_IMAGES.map((img) => (
                    <option key={img.url} value={img.url}>
                      {img.label}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                disabled={savingProduct}
                className="px-6 py-3 rounded-md bg-[#E0231C] text-white text-xs font-semibold cursor-pointer"
              >
                {savingProduct ? 'Publishing...' : 'Publish Product Listing'}
              </button>
            </form>
          )}

          {tab === 'orders' && (
            <div className="space-y-4">
              {data?.orders.length === 0 ? (
                <div className="p-10 rounded-xl bg-[#141418] border border-white/[0.08] text-center text-sm text-zinc-400">
                  No orders assigned to your shop yet.
                </div>
              ) : (
                data?.orders.map((ord) => (
                  <div
                    key={ord.id}
                    className="p-6 rounded-xl bg-[#141418] border border-white/[0.08] space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <p className="font-mono text-sm font-bold text-white">{ord.orderNumber}</p>
                        <p className="text-xs text-zinc-400 mt-0.5">
                          {ord.shippingAddress.recipientName} · {ord.shippingAddress.city} ({ord.deliveryPincode})
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <select
                          defaultValue={ord.status}
                          onChange={(e) =>
                            handleOrderStatus(ord.id, e.target.value as OrderStatus, ord.trackingNumber)
                          }
                          className="bg-[#0A0A0C] border border-white/[0.12] rounded px-3 py-1.5 text-xs text-white"
                        >
                          <option value="placed">Placed</option>
                          <option value="confirmed">Confirmed</option>
                          <option value="packed">Packed</option>
                          <option value="shipped">Shipped</option>
                          <option value="out_for_delivery">Out for Delivery</option>
                          <option value="delivered">Delivered</option>
                        </select>
                      </div>
                    </div>

                    <div className="space-y-1 text-xs text-zinc-300 border-t border-white/[0.06] pt-3">
                      {ord.items.map((item) => (
                        <div key={item.id} className="flex justify-between">
                          <span>
                            {item.productName} ({item.flavor} · {item.size}) × {item.quantity}
                          </span>
                          <span className="font-mono tabular-nums text-emerald-400">
                            Net {formatINR(item.sellerEarnings)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'profile' && (
            <div className="max-w-2xl p-6 rounded-xl bg-[#141418] border border-white/[0.08] text-xs space-y-2 text-zinc-300">
              <h2 className="text-base font-semibold text-white mb-3">Verified Shop Profile</h2>
              <p>
                <span className="text-zinc-500">Shop:</span> {seller.shopName}
              </p>
              <p>
                <span className="text-zinc-500">Owner:</span> {seller.ownerName}
              </p>
              <p>
                <span className="text-zinc-500">Address:</span> {seller.address}, {seller.city}, {seller.state} — {seller.pincode}
              </p>
              <p className="font-mono">
                <span className="text-zinc-500 font-sans">GSTIN:</span> {seller.gstNumber || '—'}
              </p>
              <p className="font-mono">
                <span className="text-zinc-500 font-sans">FSSAI:</span> {seller.fssaiLicense || '—'}
              </p>
              <p className="font-mono">
                <span className="text-zinc-500 font-sans">Doc Ref:</span> {seller.documentRef || '—'}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
