/* Roadmap proses dengan lampu indikator: posisi setiap pesanan, pengadaan, proyek dan kasbon. */
'use strict';
/* indeks keterkaitan dokumen (sumber → turunan), dibangun ulang saat data berubah */
let IDX = null, IDX_VER = -1;
function linkIdx() {
  if (IDX && IDX_VER === S.ver) return IDX;
  IDX = new Map();
  const push = (k, d) => { if (!k) return; let a = IDX.get(k); if (!a) IDX.set(k, a = []); if (!a.includes(d)) a.push(d); };
  for (const d of S.docs.values()) {
    if (d.del || d.data.st === 'batal') continue;
    push(d.data.ref, d); push(d.data.order, d); (d.data.refs || []).forEach(r => push(r, d));
    (d.data.lines || []).forEach(l => { push(l.sd, d); push(l.ref, d); });
  }
  IDX_VER = S.ver; return IDX;
}
// ganti children() di schema dengan versi berindeks
function kidsOf(id, kinds) { const a = linkIdx().get(id) || []; return kinds ? a.filter(d => kinds.includes(d.kind)) : a.slice(); }
children = (id, kinds) => kidsOf(id, kinds);

const DIV_SHORT = { 'Marketing': 'MKT', 'Keuangan': 'FIN', 'PPIC & Pengadaan': 'PPIC', 'Produksi': 'UNIT', 'Gudang & Logistik': 'GDG', 'Direksi': 'DIR', 'Proyek': 'PRY', 'Peralatan': 'DPK', 'Akuntansi & Pajak': 'AKT' };
const TODAY = () => today();
const okSt = d => d && ['disetujui', 'posted', 'selesai'].includes(d.data.st);
const pendTxt = d => d ? (d.data.st === 'diajukan' ? 'menunggu persetujuan' : d.data.st === 'ditolak' ? 'ditolak, perlu revisi' : d.data.st === 'draft' ? 'masih draft' : d.data.st === 'rpb' ? 'dijadwalkan bayar' : '') : '';
const step = (t, dv, st, note, doc, tip) => ({ t, dv, st, note: note || '', doc: doc || '', tip: tip || '' });

