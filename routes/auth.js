const express = require('express');
const bcrypt = require('bcrypt');
const { getPool } = require('../database/connection');
const { validateRegister, str, EMAIL_RE } = require('../utils/validate');
const { generateUid } = require('../utils/uid');
const { selfUser } = require('../utils/serialize');
const { requireAuth } = require('../middleware/auth');
const { loginLimiter, registerLimiter } = require('../middleware/rateLimit');

const router = express.Router();
const BCRYPT_ROUNDS = 12;
// Hash palsu agar waktu respons login tetap mirip walau email tidak terdaftar.
const DUMMY_HASH = bcrypt.hashSync('dummy-password-ernesto', BCRYPT_ROUNDS);

function regenerate(req) {
  return new Promise((resolve, reject) => req.session.regenerate((e) => (e ? reject(e) : resolve())));
}
function save(req) {
  return new Promise((resolve, reject) => req.session.save((e) => (e ? reject(e) : resolve())));
}

router.post('/register', registerLimiter, async (req, res, next) => {
  try {
    const { errors, values } = validateRegister(req.body || {});
    if (errors.length) return res.status(400).json({ error: errors[0], errors });

    const hash = await bcrypt.hash(values.password, BCRYPT_ROUNDS);
    const pool = getPool();
    let userId = null;

    for (let attempt = 0; attempt < 10 && !userId; attempt++) {
      try {
        const [r] = await pool.query(
          'INSERT INTO users (uid, username, email, password_hash, display_name) VALUES (?, ?, ?, ?, ?)',
          [generateUid(), values.username, values.email, hash, values.display_name]
        );
        userId = r.insertId;
      } catch (err) {
        if (err.code !== 'ER_DUP_ENTRY') throw err;
        const msg = String(err.sqlMessage || err.message);
        if (msg.includes('uq_users_username')) return res.status(409).json({ error: 'Username sudah dipakai.' });
        if (msg.includes('uq_users_email')) return res.status(409).json({ error: 'Email sudah terdaftar.' });
        // Selain itu: UID bentrok -> coba UID lain.
      }
    }
    if (!userId) return res.status(500).json({ error: 'Gagal membuat UID unik. Coba lagi.' });

    await regenerate(req);
    req.session.userId = userId;
    await save(req);

    const [[row]] = await pool.query('SELECT * FROM users WHERE id = ?', [userId]);
    res.status(201).json({ user: selfUser(row) });
  } catch (err) {
    next(err);
  }
});

router.post('/login', loginLimiter, async (req, res, next) => {
  try {
    const email = str(req.body && req.body.email).trim().toLowerCase();
    const password = str(req.body && req.body.password);
    if (!EMAIL_RE.test(email) || !password || password.length > 72) {
      return res.status(400).json({ error: 'Email dan password wajib diisi dengan benar.' });
    }
    const [rows] = await getPool().query('SELECT * FROM users WHERE email = ?', [email]);
    const user = rows[0];
    const ok = await bcrypt.compare(password, user ? user.password_hash : DUMMY_HASH);
    if (!user || !ok) return res.status(401).json({ error: 'Email atau password salah.' });

    await regenerate(req); // cegah session fixation
    req.session.userId = user.id;
    await save(req);
    res.json({ user: selfUser(user) });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', (req, res, next) => {
  const sid = req.sessionID;
  req.session.destroy((err) => {
    if (err) return next(err);
    const io = req.app.get('io');
    if (io) io.in(`sess:${sid}`).disconnectSockets(true); // putuskan socket dari session ini
    res.clearCookie('ernesto.sid');
    res.json({ ok: true });
  });
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const [rows] = await getPool().query('SELECT * FROM users WHERE id = ?', [req.session.userId]);
    if (!rows.length) {
      return req.session.destroy(() => res.status(401).json({ error: 'Anda belum login.' }));
    }
    res.json({ user: selfUser(rows[0]) });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
