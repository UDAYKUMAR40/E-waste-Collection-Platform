import { NavLink } from 'react-router-dom';
import { LogOut, X } from 'lucide-react';
import Logo from './Logo';
import { DASHBOARD_NAV } from '../constants/navigation';
import { ROLE_BASE_PATH, ROLE_LABELS } from '../constants/roles';

// Dark green sidebar. Items come from constants/navigation.js for the user's role.
export default function Sidebar({ role, open, onClose, onLogout }) {
  const items = DASHBOARD_NAV[role] || [];
  const base = ROLE_BASE_PATH[role];
  const cls = ({ isActive }) =>
    `flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors ${isActive ? 'bg-brand text-white' : 'text-green-100 hover:bg-deep hover:text-white'}`;

  return (
    <>
      {open && <div className="fixed inset-0 z-30 bg-forest/50 lg:hidden" onClick={onClose} />}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-forest transition-transform lg:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex h-16 items-center justify-between border-b border-deep px-5">
          <Logo to={`${base}/dashboard`} />
          <button className="text-green-100 lg:hidden" onClick={onClose} aria-label="Close menu"><X size={20} /></button>
        </div>
        <p className="px-5 pb-1 pt-4 text-xs text-green-300/70">{ROLE_LABELS[role]} workspace</p>
        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 pb-4" aria-label="Dashboard">
          {items.map(({ key, label, icon: Icon }) => (
            <NavLink key={key} to={`${base}/${key}`} className={cls} onClick={onClose}>
              <Icon size={18} />{label}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-deep p-3">
          <button onClick={onLogout} className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-green-100 hover:bg-deep hover:text-white">
            <LogOut size={18} /> Logout
          </button>
        </div>
      </aside>
    </>
  );
}
