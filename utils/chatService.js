const { getPool } = require('../database/connection');
const { publicUser } = require('./serialize');

function pairKey(a, b) {
  const [x, y] = a < b ? [a, b] : [b, a];
  return `${x}:${y}`;
}

// Membuat percakapan pribadi atau mengembalikan yang sudah ada.
// UNIQUE KEY pada pair_key menjamin tidak ada duplikat, bahkan jika dua
// permintaan datang bersamaan.
async function getOrCreatePrivate(userA, userB) {
  const pool = getPool();
  const key = pairKey(userA, userB);
  const [res] = await pool.query('INSERT IGNORE INTO conversations (pair_key) VALUES (?)', [key]);
  const created = res.affectedRows === 1;
  const [[conv]] = await pool.query('SELECT id FROM conversations WHERE pair_key = ?', [key]);
  await pool.query('INSERT IGNORE INTO conversation_members (conversation_id, user_id) VALUES (?, ?), (?, ?)', [
    conv.id, userA, conv.id, userB
  ]);
  return { id: conv.id, created };
}

// Mengembalikan id anggota lain bila userId adalah anggota percakapan; null jika bukan anggota.
async function getOtherMember(conversationId, userId) {
  const [rows] = await getPool().query(
    `SELECT o.user_id AS id
       FROM conversation_members me
       JOIN conversation_members o ON o.conversation_id = me.conversation_id AND o.user_id <> me.user_id
      WHERE me.conversation_id = ? AND me.user_id = ?`,
    [conversationId, userId]
  );
  return rows.length ? rows[0].id : null;
}

async function isMember(conversationId, userId) {
  const [rows] = await getPool().query(
    'SELECT 1 FROM conversation_members WHERE conversation_id = ? AND user_id = ?',
    [conversationId, userId]
  );
  return rows.length > 0;
}

async function insertMessage(conversationId, senderId, body) {
  const pool = getPool();
  const [res] = await pool.query(
    'INSERT INTO messages (conversation_id, sender_id, body) VALUES (?, ?, ?)',
    [conversationId, senderId, body]
  );
  const id = res.insertId;
  await pool.query('UPDATE conversations SET last_message_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [id, conversationId]);
  await pool.query(
    'UPDATE conversation_members SET last_read_message_id = GREATEST(last_read_message_id, ?) WHERE conversation_id = ? AND user_id = ?',
    [id, conversationId, senderId]
  );
  const [[row]] = await pool.query('SELECT id, conversation_id, body, created_at FROM messages WHERE id = ?', [id]);
  return row;
}

// Menandai semua pesan di percakapan sebagai dibaca oleh userId. Mengembalikan id pesan terakhir.
async function markRead(conversationId, userId) {
  const pool = getPool();
  const [[row]] = await pool.query('SELECT MAX(id) AS maxId FROM messages WHERE conversation_id = ?', [conversationId]);
  const maxId = row.maxId ? Number(row.maxId) : 0;
  if (maxId > 0) {
    await pool.query(
      'UPDATE conversation_members SET last_read_message_id = GREATEST(last_read_message_id, ?) WHERE conversation_id = ? AND user_id = ?',
      [maxId, conversationId, userId]
    );
  }
  return maxId;
}

// Ringkasan percakapan untuk daftar chat. conversationId opsional (untuk satu percakapan saja).
async function listChats(userId, conversationId = null) {
  const params = [userId];
  let extra = '';
  if (conversationId) {
    extra = 'AND c.id = ?';
    params.push(conversationId);
  }
  const [rows] = await getPool().query(
    `SELECT c.id,
            u.id AS other_id, u.uid, u.username, u.display_name, u.bio, u.avatar, u.last_seen,
            m.id AS last_id, m.body AS last_body, m.created_at AS last_at, ms.uid AS last_sender_uid,
            c.created_at AS conv_created,
            me.last_read_message_id AS my_last_read,
            other.last_read_message_id AS other_last_read,
            (SELECT COUNT(*) FROM messages x
               WHERE x.conversation_id = c.id AND x.id > me.last_read_message_id AND x.sender_id <> me.user_id) AS unread
       FROM conversation_members me
       JOIN conversations c ON c.id = me.conversation_id
       JOIN conversation_members other ON other.conversation_id = c.id AND other.user_id <> me.user_id
       JOIN users u ON u.id = other.user_id
       LEFT JOIN messages m ON m.id = c.last_message_id
       LEFT JOIN users ms ON ms.id = m.sender_id
      WHERE me.user_id = ? ${extra}
      ORDER BY COALESCE(m.created_at, c.created_at) DESC`,
    params
  );
  return rows.map((r) => ({
    id: r.id,
    user: publicUser({ ...r, id: r.other_id }),
    lastMessage: r.last_id
      ? {
          id: Number(r.last_id),
          body: r.last_body,
          createdAt: r.last_at instanceof Date ? r.last_at.toISOString() : r.last_at,
          senderUid: r.last_sender_uid
        }
      : null,
    unread: Number(r.unread) || 0,
    otherLastRead: Number(r.other_last_read) || 0,
    createdAt: r.conv_created instanceof Date ? r.conv_created.toISOString() : r.conv_created
  }));
}

// Id pengguna yang perlu tahu perubahan status online/offline kita.
async function presencePeers(userId) {
  const [rows] = await getPool().query(
    `SELECT o.user_id AS id
       FROM conversation_members me
       JOIN conversation_members o ON o.conversation_id = me.conversation_id AND o.user_id <> me.user_id
      WHERE me.user_id = ?
     UNION SELECT contact_id AS id FROM contacts WHERE owner_id = ?
     UNION SELECT owner_id AS id FROM contacts WHERE contact_id = ?`,
    [userId, userId, userId]
  );
  return rows.map((r) => r.id);
}

module.exports = {
  getOrCreatePrivate, getOtherMember, isMember, insertMessage, markRead, listChats, presencePeers
};
