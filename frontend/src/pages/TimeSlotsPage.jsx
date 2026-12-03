import { useState } from 'react';
import DataTable from '../components/DataTable.jsx';
import Field from '../components/Field.jsx';
import PageHeader from '../components/PageHeader.jsx';
import BulkDeleteButton from '../components/BulkDeleteButton.jsx';

const days = [['1', 'Senin'], ['2', 'Selasa'], ['3', 'Rabu'], ['4', 'Kamis'], ['5', 'Jumat'], ['6', 'Sabtu'], ['7', 'Minggu']];
const emptyForm = { day_of_week: '1', slot_number: '1', starts_at: '08:00', ends_at: '09:00', teaching: 'true' };

export default function TimeSlotsPage({ data, api, refreshData, onDelete, onDeleteAll, onDeleteSelected }) {
  const [form, setForm] = useState(emptyForm);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [bulkDeleting, setBulkDeleting] = useState(false);

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      const body = { ...form, day_of_week: Number(form.day_of_week), slot_number: Number(form.slot_number), teaching: form.teaching === 'true' };
      await api(form.id ? `/api/time-slots/${form.id}` : '/api/time-slots', {
        method: form.id ? 'PUT' : 'POST', body: JSON.stringify(body),
      });
      setForm(emptyForm);
      setMessage('Timeslot berhasil disimpan.');
      await refreshData();
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }

  function edit(row) {
    setForm({ ...row, day_of_week: String(row.day_of_week), slot_number: String(row.slot_number), starts_at: row.starts_at.slice(0, 5), ends_at: row.ends_at.slice(0, 5), teaching: String(row.teaching) });
  }

  async function deleteAllSlots() {
    setBulkDeleting(true);
    try {
      const deleted = await onDeleteAll('time-slots', data.timeSlots?.length || 0);
      if (deleted) setForm(emptyForm);
    } finally { setBulkDeleting(false); }
  }

  return <>
    <PageHeader title="Timeslot perkuliahan" description="Atur hari, nomor urut, rentang jam, dan slot yang dapat dipakai untuk mengajar." badge={`${data.timeSlots?.length || 0} slot`}/>
    {message && <div className="alert notice">{message}<button onClick={() => setMessage('')}>×</button></div>}
    <div className="master-layout">
      <section className="panel-card form-card">
        <div className="panel-head"><div><span className="eyebrow">KONFIGURASI WAKTU</span><h3>{form.id ? 'Edit timeslot' : 'Tambah timeslot'}</h3></div><span className="panel-symbol">◷</span></div>
        <form className="data-form" onSubmit={save}>
          <Field label="Hari"><select required value={form.day_of_week} onChange={event => setForm({ ...form, day_of_week: event.target.value })}>{days.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></Field>
          <Field label="Nomor urut slot"><input required type="number" min="1" value={form.slot_number} onChange={event => setForm({ ...form, slot_number: event.target.value })}/></Field>
          <Field label="Mulai"><input required type="time" value={form.starts_at} onChange={event => setForm({ ...form, starts_at: event.target.value })}/></Field>
          <Field label="Selesai"><input required type="time" value={form.ends_at} onChange={event => setForm({ ...form, ends_at: event.target.value })}/></Field>
          <Field label="Status"><select value={form.teaching} onChange={event => setForm({ ...form, teaching: event.target.value })}><option value="true">Waktu mengajar</option><option value="false">Istirahat / tidak tersedia</option></select></Field>
          <button className="primary full" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan timeslot →'}</button>
          {form.id && <button type="button" className="secondary full" onClick={() => setForm(emptyForm)}>Batal edit</button>}
        </form>
        <div className="tip-box"><b>Nomor slot</b><p>Nomor urut dipakai saat penempatan jadwal. Isi slot secara berurutan dalam satu hari agar durasi kuliah dapat memeriksa slot yang bersebelahan.</p></div>
      </section>
      <section className="panel-card list-card">
        <div className="panel-head"><div><span className="eyebrow">DAFTAR TIMESLOT</span><h3>Slot terdaftar</h3></div><div className="panel-head-actions"><span className="count-pill">{data.timeSlots?.length || 0}</span><BulkDeleteButton count={data.timeSlots?.length || 0} busy={bulkDeleting} onClick={deleteAllSlots}/></div></div>
        <DataTable columns={[
          { key: 'day_of_week', label: 'Hari', render: row => days.find(([value]) => Number(value) === Number(row.day_of_week))?.[1] || row.day_of_week },
          { key: 'slot_number', label: 'Urutan' },
          { key: 'starts_at', label: 'Mulai', render: row => row.starts_at.slice(0, 5) },
          { key: 'ends_at', label: 'Selesai', render: row => row.ends_at.slice(0, 5) },
          { key: 'teaching', label: 'Status', render: row => row.teaching ? 'Mengajar' : 'Istirahat' },
        ]} rows={data.timeSlots || []} onEdit={edit} onDelete={row => onDelete('time-slots', row.id)}
          onDeleteSelected={rows => onDeleteSelected('time-slots', rows)} emptyMessage="Belum ada timeslot. Tambahkan slot untuk mulai menyusun jadwal."/>
      </section>
    </div>
  </>;
}
