// Save a Blob as a file in the browser.
export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; document.body.appendChild(a); a.click();
  a.remove(); URL.revokeObjectURL(url);
}

// Export an array of rows as a CSV file (used by every table's Export button).
export function exportCsv(rows, columns, filename = 'export.csv') {
  const head = columns.map((c) => `"${c.header}"`).join(',');
  const body = rows.map((r) => columns.map((c) => `"${String(c.exportValue ? c.exportValue(r) : r[c.key] ?? '').replace(/"/g, '""')}"`).join(','));
  downloadBlob(new Blob([[head, ...body].join('\n')], { type: 'text/csv' }), filename);
}
