import { useState } from 'react';
import DataTable from '../components/DataTable.jsx';
import Field from '../components/Field.jsx';
import PageHeader from '../components/PageHeader.jsx';

const emptyForm = { full_name: '', email: '', password: '', study_program_id: '' };

export default function ProgramAdminsPage({ data, api, refreshData, onDelete, onDeleteSelected }) {
  const [form, setForm] = useState(emptyForm);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function createAccount(event) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      await api('/api/program-admins', { method: 'POST', body: JSON.stringify(form) });
      setForm(emptyForm);
      setMessage('Akun admin program studi berhasil dibuat dan dapat langsung digunakan untuk login.');
      await refreshData();
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }

  async function toggleActive(row) {
    try {
      await api(`/api/program-admins/${row.id}`, { method: 'PUT', body: JSON.stringify({ active: !row.active }) });
      setMessage(row.active ? 'Akun dinonaktifkan.' : 'Akun diaktifkan kembali.');
      await refreshData();
    } catch (error) { setMessage(error.message); }
  }

  return <>
    <PageHeader title="Akun admin program studi" description="Buat akun login yang hanya dapat mengelola jadwal program studi yang dipilih." badge={`${data.programAdmins?.length || 0} akun`}/>
    {message && <div className="alert notice">{message}<button onClick={() => setMessage('')}>×</button></div>}
    <div className="master-layout">
      <section className="panel-card form-card">
        <div className="panel-head"><div><span className="eyebrow">AKSES PROGRAM STUDI</span><h3>Buat akun admin prodi</h3></div><span className="panel-symbol">♙</span></div>
        <form className="data-form" onSubmit={createAccount}>
          <Field label="Nama lengkap"><input required value={form.full_name} onChange={event => setForm({ ...form, full_name: event.target.value })}/></Field>
          <Field label="Email login"><input required type="email" value={form.email} onChange={event => setForm({ ...form, email: event.target.value })}/></Field>
          <Field label="Program studi"><select required value={form.study_program_id} onChange={event => setForm({ ...form, study_program_id: event.target.value })}><option value="">Pilih prodi…</option>{(data.programs || []).map(program => <option key={program.id} value={program.id}>{program.code} — {program.name}</option>)}</select></Field>
          <Field label="Password awal (minimal 12 karakter)"><input required minLength="12" type="password" autoComplete="new-password" value={form.password} onChange={event => setForm({ ...form, password: event.target.value })}/></Field>
          <button className="primary full" disabled={busy}>{busy ? 'Membuat akun…' : 'Buat akun login →'}</button>
        </form>
      </section>
      <section className="panel-card list-card">
        <div className="panel-head"><div><span className="eyebrow">PENGGUNA TERDAFTAR</span><h3>Admin per program studi</h3></div><span className="count-pill">{data.programAdmins?.length || 0}</span></div>
        <DataTable columns={[
          { key: 'full_name', label: 'Nama' }, { key: 'email', label: 'Email' },
          { key: 'program_name', label: 'Program studi' },
          { key: 'active', label: 'Status', render: row => row.active ? 'Aktif' : 'Nonaktif' },
        ]} rows={data.programAdmins || []} onEdit={toggleActive} editLabel={row => row.active ? 'Nonaktifkan' : 'Aktifkan'}
          onDelete={row => onDelete('program-admins', row.id)} onDeleteSelected={rows => onDeleteSelected('program-admins', rows)}
          deleteLabel="Cabut akses" emptyMessage="Belum ada admin program studi."/>
        <div className="tip-box"><b>Kontrol akses</b><p>Admin prodi hanya dapat melihat dan mengubah jadwal yang terikat pada prodinya. Menonaktifkan akun akan menolak login berikutnya.</p></div>
      </section>
    </div>
  </>;
}
