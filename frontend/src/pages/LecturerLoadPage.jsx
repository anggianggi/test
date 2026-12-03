import { useEffect, useMemo, useState } from 'react';
import DataTable from '../components/DataTable.jsx';
import Field from '../components/Field.jsx';
import PageHeader from '../components/PageHeader.jsx';

const weekdays = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
const formatSks = value => Number(value || 0).toLocaleString('id-ID', { maximumFractionDigits: 2 });

export default function LecturerLoadPage({ data, api }) {
  const [runId, setRunId] = useState('');
  const [report, setReport] = useState(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const runs = data.runs || [];

  useEffect(() => {
    if (!runId && runs.length) setRunId(runs[0].id);
  }, [runId, runs]);

  useEffect(() => {
    let cancelled = false;
    if (!runId) { setReport(null); return undefined; }
    setBusy(true);
    setMessage('');
    api(`/api/reports/lecturer-load?schedule_run_id=${encodeURIComponent(runId)}`)
      .then(result => { if (!cancelled) setReport(result); })
      .catch(error => { if (!cancelled) { setReport(null); setMessage(error.message); } })
      .finally(() => { if (!cancelled) setBusy(false); });
    return () => { cancelled = true; };
  }, [api, runId]);

  const summary = useMemo(() => (report?.lecturers || []).map(row => ({
    ...row,
    scheduled_sks: formatSks(row.scheduled_sks),
    max_weekly_sks: row.max_weekly_sks == null ? '—' : formatSks(row.max_weekly_sks),
    status: row.max_weekly_sks == null ? '—' : Number(row.scheduled_sks) > Number(row.max_weekly_sks) ? 'Melebihi batas' : 'Dalam batas',
  })), [report]);

  const totalLoad = (report?.lecturers || []).reduce((total, row) => total + Number(row.scheduled_sks || 0), 0);
  const lecturersWithClasses = (report?.lecturers || []).filter(row => Number(row.scheduled_courses) > 0).length;

  return <>
    <PageHeader title="Rekap beban SKS dosen" description="Hitung SKS dari pengampu yang sudah ditempatkan pada satu versi jadwal." badge={report?.run?.run_name || 'Pilih jadwal'}/>
    <section className="panel-card report-toolbar lecturer-toolbar">
      <Field label="Versi jadwal"><select value={runId} onChange={event => setRunId(event.target.value)}><option value="">Pilih jadwal…</option>{runs.map(run => <option key={run.id} value={run.id}>{run.run_name} · {run.academic_year} {run.semester}{run.program_code ? ` · ${run.program_code}` : ''}</option>)}</select></Field>
      {report?.run && <div className="report-run-meta"><b>{report.run.academic_year} · {report.run.semester}</b><span>{report.run.program_name || 'Semua program studi'}</span></div>}
    </section>
    {message && <div className="alert error">{message}</div>}
    {busy && <div className="panel-card report-empty">Menghitung rekap SKS…</div>}
    {!busy && !runId && <div className="panel-card report-empty">Belum ada jadwal. Buat jadwal terlebih dahulu pada menu Jadwal Kuliah.</div>}
    {report && <>
      <div className="report-metrics">
        <div className="panel-card"><span>Dosen dengan jadwal</span><b>{lecturersWithClasses}</b></div>
        <div className="panel-card"><span>Total beban SKS dosen</span><b>{formatSks(totalLoad)}</b></div>
        <div className="panel-card"><span>Penempatan jadwal</span><b>{report.run.entry_count || 0}</b></div>
      </div>
      <section className="panel-card report-card">
        <div className="panel-head"><div><span className="eyebrow">RINGKASAN PER DOSEN</span><h3>Total SKS pada jadwal terpilih</h3></div></div>
        <DataTable columns={[
          { key: 'full_name', label: 'Nama dosen' }, { key: 'employee_number', label: 'NIP / ID' },
          { key: 'scheduled_courses', label: 'Pengampu terjadwal' }, { key: 'scheduled_sks', label: 'SKS terjadwal' },
          { key: 'max_weekly_sks', label: 'Batas SKS/minggu' }, { key: 'status', label: 'Status' },
        ]} rows={summary} emptyMessage="Belum ada dosen yang memiliki jadwal pada versi ini."/>
      </section>
      <section className="panel-card report-card">
        <div className="panel-head"><div><span className="eyebrow">RINCIAN PENEMPATAN</span><h3>Kelas yang membentuk beban SKS</h3></div></div>
        <DataTable columns={[
          { key: 'full_name', label: 'Dosen' }, { key: 'course_code', label: 'Kode MK' },
          { key: 'course_name', label: 'Mata kuliah' }, { key: 'class_code', label: 'Kelas' },
          { key: 'program_code', label: 'Prodi' },
          { key: 'day_of_week', label: 'Hari', render: row => weekdays[Number(row.day_of_week) - 1] || row.day_of_week },
          { key: 'starts_at', label: 'Waktu', render: row => `${row.starts_at?.slice(0, 5) || '—'}–${row.ends_at?.slice(0, 5) || '—'}` },
          { key: 'scheduled_sks', label: 'SKS', render: row => formatSks(row.scheduled_sks) },
        ]} rows={report.details || []} emptyMessage="Tidak ada rincian penempatan pada jadwal ini."/>
      </section>
      <div className="tip-box report-note"><b>Cara hitung</b><p>SKS memakai nilai SKS pada pengampu; bila kosong, sistem menjumlahkan SKS teori dan praktik mata kuliah. Pada team teaching, SKS penuh dihitung untuk setiap dosen karena pembagian porsi dosen belum disimpan di data.</p></div>
    </>}
  </>;
}
