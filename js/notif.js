/* 🔔 Lonceng notifikasi: semua update dokumen oleh pengguna lain (14 hari), klik → buka dokumen yang diupdate.
   Admin dapat membatalkan (menghapus) satu update: dokumen kembali ke isi sebelum update itu; dokumen baru terhapus.
   Sumber: tabel server erp_hist (diisi erp_put). Penanda sudah dibaca = id terakhir yang dilihat, disimpan per pengguna di perangkat. */
'use strict';
const N = { list: [], ver: '', open: false, tab: 'all', first: true, busy: false, lastRing: 0, seenOpen: 0 };
const nSeenKey = () => LSP + 'nseen.' + (S.user ? S.user.uname : '');
const nSeen = () => +lsGet(nSeenKey(), 0) || 0;
const nSoundOn = () => lsGet(LSP + 'nsound', true) !== false;
const nMine = x => S.user && x.by === S.user.uname;
const nList = () => N.list.filter(x => !nMine(x));
const nUnread = () => { const s = nSeen(); return nList().filter(x => x.id > s).length; };
const KIND_NAME = { cfg: 'Profil perusahaan', coa: 'Akun' };
const kindName = k => (DT[k] && DT[k].t) || KIND_NAME[k] || k;
const ST_ACT = { draft: 'mengembalikan ke draft', diajukan: 'mengajukan', disetujui: 'menyetujui', ditolak: 'menolak', posted: 'memposting', batal: 'membatalkan', rpb: 'menjadwalkan pembayaran', selesai: 'menyelesaikan' };
const ago = t => { const s = (Date.now() - new Date(t)) / 1000; return s < 60 ? 'baru saja' : s < 3600 ? Math.floor(s / 60) + ' menit lalu' : s < 86400 ? Math.floor(s / 3600) + ' jam lalu' : s < 172800 ? 'kemarin ' + new Date(t).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : fmtTS(t); };
function nInfo(x) { // [ikon, kalimat aksi, keterangan]
  const d = S.docs.get(x.doc), nm = kindName(x.kind), no = x.no || (d && (d.data.no || d.data.kode || d.data.nama)) || '';
  const party = d && DT[x.kind] ? partyName(d) : '';
  const sub = [no, party].filter(Boolean).join(' · ');
  if (x.act === 'new') return ['＋', 'membuat ' + nm, sub];
  if (x.act === 'del') return ['🗑', 'menghapus ' + nm, sub];
  if (x.act === 'st') return ['✓', (ST_ACT[x.new_st] || 'mengubah status') + ' ' + nm, sub + (x.old_st || x.new_st ? ` · ${ST_LABEL[x.old_st] || x.old_st || '–'} → ${ST_LABEL[x.new_st] || x.new_st || '–'}` : '')];
  if (x.act === 'revert') { const o = N.list.find(y => y.id === x.ref); return ['↺', `membatalkan update ${o ? (nMine(o) ? 'Anda' : uname(o.by)) : ''} pada ${nm}`.replace('  ', ' '), sub]; }
  return ['✎', 'memperbarui ' + nm, sub];
}
// hanya update terakhir yang belum dibatalkan pada satu dokumen yang bisa dibatalkan (server memeriksa ulang)
const nCanRevert = x => can.admin() && x.act !== 'revert' && !x.rev_at && !N.list.some(y => y.doc === x.doc && y.id > x.id && y.act !== 'revert' && !y.rev_at);

async function notifPull(force) {
  if (!S.token || !S.user || N.busy) return;
  N.busy = true;
  try {
    const r = await rpc('erp_notif', { p_token: S.token, p_ver: force ? '' : N.ver });
    if (r.err === 'auth') return;
    if (r.same) return;
    const prevMax = N.list.reduce((m, x) => Math.max(m, x.id), 0);
    N.list = r.list || []; N.ver = r.ver || '';
    const fresh = nList().filter(x => x.id > prevMax);
    if (!N.first && fresh.length) bellSound();
    if (N.first && !lsGet(nSeenKey(), 0)) lsSet(nSeenKey(), N.list.reduce((m, x) => Math.max(m, x.id), 0)); // perangkat baru: mulai dari sekarang
    N.first = false;
    renderBell();
  } catch { } finally { N.busy = false; }
}

