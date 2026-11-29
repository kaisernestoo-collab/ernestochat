/* ERNESTO CHAT — aplikasi utama (klien). Semua teks pengguna dimasukkan lewat textContent (anti-XSS). */
(() => {
  'use strict';

  // ======================================================
  // Util DOM
  // ======================================================
  const $ = (sel, el = document) => el.querySelector(sel);

  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v == null || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k === 'text') el.textContent = v;
        else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
        else el.setAttribute(k, v === true ? '' : v);
      }
    }
    for (const kid of kids.flat()) {
      if (kid == null || kid === false) continue;
      el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    }
    return el;
  }

  const ICONS = {
    plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
    send: '<line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>',
    arrowLeft: '<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    smile: '<circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/>',
    camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
    trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-2 14a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
    sliders: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>'
  };

  function icon(name, small) {
    const t = document.createElement('template');
    t.innerHTML = `<svg class="ic${small ? ' ic-sm' : ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;
    return t.content.firstChild;
  }

  const PALETTE = ['#3b5bdb', '#0b7285', '#2f9e44', '#e8590c', '#9c36b5', '#c2255c', '#495057', '#1864ab'];

  function initials(name) {
    const parts = String(name || '?').trim().split(/\s+/).slice(0, 2);
    return parts.map((p) => Array.from(p)[0] || '').join('').toUpperCase() || '?';
  }

  function avatar(u, size, showDot) {
    const el = h('span', { class: 'avatar' + (size ? ' ' + size : '') });
    if (u.avatarUrl) {
      el.append(h('img', { src: u.avatarUrl, alt: '', loading: 'lazy' }));
    } else {
      el.textContent = initials(u.displayName);
      el.style.background = PALETTE[(parseInt(u.uid, 10) || 0) % PALETTE.length];
    }
    if (showDot && u.online) el.append(h('span', { class: 'dot', title: 'Online' }));
    return el;
  }

  // ======================================================
  // Format tanggal / waktu
  // ======================================================
  const timeFmt = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit' });
  const fullDayFmt = new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const shortDateFmt = new Intl.DateTimeFormat('id-ID', { day: '2-digit', month: '2-digit', year: '2-digit' });
  const joinFmt = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

  const dayKey = (iso) => {
    const d = new Date(iso);
    return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  };
  const isToday = (iso) => dayKey(iso) === dayKey(new Date().toISOString());
  const isYesterday = (iso) => dayKey(iso) === dayKey(new Date(Date.now() - 864e5).toISOString());
  const fmtTime = (iso) => timeFmt.format(new Date(iso));
  const dayLabel = (iso) => (isToday(iso) ? 'Hari ini' : isYesterday(iso) ? 'Kemarin' : fullDayFmt.format(new Date(iso)));
  const fmtListTime = (iso) => (isToday(iso) ? fmtTime(iso) : isYesterday(iso) ? 'Kemarin' : shortDateFmt.format(new Date(iso)));

  function statusText(u) {
    if (u.online) return 'Online';
    if (u.lastSeen) {
      return 'Offline · terakhir dilihat ' + (isToday(u.lastSeen) ? fmtTime(u.lastSeen) : isYesterday(u.lastSeen) ? 'kemarin' : shortDateFmt.format(new Date(u.lastSeen)));
    }
    return 'Offline';
  }

  // ======================================================
  // API, toast, modal, salin, bunyi
  // ======================================================
  async function api(path, opts = {}) {
    const init = { method: opts.method || 'GET', credentials: 'same-origin', headers: {} };
    if (opts.json !== undefined) {
      init.headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(opts.json);
    } else if (opts.form) {
      init.body = opts.form;
    }
    let res;
    try {
      res = await fetch(path, init);
    } catch (e) {
      throw new Error('Tidak dapat terhubung ke server.');
    }
    let data = {};
    try { data = await res.json(); } catch (e) { /* bukan JSON */ }
    if (res.status === 401) {
      window.location.href = '/login';
      throw new Error(data.error || 'Sesi berakhir.');
    }
    if (!res.ok) {
      const err = new Error(data.error || 'Terjadi kesalahan.');
      err.status = res.status;
      throw err;
    }
    return data;
  }

  function toast(msg, type) {
    const t = h('div', { class: 'toast' + (type === 'error' ? ' error' : ''), text: msg });
    $('#toasts').append(t);
    setTimeout(() => t.remove(), 3400);
  }

  function openModal(title, bodyEl) {
    const prevFocus = document.activeElement;
    const close = () => {
      backdrop.remove();
      document.removeEventListener('keydown', onKey);
      if (prevFocus && prevFocus.focus) prevFocus.focus();
    };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    const backdrop = h('div', { class: 'backdrop', onclick: (e) => { if (e.target === backdrop) close(); } },
      h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
        h('div', { class: 'modal-head' },
          h('h3', { text: title }),
          h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Tutup', onclick: close }, icon('x'))),
        bodyEl));
    document.addEventListener('keydown', onKey);
    $('#modal-root').append(backdrop);
    const first = backdrop.querySelector('input, button.btn');
    if (first) first.focus();
    return { close };
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (e) { /* lanjut ke cadangan */ }
    try {
      const ta = h('textarea', { readonly: true });
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.append(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (e) {
      return false;
    }
  }

  function copyUid(uid) {
    copyText(uid).then((ok) => toast(ok ? `UID disalin: ${uid}` : `Gagal menyalin. Salin manual: ${uid}`, ok ? '' : 'error'));
  }

  const soundOn = () => {
    try { return localStorage.getItem('ernesto.sound') !== '0'; } catch (e) { return true; }
  };
  function beep() {
    if (!soundOn()) return;
    try {
      const ctx = beep.ctx || (beep.ctx = new (window.AudioContext || window.webkitAudioContext)());
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.connect(g);
      g.connect(ctx.destination);
      o.type = 'sine';
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.0001, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.08, ctx.currentTime + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.18);
      o.start();
      o.stop(ctx.currentTime + 0.2);
    } catch (e) { /* abaikan */ }
  }

  // ======================================================
  // State
  // ======================================================
  const S = {
    me: null,
    chats: [],
    contacts: [],
    tab: 'chats',
    filter: '',
    view: 'welcome',
    activeId: null,
    cd: new Map(), // data per percakapan
    connected: false,
    everConnected: false
  };
  const ui = {}; // elemen tampilan aktif
  let socket = null;

  function getCd(id) {
    let c = S.cd.get(id);
    if (!c) {
      c = { messages: [], hasMore: false, loaded: false, loading: false, otherLastRead: 0 };
      S.cd.set(id, c);
    }
    return c;
  }
  const chatById = (id) => S.chats.find((c) => c.id === id);
  const sortKey = (c) => (c.lastMessage ? c.lastMessage.createdAt : c.createdAt) || '';
  function sortChats() {
    S.chats.sort((a, b) => (sortKey(a) < sortKey(b) ? 1 : sortKey(a) > sortKey(b) ? -1 : 0));
  }

  // ======================================================
  // Pemuatan data
  // ======================================================
  async function loadChats() {
    const { chats } = await api('/api/chats');
    S.chats = chats;
    for (const c of chats) {
      const cd = getCd(c.id);
      cd.otherLastRead = Math.max(cd.otherLastRead, c.otherLastRead || 0);
    }
    sortChats();
    renderSidebar();
    updateUnreadTotal();
    if (S.view === 'chat') refreshChatHeader();
  }

  async function loadContacts() {
    const { contacts } = await api('/api/contacts');
    S.contacts = contacts;
    renderSidebar();
  }

  async function loadMessages(id, older) {
    const cd = getCd(id);
    if (cd.loading) return;
    cd.loading = true;
    let failed = false;
    try {
      const firstReal = cd.messages.find((m) => m.id);
      const q = older && firstReal ? `?before=${firstReal.id}&limit=30` : '?limit=30';
      const data = await api(`/api/chats/${id}/messages${q}`);
      cd.otherLastRead = Math.max(cd.otherLastRead, data.otherLastRead || 0);
      if (older) {
        cd.messages = data.messages.concat(cd.messages);
      } else {
        const pending = cd.messages.filter((m) => !m.id);
        const fetched = new Set(data.messages.map((m) => m.id));
        const lastId = data.messages.length ? data.messages[data.messages.length - 1].id : 0;
        // pesan yang masuk lewat socket selama pemuatan berlangsung
        const extra = cd.messages.filter((m) => m.id && !fetched.has(m.id) && m.id > lastId);
        cd.messages = data.messages.concat(extra, pending);
      }
      cd.hasMore = older ? data.hasMore : data.hasMore;
      cd.loaded = true;
    } catch (e) {
      failed = true;
      toast(e.message, 'error');
    } finally {
      cd.loading = false;
    }
    cd.loadError = failed;
    if (S.activeId === id && S.view === 'chat') renderMessages({ scrollBottom: !older, prepend: !!older });
  }

  // ======================================================
  // Sidebar
  // ======================================================
  function updateUnreadTotal() {
    const total = S.chats.reduce((n, c) => n + (c.unread || 0), 0);
    const badge = $('#unread-total');
    badge.hidden = total === 0;
    badge.textContent = total > 99 ? '99+' : String(total);
    document.title = total > 0 ? `(${total}) ERNESTO CHAT` : 'ERNESTO CHAT';
  }

  function matchesFilter(u) {
    const q = S.filter.trim().toLowerCase();
    if (!q) return true;
    return u.displayName.toLowerCase().includes(q) || u.username.toLowerCase().includes(q) || u.uid.includes(q);
  }

  function renderSidebar() {
    const list = $('#sb-list');
    if (!list) return;
    list.replaceChildren();

    if (S.tab === 'chats') {
      const items = S.chats.filter((c) => matchesFilter(c.user));
      if (!items.length) {
        list.append(
          h('div', { class: 'sb-empty' },
            h('div', { text: S.chats.length ? 'Tidak ada percakapan yang cocok.' : 'Belum ada percakapan.' }),
            S.chats.length ? null : h('button', { class: 'btn btn-primary btn-sm', type: 'button', onclick: () => openUidModal('chat') }, '+ Mulai Chat')));
        return;
      }
      for (const c of items) {
        const mine = c.lastMessage && c.lastMessage.senderUid === S.me.uid;
        const preview = c.lastMessage ? (mine ? 'Anda: ' : '') + c.lastMessage.body.replace(/\s+/g, ' ') : 'Belum ada pesan';
        list.append(
          h('button', {
            class: 'item' + (S.activeId === c.id && S.view === 'chat' ? ' active' : '') + (c.unread ? ' unread' : ''),
            type: 'button',
            onclick: () => openChat(c.id)
          },
          avatar(c.user, '', true),
          h('div', { class: 'body' },
            h('div', { class: 'row' },
              h('span', { class: 'name', text: c.user.displayName }),
              h('span', { class: 'time', text: c.lastMessage ? fmtListTime(c.lastMessage.createdAt) : '' })),
            h('div', { class: 'row' },
              h('span', { class: 'preview', text: preview }),
              c.unread ? h('span', { class: 'badge', text: c.unread > 99 ? '99+' : String(c.unread) }) : null))));
      }
    } else {
      list.append(h('div', { class: 'sb-actions' },
        h('button', { class: 'btn btn-sm btn-block', type: 'button', onclick: () => openUidModal('contact') }, icon('plus', true), 'Tambah kontak')));
      const items = S.contacts.filter(matchesFilter);
      if (!items.length) {
        list.append(h('div', { class: 'sb-empty', text: S.contacts.length ? 'Tidak ada kontak yang cocok.' : 'Belum ada kontak. Tambahkan lewat UID.' }));
        return;
      }
      for (const u of items) {
        list.append(
          h('div', { class: 'item-wrap' },
            h('button', { class: 'item', type: 'button', onclick: () => startChat(u.uid) },
              avatar(u, '', true),
              h('div', { class: 'body' },
                h('div', { class: 'row' }, h('span', { class: 'name', text: u.displayName })),
                h('div', { class: 'row' }, h('span', { class: 'preview', text: `@${u.username} · UID ${u.uid}` })))),
            h('button', {
              class: 'icon-btn del', type: 'button', title: 'Hapus kontak', 'aria-label': `Hapus kontak ${u.displayName}`,
              onclick: (e) => { e.stopPropagation(); removeContact(u); }
            }, icon('trash', true))));
      }
    }
  }

  function renderFoot() {
    const me = S.me;
    const btn = $('#btn-profile');
    btn.replaceChildren(
      avatar({ ...me, online: false }, 'sm'),
      h('div', { class: 't' },
        h('div', { class: 'n', text: me.displayName }),
        h('div', { class: 'u', text: `UID ${me.uid}` })));
    btn.classList.toggle('active', S.view === 'profile');
    $('#btn-settings').classList.toggle('active', S.view === 'settings');
  }

  function setTab(tab) {
    S.tab = tab;
    document.querySelectorAll('.tab').forEach((t) => {
      const on = t.dataset.tab === tab;
      t.classList.toggle('active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    renderSidebar();
  }

  // ======================================================
  // Navigasi tampilan
  // ======================================================
  const setMobileMain = (on) => $('#app').classList.toggle('show-main', on);

  function viewRoot() {
    return ui.root;
  }

  function showView(name) {
    S.view = name;
    if (name !== 'chat') {
      S.activeId = null;
      ui.msgs = null;
      closeEmoji();
    }
    if (name === 'welcome') {
      setMobileMain(false);
      renderWelcome();
    } else if (name === 'profile') {
      setMobileMain(true);
      renderProfile(false);
    } else if (name === 'settings') {
      setMobileMain(true);
      renderSettings();
    }
    renderSidebar();
    renderFoot();
  }

  function closeMain() {
    showView('welcome');
  }

  function topbar(title) {
    return h('div', { class: 'topbar' },
      h('button', { class: 'icon-btn only-mobile', type: 'button', 'aria-label': 'Kembali ke daftar chat', onclick: closeMain }, icon('arrowLeft')),
      h('div', { class: 'title', text: title }));
  }

  // ---------- Welcome ----------
  function renderWelcome() {
    viewRoot().replaceChildren(
      h('div', { class: 'welcome' },
        h('img', { src: '/assets/logo.svg', alt: '', width: '56', height: '56' }),
        h('h2', { text: `Halo, ${S.me.displayName}` }),
        h('p', { text: 'Pilih percakapan di samping, atau mulai chat baru dengan memasukkan UID teman Anda. Bagikan UID Anda agar mereka bisa menemukan Anda.' }),
        h('div', { class: 'uidchip' },
          h('span', { text: 'UID Anda' }),
          h('b', { text: S.me.uid }),
          h('button', { class: 'btn btn-sm', type: 'button', onclick: () => copyUid(S.me.uid) }, icon('copy', true), 'Copy UID')),
        h('div', null, h('button', { class: 'btn btn-primary', type: 'button', onclick: () => openUidModal('chat') }, '+ Mulai Chat'))));
  }

  // ======================================================
  // Ruang chat
  // ======================================================
  const EMOJIS = ['😀', '😁', '😂', '🤣', '😊', '😍', '😘', '😎', '🤔', '😢', '😭', '😡', '👍', '👎', '👏', '🙏',
    '💪', '🎉', '🔥', '❤️', '💔', '😴', '🤝', '👋', '🙌', '✨', '🌟', '☕', '🍕', '🎂', '🚀', '✅',
    '❌', '👀', '💯', '😅', '🙂', '😉', '😇', '🥳', '😮', '😬', '🤗', '🙈'];

  function closeEmoji() {
    if (ui.emoji) { ui.emoji.remove(); ui.emoji = null; }
  }
  document.addEventListener('click', (e) => {
    if (ui.emoji && !ui.emoji.contains(e.target) && !(ui.emojiBtn && ui.emojiBtn.contains(e.target))) closeEmoji();
  });

  function openChat(id) {
    const chat = chatById(id);
    if (!chat) return;
    S.activeId = id;
    S.view = 'chat';
    setMobileMain(true);
    renderChatView(chat);
    renderSidebar();
    renderFoot();
    const cd = getCd(id);
    if (!cd.loaded) loadMessages(id, false);
    else renderMessages({ scrollBottom: true });
    markRead(id);
  }

  function refreshChatHeader() {
    if (S.view !== 'chat' || !ui.headWho) return;
    const chat = chatById(S.activeId);
    if (!chat) return;
    ui.headAvatar.replaceChildren(avatar(chat.user, '', true));
    ui.headName.textContent = chat.user.displayName;
    ui.headStatus.textContent = statusText(chat.user);
    ui.headStatus.classList.toggle('online', !!chat.user.online);
  }

  function renderChatView(chat) {
    closeEmoji();
    const back = h('button', { class: 'icon-btn only-mobile', type: 'button', 'aria-label': 'Kembali ke daftar chat', onclick: closeMain }, icon('arrowLeft'));
    ui.headAvatar = h('span');
    ui.headName = h('div', { class: 'nm' });
    ui.headStatus = h('div', { class: 'st' });
    ui.headWho = h('button', { class: 'who', type: 'button', 'aria-label': 'Lihat profil', onclick: () => openUserInfo(chat.user.uid) },
      ui.headAvatar, h('div', null, ui.headName, ui.headStatus));

    ui.msgs = h('div', { class: 'msgs', role: 'log', 'aria-live': 'polite' });

    const ta = h('textarea', { rows: '1', placeholder: 'Tulis pesan…', maxlength: '2000', 'aria-label': 'Tulis pesan' });
    const sendBtn = h('button', { class: 'send', type: 'button', 'aria-label': 'Kirim pesan', disabled: true }, icon('send'));
    const emojiBtn = h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Emoji', title: 'Emoji' }, icon('smile'));
    ui.emojiBtn = emojiBtn;
    ui.input = ta;

    const autosize = () => {
      ta.style.height = 'auto';
      ta.style.height = Math.min(ta.scrollHeight, 140) + 'px';
    };
    const submit = () => {
      const body = ta.value.trim();
      if (!body) return;
      ta.value = '';
      autosize();
      sendBtn.disabled = true;
      sendMessage(chat.id, body);
      ta.focus();
    };
    ta.addEventListener('input', () => {
      autosize();
      sendBtn.disabled = !ta.value.trim();
    });
    ta.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        submit();
      }
    });
    sendBtn.addEventListener('click', submit);

    const composer = h('div', { class: 'composer' }, emojiBtn, ta, sendBtn);
    emojiBtn.addEventListener('click', () => {
      if (ui.emoji) return closeEmoji();
      const panel = h('div', { class: 'emoji-panel', role: 'listbox', 'aria-label': 'Pilih emoji' },
        EMOJIS.map((emo) => h('button', {
          type: 'button', 'aria-label': emo,
          onclick: () => {
            const s = ta.selectionStart == null ? ta.value.length : ta.selectionStart;
            const e2 = ta.selectionEnd == null ? s : ta.selectionEnd;
            ta.value = ta.value.slice(0, s) + emo + ta.value.slice(e2);
            const pos = s + emo.length;
            ta.setSelectionRange(pos, pos);
            ta.dispatchEvent(new Event('input'));
            ta.focus();
          }
        }, emo)));
      ui.emoji = panel;
      composer.append(panel);
    });

    viewRoot().replaceChildren(
      h('div', { class: 'topbar' }, back, ui.headWho),
      ui.msgs,
      composer);
    refreshChatHeader();
    renderMessages({ scrollBottom: true });
    if (window.matchMedia('(min-width: 821px)').matches) ta.focus();
  }

  function messageEl(m, cd) {
    const mine = m.senderUid === S.me.uid;
    const cls = 'msg ' + (mine ? 'mine' : 'theirs') + (m.pending ? ' pending' : '') + (m.failed ? ' failed' : '');
    const meta = h('div', { class: 'meta' });
    if (m.failed) {
      meta.append(
        h('span', { class: 'fail', text: m.error || 'Gagal terkirim' }),
        h('button', { type: 'button', onclick: () => retryMessage(m) }, 'Kirim ulang'));
    } else {
      meta.append(h('span', { text: m.pending ? 'Sending…' : fmtTime(m.createdAt) }));
      if (mine && !m.pending) {
        const read = m.id <= cd.otherLastRead;
        meta.append(h('span', { class: read ? 'read' : '', text: read ? 'Read' : 'Sent' }));
      }
    }
    return h('div', { class: cls, 'data-id': m.id || '' }, h('div', { class: 'bubble', text: m.body }), meta);
  }

  function renderMessages(opts = {}) {
    const el = ui.msgs;
    if (!el || S.view !== 'chat') return;
    const chat = chatById(S.activeId);
    const cd = getCd(S.activeId);
    if (!chat) return;

    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 90;
    const prevH = el.scrollHeight;
    const prevTop = el.scrollTop;
    el.replaceChildren();

    if (cd.hasMore) {
      el.append(h('button', { class: 'btn btn-sm center', type: 'button', onclick: () => loadMessages(S.activeId, true) }, 'Muat pesan sebelumnya'));
    }
    if (!cd.loaded && !cd.loadError) {
      el.append(h('div', { class: 'center' }, h('div', { class: 'spinner' })));
    } else if (cd.loadError && !cd.loaded) {
      el.append(h('div', { class: 'center' },
        h('div', { text: 'Gagal memuat pesan.' }),
        h('button', { class: 'btn btn-sm', type: 'button', onclick: () => loadMessages(S.activeId, false) }, 'Coba lagi')));
    } else if (!cd.messages.length) {
      el.append(h('div', { class: 'center', text: `Belum ada pesan. Sapa ${chat.user.displayName}!` }));
    }

    let lastDay = '';
    for (const m of cd.messages) {
      const dk = dayKey(m.createdAt);
      if (dk !== lastDay) {
        el.append(h('div', { class: 'day', text: dayLabel(m.createdAt) }));
        lastDay = dk;
      }
      el.append(messageEl(m, cd));
    }

    if (opts.prepend) el.scrollTop = el.scrollHeight - prevH + prevTop;
    else if (opts.scrollBottom || nearBottom) el.scrollTop = el.scrollHeight;
    else el.scrollTop = prevTop;
  }

  // ---------- Kirim / terima ----------
  function newClientId() {
    return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  }

  function sendMessage(chatId, body, reuse) {
    const cd = getCd(chatId);
    const msg = reuse || { id: null, conversationId: chatId, senderUid: S.me.uid, body, createdAt: new Date().toISOString(), clientId: newClientId() };
    msg.pending = true;
    msg.failed = false;
    msg.error = null;
    if (!cd.messages.includes(msg)) cd.messages.push(msg);
    if (S.activeId === chatId) renderMessages({ scrollBottom: true });

    const fail = (text) => {
      msg.pending = false;
      msg.failed = true;
      msg.error = text;
      if (S.activeId === chatId) renderMessages({ scrollBottom: true });
    };
    if (!socket || !socket.connected) return fail('Tidak terhubung');

    socket.timeout(10000).emit('message:send', { conversationId: chatId, body, clientId: msg.clientId }, (err, res) => {
      if (err) return fail('Waktu habis');
      if (!res || !res.ok) {
        toast((res && res.error) || 'Pesan gagal dikirim.', 'error');
        return fail((res && res.error) || 'Gagal terkirim');
      }
      handleIncoming(res.message);
    });
  }

  function retryMessage(m) {
    const cd = getCd(m.conversationId);
    cd.messages = cd.messages.filter((x) => x !== m);
    sendMessage(m.conversationId, m.body);
  }

  // Menggabungkan pesan dari server. Mengembalikan true bila pesan baru (belum pernah dikenal dengan id).
  function mergeMessage(m) {
    const cd = getCd(m.conversationId);
    if (cd.messages.some((x) => x.id === m.id)) return false;
    const pend = m.clientId ? cd.messages.find((x) => !x.id && x.clientId === m.clientId) : null;
    if (pend) {
      Object.assign(pend, { id: m.id, createdAt: m.createdAt, pending: false, failed: false, error: null });
    } else {
      cd.messages.push({ id: m.id, conversationId: m.conversationId, senderUid: m.senderUid, body: m.body, createdAt: m.createdAt });
    }
    return true;
  }

  async function handleIncoming(m) {
    const isNew = mergeMessage(m);
    const active = S.view === 'chat' && S.activeId === m.conversationId;
    if (!isNew) {
      if (active) renderMessages({ scrollBottom: m.senderUid === S.me.uid });
      return;
    }
    const mine = m.senderUid === S.me.uid;
    let chat = chatById(m.conversationId);
    if (!chat) {
      try { await loadChats(); } catch (e) { return; }
      chat = chatById(m.conversationId);
      if (!chat) return;
    } else {
      chat.lastMessage = { id: m.id, body: m.body, createdAt: m.createdAt, senderUid: m.senderUid };
      if (!mine) {
        if (active && document.visibilityState === 'visible') {
          markRead(chat.id);
        } else {
          chat.unread = (chat.unread || 0) + 1;
          beep();
        }
      }
      sortChats();
    }
    renderSidebar();
    updateUnreadTotal();
    if (active) renderMessages({ scrollBottom: mine });
  }

  function markRead(id) {
    const chat = chatById(id);
    if (!chat) return;
    const hadUnread = chat.unread > 0;
    const cd = getCd(id);
    const hasIncoming = cd.messages.some((m) => m.id && m.senderUid !== S.me.uid);
    chat.unread = 0;
    if ((hadUnread || hasIncoming || !cd.loaded) && socket && socket.connected) {
      socket.emit('conversation:read', { conversationId: id });
    }
    renderSidebar();
    updateUnreadTotal();
  }

  // ======================================================
  // Mulai chat / kontak lewat UID
  // ======================================================
  async function startChat(uid) {
    try {
      const { chat } = await api('/api/chats', { method: 'POST', json: { uid } });
      const i = S.chats.findIndex((c) => c.id === chat.id);
      if (i >= 0) S.chats[i] = { ...S.chats[i], ...chat };
      else S.chats.push(chat);
      const cd = getCd(chat.id);
      cd.otherLastRead = Math.max(cd.otherLastRead, chat.otherLastRead || 0);
      sortChats();
      setTab('chats');
      openChat(chat.id);
      return true;
    } catch (e) {
      toast(e.message, 'error');
      return false;
    }
  }

  async function addContact(uid) {
    await api('/api/contacts', { method: 'POST', json: { uid } });
    await loadContacts();
  }

  async function removeContact(u) {
    if (!window.confirm(`Hapus ${u.displayName} dari kontak? Percakapan tidak ikut terhapus.`)) return;
    try {
      await api(`/api/contacts/${encodeURIComponent(u.uid)}`, { method: 'DELETE' });
      await loadContacts();
      toast('Kontak dihapus.');
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  function openUidModal(mode) {
    const isChat = mode === 'chat';
    const input = h('input', {
      class: 'input', type: 'text', inputmode: 'numeric', maxlength: '10', autocomplete: 'off',
      placeholder: 'Contoh: 76587', 'aria-label': 'UID pengguna'
    });
    input.addEventListener('input', () => { input.value = input.value.replace(/\D/g, ''); });
    const searchBtn = h('button', { class: 'btn btn-dark', type: 'submit' }, 'Cari');
    const result = h('div');
    let modal;

    const showMsg = (cls, text) => result.replaceChildren(h('div', { class: 'alert notfound ' + cls, role: 'alert', text }));

    function renderFound(data) {
      const u = data.user;
      const toggleContact = async (btn) => {
        btn.disabled = true;
        try {
          if (data.isContact) {
            await api(`/api/contacts/${encodeURIComponent(u.uid)}`, { method: 'DELETE' });
            await loadContacts();
            data.isContact = false;
            toast('Dihapus dari kontak.');
          } else {
            await addContact(u.uid);
            data.isContact = true;
            toast('Ditambahkan ke kontak.');
          }
        } catch (e) {
          toast(e.message, 'error');
        }
        renderFound(data);
      };
      const startBtn = h('button', {
        class: 'btn ' + (isChat ? 'btn-primary' : ''), type: 'button',
        onclick: async (e) => {
          e.currentTarget.disabled = true;
          const ok = await startChat(u.uid);
          if (ok) modal.close(); else e.currentTarget.disabled = false;
        }
      }, 'Mulai Percakapan');
      const contactBtn = h('button', {
        class: 'btn ' + (isChat ? '' : 'btn-primary'), type: 'button',
        onclick: (e) => toggleContact(e.currentTarget)
      }, data.isContact ? 'Hapus dari kontak' : 'Tambah ke Kontak');

      result.replaceChildren(
        h('div', { class: 'found' },
          avatar(u, 'lg'),
          h('div', { class: 'nm', text: u.displayName }),
          h('div', { class: 'un', text: `@${u.username} · UID ${u.uid}` }),
          u.bio ? h('div', { class: 'bio', text: u.bio }) : null,
          h('div', { class: 'actions' }, isChat ? [startBtn, contactBtn] : [contactBtn, startBtn])));
    }

    const form = h('form', {
      class: 'uid-row',
      onsubmit: async (e) => {
        e.preventDefault();
        const uid = input.value.trim();
        if (!uid) return showMsg('alert-error', 'Masukkan UID terlebih dahulu.');
        searchBtn.disabled = true;
        result.replaceChildren(h('div', { class: 'center' }, h('div', { class: 'spinner' })));
        try {
          const data = await api(`/api/users/uid/${encodeURIComponent(uid)}`);
          if (data.self) showMsg('alert-error', 'Ini adalah UID Anda sendiri. Anda tidak bisa memulai chat atau menambahkan diri sendiri.');
          else renderFound(data);
        } catch (err) {
          if (err.status === 404) showMsg('alert-error', 'User Not Found — tidak ada pengguna dengan UID tersebut.');
          else showMsg('alert-error', err.message);
        }
        searchBtn.disabled = false;
      }
    }, input, searchBtn);

    modal = openModal(isChat ? 'Mulai Chat' : 'Tambah Kontak',
      h('div', null,
        h('p', { class: 'hint', text: 'Masukkan UID pengguna yang ingin Anda hubungi.' }),
        form,
        result));
    input.focus();
  }

  function openUserInfo(uid) {
    const body = h('div', null, h('div', { class: 'center' }, h('div', { class: 'spinner' })));
    const modal = openModal('Info pengguna', body);
    api(`/api/users/uid/${encodeURIComponent(uid)}`).then((data) => {
      const u = data.user;
      const render = () => {
        const btn = h('button', { class: 'btn', type: 'button', onclick: async (e) => {
          e.currentTarget.disabled = true;
          try {
            if (data.isContact) { await api(`/api/contacts/${encodeURIComponent(u.uid)}`, { method: 'DELETE' }); data.isContact = false; }
            else { await api('/api/contacts', { method: 'POST', json: { uid: u.uid } }); data.isContact = true; }
            await loadContacts();
          } catch (err) { toast(err.message, 'error'); }
          render();
        } }, data.isContact ? 'Hapus dari kontak' : 'Tambah ke Kontak');
        body.replaceChildren(
          h('div', { class: 'found' },
            avatar(u, 'xl', false),
            h('div', { class: 'nm', text: u.displayName }),
            h('div', { class: 'un', text: `@${u.username}` }),
            h('div', { class: 'pill' + (u.online ? '' : ' off'), text: u.online ? 'Online' : 'Offline' }),
            u.bio ? h('div', { class: 'bio', text: u.bio }) : null,
            h('div', { class: 'uidchip' },
              h('span', { text: 'UID' }), h('b', { text: u.uid }),
              h('button', { class: 'btn btn-sm', type: 'button', onclick: () => copyUid(u.uid) }, icon('copy', true), 'Copy UID')),
            h('div', { class: 'actions' }, btn)));
      };
      render();
    }).catch((e) => {
      body.replaceChildren(h('div', { class: 'alert alert-error', text: e.message }));
    });
    return modal;
  }

  // ======================================================
  // Profil
  // ======================================================
  function renderProfile(editing) {
    const me = S.me;
    const fileInput = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp,image/gif', hidden: true, 'aria-label': 'Pilih foto profil' });
    fileInput.addEventListener('change', async () => {
      const f = fileInput.files && fileInput.files[0];
      if (!f) return;
      if (!/^image\/(jpeg|png|webp|gif)$/.test(f.type)) return toast('Format harus JPG, PNG, WEBP, atau GIF.', 'error');
      const fd = new FormData();
      fd.append('avatar', f);
      try {
        const { user } = await api('/api/profile/avatar', { method: 'POST', form: fd });
        S.me = user;
        toast('Foto profil diperbarui.');
        renderFoot();
        renderProfile(editing);
      } catch (e) {
        toast(e.message, 'error');
      }
      fileInput.value = '';
    });

    const online = S.connected;
    const top = h('div', { class: 'profile-top' },
      h('div', { class: 'avatar-edit' },
        avatar(me, 'xl'),
        h('button', { class: 'cam', type: 'button', 'aria-label': 'Ganti foto profil', title: 'Ganti foto profil', onclick: () => fileInput.click() }, icon('camera', true))),
      h('h2', { text: me.displayName }),
      h('div', { class: 'un', text: `@${me.username}` }),
      h('div', { class: 'pill' + (online ? '' : ' off'), text: online ? 'Online' : 'Offline' }),
      me.avatarUrl ? h('button', { class: 'btn btn-sm btn-danger', type: 'button', onclick: async () => {
        try {
          const { user } = await api('/api/profile/avatar', { method: 'DELETE' });
          S.me = user;
          renderFoot();
          renderProfile(editing);
          toast('Foto profil dihapus.');
        } catch (e) { toast(e.message, 'error'); }
      } }, 'Hapus foto') : null);

    let body;
    if (!editing) {
      body = h('div', null,
        h('div', { class: 'kv' }, h('span', { class: 'k', text: 'Nama tampilan' }), h('span', { class: 'v', text: me.displayName })),
        h('div', { class: 'kv' }, h('span', { class: 'k', text: 'Username' }), h('span', { class: 'v', text: `@${me.username}` })),
        h('div', { class: 'kv' }, h('span', { class: 'k', text: 'UID' }),
          h('span', { class: 'v' }, h('b', { text: me.uid }),
            h('button', { class: 'btn btn-sm', type: 'button', onclick: () => copyUid(me.uid) }, icon('copy', true), 'Copy UID'))),
        h('div', { class: 'kv' }, h('span', { class: 'k', text: 'Email' }), h('span', { class: 'v', text: me.email })),
        h('div', { class: 'kv' }, h('span', { class: 'k', text: 'Bio' }), h('span', { class: 'v bio', text: me.bio || '—' })),
        h('div', { class: 'kv' }, h('span', { class: 'k', text: 'Bergabung' }), h('span', { class: 'v', text: joinFmt.format(new Date(me.createdAt)) })),
        h('div', { class: 'row-actions' },
          h('button', { class: 'btn btn-dark', type: 'button', onclick: () => renderProfile(true) }, 'Edit Profil')));
    } else {
      const alertBox = h('div', { class: 'alert alert-error', role: 'alert', hidden: true });
      const fName = h('input', { class: 'input', type: 'text', maxlength: '50', required: true, value: me.displayName });
      const fUser = h('input', { class: 'input', type: 'text', maxlength: '20', autocapitalize: 'none', required: true, value: me.username });
      const fBio = h('textarea', { class: 'input', maxlength: '300', rows: '3' });
      fBio.value = me.bio || '';
      const saveBtn = h('button', { class: 'btn btn-primary', type: 'submit' }, 'Simpan');
      body = h('form', {
        onsubmit: async (e) => {
          e.preventDefault();
          alertBox.hidden = true;
          saveBtn.disabled = true;
          try {
            const { user } = await api('/api/profile', { method: 'PUT', json: { display_name: fName.value, username: fUser.value, bio: fBio.value } });
            S.me = user;
            toast('Profil diperbarui.');
            renderFoot();
            renderProfile(false);
          } catch (err) {
            alertBox.textContent = err.message;
            alertBox.hidden = false;
            saveBtn.disabled = false;
          }
        }
      },
      alertBox,
      h('label', { class: 'field' }, h('span', { text: 'Nama tampilan' }), fName),
      h('label', { class: 'field' }, h('span', { text: 'Username' }), fUser),
      h('div', { class: 'field' }, h('span', { text: 'UID (tidak dapat diubah)' }), h('input', { class: 'input', value: me.uid, disabled: true, 'aria-label': 'UID' })),
      h('label', { class: 'field' }, h('span', { text: 'Bio' }), fBio),
      h('div', { class: 'row-actions' }, saveBtn, h('button', { class: 'btn', type: 'button', onclick: () => renderProfile(false) }, 'Batal')));
    }

    viewRoot().replaceChildren(
      topbar('Profil'),
      h('div', { class: 'page' }, h('div', { class: 'card' }, top, fileInput, body)));
  }

  // ======================================================
  // Pengaturan
  // ======================================================
  function renderSettings() {
    const alertBox = h('div', { class: 'alert', role: 'alert', hidden: true });
    const cur = h('input', { class: 'input', type: 'password', autocomplete: 'current-password', required: true });
    const nw = h('input', { class: 'input', type: 'password', autocomplete: 'new-password', minlength: '8', maxlength: '72', required: true });
    const cf = h('input', { class: 'input', type: 'password', autocomplete: 'new-password', maxlength: '72', required: true });
    const saveBtn = h('button', { class: 'btn btn-dark', type: 'submit' }, 'Ubah password');
    const pwForm = h('form', {
      onsubmit: async (e) => {
        e.preventDefault();
        alertBox.hidden = true;
        saveBtn.disabled = true;
        try {
          await api('/api/profile/password', { method: 'PUT', json: { current_password: cur.value, new_password: nw.value, confirm_password: cf.value } });
          pwForm.reset();
          alertBox.className = 'alert alert-success';
          alertBox.textContent = 'Password berhasil diubah.';
        } catch (err) {
          alertBox.className = 'alert alert-error';
          alertBox.textContent = err.message;
        }
        alertBox.hidden = false;
        saveBtn.disabled = false;
      }
    },
    alertBox,
    h('label', { class: 'field' }, h('span', { text: 'Password saat ini' }), cur),
    h('label', { class: 'field' }, h('span', { text: 'Password baru' }), nw),
    h('label', { class: 'field' }, h('span', { text: 'Konfirmasi password baru' }), cf),
    saveBtn);

    const sound = h('input', { type: 'checkbox', id: 'opt-sound' });
    sound.checked = soundOn();
    sound.addEventListener('change', () => {
      try { localStorage.setItem('ernesto.sound', sound.checked ? '1' : '0'); } catch (e) { /* abaikan */ }
      if (sound.checked) beep();
    });

    viewRoot().replaceChildren(
      topbar('Pengaturan'),
      h('div', { class: 'page' },
        h('div', { class: 'card' }, h('h3', { text: 'Ubah password' }), pwForm),
        h('div', { class: 'card' }, h('h3', { text: 'Notifikasi' }),
          h('label', { class: 'toggle', for: 'opt-sound' },
            h('span', null, 'Bunyi untuk pesan baru', h('div', { class: 'hint', text: 'Dibunyikan saat pesan masuk di percakapan yang sedang tidak dibuka.' })),
            sound)),
        h('div', { class: 'card' }, h('h3', { text: 'Akun' }),
          h('button', { class: 'btn btn-danger', type: 'button', onclick: logout }, icon('logout', true), 'Keluar'))));
  }

  async function logout() {
    try { await api('/api/auth/logout', { method: 'POST' }); } catch (e) { /* tetap lanjut */ }
    window.location.href = '/login';
  }

  // ======================================================
  // Socket.IO
  // ======================================================
  function setNet(offline) {
    ui.netbar.hidden = !offline;
  }

  function updatePresence(p) {
    let changed = false;
    const apply = (u) => {
      if (u.uid === p.uid) {
        u.online = p.online;
        if (p.lastSeen) u.lastSeen = p.lastSeen;
        changed = true;
      }
    };
    S.chats.forEach((c) => apply(c.user));
    S.contacts.forEach(apply);
    if (changed) {
      renderSidebar();
      refreshChatHeader();
    }
  }

  async function resync() {
    try {
      await Promise.all([loadChats(), loadContacts()]);
      if (S.view === 'chat' && S.activeId) {
        await loadMessages(S.activeId, false);
        markRead(S.activeId);
      }
    } catch (e) { /* akan dicoba lagi pada koneksi berikutnya */ }
  }

  function connectSocket() {
    socket = io({ reconnectionDelayMax: 5000 });
    socket.on('connect', () => {
      S.connected = true;
      setNet(false);
      if (S.everConnected) resync();
      S.everConnected = true;
      if (S.view === 'profile') renderProfile(false);
    });
    socket.on('disconnect', () => {
      S.connected = false;
      setNet(true);
    });
    socket.on('connect_error', (err) => {
      if (err && err.message === 'unauthorized') {
        window.location.href = '/login';
        return;
      }
      S.connected = false;
      setNet(true);
    });
    socket.on('message:new', handleIncoming);
    socket.on('messages:read', ({ conversationId, upTo }) => {
      const cd = getCd(conversationId);
      cd.otherLastRead = Math.max(cd.otherLastRead, upTo || 0);
      const chat = chatById(conversationId);
      if (chat) chat.otherLastRead = cd.otherLastRead;
      if (S.view === 'chat' && S.activeId === conversationId) renderMessages();
    });
    socket.on('chat:read-sync', ({ conversationId }) => {
      const chat = chatById(conversationId);
      if (chat && chat.unread) {
        chat.unread = 0;
        renderSidebar();
        updateUnreadTotal();
      }
    });
    socket.on('presence:update', updatePresence);
    socket.on('chat:created', () => { loadChats().catch(() => {}); });
  }

  // ======================================================
  // Inisialisasi
  // ======================================================
  function bootError(msg) {
    $('#boot').replaceChildren(
      h('div', { class: 'alert alert-error', text: msg || 'Gagal memuat aplikasi.' }),
      h('button', { class: 'btn', type: 'button', onclick: () => window.location.reload() }, 'Coba lagi'));
  }

  async function init() {
    try {
      const { user } = await api('/api/auth/me');
      S.me = user;
      await Promise.all([loadChats(), loadContacts()]);
    } catch (e) {
      return bootError(e.message);
    }

    ui.netbar = h('div', { class: 'netbar', role: 'status', hidden: true, text: 'Terputus dari server. Menyambung ulang…' });
    ui.root = h('div', { class: 'viewroot' });
    $('#main').append(ui.netbar, ui.root);

    $('#btn-settings').append(icon('sliders'));
    $('#btn-logout').append(icon('logout'));
    $('#btn-new').addEventListener('click', () => openUidModal('chat'));
    $('#btn-profile').addEventListener('click', () => showView('profile'));
    $('#btn-settings').addEventListener('click', () => showView('settings'));
    $('#btn-logout').addEventListener('click', logout);
    document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => setTab(t.dataset.tab)));
    $('#sb-filter').addEventListener('input', (e) => {
      S.filter = e.target.value;
      renderSidebar();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && S.view === 'chat' && S.activeId) markRead(S.activeId);
    });

    $('#boot').remove();
    $('#app').hidden = false;
    connectSocket();
    showView('welcome');
  }

  init();
})();
