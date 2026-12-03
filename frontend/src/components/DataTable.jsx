import { useEffect, useMemo, useRef, useState } from 'react';
import TableControls from './TableControls.jsx';

function toSearchText(value) {
  if (value == null) return '';
  if (Array.isArray(value)) return value.map(toSearchText).join(' ');
  if (typeof value === 'object') return toSearchText(value.props?.children ?? '');
  return String(value);
}

/** Tabel bersama dengan pencarian dan pagination untuk seluruh daftar data. */
export default function DataTable({ columns, rows, onEdit, onDelete, onDeleteSelected, editLabel = 'Edit', deleteLabel = 'Hapus', emptyMessage = 'Belum ada data.' }) {
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [deletingSelected, setDeletingSelected] = useState(false);
  const selectPageRef = useRef(null);

  const filteredRows = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase('id-ID');
    if (!normalizedQuery) return rows;
    return rows.filter(row => columns
      .map(column => column.render ? column.render(row) : row[column.key])
      .map(toSearchText)
      .join(' ')
      .toLocaleLowerCase('id-ID')
      .includes(normalizedQuery));
  }, [columns, query, rows]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const startIndex = filteredRows.length ? (currentPage - 1) * pageSize : 0;
  const visibleRows = filteredRows.slice(startIndex, startIndex + pageSize);
  const getRowId = row => row.id ?? row.course_id ?? null;
  const visibleIds = visibleRows.map(getRowId);
  const selectedVisibleCount = visibleIds.filter(id => id != null && selectedIds.has(String(id))).length;
  const selectedRows = rows.filter(row => getRowId(row) != null && selectedIds.has(String(getRowId(row))));
  const firstVisible = filteredRows.length ? startIndex + 1 : 0;
  const lastVisible = Math.min(startIndex + pageSize, filteredRows.length);

  useEffect(() => {
    const availableIds = new Set(rows.map(getRowId).filter(id => id != null).map(String));
    setSelectedIds(current => {
      const retained = new Set([...current].filter(id => availableIds.has(id)));
      return retained.size === current.size ? current : retained;
    });
  }, [rows]);

  useEffect(() => {
    if (selectPageRef.current) {
      selectPageRef.current.indeterminate = selectedVisibleCount > 0 && selectedVisibleCount < visibleRows.length;
    }
  }, [selectedVisibleCount, visibleRows.length]);

  function toggleVisibleRows(checked) {
    setSelectedIds(current => {
      const next = new Set(current);
      visibleIds.filter(id => id != null).forEach(id => checked ? next.add(String(id)) : next.delete(String(id)));
      return next;
    });
  }

  function toggleRow(row, checked) {
    const id = getRowId(row);
    if (id == null) return;
    const key = String(id);
    setSelectedIds(current => {
      const next = new Set(current);
      if (checked) next.add(key);
      else next.delete(key);
      return next;
    });
  }

  async function deleteSelected() {
    if (!onDeleteSelected || !selectedRows.length) return;
    setDeletingSelected(true);
    try {
      const deleted = await onDeleteSelected(selectedRows);
      if (deleted) setSelectedIds(new Set());
    } finally {
      setDeletingSelected(false);
    }
  }

  return (
    <div className="data-table">
      <TableControls query={query} onQueryChange={value => { setQuery(value); setPage(1); }}
        pageSize={pageSize} onPageSizeChange={value => { setPageSize(value); setPage(1); }}
        firstVisible={firstVisible} lastVisible={lastVisible} totalRows={filteredRows.length}
        currentPage={currentPage} totalPages={totalPages} onPageChange={setPage}
        selectionActions={onDeleteSelected && selectedRows.length > 0 && <div className="table-selection-actions" role="status" aria-live="polite">
          <span className="selected-count"><b>{selectedRows.length}</b> baris dipilih</span>
          <button type="button" className="danger-button" disabled={deletingSelected} onClick={deleteSelected}>
            <span aria-hidden="true">⌫</span> {deletingSelected ? 'Menghapus…' : `Hapus ${selectedRows.length} terpilih`}
          </button>
          <button type="button" className="clear-selection-button" disabled={deletingSelected} onClick={() => setSelectedIds(new Set())}>Batal pilih</button>
        </div>}/>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              {onDeleteSelected && <th className="selection-column"><input ref={selectPageRef} type="checkbox"
                checked={visibleRows.length > 0 && selectedVisibleCount === visibleRows.length}
                onChange={event => toggleVisibleRows(event.target.checked)}
                disabled={deletingSelected}
                aria-label="Pilih semua data di halaman ini"/></th>}
              {columns.map(column => <th key={column.key}>{column.label}</th>)}
              {(onEdit || onDelete) && <th>Aksi</th>}
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((row, index) => (
              <tr key={row.id ?? row.course_id ?? `${startIndex}-${index}`} className={onDeleteSelected && selectedIds.has(String(getRowId(row))) ? 'is-selected' : undefined}>
                {onDeleteSelected && <td className="selection-column"><input type="checkbox" checked={selectedIds.has(String(getRowId(row)))}
                  disabled={deletingSelected || getRowId(row) == null}
                  onChange={event => toggleRow(row, event.target.checked)}
                  aria-label={`Pilih baris ${toSearchText(columns[0]?.render ? columns[0].render(row) : row[columns[0]?.key]).trim() || index + 1}`}/></td>}
                {columns.map(column => (
                  <td key={column.key}>
                    {column.render ? column.render(row) : row[column.key] ?? '—'}
                  </td>
                ))}
                {(onEdit || onDelete) && (
                  <td className="row-actions">
                    {onEdit && <button className="text-action" onClick={() => onEdit(row)}>{typeof editLabel === 'function' ? editLabel(row) : editLabel}</button>}
                    {onDelete && <button className="text-action" onClick={() => onDelete(row)}>{typeof deleteLabel === 'function' ? deleteLabel(row) : deleteLabel}</button>}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
        {filteredRows.length === 0 && <div className="empty-state"><b>{query ? 'Tidak ada data yang cocok dengan pencarian.' : emptyMessage}</b></div>}
      </div>
    </div>
  );
}
