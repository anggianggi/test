import pg from 'pg';

const { Pool } = pg;

// Satu connection pool dipakai oleh seluruh route API.
export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 15,
  idleTimeoutMillis: 30_000,
});