/* ---------- alur Sales Order unit produksi (SOP FC-02 / FC-03) ---------- */
const wos0 = id => kidsOf(id, ['wo']);
function roadSO(so) {
  const d = so.data, T = TODAY(), out = [];
  const goods = (d.lines || []).filter(l => { const it = itemOf(l.item); return !it || it.jenis !== 'Jasa'; });
  const qOrd = sum(goods, l => num(l.qty));
  out.push(step('Sales Order', 'Marketing', okSt(so) ? 'done' : 'now', okSt(so) ? d.no : pendTxt(so), so.id, 'Sales Order|Pesanan customer dicatat Marketing dan disetujui manager.'));
  // uang muka
  const dps = kidsOf(so.id, ['ci']).filter(c => c.data.jenis === 'DP');
  const dpGot = sum(dps.filter(c => c.data.st === 'posted'), c => num(c.data.jumlah) + num(c.data.adm));
  out.push(num(d.dp) > 0 ? step('Uang Muka', 'Keuangan', dpGot >= num(d.dp) - 1 ? 'done' : 'off', dpGot ? rpx(dpGot) : 'diminta ' + rpx(d.dp), (dps[0] || {}).id, 'Cash In DP|Uang muka customer diterima Keuangan sebelum produksi.') : step('Uang Muka', 'Keuangan', 'skip', 'tidak diminta', '', 'Uang muka|Sales Order ini tidak meminta DP.'));
  // work order
  const wos = kidsOf(so.id, ['wo']), unitProd = UNITS.includes(d.unit) && !(d.mig && !wos0(so.id).length);
  const woOk = wos.filter(okSt);
  const qWo = sum(woOk, w => num(w.data.qty));
  if (!unitProd || !goods.length) out.push(step('Work Order', 'PPIC & Pengadaan', 'skip', d.mig ? 'data lama' : 'tidak perlu produksi'));
  else out.push(step('Work Order', 'PPIC & Pengadaan', woOk.length && qWo >= qOrd - 1e-6 ? 'done' : 'off', wos.length ? (woOk.length ? woOk.map(w => w.data.no).join(', ') : pendTxt(wos[0])) : '', (wos[0] || {}).id, 'Work Order|PPIC menerbitkan perintah produksi berdasarkan Sales Order dan BOM.'));
  // bahan
  const mus = wos.flatMap(w => kidsOf(w.id, ['mu'])), bppbs = wos.flatMap(w => kidsOf(w.id, ['bppb']));
  if (!unitProd || !goods.length) out.push(step('Bahan', 'Produksi', 'skip'));
  else {
    const bOpen = bppbs.filter(b => !procDone(b));
    out.push(step('Bahan', bOpen.length && !mus.length ? 'PPIC & Pengadaan' : 'Produksi', mus.some(m => m.data.st === 'posted') ? 'done' : 'off', mus.length ? mus.length + ' pemakaian' : bOpen.length ? 'menunggu ' + bOpen.map(b => b.data.no).join(', ') : wos.length ? 'cek stok, pemakaian bahan' : '', (mus[0] || bOpen[0] || {}).id, 'Stok tersedia?|Bila stok cukup, Produksi mencatat Pemakaian Bahan. Bila kurang, Produksi mengajukan BPPB dan PPIC membuat PO.'));
  }
  // hasil produksi
  const prs = wos.flatMap(w => kidsOf(w.id, ['pr'])).filter(p => p.data.st === 'posted');
  const qPr = sum(prs, p => num(p.data.qty));
  const woLate = woOk.some(w => w.data.selesai && w.data.selesai < T);
  if (!unitProd || !goods.length) out.push(step('Hasil Produksi', 'Produksi', 'skip'));
  else out.push(step('Hasil Produksi', 'Produksi', qWo && qPr >= qWo - 1e-6 ? 'done' : 'off', qPr ? fmtQ(qPr) + ' / ' + fmtQ(qWo || qOrd) : '', (prs[0] || {}).id, 'Production Result|Hasil produksi dicatat dan masuk stok barang jadi.' + (woLate ? ' Target WO sudah lewat.' : '')));
  out[out.length - 1].late = woLate;
  // pengiriman
  const sjs = kidsOf(so.id, ['sj']).filter(x => x.data.st === 'posted');
  const qSj = sum(sjs.flatMap(x => x.data.lines || []), l => num(l.qty));
  if (!goods.length) out.push(step('Pengiriman', 'Produksi', 'skip', 'jasa'));
  else out.push(step('Pengiriman', 'Produksi', qSj >= qOrd - 1e-6 ? 'done' : 'off', sjs.length ? fmtQ(qSj) + ' / ' + fmtQ(qOrd) + ' · ' + sjs.length + ' SJ' : (d.kirim ? 'rencana ' + fmtD(d.kirim) : ''), (sjs[0] || {}).id, 'Sales Delivery|Barang dikirim dengan Surat Jalan sesuai pesanan.'));
  out[out.length - 1].late = d.kirim && d.kirim < T && qSj < qOrd - 1e-6;
  // invoice
  const sis = kidsOf(so.id, ['si']);
  const sisP = sis.filter(x => x.data.st === 'posted');
  const tot = totals(d).sub, inv = sum(sisP, x => totals(x.data).sub);
  out.push(step('Invoice', 'Keuangan', tot > 0 && inv >= tot - 1 ? 'done' : 'off', sis.length ? sisP.length + ' invoice · ' + rp(inv) : '', (sis[0] || {}).id, 'Sales Invoice|Keuangan menagih customer sesuai barang yang sudah dikirim.'));
  const lastSj = sjs.map(x => x.data.tgl).sort().pop();
  out[out.length - 1].late = !!(lastSj && addDays(lastSj, 7) < T && inv < tot - 1);
  // pelunasan
  const open = sum(sisP, x => openAR(x.id));
  const overdue = sisP.some(x => openAR(x.id) > 1 && addDays(x.data.tgl, num(x.data.top)) < T);
  out.push(step('Pelunasan', 'Keuangan', sisP.length && open <= 1 && inv >= tot - 1 ? 'done' : 'off', sisP.length ? (open > 1 ? 'sisa ' + rpx(open) : 'lunas') : '', '', 'Cash In|Pelunasan customer diterima di kas/bank.'));
  out[out.length - 1].late = overdue;
  return finish(out);
}
/* ---------- alur DPK (sewa alat) FC-04 ---------- */
function roadDPK(so) {
  const d = so.data, T = TODAY(), out = [];
  out.push(step('Sales Order', 'Marketing', okSt(so) ? 'done' : 'now', okSt(so) ? d.no : pendTxt(so), so.id));
  const ts = kidsOf(so.id, ['ts']).filter(x => x.data.st === 'posted');
  out.push(step('Mobilisasi', 'Peralatan', ts.some(x => x.data.jenis === 'Mobilisasi') ? 'done' : 'off', '', (ts.find(x => x.data.jenis === 'Mobilisasi') || {}).id, 'Mobilisasi|Berita acara serah terima alat ke lokasi customer.'));
  out.push(step('Timesheet', 'Peralatan', ts.some(x => x.data.jenis === 'Pemakaian') ? 'done' : 'off', ts.length ? ts.length + ' lembar' : '', (ts[0] || {}).id, 'Timesheet|Jam kerja alat yang ditandatangani pengawas customer.'));
  const sis = kidsOf(so.id, ['si']).filter(x => x.data.st === 'posted'), tsTot = sum(ts, x => totals(x.data).sub), inv = sum(sis, x => totals(x.data).sub);
  out.push(step('Invoice', 'Keuangan', sis.length && inv >= tsTot - 1 ? 'done' : 'off', sis.length ? rp(inv) : '', (sis[0] || {}).id));
  const open = sum(sis, x => openAR(x.id));
  out.push(step('Pelunasan', 'Keuangan', sis.length && open <= 1 ? 'done' : 'off', open > 1 ? 'sisa ' + rpx(open) : '', ''));
  out[out.length - 1].late = sis.some(x => openAR(x.id) > 1 && addDays(x.data.tgl, num(x.data.top)) < T);
  return finish(out);
}
/* ---------- alur pengadaan BPPB → pembayaran ---------- */
function procDone(b) { const r = roadBPPB(b); return r.done; }
function roadBPPB(b) {
  const d = b.data, T = TODAY(), out = [];
  out.push(step('BPPB', d.unit === 'HO' ? 'HRD & Umum' : d.proj ? 'Proyek' : 'Produksi', okSt(b) ? 'done' : 'now', okSt(b) ? d.no : pendTxt(b), b.id, 'BPPB|Permintaan barang/jasa dari unit, disetujui kepala unit.'));
  const ords = kidsOf(b.id, ['po', 'spk']);
  const ordOk = ords.filter(okSt);
  const remain = sum((d.lines || []), l => Math.max(0, num(l.qty) - consumedExcept(b.id, l.k, ['po', 'spk'], null)));
  const ordPend = ords.find(o => !okSt(o));
  out.push(step('PO / SPK', 'PPIC & Pengadaan', ordOk.length && remain <= 1e-6 && !ordPend ? 'done' : 'off', ords.length ? ordOk.map(o => o.data.no).join(', ') + (ordPend ? ' · ' + ordPend.data.no + ' ' + pendTxt(ordPend) : '') : '', (ords[0] || {}).id, 'Purchase Order / SPK|PPIC memilih vendor dan menerbitkan PO (bahan) atau SPK (upah, alat, subkon). Persetujuan manager, nilai besar oleh direktur.'));
  const recs = ordOk.flatMap(o => kidsOf(o.id, ['rcv', 'ops'])).filter(x => x.data.st === 'posted');
  const recRemain = sum(ordOk.flatMap(o => (o.data.lines || []).map(l => Math.max(0, num(l.qty) - consumedExcept(o.id, l.k, DT[o.kind].consume, null)))), x => x);
  out.push(step('Penerimaan / Opname', 'Gudang & Logistik', ordOk.length && recRemain <= 1e-6 ? 'done' : 'off', recs.length ? recs.length + ' dokumen' : '', (recs[0] || {}).id, 'Purchase Receive / Opname SPK|Gudang menerima barang (BAPB) atau pengawas mengopname pekerjaan vendor.'));
  out[out.length - 1].late = d.perlu && d.perlu < T && recRemain > 1e-6;
  const invs = recs.flatMap(r => kidsOf(r.id, ['pi', 'dc']));
  const invP = invs.filter(x => x.data.st === 'posted');
  const invRemain = sum(recs.flatMap(r => (r.data.lines || []).map(l => Math.max(0, num(l.qty) - consumedExcept(r.id, l.k, DT[r.kind].consume, null)))), x => x);
  out.push(step('Faktur / Direct Cost', 'Keuangan', recs.length && invRemain <= 1e-6 && invP.length === invs.length ? 'done' : 'off', invs.length ? invP.length + '/' + invs.length + ' posting' : '', (invs[0] || {}).id, 'Purchase Invoice / Direct Cost|Keuangan mencatat tagihan vendor menjadi hutang usaha.'));
  // pembayaran: hutang dari faktur + uang muka
  const umbs = ordOk.flatMap(o => kidsOf(o.id, ['umb'])).filter(x => x.data.st === 'posted');
  const pays = invP.concat(umbs);
  const pgjs = pays.flatMap(x => kidsOf(x.id, ['pgj']));
  const allIn = pays.length && pays.every(x => pgjs.some(p => (p.data.lines || []).some(l => l.ref === x.id)) || payOpenSimple(x.id) <= 1);
  const pgjSt = s => pgjs.length && pgjs.every(p => s.includes(p.data.st));
  out.push(step('Pengajuan', 'Keuangan', allIn && pgjs.length ? 'done' : 'off', pgjs.length ? pgjs.map(p => p.data.no).join(', ') : '', (pgjs[0] || {}).id, 'Pengajuan pembayaran|Hutang jatuh tempo diajukan Keuangan.'));
  out.push(step('Rencana Bayar', 'Keuangan', pgjSt(['rpb', 'disetujui']) ? 'done' : 'off', pgjs.find(p => p.data.bayar) ? fmtD(pgjs.find(p => p.data.bayar).data.bayar) : '', (pgjs[0] || {}).id, 'RPB|Pengajuan dijadwalkan dalam Rencana Pembayaran.'));
  out.push(step('Persetujuan Bayar', 'Direksi', pgjSt(['disetujui']) ? 'done' : 'off', '', (pgjs[0] || {}).id, 'LPB|Lembar Persetujuan Bayar ditandatangani direksi.'));
  const open = sum(pays, x => payOpenSimple(x.id));
  out.push(step('Pembayaran', 'Keuangan', pays.length && open <= 1 && invRemain <= 1e-6 && recRemain <= 1e-6 ? 'done' : 'off', pays.length ? (open > 1 ? 'sisa ' + rpx(open) : 'lunas') : '', '', 'Cash Out|Kas keluar ke vendor setelah LPB disetujui.'));
  out[out.length - 1].late = pgjs.some(p => p.data.bayar && p.data.bayar < T) && open > 1;
  return finish(out);
}
function payOpenSimple(ref) { const L = ledger(); let o = 0; Object.values(L.ap).forEach(x => { if (x.ref === ref && !/^117/.test(x.a)) o += x.kre - x.deb; }); return o; }
/* ---------- alur proyek FC-01 ---------- */
function roadProj(p) {
  const d = p.data, T = TODAY(), out = [];
  const rabs = D.live('rab').filter(x => x.data.proj === p.id), rk = rabs.find(x => x.data.jenis === 'RAB Kontrak' && okSt(x));
  out.push(step('RAB', 'Marketing', rk ? 'done' : 'off', rk ? rk.data.no : rabs.length ? pendTxt(rabs[0]) || rabs[0].data.jenis : '', (rk || rabs[0] || {}).id, 'RAPT → RAB|Penawaran tender lalu RAB kontrak yang disetujui.'));
  const raps = D.live('rap').filter(x => x.data.proj === p.id), rapOk = raps.find(okSt);
  out.push(step('RAP', 'Proyek', rapOk ? 'done' : 'off', rapOk ? rp(totals(rapOk.data).sub) : raps.length ? pendTxt(raps[0]) : '', (rapOk || raps[0] || {}).id, 'RAP|Anggaran pelaksanaan per BUASO. Menjadi batas pengadaan proyek.'));
  const ips = D.live('ip').filter(x => x.data.proj === p.id && x.data.st === 'posted'), dp = ips.filter(x => x.data.jenis === 'Uang Muka');
  out.push(step('Uang Muka', 'Keuangan', dp.length ? 'done' : 'skip', dp.length ? rp(sum(dp, x => totals(x.data, { amt: l => num(l.jumlah) }).sub)) : 'tidak ada', (dp[0] || {}).id));
  const bp = D.live('bppb').filter(x => x.data.proj === p.id), bpOpen = bp.filter(b => !procDone(b));
  out.push(step('Pengadaan', 'PPIC & Pengadaan', bp.length && !bpOpen.length ? 'done' : bp.length ? 'off' : 'off', bp.length ? (bp.length - bpOpen.length) + '/' + bp.length + ' BPPB tuntas' : '', (bpOpen[0] || bp[0] || {}).id, 'Pengadaan proyek|BPPB → PO/SPK → penerimaan → faktur → pembayaran.'));
  const opn = D.live('opn').filter(x => x.data.proj === p.id && x.data.st === 'posted'), prog = Math.max(0, ...opn.map(x => num(x.data.progres)));
  out.push(step('Progress Fisik', 'Proyek', prog >= 100 ? 'done' : 'off', fmtN(prog, 1) + '%', (opn.sort((a, b) => a.data.tgl.localeCompare(b.data.tgl)).pop() || {}).id, 'Opname progress|Progress fisik kumulatif dari berita acara opname.'));
  out[out.length - 1].late = d.selesai && d.selesai < T && prog < 100;
  const ter = ips.filter(x => x.data.jenis === 'Termin'), tagih = sum(ter, x => totals(x.data, { amt: l => num(l.jumlah) }).sub), nk = num(d.nilai);
  out.push(step('Tagihan Termin', 'Keuangan', nk && tagih >= nk * prog / 100 - 1 && prog >= 100 ? 'done' : 'off', nk ? fmtN(tagih / nk * 100, 1) + '% ditagih' : '', (ter[0] || {}).id, 'Invoice proyek|Tagihan termin sesuai progress yang diopname.'));
  const open = sum(ips, x => openAR(x.id));
  out.push(step('Pelunasan', 'Keuangan', ips.length && open <= 1 && prog >= 100 ? 'done' : 'off', open > 1 ? 'sisa ' + rpx(open) : ips.length ? 'lunas' : '', ''));
  return finish(out);
}
/* ---------- kasbon ---------- */
function roadKB(k) {
  const d = k.data, T = TODAY(), out = [];
  out.push(step('Pengajuan Kasbon', 'Keuangan', ['disetujui', 'posted'].includes(d.st) ? 'done' : 'now', pendTxt(k) || d.no, k.id));
  out.push(step('Posting', 'Keuangan', d.st === 'posted' ? 'done' : 'off', '', k.id));
  const paid = payOpenSimple(k.id) <= 1 && d.st === 'posted';
  out.push(step('Uang Diserahkan', 'Keuangan', paid ? 'done' : 'off', '', '', 'Pembayaran kasbon|Lewat Pengajuan → Kas Keluar.'));
  const r = kidsOf(k.id, ['kbr', 'ci']).filter(x => x.data.st === 'posted' || x.data.st === 'disetujui');
  const used = sum(r, x => x.kind === 'kbr' ? totals(x.data, { amt: l => num(l.jumlah) }).sub : num(x.data.jumlah));
  out.push(step('Pertanggungjawaban', 'Keuangan', used >= num(d.jumlah) - 1 ? 'done' : 'off', used ? rp(used) + ' / ' + rp(d.jumlah) : d.batas ? 'batas ' + fmtD(d.batas) : '', (r[0] || {}).id));
  out[out.length - 1].late = d.batas && d.batas < T && used < num(d.jumlah) - 1;
  return finish(out);
}
/* tentukan langkah aktif: langkah pertama yang belum selesai */
function finish(steps) {
  let cur = -1;
  steps.forEach((s, i) => { if (cur < 0 && s.st !== 'done' && s.st !== 'skip') cur = i; });
  steps.forEach((s, i) => { if (i === cur) s.st = s.late ? 'late' : 'now'; else if (cur >= 0 && i > cur && s.st === 'done') s.st = 'done'; });
  return { steps, cur, done: cur < 0, at: cur >= 0 ? steps[cur] : null, late: cur >= 0 && steps[cur].st === 'late' };
}
function rootOf(doc) {
  let d = doc, guard = 0;
  while (d && guard++ < 6) {
    if (['so', 'bppb', 'kb'].includes(d.kind)) return d;
    if (d.kind === 'proj') return d;
    if (['rab', 'rap', 'opn', 'ip'].includes(d.kind)) return D.get(d.data.proj);
    if (d.kind === 'ci' && ['Pelunasan', 'DP'].includes(d.data.jenis) || ['sj', 'si', 'ts', 'wo', 'mu', 'pr', 'kbr', 'po', 'spk', 'rcv', 'ops', 'umb'].includes(d.kind)) { d = D.get(d.data.ref); continue; }
    if (['pi', 'dc'].includes(d.kind)) { d = D.get(d.data.ref); continue; }
    return null;
  }
  return null;
}
/* arsip Graylite: lampu tetap ditampilkan, tetapi tidak dihitung sebagai proses berjalan atau terlambat */
function roadOf(root) {
  const r = roadOf0(root);
  if (r && root.data.src === 'graylite') { r.steps.forEach(s => { if (s.st === 'now' || s.st === 'late') s.st = 'off'; }); Object.assign(r, { cur: -1, done: true, at: null, late: false, arsip: true }); }
  return r;
}
function roadOf0(root) {
  if (!root) return null;
  if (root.kind === 'so') return root.data.unit === 'DPK' ? roadDPK(root) : roadSO(root);
  if (root.kind === 'bppb') return roadBPPB(root);
  if (root.kind === 'proj') return roadProj(root);
  if (root.kind === 'kb') return roadKB(root);
  return null;
}
const ROAD_TITLE = { so: 'Alur pesanan', bppb: 'Alur pengadaan', proj: 'Alur proyek', kb: 'Alur kasbon' };
function roadHtml(r, big) {
  return `<div class="road">${r.steps.map((s, i) => {
    const tip = (s.tip ? s.tip.split('|')[0] : s.t) + '|' + (s.tip && s.tip.includes('|') ? s.tip.split('|')[1] + ' ' : '') + 'Penanggung jawab: ' + s.dv + '. Status: ' + ({ done: 'selesai', now: 'sedang di tahap ini', late: 'terlambat', off: 'belum', skip: 'tidak diperlukan' }[s.st]) + (s.note ? ' (' + s.note + ')' : '') + '.';
    const inner = `<span class="lamp ${s.st} ${big ? 'lg' : ''}"></span><b>${esc(s.t)}</b><span class="dv">${esc(DIV_SHORT[s.dv] || s.dv)}</span>${s.note ? `<small>${esc(s.note)}</small>` : ''}`;
    return s.doc ? `<a class="rstep ${s.st}" href="#/d/${D.get(s.doc) ? D.get(s.doc).kind : ''}/${s.doc}" data-tip="${esc(tip)}" style="color:inherit">${inner}</a>` : `<div class="rstep ${s.st}" data-tip="${esc(tip)}">${inner}</div>`;
  }).join('')}</div>`;
}
function roadmapFor(doc) {
  const root = rootOf(doc); const r = roadOf(root); if (!r) return '';
  return `<div class="rh" style="display:flex;gap:10px;align-items:baseline;margin-bottom:6px;flex-wrap:wrap"><b style="font-size:13px">${ROAD_TITLE[root.kind]}</b>${root.id !== doc.id ? `<a href="${docHref(root)}">${esc(root.data.no || root.data.kode || '')}</a>` : ''}<span class="muted" style="font-size:12px;margin-left:auto">${r.done ? 'Seluruh proses selesai' : `Posisi saat ini: <b>${esc(r.at.t)}</b> · ${esc(r.at.dv)}${r.late ? ' · <span class="t-bad">terlambat</span>' : ''}`}</span></div>${roadHtml(r, true)}`;
}
function miniRoad(doc) {
  const root = rootOf(doc); if (!root || (doc.kind !== root.kind)) return '';
  const r = roadOf(root); if (!r) return '';
  return `<span style="display:inline-flex;gap:3px;align-items:center" data-tip="${esc(r.done ? 'Selesai|Seluruh tahap selesai.' : 'Posisi: ' + r.at.t + '|Ditangani ' + r.at.dv + (r.late ? '. Terlambat.' : '.'))}">${r.steps.map(s => `<span class="lamp ${s.st}" style="width:9px;height:9px;box-shadow:none"></span>`).join('')}</span>`;
}

