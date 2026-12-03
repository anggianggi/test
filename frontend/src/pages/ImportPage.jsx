import { useState } from 'react';
import * as XLSX from 'xlsx';
import PageHeader from '../components/PageHeader.jsx';
import { importTemplates } from '../config/importTemplates.js';

export default function ImportPage({ onImport }) {
  const [entity, setEntity] = useState('lecturers');
  const [status, setStatus] = useState('');
  const template = importTemplates[entity];

  async function readFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setStatus('Membaca file…');
    try {
      const workbook = XLSX.read(await file.arrayBuffer(), { type: 'array' });
      const rows = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]], { defval: '' });
      if (!rows.length) throw new Error('Sheet pertama kosong.');
      const result = await onImport(entity, rows);
      setStatus(`Berhasil mengimpor ${result.inserted} baris.`);
    } catch (error) { setStatus(error.message); }
    finally { event.target.value = ''; }
  }

  function downloadTemplate() {
    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.json_to_sheet(template.sample, { header: template.headers });
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Data');
    XLSX.writeFile(workbook, `template_${entity}.xlsx`);
  }

  return <>
    <PageHeader title="Import data dari Excel" description="Unggah file .xlsx atau .xls menggunakan template yang disediakan."/>
    <div className="import-layout">
      <section className="panel-card import-card">
        <div className="panel-head"><div><span className="eyebrow">BULK DATA ENTRY</span><h3>Unggah spreadsheet</h3></div><span className="panel-symbol">⇧</span></div>
        <label>Jenis data<select value={entity} onChange={event => { setEntity(event.target.value); setStatus(''); }}>{Object.entries(importTemplates).map(([key, item]) => <option key={key} value={key}>{item.label}</option>)}</select></label>
        <div className="dropzone"><div className="upload-symbol">↑</div><b>Pilih file Excel untuk diunggah</b><p>Format .xlsx / .xls · Maksimal 2.000 baris per file</p><label className="file-button">Pilih file<input type="file" accept=".xlsx,.xls" onChange={readFile}/></label></div>
        {status && <div className={`alert ${status.startsWith('Berhasil') ? 'success' : 'notice'}`}>{status}</div>}
        <button className="secondary full" onClick={downloadTemplate}>↓ Unduh template {template.label}</button>
      </section>
      <section className="panel-card">
        <span className="eyebrow">PANDUAN KOLOM</span><h3>Kolom template {template.label}</h3>
        <div className="column-list">{template.headers.map((header, index) => <div key={header}><span>{String(index + 1).padStart(2, '0')}</span><code>{header}</code><b>{template.required.includes(header) ? 'Wajib' : 'Opsional'}</b></div>)}</div>
        <div className="tip-box"><b>Tips sebelum impor</b><p>{entity === 'rooms' ? 'Satu baris mewakili satu ruang. Gedung akan dibuat atau diperbarui menggunakan building_code; room_type harus THEORY, LAB, atau COMBINED.' : 'Gunakan satu sheet, pertahankan nama header, dan pastikan kode relasi sudah terdaftar.'}</p></div>
      </section>
    </div>
  </>;
}
