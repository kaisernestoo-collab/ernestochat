// =====================================================
//  KONFIGURASI ERNESTO CHAT
//  Edit nilai di bawah ini sesuai server Anda.
//  File ini hanya dibaca oleh server (tidak pernah dikirim
//  ke browser, karena folder publik hanya /public dan /uploads/avatars).
// =====================================================
module.exports = {
  // --- Database MySQL ---
  DB_HOST: '127.0.0.1',
  DB_PORT: 3306,
  DB_USER: 'root',
  DB_PASSWORD: '',
  DB_NAME: 'ernesto_chat',

  // Jika true, server mencoba menjalankan CREATE DATABASE IF NOT EXISTS
  // (butuh izin CREATE DATABASE). Jika false atau tidak punya izin,
  // buat database manual satu kali (lihat README).
  DB_AUTO_CREATE_DATABASE: true,

  // --- Server ---
  PORT: 3000,

  // GANTI dengan teks acak panjang (minimal 32 karakter) sebelum dipakai produksi!
  SESSION_SECRET: 'GANTI-DENGAN-TEKS-ACAK-YANG-PANJANG-MINIMAL-32-KARAKTER',

  // Masa berlaku session (hari)
  SESSION_DAYS: 7,

  // Set true jika website berjalan di HTTPS (cookie hanya dikirim lewat HTTPS).
  // Jika di belakang proxy (Nginx, hosting panel), true juga membutuhkan TRUST_PROXY = true.
  COOKIE_SECURE: false,
  TRUST_PROXY: false,

  // Origin yang diizinkan untuk Socket.IO. Kosongkan array untuk hanya mengizinkan origin yang sama.
  // Contoh: ['https://chat.contoh.com']
  ALLOWED_ORIGINS: [],

  // --- Upload foto profil ---
  MAX_AVATAR_BYTES: 2 * 1024 * 1024 // 2 MB
};
