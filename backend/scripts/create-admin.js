require('dotenv').config();
const bcrypt = require('bcryptjs');
const db = require('../src/db');

async function createAdmin() {
  const username = process.env.BOOTSTRAP_ADMIN_USERNAME;
  const email = process.env.BOOTSTRAP_ADMIN_EMAIL;
  const name = process.env.BOOTSTRAP_ADMIN_NAME;
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD;
  if (!username || !email || !name || !password || password.length < 12) {
    throw new Error('Atur username, email, nama, dan password bootstrap (minimal 12 karakter) di .env.');
  }
  const hash = await bcrypt.hash(password, 12);
  await db.execute(
    `INSERT INTO users (username, email, password, nama_lengkap, role, is_active)
     VALUES (?, ?, ?, ?, 'super_admin', 1)`,
    [username, email, hash, name]
  );
  console.log(`Akun super_admin "${username}" berhasil dibuat.`);
}

createAdmin()
  .catch((error) => {
    console.error('Gagal membuat akun admin:', error.message);
    process.exitCode = 1;
  })
  .finally(() => db.end());
