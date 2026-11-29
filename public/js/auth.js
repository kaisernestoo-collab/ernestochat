(() => {
  'use strict';
  const form = document.getElementById('login-form') || document.getElementById('register-form');
  if (!form) return;
  const isRegister = form.id === 'register-form';
  const alertBox = document.getElementById('alert');
  const btn = form.querySelector('button[type="submit"]');
  const label = btn.querySelector('.label');
  const idleText = label.textContent;

  function showError(msg) {
    alertBox.textContent = msg;
    alertBox.hidden = false;
  }

  function setLoading(on) {
    btn.disabled = on;
    label.textContent = on ? (isRegister ? 'Membuat akun…' : 'Memproses…') : idleText;
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    alertBox.hidden = true;
    const data = Object.fromEntries(new FormData(form).entries());

    // Validasi cepat di sisi klien (validasi sebenarnya tetap di server).
    if (isRegister) {
      if (!data.display_name.trim()) return showError('Nama tampilan wajib diisi.');
      if (!/^[a-zA-Z][a-zA-Z0-9_]{2,19}$/.test(data.username.trim())) {
        return showError('Username 3-20 karakter, diawali huruf, hanya huruf/angka/underscore.');
      }
      if (data.password.length < 8) return showError('Password minimal 8 karakter.');
      if (data.password !== data.confirm_password) return showError('Konfirmasi password tidak cocok.');
    } else if (!data.email.trim() || !data.password) {
      return showError('Email dan password wajib diisi.');
    }

    setLoading(true);
    try {
      const res = await fetch(isRegister ? '/api/auth/register' : '/api/auth/login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      let json = {};
      try { json = await res.json(); } catch (_) { /* respons bukan JSON */ }
      if (!res.ok) {
        setLoading(false);
        return showError(json.error || 'Terjadi kesalahan. Coba lagi.');
      }
      window.location.href = '/';
    } catch (err) {
      setLoading(false);
      showError('Tidak dapat terhubung ke server. Periksa koneksi Anda.');
    }
  });
})();
