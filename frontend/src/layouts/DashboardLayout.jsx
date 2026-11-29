import { useState } from 'react';
import { Link, Outlet, useNavigate } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { toast } from 'sonner';
import Sidebar from '../components/Sidebar';
import NotificationBell from '../components/NotificationBell';
import { useAuth } from '../context/AuthContext';
import { ROLE_BASE_PATH, ROLE_LABELS } from '../constants/roles';

// Shell for every role's dashboard: sidebar + top bar + page content.
// One layout serves all five roles; the sidebar items change with user.role.
export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const handleLogout = async () => {
    await logout();
    toast.success('You have been logged out');
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-canvas">
      <Sidebar role={user.role} open={open} onClose={() => setOpen(false)} onLogout={handleLogout} />
      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
          <button className="rounded p-2 text-ink hover:bg-slate-100 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu size={20} /></button>
          <p className="hidden text-sm text-muted lg:block">{ROLE_LABELS[user.role]} dashboard</p>
          <div className="flex items-center gap-3">
            <NotificationBell viewAllTo={`${ROLE_BASE_PATH[user.role]}/notifications`} />
            <Link to={`${ROLE_BASE_PATH[user.role]}/${user.role === 'admin' ? 'settings' : 'profile'}`} className="flex items-center gap-2 rounded-md p-1 hover:bg-slate-100">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-forest text-sm font-semibold text-white">{user.name.charAt(0)}</span>
              <span className="hidden text-sm font-medium sm:block">{user.name}</span>
            </Link>
          </div>
        </header>
        <main className="mx-auto max-w-7xl p-4 sm:p-6"><Outlet /></main>
      </div>
    </div>
  );
}
