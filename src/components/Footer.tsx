import { MapPin, MessageCircle, Phone } from 'lucide-react';
import type { AppRoute } from './Navbar.tsx';
import { useMarketplace } from '../context/MarketplaceContext.tsx';

interface FooterProps {
  onNavigate: (next: AppRoute) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  const { storefront } = useMarketplace();

  return (
    <footer className="bg-[#08080A] border-t border-white/[0.08] text-zinc-400">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
        {/* Brand & Hyderabad HQ */}
        <div className="space-y-4">
          <div>
            <p className="font-display text-2xl font-bold tracking-[0.06em] text-white">
              MUSCLE <span className="text-[#E0231C]">MAFIA</span>
            </p>
            <p className="text-xs font-semibold tracking-[0.16em] text-[#D4A017] mt-1">
              FUEL YOUR STRENGTH.
            </p>
          </div>
          <p className="text-sm leading-relaxed text-zinc-400">
            Pan-India multi-vendor marketplace for batch-verified gym supplements and fitness nutrition. Owned &amp; operated by Salar Rehman.
          </p>
          <div className="space-y-2 text-xs text-zinc-300 pt-1">
            <p className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-[#E0231C] shrink-0 mt-0.5" />
              <span>Natraj Nagar, Erragadda, Borabanda, Hyderabad, Telangana</span>
            </p>
            <p className="flex items-center gap-2">
              <Phone className="w-4 h-4 text-[#F97316] shrink-0" />
              <a href="tel:+916301262601" className="font-mono tabular-nums hover:text-white">
                +91 63012 62601
              </a>
            </p>
            <a
              href="https://wa.me/916301262601?text=Hi%20Muscle%20Mafia%2C%20I%20need%20support%20with%20an%20order%20or%20supplement."
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 mt-2 px-3.5 py-2 rounded-md bg-[#141418] border border-white/[0.1] text-xs font-semibold text-emerald-400 hover:border-emerald-500/40 transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              <span>WhatsApp Customer Support</span>
            </a>
          </div>
        </div>

        {/* Categories */}
        <div>
          <h3 className="text-sm font-semibold text-white mb-4">Supplement Categories</h3>
          <ul className="space-y-2.5 text-sm">
            {storefront.categories.map((cat) => (
              <li key={cat.id}>
                <button
                  type="button"
                  onClick={() => onNavigate({ page: 'shop', category: cat.slug })}
                  className="hover:text-white transition-colors cursor-pointer text-left"
                >
                  {cat.name}
                </button>
              </li>
            ))}
          </ul>
        </div>

        {/* Marketplace Portals */}
        <div>
          <h3 className="text-sm font-semibold text-white mb-4">Marketplace &amp; Accounts</h3>
          <ul className="space-y-2.5 text-sm">
            <li>
              <button type="button" onClick={() => onNavigate({ page: 'shop' })} className="hover:text-white cursor-pointer">
                All Supplements
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate({ page: 'track' })} className="hover:text-white cursor-pointer">
                Track Your Shipment
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate({ page: 'customer' })} className="hover:text-white cursor-pointer">
                Customer Dashboard
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate({ page: 'seller' })} className="hover:text-white cursor-pointer">
                Become a Verified Seller
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate({ page: 'admin' })} className="hover:text-white cursor-pointer">
                Admin Operations Console
              </button>
            </li>
          </ul>
        </div>

        {/* Policies & Support */}
        <div>
          <h3 className="text-sm font-semibold text-white mb-4">Support &amp; Policies</h3>
          <ul className="space-y-2.5 text-sm">
            <li>
              <button type="button" onClick={() => onNavigate({ page: 'info', section: 'about' })} className="hover:text-white cursor-pointer">
                About Muscle Mafia
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate({ page: 'info', section: 'contact' })} className="hover:text-white cursor-pointer">
                Contact Us
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate({ page: 'info', section: 'faq' })} className="hover:text-white cursor-pointer">
                Frequently Asked Questions
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate({ page: 'info', section: 'shipping' })} className="hover:text-white cursor-pointer">
                Shipping &amp; Store Pickup Policy
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate({ page: 'info', section: 'returns' })} className="hover:text-white cursor-pointer">
                Return &amp; Refund Policy
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate({ page: 'info', section: 'privacy' })} className="hover:text-white cursor-pointer">
                Privacy Policy
              </button>
            </li>
            <li>
              <button type="button" onClick={() => onNavigate({ page: 'info', section: 'terms' })} className="hover:text-white cursor-pointer">
                Terms &amp; Conditions
              </button>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/[0.06] px-4 sm:px-6 py-5">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500">
          <p>
            © {new Date().getFullYear()} Muscle Mafia · Natraj Nagar, Erragadda, Borabanda, Hyderabad · Contact: 63012 62601
          </p>
          <div className="flex items-center gap-5">
            <a href="https://instagram.com" target="_blank" rel="noreferrer" className="hover:text-zinc-300">
              Instagram
            </a>
            <a href="https://youtube.com" target="_blank" rel="noreferrer" className="hover:text-zinc-300">
              YouTube
            </a>
            <a href="https://facebook.com" target="_blank" rel="noreferrer" className="hover:text-zinc-300">
              Facebook
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
