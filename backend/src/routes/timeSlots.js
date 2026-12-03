import { Router } from 'express';

/** CRUD slot waktu; slot yang sedang dipakai jadwal tidak dapat dihapus/dinonaktifkan. */
export function createTimeSlotsRouter(pool, protectedApi, globalAdminApi) {
  const router = Router();
  const isUuid = value => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(value));

  router.get('/time-slots', ...protectedApi, async (_req, res, next) => {
    try {
      const sql = `SELECT id, day_of_week, slot_number, starts_at, ends_at, teaching
        FROM time_slots ORDER BY day_of_week, slot_number`;
      res.json((await pool.query(sql)).rows);
    } catch (error) { next(error); }
  });

  router.delete('/time-slots', ...globalAdminApi, async (req, res, next) => {
    await deleteSlots(pool, null, res, next);
  });

  router.delete('/time-slots/selected', ...globalAdminApi, async (req, res, next) => {
    const ids = req.body?.ids;
    if (!Array.isArray(ids) || !ids.length || ids.length > 500 || ids.some(id => !isUuid(id)) || new Set(ids).size !== ids.length) {
      return res.status(400).json({ error: 'Pilih satu sampai 500 timeslot yang valid.' });
    }
    await deleteSlots(pool, ids, res, next);
  });

  router.post('/time-slots', ...globalAdminApi, async (req, res, next) => {
    const slot = normalizeSlot(req.body);
    const error = validateSlot(slot);
    if (error) return res.status(400).json({ error });
    try {
      const overlap = await hasOverlap(pool, slot);
      if (overlap) return res.status(409).json({ error: 'Rentang waktu bertumpang tindih dengan slot lain pada hari yang sama.' });
      const result = await pool.query(
        `INSERT INTO time_slots(day_of_week, slot_number, starts_at, ends_at, teaching)
         VALUES($1, $2, $3, $4, $5) RETURNING *`,
        [slot.day_of_week, slot.slot_number, slot.starts_at, slot.ends_at, slot.teaching],
      );
      res.status(201).json(result.rows[0]);
    } catch (queryError) {
      if (queryError.code === '23505') return res.status(409).json({ error: 'Nomor slot tersebut sudah digunakan pada hari yang dipilih.' });
      next(queryError);
    }
  });

  router.put('/time-slots/:id', ...globalAdminApi, async (req, res, next) => {
    const slot = normalizeSlot(req.body);
    const error = validateSlot(slot);
    if (error) return res.status(400).json({ error });
    try {
      const current = await pool.query('SELECT * FROM time_slots WHERE id = $1', [req.params.id]);
      if (!current.rowCount) return res.status(404).json({ error: 'Timeslot tidak ditemukan.' });
      const old = current.rows[0];
      if ((String(old.day_of_week) !== String(slot.day_of_week) || String(old.slot_number) !== String(slot.slot_number) || !slot.teaching)
        && await isSlotInUse(pool, old.day_of_week, old.slot_number)) {
        return res.status(409).json({ error: 'Hari, nomor slot, atau status mengajar tidak dapat diubah karena slot sedang dipakai jadwal.' });
      }
      const overlap = await hasOverlap(pool, slot, req.params.id);
      if (overlap) return res.status(409).json({ error: 'Rentang waktu bertumpang tindih dengan slot lain pada hari yang sama.' });
      const result = await pool.query(
        `UPDATE time_slots SET day_of_week = $1, slot_number = $2, starts_at = $3, ends_at = $4, teaching = $5
         WHERE id = $6 RETURNING *`,
        [slot.day_of_week, slot.slot_number, slot.starts_at, slot.ends_at, slot.teaching, req.params.id],
      );
      res.json(result.rows[0]);
    } catch (queryError) {
      if (queryError.code === '23505') return res.status(409).json({ error: 'Nomor slot tersebut sudah digunakan pada hari yang dipilih.' });
      next(queryError);
    }
  });

  router.delete('/time-slots/:id', ...globalAdminApi, async (req, res, next) => {
    try {
      const slot = await pool.query('SELECT day_of_week, slot_number FROM time_slots WHERE id = $1', [req.params.id]);
      if (!slot.rowCount) return res.status(404).json({ error: 'Timeslot tidak ditemukan.' });
      if (await isSlotInUse(pool, slot.rows[0].day_of_week, slot.rows[0].slot_number)) {
        return res.status(409).json({ error: 'Timeslot dipakai jadwal. Hapus atau pindahkan jadwal terkait terlebih dahulu.' });
      }
      await pool.query('DELETE FROM time_slots WHERE id = $1', [req.params.id]);
      res.status(204).end();
    } catch (error) { next(error); }
  });

  return router;
}