/* ---------- halaman Roadmap ---------- */
const RM = Object.assign({ tab: 'so', unit: '', bc: '', show: 'aktif', q: '' }, lsGet(LSP + 'rm', {}));
function roadmapPage(el) {
  const draw = () => {
    lsSet(LSP + 'rm', RM);
    let roots;
    if (RM.tab === 'so') roots = D.live('so').filter(s => s.data.unit !== 'DPK');
    else if (RM.tab === 'dpk') roots = D.live('so').filter(s => s.data.unit === 'DPK');
    else if (RM.tab === 'bppb') roots = D.live('bppb');
    else if (RM.tab === 'proj') roots = D.all('proj').filter(p => p.data.status !== 'Batal');
    else roots = D.live('kb');
    if (RM.unit) roots = roots.filter(r => (r.data.unit || '') === RM.unit);
    if (RM.bc) roots = roots.filter(r => (r.data.bc || '') === RM.bc);
    if (RM.q) { const q = RM.q.toLowerCase(); roots = roots.filter(r => ((r.data.no || '') + ' ' + (r.data.kode || '') + ' ' + (r.data.nama || '') + ' ' + partyName(r)).toLowerCase().includes(q)); }
    let rows = roots.map(r => ({ r, x: roadOf(r) })).filter(o => o.x);
    if (RM.show === 'aktif') rows = rows.filter(o => !o.x.done);
    if (RM.show === 'late') rows = rows.filter(o => o.x.late);
    if (RM.show === 'selesai') rows = rows.filter(o => o.x.done);
    rows.sort((a, b) => (b.x.late - a.x.late) || (b.r.data.tgl || '').localeCompare(a.r.data.tgl || ''));
    // papan posisi per unit (untuk alur produksi) atau per divisi
    const active = roots.map(r => ({ r, x: roadOf(r) })).filter(o => o.x && !o.x.done);
    const board = RM.tab === 'so' ? `<div class="rboard mb">${UNITS.map(u => boardCard(u, UNIT_NAME[u], active.filter(o => o.r.data.unit === u))).join('')}</div>` : `<div class="rboard mb">${boardCard('Semua', 'posisi per tahap', active)}${divCard(active)}</div>`;
    const lim = rows.slice(0, 150);
    $('#rm-b', el).innerHTML = board + `<div class="card"><div class="ch"><h3>${rows.length} ${RM.tab === 'proj' ? 'proyek' : 'dokumen'}</h3><div class="tools legend"><span><i class="lamp done"></i>Selesai</span><span><i class="lamp now"></i>Sedang berjalan</span><span><i class="lamp late"></i>Terlambat</span><span><i class="lamp off"></i>Belum</span><span><i class="lamp skip"></i>Tidak perlu</span></div></div>
      ${lim.map(o => `<div class="rcard"><div class="rh"><a href="${docHref(o.r)}"><b>${esc(o.r.data.no || o.r.data.kode || '')}</b></a><span>${esc(partyName(o.r) || o.r.data.nama || '')}</span>${o.r.data.unit ? `<span class="tag">${esc(o.r.data.unit)}</span>` : ''}${o.r.data.bc ? `<span class="muted" style="font-size:12px">${esc(o.r.data.bc)}</span>` : ''}<span class="at">${o.x.done ? '<span class="t-ok">Selesai</span>' : `Berhenti di <b>${esc(o.x.at.t)}</b> · ${esc(o.x.at.dv)}${o.x.late ? ' · <span class="t-bad">terlambat</span>' : ''}`}</span></div>${roadHtml(o.x)}</div>`).join('') || '<div class="empty">Tidak ada data sesuai filter.</div>'}
      ${rows.length > 150 ? `<div class="pager">Menampilkan 150 dari ${rows.length}. Persempit dengan filter.</div>` : ''}</div>`;
  };
  const tabs = [['so', 'Produksi basecamp', 'Alur Sales Order unit AMP, CMP, SCP, PCP: SO → DP → WO → bahan → hasil produksi → pengiriman → invoice → pelunasan.'], ['bppb', 'Pengadaan', 'Alur BPPB → PO/SPK → penerimaan/opname → faktur → pengajuan → RPB → LPB → pembayaran.'], ['proj', 'Proyek', 'Alur RAB → RAP → pengadaan → progress → termin → pelunasan.'], ['dpk', 'Sewa alat (DPK)', 'Alur SO → mobilisasi → timesheet → invoice → pelunasan.'], ['kb', 'Kasbon', 'Alur kasbon → penyerahan → pertanggungjawaban.']];
  el.innerHTML = `<div class="ph"><div><h1>Roadmap Proses</h1><p>Posisi setiap transaksi dan divisi yang sedang memegangnya.</p></div></div>
  <div class="fbar"><div class="seg">${tabs.map(t => `<button data-t="${t[0]}" class="${RM.tab === t[0] ? 'on' : ''}" data-tip="${esc(t[1] + '|' + t[2])}">${t[1]}</button>`).join('')}</div>
  <select id="rm-u" data-tip="Unit|Filter unit usaha."><option value="">Semua unit</option>${SEGS.map(u => `<option ${RM.unit === u ? 'selected' : ''}>${u}</option>`).join('')}</select>
  <select id="rm-bc" data-tip="Basecamp|Filter lokasi."><option value="">Semua basecamp</option>${BCS().map(u => `<option ${RM.bc === u ? 'selected' : ''}>${esc(u)}</option>`).join('')}</select>
  <select id="rm-s" data-tip="Tampilkan|Aktif = belum selesai. Terlambat = lampu merah."><option value="aktif" ${RM.show === 'aktif' ? 'selected' : ''}>Sedang berjalan</option><option value="late" ${RM.show === 'late' ? 'selected' : ''}>Terlambat</option><option value="selesai" ${RM.show === 'selesai' ? 'selected' : ''}>Selesai</option><option value="semua" ${RM.show === 'semua' ? 'selected' : ''}>Semua</option></select>
  <input type="search" id="rm-q" placeholder="Cari nomor / customer" value="${esc(RM.q)}" data-tip="Cari|Nomor dokumen, customer, vendor atau proyek."></div><div id="rm-b"></div>`;
  $$('[data-t]', el).forEach(b => b.onclick = () => { RM.tab = b.dataset.t; roadmapPage(el); });
  $('#rm-u', el).onchange = e => { RM.unit = e.target.value; draw(); };
  $('#rm-bc', el).onchange = e => { RM.bc = e.target.value; draw(); };
  $('#rm-s', el).onchange = e => { RM.show = e.target.value; draw(); };
  $('#rm-q', el).oninput = debounce(e => { RM.q = e.target.value; draw(); }, 200);
  draw();
  return draw;
}
function boardCard(code, name, act) {
  const g = {}; act.forEach(o => { const k = o.x.at.t; const x = g[k] || (g[k] = { n: 0, late: 0, dv: o.x.at.dv }); x.n++; if (o.x.late) x.late++; });
  const late = act.filter(o => o.x.late).length;
  return `<div class="card rbu"><h3><span class="lamp ${late ? 'late' : act.length ? 'now' : 'done'}"></span>${esc(code)} <small>${esc(name)}</small></h3>
    <div class="muted" style="font-size:12px;margin-top:2px">${act.length} berjalan${late ? ` · <span class="t-bad">${late} terlambat</span>` : ''}</div>
    <ul class="rbl">${Object.entries(g).map(([k, x]) => `<li data-tip="${esc(k + '|' + x.n + ' dokumen berhenti di tahap ini, ditangani ' + x.dv + (x.late ? ', ' + x.late + ' terlambat' : '') + '.')}"><span class="lamp ${x.late ? 'late' : 'now'}" style="width:11px;height:11px"></span>${esc(k)} <span class="dv">${esc(DIV_SHORT[x.dv] || x.dv)}</span><em>${x.n}</em></li>`).join('') || '<li class="muted">Tidak ada proses berjalan</li>'}</ul></div>`;
}
function divCard(act) {
  const g = {}; act.forEach(o => { const k = o.x.at.dv; const x = g[k] || (g[k] = { n: 0, late: 0 }); x.n++; if (o.x.late) x.late++; });
  return `<div class="card rbu"><h3>Per divisi <small>siapa yang memegang</small></h3><ul class="rbl">${Object.entries(g).sort((a, b) => b[1].n - a[1].n).map(([k, x]) => `<li><span class="lamp ${x.late ? 'late' : 'now'}" style="width:11px;height:11px"></span>${esc(k)}<em>${x.n}</em></li>`).join('') || '<li class="muted">Kosong</li>'}</ul></div>`;
}
/* ringkasan untuk beranda: matriks unit × divisi */
function roadMatrix() {
  const act = D.live('so').map(r => ({ r, x: roadOf(r) })).filter(o => o.x && !o.x.done);
  const divs = ['Marketing', 'PPIC & Pengadaan', 'Produksi', 'Keuangan', 'Peralatan'];
  const rows = SEGS.filter(u => ['AMP', 'CMP', 'SCP', 'PCP', 'DPK'].includes(u)).map(u => {
    const a = act.filter(o => o.r.data.unit === u);
    return `<tr><td><b>${u}</b> <span class="muted">${UNIT_NAME[u]}</span></td>${divs.map(dv => { const x = a.filter(o => o.x.at.dv === dv), l = x.filter(o => o.x.late).length; return `<td class="c" data-tip="${esc(u + ' · ' + dv + '|' + x.length + ' pesanan sedang di ' + dv + (l ? ', ' + l + ' terlambat' : '') + '.')}">${x.length ? `<span style="display:inline-flex;align-items:center;gap:6px"><span class="lamp ${l ? 'late' : 'now'}" style="width:11px;height:11px"></span><b>${x.length}</b></span>` : '<span class="lamp off" style="width:11px;height:11px;display:inline-block"></span>'}</td>`; }).join('')}</tr>`;
  }).join('');
  return `<div class="tw"><table class="t"><thead><tr><th>Unit</th>${divs.map(d => `<th class="c">${d}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table></div>`;
}
