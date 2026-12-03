import jwt from 'jsonwebtoken';

/** Periksa token login sebelum route yang memerlukan sesi dijalankan. */
export function authenticate(secret, pool) {
  return async function checkToken(req, res, next) {
    const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    if (!token) return res.status(401).json({ error: 'Silakan login terlebih dahulu.' });

    let claims;
    try {
      claims = jwt.verify(token, secret);
    } catch {
      return res.status(401).json({ error: 'Sesi login tidak valid atau sudah berakhir.' });
    }

    try {
      const account = await pool.query(
        `SELECT u.email, u.active, r.code role_code, ur.study_program_id
         FROM users u LEFT JOIN user_roles ur ON ur.user_id = u.id
         LEFT JOIN roles r ON r.id = ur.role_id WHERE u.id = $1`,
        [claims.sub],
      );
      if (!account.rowCount || !account.rows[0].active) {
        return res.status(401).json({ error: 'Akun tidak aktif atau sudah tidak tersedia.' });
      }
      const roles = [...new Set(account.rows.map(row => row.role_code).filter(Boolean))];
      const configuredAdmin = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
      if (account.rows[0].email.toLowerCase() === configuredAdmin && !roles.includes('SUPER_ADMIN')) roles.push('SUPER_ADMIN');
      const studyProgramIds = [...new Set(account.rows.map(row => row.study_program_id).filter(Boolean))];
      req.user = { ...claims, roles, studyProgramIds };
      next();
    } catch (error) { next(error); }
  };
}

/** Hanya peran administrator yang dapat mengelola data akademik. */
export function requireAdministrator(req, res, next) {
  const administratorRoles = ['SUPER_ADMIN', 'DEPARTMENT_ADMIN', 'PROGRAM_HEAD', 'PROGRAM_ADMIN'];
  const hasAccess = req.user?.roles?.some(role => administratorRoles.includes(role));
  if (!hasAccess) return res.status(403).json({ error: 'Akses administrator diperlukan.' });
  next();
}

/** Batasi perubahan master dan akun ke admin institusi/jurusan. */
export function requireGlobalAdministrator(req, res, next) {
  const roles = ['SUPER_ADMIN', 'DEPARTMENT_ADMIN'];
  if (!req.user?.roles?.some(role => roles.includes(role))) {
    return res.status(403).json({ error: 'Akses admin institusi diperlukan.' });
  }
  next();
}

export function hasGlobalScope(user) {
  return user?.roles?.some(role => ['SUPER_ADMIN', 'DEPARTMENT_ADMIN'].includes(role)) || false;
}

export function canAccessStudyProgram(user, studyProgramId) {
  return hasGlobalScope(user)
    || (user?.studyProgramIds || []).map(String).includes(String(studyProgramId));
}
