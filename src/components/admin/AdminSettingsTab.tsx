import { useState } from 'react';
import { CheckCircle2, Lock, Save, ShieldCheck, Upload } from 'lucide-react';
import { apiFetch } from '../../lib/api.ts';
import type { UserProfile } from '../../types/marketplace.ts';
import type { AdminOverviewData, AdminThemeClasses } from './adminTypes.ts';

interface AdminSettingsTabProps {
  data: AdminOverviewData;
  profile: UserProfile;
  theme: AdminThemeClasses;
  onRefresh: () => Promise<void>;
  onNotify: (text: string, type?: 'success' | 'error' | 'info') => void;
}

export function AdminSettingsTab({
  data,
  profile,
  theme,
  onRefresh,
  onNotify,
}: AdminSettingsTabProps) {
  const s = data.storeSettings;
  const [storeName, setStoreName] = useState(s.storeName);
  const [tagline, setTagline] = useState(s.tagline);
  const [logoUrl, setLogoUrl] = useState(s.logoUrl || '');
  const [ownerName, setOwnerName] = useState(s.ownerName);
  const [contactPhone, setContactPhone] = useState(s.contactPhone);
  const [contactEmail, setContactEmail] = useState(s.contactEmail);
  const [storeAddress, setStoreAddress] = useState(s.storeAddress);

  const [upiVpa, setUpiVpa] = useState(s.upiVpa || '');
  const [upiMerchantName, setUpiMerchantName] = useState(s.upiMerchantName || 'SALEH UR REHMAN KHAN');
  const [activeGateway, setActiveGateway] = useState(s.activeGateway || 'razorpay');
  const [taxPercent, setTaxPercent] = useState(String(s.taxPercent));
  const [localDeliveryCharge, setLocalDeliveryCharge] = useState(String(s.localDeliveryCharge));
  const [panIndiaDeliveryCharge, setPanIndiaDeliveryCharge] = useState(String(s.panIndiaDeliveryCharge));
  const [freeShippingThreshold, setFreeShippingThreshold] = useState(String(s.freeShippingThreshold));
  const [qrExpiryMinutes, setQrExpiryMinutes] = useState(String(s.qrExpiryMinutes));

  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  const webhookUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/api/webhooks/razorpay` : '/api/webhooks/razorpay';

  const handleUploadLogo = async (file: File | undefined) => {
    if (!file) return;
    setUploadingLogo(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Read failed'));
        reader.readAsDataURL(file);
      });
      const res = await apiFetch<{ url: string }>('/api/admin/upload-image', {
        method: 'POST',
        requireToken: true,
        body: JSON.stringify({ dataUrl, filename: file.name }),
      });
      setLogoUrl(res.url);
      onNotify('Store logo uploaded.', 'success');
    } catch (err: any) {
      onNotify(err?.message || 'Logo upload failed.', 'error');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch('/api/admin/settings', {
        method: 'PATCH',
        requireToken: true,
        body: JSON.stringify({
          storeName,
          tagline,
          logoUrl,
          ownerName,
          contactPhone,
          contactEmail,
          storeAddress,
          upiVpa,
          upiMerchantName,
          activeGateway,
          taxPercent: Number(taxPercent),
          localDeliveryCharge: Number(localDeliveryCharge),
          panIndiaDeliveryCharge: Number(panIndiaDeliveryCharge),
          freeShippingThreshold: Number(freeShippingThreshold),
          qrExpiryMinutes: Number(qrExpiryMinutes),
        }),
      });
      await onRefresh();
      onNotify('Store, UPI, Tax, and Delivery settings saved.', 'success');
    } catch (err: any) {
      onNotify(err?.message || 'Failed to save settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6 max-w-4xl">
      {/* 1. Store Branding & Contact */}
      <div className={`p-6 rounded-xl space-y-4 ${theme.card}`}>
        <h2 className={`text-sm font-bold ${theme.heading}`}>1. Store Identity &amp; Contact Details</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={`block text-xs mb-1 ${theme.muted}`}>Store Name</label>
            <input
              type="text"
              required
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
              className={`w-full px-3 py-2 text-xs rounded-md ${theme.input}`}
            />
          </div>
          <div>
            <label className={`block text-xs mb-1 ${theme.muted}`}>Tagline</label>
            <input
              type="text"
              value={tagline}
              onChange={(e) => setTagline(e.target.value)}
              className={`w-full px-3 py-2 text-xs rounded-md ${theme.input}`}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex-1 min-w-[220px]">
            <label className={`block text-xs mb-1 ${theme.muted}`}>Store Logo URL (Optional)</label>
            <input
              type="text"
              value={logoUrl}
              onChange={(e) => setLogoUrl(e.target.value)}
              placeholder="/assets/uploads/logo.png or https://..."
              className={`w-full px-3 py-2 text-xs font-mono rounded-md ${theme.input}`}
            />
          </div>
          <label className="mt-5 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#1C1C22] hover:bg-[#272730] text-white text-xs font-semibold cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            <span>{uploadingLogo ? 'Uploading...' : 'Upload Logo'}</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => handleUploadLogo(e.target.files?.[0])}
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className={`block text-xs mb-1 ${theme.muted}`}>Owner Name</label>
            <input
              type="text"
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              className={`w-full px-3 py-2 text-xs rounded-md ${theme.input}`}
            />
          </div>
          <div>
            <label className={`block text-xs mb-1 ${theme.muted}`}>Contact Phone</label>
            <input
              type="text"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              className={`w-full px-3 py-2 text-xs font-mono rounded-md ${theme.input}`}
            />
          </div>
          <div>
            <label className={`block text-xs mb-1 ${theme.muted}`}>Support Email</label>
            <input
              type="email"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              className={`w-full px-3 py-2 text-xs rounded-md ${theme.input}`}
            />
          </div>
        </div>

        <div>
          <label className={`block text-xs mb-1 ${theme.muted}`}>Store &amp; Invoice Address</label>
          <input
            type="text"
            value={storeAddress}
            onChange={(e) => setStoreAddress(e.target.value)}
            className={`w-full px-3 py-2 text-xs rounded-md ${theme.input}`}
          />
        </div>
      </div>

      {/* 2. Payment Gateway & Indian UPI QR Settings */}
      <div className={`p-6 rounded-xl space-y-4 ${theme.card}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className={`text-sm font-bold ${theme.heading}`}>
            2. Payment Gateway &amp; Dynamic UPI QR Settings
          </h2>
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-semibold ${
              data.gatewayStatus.razorpayConfigured
                ? 'bg-emerald-500/15 text-emerald-400'
                : 'bg-amber-500/15 text-amber-400'
            }`}
          >
            {data.gatewayStatus.razorpayConfigured ? (
              <>
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Razorpay Live Keys Connected</span>
              </>
            ) : (
              <>
                <Lock className="w-3.5 h-3.5" />
                <span>Server Gateway Secrets Pending</span>
              </>
            )}
          </span>
        </div>

        <div className={`p-4 rounded-lg text-xs space-y-2 ${theme.subCard}`}>
          <p className={`font-semibold ${theme.heading}`}>Server Secret Status (Read-Only — Never Stored in UI)</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono text-[11px]">
            <p className={data.gatewayStatus.razorpayConfigured ? 'text-emerald-400' : 'text-amber-400'}>
              RAZORPAY_KEY_ID / SECRET: {data.gatewayStatus.razorpayConfigured ? 'CONFIGURED' : 'NOT SET'}
            </p>
            <p className={data.gatewayStatus.razorpayWebhookConfigured ? 'text-emerald-400' : 'text-amber-400'}>
              RAZORPAY_WEBHOOK_SECRET: {data.gatewayStatus.razorpayWebhookConfigured ? 'CONFIGURED' : 'NOT SET'}
            </p>
            <p className={data.gatewayStatus.cashfreeConfigured ? 'text-emerald-400' : theme.muted}>
              CASHFREE KEYS: {data.gatewayStatus.cashfreeConfigured ? 'CONFIGURED' : 'NOT SET'}
            </p>
          </div>
          <p className={`text-[11px] ${theme.muted}`}>
            Configure secret keys in your environment Secrets panel, then register this Webhook URL in Razorpay Dashboard:{' '}
            <code className="font-mono text-[#F97316] select-all">{webhookUrl}</code>
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className={`block text-xs mb-1 ${theme.muted}`}>Primary Gateway</label>
            <select
              value={activeGateway}
              onChange={(e) => setActiveGateway(e.target.value)}
              className={`w-full px-3 py-2 text-xs rounded-md ${theme.input}`}
            >
              <option value="razorpay">Razorpay (UPI QR + Checkout)</option>
              <option value="cashfree">Cashfree Payments India</option>
            </select>
          </div>
          <div>
            <label className={`block text-xs mb-1 ${theme.muted}`}>UPI Merchant Display Name</label>
            <input
              type="text"
              value={upiMerchantName}
              onChange={(e) => setUpiMerchantName(e.target.value)}
              placeholder="SALEH UR REHMAN KHAN"
              className={`w-full px-3 py-2 text-xs rounded-md ${theme.input}`}
            />
          </div>
          <div>
            <label className={`block text-xs mb-1 ${theme.muted}`}>Merchant UPI ID / VPA (PhonePe / GPay)</label>
            <input
              type="text"
              value={upiVpa}
              onChange={(e) => setUpiVpa(e.target.value)}
              placeholder="e.g., Q123456@ybl or merchant@okaxis"
              className={`w-full px-3 py-2 text-xs font-mono rounded-md ${theme.input}`}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={`block text-xs mb-1 ${theme.muted}`}>Dynamic QR Expiry Timer (Minutes)</label>
            <input
              type="number"
              min={5}
              max={60}
              value={qrExpiryMinutes}
              onChange={(e) => setQrExpiryMinutes(e.target.value)}
              className={`w-full px-3 py-2 text-xs font-mono rounded-md ${theme.input}`}
            />
          </div>
          <div className={`p-3 rounded-lg text-[11px] flex items-center ${theme.subCard} ${theme.muted}`}>
            Entering your PhonePe / Merchant UPI ID automatically embeds your verified VPA into order-specific dynamic UPI QR strings with exact pre-filled totals.
          </div>
        </div>
      </div>

      {/* 3. Delivery Charges & GST Tax Settings */}
      <div className={`p-6 rounded-xl space-y-4 ${theme.card}`}>
        <h2 className={`text-sm font-bold ${theme.heading}`}>3. Delivery Charges &amp; Tax Settings</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div>
            <label className={`block text-xs mb-1 ${theme.muted}`}>GST / Tax (%)</label>
            <input
              type="number"
              min={0}
              max={28}
              value={taxPercent}
              onChange={(e) => setTaxPercent(e.target.value)}
              className={`w-full px-3 py-2 text-xs font-mono rounded-md ${theme.input}`}
            />
            <p className={`text-[10px] mt-1 ${theme.muted}`}>0% if MRP is GST-inclusive</p>
          </div>
          <div>
            <label className={`block text-xs mb-1 ${theme.muted}`}>Hyderabad Local (₹)</label>
            <input
              type="number"
              min={0}
              value={localDeliveryCharge}
              onChange={(e) => setLocalDeliveryCharge(e.target.value)}
              className={`w-full px-3 py-2 text-xs font-mono rounded-md ${theme.input}`}
            />
          </div>
          <div>
            <label className={`block text-xs mb-1 ${theme.muted}`}>Pan-India Shipping (₹)</label>
            <input
              type="number"
              min={0}
              value={panIndiaDeliveryCharge}
              onChange={(e) => setPanIndiaDeliveryCharge(e.target.value)}
              className={`w-full px-3 py-2 text-xs font-mono rounded-md ${theme.input}`}
            />
          </div>
          <div>
            <label className={`block text-xs mb-1 ${theme.muted}`}>Free Shipping Above (₹)</label>
            <input
              type="number"
              min={0}
              value={freeShippingThreshold}
              onChange={(e) => setFreeShippingThreshold(e.target.value)}
              className={`w-full px-3 py-2 text-xs font-mono rounded-md ${theme.input}`}
            />
          </div>
        </div>
      </div>

      {/* 4. Admin Account & Authentication Security */}
      <div className={`p-6 rounded-xl space-y-3 ${theme.card}`}>
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#D4A017]" />
          <h2 className={`text-sm font-bold ${theme.heading}`}>4. Admin Profile &amp; Security</h2>
        </div>
        <div className={`p-4 rounded-lg text-xs space-y-1.5 ${theme.subCard}`}>
          <p className={theme.text}>
            Signed-In Administrator: <strong className={theme.heading}>{profile.fullName}</strong> ({profile.email})
          </p>
          <p className={theme.muted}>
            Role-Based Access Control (RBAC) is enforced server-side via Firebase ID token verification on every /api/admin/* route. Password &amp; 2FA security are managed through your authenticated Google Account.
          </p>
        </div>
      </div>

      <button
        type="submit"
        disabled={saving}
        className="inline-flex items-center gap-2 px-6 py-3 rounded-md bg-[#E0231C] hover:bg-[#c81e18] text-white text-xs font-semibold cursor-pointer"
      >
        <Save className="w-4 h-4" />
        <span>{saving ? 'Saving Settings...' : 'Save All Store & Payment Settings'}</span>
      </button>
    </form>
  );
}
