import bcrypt from 'bcryptjs';

/** Buat akun administrator awal atau pastikan perannya tersedia. */
export async function ensureBootstrapAdmin(pool) {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    console.warn('ADMIN_EMAIL/ADMIN_PASSWORD belum diatur; administrator awal tidak dibuat.');
    return;
  }
  if (password.length < 12) throw new Error('ADMIN_PASSWORD harus terdiri dari sedikitnya 12 karakter.');

  const existingUser = await pool.query(
    'SELECT id FROM users WHERE lower(email) = lower($1)',
    [email],
  );

  let userId;
  if (existingUser.rowCount) {
    userId = existingUser.rows[0].id;
  } else {
    const passwordHash = await bcrypt.hash(password, 12);
    const createdUser = await pool.query(
      'INSERT INTO users(email, full_name, password_hash) VALUES($1, $2, $3) RETURNING id',
      [email, 'Administrator OSS', passwordHash],
    );
    userId = createdUser.rows[0].id;
    console.log(`Administrator awal dibuat: ${email}`);
  }

  const superAdmin = await pool.query("SELECT id FROM roles WHERE code = 'SUPER_ADMIN'");
  if (superAdmin.rowCount) {
    await pool.query(
      'INSERT INTO user_roles(user_id, role_id) VALUES($1, $2) ON CONFLICT DO NOTHING',
      [userId, superAdmin.rows[0].id],
    );
  }
}
