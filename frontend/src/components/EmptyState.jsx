import { Inbox, AlertTriangle } from 'lucide-react';
import Button from './Button';

// Shown when a list has no rows. Says what to do next.
export function EmptyState({ title = 'Nothing here yet', text, action }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-mint text-deep"><Inbox size={22} /></span>
      <h3 className="font-semibold text-ink">{title}</h3>
      {text && <p className="mt-1 max-w-sm text-sm text-muted">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

// Shown when a request fails. Explains what happened and offers a retry.
export function ErrorState({ error, onRetry }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center" role="alert">
      <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-red-100 text-red-600"><AlertTriangle size={22} /></span>
      <h3 className="font-semibold text-ink">We couldn’t load this</h3>
      <p className="mt-1 max-w-sm text-sm text-muted">{error?.message || 'Check your connection and try again.'}</p>
      {onRetry && <Button variant="outline" size="sm" className="mt-4" onClick={onRetry}>Try again</Button>}
    </div>
  );
}
