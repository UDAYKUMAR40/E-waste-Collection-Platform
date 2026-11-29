import { CheckCheck, Trash2, Info, CheckCircle2, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';
import useFetch from '../../hooks/useFetch';
import { notificationService } from '../../services';
import PageHeader from '../../components/PageHeader';
import Button from '../../components/Button';
import { PageLoader } from '../../components/Spinner';
import { EmptyState, ErrorState } from '../../components/EmptyState';
import { formatDateTime } from '../../utils/format';

const ICONS = { info: [Info, 'text-sky-600 bg-sky-50'], success: [CheckCircle2, 'text-green-700 bg-mint'], warning: [AlertTriangle, 'text-amber-700 bg-amber-50'] };

export default function Notifications() {
  const { data, meta, loading, error, reload } = useFetch(() => notificationService.list(), []);

  const act = async (fn, okMsg) => {
    try { await fn(); toast.success(okMsg); reload(); } catch (e) { toast.error(e.message); }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Notifications" description={meta ? `${meta.unread} unread` : ' '}
        actions={<Button variant="outline" icon={CheckCheck} disabled={!meta?.unread} onClick={() => act(() => notificationService.markAllRead(), 'All marked as read')}>Mark all as read</Button>}
      />
      <div className="card">
        {loading ? <PageLoader /> : error ? <ErrorState error={error} onRetry={reload} />
          : data.length === 0 ? <EmptyState title="You’re all caught up" text="New updates about your pickups and credits will appear here." />
          : (
            <ul className="divide-y divide-slate-100">
              {data.map((n) => {
                const [Icon, tone] = ICONS[n.type] || ICONS.info;
                return (
                  <li key={n.id} className={`flex items-start gap-3 p-4 ${n.read ? '' : 'bg-mint/30'}`}>
                    <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${tone}`}><Icon size={16} /></span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold">{n.title}</p>
                      <p className="text-sm text-muted">{n.message}</p>
                      <p className="mt-1 text-xs text-slate-400">{formatDateTime(n.createdAt)}</p>
                    </div>
                    <div className="flex gap-1">
                      {!n.read && <Button variant="ghost" size="sm" onClick={() => act(() => notificationService.markRead(n.id), 'Marked as read')}>Mark read</Button>}
                      <Button variant="ghost" size="sm" aria-label="Delete notification" onClick={() => act(() => notificationService.remove(n.id), 'Notification deleted')}><Trash2 size={14} /></Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
      </div>
    </div>
  );
}
