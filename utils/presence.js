// Pelacak koneksi Socket.IO per pengguna. Pengguna dianggap online
// selama masih ada minimal satu koneksi aktif (mis. banyak tab).
const connections = new Map(); // userId -> Set(socketId)

function add(userId, socketId) {
  let set = connections.get(userId);
  const wasOffline = !set || set.size === 0;
  if (!set) {
    set = new Set();
    connections.set(userId, set);
  }
  set.add(socketId);
  return wasOffline;
}

function remove(userId, socketId) {
  const set = connections.get(userId);
  if (!set) return false;
  set.delete(socketId);
  if (set.size === 0) {
    connections.delete(userId);
    return true; // baru saja menjadi offline
  }
  return false;
}

function isOnline(userId) {
  const set = connections.get(userId);
  return !!set && set.size > 0;
}

module.exports = { add, remove, isOnline };
