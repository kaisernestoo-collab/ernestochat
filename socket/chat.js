const { getPool } = require('../database/connection');
const chatService = require('../utils/chatService');
const presence = require('../utils/presence');
const { serializeMessage } = require('../utils/serialize');

const MAX_BODY = 2000;

function toId(v) {
  const n = Number.parseInt(v, 10);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

// Pembatas laju sederhana per koneksi: maks 20 pesan per 10 detik.
function makeLimiter(max, windowMs) {
  let stamps = [];
  return () => {
    const now = Date.now();
    stamps = stamps.filter((t) => now - t < windowMs);
    if (stamps.length >= max) return false;
    stamps.push(now);
    return true;
  };
}

async function broadcastPresence(io, userId, uid, online, lastSeen) {
  try {
    const peers = await chatService.presencePeers(userId);
    for (const id of peers) {
      io.to(`user:${id}`).emit('presence:update', { uid, online, lastSeen });
    }
  } catch (err) {
    console.error('[Socket] Gagal menyiarkan status online:', err.message);
  }
}

module.exports = function registerChatSocket(io) {
  io.on('connection', async (socket) => {
    const userId = socket.data.userId;
    const uid = socket.data.uid;

    socket.join(`user:${userId}`);
    socket.join(`sess:${socket.data.sessionId}`);

    if (presence.add(userId, socket.id)) {
      broadcastPresence(io, userId, uid, true, null);
    }

    const allowSend = makeLimiter(20, 10000);

    // Kirim pesan. Klien menerima ack {ok, message} atau {ok:false, error}.
    socket.on('message:send', async (payload, ack) => {
      const reply = typeof ack === 'function' ? ack : () => {};
      try {
        if (!allowSend()) return reply({ ok: false, error: 'Terlalu cepat. Tunggu sebentar.' });
        if (!payload || typeof payload !== 'object') return reply({ ok: false, error: 'Data tidak valid.' });

        const convId = toId(payload.conversationId);
        const body = typeof payload.body === 'string' ? payload.body.replace(/\r\n/g, '\n').trim() : '';
        const clientId = typeof payload.clientId === 'string' ? payload.clientId.slice(0, 64) : null;
        if (!convId) return reply({ ok: false, error: 'Percakapan tidak valid.' });
        if (!body) return reply({ ok: false, error: 'Pesan tidak boleh kosong.' });
        if (body.length > MAX_BODY) return reply({ ok: false, error: `Pesan maksimal ${MAX_BODY} karakter.` });

        // Hanya anggota percakapan yang boleh mengirim.
        const otherId = await chatService.getOtherMember(convId, userId);
        if (!otherId) return reply({ ok: false, error: 'Percakapan tidak ditemukan.' });

        const row = await chatService.insertMessage(convId, userId, body);
        const message = serializeMessage(row, uid, clientId);
        io.to(`user:${userId}`).to(`user:${otherId}`).emit('message:new', message);
        reply({ ok: true, message });
      } catch (err) {
        console.error('[Socket] message:send gagal:', err.message);
        reply({ ok: false, error: 'Pesan gagal disimpan. Coba lagi.' });
      }
    });

    // Tandai percakapan sebagai sudah dibaca.
    socket.on('conversation:read', async (payload, ack) => {
      const reply = typeof ack === 'function' ? ack : () => {};
      try {
        const convId = toId(payload && payload.conversationId);
        if (!convId) return reply({ ok: false });
        const otherId = await chatService.getOtherMember(convId, userId);
        if (!otherId) return reply({ ok: false });
        const upTo = await chatService.markRead(convId, userId);
        io.to(`user:${otherId}`).emit('messages:read', { conversationId: convId, upTo });
        io.to(`user:${userId}`).emit('chat:read-sync', { conversationId: convId });
        reply({ ok: true, upTo });
      } catch (err) {
        console.error('[Socket] conversation:read gagal:', err.message);
        reply({ ok: false });
      }
    });

    socket.on('disconnect', async () => {
      if (presence.remove(userId, socket.id)) {
        const lastSeen = new Date();
        try {
          await getPool().query('UPDATE users SET last_seen = UTC_TIMESTAMP() WHERE id = ?', [userId]);
        } catch (err) {
          console.error('[Socket] Gagal menyimpan last_seen:', err.message);
        }
        broadcastPresence(io, userId, uid, false, lastSeen.toISOString());
      }
    });
  });
};
