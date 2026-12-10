/* Mesin dokumen: daftar, formulir, alur persetujuan, buat-dari dokumen sumber, cetak. */
'use strict';
const ST_LABEL = { draft: 'Draft', diajukan: 'Diajukan', disetujui: 'Disetujui', ditolak: 'Ditolak', posted: 'Diposting', batal: 'Batal', rpb: 'Rencana Bayar', selesai: 'Selesai' };
const ST_TIP = {
  draft: 'Draft|Masih bisa diubah. Belum berpengaruh ke stok maupun jurnal.',
  diajukan: 'Diajukan|Menunggu persetujuan manager. Nilai besar membutuhkan persetujuan direktur.',
  disetujui: 'Disetujui|Sudah disetujui dan aktif. Dokumen lanjutan bisa dibuat dari sini.',
  ditolak: 'Ditolak|Dikembalikan ke pembuat untuk diperbaiki dan diajukan ulang.',
  posted: 'Posting|Sudah dibukukan. Jurnal dan stok terbentuk otomatis. Dokumen terkunci.',
  batal: 'Batal|Dibatalkan. Tidak dihitung di laporan.',
  rpb: 'Rencana Pembayaran|Sudah dijadwalkan bayar, menunggu Lembar Persetujuan Bayar direksi.',
};
const stBadge = (st, d) => { const s = st || 'draft', lab = d && d.kind === 'pgj' && s === 'disetujui' ? 'Disetujui (LPB)' : d && d.kind === 'pgj' && s === 'diajukan' ? 'Pengajuan' : ST_LABEL[s] || s; return `<span class="st ${s}" data-tip="${esc(ST_TIP[s] || '')}">${esc(lab)}</span>`; };
const docTitle = d => (DT[d.kind] ? DT[d.kind].t : d.kind) + ' ' + (d.data.no || d.data.kode || d.data.nama || '');
const docHref = d => `#/d/${d.kind}/${d.id}`;
const docLink = (id, txt) => { const d = D.get(id); return d ? `<a href="${docHref(d)}">${esc(txt || d.data.no || d.data.kode || d.data.nama || DT[d.kind].t)}</a>` : ''; };
const nameOf = id => { const d = id && D.get(id); return d ? d.data.nama || d.data.no || '' : ''; };
const isDone = d => ['posted', 'disetujui', 'selesai'].includes(d.data.st) || DT[d.kind].flow === 'none';
const LIMIT_DIR = () => num(company().limitDir) || 100000000;

