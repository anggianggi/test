import { Router } from 'express';
import { canAccessStudyProgram, hasGlobalScope } from '../middleware/auth.js';

export function createAssignmentsRouter(pool, protectedApi) {
  const router = Router();
  const isUuid = value => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(value));

  router.get('/assignments', ...protectedApi, async (req, res, next) => {
    try {
      const sql = `
        SELECT assignment.id, assignment.academic_term_id, assignment.course_id, assignment.class_id,
          assignment.duration_slots, assignment.required_sks, assignment.status,
          term.academic_year, term.semester, course.code course_code, course.name course_name,
          student_class.code class_code, student_class.study_program_id,
          COALESCE(string_agg(lecturer.full_name, ', ' ORDER BY lecturer.full_name), '') lecturers
        FROM teaching_assignments assignment
        JOIN academic_terms term ON term.id = assignment.academic_term_id
        JOIN courses course ON course.id = assignment.course_id
        JOIN classes student_class ON student_class.id = assignment.class_id
        LEFT JOIN teaching_assignment_lecturers link ON link.teaching_assignment_id = assignment.id
        LEFT JOIN lecturers lecturer ON lecturer.id = link.lecturer_id
        WHERE ($1::boolean OR student_class.study_program_id = ANY($2::uuid[]))
        GROUP BY assignment.id, term.academic_year, term.semester, course.code, course.name, student_class.code, student_class.study_program_id
        ORDER BY term.academic_year DESC, course.code, student_class.code`;
      res.json((await pool.query(sql, [hasGlobalScope(req.user), req.user.studyProgramIds || []])).rows);
    } catch (error) { next(error); }
  });

  router.post('/assignments', ...protectedApi, async (req, res, next) => {
    const client = await pool.connect();
    try {
      const { academic_term_id, course_id, class_id, duration_slots = 1, required_sks, lecturer_ids = [] } = req.body;
      if (!academic_term_id || !course_id || !class_id) {
        return res.status(400).json({ error: 'Periode, mata kuliah, dan kelas wajib diisi.' });
      }

      await client.query('BEGIN');
      const classResult = await client.query('SELECT study_program_id FROM classes WHERE id = $1', [class_id]);
      if (!classResult.rowCount) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: 'Kelas tidak ditemukan.' });
      }
      if (!canAccessStudyProgram(req.user, classResult.rows[0].study_program_id)) {
        await client.query('ROLLBACK');
        return res.status(403).json({ error: 'Admin program studi hanya dapat mengelola pengampu pada program studinya.' });
      }
      const assignment = await client.query(`
        INSERT INTO teaching_assignments(academic_term_id, course_id, class_id, duration_slots, required_sks)
        VALUES($1, $2, $3, $4, $5)
        ON CONFLICT(academic_term_id, course_id, class_id)
        DO UPDATE SET duration_slots = EXCLUDED.duration_slots, required_sks = EXCLUDED.required_sks
        RETURNING *`,
      [academic_term_id, course_id, class_id, Number(duration_slots), required_sks || null]);

      await client.query('DELETE FROM teaching_assignment_lecturers WHERE teaching_assignment_id = $1', [assignment.rows[0].id]);
      for (let index = 0; index < lecturer_ids.length; index += 1) {
        await client.query(
          'INSERT INTO teaching_assignment_lecturers(teaching_assignment_id, lecturer_id, is_primary) VALUES($1, $2, $3) ON CONFLICT DO NOTHING',
          [assignment.rows[0].id, lecturer_ids[index], index === 0],
        );
      }

      await client.query('COMMIT');
      res.status(201).json(assignment.rows[0]);
    } catch (error) {
      await client.query('ROLLBACK');
      next(error);
    } finally { client.release(); }
  });

  router.delete('/assignments/selected', ...protectedApi, async (req, res, next) => {
    const ids = req.body?.ids;
    if (!Array.isArray(ids) || !ids.length || ids.length > 500 || ids.some(id => !isUuid(id)) || new Set(ids).size !== ids.length) {
      return res.status(400).json({ error: 'Pilih satu sampai 500 baris pengampu yang valid.' });
    }
    try {
      const accessible = await pool.query(
        `SELECT assignment.id FROM teaching_assignments assignment
         JOIN classes student_class ON student_class.id = assignment.class_id
         WHERE assignment.id = ANY($1::uuid[])
           AND ($2::boolean OR student_class.study_program_id = ANY($3::uuid[]))`,
        [ids, hasGlobalScope(req.user), req.user.studyProgramIds || []],
      );
      if (accessible.rowCount !== ids.length) return res.status(404).json({ error: 'Sebagian pengampu tidak ditemukan atau berada di luar cakupan akses Anda.' });
      const result = await pool.query('DELETE FROM teaching_assignments WHERE id = ANY($1::uuid[]) RETURNING id', [ids]);
      res.json({ deletedCount: result.rowCount });
    } catch (error) {
      if (error.code === '23503') return res.status(409).json({ error: 'Sebagian pengampu masih dipakai oleh jadwal. Hapus atau pindahkan jadwal terkait terlebih dahulu.' });
      next(error);
    }
  });

  router.delete('/assignments/:id', ...protectedApi, async (req, res, next) => {
    try {
      const result = await pool.query(
        `DELETE FROM teaching_assignments assignment USING classes student_class
         WHERE assignment.class_id = student_class.id AND assignment.id = $1
           AND ($2::boolean OR student_class.study_program_id = ANY($3::uuid[])) RETURNING assignment.id`,
        [req.params.id, hasGlobalScope(req.user), req.user.studyProgramIds || []],
      );
      if (!result.rowCount) return res.status(404).json({ error: 'Penugasan tidak ditemukan.' });
      res.status(204).end();
    } catch (error) { next(error); }
  });

  return router;
}
