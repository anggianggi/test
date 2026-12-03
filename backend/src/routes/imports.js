import { Router } from 'express';

/** Import Excel dibatasi ke jenis data yang sudah diizinkan. Satu file disimpan sebagai satu transaksi. */
export function createImportsRouter(pool, globalAdminApi) {
  const router = Router();

  router.post('/import/:entity', ...globalAdminApi, async (req, res, next) => {
    const { entity } = req.params;
    const rows = req.body?.rows;
    if (!Array.isArray(rows) || rows.length === 0) return res.status(400).json({ error: 'File tidak memiliki baris data.' });
    if (rows.length > 2000) return res.status(413).json({ error: 'Maksimal 2.000 baris per impor.' });

    const client = await pool.connect();
    let inserted = 0;
    const failedRows = [];

    try {
      await client.query('BEGIN');
      for (let index = 0; index < rows.length; index += 1) {
        const row = rows[index];
        try {
          await importOneRow(client, entity, row);
          inserted += 1;
        } catch (error) {
          failedRows.push({ row: index + 2, message: error.message });
        }
      }

      if (failedRows.length) {
        await client.query('ROLLBACK');
        return res.status(422).json({
          error: 'Impor dibatalkan karena ada baris tidak valid. Tidak ada data yang disimpan.',
          inserted: 0,
          failed: failedRows.slice(0, 30),
          totalFailed: failedRows.length,
        });
      }

      await client.query('COMMIT');
      res.json({ inserted, failed: [] });
    } catch (error) {
      await client.query('ROLLBACK');
      next(error);
    } finally { client.release(); }
  });

  return router;
}

