/** Tombol hapus massal untuk daftar master data. */
export default function BulkDeleteButton({ count, busy = false, onClick }) {
  if (!count) return null;

  return <button type="button" className="danger-button" disabled={busy} onClick={onClick}>
    {busy ? 'Menghapus…' : `Hapus semua (${count})`}
  </button>;
}
