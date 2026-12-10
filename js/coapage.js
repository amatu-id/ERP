/* Chart of Accounts (COA): indeks/daftar induk seluruh akun buku besar dengan hierarki induk–rinci,
   saldo awal, mutasi debit/kredit, saldo akhir per periode akuntansi, dan pengelolaan akun (tambah, ubah, nonaktifkan). */
'use strict';
const COA_UI = Object.assign({ tipe: '', q: '', aktif: '0', shut: [] }, lsGet(LSP + 'coaui', {}), { q: '' });
const saveCoaUI = () => lsSet(LSP + 'coaui', { tipe: COA_UI.tipe, aktif: COA_UI.aktif, shut: COA_UI.shut });
const canCOA = () => can.write() && (can.approve() || ['Akuntansi & Pajak', 'Keuangan'].includes(S.user.divisi));
const coaKey = k => String(k).replace('.', '');
function coaParent(a) { // induk = akun induk terpanjang yang kodenya awalan kode akun ini
  const k = coaKey(a.kode); let p = null;
  COA.forEach(h => { if (h.h && h.kode !== a.kode && k.startsWith(coaKey(h.kode)) && (!p || h.kode.length > p.kode.length)) p = h; });
  return p;
}
function coaTree() {
  const par = {}, depth = {}, kids = {};
  COA.forEach(a => { const p = coaParent(a); par[a.kode] = p ? p.kode : ''; if (p) (kids[p.kode] = kids[p.kode] || []).push(a.kode); });
  const dep = k => depth[k] ?? (depth[k] = par[k] ? dep(par[k]) + 1 : 0);
  COA.forEach(a => dep(a.kode));
  const cmp = (x, y) => coaKey(x).localeCompare(coaKey(y)), order = []; // urutan pohon: induk lalu anak-anaknya
  const walk = k => { order.push(k); (kids[k] || []).sort(cmp).forEach(walk); };
  COA.filter(a => !par[a.kode]).map(a => a.kode).sort(cmp).forEach(walk);
  return { par, depth, kids, order };
}
function coaData(f) { // satu lintasan buku besar: saldo awal (< from), mutasi periode, jumlah & tanggal transaksi terakhir
  const m = {};
  glLines({ to: f.to, unit: f.unit, bc: f.bc }).forEach(({ j, l }) => {
    const x = m[l.a] || (m[l.a] = { o: 0, d: 0, c: 0, n: 0, last: '' });
    if (j.tgl < f.from) x.o += l.d - l.c; else { x.d += l.d; x.c += l.c; x.n++; if (j.tgl > x.last) x.last = j.tgl; }
  });
  return m;
}
const coaUsedEver = kode => ledger().jr.some(j => j.lines.some(l => l.a === kode));
function coaRows(f) {
  const T = coaTree(), raw = coaData(f), agg = {};
  COA.forEach(a => { agg[a.kode] = { o: 0, d: 0, c: 0, n: 0, last: '' }; });
  COA.filter(a => !a.h).forEach(a => {
    const x = raw[a.kode]; if (!x) return;
    for (let k = a.kode; k; k = T.par[k]) { const g = agg[k]; g.o += x.o; g.d += x.d; g.c += x.c; g.n += x.n; if (x.last > g.last) g.last = x.last; }
  });
  const custom = new Map(D.all('coa').map(d => [d.data.kode, d]));
  const base = new Set(COA_BASE.map(a => a[0]));
  return T.order.map(k => {
    const a = COAM[k], g = agg[a.kode], s = a.normal === 'C' ? -1 : 1, e = g.o + g.d - g.c;
    return { a, dep: T.depth[a.kode], par: T.par[a.kode], kids: (T.kids[a.kode] || []).length, o: g.o * s, d: g.d, c: g.c, e: e * s, n: g.n, last: g.last,
      src: !custom.has(a.kode) ? 'std' : base.has(a.kode) ? 'ubah' : 'baru', doc: custom.get(a.kode) };
  });
}
function coaPage(el, q) {
  if (q.q) COA_UI.q = q.q;
  const ed = canCOA();
  el.innerHTML = `<div class="ph"><div><h1 data-tip="Chart of Accounts|Indeks/daftar induk seluruh akun keuangan di buku besar. Setiap jurnal otomatis dan jurnal umum hanya boleh memakai akun dari daftar ini.">Chart of Accounts (COA)</h1><p>Daftar induk seluruh akun buku besar beserta saldo pada periode akuntansi</p></div><div class="tools">
    ${ed ? `<button class="btn pri" id="ca-add" data-tip="Tambah akun|Akun rinci (format 000.00) atau akun induk (1–3 digit). Tipe, saldo normal dan arus kas otomatis mengikuti induknya.">${ic('plus')}Tambah akun</button>` : ''}
    <button class="btn" id="ca-pdf" data-tip="PDF|Unduh COA dengan kop perusahaan.">${ic('print')}PDF</button><button class="btn" id="ca-xls" data-tip="Excel|Unduh COA beserta saldo.">${ic('dl')}Excel</button></div></div>
    <div id="ca-kpi"></div>
    <div class="fbar">
      <input type="date" id="ca-from" value="${RF.from}" data-tip="Awal periode|Saldo awal = saldo sebelum tanggal ini."><input type="date" id="ca-to" value="${RF.to}" data-tip="Akhir periode|Saldo akhir per tanggal ini.">
      <select id="ca-qp" data-tip="Periode cepat|Pilih periode akuntansi yang sering dipakai."><option value="">Periode cepat</option><option value="m">Bulan ini</option><option value="pm">Bulan lalu</option><option value="y">Tahun ini</option><option value="py">Tahun lalu</option><option value="all">Semua</option></select>
      <select id="ca-unit" data-tip="Unit usaha|Kosong = konsolidasi semua unit."><option value="">Semua unit</option>${SEGS.map(u => `<option ${RF.unit === u ? 'selected' : ''}>${u}</option>`).join('')}</select>
      <select id="ca-bc" data-tip="Basecamp|Kosong = semua lokasi."><option value="">Semua basecamp</option>${BCS().map(u => `<option ${RF.bc === u ? 'selected' : ''}>${esc(u)}</option>`).join('')}</select>
      <select id="ca-tipe" data-tip="Kelompok akun|Tampilkan satu kelompok saja."><option value="">Semua kelompok</option>${Object.entries(TYPE_NAME).map(([k, v]) => `<option value="${k}" ${COA_UI.tipe === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
      <input type="search" id="ca-q" placeholder="Cari kode atau nama akun" value="${esc(COA_UI.q)}" data-tip="Cari akun|Kode (mis. 111.04) atau sebagian nama (mis. piutang). Induknya ikut tampil.">
      <label class="chk" data-tip="Akun terpakai|Sembunyikan akun yang tidak punya saldo maupun mutasi pada periode ini."><input type="checkbox" id="ca-akt" ${COA_UI.aktif === '1' ? 'checked' : ''}> Hanya akun bersaldo</label>
      <div class="seg" data-tip="Tingkat tampilan|Buka hierarki sampai tingkat tertentu. Klik baris induk untuk buka/tutup.">${[['1', 'Level 1'], ['2', 'Level 2'], ['3', 'Level 3'], ['all', 'Semua']].map(x => `<button data-lv="${x[0]}">${x[1]}</button>`).join('')}</div>
    </div><div id="ca-out"></div><div id="ca-off"></div>`;
  let last = [];
  const F = () => ({ from: RF.from, to: RF.to, unit: RF.unit, bc: RF.bc });
  const draw = () => {
    saveRF(); saveCoaUI();
    const f = F(); let rows;
    try { ledger(); rows = coaRows(f); } catch (e) { console.error(e); $('#ca-out', el).innerHTML = `<div class="err">Gagal menyusun COA: ${esc(e.message)}</div>`; return; }
    const det = rows.filter(r => !r.a.h), used = det.filter(r => r.n || Math.abs(r.e) >= 0.5);
    const td = sum(det, r => r.d), tc = sum(det, r => r.c);
    const endOf = (t, side) => sum(det.filter(r => r.a.tipe === t), r => r.e * (r.a.normal === side ? 1 : -1)); // akun kontra (mis. akumulasi penyusutan) mengurangi
    const aset = endOf('A', 'D'), pasiva = endOf('L', 'C') + endOf('E', 'C'), laba = endOf('R', 'C') + endOf('OI', 'C') - endOf('H', 'D') - endOf('X', 'D') - endOf('OX', 'D') - endOf('T', 'D');
    const abn = det.filter(r => r.e <= -0.5);
    const nCus = D.all('coa').length;
    const kpi = (l, v, s, tip, cls = '') => `<div class="card kpi ${cls}" data-tip="${esc(tip)}"><small>${l}</small><b>${v}</b><span>${s}</span></div>`;
    $('#ca-kpi', el).innerHTML = `<div class="grid g4 mb">
      ${kpi('Jumlah akun', det.length.toLocaleString('id-ID') + ' rinci', `${rows.length - det.length} akun induk · ${nCus} akun tambahan/diubah`, 'Jumlah akun|Akun rinci menerima jurnal; akun induk hanya menjumlah akun di bawahnya.')}
      ${kpi('Akun terpakai', used.length.toLocaleString('id-ID'), `bersaldo/bermutasi s.d. ${fmtD(f.to)}`, 'Akun terpakai|Akun rinci yang punya saldo awal atau mutasi pada periode ini.')}
      ${kpi('Mutasi periode', Math.abs(td - tc) < 1 ? 'Seimbang' : 'Selisih ' + rp(td - tc), `Debit ${rp(td)} = Kredit ${rp(tc)}`, 'Mutasi periode|Total debit seluruh akun harus sama dengan total kredit.', Math.abs(td - tc) < 1 ? 'ok' : 'bad')}
      ${kpi('Persamaan akuntansi', Math.abs(aset - pasiva - laba) < 1 ? 'Seimbang' : 'Selisih ' + rp(aset - pasiva - laba), `Aset ${rp(aset)} = Kewajiban+Ekuitas ${rp(pasiva)} + Laba ${rp(laba)}`, 'Persamaan akuntansi|Aset = Kewajiban + Ekuitas + akumulasi laba (belum ditutup ke laba ditahan). Filter unit/basecamp dapat membuat selisih karena transaksi antar unit.', Math.abs(aset - pasiva - laba) < 1 ? 'ok' : 'warn')}
    </div>${abn.length ? `<div class="warn">${abn.length} akun bersaldo tidak normal (berlawanan dengan saldo normalnya): ${abn.slice(0, 6).map(r => `<a href="#/coa?q=${encodeURIComponent(r.a.kode)}">${esc(r.a.kode + ' ' + r.a.nama)}</a>`).join(', ')}${abn.length > 6 ? ', …' : ''}. Periksa jurnalnya di Buku Besar.</div>` : ''}`;
    // penyaringan: pencarian/kelompok/bersaldo menampilkan akun yang cocok + induknya
    const qs = COA_UI.q.trim().toLowerCase(), filt = qs || COA_UI.tipe || COA_UI.aktif === '1';
    let show = rows;
    if (filt) {
      const keep = new Set(), byK = Object.fromEntries(rows.map(r => [r.a.kode, r]));
      rows.forEach(r => {
        if (r.a.h && !qs) return;
        if (qs && !(r.a.kode.toLowerCase().startsWith(qs) || r.a.nama.toLowerCase().includes(qs))) return;
        if (COA_UI.tipe && r.a.tipe !== COA_UI.tipe) return;
        if (COA_UI.aktif === '1' && !r.a.h && !r.n && Math.abs(r.e) < 0.5 && Math.abs(r.o) < 0.5) return;
        for (let k = r.a.kode; k && !keep.has(k); k = byK[k].par) keep.add(k);
        if (r.a.h && qs) rows.forEach(c => { if (coaKey(c.a.kode).startsWith(coaKey(r.a.kode))) keep.add(c.a.kode); });
      });
      show = rows.filter(r => keep.has(r.a.kode));
    }
    last = show;
    const shut = new Set(filt ? [] : COA_UI.shut), hidden = new Set();
    show.forEach(r => { if (r.par && (hidden.has(r.par) || shut.has(r.par))) hidden.add(r.a.kode); });
    const vis = show.filter(r => !hidden.has(r.a.kode));
    const tag = r => r.src === 'baru' ? ' <span class="tag" data-tip="Akun tambahan|Dibuat perusahaan, di luar bagan akun standar.">baru</span>' : r.src === 'ubah' ? ' <span class="tag" data-tip="Akun diubah|Nama/pengaturan akun standar ini sudah disesuaikan.">diubah</span>' : '';
    const amt = (v, r) => `<td class="num${!r.a.h && v <= -0.5 ? ' neg' : ''}">${Math.abs(v) < 0.5 ? '<span class="muted">–</span>' : rp(v)}</td>`;
    $('#ca-out', el).innerHTML = `<div class="tw"><table class="t coat"><thead><tr><th>Kode</th><th>Nama akun</th><th>Kelompok</th><th data-tip="Laporan|Akun Neraca terbawa ke periode berikutnya; akun Laba Rugi menjadi laba periode.">Laporan</th><th data-tip="Saldo normal|Sisi yang menambah saldo akun.">Normal</th><th data-tip="Arus kas|Bagian laporan arus kas saat akun ini menjadi lawan transaksi kas.">Arus kas</th><th class="num">Saldo awal</th><th class="num">Debit</th><th class="num">Kredit</th><th class="num">Saldo akhir</th><th class="num" data-tip="Transaksi|Jumlah baris jurnal pada periode ini.">Trx</th>${ed ? '<th></th>' : ''}</tr></thead><tbody>
      ${vis.map(r => { const a = r.a, op = !shut.has(a.kode);
        return `<tr class="lk ${a.h ? (r.dep === 0 ? 'grp' : 'sub') : ''}" data-k="${esc(a.kode)}" data-tip="${esc(a.kode + ' ' + a.nama + '|' + (a.h ? `Akun induk: ${r.kids} akun di bawahnya. Klik untuk ${op ? 'tutup' : 'buka'}.` : `Klik untuk membuka Buku Besar akun ini.${r.last ? ' Transaksi terakhir ' + fmtD(r.last) + '.' : ''}`))}">
        <td style="padding-left:${10 + r.dep * 16}px;white-space:nowrap">${a.h && r.kids ? `<span class="ctog ${op || filt ? 'op' : ''}">${ic('chev')}</span>` : '<span class="ctog sp"></span>'}${esc(a.kode)}</td>
        <td>${esc(a.nama)}${tag(r)}</td><td>${TYPE_NAME[a.tipe] || ''}</td><td>${isPL(a) ? 'Laba Rugi' : 'Neraca'}</td><td>${a.normal === 'D' ? 'Debit' : 'Kredit'}</td><td>${CF_NAME[a.cf] || ''}</td>
        ${amt(r.o, r)}${amt(r.d, r)}${amt(r.c, r)}${amt(r.e, r)}<td class="num muted">${r.n ? r.n.toLocaleString('id-ID') : ''}</td>
        ${ed ? `<td style="white-space:nowrap">${a.h && /^\d{3}$/.test(a.kode) ? `<button class="btn sm" data-sub="${esc(a.kode)}" data-tip="Tambah sub-akun|Akun rinci baru di bawah ${esc(a.kode)}.">${ic('plus')}</button> ` : ''}<button class="btn sm" data-ed="${esc(a.kode)}">Ubah</button></td>` : ''}</tr>`; }).join('') || `<tr><td colspan="${ed ? 12 : 11}" class="empty">Tidak ada akun yang cocok.</td></tr>`}
      </tbody><tfoot><tr><td colspan="6">Total ${det.length} akun rinci${filt ? ` · ditampilkan ${show.filter(r => !r.a.h).length}` : ''}</td><td></td><td class="num">${rp(td)}</td><td class="num">${rp(tc)}</td><td></td><td class="num">${sum(det, r => r.n).toLocaleString('id-ID')}</td>${ed ? '<td></td>' : ''}</tr></tfoot></table></div>
      <p class="muted" style="font-size:12px;margin:8px 2px 0">Saldo ditampilkan menurut saldo normal akun; angka dalam kurung = saldo berlawanan. Akun induk menjumlah seluruh akun di bawahnya. Periode ${fmtDL(f.from)} s.d. ${fmtDL(f.to)}${f.unit ? ' · unit ' + f.unit : ''}${f.bc ? ' · ' + esc(f.bc) : ''}.</p>`;
    // akun nonaktif
    const off = D.all('coa').filter(d => d.data.aktif === false).sort((x, y) => String(x.data.kode).localeCompare(String(y.data.kode), 'en', { numeric: true }));
    $('#ca-off', el).innerHTML = off.length ? `<div class="card" style="margin-top:14px"><div class="ch"><h3>Akun nonaktif</h3><span class="muted" style="font-size:12px">${off.length} akun · tidak bisa dipilih di dokumen dan jurnal</span></div><div class="cb"><div class="tw"><table class="t"><thead><tr><th>Kode</th><th>Nama</th><th>Kelompok</th><th>Dinonaktifkan</th>${ed ? '<th></th>' : ''}</tr></thead><tbody>${off.map(d => `<tr><td>${esc(d.data.kode)}</td><td>${esc(d.data.nama)}</td><td>${TYPE_NAME[d.data.tipe] || ''}</td><td class="muted">${esc(uname(d.by))} · ${fmtD(d.at)}</td>${ed ? `<td><button class="btn sm" data-on="${d.id}">Aktifkan</button></td>` : ''}</tr>`).join('')}</tbody></table></div></div></div>` : '';
    $$('tr[data-k]', el).forEach(t => t.onclick = e => {
      if (e.target.closest('button')) return;
      const a = COAM[t.dataset.k]; if (!a) return;
      if (a.h) { if (filt) return; const s = new Set(COA_UI.shut); s.has(a.kode) ? s.delete(a.kode) : s.add(a.kode); COA_UI.shut = [...s]; draw(); return; }
      RF.acc = a.kode; saveRF(); location.hash = '#/r/bb';
    });
    $$('[data-ed]', el).forEach(b => b.onclick = () => coaDialog(b.dataset.ed, null, draw));
    $$('[data-sub]', el).forEach(b => b.onclick = () => coaDialog(null, b.dataset.sub, draw));
    $$('[data-on]', el).forEach(b => b.onclick = async () => { const d = D.get(b.dataset.on); await put({ id: d.id, kind: 'coa', data: Object.assign({}, d.data, { aktif: true }) }); toast('Akun ' + d.data.kode + ' aktif kembali.', 'ok'); draw(); });
  };
  const bind = (id, fn) => { const x = $(id, el); if (x) x.onchange = () => { fn(x); draw(); }; };
  bind('#ca-from', x => RF.from = x.value); bind('#ca-to', x => RF.to = x.value); bind('#ca-unit', x => RF.unit = x.value); bind('#ca-bc', x => RF.bc = x.value);
  bind('#ca-tipe', x => COA_UI.tipe = x.value); bind('#ca-akt', x => COA_UI.aktif = x.checked ? '1' : '0');
  const qi = $('#ca-q', el); qi.oninput = debounce(() => { COA_UI.q = qi.value; draw(); }, 200);
  const qp = $('#ca-qp', el); qp.onchange = () => { const t = today(), y = +t.slice(0, 4), m = t.slice(0, 7); const pm = new Date(y, +t.slice(5, 7) - 2, 1); const pms = pm.getFullYear() + '-' + String(pm.getMonth() + 1).padStart(2, '0'); ({ m: () => { RF.from = m + '-01'; RF.to = t; }, pm: () => { RF.from = pms + '-01'; RF.to = monthEnd(pms); }, y: () => { RF.from = y + '-01-01'; RF.to = t; }, py: () => { RF.from = (y - 1) + '-01-01'; RF.to = (y - 1) + '-12-31'; }, all: () => { RF.from = '2000-01-01'; RF.to = t; } })[qp.value](); $('#ca-from', el).value = RF.from; $('#ca-to', el).value = RF.to; qp.value = ''; draw(); };
  $$('[data-lv]', el).forEach(b => b.onclick = () => { const lv = b.dataset.lv, T = coaTree(); COA_UI.shut = lv === 'all' ? [] : COA.filter(a => a.h && T.depth[a.kode] >= +lv - 1).map(a => a.kode); draw(); });
  const add = $('#ca-add', el); if (add) add.onclick = () => coaDialog(null, null, draw);
  const exRows = () => last.map(r => [r.a.kode, '  '.repeat(r.dep) + r.a.nama, r.a.h ? 'Induk' : 'Rinci', TYPE_NAME[r.a.tipe] || '', isPL(r.a) ? 'Laba Rugi' : 'Neraca', r.a.normal === 'D' ? 'Debit' : 'Kredit', CF_NAME[r.a.cf] || '', round(r.o), round(r.d), round(r.c), round(r.e), r.n]);
  const sub = () => [`Periode ${fmtDL(RF.from)} s.d. ${fmtDL(RF.to)}`, [RF.unit ? 'Unit ' + RF.unit : '', RF.bc || ''].filter(Boolean).join(' · ')];
  $('#ca-xls', el).onclick = () => xlsxExport('Chart of Accounts', [{ name: 'COA', rows: [['CHART OF ACCOUNTS (COA)'], sub(), ['Kode', 'Nama akun', 'Jenis', 'Kelompok', 'Laporan', 'Saldo normal', 'Arus kas', 'Saldo awal', 'Debit', 'Kredit', 'Saldo akhir', 'Trx']].concat(exRows()) }]);
  $('#ca-pdf', el).onclick = () => pdfReport({ title: 'CHART OF ACCOUNTS (COA)', sub: sub(), head: ['Kode', 'Nama akun', 'Kelompok', 'Normal', 'Saldo awal', 'Debit', 'Kredit', 'Saldo akhir'], body: last.map(r => [r.a.kode, '   '.repeat(r.dep) + r.a.nama, TYPE_NAME[r.a.tipe] || '', r.a.normal === 'D' ? 'D' : 'K', rp(r.o), rp(r.d), rp(r.c), rp(r.e)]), orient: 'l', colStyles: { 4: { halign: 'right' }, 5: { halign: 'right' }, 6: { halign: 'right' }, 7: { halign: 'right' } }, file: 'COA ' + RF.to });
  draw();
  return draw;
}
function coaNextCode(h) { // kode rinci berikutnya di bawah induk 3 digit
  let n = 0; COA.forEach(a => { const m = a.kode.match(new RegExp('^' + h + '\\.(\\d{2})$')); if (m) n = Math.max(n, +m[1]); });
  D.all('coa').forEach(d => { const m = String(d.data.kode).match(new RegExp('^' + h + '\\.(\\d{2})$')); if (m) n = Math.max(n, +m[1]); });
  return n < 99 ? h + '.' + String(n + 1).padStart(2, '0') : '';
}
function coaDialog(kode, under, done) {
  if (!canCOA()) return toast('Anda tidak berwenang mengubah COA.', 'bad');
  const old = kode && COAM[kode];
  const a = old ? { kode: old.kode, nama: old.nama, tipe: old.tipe, normal: old.normal, cf: old.cf, header: old.h } : { kode: under ? coaNextCode(under) : '', nama: '', tipe: 'X', normal: 'D', cf: 'op', header: false };
  const m = modal(old ? 'Ubah akun ' + old.kode : 'Tambah akun', `<div class="fgrid" style="grid-template-columns:1fr 1fr">
    <label class="fld"><span>Kode akun</span><input id="a-k" value="${esc(a.kode)}" ${old ? 'disabled' : ''} placeholder="mis. 612.05" data-tip="Kode akun|Akun rinci: 3 digit induk + titik + 2 digit (mis. 612.05). Akun induk: 1–3 digit (mis. 612)."></label>
    <label class="fld"><span>Nama akun</span><input id="a-n" value="${esc(a.nama)}"></label>
    <label class="chk w2" style="grid-column:1/-1" data-tip="Akun induk|Akun induk tidak menerima jurnal, hanya menjumlah akun di bawahnya."><input type="checkbox" id="a-h" ${a.header ? 'checked' : ''} ${old ? 'disabled' : ''}> Akun induk (header)</label>
    <label class="fld"><span>Kelompok</span><select id="a-t">${Object.entries(TYPE_NAME).map(([k, v]) => `<option value="${k}" ${a.tipe === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
    <label class="fld"><span>Saldo normal</span><select id="a-o"><option value="D" ${a.normal === 'D' ? 'selected' : ''}>Debit</option><option value="C" ${a.normal === 'C' ? 'selected' : ''}>Kredit</option></select></label>
    <label class="fld w2" style="grid-column:1/-1"><span data-tip="Arus kas|Menentukan bagian laporan arus kas saat akun ini menjadi lawan transaksi kas. Non-kas untuk penyusutan, revaluasi, cadangan.">Kelompok arus kas</span><select id="a-c">${Object.entries(CF_NAME).map(([k, v]) => `<option value="${k}" ${a.cf === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
    <div id="a-inf" class="muted" style="grid-column:1/-1;font-size:12px"></div></div>`,
    `${old ? `<button class="btn bad" id="a-off" style="margin-right:auto">Nonaktifkan</button>` : ''}<button class="btn" data-x3>Batal</button><button class="btn pri" id="a-s">Simpan</button>`);
  const K = $('#a-k', m), H = $('#a-h', m), inf = $('#a-inf', m);
  const hint = (fill) => { // induk otomatis & isian awal mengikuti induk/akun saudara
    const k = K.value.trim(); if (!k) { inf.textContent = ''; return; }
    const p = coaParent({ kode: k });
    if (!old && COAM[k]) { inf.innerHTML = `<span style="color:var(--red)">Kode ${esc(k)} sudah dipakai: ${esc(COAM[k].nama)}.</span>`; return; }
    inf.textContent = p ? `Induk: ${p.kode} ${p.nama}` : 'Akun level teratas.';
    if (fill && p && !old) {
      const sib = COA.find(x => !x.h && x.kode.startsWith(k.slice(0, 3)) && x.kode !== k) || p;
      $('#a-t', m).value = sib.tipe; $('#a-o', m).value = sib.normal; $('#a-c', m).value = sib.cf || 'op';
    }
  };
  K.oninput = () => { H.checked = /^\d{1,3}$/.test(K.value.trim()); hint(1); };
  hint(!old);
  if (old) inf.textContent += (coaUsedEver(old.kode) ? ' · Sudah dipakai jurnal, kode tidak dapat diubah.' : '');
  $('[data-x3]', m).onclick = closeModal;
  const id = k => 'coa' + coaKey(k);
  $('#a-s', m).onclick = async () => {
    const d = { kode: K.value.trim(), nama: $('#a-n', m).value.trim(), tipe: $('#a-t', m).value, normal: $('#a-o', m).value, cf: $('#a-c', m).value, header: H.checked };
    if (!d.nama) return toast('Nama akun wajib diisi.', 'bad');
    if (!old) {
      if (d.header ? !/^\d{1,3}$/.test(d.kode) : !/^\d{3}\.\d{2}$/.test(d.kode)) return toast(d.header ? 'Kode akun induk 1–3 digit, mis. 612.' : 'Kode akun rinci format 000.00, mis. 612.05.', 'bad');
      if (COAM[d.kode] || D.get(id(d.kode))) return toast('Kode ' + d.kode + ' sudah ada (mungkin nonaktif).', 'bad');
    } else if (old.h !== d.header) d.header = old.h;
    if (!d.header) d.cf = d.cf || 'op';
    await put({ id: id(d.kode), kind: 'coa', data: d });
    closeModal(); toast(old ? 'Akun ' + d.kode + ' diperbarui.' : 'Akun ' + d.kode + ' ditambahkan ke COA.', 'ok'); done && done();
  };
  const off = $('#a-off', m);
  if (off) off.onclick = async () => {
    if (old.h ? COA.some(x => x.kode !== old.kode && coaParent(x) && coaParent(x).kode === old.kode) : coaUsedEver(old.kode)) return toast(old.h ? 'Akun induk masih punya akun di bawahnya.' : 'Akun sudah dipakai jurnal, tidak dapat dinonaktifkan.', 'bad');
    if (!(await ask('Nonaktifkan akun', `Akun <b>${esc(old.kode + ' ' + old.nama)}</b> akan disembunyikan dari COA dan tidak bisa dipilih. Bisa diaktifkan lagi kapan saja.`, 'Nonaktifkan', 1))) return;
    const x = D.get(id(old.kode));
    await put({ id: id(old.kode), kind: 'coa', data: Object.assign({ kode: old.kode, nama: old.nama, tipe: old.tipe, normal: old.normal, cf: old.cf, header: old.h }, x ? x.data : {}, { aktif: false }) });
    toast('Akun ' + old.kode + ' dinonaktifkan.', 'ok'); done && done();
  };
}
