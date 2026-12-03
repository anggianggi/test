import { Router } from 'express';
import bcrypt from 'bcryptjs';

/** Akun PROGRAM_ADMIN selalu terikat ke satu program studi. */
export function createProgramAdminsRouter(pool, globalAdminApi) {
  const router = Router();
  const isUuid = value => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(value));

  router.get('/program-admins', ...globalAdminApi, async (_req, res, next) => {
    try {
      const sql = `SELECT u.id, u.email, u.full_name, u.active, sp.id study_program_id,
          sp.code program_code, sp.name program_name
        FROM users u
        JOIN user_roles ur ON ur.user_id = u.id
        JOIN roles r ON r.id = ur.role_id AND r.code = 'PROGRAM_ADMIN'
        JOIN study_programs sp ON sp.id = ur.study_program_id
        ORDER BY sp.name, u.full_name`;
      res.json((await pool.query(sql)).rows);
    } catch (error) { next(error); }
  });

  router.post('/program-admins', ...globalAdminApi, async (req, res, next) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const name = String(req.body?.full_name || '').trim();
    const password = String(req.body?.password || '');
    const studyProgramId = req.body?.study_program_id;
    if (!email || !name || !studyProgramId || password.length < 12) {
      return res.status(400).json({ error: 'Nama, email, program studi, dan password minimal 12 karakter wajib diisi.' });
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const program = await client.query('SELECT id FROM study_programs WHERE id = $1 AND active = true', [studyProgramId]);
      if (!program.rowCount) {
        await client.query('ROLLBACK');
        return res.status(400).json({ error: 'Program studi tidak ditemukan atau tidak aktif.' });
      }
      const role = await client.query("SELECT id FROM roles WHERE code = 'PROGRAM_ADMIN'");
      if (!role.rowCount) throw new Error('Role PROGRAM_ADMIN belum tersedia. Jalankan migrasi database.');
      const passwordHash = await bcrypt.hash(password, 12);
      const existing = await client.query('SELECT id FROM users WHERE lower(email) = lower($1)', [email]);
      let account;
      if (existing.rowCount) {
        const currentRoles = await client.query('SELECT 1 FROM user_roles WHERE user_id = $1', [existing.rows[0].id]);
        if (currentRoles.rowCount) {
          await client.query('ROLLBACK');
          return res.status(409).json({ error: 'Email sudah terhubung ke role lain atau admin prodi yang aktif.' });
        }
        account = await client.query(
          'UPDATE users SET full_name = $1, password_hash = $2, active = true WHERE id = $3 RETURNING id, email, full_name, active',
          [name, passwordHash, existing.rows[0].id],
        );
      } else {
        account = await client.query(
          'INSERT INTO users(email, full_name, password_hash) VALUES($1, $2, $3) RETURNING id, email, full_name, active',
          [email, name, passwordHash],
        );
      }
      await client.query(
        'INSERT INTO user_roles(user_id, role_id, study_program_id) VALUES($1, $2, $3)',
        [account.rows[0].id, role.rows[0].id, studyProgramId],
      );
      await client.query('COMMIT');
      res.status(201).json({ ...account.rows[0], study_program_id: studyProgramId });
    } catch (error) {
      await client.query('ROLLBACK');
      if (error.code === '23505') return res.status(409).json({ error: 'Email tersebut sudah digunakan.' });
      next(error);
    } finally { client.release(); }
  });

  router.put('/program-admins/:id', ...globalAdminApi, async (req, res, next) => {
    if (typeof req.body?.active !== 'boolean') return res.status(400).json({ error: 'Status akun harus bernilai aktif atau nonaktif.' });
    try {
      const result = await pool.query(
        `UPDATE users u SET active = $1
         WHERE u.id = $2 AND EXISTS (
           SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id
           WHERE ur.user_id = u.id AND r.code = 'PROGRAM_ADMIN'
         ) RETURNING u.id, u.email, u.full_name, u.active`,
        [req.body.active, req.params.id],
      );
      if (!result.rowCount) return res.status(404).json({ error: 'Akun admin program studi tidak ditemukan.' });
      res.json(result.rows[0]);
    } catch (error) { next(error); }
  });

  router.delete('/program-admins/selected', ...globalAdminApi, async (req, res, next) => {
    const ids = req.body?.ids;
    if (!Array.isArray(ids) || !ids.length || ids.length > 500 || ids.some(id => !isUuid(id)) || new Set(ids).size !== ids.length) {
      return res.status(400).json({ error: 'Pilih satu sampai 500 akun admin program studi yang valid.' });
    }
    try {
      const existing = await pool.query(
        `SELECT ur.user_id FROM user_roles ur JOIN roles r ON r.id = ur.role_id
         WHERE r.code = 'PROGRAM_ADMIN' AND ur.user_id = ANY($1::uuid[])`,
        [ids],
      );
      if (existing.rowCount !== ids.length) return res.status(404).json({ error: 'Sebagian akun admin program studi tidak ditemukan.' });
      const result = await pool.query(
        `DELETE FROM user_roles ur USING roles r
         WHERE ur.role_id = r.id AND r.code = 'PROGRAM_ADMIN' AND ur.user_id = ANY($1::uuid[])
         RETURNING ur.user_id`,
        [ids],
      );
      res.json({ deletedCount: result.rowCount });
    } catch (error) { next(error); }
  });

  router.delete('/program-admins/:id', ...globalAdminApi, async (req, res, next) => {
    try {
      await pool.query(
        `DELETE FROM user_roles ur USING roles r
         WHERE ur.role_id = r.id AND r.code = 'PROGRAM_ADMIN' AND ur.user_id = $1`,
        [req.params.id],
      );
      res.status(204).end();
    } catch (error) { next(error); }
  });

  return router;
}
