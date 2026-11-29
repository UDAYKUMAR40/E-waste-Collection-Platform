// Small helpers for showing dates, weights and numbers consistently.
export const formatDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';

export const formatDateTime = (iso) =>
  iso
    ? new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
    : '—';

export const formatKg = (n) => `${Number(n ?? 0).toLocaleString('en-IN')} kg`;
export const formatNumber = (n) => Number(n ?? 0).toLocaleString('en-IN');
export const formatCredits = (n) => `${Number(n ?? 0).toLocaleString('en-IN')} credits`;
