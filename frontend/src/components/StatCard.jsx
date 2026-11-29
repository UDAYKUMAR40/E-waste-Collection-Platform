import { Activity, BadgeCheck, Boxes, Building2, CalendarClock, CheckCheck, ClipboardList, Clock, Coins, Inbox, Leaf, PackageOpen, Recycle, Scale, ShieldCheck, Target, TrendingUp, Truck, Users } from 'lucide-react';
import { formatNumber } from '../utils/format';

// Icons the API may ask for by name. Add more here if the backend sends new names.
const ICONS = { Activity, BadgeCheck, Boxes, Building2, CalendarClock, CheckCheck, ClipboardList, Clock, Coins, Inbox, Leaf, PackageOpen, Recycle, Scale, ShieldCheck, Target, TrendingUp, Truck, Users };

// A single KPI. `icon` can be a lucide icon NAME (string from the API) or a component.
export default function StatCard({ label, value, icon, hint }) {
  const Icon = typeof icon === 'string' ? ICONS[icon] || Activity : icon || Activity;
  return (
    <div className="card flex items-start justify-between p-5">
      <div>
        <p className="text-sm text-muted">{label}</p>
        <p className="mt-1 text-2xl font-bold text-ink">{typeof value === 'number' ? formatNumber(value) : value}</p>
        {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
      </div>
      <span className="flex h-10 w-10 items-center justify-center rounded-md bg-mint text-deep">
        <Icon size={20} />
      </span>
    </div>
  );
}
