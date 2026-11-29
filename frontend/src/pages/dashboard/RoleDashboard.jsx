import { Link } from 'react-router-dom';
import useFetch from '../../hooks/useFetch';
import { reportService } from '../../services';
import { useAuth } from '../../context/AuthContext';
import { ROLE_BASE_PATH } from '../../constants/roles';
import PageHeader from '../../components/PageHeader';
import StatCard from '../../components/StatCard';
import ChartCard from '../../components/Charts';
import StatusBadge from '../../components/StatusBadge';
import { PageLoader } from '../../components/Spinner';
import { ErrorState, EmptyState } from '../../components/EmptyState';
import { formatDate } from '../../utils/format';

// One dashboard component for all five roles. The API decides which stats, charts
// and activity to return for the logged-in role (GET /reports/dashboard).
export default function RoleDashboard() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useFetch(() => reportService.dashboard(), []);

  if (loading) return <PageLoader label="Loading your dashboard…" />;
  if (error) return <div className="card"><ErrorState error={error} onRetry={reload} /></div>;

  const quick = user.role === 'citizen'
    ? <Link to={`${ROLE_BASE_PATH.citizen}/request-pickup`} className="btn-primary">Request pickup</Link>
    : null;

  return (
    <div>
      <PageHeader title={`Welcome back, ${user.name.split(' ')[0]}`} description="Here is what’s happening on your account." actions={quick} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {data.stats.map((s) => <StatCard key={s.key} {...s} />)}
      </div>

      <div className={`mt-6 grid gap-4 ${data.charts.length > 1 ? 'lg:grid-cols-2' : ''}`}>
        {data.charts.map((c) => <ChartCard key={c.key} spec={c} />)}
      </div>

      <div className="card mt-6">
        <div className="border-b border-slate-100 px-5 py-3.5"><h2 className="text-sm font-semibold">{data.activity.title}</h2></div>
        {data.activity.items.length === 0 ? (
          <EmptyState title="No activity yet" text="Your recent activity will show up here." />
        ) : (
          <ul className="divide-y divide-slate-100">
            {data.activity.items.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3">
                <div>
                  <p className="text-sm font-medium">{i.title}</p>
                  <p className="text-xs text-muted">{i.subtitle}</p>
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge status={i.status} />
                  <span className="text-xs text-muted">{formatDate(i.date)}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
