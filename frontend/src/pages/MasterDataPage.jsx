import { useState } from 'react';
import DataTable from '../components/DataTable.jsx';
import Field from '../components/Field.jsx';
import PageHeader from '../components/PageHeader.jsx';
import BulkDeleteButton from '../components/BulkDeleteButton.jsx';
import { getMasterDataConfig } from '../config/masterData.js';

/** Formulir dan daftar untuk data jurusan, prodi, dosen, mata kuliah, kelas, periode, dan kurikulum. */
export default function MasterDataPage({ entity, data, onSave, onDelete, onDeleteAll, onDeleteSelected, showHeader = true }) {
  const config = getMasterDataConfig(entity, data);
  const rows = data[entity] || [];
  const [form, setForm] = useState({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const isEditing = Boolean(form._editId);

  function editRow(row) {
    setForm({ ...row, _editId: row.id });
    setError('');
  }

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const { _editId, ...values } = form;
      await onSave(entity, values, _editId);
      setForm({});
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setBusy(false);
    }
  }

  async function deleteAll() {
    setBulkDeleting(true);
    try {
      const deleted = await onDeleteAll(entity, rows.length);
      if (deleted) setForm({});
    }
    finally { setBulkDeleting(false); }
  }

  const columns = config.columns.map(([key, label]) => ({
    key,
    label,
    render: row => key === 'active'
      ? <span className="status-pill">{row.active ? 'Aktif' : 'Nonaktif'}</span>
      : row[key] ?? '—',
  }));

  return <>
    {showHeader && <PageHeader title={config.title} description={config.description} badge={`${rows.length} data`} />}
    <div className="master-layout">
      <section className="panel-card form-card">
        <div className="panel-head"><div><span className="eyebrow">{isEditing ? 'UBAH DATA' : 'TAMBAH DATA'}</span><h3>{isEditing ? 'Edit data' : 'Input manual'}</h3></div><span className="panel-symbol">＋</span></div>
        <form className="data-form" onSubmit={submit}>
          {config.fields.map(([key, label, type, required, options]) => (
            <Field key={key} label={label}>
              {type === 'select' ? (
                <select required={required} value={form[key] ?? ''} onChange={event => setForm({ ...form, [key]: event.target.value })}>
                  <option value="">Pilih…</option>
                  {(options || []).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
                </select>
              ) : (
                <input type={type} required={required} min={type === 'number' ? 0 : undefined}
                  step={key === 'max_weekly_sks' ? '0.5' : '1'} value={form[key] ?? ''}
                  onChange={event => setForm({ ...form, [key]: type === 'number' ? (event.target.value === '' ? '' : Number(event.target.value)) : event.target.value })}
                  placeholder={label}/>
              )}
            </Field>
          ))}
          {error && <div className="alert error">{error}</div>}
          <button className="primary full" disabled={busy}>{busy ? 'Menyimpan…' : isEditing ? 'Simpan perubahan' : 'Simpan data'} <span>→</span></button>
          {isEditing && <button type="button" className="secondary full" onClick={() => setForm({})}>Batal edit</button>}
        </form>
      </section>

      <section className="panel-card list-card">
        <div className="panel-head"><div><span className="eyebrow">MASTER DATA</span><h3>Data terdaftar</h3></div><div className="panel-head-actions"><span className="count-pill">{rows.length}</span><BulkDeleteButton count={rows.length} busy={bulkDeleting} onClick={deleteAll}/></div></div>
        <DataTable columns={columns} rows={rows} onEdit={editRow} onDelete={row => onDelete(entity, row.id)}
          onDeleteSelected={selectedRows => onDeleteSelected(entity, selectedRows)}
          emptyMessage="Belum ada data. Tambahkan melalui formulir atau Import Excel."/>
      </section>
    </div>
  </>;
}
