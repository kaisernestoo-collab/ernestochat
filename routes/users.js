const express = require('express');
const { getPool } = require('../database/connection');
const { validateUid } = require('../utils/validate');
const { publicUser } = require('../utils/serialize');
const { requireAuth } = require('../middleware/auth');
const { lookupLimiter } = require('../middleware/rateLimit');
const chatService = require('../utils/chatService');

const router = express.Router();
router.use(requireAuth);

// Cari pengguna lewat UID. Hanya mengembalikan data publik (tanpa email).
router.get('/uid/:uid', lookupLimiter, async (req, res, next) => {
  try {
    const uid = String(req.params.uid || '').trim();
    if (!validateUid(uid)) return res.status(404).json({ error: 'User Not Found' });

    const pool = getPool();
    const [rows] = await pool.query('SELECT * FROM users WHERE uid = ?', [uid]);
    if (!rows.length) return res.status(404).json({ error: 'User Not Found' });
    const target = rows[0];

    if (target.id === req.session.userId) {
      return res.json({ user: publicUser(target), self: true });
    }

    const [c] = await pool.query('SELECT 1 FROM contacts WHERE owner_id = ? AND contact_id = ?', [req.session.userId, target.id]);
    const chats = await chatService.listChats(req.session.userId);
    const existing = chats.find((x) => x.user.uid === target.uid);

    res.json({
      user: publicUser(target),
      self: false,
      isContact: c.length > 0,
      conversationId: existing ? existing.id : null
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