const BELL_SVG = '<svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true"><path fill="currentColor" d="M12 2a1.6 1.6 0 0 0-1.6 1.6v.55A6.4 6.4 0 0 0 5.6 10.4v4.1L3.8 17.3a.9.9 0 0 0 .76 1.4h14.88a.9.9 0 0 0 .76-1.4l-1.8-2.8v-4.1a6.4 6.4 0 0 0-4.8-6.25V3.6A1.6 1.6 0 0 0 12 2Zm-2.6 17.6a2.6 2.6 0 0 0 5.2 0Z"/></svg>';
const bellHTML = () => `<div class="bellw"><button class="bell-btn" id="bell-btn" type="button" aria-label="Notifikasi"></button><div class="bell-pop" id="bell-pop" hidden></div></div>`;
function renderBell() {
  const b = $('#bell-btn'); if (!b || !S.user) return;
  const n = nUnread();
  b.innerHTML = BELL_SVG + (n ? `<i class="bdot">${n > 99 ? '99+' : n}</i>` : '');
  b.classList.toggle('has', !!n);
  b.dataset.tip = n ? `Notifikasi|${n} update baru dari pengguna lain. Klik untuk melihat.` : 'Notifikasi|Semua update dokumen oleh pengguna lain dalam 14 hari terakhir.';
  if (N.open) renderBellPop();
}
function renderBellPop() {
  const p = $('#bell-pop'); if (!p) return;
  const seen = N.seenOpen, all = nList(), unread = all.filter(x => x.id > seen), list = N.tab === 'new' ? unread : all, adm = can.admin();
  p.innerHTML = `<div class="bp-h"><b>Notifikasi</b><span class="grow"></span><button type="button" class="ib sm" data-bp="snd" data-tip="Bunyi lonceng|${nSoundOn() ? 'Aktif. Klik untuk mematikan.' : 'Mati. Klik untuk menyalakan.'}">${nSoundOn() ? '🔊' : '🔇'}</button><button type="button" class="ib sm" data-bp="x" aria-label="Tutup">${ic('x')}</button></div>
    <div class="bp-tabs"><button type="button" class="${N.tab === 'all' ? 'on' : ''}" data-bp="tab" data-k="all">Semua <small>${all.length}</small></button><button type="button" class="${N.tab === 'new' ? 'on' : ''}" data-bp="tab" data-k="new">Belum dibaca ${unread.length ? `<small class="nb">${unread.length}</small>` : ''}</button></div>
    ${adm ? '<div class="bp-note">Sebagai admin, Anda dapat membatalkan update: dokumen kembali seperti sebelum update itu.</div>' : ''}
    <div class="bp-l">${list.map(x => {
      const [icn, act, sub] = nInfo(x), rv = x.rev_at;
      return `<div class="bp-i ${x.id > seen ? 'new' : ''} ${rv ? 'rev' : ''}" data-bp="go" data-id="${x.id}" role="button" tabindex="0">
        <span class="bp-av">${esc((uname(x.by) || '?').slice(0, 1).toUpperCase())}<i>${icn}</i></span>
        <span class="bp-t"><span><b>${esc(uname(x.by))}</b> ${esc(act)}</span>${sub ? `<small>${esc(sub)}</small>` : ''}
        <em>${esc(ago(x.at))}${rv ? ` · <span class="bp-rv">Dibatalkan oleh ${esc(nMine({ by: x.rev_by }) ? 'Anda' : uname(x.rev_by))}</span>` : ''}</em></span>
        ${adm && nCanRevert(x) ? `<button type="button" class="btn sm bad bp-undo" data-bp="undo" data-id="${x.id}" data-tip="Batalkan update|Hapus update ini: ${x.act === 'new' ? 'dokumen baru ini dihapus.' : 'dokumen dikembalikan ke isi sebelum update.'}">Batalkan</button>` : adm && !rv && x.act !== 'revert' ? `<span class="bp-lock" data-tip="Belum bisa dibatalkan|Dokumen ini sudah diupdate lagi sesudahnya${N.list.some(y => y.doc === x.doc && y.id > x.id && y.act !== 'revert' && !y.rev_at && nMine(y)) ? ' oleh Anda sendiri' : ''}. Batalkan update yang paling baru dulu.">ada update lebih baru</span>` : ''}</div>`;
    }).join('') || `<div class="empty">${N.tab === 'new' ? 'Tidak ada notifikasi baru.' : 'Belum ada update dari pengguna lain dalam 14 hari terakhir.'}</div>`}</div>`;
}
function bellOpen(v) {
  N.open = v == null ? !N.open : v; const p = $('#bell-pop'); if (!p) return;
  p.hidden = !N.open; hideTip();
  if (N.open) {
    N.seenOpen = nSeen(); renderBellPop();
    const mx = nList().reduce((m, x) => Math.max(m, x.id), 0); if (mx > nSeen()) lsSet(nSeenKey(), mx);
    notifPull();
  }
  renderBell();
}
function nGo(x) {
  bellOpen(false);
  const d = S.docs.get(x.doc);
  let h;
  if (x.kind === 'cfg') h = '#/set';
  else if (x.kind === 'coa') h = '#/coa' + (d && d.data.kode ? '?q=' + encodeURIComponent(d.data.kode) : '');
  else if (!DT[x.kind]) return toast('Jenis dokumen tidak dikenal.', 'bad');
  else if (!d || d.del) { toast('Dokumen ini sudah dihapus. Membuka daftar ' + kindName(x.kind) + '.'); h = '#/d/' + x.kind; }
  else h = docHref(d);
  if (location.hash === h) route(true); else location.hash = h;
  setTimeout(() => { const pg = $('#page'); if (pg) { pg.classList.remove('nflash'); void pg.offsetWidth; pg.classList.add('nflash'); } }, 80);
}

