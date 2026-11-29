const express = require('express');
const { getPool } = require('../database/connection');
const { validateUid, str } = require('../utils/validate');
const { publicUser } = require('../utils/serialize');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const [rows] = await getPool().query(
      `SELECT u.* FROM contacts c JOIN users u ON u.id = c.contact_id
        WHERE c.owner_id = ? ORDER BY u.display_name ASC`,
      [req.session.userId]
    );
    res.json({ contacts: rows.map(publicUser) });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const uid = str(req.body && req.body.uid).trim();
    if (!validateUid(uid)) return res.status(404).json({ error: 'User Not Found' });
    const pool = getPool();
    const [rows] = await pool.query('SELECT * FROM users WHERE uid = ?', [uid]);
    if (!rows.length) return res.status(404).json({ error: 'User Not Found' });
    const target = rows[0];
    if (target.id === req.session.userId) {
      return res.status(400).json({ error: 'Anda tidak bisa menambahkan diri sendiri sebagai kontak.' });
    }
    const [r] = await pool.query('INSERT IGNORE INTO contacts (owner_id, contact_id) VALUES (?, ?)', [req.session.userId, target.id]);
    if (r.affectedRows === 0) return res.status(409).json({ error: 'Pengguna ini sudah ada di kontak Anda.' });
    res.status(201).json({ contact: publicUser(target) });
  } catch (err) {
    next(err);
  }
});

router.delete('/:uid', async (req, res, next) => {
  try {
    const uid = String(req.params.uid || '').trim();
    if (!validateUid(uid)) return res.status(404).json({ error: 'Kontak tidak ditemukan.' });
    const [r] = await getPool().query(
      `DELETE c FROM contacts c JOIN users u ON u.id = c.contact_id
        WHERE c.owner_id = ? AND u.uid = ?`,
      [req.session.userId, uid]
    );
    if (r.affectedRows === 0) return res.status(404).json({ error: 'Kontak tidak ditemukan.' });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
