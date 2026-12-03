import { useEffect, useMemo, useState } from 'react';
import Field from '../components/Field.jsx';
import PageHeader from '../components/PageHeader.jsx';
import TableControls from '../components/TableControls.jsx';

const weekdays = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];

/** Kalender okupansi untuk satu kelas atau satu ruang kuliah. */
export default function OccupancyPage({ mode, data, api }) {
  const byClass = mode === 'class';
  const [runId, setRunId] = useState('');
  const [entityId, setEntityId] = useState('');
  const [occupancy, setOccupancy] = useState(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [calendarQuery, setCalendarQuery] = useState('');
  const [calendarPage, setCalendarPage] = useState(1);
  const [calendarPageSize, setCalendarPageSize] = useState(10);
  const title = byClass ? 'Visualisasi kelas' : 'Visualisasi ruangan';
  const items = byClass ? data.classes || [] : data.rooms || [];
  const runs = data.runs || [];
  const selectedItem = items.find(row => row.id === entityId);

  useEffect(() => {
    if (!runId && runs.length) setRunId(runs[0].id);
  }, [runId, runs]);

  useEffect(() => {
    setEntityId('');
  }, [runId]);

  useEffect(() => {
    setCalendarQuery('');
    setCalendarPage(1);
  }, [entityId, runId]);

  useEffect(() => {
    let cancelled = false;
    if (!runId) { setOccupancy(null); return undefined; }
    setBusy(true);
    setMessage('');
    api(`/api/reports/occupancy?schedule_run_id=${encodeURIComponent(runId)}`)
      .then(result => { if (!cancelled) setOccupancy(result); })
      .catch(error => { if (!cancelled) { setOccupancy(null); setMessage(error.message); } })
      .finally(() => { if (!cancelled) setBusy(false); });
    return () => { cancelled = true; };
  }, [api, runId]);

  const slotNumbers = useMemo(
    () => [...new Set((occupancy?.timeSlots || []).map(slot => Number(slot.slot_number)))].sort((a, b) => a - b),
    [occupancy],
  );
  const scheduledEntries = (occupancy?.entries || []).filter(entry => !entityId || String(byClass ? entry.class_id : entry.room_id) === String(entityId));
  const occupiedSlotCount = scheduledEntries.reduce((total, entry) => total + Number(entry.duration_slots), 0);
  const normalizedCalendarQuery = calendarQuery.trim().toLocaleLowerCase('id-ID');
  const matchingEntries = scheduledEntries.filter(entry => !normalizedCalendarQuery || [
    entry.course_code, entry.course_name, entry.class_code, entry.room_code,
    entry.building_name, entry.program_code, entry.lecturers, entry.starts_at, entry.ends_at,
  ].join(' ').toLocaleLowerCase('id-ID').includes(normalizedCalendarQuery));
  const filteredCalendarSlots = slotNumbers.filter(slotNumber => {
    if (!normalizedCalendarQuery || String(slotNumber).includes(normalizedCalendarQuery)) return true;
    const matchingTime = (occupancy?.timeSlots || []).some(slot => Number(slot.slot_number) === slotNumber
      && `${slot.starts_at} ${slot.ends_at}`.toLocaleLowerCase('id-ID').includes(normalizedCalendarQuery));
    const matchingOccupant = matchingEntries.some(entry => Number(entry.start_slot) <= slotNumber
      && Number(entry.start_slot) + Number(entry.duration_slots) > slotNumber);
    return matchingTime || matchingOccupant;
  });
  const totalCalendarPages = Math.max(1, Math.ceil(filteredCalendarSlots.length / calendarPageSize));
  const currentCalendarPage = Math.min(calendarPage, totalCalendarPages);
  const calendarStartIndex = filteredCalendarSlots.length ? (currentCalendarPage - 1) * calendarPageSize : 0;
  const visibleCalendarSlots = filteredCalendarSlots.slice(calendarStartIndex, calendarStartIndex + calendarPageSize);

  function getOccupants(dayNumber, slotNumber) {
    return matchingEntries.filter(entry => Number(entry.day_of_week) === dayNumber
      && slotNumber >= Number(entry.start_slot)
      && slotNumber < Number(entry.start_slot) + Number(entry.duration_slots));
  }

  return <>
    <PageHeader title={title} description={byClass ? 'Lihat mata kuliah dan ruang yang mengisi slot untuk kelas terpilih.' : 'Lihat kelas dan mata kuliah yang menggunakan ruang pada setiap slot.'} badge={occupancy?.run?.run_name || 'Pilih jadwal'}/>
    <section className="panel-card report-toolbar occupancy-toolbar">
      <Field label="Versi jadwal"><select value={runId} onChange={event => setRunId(event.target.value)}><option value="">Pilih jadwal…</option>{runs.map(run => <option key={run.id} value={run.id}>{run.run_name} · {run.academic_year} {run.semester}{run.program_code ? ` · ${run.program_code}` : ''}</option>)}</select></Field>
      <Field label={byClass ? 'Kelas' : 'Ruang kuliah'}><select value={entityId} onChange={event => setEntityId(event.target.value)}><option value="">{byClass ? 'Pilih kelas…' : 'Pilih ruang…'}</option>{items.map(item => <option key={item.id} value={item.id}>{byClass ? `${item.code} — ${item.program_name || item.program_code}` : `${item.code} — ${item.building_name}`}</option>)}</select></Field>
      {selectedItem && <div className="report-run-meta"><b>{selectedItem.code}</b><span>{byClass ? selectedItem.program_name : selectedItem.building_name}</span></div>}
    </section>
    {message && <div className="alert error">{message}</div>}
    {busy && <div className="panel-card report-empty">Memuat okupansi jadwal…</div>}
    {!busy && !runId && <div className="panel-card report-empty">Belum ada jadwal untuk divisualisasikan.</div>}
    {occupancy && <>
      <div className="occupancy-summary panel-card">
        <div><span>Jadwal</span><b>{occupancy.run.run_name}</b></div>
        <div><span>Periode</span><b>{occupancy.run.academic_year} · {occupancy.run.semester}</b></div>
        <div><span>Slot terisi</span><b>{occupiedSlotCount}</b></div>
      </div>
      {!entityId && <div className="tip-box report-note">Pilih {byClass ? 'kelas' : 'ruang'} untuk menampilkan pengisian slot.</div>}
      {entityId && <section className="panel-card calendar-card occupancy-card">
        <div className="panel-head"><div><span className="eyebrow">KALENDER SLOT</span><h3>{byClass ? 'Jadwal kelas' : 'Penggunaan ruang'} · {selectedItem?.code}</h3></div><span className="count-pill">Senin – Minggu</span></div>
        <TableControls query={calendarQuery} onQueryChange={value => { setCalendarQuery(value); setCalendarPage(1); }}
          pageSize={calendarPageSize} onPageSizeChange={value => { setCalendarPageSize(value); setCalendarPage(1); }}
          firstVisible={filteredCalendarSlots.length ? calendarStartIndex + 1 : 0}
          lastVisible={Math.min(calendarStartIndex + calendarPageSize, filteredCalendarSlots.length)}
          totalRows={filteredCalendarSlots.length} currentPage={currentCalendarPage} totalPages={totalCalendarPages}
          onPageChange={setCalendarPage}/>
        {filteredCalendarSlots.length ? <div className="calendar-wrap"><table className="calendar occupancy-calendar">
          <thead><tr><th>Slot</th>{weekdays.map(day => <th key={day}>{day}</th>)}</tr></thead>
          <tbody>{visibleCalendarSlots.map(slotNumber => <tr key={slotNumber}><th>Slot {slotNumber}</th>{weekdays.map((day, dayIndex) => {
            const dayNumber = dayIndex + 1;
            const slot = (occupancy.timeSlots || []).find(row => Number(row.day_of_week) === dayNumber && Number(row.slot_number) === slotNumber);
            const occupants = getOccupants(dayNumber, slotNumber);
            return <td key={day} className={!slot ? 'closed-slot' : slot.teaching ? '' : 'break-slot'}>
              {slot && <span className="slot-time">{slot.starts_at.slice(0, 5)}–{slot.ends_at.slice(0, 5)}{!slot.teaching && ' · Istirahat'}</span>}
              {occupants.length ? occupants.map(entry => <div className="calendar-entry occupancy-entry" key={entry.id}>
                <b>{entry.course_code} · {entry.course_name}</b>
                <span>{byClass ? `${entry.room_code} · ${entry.building_name}` : `Kelas ${entry.class_code} · ${entry.program_code}`}</span>
                <span>{entry.lecturers || 'Dosen belum ditentukan'}</span>
                <span>{entry.starts_at?.slice(0, 5) || '—'}–{entry.ends_at?.slice(0, 5) || '—'}</span>
              </div>) : slot?.teaching ? <span className="empty-slot">Kosong</span> : null}
            </td>;
          })}</tr>)}</tbody>
        </table></div> : <div className="report-empty">{normalizedCalendarQuery ? 'Tidak ada slot atau jadwal yang cocok dengan pencarian.' : 'Belum ada timeslot. Atur timeslot terlebih dahulu.'}</div>}
      </section>}
    </>}
  </>;
}