/* ---------- pembatalan update (admin) ---------- */
const nShow = v => {
  if (v == null || v === '') return '–';
  if (Array.isArray(v)) return v.length + ' baris';
  if (typeof v === 'object') return JSON.stringify(v).slice(0, 80);
  if (typeof v === 'string' && S.docs.has(v)) { const r = S.docs.get(v); return r.data.nama || r.data.no || r.data.kode || v; }
  if (typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v)) return fmtD(v);
  return String(v).slice(0, 120);
};
function nDiff(kind, a, b) { // baris perbedaan [label, sebelum, sesudah]
  a = a || {}; b = b || {};
  const T0 = DT[kind], lab = {};
  if (T0) { (T0.head || []).forEach(f => lab[f.k] = f.l); }
  lab.lines = 'Rincian'; lab.st = 'Status';
  const out = [];
  new Set(Object.keys(a).concat(Object.keys(b))).forEach(k => {
    if (k === 'log') return;
    if (JSON.stringify(a[k]) === JSON.stringify(b[k])) return;
    let va = k === 'st' ? ST_LABEL[a[k]] || a[k] : nShow(a[k]), vb = k === 'st' ? ST_LABEL[b[k]] || b[k] : nShow(b[k]);
    if (Array.isArray(a[k]) && Array.isArray(b[k]) && a[k].length === b[k].length) { va = a[k].length + ' baris'; vb = a[k].length + ' baris (isi berubah)'; }
    out.push([lab[k] || k, va, vb]);
  });
  return out;
}
async function nUndo(id) {
  const x = N.list.find(y => y.id === id); if (!x) return;
  bellOpen(false);
  let h;
  try { h = await rpc('erp_hist_get', { p_token: S.token, p_id: id }); } catch (e) { return toast('Tidak terhubung ke server: ' + e.message, 'bad'); }
  if (h.err) return toast(h.err === 'role' ? 'Hanya admin yang dapat membatalkan update.' : 'Update tidak ditemukan.', 'bad');
  if (h.later) return toast('Dokumen ini sudah diupdate lagi sesudahnya. Batalkan update yang paling baru dulu.', 'bad');
  const cur = S.docs.get(x.doc), [, act, sub] = nInfo(x);
  let body = `<p style="margin:0 0 10px"><b>${esc(uname(x.by))}</b> ${esc(act)} <b>${esc(sub || '')}</b><br><span class="muted">${esc(fmtTS(x.at))}</span></p>`;
  if (!h.old) body += `<div class="err" style="margin:0">Update ini membuat dokumen baru. Membatalkannya akan <b>menghapus dokumen</b> ini.</div>`;
  else {
    const rows = nDiff(x.kind, h.old.data, cur && !cur.del ? cur.data : {});
    body += h.old.del ? '<p>Dokumen akan dikembalikan (tidak lagi terhapus).</p>' : '';
    body += rows.length ? `<div class="tw"><table class="t"><thead><tr><th>Isian</th><th>Sesudah update (dihapus)</th><th>Dikembalikan ke</th></tr></thead><tbody>${rows.map(r => `<tr><td><b>${esc(r[0])}</b></td><td class="t-bad">${esc(r[2])}</td><td class="t-ok">${esc(r[1])}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">Tidak ada perbedaan isi; hanya status hapus/penyimpanan.</p>';
  }
  body += '<p class="muted" style="margin:10px 0 0;font-size:12px">Jurnal, stok dan laporan ikut menyesuaikan otomatis. Pengguna lain melihat pembatalan ini di notifikasi mereka.</p>';
  const m = modal('Batalkan update', body, `<button class="btn" data-n>Tutup</button><button class="btn bad" data-y>${h.old ? 'Batalkan update' : 'Hapus dokumen baru'}</button>`, true);
  $('[data-n]', m).onclick = closeModal;
  $('[data-y]', m).onclick = async () => {
    const b = $('[data-y]', m); b.classList.add('busy'); b.disabled = true;
    let r; try { r = await rpc('erp_revert', { p_token: S.token, p_id: id }); } catch (e) { r = { err: e.message }; }
    if (r.err) { b.disabled = false; b.classList.remove('busy'); return toast({ later: 'Sudah ada update lebih baru pada dokumen ini. Batalkan yang terbaru dulu.', done: 'Update ini sudah dibatalkan.', role: 'Hanya admin.', none: 'Update tidak ditemukan.' }[r.err] || 'Gagal: ' + r.err, 'bad'); }
    closeModal(); toast('Update dibatalkan. Dokumen dikembalikan.', 'ok');
    await sync(); await notifPull(true);
  };
}

