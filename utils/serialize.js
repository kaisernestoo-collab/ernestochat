const presence = require('./presence');

function avatarUrl(avatar) {
  return avatar ? `/uploads/avatars/${avatar}` : null;
}

function iso(d) {
  return d instanceof Date ? d.toISOString() : d || null;
}

// Data yang boleh dilihat pengguna lain. TIDAK memuat email maupun password.
function publicUser(row) {
  return {
    uid: row.uid,
    username: row.username,
    displayName: row.display_name,
    bio: row.bio || '',
    avatarUrl: avatarUrl(row.avatar),
    online: presence.isOnline(row.id),
    lastSeen: iso(row.last_seen)
  };
}

// Data milik akun sendiri (boleh memuat email).
function selfUser(row) {
  return {
    ...publicUser(row),
    email: row.email,
    createdAt: iso(row.created_at)
  };
}

function serializeMessage(row, senderUid, clientId) {
  return {
    id: Number(row.id),
    conversationId: row.conversation_id,
    senderUid,
    body: row.body,
    createdAt: iso(row.created_at),
    clientId: clientId || null
  };
}

module.exports = { publicUser, selfUser, serializeMessage, avatarUrl };
