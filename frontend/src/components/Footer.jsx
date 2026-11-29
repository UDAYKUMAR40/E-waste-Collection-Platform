import { Link } from 'react-router-dom';
import { Mail, MapPin, Phone } from 'lucide-react';
import Logo from './Logo';
import { PUBLIC_NAV } from '../constants/navigation';

export default function Footer() {
  return (
    <footer className="bg-forest text-green-100">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-4">
        <div className="md:col-span-2">
          <Logo />
          <p className="mt-4 max-w-sm text-sm text-green-200/80">
            Responsible e-waste collection, verified recycling and transparent EPR credit tracking for citizens, collection centers, recyclers and producers.
          </p>
        </div>
        <div>
          <h3 className="mb-3 text-sm font-semibold text-white">Platform</h3>
          <ul className="space-y-2 text-sm">
            {PUBLIC_NAV.slice(1).map((n) => <li key={n.to}><Link to={n.to} className="hover:text-white">{n.label}</Link></li>)}
          </ul>
        </div>
        <div>
          <h3 className="mb-3 text-sm font-semibold text-white">Contact</h3>
          <ul className="space-y-2 text-sm">
            <li className="flex items-center gap-2"><Mail size={14} /> support@ewasteepr.in</li>
            <li className="flex items-center gap-2"><Phone size={14} /> 1800 123 4567</li>
            <li className="flex items-center gap-2"><MapPin size={14} /> Chandigarh, India</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-deep py-4 text-center text-xs text-green-200/70">© 2026 E-WasteEPR. All rights reserved.</div>
    </footer>
  );
}
