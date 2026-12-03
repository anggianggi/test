/** Header dan contoh baris untuk template Excel tiap jenis data. */
export const importTemplates = {
  buildings: {
    label: 'Gedung',
    headers: ['code', 'name'],
    required: ['code', 'name'],
    sample: [{ code: 'GED-A', name: 'Gedung A' }],
  },
  departments: {
    label: 'Jurusan',
    headers: ['code', 'name'],
    required: ['code', 'name'],
    sample: [{ code: 'TIK', name: 'Teknik Informatika dan Komputer' }],
  },
  programs: {
    label: 'Program Studi',
    headers: ['department_code', 'code', 'name'],
    required: ['department_code', 'code', 'name'],
    sample: [{ department_code: 'TIK', code: 'D4-TI', name: 'Sarjana Terapan Teknik Informatika' }],
  },
  lecturers: {
    label: 'Dosen',
    headers: ['employee_number', 'full_name', 'email', 'max_weekly_sks'],
    required: ['employee_number', 'full_name'],
    sample: [{ employee_number: '19800101', full_name: 'Nama Dosen', email: 'dosen@kampus.ac.id', max_weekly_sks: 12 }],
  },
  courses: {
    label: 'Mata Kuliah',
    headers: ['code', 'name', 'theory_sks', 'practical_sks', 'course_type'],
    required: ['code', 'name'],
    sample: [{ code: 'IF101', name: 'Algoritma dan Pemrograman', theory_sks: 2, practical_sks: 1, course_type: 'COMBINED' }],
  },
  classes: {
    label: 'Kelas',
    headers: ['program_code', 'code', 'cohort_year', 'semester_number', 'student_count'],
    required: ['program_code', 'code'],
    sample: [{ program_code: 'D4-TI', code: 'TI-2A', cohort_year: 2026, semester_number: 2, student_count: 28 }],
  },
  rooms: {
    label: 'Ruang Kuliah',
    headers: ['building_code', 'building_name', 'code', 'capacity', 'room_type'],
    required: ['building_code', 'building_name', 'code', 'capacity'],
    sample: [{ building_code: 'GED-A', building_name: 'Gedung A', code: 'A-201', capacity: 40, room_type: 'THEORY' }],
  },
  curricula: {
    label: 'Kurikulum',
    headers: ['program_code', 'code', 'name', 'year'],
    required: ['program_code', 'code', 'name'],
    sample: [{ program_code: 'D4-TI', code: 'K2026', name: 'Kurikulum 2026', year: 2026 }],
  },
};
