import { Check, Circle } from 'lucide-react';
import useFetch from '../../hooks/useFetch';
import { pickupService } from '../../services';
import Modal from '../../components/Modal';
import Button from '../../components/Button';
import StatusBadge from '../../components/StatusBadge';
import { PageLoader } from '../../components/Spinner';
import { ErrorState } from '../../components/EmptyState';
import { formatKg } from '../../utils/format';

// Pickup tracking: shows each stage of the pickup as a vertical timeline.
export default function TrackingModal({ row, onClose }) {
  const { data, loading, error, reload } = useFetch(() => pickupService.track(row.id), [row.id]);
  return (
    <Modal open onClose={onClose} title={`Track ${row.id}`} footer={<Button variant="outline" onClick={onClose}>Close</Button>}>
      {loading ? <PageLoader /> : error ? <ErrorState error={error} onRetry={reload} /> : (
        <>
          <div className="mb-4 flex items-center justify-between rounded-md bg-canvas p-3 text-sm">
            <div><p className="font-medium">{data.pickup.category}</p><p className="text-xs text-muted">{data.pickup.itemCount} items · est. {formatKg(data.pickup.estimatedWeight)}</p></div>
            <StatusBadge status={data.pickup.status} />
          </div>
          <ol className="relative ml-3 border-l border-slate-200">
            {data.timeline.map((s) => (
              <li key={s.status} className="mb-5 ml-5 last:mb-0">
                <span className={`absolute -left-3 flex h-6 w-6 items-center justify-center rounded-full ${s.done ? 'bg-brand text-white' : 'bg-slate-100 text-slate-400'}`}>
                  {s.done ? <Check size={14} /> : <Circle size={10} />}
                </span>
                <p className={`text-sm font-semibold ${s.done ? 'text-ink' : 'text-slate-400'}`}>{s.status}</p>
                <p className={`text-xs ${s.done ? 'text-muted' : 'text-slate-400'}`}>{s.note}</p>
              </li>
            ))}
          </ol>
        </>
      )}
    </Modal>
  );
}
