import 'dotenv/config';
import { createApp } from './app.js';
import { pool } from './db.js';
import { ensureBootstrapAdmin } from './services/bootstrapAdmin.js';

const port = Number(process.env.PORT || 3000);
const app = createApp();

app.listen(port, async () => {
  try {
    await ensureBootstrapAdmin(pool);
    console.log(`OSS API listening on port ${port}`);
  } catch (error) {
    // API tetap menyala supaya endpoint kesehatan dan login dapat melaporkan masalah konfigurasi.
    console.error('Bootstrap administrator gagal:', error.message);
  }
});
