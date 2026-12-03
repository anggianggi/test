-- Bind a scheduling run to one study program when a scoped program admin creates it.
ALTER TABLE schedule_runs
  ADD COLUMN IF NOT EXISTS study_program_id uuid REFERENCES study_programs(id);

CREATE INDEX IF NOT EXISTS idx_schedule_runs_study_program
  ON schedule_runs(study_program_id, created_at DESC);

-- Recover the program scope for older runs whose entries all belong to one program.
WITH run_programs AS (
  SELECT entry.schedule_run_id,
    (array_agg(DISTINCT student_class.study_program_id))[1] study_program_id
  FROM schedule_entries entry
  JOIN teaching_assignments assignment ON assignment.id = entry.teaching_assignment_id
  JOIN classes student_class ON student_class.id = assignment.class_id
  GROUP BY entry.schedule_run_id
  HAVING count(DISTINCT student_class.study_program_id) = 1
)
UPDATE schedule_runs run SET study_program_id = run_programs.study_program_id
FROM run_programs WHERE run.id = run_programs.schedule_run_id AND run.study_program_id IS NULL;

-- Keep imported and manually maintained buildings visible as master data.
ALTER TABLE buildings
  ADD COLUMN IF NOT EXISTS active boolean NOT NULL DEFAULT true;

CREATE INDEX IF NOT EXISTS idx_time_slots_day_slot
  ON time_slots(day_of_week, slot_number);
