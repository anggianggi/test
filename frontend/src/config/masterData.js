/** Field dan kolom tabel untuk tiap halaman data utama. */
export function getMasterDataConfig(entity, data) {
  const programOptions = (data.programs || []).map(row => [row.id, `${row.code} — ${row.name}`]);
  const departmentOptions = (data.departments || []).map(row => [row.id, `${row.code} — ${row.name}`]);
  const definitions = {
    departments: {
      title: 'Master jurusan', description: 'Kelola unit jurusan dalam satu basis data.',
      fields: [['code', 'Kode jurusan', 'text', true], ['name', 'Nama jurusan', 'text', true]],
      columns: [['code', 'Kode'], ['name', 'Nama jurusan'], ['active', 'Status']],
    },
    buildings: {
      title: 'Master gedung', description: 'Daftarkan gedung sebagai induk ruang kuliah.',
      fields: [['code', 'Kode gedung', 'text', true], ['name', 'Nama gedung', 'text', true]],
      columns: [['code', 'Kode'], ['name', 'Nama gedung'], ['active', 'Status']],
    },
    programs: {
      title: 'Master program studi', description: 'Daftarkan program studi di bawah jurusan terkait.',
      fields: [['department_id', 'Jurusan', 'select', true, departmentOptions], ['code', 'Kode prodi', 'text', true], ['name', 'Nama program studi', 'text', true]],
      columns: [['code', 'Kode'], ['name', 'Program studi'], ['department_name', 'Jurusan']],
    },
    lecturers: {
      title: 'Master dosen', description: 'Data dosen menjadi referensi penugasan pengampu.',
      fields: [['employee_number', 'NIP / ID dosen', 'text'], ['full_name', 'Nama lengkap', 'text', true], ['email', 'Email', 'email'], ['max_weekly_sks', 'Beban SKS maksimum/minggu', 'number']],
      columns: [['employee_number', 'NIP / ID'], ['full_name', 'Nama dosen'], ['email', 'Email'], ['max_weekly_sks', 'Maks. SKS']],
    },
    courses: {
      title: 'Master mata kuliah', description: 'Kelola mata kuliah dan komposisi SKS teori/praktik.',
      fields: [['code', 'Kode mata kuliah', 'text', true], ['name', 'Nama mata kuliah', 'text', true], ['theory_sks', 'SKS teori', 'number'], ['practical_sks', 'SKS praktik', 'number'], ['course_type', 'Jenis mata kuliah', 'select', true, [['THEORY', 'Teori'], ['LAB', 'Laboratorium'], ['COMBINED', 'Gabungan']]]],
      columns: [['code', 'Kode'], ['name', 'Mata kuliah'], ['theory_sks', 'Teori'], ['practical_sks', 'Praktik'], ['course_type', 'Jenis']],
    },
    classes: {
      title: 'Master kelas', description: 'Kelola kelas mahasiswa untuk penjadwalan.',
      fields: [['study_program_id', 'Program studi', 'select', true, programOptions], ['code', 'Kode kelas', 'text', true], ['cohort_year', 'Tahun masuk', 'number'], ['semester_number', 'Semester', 'number'], ['student_count', 'Jumlah mahasiswa', 'number']],
      columns: [['code', 'Kode kelas'], ['program_name', 'Program studi'], ['cohort_year', 'Angkatan'], ['semester_number', 'Semester'], ['student_count', 'Mahasiswa']],
    },
    terms: {
      title: 'Periode akademik', description: 'Kelola tahun akademik dan semester.',
      fields: [['academic_year', 'Tahun akademik', 'text', true], ['semester', 'Semester', 'select', true, [['GANJIL', 'Ganjil'], ['GENAP', 'Genap'], ['ANTARA', 'Antara']]], ['starts_on', 'Tanggal mulai', 'date'], ['ends_on', 'Tanggal selesai', 'date'], ['status', 'Status', 'select', true, [['DRAFT', 'Draft'], ['ACTIVE', 'Aktif'], ['CLOSED', 'Ditutup']]],],
      columns: [['academic_year', 'Tahun akademik'], ['semester', 'Semester'], ['starts_on', 'Mulai'], ['ends_on', 'Selesai'], ['status', 'Status']],
    },
    curricula: {
      title: 'Master kurikulum', description: 'Definisikan kurikulum per program studi dan tahun berlaku.',
      fields: [['study_program_id', 'Program studi', 'select', true, programOptions], ['code', 'Kode kurikulum', 'text', true], ['name', 'Nama kurikulum', 'text', true], ['year', 'Tahun kurikulum', 'number']],
      columns: [['code', 'Kode'], ['name', 'Nama kurikulum'], ['program_name', 'Program studi'], ['year', 'Tahun']],
    },
  };
  return definitions[entity];
}
