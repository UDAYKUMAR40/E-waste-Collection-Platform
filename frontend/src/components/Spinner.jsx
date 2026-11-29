import { Loader2 } from 'lucide-react';

export const Spinner = ({ size = 18, className = '' }) => (
  <Loader2 size={size} className={`animate-spin ${className}`} aria-label="Loading" />
);

// Full-area loading state used while a page fetches data.
export const PageLoader = ({ label = 'Loading…' }) => (
  <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-muted" role="status">
    <Spinner size={28} className="text-brand" />
    <span className="text-sm">{label}</span>
  </div>
);

// Grey placeholder blocks shown while table rows load.
export const SkeletonRows = ({ rows = 5 }) => (
  <div className="space-y-2 p-4" role="status" aria-label="Loading table">
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="h-9 animate-pulse rounded bg-slate-100" />
    ))}
  </div>
);
