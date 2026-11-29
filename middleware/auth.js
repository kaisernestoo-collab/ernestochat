function requireAuth(req, res, next) {
  if (req.session && req.session.userId) return next();
  return res.status(401).json({ error: 'Anda belum login.' });
}

// Untuk halaman HTML: arahkan ke login bila belum masuk.
function requirePageAuth(req, res, next) {
  if (req.session && req.session.userId) return next();
  return res.redirect('/login');
}

module.exports = { requireAuth, requirePageAuth };
