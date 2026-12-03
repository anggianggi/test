import { useState } from 'react';

export default function LoginPage({ onLogin, busy, error }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  async function submit(event) {
    event.preventDefault();
    await onLogin(email, password);
    setPassword('');
  }

  return (
    <div className="login-shell">
      <section className="login-art">
        <div className="brand"><div className="brand-icon">O</div><div><b>OSS</b><small>OPTIMIZATION SCHEDULING SYSTEM</small></div></div>
        <div className="art-copy">
          <span className="eyebrow">ACADEMIC OPERATIONS PLATFORM</span>
          <h1>Kelola data akademik.<br/><em>Rancang jadwal lebih baik.</em></h1>
          <p>Satu ruang kerja untuk data akademik, kurikulum, pengampu dosen, dan penjadwalan multi-jurusan.</p>
          <div className="art-stats"><div><b>01</b><span>Master data</span></div><div><b>02</b><span>Kurikulum</span></div><div><b>03</b><span>Pengampu</span></div></div>
        </div>
        <div className="art-footer">OSS · Academic Scheduling Workspace</div>
      </section>

      <section className="login-side">
        <form className="login-card" onSubmit={submit}>
          <div className="mobile-brand">OSS <span>ADMIN</span></div>
          <span className="eyebrow">ADMINISTRATOR ACCESS</span>
          <h2>Selamat datang</h2>
          <p>Masuk menggunakan akun admin OSS atau admin program studi Anda.</p>
          <label>Email administrator<input type="email" autoComplete="username" required value={email} onChange={event => setEmail(event.target.value)} placeholder="admin@kampus.ac.id"/></label>
          <label>Password<input type="password" autoComplete="current-password" required value={password} onChange={event => setPassword(event.target.value)} placeholder="Masukkan password"/></label>
          {error && <div className="alert error">{error}</div>}
          <button className="primary full" disabled={busy}>{busy ? 'Memverifikasi…' : 'Masuk ke Dashboard'} <span>→</span></button>
          <div className="login-note"><span className="lock">▣</span> Akses menu dan jadwal mengikuti peran akun Anda.</div>
        </form>
        <div className="side-bottom">Politeknik / institusi · Sistem internal</div>
      </section>
    </div>
  );
}
