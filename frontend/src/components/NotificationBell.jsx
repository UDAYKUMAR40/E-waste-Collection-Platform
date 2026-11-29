import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { toast } from 'sonner';
import useFetch from '../hooks/useFetch';
import { notificationService } from '../services';
import { formatDateTime } from '../utils/format';

// Bell icon in the top bar with a dropdown of the latest notifications.
export default function NotificationBell({ viewAllTo }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const { data, meta, loading, error, reload } = useFetch(() => notificationService.list(), []);
  const unread = meta?.unread ?? 0;

  // Close the dropdown when clicking outside it.
  useEffect(() => {
    const onClick = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const markAll = async () => {
    try { await notificationService.markAllRead(); toast.success('All notifications marked as read'); reload(); }
    catch (e) { toast.error(e.message); }
  };

  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen(!open)} className="relative rounded-full p-2 text-muted hover:bg-slate-100" aria-label={`Notifications, ${unread} unread`} aria-expanded={open}>
        <Bell size={20} />
        {unread > 0 && <span className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 text-[10px] font-bold text-white">{unread}</span>}
      </button>
      {open && (
        <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-lg border border-slate-200 bg-white shadow-lg">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
            <span className="text-sm font-semibold">Notifications</span>
            <button onClick={markAll} disabled={unread === 0} className="flex items-center gap-1 text-xs text-brand hover:underline disabled:text-slate-400 disabled:no-underline"><CheckCheck size={14} /> Mark all read</button>
          </div>
          <div className="max-h-72 overflow-y-auto">
            {loading && <p className="p-4 text-sm text-muted">Loading…</p>}
            {error && <p className="p-4 text-sm text-red-600">Couldn’t load notifications.</p>}
            {!loading && !error && (data || []).length === 0 && <p className="p-4 text-sm text-muted">You’re all caught up.</p>}
            {(data || []).slice(0, 5).map((n) => (
              <div key={n.id} className={`border-b border-slate-50 px-4 py-3 ${n.read ? '' : 'bg-mint/40'}`}>
                <p className="text-sm font-medium">{n.title}</p>
                <p className="text-xs text-muted">{n.message}</p>
                <p className="mt-1 text-[11px] text-slate-400">{formatDateTime(n.createdAt)}</p>
              </div>
            ))}
          </div>
          <Link to={viewAllTo} onClick={() => setOpen(false)} className="block border-t border-slate-100 px-4 py-2.5 text-center text-sm font-medium text-brand hover:bg-slate-50">View all notifications</Link>
        </div>
      )}
    </div>
  );
}
