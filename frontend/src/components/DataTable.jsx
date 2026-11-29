import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, ArrowUpDown } from 'lucide-react';
import Button from './Button';

// Reusable table with sorting, pagination and per-row actions.
//   columns: [{ key, header, render?(row), sortable? }]
//   actions: (row) => [{ label, onClick, variant? }]   (optional)
export default function DataTable({ columns, rows, actions, pageSize = 8 }) {
  const [page, setPage] = useState(1);
  const [sort, setSort] = useState({ key: null, dir: 'asc' });

  const sorted = useMemo(() => {
    if (!sort.key) return rows;
    const copy = [...rows];
    copy.sort((a, b) => {
      const x = a[sort.key]; const y = b[sort.key];
      const cmp = typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? ''));
      return sort.dir === 'asc' ? cmp : -cmp;
    });
    return copy;
  }, [rows, sort]);

  const pages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const current = Math.min(page, pages);
  const visible = sorted.slice((current - 1) * pageSize, current * pageSize);

  const toggleSort = (key) => setSort((s) => ({ key, dir: s.key === key && s.dir === 'asc' ? 'desc' : 'asc' }));

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="bg-slate-50 text-xs font-semibold text-muted">
            <tr>
              {columns.map((c) => (
                <th key={c.key} className="whitespace-nowrap px-4 py-3">
                  {c.sortable === false ? c.header : (
                    <button onClick={() => toggleSort(c.key)} className="inline-flex items-center gap-1 hover:text-ink">
                      {c.header}<ArrowUpDown size={12} className={sort.key === c.key ? 'text-brand' : 'opacity-40'} />
                    </button>
                  )}
                </th>
              ))}
              {actions && <th className="px-4 py-3 text-right">Actions</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {visible.map((row, i) => {
              const rowActions = actions ? actions(row) : [];
              return (
                <tr key={row.id ?? i} className="hover:bg-canvas/70">
                  {columns.map((c) => (
                    <td key={c.key} className="px-4 py-3 align-middle">{c.render ? c.render(row) : row[c.key] ?? '—'}</td>
                  ))}
                  {actions && (
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        {rowActions.length === 0 && <span className="text-xs text-muted">—</span>}
                        {rowActions.map((a) => (
                          <Button key={a.label} size="sm" variant={a.variant || 'outline'} onClick={() => a.onClick(row)}>{a.label}</Button>
                        ))}
                      </div>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-sm text-muted">
          <span>Showing {(current - 1) * pageSize + 1}–{Math.min(current * pageSize, sorted.length)} of {sorted.length}</span>
          <div className="flex items-center gap-1">
            <Button variant="outline" size="sm" disabled={current === 1} onClick={() => setPage(current - 1)} aria-label="Previous page"><ChevronLeft size={14} /></Button>
            <span className="px-2">Page {current} of {pages}</span>
            <Button variant="outline" size="sm" disabled={current === pages} onClick={() => setPage(current + 1)} aria-label="Next page"><ChevronRight size={14} /></Button>
          </div>
        </div>
      )}
    </div>
  );
}
