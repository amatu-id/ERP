/* Tab halaman ala Kite: setiap menu terbuka sebagai tab di atas, bisa ditutup, banyak tab sekaligus.
   Hanya tab aktif yang menempel di #page; tab lain disimpan utuh (isian, filter, posisi gulir). */
'use strict';
const TABS = []; let TAB_ON = null, TAB_SEQ = 0; const TAB_MAX = 12;
const FORM_RE = /^#\/d\/[^/]+\/[^/?]+/;
const tabFind = k => TABS.find(t => t.k === k);
function tabLabel(k) {
  const fixed = { home: 'Beranda', road: 'Roadmap Proses', cari: 'Cari Dokumen', rep: 'Semua Laporan', sop: 'SOP & Prosedur', set: 'Pengaturan', coa: 'Chart of Accounts (COA)' };
  if (fixed[k]) return fixed[k];
  for (const n of NAV) if (Array.isArray(n[3])) { const x = n[3].find(x => x[0] === k); if (x) return x[1]; }
  if (k.startsWith('r:')) { const r = R[k.slice(2)]; return r ? r.t : ''; }
  return DT[k] ? DT[k].t : '';
}
function tabSave() { lsSet(LSP + 'tabs', TABS.filter(t => !t.pin).map(t => ({ k: t.k, h: t.h }))); }
function tabsInit() {
  if (TABS.length) return;
  TABS.push({ k: 'home', h: '#/', pin: 1, label: 'Beranda' });
  (lsGet(LSP + 'tabs', []) || []).forEach(x => { if (x && x.k && x.k !== 'home' && x.k !== 'x' && !tabFind(x.k) && tabLabel(x.k) && TABS.length < TAB_MAX) TABS.push({ k: x.k, h: x.h, label: tabLabel(x.k) }); });
}
function tabsReset() { TABS.length = 0; TAB_ON = null; }
function tabTrim(keep) {
  while (TABS.length > TAB_MAX) {
    const old = TABS.filter(t => !t.pin && t !== keep && t !== TAB_ON && !(t.dirty && FORM_RE.test(t.h))).sort((a, b) => (a.used || 0) - (b.used || 0))[0];
    if (!old) break; TABS.splice(TABS.indexOf(old), 1);
  }
}
/* dipanggil router: tampilkan (atau isi ulang) tab untuk rute v */
function tabShow(h, v, force) {
  const k = v.nav || 'x';
  let t = tabFind(k);
  if (!t) { t = { k, h }; const i = TAB_ON ? TABS.indexOf(TAB_ON) : -1; i >= 0 ? TABS.splice(i + 1, 0, t) : TABS.push(t); tabTrim(t); }
  if (TAB_ON && TAB_ON !== t) TAB_ON.y = window.scrollY;
  const switched = TAB_ON !== t; TAB_ON = t;
  t.label = tabLabel(k) || (v.crumb || '').replace(/<[^>]+>/g, '').split(' / ').pop() || 'Halaman';
  t.crumb = v.crumb; t.used = ++TAB_SEQ;
  if (!t.pane) { t.pane = document.createElement('div'); t.pane.className = 'tpane'; t.pane.addEventListener('input', () => { t.dirty = true; }); }
  const pg = $('#page'); if (pg.childNodes.length !== 1 || pg.firstChild !== t.pane) pg.replaceChildren(t.pane);
  const rfNow = v.rep ? JSON.stringify(RF) : '';
  const render = () => { t.h = h; t.rf = rfNow; t.stale = false; t.dirty = false; t.pane.innerHTML = ''; t.cur = v.run(t.pane) || null; };
  if (force || !t.done || t.h !== h) { render(); t.done = 1; window.scrollTo(0, 0); }
  else {
    if (v.rep && t.rf !== rfNow) render(); // filter laporan dipakai bersama: ikuti filter terbaru
    else if (t.stale && t.cur && !FORM_RE.test(t.h)) { t.stale = false; try { t.cur(); } catch (e) { console.error(e); } }
    if (switched) requestAnimationFrame(() => window.scrollTo(0, t.y || 0));
  }
  CUR = t.cur || null;
  renderTabs(); tabSave();
}
async function tabClose(k, quiet) {
  const i = TABS.findIndex(t => t.k === k); if (i < 0 || TABS[i].pin) return;
  const t = TABS[i];
  if (!quiet && t.dirty && FORM_RE.test(t.h) && !(await ask('Tutup tab', `Isian di tab <b>${esc(t.label)}</b> belum disimpan. Tetap tutup?`, 'Tutup', 1))) return;
  TABS.splice(i, 1); t.pane = null;
  if (TAB_ON === t) { TAB_ON = null; const n = TABS[i] || TABS[i - 1] || TABS[0]; if (location.hash === n.h || (!location.hash && n.h === '#/')) route(); else location.hash = n.h; }
  renderTabs(); tabSave();
}
async function tabCloseMany(keep, side) {
  const idx = TABS.indexOf(tabFind(keep));
  const list = TABS.filter((t, i) => !t.pin && (side === 'all' || (side === 'right' ? i > idx : t.k !== keep)));
  if (list.some(t => t.dirty && FORM_RE.test(t.h)) && !(await ask('Tutup tab', 'Ada isian dokumen yang belum disimpan di tab yang akan ditutup. Tetap tutup?', 'Tutup', 1))) return;
  const onGone = list.includes(TAB_ON);
  list.forEach(t => { TABS.splice(TABS.indexOf(t), 1); t.pane = null; });
  if (onGone) { TAB_ON = null; const n = tabFind(keep) || TABS[0]; if (location.hash === n.h) route(); else location.hash = n.h; }
  renderTabs(); tabSave();
}
function renderTabs() {
  const bar = $('#tabs'); if (!bar) return;
  bar.innerHTML = TABS.map(t => `<div class="tab ${t === TAB_ON ? 'on' : ''} ${t.pin ? 'pin' : ''}" data-k="${esc(t.k)}" title="${esc(t.label)}"><a href="${esc(t.h)}" draggable="false">${t.pin ? ic('home') : ''}<span>${esc(t.label)}</span></a>${t.pin ? '' : `<button class="tx" aria-label="Tutup tab ${esc(t.label)}" title="Tutup tab">${ic('x')}</button>`}</div>`).join('')
    + `<div class="tfill"></div>${TABS.length > 2 ? `<button class="tall" id="t-all" title="Tutup semua tab">${ic('x')}<span>Tutup semua</span></button>` : ''}`;
  $$('.tab', bar).forEach(el => {
    const k = el.dataset.k;
    const x = $('.tx', el); if (x) x.onclick = e => { e.preventDefault(); e.stopPropagation(); tabClose(k); };
    el.addEventListener('mousedown', e => { if (e.button === 1) e.preventDefault(); });
    el.addEventListener('auxclick', e => { if (e.button === 1) { e.preventDefault(); tabClose(k); } });
    el.addEventListener('contextmenu', e => { e.preventDefault(); tabMenu(k, e.clientX, e.clientY); });
  });
  const all = $('#t-all'); if (all) all.onclick = () => tabCloseMany('home', 'all');
  const on = $('.tab.on', bar); if (on) { const r = on.getBoundingClientRect(), b = bar.getBoundingClientRect(); if (r.left < b.left || r.right > b.right) bar.scrollLeft += r.left - b.left - 40; }
}
function tabMenu(k, x, y) {
  const old = $('#tmenu'); if (old) old.remove();
  const t = tabFind(k); if (!t) return;
  const m = document.createElement('div'); m.id = 'tmenu'; m.className = 'tmenu';
  const items = [['open', 'Buka tab ini'], ...(t.pin ? [] : [['close', 'Tutup tab']]), ['others', 'Tutup tab lain'], ['right', 'Tutup tab di kanan'], ['all', 'Tutup semua tab']];
  m.innerHTML = items.map(i => `<button data-a="${i[0]}">${i[1]}</button>`).join('');
  document.body.appendChild(m);
  m.style.left = Math.min(x, innerWidth - m.offsetWidth - 8) + 'px'; m.style.top = Math.min(y, innerHeight - m.offsetHeight - 8) + 'px';
  const off = () => { m.remove(); document.removeEventListener('mousedown', out, true); };
  const out = e => { if (!m.contains(e.target)) off(); };
  setTimeout(() => document.addEventListener('mousedown', out, true));
  $$('button', m).forEach(b => b.onclick = () => {
    off(); const a = b.dataset.a;
    if (a === 'open') location.hash = t.h; else if (a === 'close') tabClose(k);
    else tabCloseMany(k, a === 'right' ? 'right' : a === 'all' ? 'all' : 'others');
  });
}
/* menu samping: menu yang tabnya sudah terbuka → pindah ke tab itu (isi tetap); klik lagi → halaman awal menu */
function tabNavClick(e) {
  const a = e.currentTarget; if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
  const t = tabFind(a.dataset.nav);
  if (t && t !== TAB_ON && t.done) { e.preventDefault(); location.hash = t.h; }
}
