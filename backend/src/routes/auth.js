const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../db');
const AppError = require('../errors');
const { authenticate } = require('../middleware/auth');
const { normalizeRole } = require('../roles');

const router = express.Router();

router.post('/login', async (req, res, next) => {
  try {
    const { username, password } = req.body;
    if (typeof username !== 'string' || typeof password !== 'string' || !username || !password) {
      throw new AppError(400, 'Username dan password wajib diisi.');
    }
    const [rows] = await db.execute(
      'SELECT id, username, email, password, nama_lengkap, role FROM users WHERE username = ? AND is_active = 1',
      [username.trim()]
    );
    const user = rows[0];
    if (!user || !(await bcrypt.compare(password, user.password))) {
      throw new AppError(401, 'Username atau password salah.');
    }
    user.role = normalizeRole(user.role);
    const token = jwt.sign(
      { sub: String(user.id), role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
    );
    delete user.password;
    res.json({ token, user });
  } catch (error) {
    next(error);
  }
});

router.get('/me', authenticate, (req, res) => res.json({ user: req.user }));

module.exports = router;
