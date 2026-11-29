const path = require('path');
const http = require('http');
const express = require('express');
const helmet = require('helmet');
const session = require('express-session');
const MySQLStore = require('express-mysql-session')(session);
const { Server } = require('socket.io');

const config = require('./config');
const db = require('./database/connection');
const { initDatabase } = require('./database/init');
const { requirePageAuth } = require('./middleware/auth');
const { apiLimiter } = require('./middleware/rateLimit');

const WEAK_SECRET = !config.SESSION_SECRET || config.SESSION_SECRET.length < 32 || config.SESSION_SECRET.startsWith('GANTI-DENGAN');

async function main() {
  // 1. Database: koneksi, auto-create database (jika diizinkan), auto-create tabel.
  try {
    await db.connect();
    await initDatabase();
  } catch (err) {
    console.error('\n[ERROR DATABASE] Server tidak bisa dimulai.');
    console.error('Penyebab :', db.explainDbError(err));
    console.error('Detail   :', err.code || '', err.message);
    console.error('Periksa pengaturan database di config.js (lihat README).\n');
    process.exit(1);
  }
  const pool = db.getPool();

  if (WEAK_SECRET) {
    console.warn('[PERINGATAN] SESSION_SECRET masih bawaan/terlalu pendek. Ganti di config.js sebelum dipakai publik!');
  }

  const app = express();
  if (config.TRUST_PROXY) app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: true,
        directives: {
          'default-src': ["'self'"],
          'script-src': ["'self'"],
          'style-src': ["'self'"],
          'img-src': ["'self'", 'data:', 'blob:'],
          'connect-src': ["'self'", 'ws:', 'wss:'],
          'object-src': ["'none'"],
          'frame-ancestors': ["'none'"],
          'upgrade-insecure-requests': null
        }
      },
      hsts: config.COOKIE_SECURE ? undefined : false
    })
  );

  // 2. Session tersimpan di MySQL (tabel user_sessions).
  // Tabel user_sessions sudah dibuat oleh database/init.js; store membuka koneksinya sendiri
  // dari opsi di bawah, sehingga tidak bergantung pada jenis pool yang kita pakai.
  const sessionStore = new MySQLStore({
    host: config.DB_HOST,
    port: config.DB_PORT,
    user: config.DB_USER,
    password: config.DB_PASSWORD,
    database: config.DB_NAME,
    clearExpired: true,
    checkExpirationInterval: 15 * 60 * 1000,
    expiration: config.SESSION_DAYS * 24 * 60 * 60 * 1000,
    createDatabaseTable: false,
    schema: { tableName: 'user_sessions' }
  });
  const sessionMiddleware = session({
    name: 'ernesto.sid',
    secret: config.SESSION_SECRET,
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: !!config.COOKIE_SECURE,
      maxAge: config.SESSION_DAYS * 24 * 60 * 60 * 1000
    }
  });

  app.use(express.json({ limit: '20kb' }));
  app.use(sessionMiddleware);

  // Tolak permintaan tulis dari origin lain (perlindungan CSRF tambahan di atas SameSite).
  const allowedOrigins = config.ALLOWED_ORIGINS || [];
  app.use((req, res, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
    const origin = req.get('origin');
    if (!origin) return next();
    try {
      if (new URL(origin).host === req.get('host') || allowedOrigins.includes(origin)) return next();
    } catch (e) {
      /* origin tidak valid -> ditolak */
    }
    return res.status(403).json({ error: 'Origin tidak diizinkan.' });
  });

  // 3. Halaman HTML (di folder views, bukan public, agar bisa dijaga login).
  const view = (name) => (req, res) => res.sendFile(path.join(__dirname, 'views', name));
  const guestOnly = (name) => (req, res) =>
    req.session && req.session.userId ? res.redirect('/') : res.sendFile(path.join(__dirname, 'views', name));
  app.get('/', requirePageAuth, view('index.html'));
  app.get('/login', guestOnly('login.html'));
  app.get('/register', guestOnly('register.html'));

  // 4. File statis: hanya /public dan /uploads/avatars. config.js tidak pernah dilayani.
  app.use(express.static(path.join(__dirname, 'public'), { index: false, dotfiles: 'ignore' }));
  app.use(
    '/uploads/avatars',
    express.static(path.join(__dirname, 'uploads', 'avatars'), { index: false, dotfiles: 'ignore', maxAge: '30d', immutable: true })
  );

  // 5. API
  const server = http.createServer(app);
  const io = new Server(server, {
    cors: { origin: allowedOrigins.length ? allowedOrigins : false },
    // Tolak koneksi lintas-origin yang tidak diizinkan.
    allowRequest: (req, cb) => {
      const origin = req.headers.origin;
      if (!origin) return cb(null, true);
      try {
        if (new URL(origin).host === req.headers.host || allowedOrigins.includes(origin)) return cb(null, true);
      } catch (e) {
        /* ditolak */
      }
      cb('Origin tidak diizinkan', false);
    },
    maxHttpBufferSize: 20 * 1024
  });
  app.set('io', io);

  app.use('/api', apiLimiter);
  app.use('/api/auth', require('./routes/auth'));
  app.use('/api/users', require('./routes/users'));
  app.use('/api/chats', require('./routes/chats'));
  app.use('/api/contacts', require('./routes/contacts'));
  app.use('/api/profile', require('./routes/profile'));
  app.use('/api', (req, res) => res.status(404).json({ error: 'Endpoint tidak ditemukan.' }));

  // 6. Socket.IO memakai session yang sama; koneksi tanpa login ditolak.
  io.engine.use(sessionMiddleware);
  io.use(async (socket, next) => {
    try {
      const sess = socket.request.session;
      if (!sess || !sess.userId) return next(new Error('unauthorized'));
      const [rows] = await pool.query('SELECT id, uid FROM users WHERE id = ?', [sess.userId]);
      if (!rows.length) return next(new Error('unauthorized'));
      socket.data.userId = rows[0].id;
      socket.data.uid = rows[0].uid;
      socket.data.sessionId = socket.request.sessionID;
      next();
    } catch (err) {
      next(new Error('server_error'));
    }
  });
  require('./socket/chat')(io);

  // 7. Penanganan error terpusat
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err && err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Format data tidak valid.' });
    if (err && err.type === 'entity.too.large') return res.status(413).json({ error: 'Data terlalu besar.' });
    console.error('[Error]', req.method, req.originalUrl, '-', err && err.stack ? err.stack : err);
    if (res.headersSent) return;
    res.status(500).json({ error: 'Terjadi kesalahan pada server.' });
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') console.error(`[ERROR] Port ${config.PORT} sudah dipakai. Ubah PORT di config.js.`);
    else console.error('[ERROR] Server:', err);
    process.exit(1);
  });

  server.listen(config.PORT, () => {
    console.log(`\nERNESTO CHAT berjalan di http://localhost:${config.PORT}\n`);
  });

  const shutdown = () => {
    console.log('\nMenutup server...');
    io.close();
    server.close(() => pool.end().finally(() => process.exit(0)));
    setTimeout(() => process.exit(0), 3000).unref();
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('[ERROR FATAL]', err);
  process.exit(1);
});
