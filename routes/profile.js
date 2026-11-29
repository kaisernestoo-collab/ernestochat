const express = require('express');
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const config = require('../config');
const { getPool } = require('../database/connection');
const { str, validateUsername } = require('../utils/validate');
const { selfUser } = require('../utils/serialize');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

const AVATAR_DIR = path.join(__dirname, '..', 'uploads', 'avatars');
fs.mkdirSync(AVATAR_DIR, { recursive: true });

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.MAX_AVATAR_BYTES || 2 * 1024 * 1024, files: 1 }
});

// Jenis file ditentukan dari isi (magic bytes), bukan dari nama/ekstensi/Content-Type kiriman klien.
function detectImage(buf) {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buf.slice(0, 4).toString('ascii') === 'GIF8') return 'gif';
  if (buf.slice(0, 4).toString('ascii') === 'RIFF' && buf.slice(8, 12).toString('ascii') === 'WEBP') return 'webp';
  return null;
}

function removeAvatarFile(name) {
  if (!name) return;
  fs.unlink(path.join(AVATAR_DIR, path.basename(name)), () => {});
}

async function getUser(id) {
  const [rows] = await getPool().query('SELECT * FROM users WHERE id = ?', [id]);
  return rows[0];
}

router.get('/', async (req, res, next) => {
  try {
    const u = await getUser(req.session.userId);
    if (!u) return res.status(401).json({ error: 'Anda belum login.' });
    res.json({ user: selfUser(u) });
  } catch (err) {
    next(err);
  }
});

// Ubah nama tampilan, username, bio. UID dan email tidak bisa diubah di sini.
router.put('/', async (req, res, next) => {
  try {
    const body = req.body || {};
    const display_name = str(body.display_name).trim();
    const username = str(body.username).trim();
    const bio = str(body.bio).trim();

    if (display_name.length < 1 || display_name.length > 50) {
      return res.status(400).json({ error: 'Nama tampilan wajib diisi (maksimal 50 karakter).' });
    }
    if (!validateUsername(username)) {
      return res.status(400).json({ error: 'Username 3-20 karakter, diawali huruf, hanya huruf/angka/underscore.' });
    }
    if (bio.length > 300) return res.status(400).json({ error: 'Bio maksimal 300 karakter.' });

    try {
      await getPool().query('UPDATE users SET display_name = ?, username = ?, bio = ? WHERE id = ?', [
        display_name, username, bio, req.session.userId
      ]);
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Username sudah dipakai.' });
      throw err;
    }
    res.json({ user: selfUser(await getUser(req.session.userId)) });
  } catch (err) {
    next(err);
  }
});

router.put('/password', async (req, res, next) => {
  try {
    const current = str(req.body && req.body.current_password);
    const next1 = str(req.body && req.body.new_password);
    const confirm = str(req.body && req.body.confirm_password);
    if (next1.length < 8 || next1.length > 72) {
      return res.status(400).json({ error: 'Password baru 8-72 karakter.' });
    }
    if (next1 !== confirm) return res.status(400).json({ error: 'Konfirmasi password tidak cocok.' });
    const u = await getUser(req.session.userId);
    if (!u || !(await bcrypt.compare(current, u.password_hash))) {
      return res.status(400).json({ error: 'Password saat ini salah.' });
    }
    const hash = await bcrypt.hash(next1, 12);
    await getPool().query('UPDATE users SET password_hash = ? WHERE id = ?', [hash, u.id]);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/avatar', (req, res, next) => {
  upload.single('avatar')(req, res, async (err) => {
    try {
      if (err) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          const mb = Math.round(((config.MAX_AVATAR_BYTES || 2097152) / 1048576) * 10) / 10;
          return res.status(400).json({ error: `Ukuran foto maksimal ${mb} MB.` });
        }
        return res.status(400).json({ error: 'Upload gagal. Pastikan file berupa gambar.' });
      }
      if (!req.file) return res.status(400).json({ error: 'Pilih file foto terlebih dahulu.' });
      const ext = detectImage(req.file.buffer);
      if (!ext) return res.status(400).json({ error: 'Format tidak didukung. Gunakan JPG, PNG, WEBP, atau GIF.' });

      const name = `${crypto.randomBytes(16).toString('hex')}.${ext}`;
      await fs.promises.writeFile(path.join(AVATAR_DIR, name), req.file.buffer, { flag: 'wx' });

      const u = await getUser(req.session.userId);
      await getPool().query('UPDATE users SET avatar = ? WHERE id = ?', [name, u.id]);
      removeAvatarFile(u.avatar);
      res.json({ user: selfUser(await getUser(u.id)) });
    } catch (e) {
      next(e);
    }
  });
});

router.delete('/avatar', async (req, res, next) => {
  try {
    const u = await getUser(req.session.userId);
    await getPool().query('UPDATE users SET avatar = NULL WHERE id = ?', [u.id]);
    removeAvatarFile(u.avatar);
    res.json({ user: selfUser(await getUser(u.id)) });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
