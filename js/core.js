/* ERP Kontraktor — inti: konfigurasi, server, penyimpanan, sinkron, utilitas, komponen UI, keterangan. */
'use strict';
const SB_URL = 'https://herltzublcqpbgyxbbyp.supabase.co';
const SB_KEY = 'sb_publishable_FMSC0iqDRLsRXtvTtZX0Ow_piPi5bli'; // kunci publik; tabel tertutup, akses hanya lewat fungsi erp_*
const ADMIN_WA = '6282299774825';
const LSP = 'erp.';
const APPNAME = 'ERP Kontraktor';

const UNITS = ['AMP', 'CMP', 'SCP', 'PCP'];
const UNIT_NAME = { AMP: 'Asphalt Mixing Plant', CMP: 'Concrete Mixing Plant', SCP: 'Stone Crusher Plant', PCP: 'Precast Concrete Plant', DPK: 'Divisi Peralatan & Kendaraan', PRY: 'Proyek', HO: 'Head Office' };
const SEGS = ['AMP', 'CMP', 'SCP', 'PCP', 'DPK', 'PRY', 'HO']; // segmen usaha untuk laporan
const DIVISI = ['Direksi', 'Marketing', 'PPIC & Pengadaan', 'Produksi', 'Proyek', 'Gudang & Logistik', 'Keuangan', 'Akuntansi & Pajak', 'HRD & Umum', 'Peralatan'];
const ROLES = { admin: 'Admin', direktur: 'Direktur', manager: 'Manager', staff: 'Staf', viewer: 'Hanya lihat' };

