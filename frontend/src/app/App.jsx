import { useCallback, useEffect, useMemo, useState } from 'react';
import AppLayout from '../components/AppLayout.jsx';
import { dataEndpoints } from '../config/navigation.js';
import AssignmentsPage from '../pages/AssignmentsPage.jsx';
import CurriculumPage from '../pages/CurriculumPage.jsx';
import DashboardPage from '../pages/DashboardPage.jsx';
import ImportPage from '../pages/ImportPage.jsx';
import LoginPage from '../pages/LoginPage.jsx';
import LecturerLoadPage from '../pages/LecturerLoadPage.jsx';
import MasterDataPage from '../pages/MasterDataPage.jsx';
import OccupancyPage from '../pages/OccupancyPage.jsx';
import ProgramAdminsPage from '../pages/ProgramAdminsPage.jsx';
import RoomsPage from '../pages/RoomsPage.jsx';
import SchedulePage from '../pages/SchedulePage.jsx';
import TimeSlotsPage from '../pages/TimeSlotsPage.jsx';
import { createApiClient, signIn } from '../services/api.js';

function readSavedUser() {
  try { return JSON.parse(sessionStorage.getItem('oss_user') || 'null'); }
  catch { return null; }
}

export default function App() {
  const [token, setToken] = useState(() => sessionStorage.getItem('oss_token') || '');
  const [user, setUser] = useState(readSavedUser);
  const [page, setPage] = useState('overview');
  const [data, setData] = useState({});
  const [form, setForm] = useState({});
  const [notice, setNotice] = useState('');
  const [loginError, setLoginError] = useState('');
  const [busy, setBusy] = useState(false);

  const logout = useCallback(() => {
    sessionStorage.removeItem('oss_token');
    sessionStorage.removeItem('oss_user');
    setToken('');
    setUser(null);
    setData({});
  }, []);

  const api = useMemo(() => createApiClient(token, logout), [token, logout]);

  const loadData = useCallback(async () => {
    const names = Object.keys(dataEndpoints);
    const values = await Promise.all(names.map(name => api(dataEndpoints[name]).catch(() => [])));
    setData(Object.fromEntries(names.map((name, index) => [name, Array.isArray(values[index]) ? values[index] : []])));
  }, [api]);

  useEffect(() => {
    if (token) loadData().catch(error => setNotice(error.message));
  }, [token, loadData]);

  async function handleLogin(email, password) {
    setBusy(true);
    setLoginError('');
    try {
      const result = await signIn(email, password);
      sessionStorage.setItem('oss_token', result.token);
      sessionStorage.setItem('oss_user', JSON.stringify(result.user));
      setToken(result.token);
      setUser(result.user);
      if (result.user.roles.includes('PROGRAM_ADMIN') || result.user.roles.includes('PROGRAM_HEAD')) setPage('schedules');
    } catch (error) { setLoginError(error.message); }
    finally { setBusy(false); }
  }

  async function saveData(entity, values, editId = null) {
    const endpoint = entity === 'assignments' ? '/api/assignments' : dataEndpoints[entity];
    if (!endpoint) throw new Error(`Modul data "${entity}" belum dikonfigurasi.`);

    const body = { ...values };
    delete body.id;
    if (entity === 'assignments') body.lecturer_ids = values.lecturer_ids || [];

    await api(editId ? `${endpoint}/${editId}` : endpoint, {
      method: editId ? 'PUT' : 'POST',
      body: JSON.stringify(body),
    });
    setForm({});
    setNotice(editId ? 'Data berhasil diperbarui.' : 'Data berhasil disimpan.');
    await loadData();
  }

  async function deleteData(entity, id) {
    if (!window.confirm('Hapus data ini?')) return;
    try {
      await api(`/api/${entity}/${id}`, { method: 'DELETE' });
      setNotice('Data berhasil dihapus.');
      await loadData();
    } catch (error) { setNotice(error.message); }
  }

  async function deleteAllData(entity, count) {
    if (!count) return;
    const labels = {
      departments: 'jurusan', buildings: 'gedung', programs: 'program studi', lecturers: 'dosen',
      courses: 'mata kuliah', classes: 'kelas', curricula: 'kurikulum', terms: 'periode akademik', rooms: 'ruang kuliah',
      'time-slots': 'timeslot',
    };
    const label = labels[entity] || 'data';
    if (!window.confirm(`Hapus semua ${count} data ${label}? Data yang masih dipakai oleh jadwal atau data lain akan membuat penghapusan ditolak.`)) return false;
    try {
      const result = await api(`/api/${entity}`, { method: 'DELETE' });
      setNotice(`${result.deletedCount} data ${label} berhasil dihapus.`);
      await loadData();
      return true;
    } catch (error) { setNotice(error.message); return false; }
  }

  async function deleteSelectedData(entity, rows) {
    const ids = rows.map(row => row.id).filter(Boolean);
    if (!ids.length) return false;
    if (!window.confirm(`Hapus ${ids.length} data yang dipilih? Tindakan ini tidak dapat dibatalkan.`)) return false;
    const endpoints = { programAdmins: '/api/program-admins', 'program-admins': '/api/program-admins', 'time-slots': '/api/time-slots' };
    const endpoint = endpoints[entity] || dataEndpoints[entity] || `/api/${entity}`;
    try {
      const result = await api(`${endpoint}/selected`, { method: 'DELETE', body: JSON.stringify({ ids }) });
      setNotice(`${result.deletedCount} data berhasil dihapus.`);
      await loadData();
      return true;
    } catch (error) { setNotice(error.message); return false; }
  }

  async function importData(entity, rows) {
    const result = await api(`/api/import/${entity}`, {
      method: 'POST', body: JSON.stringify({ rows }),
    });
    setNotice(`Import ${result.inserted} baris selesai.`);
    await loadData();
    return result;
  }

  function navigate(nextPage) {
    const scopedProgramAdmin = user?.roles?.some(role => ['PROGRAM_ADMIN', 'PROGRAM_HEAD'].includes(role))
      && !user?.roles?.some(role => ['SUPER_ADMIN', 'DEPARTMENT_ADMIN'].includes(role));
    if (scopedProgramAdmin && !['overview', 'schedules', 'lecturer-load', 'class-occupancy', 'room-occupancy'].includes(nextPage)) nextPage = 'schedules';
    setPage(nextPage);
    setForm({});
    setNotice('');
  }

  if (!token) return <LoginPage onLogin={handleLogin} busy={busy} error={loginError}/>;

  let pageContent;
  if (page === 'overview') pageContent = <DashboardPage data={data} onNavigate={navigate}/>;
  else if (page === 'curricula') pageContent = <CurriculumPage data={data} api={api} onSave={saveData} onDelete={deleteData} onDeleteAll={deleteAllData} onDeleteSelected={deleteSelectedData}/>;
  else if (page === 'assignments') pageContent = <AssignmentsPage data={data} form={form} setForm={setForm} onSave={saveData} onDelete={deleteData} onDeleteSelected={deleteSelectedData}/>;
  else if (page === 'schedules') pageContent = <SchedulePage data={data} api={api} user={user} refreshData={loadData}/>;
  else if (page === 'lecturer-load') pageContent = <LecturerLoadPage data={data} api={api}/>;
  else if (page === 'class-occupancy') pageContent = <OccupancyPage mode="class" data={data} api={api}/>;
  else if (page === 'room-occupancy') pageContent = <OccupancyPage mode="room" data={data} api={api}/>;
  else if (page === 'rooms') pageContent = <RoomsPage data={data} api={api} refreshData={loadData} onDelete={deleteData} onDeleteAll={deleteAllData} onDeleteSelected={deleteSelectedData}/>;
  else if (page === 'import') pageContent = <ImportPage onImport={importData}/>;
  else if (page === 'time-slots') pageContent = <TimeSlotsPage data={data} api={api} refreshData={loadData} onDelete={deleteData} onDeleteAll={deleteAllData} onDeleteSelected={deleteSelectedData}/>;
  else if (page === 'program-admins') pageContent = <ProgramAdminsPage data={data} api={api} refreshData={loadData} onDelete={deleteData} onDeleteSelected={deleteSelectedData}/>;
  else pageContent = <MasterDataPage entity={page} data={data} onSave={saveData} onDelete={deleteData} onDeleteAll={deleteAllData} onDeleteSelected={deleteSelectedData}/>;

  return (
    <AppLayout page={page} setPage={navigate} user={user} onLogout={logout}>
      {notice && <div className="alert notice">{notice}<button onClick={() => setNotice('')}>×</button></div>}
      {pageContent}
    </AppLayout>
  );
}
