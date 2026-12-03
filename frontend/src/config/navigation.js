/** Daftar menu utama. Tambahkan item baru di sini lalu buat halamannya. */
export const navigation = [
  { id: 'overview', label: 'Ringkasan', icon: '◫' },
  { id: 'schedules', label: 'Jadwal Kuliah', icon: '▦' },
  { id: 'lecturer-load', label: 'Rekap SKS Dosen', icon: '∑' },
  { id: 'class-occupancy', label: 'Visualisasi Kelas', icon: '▥' },
  { id: 'room-occupancy', label: 'Visualisasi Ruangan', icon: '▣' },
  { id: 'rooms', label: 'Ruang Kuliah', icon: '▣' },
  { id: 'buildings', label: 'Gedung', icon: '⌂' },
  { id: 'departments', label: 'Jurusan', icon: '▦' },
  { id: 'programs', label: 'Program Studi', icon: '⌂' },
  { id: 'lecturers', label: 'Dosen', icon: '♙' },
  { id: 'courses', label: 'Mata Kuliah', icon: '▤' },
  { id: 'classes', label: 'Kelas', icon: '▥' },
  { id: 'curricula', label: 'Kurikulum', icon: '◷' },
  { id: 'terms', label: 'Periode Akademik', icon: '◫' },
  { id: 'time-slots', label: 'Timeslot', icon: '◷' },
  { id: 'assignments', label: 'Pengampu', icon: '⇄' },
  { id: 'import', label: 'Import Excel', icon: '⇧' },
  { id: 'program-admins', label: 'Admin Program Studi', icon: '♙' },
];

/** Endpoint untuk mengambil daftar data yang ditampilkan di dashboard. */
export const dataEndpoints = {
  departments: '/api/departments',
  programs: '/api/programs',
  lecturers: '/api/lecturers',
  courses: '/api/courses',
  classes: '/api/classes',
  curricula: '/api/curricula',
  terms: '/api/terms',
  assignments: '/api/assignments',
  rooms: '/api/rooms',
  buildings: '/api/buildings',
  timeSlots: '/api/time-slots',
  programAdmins: '/api/program-admins',
  runs: '/api/schedule-runs',
};