/* ---------- bunyi lonceng "ckringgg" (sama dengan ahgproduksi) ---------- */
let nAudio = null;
function bellSound() {
  if (!nSoundOn()) return; const now = Date.now(); if (now - N.lastRing < 1500) return; N.lastRing = now;
  try {
    nAudio = nAudio || new AudioContext(); if (nAudio.state === 'suspended') nAudio.resume();
    const c = nAudio, t0 = c.currentTime + .02, out = c.createGain(); out.gain.value = .32; out.connect(c.destination);
    const nb = c.createBuffer(1, c.sampleRate * .03, c.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = (Math.random() * 2 - 1) * (1 - i / nd.length) ** 3;
    const ns = c.createBufferSource(), nf = c.createBiquadFilter(), ng = c.createGain(); ns.buffer = nb; nf.type = 'highpass'; nf.frequency.value = 3000; ng.gain.value = .5; ns.connect(nf).connect(ng).connect(out); ns.start(t0);
    const trem = c.createOscillator(), td = c.createGain(), amp = c.createGain(); trem.frequency.value = 26; td.gain.value = .45; amp.gain.value = .6;
    trem.connect(td).connect(amp.gain); amp.connect(out); trem.start(t0); trem.stop(t0 + 1.6);
    [0, .07, .14].forEach((dt, k) => [[1, .5], [2.32, .28], [4.25, .16], [6.63, .08]].forEach(([mm, g]) => {
      const o = c.createOscillator(), e = c.createGain(), t = t0 + dt, f = 1720 * mm * (k === 1 ? 1.004 : 1);
      o.type = 'sine'; o.frequency.value = f; e.gain.setValueAtTime(.0001, t); e.gain.exponentialRampToValueAtTime(g * (k ? .8 : 1), t + .004); e.gain.exponentialRampToValueAtTime(.0001, t + (k === 2 ? 1.5 : .5) / Math.sqrt(mm));
      o.connect(e).connect(amp); o.start(t); o.stop(t + 1.6);
    }));
  } catch { }
}

document.addEventListener('click', e => {
  if (e.target.closest('#bell-btn')) { bellOpen(); return; }
  const a = e.target.closest('[data-bp]');
  if (a && a.closest('#bell-pop')) {
    const k = a.dataset.bp;
    if (k === 'x') bellOpen(false);
    else if (k === 'tab') { N.tab = a.dataset.k; renderBellPop(); }
    else if (k === 'snd') { lsSet(LSP + 'nsound', !nSoundOn()); renderBellPop(); if (nSoundOn()) { N.lastRing = 0; bellSound(); } }
    else if (k === 'undo') { e.stopPropagation(); nUndo(+a.dataset.id); }
    else if (k === 'go') { const x = N.list.find(y => y.id === +a.dataset.id); if (x) nGo(x); }
    return;
  }
  if (N.open && !e.target.closest('#bell-pop')) bellOpen(false);
}, true);
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && N.open) bellOpen(false);
  if (e.key === 'Enter' && e.target.matches && e.target.matches('#bell-pop .bp-i')) e.target.click();
});
