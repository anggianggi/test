import { useEffect, useState } from 'react';
import DataTable from '../components/DataTable.jsx';
import Field from '../components/Field.jsx';
import PageHeader from '../components/PageHeader.jsx';
import MasterDataPage from './MasterDataPage.jsx';

export default function CurriculumPage({ data, api, onSave, onDelete, onDeleteAll, onDeleteSelected }) {
  const [curriculumId, setCurriculumId] = useState('');
  const [courseId, setCourseId] = useState('');
  const [semester, setSemester] = useState('1');
  const [mappedCourses, setMappedCourses] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!curriculumId && data.curricula?.length) setCurriculumId(data.curricula[0].id);
  }, [curriculumId, data.curricula]);

  useEffect(() => {
    let cancelled = false;
    async function loadCourses() {
      if (!curriculumId) { setMappedCourses([]); return; }
      try {
        const rows = await api(`/api/curricula/${curriculumId}/courses`);
        if (!cancelled) setMappedCourses(rows);
      } catch (loadError) {
        if (!cancelled) setError(loadError.message);
      }
    }
    loadCourses();
    return () => { cancelled = true; };
  }, [api, curriculumId]);

  async function addCourse(event) {
    event.preventDefault();
    setError('');
    try {
      await api(`/api/curricula/${curriculumId}/courses`, {
        method: 'POST', body: JSON.stringify({ course_id: courseId, semester_number: Number(semester) }),
      });
      setCourseId('');
      setMappedCourses(await api(`/api/curricula/${curriculumId}/courses`));
    } catch (saveError) { setError(saveError.message); }
  }

  async function removeCourse(row) {
    if (!window.confirm('Hapus mata kuliah ini dari kurikulum?')) return;
    try {
      await api(`/api/curricula/${curriculumId}/courses/${row.course_id}`, { method: 'DELETE' });
      setMappedCourses(await api(`/api/curricula/${curriculumId}/courses`));
    } catch (removeError) { setError(removeError.message); }
  }

  async function removeSelectedCourses(rows) {
    const courseIds = rows.map(row => row.course_id).filter(Boolean);
    if (!courseIds.length || !curriculumId) return false;
    if (!window.confirm(`Hapus ${courseIds.length} mata kuliah terpilih dari kurikulum ini?`)) return false;
    try {
      await api(`/api/curricula/${curriculumId}/courses/selected`, {
        method: 'DELETE', body: JSON.stringify({ ids: courseIds }),
      });
      setMappedCourses(await api(`/api/curricula/${curriculumId}/courses`));
      return true;
    } catch (removeError) { setError(removeError.message); return false; }
  }

  return <>
    <PageHeader title="Pengaturan kurikulum" description="Buat kurikulum dan petakan mata kuliah ke semester." badge={`${data.curricula?.length || 0} kurikulum`}/>
    <MasterDataPage entity="curricula" data={data} onSave={onSave} onDelete={onDelete} onDeleteAll={onDeleteAll}
      onDeleteSelected={onDeleteSelected} showHeader={false}/>
    <section className="panel-card curriculum-map">
      <div className="panel-head"><div><span className="eyebrow">CURRICULUM MAPPING</span><h3>Pemetaan mata kuliah per semester</h3></div><span className="panel-symbol">◷</span></div>
      <div className="mapping-toolbar">
        <Field label="Pilih kurikulum"><select value={curriculumId} onChange={event => setCurriculumId(event.target.value)}><option value="">Pilih kurikulum…</option>{(data.curricula || []).map(row => <option key={row.id} value={row.id}>{row.code} — {row.name}</option>)}</select></Field>
        <form className="mapping-form" onSubmit={addCourse}>
          <Field label="Mata kuliah"><select required value={courseId} onChange={event => setCourseId(event.target.value)}><option value="">Pilih mata kuliah…</option>{(data.courses || []).map(row => <option key={row.id} value={row.id}>{row.code} — {row.name}</option>)}</select></Field>
          <Field label="Semester"><select value={semester} onChange={event => setSemester(event.target.value)}>{Array.from({ length: 16 }, (_, index) => <option key={index + 1} value={index + 1}>Semester {index + 1}</option>)}</select></Field>
          <button className="primary" disabled={!curriculumId}>Tambahkan mata kuliah</button>
        </form>
      </div>
      {error && <div className="alert error">{error}</div>}
      <DataTable columns={[
        { key: 'semester_number', label: 'Semester' }, { key: 'course_code', label: 'Kode' },
        { key: 'course_name', label: 'Nama mata kuliah' }, { key: 'theory_sks', label: 'SKS teori' },
        { key: 'practical_sks', label: 'SKS praktik' },
      ]} rows={mappedCourses} onDelete={removeCourse} onDeleteSelected={removeSelectedCourses} emptyMessage="Belum ada mata kuliah dipetakan."/>
    </section>
  </>;
}
