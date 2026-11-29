const USERNAME_RE = /^[a-zA-Z][a-zA-Z0-9_]{2,19}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const UID_RE = /^\d{5,10}$/;

function str(v) {
  return typeof v === 'string' ? v : '';
}

function validateRegister(body) {
  const errors = [];
  const display_name = str(body.display_name).trim();
  const username = str(body.username).trim();
  const email = str(body.email).trim().toLowerCase();
  const password = str(body.password);
  const confirm = str(body.confirm_password);

  if (display_name.length < 1 || display_name.length > 50) errors.push('Nama tampilan wajib diisi (maksimal 50 karakter).');
  if (!USERNAME_RE.test(username)) errors.push('Username 3-20 karakter, diawali huruf, hanya huruf/angka/underscore.');
  if (!EMAIL_RE.test(email) || email.length > 190) errors.push('Format email tidak valid.');
  if (password.length < 8) errors.push('Password minimal 8 karakter.');
  if (password.length > 72) errors.push('Password maksimal 72 karakter.');
  if (password !== confirm) errors.push('Konfirmasi password tidak cocok.');

  return { errors, values: { display_name, username, email, password } };
}

function validateUsername(u) {
  return USERNAME_RE.test(str(u).trim());
}

function validateUid(u) {
  return UID_RE.test(str(u).trim());
}

module.exports = { validateRegister, validateUsername, validateUid, str, USERNAME_RE, EMAIL_RE, UID_RE };
