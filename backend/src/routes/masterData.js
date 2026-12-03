import { Router } from 'express';
import { hasGlobalScope } from '../middleware/auth.js';

/** Route untuk data dasar: jurusan, prodi, dosen, mata kuliah, kelas, periode, kurikulum, dan ruang. */
export function createMasterDataRouter(pool, protectedApi, globalAdminApi = protectedApi) {
  const router = Router();
  const isUuid = value => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(value));

  // Kolom yang boleh diedit. Nama tabel dan kolom berasal dari daftar tetap ini.
  const editableEntities = {
    departments: { table: 'departments', fields: ['code', 'name', 'active'] },
    buildings: { table: 'buildings', fields: ['code', 'name', 'active'] },
    programs: { table: 'study_programs', fields: ['department_id', 'code', 'name', 'active'] },
    lecturers: { table: 'lecturers', fields: ['employee_number', 'full_name', 'email', 'max_weekly_sks', 'active'] },
    courses: { table: 'courses', fields: ['code', 'name', 'theory_sks', 'practical_sks', 'course_type', 'active'] },
    classes: { table: 'classes', fields: ['study_program_id', 'code', 'cohort_year', 'semester_number', 'student_count', 'active'] },
    curricula: { table: 'curricula', fields: ['study_program_id', 'code', 'name', 'year'] },
    terms: { table: 'academic_terms', fields: ['academic_year', 'semester', 'starts_on', 'ends_on', 'status'] },
    rooms: { table: 'rooms', fields: ['code', 'capacity', 'room_type', 'active'] },
  };

  router.delete('/:entity', ...globalAdminApi, async (req, res, next) => {
    const config = editableEntities[req.params.entity];
    if (!config) return res.status(404).json({ error: 'Jenis data master tidak ditemukan.' });
    try {
      const result = await pool.query(`DELETE FROM ${config.table}`);
      res.json({ deletedCount: result.rowCount });
    } catch (error) {
      if (error.code === '23503') {
        return res.status(409).json({ error: 'Data tidak dapat dihapus semua karena masih dipakai oleh data lain. Hapus atau pindahkan data terkait terlebih dahulu.' });
      }
      next(error);
    }
  });

  router.delete('/:entity/selected', ...globalAdminApi, async (req, res, next) => {
    const config = editableEntities[req.params.entity];
    if (!config) return res.status(404).json({ error: 'Jenis data master tidak ditemukan.' });
    const ids = req.body?.ids;
    if (!Array.isArray(ids) || !ids.length || ids.length > 500 || ids.some(id => !isUuid(id)) || new Set(ids).size !== ids.length) {
      return res.status(400).json({ error: 'Pilih satu sampai 500 baris data yang valid.' });
    }
    try {
      const existing = await pool.query(`SELECT id FROM ${config.table} WHERE id = ANY($1::uuid[])`, [ids]);
      if (existing.rowCount !== ids.length) return res.status(404).json({ error: 'Sebagian data yang dipilih tidak ditemukan. Muat ulang tabel lalu pilih kembali.' });
      const result = await pool.query(`DELETE FROM ${config.table} WHERE id = ANY($1::uuid[]) RETURNING id`, [ids]);
      res.json({ deletedCount: result.rowCount });
    } catch (error) {
      if (error.code === '23503') {
        return res.status(409).json({ error: 'Sebagian data masih dipakai oleh jadwal atau data lain. Hapus atau pindahkan data terkait terlebih dahulu.' });
      }
      next(error);
    }
  });

  router.put('/:entity/:id', ...globalAdminApi, async (req, res, next) => {
    try {
      const config = editableEntities[req.params.entity];
      if (!config) return res.status(404).json({ error: 'Jenis data tidak ditemukan.' });

      const fields = Object.keys(req.body || {}).filter(field => config.fields.includes(field));
      if (!fields.length) return res.status(400).json({ error: 'Tidak ada data yang dapat diperbarui.' });

      const values = fields.map(field => req.body[field] === '' ? null : req.body[field]);
      values.push(req.params.id);
      const updates = fields.map((field, index) => `${field} = $${index + 1}`).join(', ');
      const result = await pool.query(
        `UPDATE ${config.table} SET ${updates} WHERE id = $${fields.length + 1} RETURNING *`,
        values,
      );
      if (!result.rowCount) return res.status(404).json({ error: 'Data tidak ditemukan.' });
      res.json(result.rows[0]);
    } catch (error) { next(error); }
  });

  router.delete('/:entity/:id', ...globalAdminApi, async (req, res, next) => {
    try {
      const config = editableEntities[req.params.entity];
      if (!config) return res.status(404).json({ error: 'Jenis data tidak ditemukan.' });
      const result = await pool.query(`DELETE FROM ${config.table} WHERE id = $1`, [req.params.id]);
      if (!result.rowCount) return res.status(404).json({ error: 'Data tidak ditemukan.' });
      res.status(204).end();
    } catch (error) { next(error); }
  });

  router.get('/departments', ...protectedApi, async (_req, res, next) => {
    try { res.json((await pool.query('SELECT id, code, name, active FROM departments ORDER BY name')).rows); }
    catch (error) { next(error); }
  });
  router.post('/departments', ...globalAdminApi, async (req, res, next) => {
    try {
      const { code, name } = req.body;
      if (!code || !name) return res.status(400).json({ error: 'Kode dan nama jurusan wajib diisi.' });
      const result = await pool.query('INSERT INTO departments(code, name) VALUES($1, $2) RETURNING *', [String(code).trim(), String(name).trim()]);
      res.status(201).json(result.rows[0]);
    } catch (error) { next(error); }
  });

  router.get('/buildings', ...protectedApi, async (req, res, next) => {
    try {
      const sql = 'SELECT id, code, name, active FROM buildings ORDER BY name';
      res.json((await pool.query(sql)).rows);
    } catch (error) { next(error); }
  });
  router.post('/buildings', ...globalAdminApi, async (req, res, next) => {
    try {
      const code = String(req.body?.code || '').trim();
      const name = String(req.body?.name || '').trim();
      if (!code || !name) return res.status(400).json({ error: 'Kode dan nama gedung wajib diisi.' });
      const result = await pool.query('INSERT INTO buildings(code, name) VALUES($1, $2) RETURNING *', [code, name]);
      res.status(201).json(result.rows[0]);
    } catch (error) { next(error); }
  });

  router.get('/terms', ...protectedApi, async (_req, res, next) => {
    try { res.json((await pool.query('SELECT * FROM academic_terms ORDER BY academic_year DESC, semester')).rows); }
    catch (error) { next(error); }
  });
  router.post('/terms', ...globalAdminApi, async (req, res, next) => {
    try {
      const { academic_year, semester, starts_on, ends_on, status = 'DRAFT' } = req.body;
      if (!academic_year || !semester) return res.status(400).json({ error: 'Tahun akademik dan semester wajib diisi.' });
      const result = await pool.query(
        'INSERT INTO academic_terms(academic_year, semester, starts_on, ends_on, status) VALUES($1, $2, $3, $4, $5) RETURNING *',
        [String(academic_year).trim(), semester, starts_on || null, ends_on || null, status],
      );
      res.status(201).json(result.rows[0]);
    } catch (error) { next(error); }
  });

  router.get('/programs', ...protectedApi, async (req, res, next) => {
    try {
      const sql = `SELECT sp.*, d.code department_code, d.name department_name
        FROM study_programs sp JOIN departments d ON d.id = sp.department_id
        WHERE ($1::boolean OR sp.id = ANY($2::uuid[])) ORDER BY d.name, sp.name`;
      res.json((await pool.query(sql, [hasGlobalScope(req.user), req.user.studyProgramIds || []])).rows);
    } catch (error) { next(error); }
  });
  router.post('/programs', ...globalAdminApi, async (req, res, next) => {
    try {
      const { department_id, code, name } = req.body;
      if (!department_id || !code || !name) return res.status(400).json({ error: 'Jurusan, kode, dan nama prodi wajib diisi.' });
      const result = await pool.query('INSERT INTO study_programs(department_id, code, name) VALUES($1, $2, $3) RETURNING *', [department_id, String(code).trim(), String(name).trim()]);
      res.status(201).json(result.rows[0]);
    } catch (error) { next(error); }
  });

  router.get('/lecturers', ...protectedApi, async (_req, res, next) => {
    try { res.json((await pool.query('SELECT id, employee_number, full_name, email, max_weekly_sks, active FROM lecturers ORDER BY full_name')).rows); }
    catch (error) { next(error); }
  });
  router.post('/lecturers', ...globalAdminApi, async (req, res, next) => {
    try {
      const { employee_number, full_name, email, max_weekly_sks } = req.body;
      if (!full_name) return res.status(400).json({ error: 'Nama dosen wajib diisi.' });
      const result = await pool.query(
        'INSERT INTO lecturers(employee_number, full_name, email, max_weekly_sks) VALUES($1, $2, $3, $4) RETURNING *',
        [employee_number || null, String(full_name).trim(), email || null, max_weekly_sks || null],
      );
      res.status(201).json(result.rows[0]);
    } catch (error) { next(error); }
  });

  router.get('/courses', ...protectedApi, async (_req, res, next) => {
    try { res.json((await pool.query('SELECT * FROM courses ORDER BY code')).rows); }
    catch (error) { next(error); }
  });
  router.post('/courses', ...globalAdminApi, async (req, res, next) => {
    try {
      const { code, name, theory_sks = 0, practical_sks = 0, course_type = 'THEORY' } = req.body;
      if (!code || !name) return res.status(400).json({ error: 'Kode dan nama mata kuliah wajib diisi.' });
      const result = await pool.query(
        'INSERT INTO courses(code, name, theory_sks, practical_sks, course_type) VALUES($1, $2, $3, $4, $5) RETURNING *',
        [String(code).trim(), String(name).trim(), Number(theory_sks), Number(practical_sks), course_type],
      );
      res.status(201).json(result.rows[0]);
    } catch (error) { next(error); }
  });

  router.get('/classes', ...protectedApi, async (req, res, next) => {
    try {
      const sql = `SELECT c.*, sp.code program_code, sp.name program_name
        FROM classes c JOIN study_programs sp ON sp.id = c.study_program_id
        WHERE ($1::boolean OR c.study_program_id = ANY($2::uuid[])) ORDER BY sp.name, c.code`;
      res.json((await pool.query(sql, [hasGlobalScope(req.user), req.user.studyProgramIds || []])).rows);
    } catch (error) { next(error); }
  });
  router.post('/classes', ...globalAdminApi, async (req, res, next) => {
    try {
      const { study_program_id, code, cohort_year, semester_number, student_count = 0 } = req.body;
      if (!study_program_id || !code) return res.status(400).json({ error: 'Program studi dan kode kelas wajib diisi.' });
      const result = await pool.query(
        'INSERT INTO classes(study_program_id, code, cohort_year, semester_number, student_count) VALUES($1, $2, $3, $4, $5) RETURNING *',
        [study_program_id, String(code).trim(), cohort_year || null, semester_number || null, Number(student_count)],
      );
      res.status(201).json(result.rows[0]);
    } catch (error) { next(error); }
  });

  router.get('/curricula', ...protectedApi, async (req, res, next) => {
    try {
      const sql = `SELECT c.*, sp.code program_code, sp.name program_name
        FROM curricula c JOIN study_programs sp ON sp.id = c.study_program_id
        WHERE ($1::boolean OR c.study_program_id = ANY($2::uuid[])) ORDER BY sp.name, c.code`;
      res.json((await pool.query(sql, [hasGlobalScope(req.user), req.user.studyProgramIds || []])).rows);
    } catch (error) { next(error); }
  });
  router.post('/curricula', ...globalAdminApi, async (req, res, next) => {
    try {
      const { study_program_id, code, name, year } = req.body;
      if (!study_program_id || !code || !name) return res.status(400).json({ error: 'Program studi, kode, dan nama kurikulum wajib diisi.' });
      const result = await pool.query('INSERT INTO curricula(study_program_id, code, name, year) VALUES($1, $2, $3, $4) RETURNING *', [study_program_id, String(code).trim(), String(name).trim(), year || null]);
      res.status(201).json(result.rows[0]);
    } catch (error) { next(error); }
  });
  router.get('/curricula/:id/courses', ...globalAdminApi, async (req, res, next) => {
    try {
      const sql = 'SELECT cc.*, c.code course_code, c.name course_name, c.theory_sks, c.practical_sks FROM curriculum_courses cc JOIN courses c ON c.id = cc.course_id WHERE cc.curriculum_id = $1 ORDER BY cc.semester_number, c.code';
      res.json((await pool.query(sql, [req.params.id])).rows);
    } catch (error) { next(error); }
  });
  router.post('/curricula/:id/courses', ...globalAdminApi, async (req, res, next) => {
    try {
      const { course_id, semester_number } = req.body;
      if (!course_id || !semester_number) return res.status(400).json({ error: 'Mata kuliah dan semester wajib diisi.' });
      const sql = 'INSERT INTO curriculum_courses(curriculum_id, course_id, semester_number) VALUES($1, $2, $3) ON CONFLICT(curriculum_id, course_id) DO UPDATE SET semester_number = EXCLUDED.semester_number RETURNING *';
      const result = await pool.query(sql, [req.params.id, course_id, Number(semester_number)]);
      res.status(201).json(result.rows[0]);
    } catch (error) { next(error); }
  });
  router.delete('/curricula/:id/courses/selected', ...globalAdminApi, async (req, res, next) => {
    const ids = req.body?.ids;
    if (!Array.isArray(ids) || !ids.length || ids.length > 500 || ids.some(id => !isUuid(id)) || new Set(ids).size !== ids.length) {
      return res.status(400).json({ error: 'Pilih satu sampai 500 mata kuliah yang valid.' });
    }
    try {
      const existing = await pool.query(
        'SELECT course_id FROM curriculum_courses WHERE curriculum_id = $1 AND course_id = ANY($2::uuid[])',
        [req.params.id, ids],
      );
      if (existing.rowCount !== ids.length) return res.status(404).json({ error: 'Sebagian mata kuliah tidak ditemukan pada kurikulum ini.' });
      const result = await pool.query(
        'DELETE FROM curriculum_courses WHERE curriculum_id = $1 AND course_id = ANY($2::uuid[]) RETURNING course_id',
        [req.params.id, ids],
      );
      res.json({ deletedCount: result.rowCount });
    } catch (error) { next(error); }
  });
  router.delete('/curricula/:id/courses/:courseId', ...globalAdminApi, async (req, res, next) => {
    try {
      await pool.query('DELETE FROM curriculum_courses WHERE curriculum_id = $1 AND course_id = $2', [req.params.id, req.params.courseId]);
      res.status(204).end();
    } catch (error) { next(error); }
  });

  router.get('/rooms', ...protectedApi, async (_req, res, next) => {
    try {
      const sql = 'SELECT r.id, r.code, r.capacity, r.room_type, b.code building_code, b.name building_name FROM rooms r JOIN buildings b ON b.id = r.building_id WHERE r.active = true ORDER BY b.name, r.code';
      res.json((await pool.query(sql)).rows);
    } catch (error) { next(error); }
  });
  router.post('/rooms', ...globalAdminApi, async (req, res, next) => {
    const client = await pool.connect();
    try {
      const { building_code, building_name, code, capacity, room_type = 'THEORY' } = req.body;
      if (!building_code || !building_name || !code || !capacity) return res.status(400).json({ error: 'Kode dan nama gedung, kode ruang, serta kapasitas wajib diisi.' });
      await client.query('BEGIN');
      const building = await client.query(
        'INSERT INTO buildings(code, name) VALUES($1, $2) ON CONFLICT(code) DO UPDATE SET name = EXCLUDED.name, active = true RETURNING id',
        [String(building_code).trim(), String(building_name).trim()],
      );
      const room = await client.query(
        'INSERT INTO rooms(building_id, code, capacity, room_type) VALUES($1, $2, $3, $4) ON CONFLICT(building_id, code) DO UPDATE SET capacity = EXCLUDED.capacity, room_type = EXCLUDED.room_type, active = true RETURNING id, code, capacity, room_type',
        [building.rows[0].id, String(code).trim(), Number(capacity), room_type],
      );
      await client.query('COMMIT');
      res.status(201).json({ ...room.rows[0], building_name });
    } catch (error) {
      await client.query('ROLLBACK');
      next(error);
    } finally { client.release(); }
  });

  return router;
}
