import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

export function createAuthRouter(pool, secret, protectedApi) {
  const router = Router();

  router.post('/auth/login', async (req, res, next) => {
    try {
      const email = String(req.body?.email || '').trim().toLowerCase();
      const password = String(req.body?.password || '');
      if (!email || !password) return res.status(400).json({ error: 'Email dan password wajib diisi.' });

      const result = await pool.query(
        'SELECT id, email, full_name, password_hash, active FROM users WHERE lower(email) = lower($1)',
        [email],
      );
      const account = result.rows[0];
      if (!account || !account.active || !(await bcrypt.compare(password, account.password_hash))) {
        return res.status(401).json({ error: 'Email atau password salah.' });
      }

      const roleRows = await pool.query(
        `SELECT roles.code, user_roles.department_id, user_roles.study_program_id
         FROM user_roles JOIN roles ON roles.id = user_roles.role_id
         WHERE user_roles.user_id = $1`,
        [account.id],
      );
      const roles = roleRows.rows.map(row => row.code);
      const studyProgramIds = roleRows.rows.filter(row => row.study_program_id).map(row => row.study_program_id);

      // ADMIN_EMAIL adalah akun bootstrap yang dikelola dari konfigurasi container.
      const configuredAdmin = String(process.env.ADMIN_EMAIL || '').trim().toLowerCase();
      const hasAdminRole = roles.some(role => ['SUPER_ADMIN', 'DEPARTMENT_ADMIN', 'PROGRAM_HEAD', 'PROGRAM_ADMIN'].includes(role));
      if (email === configuredAdmin && !hasAdminRole) roles.push('SUPER_ADMIN');
      if (!roles.some(role => ['SUPER_ADMIN', 'DEPARTMENT_ADMIN', 'PROGRAM_HEAD', 'PROGRAM_ADMIN'].includes(role))) {
        return res.status(403).json({ error: 'Akun tidak memiliki akses administrator.' });
      }
      if (!secret || secret.length < 32) {
        return res.status(500).json({ error: 'JWT_SECRET belum dikonfigurasi dengan benar.' });
      }

      const token = jwt.sign(
        { sub: account.id, email: account.email, name: account.full_name, roles, studyProgramIds },
        secret,
        { expiresIn: '8h', issuer: 'oss-api' },
      );
      res.json({ token, user: { id: account.id, email: account.email, name: account.full_name, roles, studyProgramIds }, expiresIn: 28800 });
    } catch (error) { next(error); }
  });

  router.get('/auth/me', ...protectedApi, (req, res) => {
    res.json({ id: req.user.sub, email: req.user.email, name: req.user.name, roles: req.user.roles, studyProgramIds: req.user.studyProgramIds || [] });
  });

  return router;
}
