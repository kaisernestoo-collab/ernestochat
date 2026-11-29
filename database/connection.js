const mysql = require('mysql2/promise');
const config = require('../config');

let pool = null;

function baseOptions() {
  return {
    host: config.DB_HOST,
    port: config.DB_PORT,
    user: config.DB_USER,
    password: config.DB_PASSWORD
  };
}

function explainDbError(err) {
  const map = {
    ECONNREFUSED: 'Koneksi ditolak. Pastikan MySQL berjalan dan DB_HOST/DB_PORT di config.js benar.',
    ER_ACCESS_DENIED_ERROR: 'Username atau password MySQL salah. Periksa DB_USER/DB_PASSWORD di config.js.',
    ER_BAD_DB_ERROR: `Database "${config.DB_NAME}" belum ada. Aktifkan DB_AUTO_CREATE_DATABASE atau buat manual (lihat README).`,
    ER_DBACCESS_DENIED_ERROR: `Akun MySQL tidak punya izin ke database "${config.DB_NAME}".`,
    ENOTFOUND: 'DB_HOST tidak ditemukan. Periksa alamat host di config.js.',
    ETIMEDOUT: 'Koneksi ke MySQL timeout. Periksa host, port, dan firewall.'
  };
  return map[err.code] || err.message;
}

// Membuat database bila belum ada (butuh izin CREATE DATABASE).
async function ensureDatabase() {
  if (!config.DB_AUTO_CREATE_DATABASE) return;
  let conn;
  try {
    conn = await mysql.createConnection(baseOptions());
    // Nama database divalidasi ketat karena identifier tidak bisa memakai placeholder.
    if (!/^[A-Za-z0-9_]{1,64}$/.test(config.DB_NAME)) {
      throw new Error('DB_NAME hanya boleh huruf, angka, dan underscore.');
    }
    await conn.query(
      `CREATE DATABASE IF NOT EXISTS \`${config.DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
  } catch (err) {
    if (err.code === 'ER_DBACCESS_DENIED_ERROR' || err.code === 'ER_SPECIFIC_ACCESS_DENIED_ERROR') {
      console.warn('[DB] Tidak punya izin CREATE DATABASE. Melewati langkah ini; database harus sudah dibuat manual.');
    } else {
      throw err;
    }
  } finally {
    if (conn) await conn.end();
  }
}

async function connect() {
  await ensureDatabase();
  pool = mysql.createPool({
    ...baseOptions(),
    database: config.DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    charset: 'utf8mb4',
    dateStrings: false,
    timezone: 'Z'
  });
  // Semua waktu disimpan dan dibaca sebagai UTC, apa pun zona waktu server MySQL.
  pool.pool.on('connection', (conn) => {
    conn.query("SET time_zone = '+00:00'");
  });
  // Cek koneksi saat startup
  const c = await pool.getConnection();
  await c.ping();
  c.release();
  return pool;
}

function getPool() {
  if (!pool) throw new Error('Database belum terhubung.');
  return pool;
}

module.exports = { connect, getPool, explainDbError, baseOptions };
