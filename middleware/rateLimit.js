const rateLimit = require('express-rate-limit');

const json = (message) => (req, res) => res.status(429).json({ error: message });

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: json('Terlalu banyak percobaan login. Coba lagi dalam 15 menit.')
});

const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: json('Terlalu banyak pendaftaran dari alamat ini. Coba lagi nanti.')
});

// Pencarian UID dibatasi agar UID tidak bisa ditebak massal.
const lookupLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  handler: json('Terlalu banyak pencarian. Tunggu sebentar.')
});

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 240,
  standardHeaders: true,
  legacyHeaders: false,
  handler: json('Terlalu banyak permintaan. Tunggu sebentar.')
});

module.exports = { loginLimiter, registerLimiter, lookupLimiter, apiLimiter };
