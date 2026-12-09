const jwt = require('jsonwebtoken');
const db = require('../db');
const AppError = require('../errors');
const { normalizeRole } = require('../roles');

async function authenticate(req, res, next) {
  const header = req.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next(new AppError(401, 'Autentikasi diperlukan.'));

  try {
    const claims = jwt.verify(token, process.env.JWT_SECRET);
    const [users] = await db.execute(
      'SELECT id, username, email, nama_lengkap, role FROM users WHERE id = ? AND is_active = 1',
      [claims.sub]
    );
    if (!users.length) return next(new AppError(401, 'Akun tidak aktif atau tidak ditemukan.'));
    req.user = { ...users[0], role: normalizeRole(users[0].role) };
    next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError || error instanceof jwt.TokenExpiredError) {
      return next(new AppError(401, 'Token tidak valid atau sudah kedaluwarsa.'));
    }
    next(error);
  }
}

function allowRoles(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new AppError(403, 'Anda tidak memiliki izin untuk tindakan ini.'));
    }
    next();
  };
}

module.exports = { authenticate, allowRoles };
