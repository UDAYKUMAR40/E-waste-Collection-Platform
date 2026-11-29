import { useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { toast } from 'sonner';
import useFetch from '../../hooks/useFetch';
import { reportService } from '../../services';
import { exportCsv } from '../../utils/download';
import PageHeader from '../../components/PageHeader';
import Button from '../../components/Button';
import StatCard from '../../components/StatCard';
import ChartCard from '../../components/Charts';
import DataTable from '../../components/DataTable';
import { PageLoader } from '../../components/Spinner';
import { ErrorState } from '../../components/EmptyState';
import { formatNumber } from '../../utils/format';

const columns = [
  { key: 'month', header: 'Month' },
  { key: 'collected', header: 'Collected (kg)', render: (r) => formatNumber(r.collected) },
  { key: 'recycled', header: 'Recycled (kg)', render: (r) => formatNumber(r.recycled) },
  { key: 'rate', header: 'Recycling rate' },
  { key: 'credits', header: 'Credits issued', render: (r) => formatNumber(r.credits) },
];

// Reports page used by center, recycler and admin. `type` is sent to GET /reports/:type.
export default function Reports({ type, title, description }) {
  const [range, setRange] = useState('6m');
  const { data, loading, error, reload } = useFetch(() => reportService.report(type, { range }), [type, range]);

  return (
    <div>
      <PageHeader
        title={title} description={description}
        actions={<>
          <select className="input w-40" value={range} onChange={(e) => setRange(e.target.value)} aria-label="Date range">
            <option value="3m">Last 3 months</option>
            <option value="6m">Last 6 months</option>
          </select>
          <Button variant="outline" icon={Download} disabled={!data} onClick={() => { exportCsv(data.rows, columns, `${type}-report.csv`); toast.success('Export started'); }}>Export CSV</Button>
          <Button variant="outline" icon={Printer} onClick={() => window.print()}>Print / Save PDF</Button>
        </>}
      />
      {loading ? <PageLoader label="Building report…" /> : error ? <div className="card"><ErrorState error={error} onRetry={reload} /></div> : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">{data.stats.map((s) => <StatCard key={s.key} {...s} />)}</div>
          <div className="mt-6"><ChartCard spec={data.chart} /></div>
          <div className="card mt-6 overflow-hidden"><DataTable columns={columns} rows={data.rows} /></div>
        </>
      )}
    </div>
  );
}
