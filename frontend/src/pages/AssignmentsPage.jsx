import { useState } from 'react';
import DataTable from '../components/DataTable.jsx';
import Field from '../components/Field.jsx';
import PageHeader from '../components/PageHeader.jsx';

export default function AssignmentsPage({ data, form, setForm, onSave, onDelete, onDeleteSelected }) {
  const rows = data.assignments || [];
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function saveAssignment(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try { await onSave('assignments', form); }
    catch (saveError) { setError(saveError.message); }
    finally { setBusy(false); }
  }

  return <>
    <PageHeader title="Pengaturan pengampu" description="Hubungkan periode, mata kuliah, kelas, dan dosen pengampu." badge={`${rows.length} penugasan`}/>
    <div className="master-layout">
      <section className="panel-card form-card">
        <div className="panel-head"><div><span className="eyebrow">TEACHING ASSIGNMENT</span><h3>Tambah atau perbarui pengampu</h3></div><span className="panel-symbol">⇄</span></div>
        <form className="data-form" onSubmit={saveAssignment}>
          <Field label="Periode akademik"><select required value={form.academic_term_id || ''} onChange={event => setForm({ ...form, academic_term_id: event.target.value })}><option value="">Pilih periode…</option>{(data.terms || []).map(row => <option key={row.id} value={row.id}>{row.academic_year} · {row.semester}</option>)}</select></Field>
          <Field label="Mata kuliah"><select required value={form.course_id || ''} onChange={event => setForm({ ...form, course_id: event.target.value })}><option value="">Pilih mata kuliah…</option>{(data.courses || []).map(row => <option key={row.id} value={row.id}>{row.code} — {row.name}</option>)}</select></Field>
          <Field label="Kelas"><select required value={form.class_id || ''} onChange={event => setForm({ ...form, class_id: event.target.value })}><option value="">Pilih kelas…</option>{(data.classes || []).map(row => <option key={row.id} value={row.id}>{row.code} — {row.program_name}</option>)}</select></Field>
          <Field label="Durasi jadwal (slot)"><input type="number" min="1" max="12" value={form.duration_slots ?? 2} onChange={event => setForm({ ...form, duration_slots: Number(event.target.value) })}/></Field>
          <Field label="Beban SKS (opsional)"><input type="number" min="0" step="0.5" value={form.required_sks ?? ''} onChange={event => setForm({ ...form, required_sks: event.target.value === '' ? '' : Number(event.target.value) })}/></Field>
          <Field label="Dosen pengampu"><select multiple className="multi-select" value={form.lecturer_ids || []} onChange={event => setForm({ ...form, lecturer_ids: Array.from(event.target.selectedOptions, option => option.value) })}>{(data.lecturers || []).map(row => <option key={row.id} value={row.id}>{row.employee_number ? `${row.employee_number} — ` : ''}{row.full_name}</option>)}</select></Field>
          {error && <div className="alert error">{error}</div>}
          <button className="primary full" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan penugasan'} <span>→</span></button>
        </form>
      </section>

      <section className="panel-card list-card">
        <div className="panel-head"><div><span className="eyebrow">DAFTAR PENUGASAN</span><h3>Pengampu terdaftar</h3></div><span className="count-pill">{rows.length}</span></div>
        <DataTable columns={[
          { key: 'academic_year', label: 'Tahun akademik' }, { key: 'course_code', label: 'Kode mata kuliah' },
          { key: 'course_name', label: 'Mata kuliah' }, { key: 'class_code', label: 'Kelas' },
          { key: 'lecturers', label: 'Dosen pengampu' }, { key: 'duration_slots', label: 'Slot' },
        ]} rows={rows} onDelete={row => onDelete('assignments', row.id)}
          onDeleteSelected={selectedRows => onDeleteSelected('assignments', selectedRows)} emptyMessage="Belum ada pengampu."/>
      </section>
    </div>
  </>;
}
