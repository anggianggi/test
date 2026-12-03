import { navigation } from '../config/navigation.js';

export default function AppLayout({ page, setPage, user, onLogout, children }) {
  const roles = user?.roles || [];
  const scopedProgramAdmin = roles.some(role => ['PROGRAM_ADMIN', 'PROGRAM_HEAD'].includes(role))
    && !roles.some(role => ['SUPER_ADMIN', 'DEPARTMENT_ADMIN'].includes(role));
  const visibleNavigation = scopedProgramAdmin
    ? navigation.filter(item => ['overview', 'schedules', 'lecturer-load', 'class-occupancy', 'room-occupancy'].includes(item.id))
    : navigation;
  const activePage = visibleNavigation.find(item => item.id === page) || visibleNavigation[0];
  const initials = (user?.name || 'A').slice(0, 1).toUpperCase();

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand sidebar-brand">
          <div className="brand-icon">O</div>
          <div><b>OSS</b><small>ACADEMIC SYSTEM</small></div>
        </div>
        <div className="side-label">WORKSPACE</div>
        <nav>
          {visibleNavigation.map(item => (
            <button
              key={item.id}
              className={page === item.id ? 'nav-item active' : 'nav-item'}
              onClick={() => setPage(item.id)}
            >
              <span className="nav-icon">{item.icon}</span>{item.label}
              {item.id === 'import' && <span className="nav-new">XLSX</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="avatar">{initials}</div>
          <div className="user-info"><b>{user?.name || 'Administrator'}</b><small>{scopedProgramAdmin ? 'Admin Program Studi' : 'Administrator'}</small></div>
          <button className="logout" title="Keluar" onClick={onLogout}>↪</button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div>
            <div className="crumb">OSS <span>/</span> Workspace <span>/</span> {activePage.label}</div>
            <h1>{activePage.label}</h1>
          </div>
          <div className="top-actions">
            <span className="live-dot">●</span><span className="system-status">Sistem aktif</span>
            <div className="top-avatar">{initials}</div>
          </div>
        </header>
        <div className="content">{children}</div>
        <footer className="footer">OSS · Academic Scheduling System <span>Multi-jurusan · PostgreSQL</span></footer>
      </main>
    </div>
  );
}
