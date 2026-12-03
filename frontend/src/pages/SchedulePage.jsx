import { useEffect, useMemo, useState } from 'react';
import Field from '../components/Field.jsx';
import PageHeader from '../components/PageHeader.jsx';
import TableControls from '../components/TableControls.jsx';

const weekdays = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
const emptyPlacement = { day_of_week: '1', start_slot: '', duration_slots: 1 };

/** Penyusun jadwal manual yang membaca daftar timeslot dari server. */
export default function SchedulePage({ data, api, user, refreshData }) {
  const [runId, setRunId] = useState('');
  const [entries, setEntries] = useState([]);
  const [termId, setTermId] = useState('');
  const [studyProgramId, setStudyProgramId] = useState('');
  const [runName, setRunName] = useState('Jadwal perkuliahan');
  const [form, setForm] = useState(emptyPlacement);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [calendarQuery, setCalendarQuery] = useState('');
  const [calendarPage, setCalendarPage] = useState(1);
  const [calendarPageSize, setCalendarPageSize] = useState(10);

  const globalAdmin = user?.roles?.some(role => ['SUPER_ADMIN', 'DEPARTMENT_ADMIN'].includes(role));
  const selectedRun = (data.runs || []).find(run => run.id === runId);
  const assignments = (data.assignments || []).filter(row =>
    (!selectedRun || row.academic_term_id === selectedRun.academic_term_id)
    && (!selectedRun?.study_program_id || row.study_program_id === selectedRun.study_program_id));
  const daySlots = (data.timeSlots || []).filter(slot => Number(slot.day_of_week) === Number(form.day_of_week));
  const teachingSlots = daySlots.filter(slot => slot.teaching);
  const calendarSlotNumbers = useMemo(
    () => [...new Set((data.timeSlots || []).map(slot => Number(slot.slot_number)))].sort((a, b) => a - b),
    [data.timeSlots],
  );
  const normalizedCalendarQuery = calendarQuery.trim().toLocaleLowerCase('id-ID');
  const calendarEntries = useMemo(() => {
    if (!normalizedCalendarQuery) return entries;
    return entries.filter(entry => [
      entry.course_code, entry.course_name, entry.class_code, entry.room_code,
      entry.building_name, entry.lecturers, entry.starts_at, entry.ends_at,
    ].join(' ').toLocaleLowerCase('id-ID').includes(normalizedCalendarQuery));
  }, [entries, normalizedCalendarQuery]);
  const filteredCalendarSlots = calendarSlotNumbers.filter(slotNumber => {
    if (!normalizedCalendarQuery || String(slotNumber).includes(normalizedCalendarQuery)) return true;
    const matchingTime = (data.timeSlots || []).some(slot => Number(slot.slot_number) === slotNumber
      && `${slot.starts_at} ${slot.ends_at}`.toLocaleLowerCase('id-ID').includes(normalizedCalendarQuery));
    return matchingTime || calendarEntries.some(entry => Number(entry.start_slot) === slotNumber);
  });
  const totalCalendarPages = Math.max(1, Math.ceil(filteredCalendarSlots.length / calendarPageSize));
  const currentCalendarPage = Math.min(calendarPage, totalCalendarPages);
  const calendarStartIndex = filteredCalendarSlots.length ? (currentCalendarPage - 1) * calendarPageSize : 0;
  const visibleCalendarSlots = filteredCalendarSlots.slice(calendarStartIndex, calendarStartIndex + calendarPageSize);

  useEffect(() => {
    let cancelled = false;
    async function loadEntries() {
      if (!runId) { setEntries([]); return; }
      try {
        const result = await api(`/api/schedule-runs/${runId}/entries`);
        if (!cancelled) setEntries(result);
      } catch (error) { if (!cancelled) setMessage(error.message); }
    }
    loadEntries();
    return () => { cancelled = true; };
  }, [api, runId]);

  async function createSchedule(event) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      const body = { academic_term_id: termId, run_name: runName };
      if (globalAdmin && studyProgramId) body.study_program_id = studyProgramId;
      const run = await api('/api/schedule-runs', { method: 'POST', body: JSON.stringify(body) });
      setRunId(run.id);
      await refreshData();
      setMessage('Jadwal baru berhasil dibuat.');
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }

  async function saveEntry(event) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      await api(`/api/schedule-runs/${runId}/entries`, {
        method: 'POST',
        body: JSON.stringify({ ...form, day_of_week: Number(form.day_of_week), start_slot: Number(form.start_slot), duration_slots: Number(form.duration_slots) }),
      });
      setEntries(await api(`/api/schedule-runs/${runId}/entries`));
      await refreshData();
      setMessage('Penempatan jadwal berhasil disimpan.');
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }

  async function validateSchedule() {
    try {
      const result = await api(`/api/schedule-runs/${runId}/validate`, { method: 'POST', body: '{}' });
      setMessage(result.valid ? 'Validasi selesai: tidak ditemukan konflik.' : `Validasi menemukan ${result.errors?.length || 0} konflik.`);
    } catch (error) { setMessage(error.message); }
  }

  async function removeEntry(entry) {
    if (!window.confirm('Hapus penempatan ini dari jadwal?')) return;
    try {
      await api(`/api/entries/${entry.id}`, { method: 'DELETE' });
      setEntries(await api(`/api/schedule-runs/${runId}/entries`));
    } catch (error) { setMessage(error.message); }
  }

  return <>
    <PageHeader title="Jadwal perkuliahan" description="Susun jadwal menggunakan timeslot yang sudah dikonfigurasi dan validasi konflik." badge={`${data.runs?.length || 0} jadwal`}/>
    <div className="schedule-toolbar panel-card">
      <Field label="Pilih jadwal tersimpan"><select value={runId} onChange={event => setRunId(event.target.value)}><option value="">Buat jadwal baru…</option>{(data.runs || []).map(run => <option key={run.id} value={run.id}>{run.run_name} · {run.program_code ? `${run.program_code} · ` : ''}{run.academic_year} {run.semester}</option>)}</select></Field>
      {selectedRun && <div className="schedule-summary"><span className="status-pill">{selectedRun.status}</span><span>{entries.length} jadwal terisi</span><button className="secondary" onClick={validateSchedule}>✓ Validasi jadwal</button></div>}
    </div>
    {message && <div className="alert notice">{message}<button onClick={() => setMessage('')}>×</button></div>}

    <div className="schedule-layout">
      <section className="panel-card">
        <div className="panel-head"><div><span className="eyebrow">PENYUSUN JADWAL</span><h3>{selectedRun ? 'Tempatkan pengampu' : 'Buat jadwal baru'}</h3></div><span className="panel-symbol">＋</span></div>
        {!selectedRun ? (
          <form className="data-form" onSubmit={createSchedule}>
            <Field label="Periode akademik"><select required value={termId} onChange={event => setTermId(event.target.value)}><option value="">Pilih periode…</option>{(data.terms || []).map(term => <option key={term.id} value={term.id}>{term.academic_year} · {term.semester}</option>)}</select></Field>
            {globalAdmin && <Field label="Program studi (opsional)"><select value={studyProgramId} onChange={event => setStudyProgramId(event.target.value)}><option value="">Semua program studi</option>{(data.programs || []).map(program => <option key={program.id} value={program.id}>{program.code} — {program.name}</option>)}</select></Field>}
            <Field label="Nama jadwal"><input required value={runName} onChange={event => setRunName(event.target.value)}/></Field>
            <button className="primary" disabled={busy}>Buat jadwal manual →</button>
          </form>
        ) : (
          <form className="data-form" onSubmit={saveEntry}>
            <Field label="Pengampu"><select required value={form.teaching_assignment_id || ''} onChange={event => { const assignment = assignments.find(row => row.id === event.target.value); setForm({ ...form, teaching_assignment_id: event.target.value, duration_slots: assignment?.duration_slots || 1 }); }}><option value="">Pilih mata kuliah / kelas…</option>{assignments.map(row => <option key={row.id} value={row.id}>{row.course_code} · {row.class_code} — {row.course_name}</option>)}</select></Field>
            <Field label="Ruang"><select required value={form.room_id || ''} onChange={event => setForm({ ...form, room_id: event.target.value })}><option value="">Pilih ruang…</option>{(data.rooms || []).map(room => <option key={room.id} value={room.id}>{room.code} · {room.building_name} ({room.capacity} kursi)</option>)}</select></Field>
            <Field label="Hari"><select value={form.day_of_week} onChange={event => { const nextDay = event.target.value; const firstSlot = (data.timeSlots || []).find(slot => Number(slot.day_of_week) === Number(nextDay) && slot.teaching); setForm({ ...form, day_of_week: nextDay, start_slot: firstSlot ? String(firstSlot.slot_number) : '' }); }}>{weekdays.map((day, index) => <option key={day} value={index + 1}>{day}</option>)}</select></Field>
            <Field label="Mulai pada timeslot"><select required value={form.start_slot} onChange={event => setForm({ ...form, start_slot: event.target.value })}><option value="">Pilih timeslot…</option>{teachingSlots.map(slot => <option key={slot.id} value={slot.slot_number}>Slot {slot.slot_number} · {slot.starts_at.slice(0, 5)}–{slot.ends_at.slice(0, 5)}</option>)}</select></Field>
            <Field label="Durasi (slot berurutan)"><input required type="number" min="1" max="12" value={form.duration_slots} onChange={event => setForm({ ...form, duration_slots: event.target.value })}/></Field>
            {!teachingSlots.length && <div className="tip-box">Belum ada timeslot mengajar untuk hari ini. Admin dapat mengaturnya pada menu Timeslot.</div>}
            <button className="primary" disabled={busy || !teachingSlots.length}>Simpan ke jadwal →</button>
          </form>
        )}
      </section>

      <section className="panel-card">
        <div className="panel-head"><div><span className="eyebrow">STATUS PENJADWALAN</span><h3>Ringkasan</h3></div><span className="panel-symbol">◷</span></div>
        <div className="schedule-metrics"><div><b>{entries.length}</b><span>Kelas terjadwal</span></div><div><b>{Math.max(0, assignments.length - entries.length)}</b><span>Belum dijadwalkan</span></div><div><b>{data.rooms?.length || 0}</b><span>Ruang tersedia</span></div></div>
      </section>
    </div>

    <section className="panel-card calendar-card">
      <div className="panel-head"><div><span className="eyebrow">TAMPILAN MINGGUAN</span><h3>{selectedRun?.run_name || 'Kalender jadwal'}</h3></div><span className="count-pill">Senin – Minggu</span></div>
      <TableControls query={calendarQuery} onQueryChange={value => { setCalendarQuery(value); setCalendarPage(1); }}
        pageSize={calendarPageSize} onPageSizeChange={value => { setCalendarPageSize(value); setCalendarPage(1); }}
        firstVisible={filteredCalendarSlots.length ? calendarStartIndex + 1 : 0}
        lastVisible={Math.min(calendarStartIndex + calendarPageSize, filteredCalendarSlots.length)}
        totalRows={filteredCalendarSlots.length} currentPage={currentCalendarPage} totalPages={totalCalendarPages}
        onPageChange={setCalendarPage}/>
      <div className="calendar-wrap"><table className="calendar"><thead><tr><th>Slot</th>{weekdays.map(day => <th key={day}>{day}</th>)}</tr></thead>
        <tbody>{visibleCalendarSlots.map(slotNumber => <tr key={slotNumber}><th>{slotNumber}</th>{weekdays.map((day, dayIndex) => {
          const dayNumber = dayIndex + 1;
          const slot = (data.timeSlots || []).find(row => Number(row.day_of_week) === dayNumber && Number(row.slot_number) === slotNumber);
          const entry = calendarEntries.find(row => Number(row.day_of_week) === dayNumber && Number(row.start_slot) === slotNumber);
          return <td key={day}>{entry
            ? <div className="calendar-entry"><b>{entry.course_name}</b><span>{entry.class_code} · {entry.room_code}</span><span>{entry.starts_at?.slice(0, 5)}–{entry.ends_at?.slice(0, 5)}</span><button className="text-action" onClick={() => removeEntry(entry)}>Hapus</button></div>
            : slot && <span className="slot-time">{slot.starts_at.slice(0, 5)}–{slot.ends_at.slice(0, 5)}{!slot.teaching && ' · Istirahat'}</span>}</td>;
        })}</tr>)}</tbody>
      </table></div>
      {filteredCalendarSlots.length === 0 && <div className="empty-state"><b>{normalizedCalendarQuery ? 'Tidak ada slot atau jadwal yang cocok dengan pencarian.' : 'Belum ada timeslot untuk ditampilkan.'}</b></div>}
    </section>
  </>;
}