/* ---------- utilitas ---------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } };
const lsDel = k => { try { localStorage.removeItem(k); } catch { } };
const uid = (p = '') => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const num = v => { if (typeof v === 'number') return isFinite(v) ? v : 0; const s = String(v ?? '').trim(); if (!s) return 0; const n = Number(s.replace(/\./g, '').replace(',', '.')); return isFinite(n) ? n : (isFinite(+s) ? +s : 0); };
const round = (v, d = 2) => Math.round((+v || 0) * 10 ** d) / 10 ** d;
const fmtN = (v, d = 0) => (+v || 0).toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d });
const fmtQ = v => { v = +v || 0; return v.toLocaleString('id-ID', { maximumFractionDigits: 2 }); };
const rp = v => { v = Math.round(+v || 0); return (v < 0 ? '(' : '') + Math.abs(v).toLocaleString('id-ID') + (v < 0 ? ')' : ''); };
const rpx = v => 'Rp ' + rp(v);
const BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
const BLS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const fmtD = s => { if (!s) return ''; const [y, m, d] = String(s).slice(0, 10).split('-'); return y && m && d ? `${+d} ${BLS[+m - 1]} ${y}` : s; };
const fmtDL = s => { if (!s) return ''; const [y, m, d] = String(s).slice(0, 10).split('-'); return y && m && d ? `${+d} ${BLN[+m - 1]} ${y}` : s; };
const fmtM = s => { if (!s) return ''; const [y, m] = s.split('-'); return BLN[+m - 1] + ' ' + y; };
const fmtTS = s => { if (!s) return ''; const d = new Date(s); return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) + ' ' + d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }); };
const addDays = (s, n) => { const d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const daysBetween = (a, b) => Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 864e5);
const monthEnd = ym => { const [y, m] = ym.split('-').map(Number); return ym + '-' + String(new Date(y, m, 0).getDate()).padStart(2, '0'); };
const sum = (a, f = x => x) => a.reduce((s, x) => s + (+f(x) || 0), 0);
const groupBy = (a, f) => a.reduce((m, x) => { const k = f(x); (m[k] = m[k] || []).push(x); return m; }, {});
const debounce = (f, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); }; };
const waLink = (n, t) => 'https://wa.me/' + n + '?text=' + encodeURIComponent(t || '');
function terbilang(n) {
  n = Math.floor(Math.abs(+n || 0));
  const s = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
  const f = x => x < 12 ? s[x] : x < 20 ? f(x - 10) + ' belas' : x < 100 ? f(Math.floor(x / 10)) + ' puluh ' + f(x % 10) : x < 200 ? 'seratus ' + f(x - 100) : x < 1000 ? f(Math.floor(x / 100)) + ' ratus ' + f(x % 100) : x < 2000 ? 'seribu ' + f(x - 1000) : x < 1e6 ? f(Math.floor(x / 1000)) + ' ribu ' + f(x % 1000) : x < 1e9 ? f(Math.floor(x / 1e6)) + ' juta ' + f(x % 1e6) : x < 1e12 ? f(Math.floor(x / 1e9)) + ' miliar ' + f(x % 1e9) : f(Math.floor(x / 1e12)) + ' triliun ' + f(x % 1e12);
  const r = f(n).replace(/\s+/g, ' ').trim();
  return (r || 'nol') + ' rupiah';
}

/* ---------- ikon garis (seperlunya) ---------- */
const ICONS = {
  home: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  road: '<circle cx="5" cy="12" r="2.5"/><circle cx="12" cy="12" r="2.5"/><circle cx="19" cy="12" r="2.5"/><path d="M7.5 12h2M14.5 12h2"/>',
  db: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  tag: '<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z"/><circle cx="8" cy="8" r="1.5"/>',
  hard: '<path d="M2 18h20M4 18a8 8 0 0 1 16 0M12 6v4M9 7l1 3M15 7l-1 3"/>',
  box: '<path d="M21 8l-9-5-9 5v8l9 5 9-5zM3 8l9 5 9-5M12 13v8"/>',
  cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l3 12h11l2-8H6.5"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  wallet: '<path d="M3 7h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 7l12-4v4M16 13h2"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5zM4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
  truck: '<path d="M1 5h13v11H1zM14 9h4l3 3v4h-7"/><circle cx="5.5" cy="18.5" r="2"/><circle cx="17.5" cy="18.5" r="2"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  file: '<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8zM14 3v5h5M8 13h8M8 17h6"/>',
  flow: '<rect x="3" y="3" width="7" height="5" rx="1"/><rect x="14" y="16" width="7" height="5" rx="1"/><path d="M6.5 8v5h11v3"/>',
  chart: '<path d="M3 3v18h18M7 15l4-5 3 3 5-7"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  chev: '<path d="M9 6l6 6-6 6"/>',
  eye: '<path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  print: '<path d="M6 9V3h12v6M6 18H4a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1h16a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2M6 14h12v7H6z"/>',
  dl: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M5 7l1 13h12l1-13M9 7V4h6v3"/>',
  wa: '<path d="M3 21l1.6-5A8.5 8.5 0 1 1 8 19.4z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1.2-1.4-2-1-1 .8c-1-.4-1.8-1.2-2.2-2.2l.8-1-1-2z"/>',
  out: '<path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l5-5-5-5M15 12H3"/>',
  sop: '<path d="M9 4h6v3H9zM7 5H5v15h14V5h-2M8 11h8M8 15h5"/>',
  sync: '<path d="M21 12a9 9 0 0 1-15.5 6.2L3 16M3 12a9 9 0 0 1 15.5-6.2L21 8M21 3v5h-5M3 21v-5h5"/>',
};
const ic = (n, c = 'ic') => `<svg class="${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;

/* ---------- server ---------- */
async function rpc(fn, args) {
  const r = await fetch(SB_URL + '/rest/v1/rpc/' + fn, { method: 'POST', headers: { apikey: SB_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(args || {}) });
  let j = null;
  try { j = await r.json(); } catch { }
  if (!r.ok) throw new Error((j && j.message) || ('HTTP ' + r.status));
  return j;
}

/* ---------- penyimpanan lokal (IndexedDB) ---------- */
const IDB = {
  db: null,
  open() { return this.db || (this.db = new Promise((ok, no) => { try { const q = indexedDB.open('erp-kontraktor', 1); q.onupgradeneeded = () => q.result.createObjectStore('kv'); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); } catch (e) { no(e); } })); },
  async get(k) { try { const db = await this.open(); return await new Promise(ok => { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => ok(q.result); q.onerror = () => ok(undefined); }); } catch { return undefined; } },
  async set(k, v) { try { const db = await this.open(); await new Promise(ok => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = ok; t.onerror = ok; }); } catch { } },
  async clear() { try { const db = await this.open(); await new Promise(ok => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').clear(); t.oncomplete = ok; t.onerror = ok; }); } catch { } },
};

/* ---------- data & sinkron ---------- */
const S = {
  token: lsGet(LSP + 'token', ''), user: lsGet(LSP + 'user', null), users: [],
  docs: new Map(), seq: 0, ver: 0, syncing: false, syncErr: '', timer: null,
};
const D = { // akses dokumen
  all(kind) { const r = []; for (const d of S.docs.values()) if (d.kind === kind && !d.del) r.push(d); return r; },
  get(id) { const d = S.docs.get(id); return d && !d.del ? d : null; },
  live(kind) { return this.all(kind).filter(d => d.data.st !== 'batal'); },
  by(kind, f) { return this.all(kind).filter(f); },
};
const listeners = new Set();
const onData = f => listeners.add(f);
function changed() { S.ver++; listeners.forEach(f => { try { f(); } catch (e) { console.error(e); } }); }
const saveCache = debounce(() => IDB.set('docs', { seq: S.seq, docs: Array.from(S.docs.values()), uid: S.user && S.user.id }), 800);
async function loadCache() {
  const c = await IDB.get('docs');
  if (c && c.docs && (!S.user || c.uid === S.user.id)) { c.docs.forEach(d => S.docs.set(d.id, d)); S.seq = c.seq || 0; }
}
function setSync(state, msg) {
  S.syncErr = state === 'err' ? msg || 'gagal' : '';
  const el = $('#sync'); if (!el) return;
  el.className = 'sync ' + (state || '');
  el.innerHTML = '<i></i><span>' + (state === 'busy' ? 'Menyinkronkan' : state === 'err' ? 'Offline' : 'Tersinkron') + '</span>';
  el.dataset.tip = state === 'err' ? 'Tidak terhubung ke server: ' + msg + '. Perubahan tetap tersimpan di perangkat dan dikirim saat koneksi pulih.' : 'Data tersimpan di server dan disinkronkan otomatis setiap 30 detik.';
}
async function sync(force) {
  if (S.syncing || !S.token) return;
  S.syncing = true; setSync('busy');
  try {
    await flushQueue();
    let more = true, got = 0;
    while (more) {
      const r = await rpc('erp_sync', { p_token: S.token, p_since: force ? 0 : S.seq });
      if (r.err === 'auth') return authLost();
      (r.docs || []).forEach(d => S.docs.set(d.id, d));
      got += (r.docs || []).length; S.seq = r.seq || S.seq; more = !!r.more; force = false;
    }
    setSync('');
    if (got) { saveCache(); changed(); }
  } catch (e) { setSync('err', e.message); }
  finally { S.syncing = false; }
}
/* antrean tulis: disimpan dulu ke perangkat, dikirim ke server */
let QUEUE = lsGet(LSP + 'queue', []);
async function flushQueue() {
  while (QUEUE.length) {
    const batch = QUEUE.slice(0, 40);
    const r = await rpc('erp_put', { p_token: S.token, p_docs: batch });
    if (r.err === 'auth') return authLost();
    if (r.err) { // tolak: kembalikan dari server
      const bad = batch.find(x => x.id === r.id) || batch[0];
      QUEUE = QUEUE.filter(x => x !== bad); lsSet(LSP + 'queue', QUEUE);
      toast({ role: 'Anda tidak berwenang untuk tindakan ini.', locked: 'Dokumen sudah Posting dan dikunci. Hanya manager/direktur yang dapat membatalkan.' }[r.err] || 'Ditolak server: ' + r.err, 'bad');
      S.seq = 0; continue;
    }
    (r.docs || []).forEach(x => { const d = S.docs.get(x.id); if (d) d.seq = x.seq; });
    QUEUE = QUEUE.slice(batch.length); lsSet(LSP + 'queue', QUEUE);
  }
}
async function put(docs) { // docs: [{id, kind, data, del}]
  docs = [].concat(docs);
  const now = new Date().toISOString();
  docs.forEach(x => {
    const old = S.docs.get(x.id);
    S.docs.set(x.id, { id: x.id, kind: x.kind, data: x.data, del: !!x.del, by: S.user.uname, at: now, created: old ? old.created : now, seq: old ? old.seq : 0 });
    QUEUE.push({ id: x.id, kind: x.kind, data: x.data, del: !!x.del });
  });
  lsSet(LSP + 'queue', QUEUE); saveCache(); changed();
  setSync('busy');
  try { await flushQueue(); setSync(''); } catch (e) { setSync('err', e.message); }
}
async function nextNo(key) {
  try { const r = await rpc('erp_no', { p_token: S.token, p_key: key }); if (r.n) return r.n; } catch { }
  return Math.floor(Date.now() / 1000) % 100000; // cadangan saat offline
}
async function loadUsers() { try { const r = await rpc('erp_users_list', { p_token: S.token }); if (r.users) S.users = r.users; } catch { } }
const uname = u => { const x = S.users.find(v => v.uname === u); return x ? x.nama : u === 'migrasi' ? 'Migrasi data' : (u || ''); };
const can = {
  write: () => S.user && S.user.role !== 'viewer',
  approve: () => S.user && ['admin', 'direktur', 'manager'].includes(S.user.role),
  director: () => S.user && ['admin', 'direktur'].includes(S.user.role),
  admin: () => S.user && S.user.role === 'admin',
};

/* ---------- toast & dialog ---------- */
function toast(msg, type = '', ms = 3200) {
  let w = $('.toasts'); if (!w) { w = document.createElement('div'); w.className = 'toasts'; document.body.appendChild(w); }
  const t = document.createElement('div'); t.className = 'toast ' + type; t.textContent = msg; w.appendChild(t);
  setTimeout(() => t.remove(), ms);
}
function modal(title, body, foot, wide) {
  closeModal();
  const m = document.createElement('div'); m.className = 'modal'; m.id = 'modal';
  m.innerHTML = `<div class="mbox ${wide ? 'wide' : ''}" role="dialog" aria-modal="true"><div class="mh"><h3>${esc(title)}</h3><button class="ib" data-x aria-label="Tutup">${ic('x')}</button></div><div class="mb2">${body}</div>${foot ? `<div class="mf">${foot}</div>` : ''}</div>`;
  document.body.appendChild(m);
  m.addEventListener('mousedown', e => { if (e.target === m) closeModal(); });
  $('[data-x]', m).onclick = closeModal;
  return m;
}
const closeModal = () => { const m = $('#modal'); if (m) m.remove(); hideTip(); };
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
function ask(title, text, okLabel = 'Ya', danger) {
  return new Promise(ok => {
    const m = modal(title, `<p style="margin:0">${text}</p>`, `<button class="btn" data-n>Batal</button><button class="btn ${danger ? 'bad' : 'pri'}" data-y>${esc(okLabel)}</button>`);
    $('[data-n]', m).onclick = () => { closeModal(); ok(false); };
    $('[data-y]', m).onclick = () => { closeModal(); ok(true); };
  });
}
function dateAsk(title, label, val) {
  return new Promise(ok => {
    const m = modal(title, `<label class="fld"><span>${esc(label)}</span><input id="p3" type="date" value="${esc(val || '')}"></label>`, `<button class="btn" data-n>Batal</button><button class="btn pri" data-y>Simpan</button>`);
    $('[data-n]', m).onclick = () => { closeModal(); ok(null); };
    $('[data-y]', m).onclick = () => { const v = $('#p3', m).value; closeModal(); ok(v || null); };
  });
}
function prompt2(title, label, val = '', tip = '') {
  return new Promise(ok => {
    const m = modal(title, `<label class="fld"><span>${esc(label)}</span><textarea id="p2" ${tip ? `data-tip="${esc(tip)}"` : ''}>${esc(val)}</textarea></label>`, `<button class="btn" data-n>Batal</button><button class="btn pri" data-y>Simpan</button>`);
    $('[data-n]', m).onclick = () => { closeModal(); ok(null); };
    $('[data-y]', m).onclick = () => { const v = $('#p2', m).value; closeModal(); ok(v); };
    setTimeout(() => $('#p2', m).focus(), 50);
  });
}

/* ---------- keterangan (kotak dialog saat kursor diarahkan) ----------
   Elemen dengan atribut data-tip menampilkan kotak keterangan. Format "Judul|Isi" menampilkan judul tebal. */
let tipEl = null, tipT = null, tipFor = null;
function showTip(el) {
  const raw = el.dataset.tip; if (!raw) return;
  if (!tipEl) { tipEl = document.createElement('div'); tipEl.className = 'tipbox'; tipEl.setAttribute('role', 'tooltip'); document.body.appendChild(tipEl); }
  const [h, b] = raw.includes('|') ? raw.split('|') : ['', raw];
  tipEl.innerHTML = (h ? `<b>${esc(h)}</b>` : '') + esc(b);
  tipEl.className = 'tipbox'; tipEl.style.left = '-999px'; tipEl.style.top = '0';
  const r = el.getBoundingClientRect(), tw = tipEl.offsetWidth, th = tipEl.offsetHeight, vw = innerWidth, vh = innerHeight;
  let left = Math.min(Math.max(8, r.left + Math.min(r.width / 2, 40) - 20), vw - tw - 8);
  let top = r.bottom + 10, cls = 'dn';
  if (top + th > vh - 8) { top = r.top - th - 10; cls = 'up'; }
  tipEl.style.left = left + 'px'; tipEl.style.top = Math.max(8, top) + 'px';
  tipEl.style.setProperty('--ax', Math.min(Math.max(10, r.left + Math.min(r.width / 2, 40) - left - 5), tw - 20) + 'px');
  tipEl.classList.add(cls); requestAnimationFrame(() => tipEl && tipEl.classList.add('on'));
  tipFor = el;
}
function hideTip() { clearTimeout(tipT); tipFor = null; if (tipEl) tipEl.classList.remove('on'); }
document.addEventListener('mouseover', e => {
  const el = e.target.closest && e.target.closest('[data-tip]');
  if (el === tipFor) return;
  hideTip(); if (!el) return;
  tipT = setTimeout(() => showTip(el), 380);
});
document.addEventListener('focusin', e => { const el = e.target.closest && e.target.closest('[data-tip]'); hideTip(); if (el && el.matches('input,select,textarea')) tipT = setTimeout(() => showTip(el), 250); });
document.addEventListener('focusout', hideTip);
document.addEventListener('scroll', hideTip, true);
document.addEventListener('mousedown', hideTip);

/* ---------- unduh, PDF, Excel ---------- */
function loadScript(src) { return new Promise((ok, no) => { if ($(`script[src="${src}"]`)) return ok(); const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('Gagal memuat ' + src)); document.head.appendChild(s); }); }
async function libPDF() {
  await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
  await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js');
  return window.jspdf.jsPDF;
}
async function libXLSX() { await loadScript('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'); return window.XLSX; }
let LOGO64 = null;
let LOGO_AR = 1.27;
async function logo64() {
  if (LOGO64) return LOGO64;
  try {
    const img = new Image(); img.src = 'assets/logo.png'; await img.decode();
    const w = 240, h = Math.round(w * img.naturalHeight / img.naturalWidth), c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(img, 0, 0, w, h);
    LOGO64 = c.toDataURL('image/jpeg', .9); LOGO_AR = img.naturalWidth / img.naturalHeight;
  } catch { LOGO64 = ''; }
  return LOGO64;
}
const company = () => (D.get('cfgCompany') || { data: {} }).data;
/* laporan PDF standar: kop perusahaan, judul, keterangan, tabel, tanda tangan opsional */
async function pdfReport({ title, sub = '', head, body, foot, orient = 'p', sign, colStyles, extra, after, file }) {
  const jsPDF = await libPDF();
  const doc = new jsPDF({ orientation: orient, unit: 'mm', format: 'a4' });
  const W = doc.internal.pageSize.getWidth(), co = company();
  const lg = await logo64();
  const kop = () => {
    if (lg) try { doc.addImage(lg, 'JPEG', 14, 6.5, 14 * LOGO_AR, 14, 'logo', 'FAST'); } catch { }
    doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.text(co.nama || 'PT. Armada Hada Graha', 40, 13);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(90);
    doc.text((co.alamat || '') + (co.telp ? '  Telp ' + co.telp : ''), 40, 17.5);
    doc.setTextColor(0); doc.setDrawColor(20, 54, 95); doc.setLineWidth(.6); doc.line(14, 22, W - 14, 22);
  };
  kop();
  doc.setFont('helvetica', 'bold'); doc.setFontSize(12.5); doc.text(title, W / 2, 30, { align: 'center' });
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.8);
  let y = 35;
  [].concat(sub || []).filter(Boolean).forEach(s => { doc.text(String(s), W / 2, y, { align: 'center' }); y += 4.4; });
  if (extra) y = extra(doc, y + 1, W) || y;
  doc.autoTable({
    startY: y + 2, head: [head], body, foot: foot ? [foot] : undefined, theme: 'grid', margin: { left: 14, right: 14, top: 26 },
    styles: { fontSize: 7.8, cellPadding: 1.4, lineColor: [205, 214, 226], lineWidth: .15, textColor: 20 },
    headStyles: { fillColor: [20, 54, 95], textColor: 255, fontStyle: 'bold' }, footStyles: { fillColor: [236, 241, 247], textColor: 20, fontStyle: 'bold' },
    columnStyles: colStyles || {}, didDrawPage: d => { if (d.pageNumber > 1) kop(); },
  });
  let fy = doc.lastAutoTable.finalY + 8;
  if (after) fy = after(doc, fy - 4, W) + 6;
  if (sign && sign.length) {
    if (fy > doc.internal.pageSize.getHeight() - 40) { doc.addPage(); kop(); fy = 32; }
    const w = (W - 28) / sign.length;
    doc.setFontSize(8.5);
    sign.forEach((s, i) => { const x = 14 + w * i + w / 2; doc.text(s, x, fy, { align: 'center' }); doc.text('( ............................ )', x, fy + 22, { align: 'center' }); });
  }
  const n = doc.internal.getNumberOfPages();
  for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFontSize(7); doc.setTextColor(120); doc.text(`Dicetak ${fmtTS(new Date())} oleh ${S.user ? S.user.nama : ''}  ·  Hal ${i}/${n}`, W - 14, doc.internal.pageSize.getHeight() - 7, { align: 'right' }); }
  doc.save((file || title).replace(/[^\w\- ]+/g, '').replace(/\s+/g, '_') + '.pdf');
}
async function xlsxExport(name, sheets) { // sheets: [{name, rows:[[...]]}]
  const X = await libXLSX(); const wb = X.utils.book_new();
  sheets.forEach(s => X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(s.rows), s.name.slice(0, 31)));
  X.writeFile(wb, name.replace(/[^\w\- ]+/g, '').replace(/\s+/g, '_') + '.xlsx');
}
