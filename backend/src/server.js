require('dotenv').config();
const app = require('./app');
const db = require('./db');

async function start() {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET harus diatur dan memiliki minimal 32 karakter.');
  }
  await db.query('SELECT 1');
  const port = Number(process.env.PORT || 4000);
  app.listen(port, () => console.log(`CampusNav API berjalan pada http://localhost:${port}`));
}

start().catch((error) => {
  console.error('Gagal menjalankan CampusNav API:', error.message);
  process.exitCode = 1;
});
