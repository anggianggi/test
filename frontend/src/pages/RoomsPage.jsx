import { useState } from 'react';
import DataTable from '../components/DataTable.jsx';
import Field from '../components/Field.jsx';
import PageHeader from '../components/PageHeader.jsx';
import BulkDeleteButton from '../components/BulkDeleteButton.jsx';

export default function RoomsPage({ data, api, refreshData, onDelete, onDeleteAll, onDeleteSelected }) {
  const [form, setForm] = useState({ room_type: 'THEORY' });
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [bulkDeleting, setBulkDeleting] = useState(false);

  async function saveRoom(event) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      await api('/api/rooms', { method: 'POST', body: JSON.stringify(form) });
      setForm({ room_type: 'THEORY' });
      setMessage('Data ruang berhasil disimpan.');
      await refreshData();
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }

  function editRoom(row) { setForm({ ...row }); }

  async function deleteAllRooms() {
    setBulkDeleting(true);
    try {
      const deleted = await onDeleteAll('rooms', data.rooms?.length || 0);
      if (deleted) setForm({ room_type: 'THEORY' });
    }
    finally { setBulkDeleting(false); }
  }

  return <>
    <PageHeader title="Ruang kuliah" description="Kelola gedung, kapasitas, dan tipe ruang untuk penjadwalan." badge={`${data.rooms?.length || 0} ruang aktif`}/>
    {message && <div className="alert notice">{message}<button onClick={() => setMessage('')}>×</button></div>}
    <div className="master-layout">
      <section className="panel-card form-card">
        <div className="panel-head"><div><span className="eyebrow">MASTER RUANG</span><h3>{form.id ? 'Edit ruang' : 'Tambah ruang'}</h3></div><span className="panel-symbol">▣</span></div>
        <form className="data-form" onSubmit={saveRoom}>
          <Field label="Kode gedung"><input required value={form.building_code || ''} onChange={event => setForm({ ...form, building_code: event.target.value })}/></Field>
          <Field label="Nama gedung"><input required value={form.building_name || ''} onChange={event => setForm({ ...form, building_name: event.target.value })}/></Field>
          <Field label="Kode ruang"><input required value={form.code || ''} onChange={event => setForm({ ...form, code: event.target.value })}/></Field>
          <Field label="Kapasitas mahasiswa"><input required type="number" min="1" value={form.capacity || ''} onChange={event => setForm({ ...form, capacity: Number(event.target.value) })}/></Field>
          <Field label="Tipe ruang"><select value={form.room_type} onChange={event => setForm({ ...form, room_type: event.target.value })}><option value="THEORY">Teori</option><option value="LAB">Laboratorium</option><option value="COMBINED">Gabungan</option></select></Field>
          <button className="primary full" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan ruang'} <span>→</span></button>
          {form.id && <button type="button" className="secondary full" onClick={() => setForm({ room_type: 'THEORY' })}>Batal edit</button>}
        </form>
      </section>
      <section className="panel-card list-card">
        <div className="panel-head"><div><span className="eyebrow">DAFTAR RUANG</span><h3>Ruang terdaftar</h3></div><div className="panel-head-actions"><span className="count-pill">{data.rooms?.length || 0}</span><BulkDeleteButton count={data.rooms?.length || 0} busy={bulkDeleting} onClick={deleteAllRooms}/></div></div>
        <DataTable columns={[
          { key: 'building_name', label: 'Gedung' }, { key: 'code', label: 'Ruang' },
          { key: 'capacity', label: 'Kapasitas' }, { key: 'room_type', label: 'Tipe' },
        ]} rows={data.rooms || []} onEdit={editRoom} onDelete={row => onDelete('rooms', row.id)}
          onDeleteSelected={rows => onDeleteSelected('rooms', rows)} emptyMessage="Belum ada ruang."/>
      </section>
    </div>
  </>;
}
