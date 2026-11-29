// Coloured pill for any status string. Unknown statuses fall back to grey.
const STYLES = {
  green: 'bg-mint text-green-800',
  amber: 'bg-amber-100 text-amber-800',
  red: 'bg-red-100 text-red-700',
  blue: 'bg-sky-100 text-sky-800',
  grey: 'bg-slate-100 text-slate-600',
};
const MAP = {
  Completed: 'green', Issued: 'green', Active: 'green', Approved: 'green', Compliant: 'green', Verified: 'green', Success: 'green', 'Ready to dispatch': 'green',
  Requested: 'amber', Pending: 'amber', 'At risk': 'amber', 'In storage': 'amber',
  Accepted: 'blue', Scheduled: 'blue', Collected: 'blue', Received: 'blue', Dispatched: 'blue', Purchase: 'blue',
  Rejected: 'red', Cancelled: 'red', Suspended: 'red', Shortfall: 'red',
  Retirement: 'grey',
};
export default function StatusBadge({ status }) {
  if (!status) return null;
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${STYLES[MAP[status] || 'grey']}`}>
      {status}
    </span>
  );
}