async function deleteSlots(pool, ids, res, next) {
  const client = await pool.connect();
  let transactionStarted = false;
  try {
    await client.query('BEGIN');
    transactionStarted = true;
    const slots = ids
      ? await client.query('SELECT id, day_of_week, slot_number FROM time_slots WHERE id = ANY($1::uuid[]) FOR UPDATE', [ids])
      : await client.query('SELECT id, day_of_week, slot_number FROM time_slots FOR UPDATE');
    if (ids && slots.rowCount !== ids.length) {
      await client.query('ROLLBACK');
      transactionStarted = false;
      return res.status(404).json({ error: 'Sebagian timeslot tidak ditemukan. Muat ulang tabel lalu pilih kembali.' });
    }
    for (const slot of slots.rows) {
      if (await isSlotInUse(client, slot.day_of_week, slot.slot_number)) {
        await client.query('ROLLBACK');
        transactionStarted = false;
        return res.status(409).json({ error: 'Timeslot yang dipilih dipakai jadwal. Hapus atau pindahkan jadwal terkait terlebih dahulu.' });
      }
    }
    const deleted = ids
      ? await client.query('DELETE FROM time_slots WHERE id = ANY($1::uuid[]) RETURNING id', [ids])
      : await client.query('DELETE FROM time_slots RETURNING id');
    await client.query('COMMIT');
    transactionStarted = false;
    res.json({ deletedCount: deleted.rowCount });
  } catch (error) {
    if (transactionStarted) await client.query('ROLLBACK');
    next(error);
  } finally { client.release(); }
}

function normalizeSlot(body = {}) {
  return {
    day_of_week: Number(body.day_of_week),
    slot_number: Number(body.slot_number),
    starts_at: String(body.starts_at || '').slice(0, 8),
    ends_at: String(body.ends_at || '').slice(0, 8),
    teaching: body.teaching !== false && body.teaching !== 'false',
  };
}

function validateSlot(slot) {
  if (!Number.isInteger(slot.day_of_week) || slot.day_of_week < 1 || slot.day_of_week > 7) return 'Hari harus bernilai 1 sampai 7.';
  if (!Number.isInteger(slot.slot_number) || slot.slot_number < 1) return 'Nomor timeslot harus berupa bilangan positif.';
  if (!isTime(slot.starts_at) || !isTime(slot.ends_at) || slot.starts_at >= slot.ends_at) {
    return 'Jam mulai dan selesai wajib valid; jam selesai harus setelah jam mulai.';
  }
  return null;
}

function isTime(value) {
  if (!/^\d{2}:\d{2}(:\d{2})?$/.test(value)) return false;
  const [hour, minute, second = '00'] = value.split(':').map(Number);
  return hour <= 23 && minute <= 59 && second <= 59;
}

async function hasOverlap(pool, slot, excludeId = null) {
  const result = await pool.query(
    `SELECT 1 FROM time_slots
     WHERE day_of_week = $1 AND starts_at < $3 AND ends_at > $2
       AND ($4::uuid IS NULL OR id <> $4::uuid) LIMIT 1`,
    [slot.day_of_week, slot.starts_at, slot.ends_at, excludeId],
  );
  return result.rowCount > 0;
}

async function isSlotInUse(pool, day, slotNumber) {
  const result = await pool.query(
    `SELECT 1 FROM schedule_entries
     WHERE day_of_week = $1 AND start_slot <= $2
       AND start_slot + duration_slots - 1 >= $2 LIMIT 1`,
    [day, slotNumber],
  );
  return result.rowCount > 0;
}
