import express from 'express';
import cors from 'cors';
import { pool } from './db.js';
import { validateSchedule } from './validator.js';
import { authenticate, requireAdministrator, requireGlobalAdministrator } from './middleware/auth.js';
import { createAssignmentsRouter } from './routes/assignments.js';
import { createAuthRouter } from './routes/auth.js';
import { createImportsRouter } from './routes/imports.js';
import { createMasterDataRouter } from './routes/masterData.js';
import { createProgramAdminsRouter } from './routes/programAdmins.js';
import { createReportsRouter } from './routes/reports.js';
import { createSchedulesRouter } from './routes/schedules.js';
import { createTimeSlotsRouter } from './routes/timeSlots.js';

/** Rakit aplikasi Express dan pasang seluruh kelompok route API. */
export function createApp() {
  const app = express();
  const secret = process.env.JWT_SECRET;
  const protectedApi = [authenticate(secret, pool), requireAdministrator];
  const globalAdminApi = [authenticate(secret, pool), requireGlobalAdministrator];

  if (!secret || secret.length < 32) {
    console.warn('JWT_SECRET harus berupa secret acak dengan panjang sedikitnya 32 karakter.');
  }

  app.use(cors());
  app.use(express.json({ limit: '8mb' }));

  // Endpoint kesehatan tidak memerlukan sesi login.
  app.get('/health', async (_req, res) => {
    try {
      await pool.query('SELECT 1');
      res.json({ status: 'ok', database: 'ok' });
    } catch {
      res.status(503).json({ status: 'error', message: 'database unavailable' });
    }
  });

  // Setiap file route hanya menangani satu bagian aplikasi.
  app.use('/api', createAuthRouter(pool, secret, protectedApi));
  app.use('/api', createProgramAdminsRouter(pool, globalAdminApi));
  // Route fitur spesifik dipasang sebelum route CRUD umum agar endpoint DELETE milik fitur tetap tertangani.
  app.use('/api', createSchedulesRouter(pool, protectedApi, validateSchedule));
  app.use('/api', createReportsRouter(pool, protectedApi));
  app.use('/api', createAssignmentsRouter(pool, protectedApi));
  app.use('/api', createTimeSlotsRouter(pool, protectedApi, globalAdminApi));
  app.use('/api', createMasterDataRouter(pool, protectedApi, globalAdminApi));
  app.use('/api', createImportsRouter(pool, globalAdminApi));

  // Penangan error terakhir agar semua route mengirim format respons yang sama.
  app.use((error, _req, res, _next) => {
    console.error(error);
    res.status(500).json({
      error: 'internal_server_error',
      message: process.env.NODE_ENV === 'development' ? error.message : 'Terjadi kesalahan pada server.',
    });
  });

  return app;
}
