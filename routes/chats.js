const express = require('express');
const { getPool } = require('../database/connection');
const { validateUid, str } = require('../utils/validate');
const { serializeMessage } = require('../utils/serialize');
const { requireAuth } = require('../middleware/auth');
const chatService = require('../utils/chatService');

const router = express.Router();
router.use(requireAuth);

function parseId(v) {
  const n = Number.parseInt(v, 10);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

// Daftar percakapan milik pengguna yang login.
router.get('/', async (req, res, next) => {
  try {
    res.json({ chats: await chatService.listChats(req.session.userId) });
  } catch (err) {
    next(err);
  }
});

// Mulai percakapan dengan UID (atau buka yang sudah ada).
router.post('/', async (req, res, next) => {
  try {
    const uid = str(req.body && req.body.uid).trim();
    if (!validateUid(uid)) return res.status(404).json({ error: 'User Not Found' });
    const [rows] = await getPool().query('SELECT id FROM users WHERE uid = ?', [uid]);
    if (!rows.length) return res.status(404).json({ error: 'User Not Found' });
    const targetId = rows[0].id;
    if (targetId === req.session.userId) {
      return res.status(400).json({ error: 'Ini adalah UID Anda sendiri. Anda tidak bisa memulai chat dengan diri sendiri.' });
    }

    const { id, created } = await chatService.getOrCreatePrivate(req.session.userId, targetId);
    const [chat] = await chatService.listChats(req.session.userId, id);

    if (created) {
      // Beri tahu pengguna lain agar daftar chat-nya langsung diperbarui.
      const io = req.app.get('io');
      if (io) io.to(`user:${targetId}`).emit('chat:created', { conversationId: id });
    }
    res.status(created ? 201 : 200).json({ chat, created });
  } catch (err) {
    next(err);
  }
});

// Riwayat pesan (paginasi mundur: ?before=<id pesan>&limit=<n>).
router.get('/:id/messages', async (req, res, next) => {
  try {
    const convId = parseId(req.params.id);
    if (!convId) return res.status(404).json({ error: 'Percakapan tidak ditemukan.' });
    const userId = req.session.userId;
    const otherId = await chatService.getOtherMember(convId, userId);
    if (!otherId) return res.status(404).json({ error: 'Percakapan tidak ditemukan.' }); // bukan anggota

    let limit = parseId(req.query.limit) || 30;
    if (limit > 100) limit = 100;
    const before = parseId(req.query.before);

    const pool = getPool();
    const params = [convId];
    let cond = '';
    if (before) {
      cond = 'AND m.id < ?';
      params.push(before);
    }
    params.push(limit + 1);
    const [rows] = await pool.query(
      `SELECT m.id, m.conversation_id, m.body, m.created_at, u.uid AS sender_uid
         FROM messages m JOIN users u ON u.id = m.sender_id
        WHERE m.conversation_id = ? ${cond}
        ORDER BY m.id DESC LIMIT ?`,
      params
    );
    const hasMore = rows.length > limit;
    const page = rows.slice(0, limit).reverse();

    const [[other]] = await pool.query(
      'SELECT last_read_message_id AS r FROM conversation_members WHERE conversation_id = ? AND user_id = ?',
      [convId, otherId]
    );

    res.json({
      messages: page.map((r) => serializeMessage(r, r.sender_uid)),
      hasMore,
      otherLastRead: Number(other.r) || 0
    });
  } catch (err) {
    next(err);
  }
});

// Cadangan via REST untuk menandai dibaca (utamanya lewat Socket.IO).
router.post('/:id/read', async (req, res, next) => {
  try {
    const convId = parseId(req.params.id);
    const userId = req.session.userId;
    if (!convId) return res.status(404).json({ error: 'Percakapan tidak ditemukan.' });
    const otherId = await chatService.getOtherMember(convId, userId);
    if (!otherId) return res.status(404).json({ error: 'Percakapan tidak ditemukan.' });
    const upTo = await chatService.markRead(convId, userId);
    const io = req.app.get('io');
    if (io) {
      io.to(`user:${otherId}`).emit('messages:read', { conversationId: convId, upTo });
      io.to(`user:${userId}`).emit('chat:read-sync', { conversationId: convId });
    }
    res.json({ ok: true, upTo });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
