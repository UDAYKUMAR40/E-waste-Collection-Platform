import { useState } from 'react';
import { NavLink, Link } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import Logo from './Logo';
import { PUBLIC_NAV } from '../constants/navigation';
import { ROLE_BASE_PATH } from '../constants/roles';
import { useAuth } from '../context/AuthContext';

// Dark green public navigation bar (collapses to a menu on mobile).
export default function Navbar() {
  const [open, setOpen] = useState(false);
  const { user } = useAuth();
  const link = ({ isActive }) =>
    `rounded-md px-3 py-2 text-sm font-medium transition-colors ${isActive ? 'bg-deep text-white' : 'text-green-100 hover:bg-deep/70 hover:text-white'}`;

  return (
    <header className="sticky top-0 z-40 bg-forest">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Logo />
        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
          {PUBLIC_NAV.map((n) => <NavLink key={n.to} to={n.to} end={n.to === '/'} className={link}>{n.label}</NavLink>)}
        </nav>
        <div className="hidden items-center gap-2 lg:flex">
          {user ? (
            <Link to={`${ROLE_BASE_PATH[user.role]}/dashboard`} className="btn-primary">Open dashboard</Link>
          ) : (
            <>
              <Link to="/login" className="btn border border-green-700 text-white hover:bg-deep">Log in</Link>
              <Link to="/register" className="btn-primary">Register</Link>
            </>
          )}
        </div>
        <button className="rounded p-2 text-white lg:hidden" onClick={() => setOpen(!open)} aria-label="Toggle menu" aria-expanded={open}>
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>
      {open && (
        <div className="border-t border-deep px-4 pb-4 lg:hidden">
          <nav className="flex flex-col gap-1 py-3" aria-label="Mobile">
            {PUBLIC_NAV.map((n) => <NavLink key={n.to} to={n.to} end={n.to === '/'} className={link} onClick={() => setOpen(false)}>{n.label}</NavLink>)}
          </nav>
          <div className="flex gap-2">
            {user
              ? <Link to={`${ROLE_BASE_PATH[user.role]}/dashboard`} className="btn-primary flex-1" onClick={() => setOpen(false)}>Open dashboard</Link>
              : <>
                  <Link to="/login" className="btn flex-1 border border-green-700 text-white" onClick={() => setOpen(false)}>Log in</Link>
                  <Link to="/register" className="btn-primary flex-1" onClick={() => setOpen(false)}>Register</Link>
                </>}
          </div>
        </div>
      )}
    </header>
  );
}