/** Simpan satu baris import sesuai entity. Kode relasi di Excel dicari ke ID database. */
async function importOneRow(client, entity, row) {
  if (!row || typeof row !== 'object' || Array.isArray(row)) throw new Error('Baris Excel tidak valid.');
  if (entity === 'buildings') {
    const code = String(row.code || '').trim();
    const name = String(row.name || '').trim();
    if (!code || !name) throw new Error('Kode dan nama gedung wajib diisi.');
    return client.query(
      'INSERT INTO buildings(code, name) VALUES($1, $2) ON CONFLICT(code) DO UPDATE SET name = EXCLUDED.name, active = true',
      [code, name],
    );
  }
  if (entity === 'departments') {
    if (!String(row.code || '').trim() || !String(row.name || '').trim()) throw new Error('Kode dan nama jurusan wajib diisi.');
    return client.query(
      'INSERT INTO departments(code, name) VALUES($1, $2) ON CONFLICT(code) DO UPDATE SET name = EXCLUDED.name',
      [String(row.code || '').trim(), String(row.name || '').trim()],
    );
  }
  if (entity === 'lecturers') {
    if (!String(row.employee_number || '').trim()) throw new Error('NIP atau ID dosen wajib diisi agar impor tidak membuat data ganda.');
    if (!String(row.full_name || '').trim()) throw new Error('Nama dosen wajib diisi.');
    return client.query(
      'INSERT INTO lecturers(employee_number, full_name, email, max_weekly_sks) VALUES($1, $2, $3, $4) ON CONFLICT(employee_number) DO UPDATE SET full_name = EXCLUDED.full_name, email = EXCLUDED.email, max_weekly_sks = EXCLUDED.max_weekly_sks',
      [row.employee_number || null, String(row.full_name || '').trim(), row.email || null, row.max_weekly_sks || null],
    );
  }
  if (entity === 'courses') {
    if (!String(row.code || '').trim() || !String(row.name || '').trim()) throw new Error('Kode dan nama mata kuliah wajib diisi.');
    return client.query(
      'INSERT INTO courses(code, name, theory_sks, practical_sks, course_type) VALUES($1, $2, $3, $4, $5) ON CONFLICT(code) DO UPDATE SET name = EXCLUDED.name, theory_sks = EXCLUDED.theory_sks, practical_sks = EXCLUDED.practical_sks, course_type = EXCLUDED.course_type',
      [String(row.code || '').trim(), String(row.name || '').trim(), Number(row.theory_sks || 0), Number(row.practical_sks || 0), row.course_type || 'THEORY'],
    );
  }
  if (entity === 'programs') {
    if (!String(row.code || '').trim() || !String(row.name || '').trim()) throw new Error('Kode dan nama program studi wajib diisi.');
    const department = await client.query('SELECT id FROM departments WHERE code = $1', [String(row.department_code || '').trim()]);
    if (!department.rowCount) throw new Error(`Jurusan ${row.department_code} tidak ditemukan.`);
    return client.query(
      'INSERT INTO study_programs(department_id, code, name) VALUES($1, $2, $3) ON CONFLICT(department_id, code) DO UPDATE SET name = EXCLUDED.name',
      [department.rows[0].id, String(row.code || '').trim(), String(row.name || '').trim()],
    );
  }
  if (entity === 'curricula') {
    const programId = await resolveProgramId(client, row.program_code);
    return client.query(
      'INSERT INTO curricula(study_program_id, code, name, year) VALUES($1, $2, $3, $4) ON CONFLICT(study_program_id, code) DO UPDATE SET name = EXCLUDED.name, year = EXCLUDED.year',
      [programId, String(row.code || '').trim(), String(row.name || '').trim(), row.year || null],
    );
  }
  if (entity === 'classes') {
    if (!String(row.code || '').trim()) throw new Error('Kode kelas wajib diisi.');
    const programId = await resolveProgramId(client, row.program_code);
    return client.query(
      'INSERT INTO classes(study_program_id, code, cohort_year, semester_number, student_count) VALUES($1, $2, $3, $4, $5) ON CONFLICT(study_program_id, code) DO UPDATE SET cohort_year = EXCLUDED.cohort_year, semester_number = EXCLUDED.semester_number, student_count = EXCLUDED.student_count',
      [programId, String(row.code || '').trim(), row.cohort_year || null, row.semester_number || null, Number(row.student_count || 0)],
    );
  }
  if (entity === 'rooms') {
    const buildingCode = String(row.building_code || '').trim();
    const buildingName = String(row.building_name || '').trim();
    const code = String(row.code || '').trim();
    const capacity = Number(row.capacity);
    const roomType = String(row.room_type || 'THEORY').trim().toUpperCase();
    if (!buildingCode || !buildingName || !code) throw new Error('Kode/nama gedung dan kode ruang wajib diisi.');
    if (!Number.isInteger(capacity) || capacity <= 0) throw new Error('Kapasitas harus berupa bilangan bulat positif.');
    if (!['THEORY', 'LAB', 'COMBINED'].includes(roomType)) throw new Error('room_type harus THEORY, LAB, atau COMBINED.');
    const building = await client.query(
      'INSERT INTO buildings(code, name) VALUES($1, $2) ON CONFLICT(code) DO UPDATE SET name = EXCLUDED.name, active = true RETURNING id',
      [buildingCode, buildingName],
    );
    return client.query(
      `INSERT INTO rooms(building_id, code, capacity, room_type) VALUES($1, $2, $3, $4)
       ON CONFLICT(building_id, code) DO UPDATE SET capacity = EXCLUDED.capacity, room_type = EXCLUDED.room_type, active = true`,
      [building.rows[0].id, code, capacity, roomType],
    );
  }
  throw new Error('Jenis impor tidak didukung.');
}

async function resolveProgramId(client, programCode) {
  const code = String(programCode || '').trim();
  const result = await client.query('SELECT id FROM study_programs WHERE code = $1 LIMIT 2', [code]);
  if (!result.rowCount) throw new Error(`Program studi ${code || '(kosong)'} tidak ditemukan.`);
  if (result.rowCount > 1) throw new Error(`Kode program studi ${code} tidak unik; periksa data jurusan.`);
  return result.rows[0].id;
}