/* ---------- daftar ---------- */
const LV = lsGet(LSP + 'lv', {}); // filter per jenis (hanya kenyamanan)
function listView(kind, el) {
  const T0 = DT[kind]; if (!T0) { el.innerHTML = '<div class="empty">Halaman tidak ditemukan.</div>'; return; }
  const f = Object.assign({ q: '', unit: '', bc: '', st: '', per: '', pg: 0 }, LV[kind] || {});
  const master = T0.flow === 'none';
  const draw = () => {
    LV[kind] = Object.assign({}, f, { pg: 0 }); lsSet(LSP + 'lv', LV);
    let rows = D.all(kind);
    if (f.q) { const q = f.q.toLowerCase(); rows = rows.filter(d => JSON.stringify(d.data).toLowerCase().includes(q) || partyName(d).toLowerCase().includes(q)); }
    if (f.unit) rows = rows.filter(d => d.data.unit === f.unit);
    if (f.bc) rows = rows.filter(d => d.data.bc === f.bc);
    if (f.st) rows = rows.filter(d => (d.data.st || 'draft') === f.st);
    if (f.per) rows = rows.filter(d => (d.data.tgl || '').startsWith(f.per));
    rows.sort((a, b) => master ? String(a.data.kode || a.data.nama || '').localeCompare(String(b.data.kode || b.data.nama || ''), 'id', { numeric: true }) : (b.data.tgl || '').localeCompare(a.data.tgl || '') || (b.data.no || '').localeCompare(a.data.no || ''));
    const per = 100, pages = Math.max(1, Math.ceil(rows.length / per)); f.pg = Math.min(f.pg, pages - 1);
    const page = rows.slice(f.pg * per, f.pg * per + per);
    let head, body;
    if (master) {
      const cols = T0.cols || T0.head.slice(0, 5).map(x => x.k);
      const fd = cols.map(k => T0.head.find(x => x.k === k) || { k, l: k });
      head = fd.map(x => `<th class="${x.t === 'money' || x.t === 'num' ? 'num' : ''}" ${x.tip ? `data-tip="${esc(x.tip)}"` : ''}>${esc(x.l)}</th>`).join('');
      body = page.map(d => `<tr class="lk" data-href="${docHref(d)}">${fd.map(x => `<td class="${x.t === 'money' || x.t === 'num' ? 'num' : ''}">${cellVal(x, d.data[x.k])}</td>`).join('')}</tr>`).join('');
    } else {
      const showParty = T0.party !== null && T0.party !== undefined || ['ci', 'ro', 'kbr'].includes(kind);
      head = `<th>Nomor</th><th>Tanggal</th>${showParty ? '<th>Pihak</th>' : ''}<th>${T0.unitless ? 'Proyek' : 'Unit'}</th><th>Basecamp</th><th class="num">Nilai (Rp)</th><th>Status</th><th data-tip="Posisi proses|Lampu menunjukkan tahap alur dokumen ini. Hijau selesai, kuning sedang berjalan, merah terlambat. Lihat detail di Roadmap.">Proses</th>`;
      body = page.map(d => {
        const t = T0.total ? T0.total(d.data).total : '';
        return `<tr class="lk" data-href="${docHref(d)}"><td class="nw"><b>${esc(d.data.no || '(draft)')}</b></td><td class="nw">${fmtD(d.data.tgl)}</td>${showParty ? `<td>${esc(partyName(d))}</td>` : ''}<td>${T0.unitless ? esc(projName(d.data.proj)) : `<span class="tag">${esc(d.data.unit || '')}</span>`}</td><td>${esc(d.data.bc || '')}</td><td class="num">${t === '' ? '' : rp(t)}</td><td>${stBadge(d.data.st, d)}</td><td>${miniRoad(d)}</td></tr>`;
      }).join('');
    }
    $('#lv-t', el).innerHTML = `<table class="t"><thead><tr>${head}</tr></thead><tbody>${body || `<tr><td colspan="9" class="empty">Belum ada data${f.q || f.unit || f.bc || f.st || f.per ? ' sesuai filter' : ''}.</td></tr>`}</tbody></table>`;
    $('#lv-p', el).innerHTML = `${rows.length} data${pages > 1 ? ` · halaman ${f.pg + 1} dari ${pages} <button class="btn sm" data-pg="-1" ${f.pg ? '' : 'disabled'}>Sebelumnya</button><button class="btn sm" data-pg="1" ${f.pg < pages - 1 ? '' : 'disabled'}>Berikutnya</button>` : ''}`;
    $$('[data-pg]', el).forEach(b => b.onclick = () => { f.pg += +b.dataset.pg; draw(); });
    $$('tr[data-href]', el).forEach(r => r.onclick = () => location.hash = r.dataset.href);
  };
  el.innerHTML = `<div class="ph"><div><h1>${esc(T0.long || T0.t)}</h1></div><div class="tools">
    ${can.write() ? `<a class="btn pri" href="#/d/${kind}/new" data-tip="Buat baru|Membuat ${esc(T0.t)} baru.${T0.src ? ' Untuk alur yang terhubung, buat dari dokumen sumber: ' + T0.src.map(k => DT[k].t).join(', ') + '.' : ''}">${ic('plus')}Buat baru</a>` : ''}
    <button class="btn" id="lv-x" data-tip="Unduh Excel|Unduh daftar sesuai filter dalam format Excel.">${ic('dl')}Excel</button></div></div>
    <div class="fbar"><input type="search" id="lv-q" placeholder="Cari nomor, nama, keterangan" value="${esc(f.q)}" data-tip="Pencarian|Mencari di semua kolom dokumen.">
    ${master && !T0.head.some(x => x.k === 'unit') ? '' : `<select id="lv-unit" data-tip="Filter unit|Tampilkan hanya unit usaha tertentu."><option value="">Semua unit</option>${SEGS.map(u => `<option ${f.unit === u ? 'selected' : ''}>${u}</option>`).join('')}</select>`}
    ${master && !T0.head.some(x => x.k === 'bc') ? '' : `<select id="lv-bc" data-tip="Filter basecamp|Tampilkan hanya lokasi tertentu."><option value="">Semua basecamp</option>${BCS().map(u => `<option ${f.bc === u ? 'selected' : ''}>${esc(u)}</option>`).join('')}</select>`}
    ${master ? '' : `<select id="lv-st" data-tip="Filter status|Draft, Diajukan, Disetujui, Posting, Batal."><option value="">Semua status</option>${Object.entries(ST_LABEL).map(([k, v]) => `<option value="${k}" ${f.st === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
    <input type="month" id="lv-per" value="${esc(f.per)}" data-tip="Filter periode|Kosongkan untuk semua bulan.">`}
    </div><div class="tw" id="lv-t"></div><div class="pager" id="lv-p"></div>`;
  const bind = (id, k) => { const x = $(id, el); if (x) x.oninput = debounce(() => { f[k] = x.value; f.pg = 0; draw(); }, id === '#lv-q' ? 200 : 0); };
  bind('#lv-q', 'q'); bind('#lv-unit', 'unit'); bind('#lv-bc', 'bc'); bind('#lv-st', 'st'); bind('#lv-per', 'per');
  $('#lv-x', el).onclick = () => {
    let rows = D.all(kind);
    const cols = master ? (T0.cols || []) : ['no', 'tgl', 'unit', 'bc', 'st'];
    const data = [cols.map(k => (T0.head.find(x => x.k === k) || { l: k }).l).concat(master ? [] : ['Pihak', 'Nilai'])].concat(rows.map(d => cols.map(k => plainVal(T0.head.find(x => x.k === k), d.data[k], d)).concat(master ? [] : [partyName(d), T0.total ? T0.total(d.data).total : ''])));
    xlsxExport(T0.t, [{ name: T0.t, rows: data }]);
  };
  draw();
  return draw;
}
function cellVal(fd, v) {
  if (v == null || v === '') return '';
  if (fd.t === 'money') return rp(v);
  if (fd.t === 'date') return fmtD(v);
  if (['cust', 'vend', 'proj', 'emp', 'item', 'aset'].includes(fd.t)) return esc(nameOf(v));
  return esc(v);
}
function plainVal(fd, v, d) { if (!fd) return v ?? ''; if (fd.k === 'st') return ST_LABEL[v || 'draft']; if (['cust', 'vend', 'proj', 'emp', 'item', 'aset'].includes(fd.t)) return nameOf(v); return v ?? ''; }

/* ---------- formulir ---------- */
async function formView(kind, id, el, q) {
  const T0 = DT[kind]; if (!T0) return;
  let doc = id && id !== 'new' ? D.get(id) : null;
  if (id && id !== 'new' && !doc) { el.innerHTML = '<div class="empty">Dokumen tidak ditemukan atau sudah dihapus.</div>'; return; }
  const d = doc ? JSON.parse(JSON.stringify(doc.data)) : newData(kind, q);
  if (!doc && q.from) fillFrom(kind, d, D.get(q.from));
  const docId = doc ? doc.id : uid(kind);
  let st = d.st || 'draft';
  const master = T0.flow === 'none';
  let editable = can.write() && (master || ['draft', 'ditolak'].includes(st) || (!doc));
  const render = () => {
    const chk = T0.check && d.src !== 'graylite' ? T0.check(d, docId) || {} : {}; // arsip Graylite tidak divalidasi ulang
    const t = T0.total ? T0.total(d) : null;
    el.innerHTML = `<div class="doc">
      <div class="dhead"><a class="ib" href="#/d/${kind}" data-tip="Kembali|Ke daftar ${esc(T0.t)}.">${ic('chev', 'ic')}</a>
      <div><h1>${esc(T0.long || T0.t)} ${d.no ? '<span class="muted">' + esc(d.no) + '</span>' : ''}</h1>${master ? '' : `<div style="margin-top:3px">${stBadge(st, { kind })}${d.ap1 && st === 'diajukan' ? ' <span class="muted" style="font-size:12px">Disetujui manager, menunggu direktur</span>' : ''}${d.src === 'ahgproduksi' ? ' <span class="tag" data-tip="Data migrasi|Dokumen ini dipindahkan dari aplikasi ahgproduksi.">Migrasi</span>' : ''}${d.src === 'graylite' ? ' <span class="tag" data-tip="Data Graylite|Dokumen ini dipindahkan dari Graylite (ahg.graylite.com) sebagai arsip operasional. Tidak membentuk jurnal dan mutasi stok, karena buku besar memakai data ahgproduksi.">Graylite</span>' : ''}</div>`}</div>
      <div class="tools" id="f-act"></div></div>
      ${chk.err ? `<div class="err">${esc(chk.err)}</div>` : ''}${chk.warn ? `<div class="warn">${esc(chk.warn)}</div>` : ''}
      ${!master && doc ? `<div class="card mb"><div class="cb">${roadmapFor(doc) || ''}</div></div>` : ''}
      <div class="card mb"><div class="cb"><div class="fgrid" id="f-h">${T0.head.map(fd => fieldHtml(fd, d, editable, kind)).join('')}</div>
      ${T0.lines ? linesHtml(T0, d, editable) : ''}
      ${t ? totalsHtml(kind, t, d) : ''}</div></div>
      ${doc ? relHtml(doc) : ''}
      ${doc && d.log && d.log.length ? `<div class="card"><div class="ch"><h3>Riwayat</h3></div><div class="cb dlog">${d.log.slice().reverse().map(x => `<div>${fmtTS(x.t)} · <b>${esc(uname(x.by))}</b> · ${esc(x.a)}${x.n ? ' — ' + esc(x.n) : ''}</div>`).join('')}</div></div>` : ''}
    </div>`;
    actions();
    bindForm();
  };
  const bindForm = () => {
    $$('[data-f]', el).forEach(inp => {
      const k = inp.dataset.f, fd = T0.head.find(x => x.k === k);
      inp.onchange = inp.oninput = e => {
        let v = inp.value; if (fd && (fd.t === 'money' || fd.t === 'num')) v = num(v);
        d[k] = v;
        if (e.type === 'change') { onHeadChange(kind, d, k, docId); render(); }
        else if (fd && ['money', 'num', 'sel'].includes(fd.t)) refreshTotals();
      };
    });
    $$('[data-l]', el).forEach(inp => {
      const [i, k] = inp.dataset.l.split('.'), cd = T0.lines.cols.find(c => c.k === k);
      inp.onchange = inp.oninput = e => {
        const l = d.lines[+i]; let v = inp.value; if (['money', 'qty'].includes(cd.t)) v = num(v);
        l[k] = v;
        if (k === 'item' && e.type === 'change') { const it = itemOf(v); if (it) { l.sat = it.sat; if (!num(l.harga) && it.harga) l.harga = num(it.harga); } render(); return; }
        if (k === 'emp' && e.type === 'change' && kind === 'gaji') { const em = D.get(v); if (em) l.gaji = num(em.data.gaji); }
        if (k === 'ref' && e.type === 'change') { const p = payables().find(x => x.ref === v); if (p) { l.pty = partyName(p.d); l.pid = p.d.data.vend || p.d.data.emp || ''; l.sisa = payOpen(v, docId, kind); l.jumlah = l.jumlah || l.sisa; if (kind === 'co') l.akun = payAcc(v); } render(); return; }
        if (kind === 'gaji') l.neto = num(l.gaji) + num(l.tunj) - num(l.bpjs) - num(l.pph21);
        if (e.type === 'change') render(); else refreshTotals(i);
      };
    });
    $$('[data-del]', el).forEach(b => b.onclick = () => { d.lines.splice(+b.dataset.del, 1); render(); });
    const add = $('#l-add', el); if (add) add.onclick = () => { d.lines = d.lines || []; d.lines.push({ k: uid('l') }); render(); setTimeout(() => { const r = $$('.lines tbody tr', el).pop(); const i = r && $('input,select', r); i && i.focus(); }, 30); };
  };
  const refreshTotals = i => {
    if (i != null) { const l = d.lines[+i], c = $(`[data-calc="${i}"]`, el); if (c) c.textContent = rp(num(l.qty) * num(l.harga)); const n = $(`[data-neto="${i}"]`, el); if (n) n.textContent = rp(l.neto); }
    const tb = $('#f-tot', el); if (tb && T0.total) tb.outerHTML = totalsHtml(kind, T0.total(d), d);
  };
  const log = (a, n) => { d.log = (d.log || []).concat([{ t: new Date().toISOString(), by: S.user.uname, a, n: n || '' }]); };
  const save = async (newSt, act, note) => {
    // wajib isi
    for (const fd of T0.head) if (fd.req && (d[fd.k] === '' || d[fd.k] == null)) { toast(`Kolom "${fd.l}" wajib diisi.`, 'bad'); const x = $(`[data-f="${fd.k}"]`, el); x && x.focus(); return false; }
    if (T0.lines && !master && newSt && newSt !== 'draft' && !(d.lines || []).some(l => l.item || l.uraian || l.akun || l.ref || l.emp)) { toast('Isi minimal satu baris.', 'bad'); return false; }
    d.lines && (d.lines = d.lines.filter(l => l.item || l.uraian || l.akun || l.ref || l.emp || num(l.jumlah) || num(l.qty)));
    const chk = T0.check ? T0.check(d, docId) || {} : {};
    if (chk.err && newSt && newSt !== 'draft' && newSt !== 'batal') { toast(chk.err, 'bad', 5000); render(); return false; }
    if (!d.no && T0.pre) { const ym = (d.tgl || today()).slice(2, 7).replace('-', ''); const key = `${T0.pre}/${T0.unitless ? 'PRY' : (d.unit || 'HO')}/${ym}`; d.no = `${key}/${String(await nextNo(key)).padStart(4, '0')}`; }
    if (newSt) { d.st = newSt; st = newSt; editable = can.write() && (master || ['draft', 'ditolak'].includes(st)); }
    if (act) log(act, note);
    if (master && T0.k === 'cust' && !d.jenis) d.jenis = 'Eksternal';
    await put({ id: docId, kind, data: d });
    if (!doc) history.replaceState(null, '', `#/d/${kind}/${docId}`);
    doc = D.get(docId);
    return true;
  };
  const actions = () => {
    const a = [], tot = T0.total ? T0.total(d).total : 0;
    const need2 = tot > LIMIT_DIR() && !['ci', 'tf', 'ju'].includes(kind);
    if (master) {
      if (can.write()) a.push(['Simpan', 'pri', async () => { if (await save(null, doc ? 'Diubah' : 'Dibuat')) { toast('Tersimpan.', 'ok'); location.hash = `#/d/${kind}`; } }, 'Simpan data master.']);
      if (doc && can.approve()) a.push(['Hapus', 'bad', async () => { if (!(await ask('Hapus data', `Hapus ${esc(d.nama || d.kode)}? Data yang sudah dipakai transaksi tetap tersimpan di transaksi tersebut.`, 'Hapus', 1))) return; await put({ id: docId, kind, data: d, del: true }); location.hash = `#/d/${kind}`; }, 'Hapus data master.']);
    } else {
      if (editable) a.push(['Simpan draft', '', async () => { if (await save(st === 'ditolak' ? 'draft' : st, doc ? 'Diubah' : 'Dibuat')) { toast('Draft tersimpan.', 'ok'); render(); } }, 'Simpan draft|Simpan tanpa mengubah status. Bisa diubah lagi kapan saja.']);
      if (editable && T0.flow === 'post') a.push(['Posting', 'pri', async () => { if (!(await ask('Posting dokumen', 'Setelah Posting, jurnal dan stok terbentuk otomatis dan dokumen terkunci. Lanjutkan?', 'Posting'))) return; if (await save('posted', 'Posting')) { toast('Dokumen diposting.', 'ok'); render(); } }, 'Posting|Membukukan dokumen: jurnal dan mutasi stok terbentuk otomatis.']);
      if (editable && ['appr', 'pgj'].includes(T0.flow)) a.push(['Ajukan', 'pri', async () => { if (await save('diajukan', 'Diajukan')) { toast('Diajukan untuk persetujuan.', 'ok'); render(); } }, 'Ajukan|Kirim ke manager untuk disetujui. Setelah diajukan dokumen tidak bisa diubah.']);
      if (st === 'diajukan' && T0.flow === 'appr' && can.approve()) {
        a.push(['Setujui', 'ok', async () => {
          if (need2 && !can.director()) { if (d.ap1) return toast('Sudah disetujui manager. Menunggu direktur.', ''); d.ap1 = S.user.uname; if (await save(null, 'Disetujui manager', 'nilai di atas ' + rp(LIMIT_DIR()) + ', menunggu direktur')) render(); return; }
          if (await save('disetujui', 'Disetujui')) { toast('Disetujui.', 'ok'); render(); }
        }, need2 ? `Setujui|Nilai di atas ${rpx(LIMIT_DIR())}: butuh persetujuan manager lalu direktur.` : 'Setujui|Dokumen menjadi aktif dan bisa diproses ke tahap berikutnya.']);
        a.push(['Tolak', 'bad', async () => { const n = await prompt2('Tolak dokumen', 'Alasan penolakan', '', 'Alasan|Ditampilkan ke pembuat dokumen.'); if (n == null) return; d.ap1 = ''; if (await save('ditolak', 'Ditolak', n)) render(); }, 'Tolak|Kembalikan ke pembuat dengan alasan.']);
      }
      if (st === 'diajukan' && T0.flow === 'pgj' && can.write()) a.push(['Jadwalkan bayar (RPB)', 'pri', async () => { if (!d.bayar) { const b = await dateAsk('Rencana bayar', 'Tanggal pembayaran dijadwalkan', today()); if (!b) return; d.bayar = b; } if (await save('rpb', 'Masuk Rencana Pembayaran', fmtD(d.bayar))) render(); }, 'Rencana Pembayaran|Menjadwalkan tanggal bayar. Tahap berikutnya Lembar Persetujuan Bayar oleh direksi.']);
      if (st === 'rpb' && T0.flow === 'pgj' && can.director()) {
        a.push(['Setujui LPB', 'ok', async () => { if (await save('disetujui', 'Disetujui direksi (LPB)')) render(); }, 'Lembar Persetujuan Bayar|Persetujuan direksi. Setelah ini Keuangan membuat Kas Keluar.']);
        a.push(['Tolak', 'bad', async () => { const n = await prompt2('Tolak pengajuan', 'Alasan', ''); if (n == null) return; if (await save('ditolak', 'Ditolak direksi', n)) render(); }, 'Tolak|Kembalikan ke Keuangan.']);
      }
      if (st === 'disetujui' && T0.jr && T0.flow === 'appr' && can.write()) a.push(['Posting', 'pri', async () => { const chk = T0.check ? T0.check(d, docId) || {} : {}; if (chk.err) return toast(chk.err, 'bad', 5000); if (!(await ask('Posting dokumen', 'Jurnal terbentuk otomatis dan dokumen terkunci. Lanjutkan?', 'Posting'))) return; if (await save('posted', 'Posting')) { toast('Dokumen diposting.', 'ok'); render(); } }, 'Posting|Membukukan dokumen yang sudah disetujui ke buku besar.']);
      if (doc && ['posted', 'disetujui', 'rpb', 'diajukan'].includes(st) && can.approve()) a.push(['Batalkan', 'bad', async () => {
        const kids = children(docId, Object.keys(DT)).filter(c => c.id !== docId && c.data.st !== 'batal');
        if (kids.length) return toast('Batalkan dulu dokumen turunannya: ' + kids.map(c => c.data.no).join(', '), 'bad', 6000);
        const n = await prompt2('Batalkan dokumen', 'Alasan pembatalan', '', 'Alasan|Wajib diisi. Jurnal dokumen ini akan dikeluarkan dari laporan.'); if (!n) return;
        if (await save('batal', 'Dibatalkan', n)) render();
      }, 'Batalkan|Membatalkan dokumen. Jurnal dan stok dikeluarkan dari laporan. Dokumen turunan harus dibatalkan lebih dulu.']);
      if (doc && st === 'draft' && can.write()) a.push(['Hapus', 'bad', async () => { if (!(await ask('Hapus draft', 'Hapus draft ini?', 'Hapus', 1))) return; await put({ id: docId, kind, data: d, del: true }); location.hash = `#/d/${kind}`; }, 'Hapus draft|Hanya draft yang bisa dihapus.']);
      if (doc && isDone(doc) && T0.next && can.write()) T0.next.forEach(k => { if (allowNext(doc, k)) a.push(['Buat ' + DT[k].t, '', () => { location.hash = `#/d/${k}/new?from=${docId}`; }, `Buat ${DT[k].t}|Dokumen baru terisi otomatis dari ${T0.t} ini dan terhubung di Roadmap.`]); });
      if (doc && T0.print) a.push(['Cetak', '', () => printDoc(D.get(docId)), 'Cetak PDF|Unduh dokumen resmi dengan kop perusahaan.']);
    }
    $('#f-act', el).innerHTML = a.map((x, i) => `<button class="btn ${x[1]}" data-a="${i}" data-tip="${esc(x[3] || '')}">${esc(x[0])}</button>`).join('');
    $$('[data-a]', $('#f-act', el)).forEach(b => b.onclick = async () => { b.classList.add('busy'); try { await a[+b.dataset.a][2](); } finally { b.classList.remove('busy'); } });
  };
  render();
}
function allowNext(doc, k) {
  const d = doc.data;
  if (k === 'ts') return d.unit === 'DPK';
  if (k === 'wo') return UNITS.includes(d.unit);
  if (k === 'ci' && doc.kind === 'so') return num(d.dp) > 0 || true;
  if (k === 'ci' && doc.kind === 'si') return openAR(doc.id) > 0.5;
  if (k === 'ci' && doc.kind === 'ip') return openAR(doc.id) > 0.5;
  if (k === 'ci' && doc.kind === 'kb') return d.st === 'posted';
  if (k === 'kbr') return d.st === 'posted';
  if (k === 'pgj') return d.st === 'posted' && payOpen(doc.id) > 1;
  if (k === 'co') return d.st === 'disetujui' && !D.live('co').some(c => c.data.ref === doc.id);
  if (k === 'ip') return d.st === 'posted';
  if (['sj', 'si', 'rcv', 'ops', 'pi', 'dc'].includes(k)) return (d.lines || []).some(l => remainOf(doc, l) > 1e-6) || k === 'si';
  return true;
}
function newData(kind, q) {
  const T0 = DT[kind], d = { tgl: today(), st: T0.flow === 'none' ? undefined : 'draft' };
  T0.head.forEach(fd => { if (fd.def != null && d[fd.k] == null) d[fd.k] = fd.def; if (fd.t === 'sel' && d[fd.k] == null && fd.opts && fd.req) d[fd.k] = fd.opts[0]; });
  if (!d.unit && T0.head.some(x => x.k === 'unit')) d.unit = (S.user.prefUnit) || '';
  if (T0.lines) d.lines = [{ k: uid('l') }];
  if (kind === 'ju') d.lines.push({ k: uid('l') });
  if (kind === 'ci' || kind === 'co' || kind === 'pgj') d.kas = '111.04';
  if (kind === 'tf') { d.dari = '111.04'; d.ke = '111.03'; }
  if (kind === 'dep') { const m = today().slice(0, 7); d.periode = m; d.tgl = monthEnd(m); }
  if (kind === 'rapu') d.tahun = +today().slice(0, 4);
  if (kind === 'gaji') { d.periode = today().slice(0, 7); d.lines = D.all('emp').filter(e => ['Aktif', 'Kontrak'].includes(e.data.status)).map(e => ({ k: uid('l'), emp: e.id, gaji: num(e.data.gaji), tunj: 0, bpjs: 0, pph21: 0, neto: num(e.data.gaji) })); }
  if (q.unit) d.unit = q.unit;
  return d;
}
/* isi dokumen baru dari dokumen sumber */
function fillFrom(kind, d, src) {
  if (!src) return;
  const s = src.data;
  ['cust', 'vend', 'unit', 'bc', 'proj', 'ppn', 'top', 'lokasi', 'buaso', 'emp'].forEach(k => { if (s[k] != null && s[k] !== '' && DT[kind].head.some(x => x.k === k)) d[k] = s[k]; });
  d.ref = src.id;
  const rem = (filt = () => true, price) => (s.lines || []).filter(filt).map(l => ({ k: uid('l'), sd: src.id, sk: l.k, item: l.item, uraian: l.uraian, qty: remainOf(src, l), sat: l.sat, harga: price ? price(l) : l.harga, ket: l.ket })).filter(l => l.qty > 1e-6);
  if (kind === 'pgj') { delete d.ref; const sisa = round(payOpen(src.id)); d.lines = [{ k: uid('l'), ref: src.id, pty: partyName(src), pid: s.vend || s.emp || '', sisa, jumlah: sisa }]; d.ket = 'Pembayaran ' + (s.no || ''); return; }
  if (kind === 'so') d.lines = (s.lines || []).map(l => ({ k: uid('l'), item: l.item, qty: l.qty, sat: l.sat, harga: l.harga, ket: l.ket }));
  else if (kind === 'sj') d.lines = rem(l => (itemOf(l.item) || {}).jenis !== 'Jasa').map(l => (delete l.harga, l));
  else if (kind === 'ts') { d.unit = 'DPK'; d.lines = (s.lines || []).map(l => ({ k: uid('l'), item: l.item, qty: 0, sat: l.sat, harga: l.harga })); }
  else if (kind === 'si') {
    if (src.kind === 'sj' || src.kind === 'ts') {
      const so = D.get(s.ref); d.ref = s.ref; d.ppn = so ? so.data.ppn : d.ppn; d.top = so ? so.data.top : d.top; d.unit = s.unit; d.cust = s.cust || (so && so.data.cust);
      d.lines = rem(() => true, l => { if (src.kind === 'ts') return l.harga; const sl = so && (so.data.lines || []).find(x => x.k === l.sk); return sl ? sl.harga : 0; });
      d.um = Math.min(umSalesAvail(s.ref), totals(d).gross);
    } else { d.lines = rem(l => (itemOf(l.item) || {}).jenis === 'Jasa' || !l.item); d.um = Math.min(umSalesAvail(src.id), totals(d).gross); }
  }
  else if (kind === 'ci') {
    if (src.kind === 'so') { d.jenis = 'DP'; const got = sum(D.live('ci').filter(c => c.data.ref === src.id && c.data.jenis === 'DP'), c => num(c.data.jumlah)); d.jumlah = Math.max(0, num(s.dp) - got); }
    else if (src.kind === 'si') { d.jenis = 'Pelunasan'; d.jumlah = openAR(src.id); }
    else if (src.kind === 'ip') { d.jenis = 'Termin Proyek'; d.jumlah = openAR(src.id); d.unit = 'PRY'; }
    else if (src.kind === 'kb') { d.jenis = 'Pengembalian Kasbon'; d.jumlah = Math.max(0, num(s.jumlah) - sum(D.live('kbr').filter(x => x.data.ref === src.id), x => totals(x.data, { amt: l => num(l.jumlah) }).sub)); }
  }
  else if (kind === 'wo') { const l = (s.lines || []).find(x => (itemOf(x.item) || {}).jenis === 'Produk') || (s.lines || [])[0]; if (l) { d.produk = l.item; d.qty = num(l.qty); const b = D.all('bom').find(x => x.data.produk === l.item && (!x.data.unit || x.data.unit === s.unit)); if (b) d.bom = b.id; } d.selesai = s.kirim || ''; }
  else if (kind === 'bppb') {
    d.buaso = 'B';
    if (src.kind === 'wo') { const b = D.get(s.bom); d.lines = b ? (b.data.lines || []).map(l => ({ k: uid('l'), item: l.item, qty: round(num(l.qty) * num(s.qty) / (num(b.data.per) || 1), 3), sat: l.sat, harga: num((itemOf(l.item) || {}).harga) })) : [{ k: uid('l') }]; d.ket = 'Kebutuhan bahan ' + (s.no || ''); }
    if (src.kind === 'mt') { d.ket = 'Perbaikan ' + (nameOf(s.aset) || s.alat || '') + ': ' + (s.kerusakan || ''); d.lines = [{ k: uid('l') }]; }
  }
  else if (kind === 'po' || kind === 'spk') { d.lines = rem(); d.buaso = kind === 'po' ? (['B', 'O'].includes(s.buaso) ? s.buaso : 'B') : (['U', 'A', 'S'].includes(s.buaso) ? s.buaso : 'S'); delete d.vend; }
  else if (kind === 'umb') { d.lines = [{ k: uid('l'), uraian: 'Uang muka ' + (s.no || ''), jumlah: 0 }]; }
  else if (kind === 'rcv' || kind === 'ops') d.lines = rem();
  else if (kind === 'pi' || kind === 'dc') { const o = D.get(s.ref); d.order = s.ref; if (o) { d.ppn = o.data.ppn; d.top = o.data.top; if (kind === 'dc') { d.pph = o.data.pph; d.pphj = o.data.buaso === 'S' && d.proj ? 'PPh 4(2)' : 'PPh 23'; } } d.lines = rem(); d.um = Math.min(umBuyAvail(s.ref), totals(d).gross - totals(d).pph); }
  else if (kind === 'mu') { const b = D.get(s.bom); if (b) d.lines = (b.data.lines || []).map(l => { const need = num(l.qty) * num(s.qty) / (num(b.data.per) || 1); const used = sum(D.live('mu').filter(m => m.data.ref === src.id).flatMap(m => m.data.lines || []).filter(x => x.item === l.item), x => num(x.qty)); return { k: uid('l'), item: l.item, qty: round(Math.max(0, need - used), 3), sat: l.sat }; }).filter(l => l.qty > 0); }
  else if (kind === 'pr') { d.produk = s.produk; d.qty = Math.max(0, num(s.qty) - sum(D.live('pr').filter(p => p.data.ref === src.id), p => num(p.data.qty))); }
  else if (kind === 'kbr') { d.lines = [{ k: uid('l') }]; }
  else if (kind === 'co') { d.kas = s.kas || d.kas; d.lines = (s.lines || []).map(l => ({ k: uid('l'), ref: l.ref, pty: l.pty, pid: l.pid, akun: payAcc(l.ref), jumlah: num(l.jumlah) })); d.unit = s.unit || 'HO'; }
  else if (kind === 'rap') d.lines = (s.lines || []).map(l => ({ k: uid('l'), uraian: l.uraian, buaso: 'B', qty: l.qty, sat: l.sat, harga: 0 }));
  else if (kind === 'ip') {
    const p = D.get(s.proj), t = DT.opn.total(s); d.jenis = 'Termin'; d.cust = p ? p.data.cust : ''; d.ret = p ? num(p.data.ret) : 0;
    d.lines = [{ k: uid('l'), uraian: `Tagihan progress ${fmtN(t.prev, 2)}% s.d. ${fmtN(t.now, 2)}%`, jumlah: t.total }];
    const dp = sum(D.live('ip').filter(x => x.data.proj === s.proj && x.data.jenis === 'Uang Muka'), x => totals(x.data, { amt: l => num(l.jumlah) }).sub);
    d.um = round(dp * (t.now - t.prev) / 100);
  }
}
function onHeadChange(kind, d, k, docId) {
  const T0 = DT[kind];
  if (k === 'ref' && T0.src && d.ref && (!d.lines || !d.lines.some(l => l.item || l.uraian))) { const s = D.get(d.ref); if (s) fillFrom(kind, d, s); }
  if (k === 'cust' && !d.top) { const c = D.get(d.cust); if (c) d.top = c.data.top; }
  if (k === 'vend' && !d.top) { const c = D.get(d.vend); if (c) d.top = c.data.top; }
  if (k === 'periode' && kind === 'dep') d.tgl = monthEnd(d.periode);
  if (k === 'proj' && kind === 'ip') { const p = D.get(d.proj); if (p) { d.cust = p.data.cust; d.ret = num(p.data.ret); } }
}
/* ---------- elemen isian ---------- */
function optsOf(kind, sel, f, blank = true) {
  let a = D.all(kind); if (f) a = a.filter(x => f(x.data));
  a.sort((x, y) => String(x.data.nama || x.data.no || '').localeCompare(String(y.data.nama || y.data.no || ''), 'id'));
  return (blank ? '<option value="">—</option>' : '') + a.map(x => `<option value="${x.id}" ${x.id === sel ? 'selected' : ''}>${esc((x.data.kode && kind !== 'cust' && kind !== 'vend' ? x.data.kode + ' · ' : '') + (x.data.nama || x.data.no || ''))}</option>`).join('') + (sel && !a.some(x => x.id === sel) ? `<option value="${esc(sel)}" selected>${esc(nameOf(sel) || sel)}</option>` : '');
}
function fieldHtml(fd, d, ed, kind) {
  const v = d[fd.k], ro = !ed || fd.ro || fd.t === 'no', tip = fd.tip ? `data-tip="${esc(fd.tip)}"` : '';
  const lab = `<span ${tip}>${esc(fd.l)}${fd.req ? '<em>*</em>' : ''}</span>`;
  const wrap = h => `<label class="fld ${fd.w || ''}">${lab}${h}</label>`;
  const A = `data-f="${fd.k}" ${tip} ${ro ? 'disabled' : ''}`;
  switch (fd.t) {
    case 'no': return wrap(`<div class="ro" ${tip}>${esc(v || 'otomatis')}</div>`);
    case 'date': return wrap(`<input type="date" value="${esc(v || '')}" ${A}>`);
    case 'month': return wrap(`<input type="month" value="${esc(v || '')}" ${A}>`);
    case 'num': return wrap(`<input class="num" inputmode="decimal" value="${v == null ? '' : esc(v)}" ${A}>`);
    case 'money': return wrap(`<input class="num" inputmode="decimal" value="${v == null || v === '' ? '' : (ro ? rp(v) : esc(v))}" ${A}>`);
    case 'area': return wrap(`<textarea rows="2" ${A}>${esc(v || '')}</textarea>`);
    case 'sel': return wrap(`<select ${A}>${(fd.opts || []).map(o => `<option ${String(v ?? '') === String(o) ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`);
    case 'unit': return wrap(`<select ${A}><option value="">—</option>${SEGS.map(u => `<option value="${u}" ${v === u ? 'selected' : ''}>${u} · ${UNIT_NAME[u]}</option>`).join('')}</select>`);
    case 'bc': return wrap(`<select ${A}><option value="">—</option>${BCS().map(u => `<option ${v === u ? 'selected' : ''}>${esc(u)}</option>`).join('')}</select>`);
    case 'acc': return wrap(`<select ${A}><option value="">—</option>${accOpts(v)}</select>`);
    case 'cash': return wrap(`<select ${A}>${CASH().map(a => `<option value="${a.kode}" ${a.kode === v ? 'selected' : ''}>${a.kode} ${esc(a.nama)}</option>`).join('')}</select>`);
    case 'cust': case 'vend': case 'proj': case 'emp': case 'aset': return wrap(`<select ${A}>${optsOf(fd.t, v)}</select>`);
    case 'item': return wrap(`<select ${A}>${optsOf('item', v, fd.f)}</select>`);
    default:
      if (fd.t.startsWith('ref:')) {
        const k = fd.t.slice(4);
        if (k === '*' || ro || (v && D.get(v))) { const x = v && D.get(v); return wrap(`<div class="ro" ${tip}>${x ? docLink(v, DT[x.kind].t + ' ' + (x.data.no || x.data.kode || '')) : '—'}</div>`); }
        const cand = D.live(k).filter(x => isDone(x) && (!d.cust || !x.data.cust || x.data.cust === d.cust) && (!d.vend || !x.data.vend || x.data.vend === d.vend));
        return wrap(`<select ${A}><option value="">—</option>${cand.sort((a, b) => (b.data.tgl || '').localeCompare(a.data.tgl || '')).slice(0, 300).map(x => `<option value="${x.id}" ${x.id === v ? 'selected' : ''}>${esc((x.data.no || x.data.kode || '') + ' · ' + (partyName(x) || projName(x.data.proj) || fmtD(x.data.tgl)))}</option>`).join('')}</select>`);
      }
      return wrap(`<input value="${esc(v ?? '')}" ${A}>`);
  }
}
function linesHtml(T0, d, ed) {
  const cols = T0.lines.cols;
  const cell = (c, l, i) => {
    const v = l[c.k], tip = c.tip ? `data-tip="${esc(c.tip)}"` : '', A = `data-l="${i}.${c.k}" ${tip} ${!ed || c.ro ? 'disabled' : ''}`;
    switch (c.t) {
      case 'item': return `<select ${A}>${optsOf('item', v, c.f)}</select>`;
      case 'qty': case 'money': return ed && !c.ro ? `<input class="num" inputmode="decimal" value="${v == null || v === '' ? '' : esc(v)}" ${A}>` : `<span class="num" style="display:block;text-align:right">${c.t === 'money' ? rp(v) : fmtQ(v)}</span>`;
      case 'sat': return `<span>${esc(v || '')}</span>`;
      case 'calc': return `<span class="num" style="display:block;text-align:right" data-calc="${i}">${rp(num(l.qty) * num(l.harga))}</span>`;
      case 'ro': return `<span>${esc(v || '')}</span>`;
      case 'ro$': return `<span class="num" style="display:block;text-align:right" ${c.k === 'neto' ? `data-neto="${i}"` : ''}>${rp(v)}</span>`;
      case 'acc': return `<select ${A}><option value="">—</option>${accOpts(v)}</select>`;
      case 'emp': case 'aset': return `<select ${A}>${optsOf(c.t, v)}</select>`;
      case 'sel': return `<select ${A}>${(c.opts || []).map(o => `<option ${v === o ? 'selected' : ''}>${o}</option>`).join('')}</select>`;
      case 'payref': { const p = payables(); return ed ? `<select ${A}><option value="">—</option>${p.concat(v && !p.some(x => x.ref === v) && D.get(v) ? [{ ref: v, d: D.get(v), sisa: 0 }] : []).map(x => `<option value="${x.ref}" ${x.ref === v ? 'selected' : ''}>${esc(DT[x.d.kind].t + ' ' + (x.d.data.no || '') + ' · ' + rp(x.sisa))}</option>`).join('')}</select>` : (v ? docLink(v) : ''); }
      default: return ed && !c.ro ? `<input value="${esc(v ?? '')}" ${A}>` : `<span>${esc(v ?? '')}</span>`;
    }
  };
  return `<div class="lines"><div class="tw"><table class="t"><thead><tr><th style="width:34px">#</th>${cols.map(c => `<th class="${['qty', 'money', 'calc', 'ro$'].includes(c.t) ? 'num' : ''}" style="min-width:${c.w || 100}px" ${c.tip ? `data-tip="${esc(c.tip)}"` : ''}>${esc(c.l)}</th>`).join('')}${ed ? '<th></th>' : ''}</tr></thead>
  <tbody>${(d.lines || []).map((l, i) => `<tr class="li"><td class="muted">${i + 1}${l.sd ? ` <span data-tip="Terhubung|Baris ini berasal dari ${esc(docTitle(D.get(l.sd) || { kind: 'so', data: {} }))}.">·</span>` : ''}</td>${cols.map(c => `<td>${cell(c, l, i)}</td>`).join('')}${ed ? `<td><button class="ib sm" data-del="${i}" data-tip="Hapus baris">${ic('trash')}</button></td>` : ''}</tr>`).join('')}</tbody></table></div>
  ${ed ? `<button class="btn sm" id="l-add" style="margin-top:8px" data-tip="Tambah baris|Menambah satu baris rincian.">${ic('plus')}Tambah baris</button>` : ''}</div>`;
}
function totalsHtml(kind, t, d) {
  const r = [];
  if (kind === 'ju') r.push(['Total debit', rp(t.debit)], ['Total kredit', rp(t.kredit)], ['Selisih', rp(t.debit - t.kredit)]);
  else if (kind === 'opn') r.push(['Nilai kontrak', rp(t.nk)], ['Progress sebelumnya', fmtN(t.prev, 2) + '%'], ['Progress kumulatif', fmtN(t.now, 2) + '%'], ['Pendapatan diakui', rp(t.total)]);
  else if (kind === 'pr' || kind === 'wo') return '';
  else if (kind === 'gaji') r.push(['Bruto', rp(t.sub)], ['Dibayarkan', rp(t.total)]);
  else if (kind === 'dep') { const rows = depRows(d.periode); return `<div id="f-tot" style="margin-top:12px"><div class="tw"><table class="t"><thead><tr><th>Kode</th><th>Aset</th><th>Kelompok</th><th>Unit</th><th class="num">Penyusutan</th><th class="num">Akumulasi</th><th class="num">Nilai buku</th></tr></thead><tbody>${rows.map(x => `<tr><td>${esc(x.kode)}</td><td>${esc(x.nama)}</td><td>${esc(x.grup)}</td><td>${esc(x.unit)}</td><td class="num">${rp(x.v)}</td><td class="num">${rp(x.ak)}</td><td class="num">${rp(x.nb)}</td></tr>`).join('') || '<tr><td colspan="7" class="empty">Tidak ada aset yang disusutkan pada periode ini.</td></tr>'}</tbody><tfoot><tr><td colspan="4">Total</td><td class="num">${rp(t.total)}</td><td></td><td></td></tr></tfoot></table></div></div>`; }
  else if (t.sub != null) {
    r.push(['Subtotal', rp(t.sub)]);
    if (t.ppn) r.push([`PPN ${d.ppn}%`, rp(t.ppn)]);
    if (t.pph) r.push([`PPh ${d.pph}%`, '(' + rp(t.pph) + ')']);
    if (t.ret) r.push([`Retensi ${d.ret}%`, '(' + rp(t.ret) + ')']);
    if (t.um) r.push(['Potong uang muka', '(' + rp(t.um) + ')']);
    r.push(['Total', rp(t.total)]);
  } else r.push(['Total', rp(t.total)]);
  return `<div class="ltot" id="f-tot">${r.map((x, i) => `<span class="${i === r.length - 1 ? 'gt' : ''}">${x[0]}</span><b class="${i === r.length - 1 ? 'gt' : ''}">${x[1]}</b>`).join('')}</div>`;
}
/* dokumen terkait */
function relHtml(doc) {
  const d = doc.data, up = [], down = children(doc.id, Object.keys(DT)).filter(c => c.id !== doc.id);
  const add = id => { const x = id && D.get(id); if (x && !up.includes(x)) up.push(x); };
  add(d.ref); add(d.order); add(d.proj && DT[doc.kind].flow !== 'none' ? null : null); (d.lines || []).forEach(l => add(l.sd));
  if (!up.length && !down.length) return '';
  const lk = x => `<a href="${docHref(x)}" data-tip="${esc(DT[x.kind].t + '|' + (x.data.no || '') + ' · ' + fmtD(x.data.tgl) + ' · ' + (ST_LABEL[x.data.st] || ''))}">${esc(DT[x.kind].t)} ${esc(x.data.no || x.data.kode || '')}</a>`;
  return `<div class="card mb"><div class="ch"><h3>Dokumen terkait</h3></div><div class="cb">${up.length ? `<div style="margin-bottom:8px"><span class="muted" style="font-size:12px">Sumber</span><div class="links">${up.map(lk).join('')}</div></div>` : ''}${down.length ? `<div><span class="muted" style="font-size:12px">Turunan</span><div class="links">${down.map(lk).join('')}</div></div>` : ''}</div></div>`;
}

/* ---------- cetak dokumen ---------- */
async function printDoc(doc) {
  const T0 = DT[doc.kind], d = doc.data, P = T0.print || { title: T0.t.toUpperCase() };
  const party = d.cust ? D.get(d.cust) : d.vend ? D.get(d.vend) : d.emp ? D.get(d.emp) : null;
  const info = [['Nomor', d.no || ''], ['Tanggal', fmtDL(d.tgl)]];
  if (d.unit) info.push(['Unit', d.unit + ' · ' + (UNIT_NAME[d.unit] || '')]);
  if (d.bc) info.push(['Basecamp', d.bc]);
  if (d.proj) info.push(['Proyek', projName(d.proj)]);
  if (d.ref && D.get(d.ref)) info.push(['Referensi', DT[D.get(d.ref).kind].t + ' ' + (D.get(d.ref).data.no || '')]);
  if (d.po) info.push(['PO customer', d.po]);
  if (T0.due && d.top) info.push(['Jatuh tempo', fmtDL(addDays(d.tgl, num(d.top)))]);
  const pinfo = party ? [['Kepada', party.data.nama], ['Alamat', party.data.alamat || ''], ['NPWP', party.data.npwp || '']].filter(x => x[1]) : d.penerima ? [['Kepada', d.penerima]] : [];
  let head, body, foot, cs = {};
  if (T0.lines) {
    const cols = T0.lines.cols.filter(c => !(P.noPrice && ['harga', 'jml'].includes(c.k)) && c.t !== 'ro' || c.k === 'pty');
    head = ['No'].concat(cols.map(c => c.l));
    body = (d.lines || []).map((l, i) => [i + 1].concat(cols.map(c => c.t === 'item' ? (itemOf(l.item) || {}).nama || '' : c.t === 'qty' ? fmtQ(l[c.k]) : c.t === 'money' || c.t === 'ro$' ? rp(l[c.k]) : c.t === 'calc' ? rp(num(l.qty) * num(l.harga)) : c.t === 'acc' ? (l[c.k] ? l[c.k] + ' ' + accName(l[c.k]) : '') : c.t === 'emp' || c.t === 'aset' ? nameOf(l[c.k]) : c.t === 'payref' ? payLabel(l[c.k]) : String(l[c.k] ?? ''))));
    cols.forEach((c, i) => { if (['qty', 'money', 'calc', 'ro$'].includes(c.t)) cs[i + 1] = { halign: 'right' }; });
  } else {
    head = ['Uraian', 'Nilai'];
    body = T0.head.filter(f => !['no', 'tgl', 'unit', 'bc', 'proj', 'ref'].includes(f.k) && d[f.k] !== '' && d[f.k] != null).map(f => [f.l, f.t === 'money' ? rpx(d[f.k]) : f.t === 'date' ? fmtDL(d[f.k]) : f.t === 'cash' || f.t === 'acc' ? d[f.k] + ' ' + accName(d[f.k]) : ['cust', 'vend', 'emp', 'aset', 'item', 'proj'].includes(f.t) ? nameOf(d[f.k]) : f.t.startsWith('ref:') ? (D.get(d[f.k]) ? D.get(d[f.k]).data.no : '') : String(d[f.k])]);
    cs = { 1: { halign: 'left' } };
  }
  const t = T0.total ? T0.total(d) : null;
  const tl = [];
  if (t && t.sub != null && !P.noPrice) { tl.push(['Subtotal', rp(t.sub)]); if (t.ppn) tl.push([`PPN ${d.ppn}%`, rp(t.ppn)]); if (t.pph) tl.push([`PPh ${d.pph}%`, '(' + rp(t.pph) + ')']); if (t.ret) tl.push(['Retensi', '(' + rp(t.ret) + ')']); if (t.um) tl.push(['Potong uang muka', '(' + rp(t.um) + ')']); }
  if (t && !P.noPrice && t.total != null) tl.push(['Total', rp(t.total)]);
  const co = company();
  await pdfReport({
    title: P.title, sub: [], head, body, colStyles: cs, orient: P.orient || 'p', sign: P.sign, file: (d.no || T0.t),
    extra(doc2, y, W) {
      doc2.setFontSize(8.5);
      const L2 = (arr, x, yy) => { arr.forEach(([k, v]) => { doc2.setFont('helvetica', 'normal'); doc2.text(k, x, yy); doc2.text(': ' + String(v).slice(0, 70), x + 24, yy); yy += 4.4; }); return yy; };
      const y1 = L2(info, 14, y), y2 = L2(pinfo, W / 2 + 4, y);
      let yy = Math.max(y1, y2);
      if (d.ket) { doc2.text(doc2.splitTextToSize('Keterangan: ' + d.ket, W - 28), 14, yy); yy += 4.4 * Math.min(4, Math.ceil(d.ket.length / 110)); }
      return yy;
    },
    after(doc2, y, W) {
      doc2.setFontSize(8.8);
      tl.forEach(([k, v], i) => { doc2.setFont('helvetica', i === tl.length - 1 ? 'bold' : 'normal'); doc2.text(k, W - 70, y + 4); doc2.text(v, W - 14, y + 4, { align: 'right' }); y += 4.8; });
      doc2.setFont('helvetica', 'normal');
      if (P.terbilang && t && t.total) { y += 2; doc2.setFont('helvetica', 'italic'); doc2.text(doc2.splitTextToSize('Terbilang: ' + terbilang(t.total), W - 28), 14, y + 3); doc2.setFont('helvetica', 'normal'); y += 8; }
      if (P.bank && co.bank) { doc2.text(doc2.splitTextToSize('Pembayaran ke: ' + co.bank, W - 28), 14, y + 3); y += 6; }
      return y;
    },
  });
}
