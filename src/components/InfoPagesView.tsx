import { useState } from 'react';
import { MapPin, MessageCircle, Phone, ShieldCheck } from 'lucide-react';
import { apiFetch } from '../lib/api.ts';
import { useMarketplace } from '../context/MarketplaceContext.tsx';

export type InfoSection =
  | 'about'
  | 'contact'
  | 'faq'
  | 'privacy'
  | 'terms'
  | 'returns'
  | 'shipping';

interface InfoPagesViewProps {
  section: InfoSection;
  onChangeSection: (section: InfoSection) => void;
}

const TABS: Array<{ id: InfoSection; label: string }> = [
  { id: 'about', label: 'About Us' },
  { id: 'contact', label: 'Contact & Support' },
  { id: 'faq', label: 'FAQ' },
  { id: 'shipping', label: 'Shipping Policy' },
  { id: 'returns', label: 'Return & Refund' },
  { id: 'privacy', label: 'Privacy Policy' },
  { id: 'terms', label: 'Terms & Conditions' },
];

export function InfoPagesView({ section, onChangeSection }: InfoPagesViewProps) {
  const { profile, notify } = useMarketplace();
  const [name, setName] = useState(profile?.fullName || '');
  const [email, setEmail] = useState(profile?.email || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSupportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiFetch('/api/support', {
        method: 'POST',
        body: JSON.stringify({ name, email, phone, subject, message }),
      });
      setSubmitted(true);
      setSubject('');
      setMessage('');
      notify('Support request sent to Muscle Mafia Hyderabad.', 'success');
    } catch (err: any) {
      notify(err?.message || 'Unable to submit message.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div className="flex flex-wrap gap-2 border-b border-white/[0.08] pb-4">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => onChangeSection(t.id)}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold cursor-pointer ${
              section === t.id
                ? 'bg-[#E0231C] text-white'
                : 'bg-[#141418] text-zinc-300 border border-white/[0.08] hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {section === 'about' && (
        <article className="space-y-6 text-sm text-zinc-300 leading-relaxed">
          <h1 className="font-display text-4xl font-bold text-white">About Muscle Mafia</h1>
          <p>
            Founded by <strong className="text-white">Salar Rehman</strong> and headquartered in{' '}
            <strong className="text-white">Natraj Nagar, Erragadda, Borabanda, Hyderabad, Telangana</strong>, Muscle Mafia was created to solve India's biggest challenge in fitness nutrition: supplement authenticity.
          </p>
          <p>
            Through our Pan-India multi-vendor marketplace model, we partner strictly with vetted supplement shops and authorized distributors across India. Every vendor submits business, GST, and FSSAI credentials for manual Admin approval before listing products, and every listing highlights batch numbers, expiry dates, and manufacturer/distributor transparency.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            <div className="p-5 rounded-lg bg-[#141418] border border-white/[0.08]">
              <ShieldCheck className="w-5 h-5 text-[#D4A017] mb-2" />
              <h2 className="text-sm font-semibold text-white">Admin-Verified Sellers</h2>
              <p className="text-xs text-zinc-400 mt-1">
                Zero auto-approvals. Vendors are manually inspected and can be suspended immediately if irregularities arise.
              </p>
            </div>
            <div className="p-5 rounded-lg bg-[#141418] border border-white/[0.08]">
              <MapPin className="w-5 h-5 text-[#E0231C] mb-2" />
              <h2 className="text-sm font-semibold text-white">Hyderabad Flagship Hub</h2>
              <p className="text-xs text-zinc-400 mt-1">
                Visit Natraj Nagar, Erragadda, Borabanda for local pickup or same-day Hyderabad local delivery.
              </p>
            </div>
            <div className="p-5 rounded-lg bg-[#141418] border border-white/[0.08]">
              <Phone className="w-5 h-5 text-[#F97316] mb-2" />
              <h2 className="text-sm font-semibold text-white">Direct Support</h2>
              <p className="text-xs text-zinc-400 mt-1">
                Speak directly with our Hyderabad team on +91 63012 62601 or WhatsApp for batch verification help.
              </p>
            </div>
          </div>
        </article>
      )}

      {section === 'contact' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-5 space-y-5">
            <h1 className="font-display text-4xl font-bold text-white">Contact Muscle Mafia</h1>
            <p className="text-sm text-zinc-400">
              Questions about product batch codes, Hyderabad local pickup, seller onboarding, or Pan-India orders? Reach us directly.
            </p>
            <div className="p-6 rounded-xl bg-[#141418] border border-white/[0.08] space-y-3 text-xs text-zinc-300">
              <p>
                <strong className="text-white block">Brand Owner</strong>
                Salar Rehman — Muscle Mafia
              </p>
              <p>
                <strong className="text-white block">Flagship Address</strong>
                Natraj Nagar, Erragadda, Borabanda, Hyderabad, Telangana — 500018
              </p>
              <p>
                <strong className="text-white block">Phone &amp; WhatsApp</strong>
                <span className="font-mono">+91 63012 62601</span>
              </p>
              <a
                href="https://wa.me/916301262601?text=Hi%20Muscle%20Mafia%2C%20I%20need%20help%20with%20a%20supplement%20order."
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 mt-2 px-4 py-2.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Chat on WhatsApp (63012 62601)</span>
              </a>
            </div>
          </div>

          <form
            onSubmit={handleSupportSubmit}
            className="lg:col-span-7 p-6 sm:p-8 rounded-xl bg-[#141418] border border-white/[0.08] space-y-4"
          >
            <h2 className="text-base font-semibold text-white">Send a Support Inquiry</h2>
            {submitted && (
              <div className="p-3 rounded bg-emerald-950/40 border border-emerald-500/30 text-xs text-emerald-300">
                Inquiry received. Our team will respond promptly.
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your Name"
                className="px-3.5 py-2.5 text-xs bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white"
              />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email Address"
                className="px-3.5 py-2.5 text-xs bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Phone / WhatsApp Number"
                className="px-3.5 py-2.5 text-xs font-mono bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white"
              />
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Subject (Order ID, Authenticity, Seller Query)"
                className="px-3.5 py-2.5 text-xs bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white"
              />
            </div>
            <textarea
              rows={4}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Write your message here..."
              className="w-full px-3.5 py-2.5 text-xs bg-[#0A0A0C] border border-white/[0.12] rounded-md text-white"
            />
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-3 rounded-md bg-[#E0231C] hover:bg-[#c81e18] text-white text-xs font-semibold cursor-pointer"
            >
              {submitting ? 'Sending...' : 'Submit Inquiry'}
            </button>
          </form>
        </div>
      )}

      {section === 'faq' && (
        <div className="space-y-4">
          <h1 className="font-display text-4xl font-bold text-white">Frequently Asked Questions</h1>
          {[
            {
              q: 'How does Muscle Mafia verify supplement authenticity?',
              a: 'Every seller on Muscle Mafia must submit business, GST, and FSSAI documentation for manual Admin review before listing. Product detail pages display batch numbers, expiry dates, and manufacturer/distributor information so buyers can verify importer scratch codes or QR labels on arrival.',
            },
            {
              q: 'Do you offer Cash on Delivery and Hyderabad Store Pickup?',
              a: 'Yes. Cash on Delivery (COD) is supported across serviceable Indian pincodes, and free Store Pickup is available at Natraj Nagar, Erragadda, Borabanda, Hyderabad.',
            },
            {
              q: 'When will UPI, PhonePe, Google Pay, and Card payments be active?',
              a: 'Online payment options via Razorpay activate automatically once live RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET credentials are configured on the server. Until then, checkout remains strictly transparent and supports Cash on Delivery.',
            },
            {
              q: 'How can my supplement shop sell on Muscle Mafia?',
              a: 'Navigate to "Sell With Us", sign in with Google, and submit your shop details, GSTIN, FSSAI license, and document reference. Once approved by Admin, you can publish products and manage orders directly from your Seller Dashboard.',
            },
          ].map((item) => (
            <div key={item.q} className="p-5 rounded-xl bg-[#141418] border border-white/[0.08] space-y-2">
              <h2 className="text-sm font-semibold text-white">{item.q}</h2>
              <p className="text-xs text-zinc-400 leading-relaxed">{item.a}</p>
            </div>
          ))}
        </div>
      )}

      {section === 'shipping' && (
        <article className="space-y-4 text-sm text-zinc-300 leading-relaxed">
          <h1 className="font-display text-4xl font-bold text-white">Shipping &amp; Delivery Policy</h1>
          <p>
            Muscle Mafia ships across serviceable Indian pincodes with tamper-evident outer packaging. Orders above ₹2,499 qualify for free standard delivery.
          </p>
          <ul className="list-disc pl-5 space-y-2 text-xs text-zinc-400">
            <li><strong className="text-zinc-200">Hyderabad Local Delivery (500xxx–502xxx):</strong> Same-day or next-day dispatch from Erragadda hub (₹49 under ₹2,499; free above ₹2,499).</li>
            <li><strong className="text-zinc-200">Store Pickup:</strong> Free pickup at Natraj Nagar, Erragadda, Borabanda, Hyderabad (ready within 2 hours of confirmation).</li>
            <li><strong className="text-zinc-200">Pan-India Shipping:</strong> 2–4 business days for major metros; 4–6 business days for standard Indian pincodes.</li>
          </ul>
        </article>
      )}

      {section === 'returns' && (
        <article className="space-y-4 text-sm text-zinc-300 leading-relaxed">
          <h1 className="font-display text-4xl font-bold text-white">Return &amp; Refund Policy</h1>
          <p>
            Because dietary supplements are consumable food products, returns are accepted within 7 days of delivery strictly for unopened, factory-sealed items, damaged-in-transit shipments, expired stock, or wrong items dispatched.
          </p>
          <p className="text-xs text-zinc-400">
            Please record a brief unboxing video if the outer tamper seal arrives damaged and contact Support (+91 63012 62601) with your Order Number and batch code photo. Approved refunds are processed within 5–7 business days.
          </p>
        </article>
      )}

      {section === 'privacy' && (
        <article className="space-y-4 text-sm text-zinc-300 leading-relaxed">
          <h1 className="font-display text-4xl font-bold text-white">Privacy Policy</h1>
          <p>
            Muscle Mafia collects only the account, shipping address, contact phone, and seller compliance data required to fulfill supplement orders, provide shipment tracking, and verify multi-vendor sellers.
          </p>
          <p className="text-xs text-zinc-400">
            Authentication is secured via Firebase Auth and database access is strictly scoped by authenticated user ID and role on the server. We never sell customer contact information to third parties.
          </p>
        </article>
      )}

      {section === 'terms' && (
        <article className="space-y-4 text-sm text-zinc-300 leading-relaxed">
          <h1 className="font-display text-4xl font-bold text-white">Terms &amp; Conditions</h1>
          <p>
            Muscle Mafia operates as a multi-vendor marketplace connecting buyers across India with admin-verified supplement retailers. Each seller is responsible for the accuracy of batch numbers, expiry dates, FSSAI compliance, and timely order dispatch.
          </p>
          <p className="text-xs text-zinc-400">
            All nutritional products sold on this platform are general dietary supplements and are not intended to diagnose, treat, cure, or prevent any disease. Always follow label serving instructions.
          </p>
        </article>
      )}
    </div>
  );
}
