const statistics = [
  ['departments', 'Jurusan', '▦'], ['programs', 'Program Studi', '⌂'],
  ['lecturers', 'Dosen', '♙'], ['courses', 'Mata Kuliah', '▤'],
  ['classes', 'Kelas', '▥'], ['curricula', 'Kurikulum', '◷'], ['terms', 'Periode Akademik', '◫'],
];

export default function DashboardPage({ data, onNavigate }) {
  return <>
    <section className="welcome">
      <div><span className="eyebrow">ACADEMIC DATA MANAGEMENT</span><h2>Selamat datang kembali.</h2><p>Kelola data akademik sebelum menyusun jadwal kuliah.</p></div>
      <div className="welcome-mark">O<span>SS</span></div>
    </section>
    <div className="stats-grid">
      {statistics.map(([key, label, icon]) => (
        <button className="stat-card" key={key} onClick={() => onNavigate(key)}>
          <span className="stat-icon">{icon}</span><span className="stat-label">{label}</span>
          <b>{data[key]?.length || 0}</b><small>Data terdaftar <span>↗</span></small>
        </button>
      ))}
    </div>
    <div className="section-heading"><div><h3>Alur kerja administrator</h3><p>Urutan yang disarankan untuk menyiapkan penjadwalan.</p></div></div>
    <div className="workflow-grid">
      {[
        ['01', 'Lengkapi master data', 'Jurusan, prodi, dosen, mata kuliah, kelas, dan ruang.', 'departments'],
        ['02', 'Susun kurikulum', 'Hubungkan mata kuliah dengan kurikulum dan semester.', 'curricula'],
        ['03', 'Atur pengampu', 'Pasangkan dosen, mata kuliah, kelas, dan periode.', 'assignments'],
      ].map(([number, title, description, page]) => (
        <button className="workflow" key={number} onClick={() => onNavigate(page)}>
          <span>{number}</span><h4>{title}</h4><p>{description}</p><b>Buka modul →</b>
        </button>
      ))}
    </div>
  </>;
}
