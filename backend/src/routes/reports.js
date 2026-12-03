import { Router } from 'express';
import { canAccessStudyProgram, hasGlobalScope } from '../middleware/auth.js';

/** Rekap dan okupansi hanya dihitung dari satu versi jadwal yang dipilih. */
export function createReportsRouter(pool, protectedApi) {
  const router = Router();

  router.get('/reports/lecturer-load', ...protectedApi, async (req, res, next) => {
    try {
      const run = await getAccessibleRun(pool, req.query.schedule_run_id, req, res);
      if (!run) return;
      const globalScope = hasGlobalScope(req.user);
      const studyProgramIds = req.user.studyProgramIds || [];
      const lecturers = await pool.query(
        `SELECT lecturer.id, lecturer.employee_number, lecturer.full_name, lecturer.max_weekly_sks,
          COALESCE(SUM(CASE WHEN entry.id IS NOT NULL
            THEN COALESCE(assignment.required_sks, (course.theory_sks + course.practical_sks)::numeric)
            ELSE 0 END), 0)::numeric(10,2) scheduled_sks,
          COUNT(DISTINCT entry.id)::int scheduled_courses
        FROM lecturers lecturer
        LEFT JOIN teaching_assignment_lecturers link ON link.lecturer_id = lecturer.id
        LEFT JOIN teaching_assignments assignment ON assignment.id = link.teaching_assignment_id
        LEFT JOIN courses course ON course.id = assignment.course_id
        LEFT JOIN schedule_entries entry ON entry.teaching_assignment_id = assignment.id AND entry.schedule_run_id = $1
        WHERE ($2::boolean OR EXISTS (
          SELECT 1 FROM teaching_assignment_lecturers scope_link
          JOIN teaching_assignments scope_assignment ON scope_assignment.id = scope_link.teaching_assignment_id
          JOIN classes scope_class ON scope_class.id = scope_assignment.class_id
          WHERE scope_link.lecturer_id = lecturer.id AND scope_class.study_program_id = ANY($3::uuid[])
        ))
        GROUP BY lecturer.id
        ORDER BY scheduled_sks DESC, lecturer.full_name`,
        [run.id, globalScope, studyProgramIds],
      );

      const details = await pool.query(
        `SELECT lecturer.id lecturer_id, lecturer.full_name, lecturer.employee_number,
          assignment.id assignment_id,
          course.code course_code, course.name course_name, student_class.code class_code,
          program.code program_code, run.academic_year, run.semester,
          entry.day_of_week, entry.start_slot, entry.duration_slots,
          start_slot.starts_at, end_slot.ends_at,
          COALESCE(assignment.required_sks, (course.theory_sks + course.practical_sks)::numeric)::numeric(10,2) scheduled_sks
        FROM schedule_entries entry
        JOIN teaching_assignments assignment ON assignment.id = entry.teaching_assignment_id
        JOIN courses course ON course.id = assignment.course_id
        JOIN classes student_class ON student_class.id = assignment.class_id
        JOIN study_programs program ON program.id = student_class.study_program_id
        JOIN academic_terms run ON run.id = assignment.academic_term_id
        JOIN teaching_assignment_lecturers link ON link.teaching_assignment_id = assignment.id
        JOIN lecturers lecturer ON lecturer.id = link.lecturer_id
        LEFT JOIN time_slots start_slot ON start_slot.day_of_week = entry.day_of_week AND start_slot.slot_number = entry.start_slot
        LEFT JOIN time_slots end_slot ON end_slot.day_of_week = entry.day_of_week
          AND end_slot.slot_number = entry.start_slot + entry.duration_slots - 1
        WHERE entry.schedule_run_id = $1 AND ($2::boolean OR student_class.study_program_id = ANY($3::uuid[]))
        ORDER BY lecturer.full_name, entry.day_of_week, entry.start_slot, course.code`,
        [run.id, globalScope, studyProgramIds],
      );
      res.json({ run, lecturers: lecturers.rows, details: details.rows });
    } catch (error) { next(error); }
  });

  router.get('/reports/occupancy', ...protectedApi, async (req, res, next) => {
    try {
      const run = await getAccessibleRun(pool, req.query.schedule_run_id, req, res);
      if (!run) return;
      const globalScope = hasGlobalScope(req.user);
      const studyProgramIds = req.user.studyProgramIds || [];
      const [timeSlots, entries] = await Promise.all([
        pool.query('SELECT day_of_week, slot_number, starts_at, ends_at, teaching FROM time_slots ORDER BY day_of_week, slot_number'),
        pool.query(
          `SELECT entry.id, entry.day_of_week, entry.start_slot, entry.duration_slots,
            course.code course_code, course.name course_name,
            student_class.id class_id, student_class.code class_code,
            program.id study_program_id, program.code program_code, program.name program_name,
            room.id room_id, room.code room_code, room.capacity, room.room_type,
            building.code building_code, building.name building_name,
            start_slot.starts_at, end_slot.ends_at,
            COALESCE(lecturer_list.names, '') lecturers
          FROM schedule_entries entry
          JOIN teaching_assignments assignment ON assignment.id = entry.teaching_assignment_id
          JOIN courses course ON course.id = assignment.course_id
          JOIN classes student_class ON student_class.id = assignment.class_id
          JOIN study_programs program ON program.id = student_class.study_program_id
          JOIN rooms room ON room.id = entry.room_id
          JOIN buildings building ON building.id = room.building_id
          LEFT JOIN time_slots start_slot ON start_slot.day_of_week = entry.day_of_week AND start_slot.slot_number = entry.start_slot
          LEFT JOIN time_slots end_slot ON end_slot.day_of_week = entry.day_of_week
            AND end_slot.slot_number = entry.start_slot + entry.duration_slots - 1
          LEFT JOIN LATERAL (
            SELECT string_agg(lecturer.full_name, ', ' ORDER BY lecturer.full_name) names
            FROM teaching_assignment_lecturers link JOIN lecturers lecturer ON lecturer.id = link.lecturer_id
            WHERE link.teaching_assignment_id = assignment.id
          ) lecturer_list ON true
          WHERE entry.schedule_run_id = $1 AND ($2::boolean OR student_class.study_program_id = ANY($3::uuid[]))
          ORDER BY entry.day_of_week, entry.start_slot, course.code`,
          [run.id, globalScope, studyProgramIds],
        ),
      ]);
      res.json({ run, timeSlots: timeSlots.rows, entries: entries.rows });
    } catch (error) { next(error); }
  });

  return router;
}

async function getAccessibleRun(pool, runId, req, res) {
  if (!runId) {
    res.status(400).json({ error: 'Pilih jadwal terlebih dahulu.' });
    return null;
  }
  const result = await pool.query(
    `SELECT run.*, term.academic_year, term.semester, program.code program_code, program.name program_name,
       (SELECT count(*) FROM schedule_entries entry WHERE entry.schedule_run_id = run.id)::int entry_count
     FROM schedule_runs run JOIN academic_terms term ON term.id = run.academic_term_id
     LEFT JOIN study_programs program ON program.id = run.study_program_id WHERE run.id = $1`,
    [runId],
  );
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
