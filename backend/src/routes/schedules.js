import { Router } from 'express';
import { canAccessStudyProgram, hasGlobalScope } from '../middleware/auth.js';

export function createSchedulesRouter(pool, protectedApi, validateSchedule) {
  const router = Router();

  router.get('/schedule-runs', ...protectedApi, async (req, res, next) => {
    try {
      const sql = `
        SELECT run.*, term.academic_year, term.semester, sp.code program_code, sp.name program_name,
          (SELECT count(*) FROM schedule_entries entry WHERE entry.schedule_run_id = run.id)::int entry_count
        FROM schedule_runs run
        JOIN academic_terms term ON term.id = run.academic_term_id
        LEFT JOIN study_programs sp ON sp.id = run.study_program_id
        WHERE ($1::boolean OR run.study_program_id = ANY($2::uuid[]))
        ORDER BY run.created_at DESC`;
      res.json((await pool.query(sql, [hasGlobalScope(req.user), req.user.studyProgramIds || []])).rows);
    } catch (error) { next(error); }
  });

  router.post('/schedule-runs', ...protectedApi, async (req, res, next) => {
    try {
      const { academic_term_id, run_name } = req.body;
      if (!academic_term_id || !run_name) return res.status(400).json({ error: 'Periode dan nama jadwal wajib diisi.' });
      let studyProgramId = req.body.study_program_id || null;
      if (!hasGlobalScope(req.user)) {
        const scopes = req.user.studyProgramIds || [];
        if (scopes.length !== 1) return res.status(403).json({ error: 'Akun belum terikat ke satu program studi.' });
        studyProgramId = scopes[0];
      } else if (studyProgramId) {
        const program = await pool.query('SELECT id FROM study_programs WHERE id = $1', [studyProgramId]);
        if (!program.rowCount) return res.status(400).json({ error: 'Program studi tidak ditemukan.' });
      }
      const result = await pool.query(
        "INSERT INTO schedule_runs(academic_term_id, study_program_id, run_name, method, created_by) VALUES($1, $2, $3, 'MANUAL', $4) RETURNING *",
        [academic_term_id, studyProgramId, String(run_name).trim(), req.user.sub],
      );
      res.status(201).json(result.rows[0]);
    } catch (error) { next(error); }
  });

  router.get('/schedule-runs/:id/entries', ...protectedApi, async (req, res, next) => {
    try {
      const run = await getAccessibleRun(pool, req, res);
      if (!run) return;
      const sql = `
        SELECT entry.*, assignment.course_id, assignment.class_id, assignment.duration_slots,
          course.name course_name, student_class.code class_code, room.code room_code,
          slot.starts_at, slot.ends_at,
          room.capacity, room.room_type
        FROM schedule_entries entry
        JOIN teaching_assignments assignment ON assignment.id = entry.teaching_assignment_id
        JOIN courses course ON course.id = assignment.course_id
        JOIN classes student_class ON student_class.id = assignment.class_id
        JOIN rooms room ON room.id = entry.room_id
        LEFT JOIN time_slots slot ON slot.day_of_week = entry.day_of_week AND slot.slot_number = entry.start_slot
        WHERE entry.schedule_run_id = $1
        ORDER BY entry.day_of_week, entry.start_slot`;
      res.json((await pool.query(sql, [req.params.id])).rows);
    } catch (error) { next(error); }
  });

  router.post('/schedule-runs/:id/entries', ...protectedApi, async (req, res, next) => {
    try {
      const run = await getAccessibleRun(pool, req, res);
      if (!run) return;
      const { teaching_assignment_id, room_id, day_of_week, start_slot, duration_slots } = req.body;
      if (!teaching_assignment_id || !room_id || !day_of_week || !start_slot || !duration_slots) {
        return res.status(400).json({ error: 'Pengampu, ruang, hari, dan slot wajib diisi.' });
      }
      const assignment = await pool.query(
        `SELECT assignment.academic_term_id, student_class.study_program_id FROM teaching_assignments assignment
         JOIN classes student_class ON student_class.id = assignment.class_id WHERE assignment.id = $1`,
        [teaching_assignment_id],
      );
      if (!assignment.rowCount) return res.status(404).json({ error: 'Pengampu tidak ditemukan.' });
      if (String(assignment.rows[0].academic_term_id) !== String(run.academic_term_id)) {
        return res.status(400).json({ error: 'Pengampu berasal dari periode akademik yang berbeda.' });
      }
      const programId = assignment.rows[0].study_program_id;
      if (!canAccessStudyProgram(req.user, programId) || (run.study_program_id && String(run.study_program_id) !== String(programId))) {
        return res.status(403).json({ error: 'Pengampu berada di luar cakupan program studi jadwal ini.' });
      }
      const day = Number(day_of_week);
      const start = Number(start_slot);
      const duration = Number(duration_slots);
      if (!Number.isInteger(day) || day < 1 || day > 7 || !Number.isInteger(start) || start < 1 || !Number.isInteger(duration) || duration < 1) {
        return res.status(400).json({ error: 'Hari, slot mulai, dan durasi harus berupa bilangan valid.' });
      }
      const slots = await pool.query(
        `SELECT slot_number, teaching FROM time_slots
         WHERE day_of_week = $1 AND slot_number BETWEEN $2 AND $3 ORDER BY slot_number`,
        [day, start, start + duration - 1],
      );
      const available = slots.rowCount === duration
        && slots.rows.every((slot, index) => Number(slot.slot_number) === start + index && slot.teaching);
      if (!available) return res.status(400).json({ error: 'Waktu mulai atau durasi melewati timeslot yang tidak tersedia.' });
      const sql = `
        INSERT INTO schedule_entries(schedule_run_id, teaching_assignment_id, room_id, day_of_week, start_slot, duration_slots)
        VALUES($1, $2, $3, $4, $5, $6)
        ON CONFLICT(schedule_run_id, teaching_assignment_id)
        DO UPDATE SET room_id = EXCLUDED.room_id, day_of_week = EXCLUDED.day_of_week,
          start_slot = EXCLUDED.start_slot, duration_slots = EXCLUDED.duration_slots
        RETURNING *`;
      const result = await pool.query(sql, [req.params.id, teaching_assignment_id, room_id, day, start, duration]);
      res.status(201).json(result.rows[0]);
    } catch (error) { next(error); }
  });

  router.delete('/entries/:id', ...protectedApi, async (req, res, next) => {
    try {
      const existing = await pool.query('SELECT schedule_run_id FROM schedule_entries WHERE id = $1', [req.params.id]);
      if (!existing.rowCount) return res.status(404).json({ error: 'Penempatan jadwal tidak ditemukan.' });
      const run = await pool.query('SELECT study_program_id FROM schedule_runs WHERE id = $1', [existing.rows[0].schedule_run_id]);
      if (!run.rowCount || (!hasGlobalScope(req.user) && !canAccessStudyProgram(req.user, run.rows[0].study_program_id))) {
        return res.status(403).json({ error: 'Jadwal berada di luar program studi Anda.' });
      }
      const result = await pool.query('DELETE FROM schedule_entries WHERE id = $1', [req.params.id]);
      if (!result.rowCount) return res.status(404).json({ error: 'Penempatan jadwal tidak ditemukan.' });
      res.status(204).end();
    } catch (error) { next(error); }
  });

  router.post('/schedule-runs/:id/validate', ...protectedApi, async (req, res, next) => {
    try {
      const run = await getAccessibleRun(pool, req, res);
      if (!run) return;
      const termId = run.academic_term_id;

      const [entries, assignments, rooms, lecturerLinks, unavailable, classRules, roomBuildings, timeSlots] = await Promise.all([
        pool.query('SELECT * FROM schedule_entries WHERE schedule_run_id = $1', [req.params.id]),
        pool.query(`SELECT assignment.*, course.course_type, student_class.student_count, student_class.study_program_id
          FROM teaching_assignments assignment JOIN courses course ON course.id = assignment.course_id
          JOIN classes student_class ON student_class.id = assignment.class_id
          WHERE assignment.academic_term_id = $1 AND ($2::uuid IS NULL OR student_class.study_program_id = $2)`, [termId, run.study_program_id]),
        pool.query('SELECT * FROM rooms WHERE active = true'),
        pool.query('SELECT teaching_assignment_id, lecturer_id FROM teaching_assignment_lecturers'),
        pool.query('SELECT * FROM lecturer_unavailability'),
        pool.query('SELECT * FROM class_time_constraints'),
        pool.query('SELECT id, building_id FROM rooms'),
        pool.query('SELECT day_of_week, slot_number, starts_at, ends_at, teaching FROM time_slots'),
      ]);

      const lecturersByAssignment = {};
      for (const link of lecturerLinks.rows) {
        (lecturersByAssignment[link.teaching_assignment_id] ||= []).push(link.lecturer_id);
      }
      const buildingsByRoom = Object.fromEntries(roomBuildings.rows.map(room => [room.id, room.building_id]));
      const result = validateSchedule({
        entries: entries.rows,
        assignments: assignments.rows,
        rooms: rooms.rows,
        lecturersByAssignment,
        lecturerUnavailability: unavailable.rows,
        classTimeConstraints: classRules.rows,
        buildingsByRoom,
        timeSlots: timeSlots.rows,
      });

      await pool.query('UPDATE schedule_runs SET fitness_score = $1, hard_conflict_count = $1 WHERE id = $2', [result.fitness, req.params.id]);
      res.json(result);
    } catch (error) { next(error); }
  });

  return router;
}

async function getAccessibleRun(pool, req, res) {
  const result = await pool.query('SELECT * FROM schedule_runs WHERE id = $1', [req.params.id]);
  if (!result.rowCount) {
    res.status(404).json({ error: 'Jadwal tidak ditemukan.' });
    return null;
  }
  const run = result.rows[0];
  if (!hasGlobalScope(req.user) && !canAccessStudyProgram(req.user, run.study_program_id)) {
    res.status(403).json({ error: 'Jadwal berada di luar program studi Anda.' });
    return null;
  }
  return run;
}
