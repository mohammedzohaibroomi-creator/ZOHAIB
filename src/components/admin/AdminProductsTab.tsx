import { useEffect, useMemo, useState } from 'react';
import {
  Download,
  Edit3,
  Plus,
  Printer,
  QrCode,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { apiFetch, formatINR } from '../../lib/api.ts';
import { SafeImage } from '../SafeImage.tsx';
import type { Product } from '../../types/marketplace.ts';
import {
  downloadDataUrlAsFile,
  type AdminOverviewData,
  type AdminThemeClasses,
} from './adminTypes.ts';

interface AdminProductsTabProps {
  data: AdminOverviewData;
  theme: AdminThemeClasses;
  globalSearch: string;
  autoOpenAddNonce?: number;
  onRefresh: () => Promise<void>;
  onNotify: (text: string, type?: 'success' | 'error' | 'info') => void;
}

const STUDIO_PRESETS = [
  { label: 'MuscleTech Mass-Tech 2000', url: '/src/assets/images/ai_muscletech_masstech_1795936400835.jpg' },
  { label: 'ON Serious Mass 3kg', url: '/src/assets/images/ai_on_serious_mass_1795936402724.jpg' },
  { label: 'GNC Pro Weight Gainer', url: '/src/assets/images/ai_gnc_weight_gainer_1795936403043.jpg' },
  { label: 'Kevin Levrone Anabolic Mass', url: '/src/assets/images/ai_levrone_anabolic_mass_1795936405854.jpg' },
  { label: 'Muscle Blast Prime Nitro Whey', url: '/src/assets/images/ai_muscleblast_nitro_whey_1795936406856.jpg' },
  { label: 'Muscle Blast Pure Creatine', url: '/src/assets/images/ai_muscleblast_creatine_1795936407586.jpg' },
  { label: 'Whey Protein Studio', url: '/src/assets/images/product_whey_protein_1795886735928.jpg' },
  { label: 'Mass Gainer Studio', url: '/src/assets/images/product_mass_gainer_1795886737415.jpg' },
  { label: 'Creatine Studio', url: '/src/assets/images/product_creatine_1795886738594.jpg' },
  { label: 'Pre-Workout Studio', url: '/src/assets/images/product_preworkout_1795886739226.jpg' },
];

export function AdminProductsTab({
  data,
  theme,
  globalSearch,
  autoOpenAddNonce,
  onRefresh,
  onNotify,
}: AdminProductsTabProps) {
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'unpublished' | 'low'>('all');
  const [sortBy, setSortBy] = useState<'newest' | 'price_asc' | 'price_desc' | 'stock_asc'>('newest');

  // Category Quick Add
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');

  // Product Add/Edit Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [sku, setSku] = useState('');
  const [categoryId, setCategoryId] = useState<string>(String(data.categories[0]?.id || '1'));
  const [description, setDescription] = useState('');
  const [mrp, setMrp] = useState('4999');
  const [discountPercent, setDiscountPercent] = useState('20');
  const [discountPrice, setDiscountPrice] = useState('3999');
  const [stock, setStock] = useState('25');
  const [flavorsText, setFlavorsText] = useState('Chocolate, Vanilla');
  const [sizesText, setSizesText] = useState('1 kg, 2 kg');
  const [imageUrl, setImageUrl] = useState(STUDIO_PRESETS[0].url);
  const [batchNumber, setBatchNumber] = useState('');
  const [expiryDate, setExpiryDate] = useState('2028-06');
  const [isActive, setIsActive] = useState(true);
  const [isFeatured, setIsFeatured] = useState(false);
  const [isBestSeller, setIsBestSeller] = useState(false);
  const [isTrending, setIsTrending] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);

  // Product QR Modal
  const [qrModal, setQrModal] = useState<{
    name: string;
    sku: string;
    price: number;
    qrPayload: string;
    qrImageUrl: string;
  } | null>(null);

  const effectiveQuery = (search || globalSearch).trim().toLowerCase();

  const filteredProducts = useMemo(() => {
    let list = [...data.products];
    if (effectiveQuery) {
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(effectiveQuery) ||
          p.brand.toLowerCase().includes(effectiveQuery) ||
          (p.sku || '').toLowerCase().includes(effectiveQuery) ||
          (p.categoryName || '').toLowerCase().includes(effectiveQuery)
      );
    }
    if (catFilter !== 'all') {
      list = list.filter((p) => String(p.categoryId) === catFilter);
    }
    if (statusFilter === 'published') list = list.filter((p) => p.isActive);
    if (statusFilter === 'unpublished') list = list.filter((p) => !p.isActive);
    if (statusFilter === 'low') list = list.filter((p) => p.stock <= 10);

    if (sortBy === 'price_asc') list.sort((a, b) => a.discountPrice - b.discountPrice);
    else if (sortBy === 'price_desc') list.sort((a, b) => b.discountPrice - a.discountPrice);
    else if (sortBy === 'stock_asc') list.sort((a, b) => a.stock - b.stock);
    else list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    return list;
  }, [data.products, effectiveQuery, catFilter, statusFilter, sortBy]);

  const openAddModal = () => {
    setEditingId(null);
    setName('');
    setBrand('');
    setSku(`MM-${Math.random().toString(36).slice(2, 8).toUpperCase()}`);
    setCategoryId(String(data.categories[0]?.id || '1'));
    setDescription('');
    setMrp('4999');
    setDiscountPercent('20');
    setDiscountPrice('3999');
    setStock('25');
    setFlavorsText('Double Rich Chocolate, Vanilla');
    setSizesText('2 kg');
    setImageUrl(STUDIO_PRESETS[0].url);
    setBatchNumber('');
    setExpiryDate('2028-06');
    setIsActive(true);
    setIsFeatured(false);
    setIsBestSeller(false);
    setIsTrending(false);
    setModalOpen(true);
  };

  useEffect(() => {
    if (autoOpenAddNonce) {
      openAddModal();
    }
  }, [autoOpenAddNonce]);

  const openEditModal = (p: Product) => {
    setEditingId(p.id);
    setName(p.name);
    setBrand(p.brand);
    setSku(p.sku || `MM-SKU-${String(p.id).padStart(4, '0')}`);
    setCategoryId(String(p.categoryId));
    setDescription(p.description);
    setMrp(String(p.mrp));
    setDiscountPrice(String(p.discountPrice));
    const pct = p.mrp > 0 ? Math.max(0, Math.round(((p.mrp - p.discountPrice) / p.mrp) * 100)) : 0;
    setDiscountPercent(String(pct));
    setStock(String(p.stock));
    setFlavorsText(p.flavors.join(', '));
    setSizesText(p.sizes.join(', '));
    setImageUrl(p.imageUrl);
    setBatchNumber(p.batchNumber || '');
    setExpiryDate(p.expiryDate || '');
    setIsActive(p.isActive);
    setIsFeatured(p.isFeatured);
    setIsBestSeller(p.isBestSeller);
    setIsTrending(p.isTrending);
    setModalOpen(true);
  };

  // Auto-calculate discounted price when MRP or Discount % changes
  const handleMrpChange = (val: string) => {
    setMrp(val);
    const m = Number(val);
    const pct = Number(discountPercent);
    if (Number.isFinite(m) && m > 0 && Number.isFinite(pct)) {
      setDiscountPrice(String(Math.max(1, Math.round(m * (1 - pct / 100)))));
    }
  };

  const handleDiscountPctChange = (val: string) => {
    setDiscountPercent(val);
    const m = Number(mrp);
    const pct = Math.max(0, Math.min(90, Number(val)));
    if (Number.isFinite(m) && m > 0 && Number.isFinite(pct)) {
      setDiscountPrice(String(Math.max(1, Math.round(m * (1 - pct / 100)))));
    }
  };

  const handleDiscountPriceChange = (val: string) => {
    setDiscountPrice(val);
    const m = Number(mrp);
    const d = Number(val);
    if (Number.isFinite(m) && m > 0 && Number.isFinite(d) && d > 0 && d <= m) {
      setDiscountPercent(String(Math.round(((m - d) / m) * 100)));
    }
  };

  const handleFileUpload = async (file: File | undefined) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      onNotify('Upload a JPEG, PNG, or WEBP image.', 'error');
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      onNotify('Image must be under 3 MB.', 'error');
      return;
    }
    setUploadingImg(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('File read failed'));
        reader.readAsDataURL(file);
      });
      const res = await apiFetch<{ url: string }>('/api/admin/upload-image', {
        method: 'POST',
        requireToken: true,
        body: JSON.stringify({ dataUrl, filename: file.name }),
      });
      setImageUrl(res.url);
      onNotify('Product image uploaded.', 'success');
    } catch (err: any) {
      onNotify(err?.message || 'Image upload failed.', 'error');
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        sku,
        name,
        brand,
        categoryId: Number(categoryId),
        description,
        mrp: Number(mrp),
        discountPrice: Number(discountPrice),
        stock: Number(stock),
        flavors: flavorsText.split(',').map((s) => s.trim()).filter(Boolean),
        sizes: sizesText.split(',').map((s) => s.trim()).filter(Boolean),
        imageUrl,
        batchNumber,
        expiryDate,
        isActive,
        isFeatured,
        isBestSeller,
        isTrending,
      };
      if (editingId) {
        await apiFetch(`/api/admin/products/${editingId}`, {
          method: 'PUT',
          requireToken: true,
          body: JSON.stringify(payload),
        });
        onNotify('Product updated successfully.', 'success');
      } else {
        await apiFetch('/api/admin/products', {
          method: 'POST',
          requireToken: true,
          body: JSON.stringify(payload),
        });
        onNotify('New product published to catalog.', 'success');
      }
      setModalOpen(false);
      await onRefresh();
    } catch (err: any) {
      onNotify(err?.message || 'Unable to save product.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggleFlag = async (id: number, patch: Record<string, boolean>) => {
    try {
      await apiFetch(`/api/admin/products/${id}`, {
        method: 'PATCH',
        requireToken: true,
        body: JSON.stringify(patch),
      });
      await onRefresh();
    } catch (err: any) {
      onNotify(err?.message || 'Failed to update product.', 'error');
    }
  };

  const handleDelete = async (p: Product) => {
    try {
      await apiFetch(`/api/admin/products/${p.id}`, {
        method: 'DELETE',
        requireToken: true,
      });
      onNotify(`Deleted ${p.name}.`, 'info');
      await onRefresh();
    } catch (err: any) {
      onNotify(err?.message || 'Unable to delete product.', 'error');
    }
  };

  const handleOpenProductQr = async (p: Product) => {
    try {
      const res = await apiFetch<{
        name: string;
        sku: string;
        price: number;
        qrPayload: string;
        qrImageUrl: string;
      }>(`/api/admin/products/${p.id}/qr`, {
        method: 'POST',
        requireToken: true,
      });
      setQrModal(res);
    } catch (err: any) {
      onNotify(err?.message || 'Unable to generate product QR.', 'error');
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/categories', {
        method: 'POST',
        requireToken: true,
        body: JSON.stringify({ name: newCatName, description: newCatDesc }),
      });
      setNewCatName('');
      setNewCatDesc('');
      await onRefresh();
      onNotify('Category created.', 'success');
    } catch (err: any) {
      onNotify(err?.message || 'Unable to create category.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className={`p-4 rounded-xl flex flex-wrap items-center justify-between gap-3 ${theme.card}`}>
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
          <div className="relative flex-1 min-w-[180px] max-w-xs">
            <Search className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${theme.muted}`} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, brand, SKU..."
              className={`w-full pl-8 pr-3 py-2 rounded-md text-xs ${theme.input}`}
            />
          </div>
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className={`px-3 py-2 rounded-md text-xs ${theme.input}`}
          >
            <option value="all">All Categories</option>
            {data.categories.map((c) => (
              <option key={c.id} value={String(c.id)}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className={`px-3 py-2 rounded-md text-xs ${theme.input}`}
          >
            <option value="all">All Status</option>
            <option value="published">Published</option>
            <option value="unpublished">Unpublished</option>
            <option value="low">Low Stock (≤ 10)</option>
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as any)}
            className={`px-3 py-2 rounded-md text-xs ${theme.input}`}
          >
            <option value="newest">Sort: Newest</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="stock_asc">Stock: Low to High</option>
          </select>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#E0231C] hover:bg-[#c81e18] text-white text-xs font-semibold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Product</span>
        </button>
      </div>

      {/* Products Data Table */}
      <div className={`overflow-x-auto rounded-xl ${theme.card}`}>
        <table className="w-full text-left text-xs">
          <thead className={theme.tableHead}>
            <tr>
              <th className="py-3 px-4">Product &amp; SKU</th>
              <th className="py-3 px-4">Category</th>
              <th className="py-3 px-4 text-right">MRP / Price</th>
              <th className="py-3 px-4 text-right">Stock</th>
              <th className="py-3 px-4 text-center">Status</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className={`divide-y ${theme.divider}`}>
            {filteredProducts.map((p) => {
              const disc = p.mrp > 0 ? Math.round(((p.mrp - p.discountPrice) / p.mrp) * 100) : 0;
              return (
                <tr key={p.id} className={theme.tableRowHover}>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-md overflow-hidden bg-zinc-900 shrink-0">
                        <SafeImage src={p.imageUrl} alt={p.name} className="w-full h-full object-cover" />
                      </div>
                      <div className="min-w-0">
                        <p className={`font-semibold truncate max-w-[220px] ${theme.heading}`}>{p.name}</p>
                        <p className={`text-[11px] font-mono ${theme.muted}`}>
                          {p.sku} · {p.brand}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className={`py-3 px-4 ${theme.text}`}>{p.categoryName}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">
                    <p className={`font-bold ${theme.heading}`}>{formatINR(p.discountPrice)}</p>
                    <p className={`text-[10px] line-through ${theme.muted}`}>
                      {formatINR(p.mrp)} ({disc}% off)
                    </p>
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                        p.stock === 0
                          ? 'bg-red-500/15 text-red-400'
                          : p.stock <= 10
                            ? 'bg-amber-500/15 text-amber-400'
                            : 'bg-emerald-500/15 text-emerald-400'
                      }`}
                    >
                      {p.stock}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-center">
                    <button
                      type="button"
                      onClick={() => toggleFlag(p.id, { isActive: !p.isActive })}
                      className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                        p.isActive
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-zinc-500/20 text-zinc-400'
                      }`}
                    >
                      {p.isActive ? 'Published' : 'Draft'}
                    </button>
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleOpenProductQr(p)}
                        title="Generate Product QR"
                        className={`p-1.5 rounded border cursor-pointer ${theme.subCard} hover:border-[#F97316]`}
                      >
                        <QrCode className="w-3.5 h-3.5 text-[#F97316]" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(p)}
                        title="Edit Product"
                        className={`p-1.5 rounded border cursor-pointer ${theme.subCard} hover:border-sky-400`}
                      >
                        <Edit3 className="w-3.5 h-3.5 text-sky-400" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(p)}
                        title="Delete Product"
                        className={`p-1.5 rounded border cursor-pointer ${theme.subCard} hover:border-red-500`}
                      >
                        <Trash2 className="w-3.5 h-3.5 text-red-400" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Categories Strip */}
      <div className={`p-5 rounded-xl space-y-3 ${theme.card}`}>
        <h3 className={`text-sm font-semibold ${theme.heading}`}>
          Categories ({data.categories.length})
        </h3>
        <div className="flex flex-wrap gap-2">
          {data.categories.map((c) => (
            <span key={c.id} className={`px-3 py-1 rounded text-xs ${theme.subCard} ${theme.text}`}>
              {c.name}
            </span>
          ))}
        </div>
        <form onSubmit={handleAddCategory} className="flex flex-wrap gap-2 pt-2">
          <input
            type="text"
            required
            value={newCatName}
            onChange={(e) => setNewCatName(e.target.value)}
            placeholder="New category name"
            className={`px-3 py-2 text-xs rounded-md ${theme.input}`}
          />
          <input
            type="text"
            value={newCatDesc}
            onChange={(e) => setNewCatDesc(e.target.value)}
            placeholder="Short description"
            className={`flex-1 min-w-[200px] px-3 py-2 text-xs rounded-md ${theme.input}`}
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-md bg-[#E0231C] text-white text-xs font-semibold cursor-pointer"
          >
            Add Category
          </button>
        </form>
      </div>

      {/* Add / Edit Product Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveProduct}
            className={`w-full max-w-2xl rounded-xl p-6 space-y-4 my-8 max-h-[90vh] overflow-y-auto ${theme.card}`}
          >
            <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
              <h3 className={`font-display text-2xl font-bold ${theme.heading}`}>
                {editingId ? 'Edit Product' : 'Add New Product'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={`block text-xs mb-1 ${theme.muted}`}>Product Name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={`w-full px-3 py-2 text-xs rounded-md ${theme.input}`}
                />
              </div>
              <div>
                <label className={`block text-xs mb-1 ${theme.muted}`}>Brand *</label>
                <input
                  type="text"
                  required
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  className={`w-full px-3 py-2 text-xs rounded-md ${theme.input}`}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className={`block text-xs mb-1 ${theme.muted}`}>Unique SKU *</label>
                <input
                  type="text"
                  required
                  value={sku}
                  onChange={(e) => setSku(e.target.value.toUpperCase())}
                  className={`w-full px-3 py-2 text-xs font-mono rounded-md ${theme.input}`}
                />
              </div>
              <div>
                <label className={`block text-xs mb-1 ${theme.muted}`}>Category *</label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className={`w-full px-3 py-2 text-xs rounded-md ${theme.input}`}
                >
                  {data.categories.map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={`block text-xs mb-1 ${theme.muted}`}>Stock Qty *</label>
                <input
                  type="number"
                  required
                  min={0}
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  className={`w-full px-3 py-2 text-xs font-mono rounded-md ${theme.input}`}
                />
              </div>
            </div>

            {/* Auto-Calculating Pricing Row */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className={`block text-xs mb-1 ${theme.muted}`}>MRP (₹) *</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={mrp}
                  onChange={(e) => handleMrpChange(e.target.value)}
                  className={`w-full px-3 py-2 text-xs font-mono rounded-md ${theme.input}`}
                />
              </div>
              <div>
                <label className={`block text-xs mb-1 ${theme.muted}`}>Discount % (Auto-Calc)</label>
                <input
                  type="number"
                  min={0}
                  max={90}
                  value={discountPercent}
                  onChange={(e) => handleDiscountPctChange(e.target.value)}
                  className={`w-full px-3 py-2 text-xs font-mono rounded-md ${theme.input}`}
                />
              </div>
              <div>
                <label className={`block text-xs mb-1 ${theme.muted}`}>Selling Price (₹) *</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={discountPrice}
                  onChange={(e) => handleDiscountPriceChange(e.target.value)}
                  className={`w-full px-3 py-2 text-xs font-mono rounded-md ${theme.input}`}
                />
              </div>
            </div>

            <div>
              <label className={`block text-xs mb-1 ${theme.muted}`}>Description *</label>
              <textarea
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className={`w-full px-3 py-2 text-xs rounded-md ${theme.input}`}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className={`block text-xs mb-1 ${theme.muted}`}>Flavours (comma-separated)</label>
                <input
                  type="text"
                  value={flavorsText}
                  onChange={(e) => setFlavorsText(e.target.value)}
                  className={`w-full px-3 py-2 text-xs rounded-md ${theme.input}`}
                />
              </div>
              <div>
                <label className={`block text-xs mb-1 ${theme.muted}`}>Sizes (comma-separated)</label>
                <input
                  type="text"
                  value={sizesText}
                  onChange={(e) => setSizesText(e.target.value)}
                  className={`w-full px-3 py-2 text-xs rounded-md ${theme.input}`}
                />
              </div>
            </div>

            {/* Image Upload & Preset Picker */}
            <div className={`p-3.5 rounded-lg space-y-3 ${theme.subCard}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className={`text-xs font-semibold ${theme.heading}`}>Product Image</span>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#E0231C] text-white text-[11px] font-semibold cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingImg ? 'Uploading...' : 'Upload Image'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => handleFileUpload(e.target.files?.[0])}
                  />
                </label>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-16 h-16 rounded-md overflow-hidden bg-zinc-900 shrink-0">
                  <SafeImage src={imageUrl} alt="Preview" className="w-full h-full object-cover" />
                </div>
                <div className="flex-1 space-y-2">
                  <select
                    value={STUDIO_PRESETS.some((s) => s.url === imageUrl) ? imageUrl : ''}
                    onChange={(e) => {
                      if (e.target.value) setImageUrl(e.target.value);
                    }}
                    className={`w-full px-3 py-1.5 text-xs rounded-md ${theme.input}`}
                  >
                    <option value="">Choose Studio Image Preset...</option>
                    {STUDIO_PRESETS.map((s) => (
                      <option key={s.url} value={s.url}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="Or image path / HTTPS URL"
                    className={`w-full px-3 py-1.5 text-xs font-mono rounded-md ${theme.input}`}
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-1">
              <label className={`flex items-center gap-2 cursor-pointer ${theme.text}`}>
                <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="accent-emerald-500" />
                <span>Published</span>
              </label>
              <label className={`flex items-center gap-2 cursor-pointer ${theme.text}`}>
                <input type="checkbox" checked={isFeatured} onChange={(e) => setIsFeatured(e.target.checked)} className="accent-[#E0231C]" />
                <span>Featured</span>
              </label>
              <label className={`flex items-center gap-2 cursor-pointer ${theme.text}`}>
                <input type="checkbox" checked={isBestSeller} onChange={(e) => setIsBestSeller(e.target.checked)} className="accent-[#E0231C]" />
                <span>Best Seller</span>
              </label>
              <label className={`flex items-center gap-2 cursor-pointer ${theme.text}`}>
                <input type="checkbox" checked={isTrending} onChange={(e) => setIsTrending(e.target.checked)} className="accent-[#E0231C]" />
                <span>Trending</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-white/[0.08]">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className={`px-4 py-2 rounded-md text-xs font-semibold cursor-pointer ${theme.subCard} ${theme.text}`}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-md bg-[#E0231C] hover:bg-[#c81e18] text-white text-xs font-semibold cursor-pointer"
              >
                {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Product'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Product QR Code Modal */}
      {qrModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className={`w-full max-w-md rounded-xl p-6 space-y-4 ${theme.card}`}>
            <div className="flex items-center justify-between">
              <div>
                <h3 className={`text-base font-bold ${theme.heading}`}>Product Shelf QR Code</h3>
                <p className={`text-xs font-mono ${theme.muted}`}>{qrModal.sku}</p>
              </div>
              <button
                type="button"
                onClick={() => setQrModal(null)}
                className="p-1 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 rounded-xl bg-white text-zinc-950 flex flex-col items-center text-center">
              <img src={qrModal.qrImageUrl} alt={qrModal.name} className="w-56 h-56 object-contain" />
              <p className="text-sm font-bold mt-2">{qrModal.name}</p>
              <p className="font-mono text-base font-extrabold text-[#E0231C] mt-0.5">
                {formatINR(qrModal.price)}
              </p>
              <p className="text-[10px] font-mono text-zinc-500 mt-1 break-all">{qrModal.sku}</p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => downloadDataUrlAsFile(qrModal.qrImageUrl, `${qrModal.sku}-qr.png`)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-md bg-[#E0231C] text-white text-xs font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download PNG</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 rounded-md text-xs font-semibold cursor-pointer ${theme.subCard} ${theme.heading}`}
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Label</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
