const pageSizeOptions = [10, 25, 50, 100];

function getPageNumbers(currentPage, totalPages) {
  const start = Math.max(1, Math.min(currentPage - 2, totalPages - 4));
  const end = Math.min(totalPages, start + 4);
  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
}

/** Kontrol pencarian dan pagination yang dipakai oleh tabel daftar dan kalender. */
export default function TableControls({
  query, onQueryChange, pageSize, onPageSizeChange,
  firstVisible, lastVisible, totalRows, currentPage, totalPages, onPageChange,
  selectionActions,
}) {
  return <>
    <div className="table-toolbar">
      <label className="table-search">
        <span className="table-control-label">Cari data</span>
        <span className="table-search-field">
          <svg aria-hidden="true" viewBox="0 0 20 20"><circle cx="8.5" cy="8.5" r="5.5"/><path d="m13 13 4 4"/></svg>
          <input type="search" value={query} onChange={event => onQueryChange(event.target.value)}
            placeholder="Cari nama, kode, atau data lain…" aria-label="Cari data di tabel ini"/>
        </span>
      </label>
      <label className="table-page-size">
        <span className="table-control-label">Baris per halaman</span>
        <select value={pageSize} onChange={event => onPageSizeChange(Number(event.target.value))}>
          {pageSizeOptions.map(size => <option key={size} value={size}>{size}</option>)}
        </select>
      </label>
      {selectionActions}
    </div>
    <div className="table-pagination">
      <span className="pagination-summary">Menampilkan <b>{firstVisible}–{lastVisible}</b> dari <b>{totalRows}</b> data</span>
      {totalPages > 1 && <nav aria-label="Navigasi halaman tabel" className="page-buttons">
        <button type="button" aria-label="Halaman sebelumnya" disabled={currentPage === 1} onClick={() => onPageChange(currentPage - 1)}>‹ <span>Sebelumnya</span></button>
        {getPageNumbers(currentPage, totalPages).map(pageNumber => (
          <button type="button" key={pageNumber} aria-current={currentPage === pageNumber ? 'page' : undefined}
            className={currentPage === pageNumber ? 'current-page' : ''} onClick={() => onPageChange(pageNumber)}>
            {pageNumber}
          </button>
        ))}
        <button type="button" aria-label="Halaman berikutnya" disabled={currentPage === totalPages} onClick={() => onPageChange(currentPage + 1)}><span>Berikutnya</span> ›</button>
      </nav>}
    </div>
  </>;
}
