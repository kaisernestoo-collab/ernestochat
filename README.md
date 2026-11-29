# ERNESTO CHAT

Website chat realtime berbasis **Node.js + Express + Socket.IO + MySQL**.
Fitur: register/login (session di server), UID unik, mulai chat lewat UID, chat realtime dengan riwayat permanen, kontak, profil + foto, status online/offline, badge pesan belum dibaca, dan tampilan responsif (desktop sampai HP).

## Cara menjalankan

1. **Install Node.js** versi 18 atau lebih baru dari https://nodejs.org
2. **Siapkan MySQL** (MySQL 5.7+/8 atau MariaDB 10.3+) yang bisa diakses dari server ini.
3. **Install dependency** di folder project:
   ```
   npm install
   ```
4. **Edit `config.js`** (lihat bagian di bawah): isi `DB_USER`, `DB_PASSWORD`, dan **ganti `SESSION_SECRET`**.
5. **Jalankan:**
   ```
   npm start
   ```
6. Buka **http://localhost:3000** (atau port yang Anda atur) di browser, lalu daftar akun.

Saat pertama kali dijalankan, server otomatis membuat database (jika diizinkan) dan semua tabel. Anda **tidak perlu phpMyAdmin**.

## Konfigurasi (`config.js`)

| Nama | Fungsi |
|------|--------|
| `DB_HOST`, `DB_PORT` | Alamat MySQL |
| `DB_USER`, `DB_PASSWORD` | Akun MySQL |
| `DB_NAME` | Nama database (huruf/angka/underscore) |
| `DB_AUTO_CREATE_DATABASE` | `true` = server mencoba `CREATE DATABASE IF NOT EXISTS` |
| `PORT` | Port website |
| `SESSION_SECRET` | Teks acak panjang (minimal 32 karakter). **Wajib diganti.** |
| `SESSION_DAYS` | Lama login berlaku |
| `COOKIE_SECURE`, `TRUST_PROXY` | Aktifkan `true` bila memakai HTTPS (lihat di bawah) |
| `ALLOWED_ORIGINS` | Origin tambahan yang boleh memakai Socket.IO / API (kosong = hanya origin yang sama) |
| `MAX_AVATAR_BYTES` | Batas ukuran foto profil |

`config.js` hanya dibaca server. Folder yang dilayani ke browser hanya `public/` dan `uploads/avatars/`, jadi file ini tidak bisa diunduh pengunjung.

## Jika akun MySQL tidak boleh `CREATE DATABASE`

Server akan memberi peringatan, lalu gagal dengan pesan "Database ... belum ada". Buat database satu kali lewat salah satu cara ini, lalu jalankan ulang `npm start` (tabel tetap dibuat otomatis):

- **Terminal:**
  ```
  mysql -u USER -p -e "CREATE DATABASE ernesto_chat CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
  ```
- **Panel hosting** (cPanel, Plesk, dll.): menu *MySQL Databases* → buat database, tambahkan user ke database itu dengan semua hak akses, lalu isi `DB_NAME`, `DB_USER`, `DB_PASSWORD` di `config.js`.

Set `DB_AUTO_CREATE_DATABASE: false` bila Anda ingin melewati langkah otomatis.

## Memakai HTTPS / di belakang proxy (Nginx, dsb.)

Di `config.js` set `COOKIE_SECURE: true` dan, bila ada proxy di depan Node, `TRUST_PROXY: true`. Pastikan proxy meneruskan header `Host` dan mendukung WebSocket (`Upgrade`/`Connection`).

## Struktur project

```
config.js            Konfigurasi
server.js            Titik masuk: Express, session, Socket.IO
database/            connection.js (pool), init.js (auto-create tabel + migrasi), migrations/
routes/              auth, users, chats, contacts, profile
socket/chat.js       Event realtime (kirim pesan, dibaca, status online)
middleware/          auth, rate limit
utils/               validasi, UID, service chat, presence
views/               Halaman HTML (login, register, aplikasi) — dijaga login
public/              CSS, JS klien, aset
uploads/avatars/     Foto profil (nama acak)
```

## Migrasi struktur tabel

Untuk mengubah struktur di versi berikutnya, taruh file `.sql` di `database/migrations/` (mis. `001_tambah_kolom.sql`). Setiap file dijalankan satu kali, berurutan, saat server start.

## Catatan keamanan yang diterapkan

- Password di-hash dengan bcrypt; password asli tidak pernah disimpan atau dikirim balik.
- Session tersimpan di MySQL (tabel `user_sessions`); cookie `HttpOnly`, `SameSite=Lax`, dan `Secure` jika `COOKIE_SECURE` aktif. Session diganti baru saat login.
- Semua endpoint selain login/register butuh login. Percakapan hanya bisa dibaca/dikirimi oleh anggotanya (dicek di REST dan Socket.IO).
- API tidak pernah mengirim email atau data privat pengguna lain; pencarian UID hanya mengembalikan nama, username, bio, foto, dan UID.
- Query memakai placeholder `?` (parameterized). Teks pengguna ditampilkan lewat `textContent` dan ada CSP dari Helmet.
- Rate limit untuk login, register, pencarian UID, dan API umum; pesan juga dibatasi per koneksi.
- Upload foto: dicek dari isi file (JPG/PNG/WEBP/GIF), ukuran dibatasi, nama file diacak.

## Batasan yang perlu Anda ketahui

- Status "Sent/Read" hanya dua tingkat (tersimpan di server / sudah dibaca penerima); tidak ada status "diterima di perangkat".
- Percakapan baru yang dibuat seseorang langsung muncul di daftar chat lawan bicara, walau belum ada pesan.
- Status online dilacak di memori satu proses Node. Jika dijalankan dengan beberapa proses/server sekaligus (cluster), status online dan siaran realtime perlu adapter tambahan (mis. Redis adapter Socket.IO).
- Hanya chat pribadi (1-lawan-1); belum ada grup, kirim gambar/file, atau notifikasi push saat tab ditutup.
