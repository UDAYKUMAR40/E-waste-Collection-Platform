import { useEffect, useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import { toast } from 'sonner';
import useFetch from '../hooks/useFetch';
import useDebounce from '../hooks/useDebounce';
import { exportCsv } from '../utils/download';
import PageHeader from './PageHeader';
import DataTable from './DataTable';
import StatCard from './StatCard';
import Button from './Button';
import { EmptyState, ErrorState } from './EmptyState';
import { SkeletonRows } from './Spinner';
import { ConfirmModal } from './Modal';

// A complete "list page": header, stat cards, search, filter, table, export,
// plus loading / empty / error states and row actions with confirmation.
//
//   load(params)      -> API call returning { data: [...] }
//   statsLoad()       -> optional API call returning { data: [{label,value,icon}] }
//   columns           -> see DataTable
//   filters           -> [{ key, label, options: ['All', ...] }]
//   baseParams        -> params always sent (e.g. { status: 'Requested' })
//   actions(row, ctx) -> row buttons. An action is either
//        { label, confirm: { title, text, label? }, run: async (row) => message }
//     or { label, immediate: true, run } (runs right away, no confirmation)
//     or { label, modal: ({ row, onClose, onDone }) => <Component/> }
//   headerActions     -> a node, or a function ({ refresh }) => node
export default function DataPage({
  title, description, load, statsLoad, columns, filters = [], baseParams = {}, actions, headerActions,
  searchPlaceholder = 'Search…', exportName, emptyTitle, emptyText, emptyAction, searchable = true,
}) {
  const [search, setSearch] = useState('');
  const [filterValues, setFilterValues] = useState({});
  const debounced = useDebounce(search);
  const [pending, setPending] = useState(null);   // action waiting for confirmation
  const [modalAction, setModalAction] = useState(null);
  const [busy, setBusy] = useState(false);

  const params = useMemo(
    () => ({ ...baseParams, ...(debounced ? { search: debounced } : {}), ...filterValues }),
    [JSON.stringify(baseParams), debounced, JSON.stringify(filterValues)] // eslint-disable-line
  );
  const { data, loading, error, reload } = useFetch(() => load(params), [params]);
  const stats = useFetch(() => (statsLoad ? statsLoad() : Promise.resolve({ data: null })), []);

  // Reload the stat cards when the table reloads after an action.
  const refresh = () => { reload(); if (statsLoad) stats.reload(); };
  useEffect(() => { setFilterValues({}); setSearch(''); }, [title]);

  const rows = data || [];
  const hasFilters = !!debounced || Object.values(filterValues).some((v) => v && v !== 'All');

  const runConfirmed = async () => {
    setBusy(true);
    try {
      const msg = await pending.action.run(pending.row);
      toast.success(typeof msg === 'string' ? msg : `${pending.action.label} completed`);
      setPending(null);
      refresh();
    } catch (e) {
      toast.error(e.message || 'Action failed');
    } finally { setBusy(false); }
  };

  // Run an action straight away (used for downloads and other no-confirm actions).
  const runNow = async (a, row) => {
    try {
      const msg = await a.run(row);
      toast.success(typeof msg === 'string' ? msg : `${a.label} completed`);
      refresh();
    } catch (e) { toast.error(e.message || 'Action failed'); }
  };

  const rowActions = actions
    ? (row) => (actions(row) || []).map((a) => ({
        label: a.label, variant: a.variant,
        onClick: () => (a.modal ? setModalAction({ action: a, row }) : a.immediate ? runNow(a, row) : setPending({ action: a, row })),
      }))
    : null;

  const exportable = !!exportName && rows.length > 0;
  const ModalBody = modalAction?.action.modal;

  return (
    <div>
      <PageHeader
        title={title} description={description}
        actions={<>
          {typeof headerActions === 'function' ? headerActions({ refresh }) : headerActions}
          {exportName && (
            <Button variant="outline" icon={Download} disabled={!exportable} onClick={() => { exportCsv(rows, columns, `${exportName}.csv`); toast.success('Export started'); }}>
              Export CSV
            </Button>
          )}
        </>}
      />

      {stats.data && (
        <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {stats.data.map((s) => <StatCard key={s.key} {...s} />)}
        </div>
      )}

      <div className="card overflow-hidden">
        {(searchable || filters.length > 0) && (
          <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center">
            {searchable && (
              <div className="relative flex-1 sm:max-w-xs">
                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input className="input pl-9" placeholder={searchPlaceholder} value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search" />
              </div>
            )}
            {filters.map((f) => (
              <select key={f.key} className="input sm:w-44" aria-label={f.label} value={filterValues[f.key] || 'All'}
                onChange={(e) => setFilterValues((v) => ({ ...v, [f.key]: e.target.value }))}>
                {f.options.map((o) => <option key={o} value={o}>{f.label}: {o}</option>)}
              </select>
            ))}
          </div>
        )}

        {loading ? <SkeletonRows />
          : error ? <ErrorState error={error} onRetry={reload} />
          : rows.length === 0 ? (
            hasFilters
              ? <EmptyState title="No results match your filters" text="Clear the search or change a filter to see more records." action={<Button variant="outline" size="sm" onClick={() => { setSearch(''); setFilterValues({}); }}>Clear filters</Button>} />
              : <EmptyState title={emptyTitle} text={emptyText} action={emptyAction} />
          ) : <DataTable columns={columns} rows={rows} actions={rowActions} />}
      </div>

      <ConfirmModal
        open={!!pending} onClose={() => setPending(null)} onConfirm={runConfirmed} loading={busy}
        title={pending?.action.confirm?.title || pending?.action.label}
        text={pending?.action.confirm?.text || 'Are you sure you want to continue?'}
        confirmLabel={pending?.action.confirm?.label || pending?.action.label}
        danger={pending?.action.variant === 'danger'}
      />
      {ModalBody && (
        <ModalBody row={modalAction.row} onClose={() => setModalAction(null)} onDone={() => { setModalAction(null); refresh(); }} />
      )}
    </div>
  );
}
