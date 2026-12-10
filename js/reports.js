/* Laporan: akuntansi, penjualan, pembelian, produksi & stok, proyek, aset. Tampil di layar, PDF dan Excel. */
'use strict';
const RF = (() => { // tanggal akhir yang disimpan = "hari ini" saat disimpan → bergeser ke hari ini, supaya dokumen baru tidak tersembunyi
  const o = lsGet(LSP + 'rf', {});
  if (!o.toDay || o.to === o.toDay) o.to = today();
  if (o.from && o.from > o.to) o.from = o.to.slice(0, 4) + '-01-01';
  delete o.toDay; o.q = ''; o.jkind = '';
  return Object.assign({ from: today().slice(0, 4) + '-01-01', to: today(), unit: '', bc: '', proj: '', acc: '111.04', item: '', mode: 'global', cust: '', q: '', jkind: '', memo: '1' }, o);
})();
const saveRF = () => lsSet(LSP + 'rf', Object.assign({}, RF, { q: '', jkind: '', toDay: today() }));
const R = {}; // definisi laporan
const rep = (k, o) => { R[k] = Object.assign({ k, f: ['range', 'unit', 'bc'] }, o); };
const row = (c, o = {}) => Object.assign({ c }, o);
const isPL = a => ['R', 'H', 'X', 'OI', 'OX', 'T'].includes(a.tipe);
const plSign = a => (a.normal === 'C' ? 1 : -1); // kontribusi ke laba
function plCalc(f) {
  const b = balances(f); const g = {};
  COA.filter(a => !a.h && isPL(a)).forEach(a => { const x = b[a.kode]; if (x && Math.abs(x.bal) > 0.004) g[a.kode] = x.bal; });
  return g;
}
const PL_SECT = [['Pendapatan usaha', a => a.tipe === 'R'], ['Harga pokok pendapatan', a => a.tipe === 'H' && a.kode.startsWith('511')], ['Biaya produksi unit', a => a.tipe === 'H' && a.kode.startsWith('521')], ['Beban usaha', a => a.tipe === 'X'], ['Pendapatan lain', a => a.tipe === 'OI'], ['Beban lain', a => a.tipe === 'OX'], ['Pajak penghasilan', a => a.tipe === 'T']];
function plRows(cols) { // cols: [{h, f}] → baris laba rugi multi kolom
  const data = cols.map(c => plCalc(c.f));
  const val = (i, pred) => sum(COA.filter(a => !a.h && pred(a)), a => (data[i][a.kode] || 0) * (['R', 'OI'].includes(a.tipe) ? 1 : 1));
  const rows = [];
  const secTot = PL_SECT.map(([n, p]) => cols.map((_, i) => val(i, p)));
  PL_SECT.forEach(([n, p], si) => {
    const accs = COA.filter(a => !a.h && p(a) && data.some(x => x[a.kode]));
    rows.push(row([n].concat(cols.map(() => '')), { k: 'grp' }));
    accs.forEach(a => rows.push(row([a.kode + ' ' + a.nama].concat(cols.map((_, i) => data[i][a.kode] || 0)), { ind: 1, acc: a.kode })));
    rows.push(row(['Jumlah ' + n.toLowerCase()].concat(secTot[si]), { k: 'sub' }));
    if (si === 2) rows.push(row(['LABA KOTOR'].concat(cols.map((_, i) => secTot[0][i] - secTot[1][i] - secTot[2][i])), { k: 'tot' }));
    if (si === 3) rows.push(row(['LABA USAHA'].concat(cols.map((_, i) => secTot[0][i] - secTot[1][i] - secTot[2][i] - secTot[3][i])), { k: 'tot' }));
    if (si === 5) rows.push(row(['LABA SEBELUM PAJAK'].concat(cols.map((_, i) => secTot[0][i] - secTot[1][i] - secTot[2][i] - secTot[3][i] + secTot[4][i] - secTot[5][i])), { k: 'tot' }));
  });
  rows.push(row(['LABA BERSIH'].concat(cols.map((_, i) => secTot[0][i] - secTot[1][i] - secTot[2][i] - secTot[3][i] + secTot[4][i] - secTot[5][i] - secTot[6][i])), { k: 'tot' }));
  return rows;
}
const ff = f => ({ from: f.from, to: f.to, unit: f.unit, bc: f.bc, proj: f.proj });

/* ===== AKUNTANSI ===== */
rep('lr', {
  t: 'Laba Rugi', grp: 'Akuntansi', f: ['range', 'unit', 'bc', 'proj', 'mode'], tip: 'Laba Rugi|Pendapatan dikurangi harga pokok, biaya produksi, beban usaha, pendapatan/beban lain dan pajak. Mode Per unit menampilkan kolom AMP, CMP, SCP, PCP, DPK, Proyek, HO.',
  run(f) {
    let cols;
    if (f.mode === 'unit') cols = SEGS.map(u => ({ h: u, f: Object.assign(ff(f), { unit: u }) })).concat([{ h: 'Total', f: ff(Object.assign({}, f, { unit: '' })) }]);
    else if (f.mode === 'bulan') { const y = f.to.slice(0, 4); cols = BLS.map((m, i) => { const ym = y + '-' + String(i + 1).padStart(2, '0'); return { h: m, f: Object.assign(ff(f), { from: ym + '-01', to: monthEnd(ym) }) }; }).concat([{ h: 'Total ' + y, f: Object.assign(ff(f), { from: y + '-01-01', to: y + '-12-31' }) }]); }
    else cols = [{ h: 'Jumlah (Rp)', f: ff(f) }];
    return { head: ['Akun'].concat(cols.map(c => c.h)), rows: plRows(cols), orient: cols.length > 3 ? 'l' : 'p' };
  },
});
rep('nrc', {
  t: 'Neraca', grp: 'Akuntansi', f: ['to', 'unit', 'bc'], tip: 'Neraca|Posisi aset, kewajiban dan ekuitas per tanggal. Laba tahun berjalan dihitung dari 1 Januari tahun laporan.',
  run(f) {
    const b = balances({ to: f.to, unit: f.unit, bc: f.bc }), y0 = f.to.slice(0, 4) + '-01-01';
    const plAll = sum(COA.filter(a => !a.h && isPL(a)), a => (b[a.kode] ? b[a.kode].bal : 0) * (['R', 'OI'].includes(a.tipe) ? 1 : -1));
    const bY = balances({ from: y0, to: f.to, unit: f.unit, bc: f.bc });
    const plY = sum(COA.filter(a => !a.h && isPL(a)), a => (bY[a.kode] ? bY[a.kode].bal : 0) * (['R', 'OI'].includes(a.tipe) ? 1 : -1));
    const rows = [], sect = (n, t) => {
      rows.push(row([n, ''], { k: 'grp' }));
      let tot = 0;
      COA.filter(a => a.tipe === t && !a.h).forEach(a => { const v = b[a.kode] ? b[a.kode].bal * (a.normal === (t === 'A' ? 'D' : 'C') ? 1 : -1) : 0; if (Math.abs(v) < 0.5) return; tot += v; rows.push(row([a.kode + ' ' + a.nama, v], { ind: 1, acc: a.kode })); });
      return tot;
    };
    const ta = sect('ASET', 'A'); rows.push(row(['JUMLAH ASET', ta], { k: 'tot' }));
    const tl = sect('KEWAJIBAN', 'L'); rows.push(row(['Jumlah kewajiban', tl], { k: 'sub' }));
    const te = sect('EKUITAS', 'E');
    rows.push(row(['Laba ditahan (akumulasi s.d. tahun lalu)', plAll - plY], { ind: 1 }), row(['Laba tahun berjalan', plY], { ind: 1 }));
    rows.push(row(['Jumlah ekuitas', te + plAll], { k: 'sub' }), row(['JUMLAH KEWAJIBAN DAN EKUITAS', tl + te + plAll], { k: 'tot' }));
    const diff = round(ta - tl - te - plAll);
    return { head: ['Akun', 'Saldo (Rp)'], rows, note: Math.abs(diff) > 1 ? `Neraca tidak seimbang: selisih ${rpx(diff)}. Periksa jurnal yang tidak seimbang di Neraca Saldo.` : 'Neraca seimbang.' };
  },
});
rep('tb', {
  t: 'Neraca Saldo', grp: 'Akuntansi', f: ['range', 'unit', 'bc', 'proj'], tip: 'Neraca Saldo (Trial Balance)|Saldo awal, mutasi debit/kredit dan saldo akhir setiap akun. Total debit harus sama dengan total kredit.',
  run(f) {
    const b0 = balances({ to: addDays(f.from, -1), unit: f.unit, bc: f.bc, proj: f.proj }), m = balances(ff(f));
    const rows = []; let td = 0, tc = 0, ad = 0, ak = 0;
    COA.filter(a => !a.h).forEach(a => {
      const o = b0[a.kode] ? b0[a.kode].d - b0[a.kode].c : 0, x = m[a.kode] || { d: 0, c: 0 }; if (Math.abs(o) < 0.5 && !x.d && !x.c) return;
      const e = o + x.d - x.c; td += x.d; tc += x.c; if (e >= 0) ad += e; else ak -= e;
      rows.push(row([a.kode, a.nama, o >= 0 ? o : 0, o < 0 ? -o : 0, x.d, x.c, e >= 0 ? e : 0, e < 0 ? -e : 0], { acc: a.kode }));
    });
    return { head: ['Kode', 'Akun', 'Awal D', 'Awal K', 'Mutasi D', 'Mutasi K', 'Akhir D', 'Akhir K'], rows, foot: ['', 'Total', '', '', td, tc, ad, ak], orient: 'l', note: Math.abs(td - tc) > 1 ? 'Mutasi tidak seimbang.' : '' };
  },
});
rep('bb', {
  t: 'Buku Besar', grp: 'Akuntansi', f: ['range', 'acc', 'unit', 'bc', 'proj'], tip: 'Buku Besar|Rincian transaksi satu akun dengan saldo berjalan.',
  run(f) {
    const a = COAM[f.acc] || {}, o0 = balances({ to: addDays(f.from, -1), acc: f.acc, unit: f.unit, bc: f.bc, proj: f.proj })[f.acc];
    let s = o0 ? (a.normal === 'C' ? o0.c - o0.d : o0.d - o0.c) : 0;
    const rows = [row(['', '', 'Saldo awal', '', '', '', s], { k: 'sub' })];
    glLines(Object.assign(ff(f), { acc: f.acc })).forEach(({ j, l }) => { s += a.normal === 'C' ? l.c - l.d : l.d - l.c; rows.push(row([fmtD(j.tgl), j.no || '', (l.ket || j.ket || '').slice(0, 80), segOf(l), l.d, l.c, s], { href: `#/d/${j.kind}/${j.id}` })); });
    return { head: ['Tanggal', 'Nomor', 'Keterangan', 'Unit', 'Debit', 'Kredit', 'Saldo'], rows, sub: f.acc + ' ' + (a.nama || ''), orient: 'l' };
  },
});
/* Daftar Jurnal: terbaru di atas, ikut sinkron otomatis. Dokumen aktif yang belum/tidak berjurnal (mis. Sales Order) tampil sebagai memo
   supaya alur administrasi SO → SJ → Invoice → Kas Masuk terlihat utuh di satu daftar. */
const refChain = d => { const out = []; let x = d, n = 0; while (x && x.data.ref && n++ < 4) { x = D.get(x.data.ref); if (x) out.push(x.data.no || ''); } return out; }; // nomor dokumen sumber: CI → INV → SO
const jrHay = (j, ls) => { const d = D.get(j.id); return [j.no, j.ket, DT[j.kind] && DT[j.kind].t, d ? partyName(d) : '', ...(d ? refChain(d) : []), j.by, ...(ls || []).flatMap(l => [l.a, accName(l.a), l.ket])].join(' ').toLowerCase(); };
const qMatch = (hay, q) => !q || q.toLowerCase().split(/\s+/).filter(Boolean).every(w => hay.includes(w));
rep('jr', {
  t: 'Daftar Jurnal', grp: 'Akuntansi', f: ['range', 'unit', 'bc', 'jkind', 'memo', 'q'], tip: 'Daftar Jurnal|Semua jurnal otomatis dari dokumen yang sudah Posting, beserta jurnal umum. Terbaru di atas dan diperbarui otomatis setiap ada dokumen baru. Dokumen yang belum/tidak membentuk jurnal (mis. Sales Order) tampil sebagai memo.',
  run(f) {
    const L = ledger(), inR = t => (!f.from || t >= f.from) && (!f.to || t <= f.to), seg = (u, b) => (!f.unit || u === f.unit) && (!f.bc || b === f.bc);
    const ents = [];
    L.jr.forEach(j => {
      if (!inR(j.tgl || '') || (f.jkind && j.kind !== f.jkind)) return;
      const ls = j.lines.filter(l => seg(segOf(l), l.bc)); if (!ls.length) return;
      if (f.q && !qMatch(jrHay(j, ls), f.q)) return;
      ents.push({ j, ls });
    });
    const errIds = new Set(L.errs.map(e => e.doc.id));
    if (f.memo !== '0') {
      L.memo.forEach(m => { if (inR(m.tgl) && (!f.jkind || m.kind === f.jkind) && seg(m.unit, m.bc) && (!f.q || qMatch(jrHay(m) + ' ' + m.msg.toLowerCase(), f.q))) ents.push({ j: m }); });
      L.errs.forEach(e => { const d = e.doc, m = { id: d.id, kind: d.kind, no: d.data.no, tgl: d.data.tgl || '', ket: d.data.ket || DT[d.kind].t, msg: 'Gagal dijurnal: ' + e.msg, created: d.created || '', at: d.at || '', by: d.by || '', memo: 1, err: 1 }; if (inR(m.tgl) && (!f.jkind || m.kind === f.jkind) && seg(d.data.proj ? 'PRY' : d.data.unit || 'HO', d.data.bc || '') && (!f.q || qMatch(jrHay(m), f.q))) ents.push({ j: m }); });
    }
    ents.sort((a, b) => (b.j.tgl || '').localeCompare(a.j.tgl || '') || (b.j.created || b.j.at || '').localeCompare(a.j.created || a.j.at || '') || (b.j.no || '').localeCompare(a.j.no || ''));
    const rows = []; let td = 0, tc = 0, nj = 0, nm = 0, cut = 0;
    ents.forEach(({ j, ls }) => {
      if (ls) { nj++; ls.forEach(l => { td += l.d; tc += l.c; }); } else nm++;
      if (rows.length >= 4000) { cut++; return; }
      const d = D.get(j.id), x = d ? d.data : {}, r = x.ref && D.get(x.ref), pn = d ? partyName(d) : '';
      const head = DT[j.kind].t + (pn ? ' · ' + pn : '') + (r && r.data.no ? ' · dari ' + r.data.no : '') + (j.ket && j.ket !== DT[j.kind].t ? ' · ' + j.ket.slice(0, 60) : '');
      if (!ls) { rows.push(row([fmtD(j.tgl), j.no || '', head, '', ''], { k: 'sub', href: `#/d/${j.kind}/${j.id}` }), row(['', j.err ? 'GAGAL' : 'MEMO', j.msg, '', ''], { ind: 1, k: j.err ? 'bad' : 'memo', href: `#/d/${j.kind}/${j.id}` })); return; }
      rows.push(row([fmtD(j.tgl), j.no || '', head, '', ''], { k: 'sub', href: `#/d/${j.kind}/${j.id}` }));
      ls.forEach(l => rows.push(row(['', l.a, accName(l.a) + (l.ket ? ' · ' + l.ket : ''), l.d, l.c], { ind: l.c ? 2 : 1 })));
    });
    const notes = [`${nj.toLocaleString('id-ID')} jurnal` + (nm ? ` · ${nm.toLocaleString('id-ID')} dokumen tanpa jurnal (memo)` : '') + ' · terbaru di atas, diperbarui otomatis saat ada dokumen baru.'];
    if (cut) notes.push(`Dipotong 4.000 baris (${cut.toLocaleString('id-ID')} dokumen lama tidak tampil); persempit periode atau gunakan pencarian.`);
    if (errIds.size) notes.push(`${errIds.size} dokumen gagal dijurnal, ditandai GAGAL.`);
    return { head: ['Tanggal', 'Akun', 'Keterangan', 'Debit', 'Kredit'], rows, foot: ['', '', 'Total', td, tc], orient: 'l', note: notes.join(' ') };
  },
});
rep('ak', {
  t: 'Arus Kas', grp: 'Akuntansi', f: ['range', 'unit', 'bc'], tip: 'Arus Kas (metode langsung)|Setiap penerimaan dan pengeluaran kas dikelompokkan menurut akun lawannya ke aktivitas Operasi, Investasi atau Pendanaan. Penyusutan dan revaluasi tidak termasuk karena bukan kas.',
  run(f) {
    const cashSet = new Set(CASH().map(a => a.kode));
    const open = sum(CASH(), a => { const x = balances({ to: addDays(f.from, -1), acc: a.kode, unit: f.unit, bc: f.bc })[a.kode]; return x ? x.d - x.c : 0; });
    const g = { op: {}, inv: {}, fin: {} };
    ledger().jr.filter(j => j.tgl >= f.from && j.tgl <= f.to).forEach(j => {
      const cl = j.lines.filter(l => cashSet.has(l.a) && (!f.unit || segOf(l) === f.unit) && (!f.bc || l.bc === f.bc));
      const net = sum(cl, l => l.d - l.c); if (Math.abs(net) < 0.01) return;
      const all = sum(j.lines.filter(l => cashSet.has(l.a)), l => l.d - l.c); if (Math.abs(all) < 0.01) return;
      const ratio = net / all;
      j.lines.filter(l => !cashSet.has(l.a)).forEach(l => { const a = COAM[l.a] || {}; const cat = ['op', 'inv', 'fin'].includes(a.cf) ? a.cf : 'op'; g[cat][l.a] = (g[cat][l.a] || 0) + (l.c - l.d) * ratio; });
    });
    const rows = [row(['Saldo kas dan setara kas awal periode', open], { k: 'sub' })]; let tot = 0;
    [['op', 'Arus kas dari aktivitas operasi'], ['inv', 'Arus kas dari aktivitas investasi'], ['fin', 'Arus kas dari aktivitas pendanaan']].forEach(([k, n]) => {
      rows.push(row([n, ''], { k: 'grp' }));
      const s = sum(Object.values(g[k]), v => v);
      Object.entries(g[k]).filter(([, v]) => Math.abs(v) > 0.5).sort((a, b) => a[0].localeCompare(b[0])).forEach(([a, v]) => rows.push(row([(v >= 0 ? 'Penerimaan · ' : 'Pengeluaran · ') + a + ' ' + accName(a), v], { ind: 1 })));
      rows.push(row(['Kas bersih ' + n.replace('Arus kas dari ', ''), s], { k: 'sub' })); tot += s;
    });
    rows.push(row(['Kenaikan (penurunan) kas bersih', tot], { k: 'tot' }), row(['Saldo kas dan setara kas akhir periode', open + tot], { k: 'tot' }));
    const close = sum(CASH(), a => { const x = balances({ to: f.to, acc: a.kode, unit: f.unit, bc: f.bc })[a.kode]; return x ? x.d - x.c : 0; });
    return { head: ['Uraian', 'Jumlah (Rp)'], rows, note: Math.abs(close - open - tot) > 2 ? `Selisih dengan saldo kas buku besar ${rpx(close - open - tot)}.` : 'Saldo akhir sesuai buku besar kas.' };
  },
});
rep('kas', {
  t: 'Kas & Bank Harian', grp: 'Keuangan', f: ['range', 'cash', 'unit', 'bc'], tip: 'Kas & Bank Harian|Mutasi satu rekening kas/bank dengan saldo berjalan.',
  run(f) { const r = R.bb.run(Object.assign({}, f, { acc: f.acc && COAM[f.acc] && COAM[f.acc].cf === 'kas' ? f.acc : '111.04' })); r.head = ['Tanggal', 'Nomor', 'Keterangan', 'Unit', 'Masuk', 'Keluar', 'Saldo']; return r; },
});
rep('coa', {
  t: 'Bagan Akun', grp: 'Akuntansi', f: [], tip: 'Bagan Akun|Daftar akun dengan saldo normal dan pemetaan arus kas yang dipakai laporan.',
  run() { return { head: ['Kode', 'Nama akun', 'Kelompok', 'Saldo normal', 'Arus kas'], rows: COA.map(a => row([a.kode, a.nama, TYPE_NAME[a.tipe], a.normal === 'D' ? 'Debit' : 'Kredit', CF_NAME[a.cf] || ''], { k: a.h ? 'sub' : '' })) }; },
});
/* ===== PENJUALAN ===== */
function aging(list, asOf) {
  const B = ['Belum jatuh tempo', '1–30', '31–60', '61–90', '> 90'];
  const rows = [], tot = [0, 0, 0, 0, 0, 0];
  const byP = groupBy(list, x => x.pty || '-');
  Object.entries(byP).sort((a, b) => nameOf(a[0]).localeCompare(nameOf(b[0]))).forEach(([p, xs]) => {
    rows.push(row([nameOf(p) || p, '', '', '', '', '', '', '', ''], { k: 'grp' }));
    xs.forEach(x => { const due = addDays(x.tgl, num(x.top)); const od = daysBetween(due, asOf); const bi = od <= 0 ? 0 : od <= 30 ? 1 : od <= 60 ? 2 : od <= 90 ? 3 : 4; const c = [0, 0, 0, 0, 0]; c[bi] = x.v; c.forEach((v, i) => tot[i] += v); tot[5] += x.v; rows.push(row([x.no, fmtD(x.tgl), fmtD(due), x.v].concat(c), { ind: 1, href: x.href })); });
  });
  return { head: ['Dokumen', 'Tanggal', 'Jatuh tempo', 'Sisa', ...B], rows, foot: ['Total', '', '', tot[5], ...tot.slice(0, 5)], orient: 'l' };
}
rep('ar', {
  t: 'Umur Piutang', grp: 'Penjualan', f: ['to', 'unit', 'bc'], tip: 'Umur Piutang|Sisa tagihan per invoice dikelompokkan menurut lama lewat jatuh tempo.',
  run(f) {
    const list = [];
    ['si', 'ip'].forEach(k => D.live(k).filter(x => x.data.st === 'posted' && x.data.tgl <= f.to && (!f.unit || (k === 'ip' ? 'PRY' : x.data.unit) === f.unit) && (!f.bc || x.data.bc === f.bc)).forEach(x => {
      const r = ledger().ar[x.id]; if (!r) return; const v = r.deb - sum(r.tx.filter(t => t.tgl <= f.to), t => t.c); if (v > 0.5) list.push({ pty: x.data.cust, no: x.data.no, tgl: x.data.tgl, top: x.data.top, v, href: docHref(x) });
    }));
    return aging(list, f.to);
  },
});
rep('ap', {
  t: 'Umur Hutang', grp: 'Pembelian', f: ['to', 'unit', 'bc'], tip: 'Umur Hutang|Sisa hutang per faktur/tagihan vendor menurut lama lewat jatuh tempo.',
  run(f) {
    const list = [];
    PAYK.forEach(k => D.live(k).filter(x => x.data.st === 'posted' && x.data.tgl <= f.to && (!f.unit || x.data.unit === f.unit) && (!f.bc || x.data.bc === f.bc)).forEach(x => {
      let v = 0; Object.values(ledger().ap).forEach(r => { if (r.ref === x.id && !/^117/.test(r.a)) v += sum(r.tx.filter(t => t.tgl <= f.to), t => t.c - t.d); });
      if (v > 0.5) list.push({ pty: x.data.vend || x.data.emp || x.data.penerima || 'Karyawan', no: x.data.no, tgl: x.data.tgl, top: x.data.top, v, href: docHref(x) });
    }));
    return aging(list, f.to);
  },
});
rep('sorek', {
  t: 'Monitoring Sales Order', grp: 'Penjualan', f: ['range', 'unit', 'bc'], tip: 'SO – Pengiriman – Invoice – Pelunasan|Status setiap Sales Order beserta posisi prosesnya.',
  run(f) {
    const rows = D.live('so').filter(s => s.data.tgl >= f.from && s.data.tgl <= f.to && (!f.unit || s.data.unit === f.unit) && (!f.bc || s.data.bc === f.bc)).sort((a, b) => a.data.tgl.localeCompare(b.data.tgl)).map(s => {
      const qo = sum(s.data.lines || [], l => num(l.qty)), qk = sum(kidsOf(s.id, ['sj']).filter(x => x.data.st === 'posted').flatMap(x => x.data.lines || []), l => num(l.qty));
      const inv = kidsOf(s.id, ['si']).filter(x => x.data.st === 'posted'), ti = sum(inv, x => totals(x.data).gross - 0), op = sum(inv, x => openAR(x.id)), r = roadOf(s);
      return row([s.data.no, fmtD(s.data.tgl), partyName(s), s.data.unit, totals(s.data).gross, fmtQ(qo), fmtQ(qk), ti, ti - op, r && r.at ? r.at.t + ' · ' + r.at.dv : 'Selesai'], { href: docHref(s) });
    });
    return { head: ['Nomor', 'Tanggal', 'Customer', 'Unit', 'Nilai SO', 'Qty order', 'Qty kirim', 'Ditagih', 'Diterima', 'Posisi'], rows, orient: 'l', foot: ['Total', '', '', '', sum(rows, r => r.c[4]), '', '', sum(rows, r => r.c[7]), sum(rows, r => r.c[8]), ''] };
  },
});
rep('jual', {
  t: 'Rekap Penjualan', grp: 'Penjualan', f: ['range', 'unit', 'bc', 'mode2'], tip: 'Rekap Penjualan|Penjualan dari invoice yang sudah Posting, per customer, per produk atau per unit.',
  run(f) {
    const ls = D.live('si').filter(x => x.data.st === 'posted' && x.data.tgl >= f.from && x.data.tgl <= f.to && (!f.unit || x.data.unit === f.unit) && (!f.bc || x.data.bc === f.bc)).flatMap(x => (x.data.lines || []).map(l => ({ x, l })));
    const key = f.mode === 'produk' ? o => (itemOf(o.l.item) || {}).nama || '-' : f.mode === 'unit' ? o => o.x.data.unit : o => partyName(o.x);
    const g = groupBy(ls, key);
    const rows = Object.entries(g).map(([k, a]) => row([k, a.length, fmtQ(sum(a, o => num(o.l.qty))), sum(a, o => num(o.l.qty) * num(o.l.harga))])).sort((a, b) => b.c[3] - a.c[3]);
    return { head: [f.mode === 'produk' ? 'Produk' : f.mode === 'unit' ? 'Unit' : 'Customer', 'Baris', 'Volume', 'Penjualan (DPP)'], rows, foot: ['Total', '', '', sum(rows, r => r.c[3])] };
  },
});
rep('sph', {
  t: 'Penawaran & Konversi', grp: 'Penjualan', f: ['range', 'unit'], tip: 'Penawaran & Konversi|Daftar SPH, peluang dan apakah sudah menjadi Sales Order.',
  run(f) {
    const rows = D.live('sph').filter(x => x.data.tgl >= f.from && x.data.tgl <= f.to && (!f.unit || x.data.unit === f.unit)).map(x => { const so = kidsOf(x.id, ['so'])[0]; return row([x.data.no, fmtD(x.data.tgl), partyName(x), x.data.unit, totals(x.data).sub, (x.data.peluang || 0) + '%', so ? 'Menang · ' + so.data.no : x.data.hasil || 'Proses'], { href: docHref(x) }); });
    const won = rows.filter(r => String(r.c[6]).startsWith('Menang'));
    return { head: ['Nomor', 'Tanggal', 'Customer', 'Unit', 'Nilai', 'Peluang', 'Hasil'], rows, foot: ['Total', '', `${rows.length} SPH`, '', sum(rows, r => r.c[4]), '', `Konversi ${rows.length ? fmtN(won.length / rows.length * 100, 1) : 0}%`] };
  },
});
/* ===== PEMBELIAN ===== */
rep('mon', {
  t: 'Monitoring BPPB – PO – Bayar', grp: 'Pembelian', f: ['range', 'unit', 'bc'], tip: 'Monitoring Pengadaan|Setiap BPPB dengan PO/SPK, penerimaan, faktur, pembayaran dan posisi prosesnya. Pengganti laporan "BPPB, PO, CO" di Graylite.',
  run(f) {
    const rows = D.live('bppb').filter(b => b.data.tgl >= f.from && b.data.tgl <= f.to && (!f.unit || b.data.unit === f.unit) && (!f.bc || b.data.bc === f.bc)).sort((a, b) => a.data.tgl.localeCompare(b.data.tgl)).map(b => {
      const o = kidsOf(b.id, ['po', 'spk']), r = roadBPPB(b);
      return row([b.data.no, fmtD(b.data.tgl), b.data.unit, b.data.buaso || '', (b.data.lines || []).map(l => (itemOf(l.item) || {}).nama || l.uraian || '').filter(Boolean).slice(0, 2).join(', '), totals(b.data).sub, o.map(x => x.data.no).join(', '), sum(o, x => totals(x.data).gross), r.done ? 'Selesai' : r.at.t + ' · ' + r.at.dv + (r.late ? ' (terlambat)' : '')], { href: docHref(b) });
    });
    return { head: ['BPPB', 'Tanggal', 'Unit', 'Jenis', 'Barang/jasa', 'Estimasi', 'PO / SPK', 'Nilai order', 'Posisi'], rows, orient: 'l' };
  },
});
rep('grni', {
  t: 'Penerimaan Belum Difaktur', grp: 'Pembelian', f: ['to', 'unit', 'bc'], tip: 'Penerimaan Belum Difaktur|Saldo Hutang Belum Difaktur (211.51) per penerimaan barang/opname. Harus nol setelah semua faktur vendor dicatat.',
  run(f) {
    const rows = ['rcv', 'ops'].flatMap(k => D.live(k)).filter(x => x.data.st === 'posted' && x.data.tgl <= f.to && (!f.unit || x.data.unit === f.unit)).map(x => { const r = Object.values(ledger().ap).find(a => a.ref === x.id && a.a === '211.51'); const v = r ? r.kre - r.deb : 0; return v > 0.5 ? row([x.data.no, fmtD(x.data.tgl), partyName(x), x.data.unit, v, daysBetween(x.data.tgl, f.to) + ' hari'], { href: docHref(x) }) : null; }).filter(Boolean);
    return { head: ['Dokumen', 'Tanggal', 'Vendor', 'Unit', 'Nilai', 'Umur'], rows, foot: ['Total', '', '', '', sum(rows, r => r.c[4]), ''] };
  },
});
rep('harga', {
  t: 'Riwayat Harga Pembelian', grp: 'Pembelian', f: ['range', 'item'], tip: 'Riwayat Harga|Harga per item dari PO dan SPK, untuk pembanding vendor.',
  run(f) {
    const rows = ['po', 'spk'].flatMap(k => D.live(k)).filter(x => x.data.tgl >= f.from && x.data.tgl <= f.to).flatMap(x => (x.data.lines || []).filter(l => !f.item || l.item === f.item).map(l => row([(itemOf(l.item) || {}).nama || '', fmtD(x.data.tgl), x.data.no, partyName(x), fmtQ(l.qty), l.sat || '', num(l.harga)], { href: docHref(x) }))).sort((a, b) => a.c[0].localeCompare(b.c[0]));
    return { head: ['Item', 'Tanggal', 'PO/SPK', 'Vendor', 'Qty', 'Satuan', 'Harga'], rows };
  },
});
rep('ppn', {
  t: 'Rekap PPN', grp: 'Akuntansi', f: ['range'], tip: 'Rekap PPN|PPN Masukan (118.06) dan PPN Keluaran (214.06) per bulan, dengan PPN kurang/lebih bayar.',
  run(f) {
    const m = {}; glLines(ff(f)).forEach(({ j, l }) => { if (l.a !== '118.06' && l.a !== '214.06') return; const k = j.tgl.slice(0, 7); const x = m[k] || (m[k] = [0, 0]); if (l.a === '214.06') x[0] += l.c - l.d; else x[1] += l.d - l.c; });
    const rows = Object.keys(m).sort().map(k => row([fmtM(k), m[k][0], m[k][1], m[k][0] - m[k][1]]));
    return { head: ['Masa', 'PPN Keluaran', 'PPN Masukan', 'Kurang (lebih) bayar'], rows, foot: ['Total', sum(rows, r => r.c[1]), sum(rows, r => r.c[2]), sum(rows, r => r.c[3])] };
  },
});
rep('pgjrek', {
  t: 'Rekap Pengajuan Pembayaran', grp: 'Keuangan', f: ['range'], tip: 'Rekap Pengajuan|Status setiap pengajuan: Pengajuan, Rencana Bayar, LPB dan pembayarannya.',
  run(f) {
    const rows = D.live('pgj').filter(p => p.data.tgl >= f.from && p.data.tgl <= f.to).flatMap(p => (p.data.lines || []).map(l => { const co = kidsOf(p.id, ['co']).find(c => c.data.st === 'posted'); return row([p.data.no, fmtD(p.data.tgl), fmtD(p.data.bayar), payLabel(l.ref), l.pty || '', num(l.jumlah), p.data.st === 'disetujui' ? 'LPB disetujui' : ST_LABEL[p.data.st], co ? co.data.no : ''], { href: docHref(p) }); }));
    return { head: ['Pengajuan', 'Tanggal', 'Rencana bayar', 'Dokumen', 'Penerima', 'Jumlah', 'Status', 'Kas keluar'], rows, foot: ['Total', '', '', '', '', sum(rows, r => r.c[5]), '', ''], orient: 'l' };
  },
});
/* ===== PRODUKSI & STOK ===== */
rep('prod', {
  t: 'Hasil Produksi', grp: 'Produksi & Stok', f: ['range', 'unit', 'bc'], tip: 'Hasil Produksi|Volume hasil produksi per unit, produk dan bulan.',
  run(f) {
    const ps = D.live('pr').filter(p => p.data.st === 'posted' && p.data.tgl >= f.from && p.data.tgl <= f.to && (!f.unit || p.data.unit === f.unit) && (!f.bc || p.data.bc === f.bc));
    const g = groupBy(ps, p => p.data.unit + '|' + p.data.bc + '|' + p.data.produk + '|' + p.data.tgl.slice(0, 7));
    const rows = Object.entries(g).sort().map(([k, a]) => { const [u, b, it, m] = k.split('|'); return row([fmtM(m), u, b, (itemOf(it) || {}).nama || '', a.length, fmtQ(sum(a, p => num(p.data.qty))), (itemOf(it) || {}).sat || '', fmtQ(sum(a, p => num(p.data.rit)))]); });
    return { head: ['Bulan', 'Unit', 'Basecamp', 'Produk', 'Hari/laporan', 'Volume', 'Satuan', 'Ritase'], rows };
  },
});
rep('stok', {
  t: 'Posisi Stok', grp: 'Produksi & Stok', f: ['unit', 'bc'], tip: 'Posisi Stok|Saldo kuantitas dan nilai persediaan per item dan gudang (rata-rata tertimbang). Ditandai bila di bawah stok minimum atau minus.',
  run(f) {
    const st = ledger().stock, rows = [];
    Object.entries(st).forEach(([k, s]) => { const [it, wh] = k.split('|'); const x = itemOf(it); if (!x) return; if (f.bc && !wh.startsWith(f.bc)) return; if (f.unit && !wh.endsWith('/ ' + f.unit)) return; if (Math.abs(s.q) < 1e-6 && Math.abs(s.v) < 0.5) return; rows.push(row([wh, x.kode || '', x.nama, x.kat || '', fmtQ(s.q), x.sat, s.q > 0 ? s.v / s.q : 0, s.v, s.q < 0 ? 'Minus' : num(x.min) && s.q < num(x.min) ? 'Di bawah minimum' : ''], { href: '#/r/kartu?item=' + it })); });
    rows.sort((a, b) => a.c[0].localeCompare(b.c[0]) || a.c[2].localeCompare(b.c[2]));
    return { head: ['Gudang', 'Kode', 'Item', 'Kategori', 'Saldo', 'Satuan', 'Harga rata-rata', 'Nilai', 'Catatan'], rows, foot: ['Total', '', '', '', '', '', '', sum(rows, r => r.c[7]), ''], orient: 'l' };
  },
});
rep('kartu', {
  t: 'Kartu Stok', grp: 'Produksi & Stok', f: ['range', 'item', 'bc'], tip: 'Kartu Stok|Mutasi masuk/keluar satu item per gudang dengan saldo berjalan.',
  run(f) {
    const mv = ledger().moves.filter(m => m.item === f.item && (!f.bc || m.wh.startsWith(f.bc)));
    const rows = []; const g = groupBy(mv, m => m.wh);
    Object.entries(g).forEach(([wh, a]) => {
      let q = sum(a.filter(m => m.tgl < f.from), m => m.q), v = sum(a.filter(m => m.tgl < f.from), m => m.v);
      rows.push(row([wh, '', 'Saldo awal', '', '', fmtQ(q), v], { k: 'grp' }));
      a.filter(m => m.tgl >= f.from && m.tgl <= f.to).forEach(m => { q += m.q; v += m.v; rows.push(row([fmtD(m.tgl), m.no || '', DT[m.kind].t, m.q > 0 ? fmtQ(m.q) : '', m.q < 0 ? fmtQ(-m.q) : '', fmtQ(q), v], { href: `#/d/${m.kind}/${m.doc}` })); });
    });
    return { head: ['Tanggal', 'Nomor', 'Transaksi', 'Masuk', 'Keluar', 'Saldo', 'Nilai'], rows, sub: (itemOf(f.item) || {}).nama || 'Pilih item' };
  },
});
rep('mutasi', {
  t: 'Mutasi Persediaan', grp: 'Produksi & Stok', f: ['range', 'bc', 'unit'], tip: 'Mutasi Persediaan|Saldo awal, masuk, keluar dan saldo akhir (kuantitas dan nilai) per item per gudang.',
  run(f) {
    const g = {}; ledger().moves.forEach(m => { if (m.tgl > f.to) return; if (f.bc && !m.wh.startsWith(f.bc)) return; if (f.unit && !m.wh.endsWith('/ ' + f.unit)) return; const k = m.item + '|' + m.wh; const x = g[k] || (g[k] = [0, 0, 0, 0, 0, 0, 0, 0]); if (m.tgl < f.from) { x[0] += m.q; x[1] += m.v; } else if (m.q > 0) { x[2] += m.q; x[3] += m.v; } else { x[4] -= m.q; x[5] -= m.v; } });
    const rows = Object.entries(g).map(([k, x]) => { const [it, wh] = k.split('|'); const i = itemOf(it) || {}; return row([wh, i.nama || '', i.sat || '', fmtQ(x[0]), x[1], fmtQ(x[2]), x[3], fmtQ(x[4]), x[5], fmtQ(x[0] + x[2] - x[4]), x[1] + x[3] - x[5]]); }).sort((a, b) => a.c[0].localeCompare(b.c[0]));
    return { head: ['Gudang', 'Item', 'Sat', 'Awal', 'Nilai awal', 'Masuk', 'Nilai masuk', 'Keluar', 'Nilai keluar', 'Akhir', 'Nilai akhir'], rows, orient: 'l', foot: ['Total', '', '', '', sum(rows, r => r.c[4]), '', sum(rows, r => r.c[6]), '', sum(rows, r => r.c[8]), '', sum(rows, r => r.c[10])] };
  },
});
/* ===== PROYEK ===== */
rep('mproj', {
  t: 'Monitoring Proyek', grp: 'Proyek', f: ['to'], tip: 'Monitoring Proyek|Nilai kontrak, anggaran RAP, biaya riil, progress, tagihan, penerimaan dan laba per proyek.',
  run(f) {
    const rows = D.all('proj').map(p => {
      const rap = sum(D.live('rap').filter(r => r.data.proj === p.id && okSt(r)), r => totals(r.data).sub);
      const b = balances({ proj: p.id, to: f.to }), cost = (b['116.05'] ? b['116.05'].d : 0), rev = b['411.01'] ? b['411.01'].bal : 0, hpp = b['511.01'] ? b['511.01'].bal : 0;
      const prog = Math.max(0, ...D.live('opn').filter(o => o.data.proj === p.id && o.data.st === 'posted' && o.data.tgl <= f.to).map(o => num(o.data.progres)));
      const ips = D.live('ip').filter(x => x.data.proj === p.id && x.data.st === 'posted' && x.data.tgl <= f.to), tg = sum(ips, x => totals(x.data, { amt: l => num(l.jumlah) }).gross), op = sum(ips, x => openAR(x.id));
      return row([p.data.kode, p.data.nama, p.data.status || '', num(p.data.nilai), rap, cost, rap ? fmtN(cost / rap * 100, 1) + '%' : '', fmtN(prog, 1) + '%', tg, tg - op, rev - hpp], { href: docHref(p) });
    });
    return { head: ['Kode', 'Proyek', 'Status', 'Kontrak', 'RAP', 'Biaya riil', 'Serapan RAP', 'Progress', 'Ditagih', 'Diterima', 'Laba diakui'], rows, orient: 'l' };
  },
});
rep('lrp', {
  t: 'Laba Rugi per Proyek', grp: 'Proyek', f: ['range', 'proj'], tip: 'Laba Rugi Proyek|Pendapatan, harga pokok dan laba satu proyek, atau semua proyek bila tidak dipilih.',
  run(f) {
    const ps = f.proj ? [D.get(f.proj)].filter(Boolean) : D.all('proj');
    return { head: ['Akun'].concat(ps.map(p => p.data.kode)), rows: plRows(ps.map(p => ({ h: p.data.kode, f: { from: f.from, to: f.to, proj: p.id } }))), orient: ps.length > 3 ? 'l' : 'p' };
  },
});
/* ===== ASET ===== */
rep('aset', {
  t: 'Daftar Aset Tetap', grp: 'Aset', f: ['to'], tip: 'Daftar Aset Tetap|Harga perolehan, akumulasi penyusutan dan nilai buku per tanggal.',
  run(f) {
    const ym = f.to.slice(0, 7);
    const rows = D.all('aset').filter(a => !['Terjual', 'Dihapus'].includes(a.data.status)).map(a => {
      const x = a.data, g = GRUP_ACC[x.grup] || [], hp = num(x.hp), life = num(x.umur) * 12;
      const start = x.akPer && x.akPer > (x.tgl || '') ? x.akPer : x.tgl; let ak = x.akPer && x.akPer > (x.tgl || '') ? num(x.akAwal) : 0;
      if (start && life && g[1]) { const [ys, ms] = start.split('-').map(Number), [ye, me] = ym.split('-').map(Number); const el = Math.max(0, (ye - ys) * 12 + (me - ms)); ak = Math.min(hp, ak + hp / life * el); }
      return row([x.kode, x.nama, x.grup || '', x.nopol || '', fmtD(x.tgl), hp, ak, hp - ak, x.unit || '', x.kondisi || ''], { href: docHref(a) });
    }).sort((a, b) => String(a.c[2]).localeCompare(b.c[2]) || String(a.c[0]).localeCompare(b.c[0]));
    return { head: ['Kode', 'Aset', 'Kelompok', 'No. polisi', 'Perolehan', 'Harga perolehan', 'Akumulasi', 'Nilai buku', 'Unit', 'Kondisi'], rows, orient: 'l', foot: ['Total', '', '', '', '', sum(rows, r => r.c[5]), sum(rows, r => r.c[6]), sum(rows, r => r.c[7]), '', ''] };
  },
});

/* ---------- halaman laporan ---------- */
function reportIndex(el) {
  const g = groupBy(Object.values(R), r => r.grp);
  el.innerHTML = `<div class="ph"><div><h1>Laporan</h1><p>Semua laporan dibaca dari jurnal otomatis dokumen yang sudah Posting.</p></div></div>
  <div class="grid g3">${Object.entries(g).map(([n, rs]) => `<div class="card"><div class="ch"><h3>${esc(n)}</h3></div><div class="cb" style="display:flex;flex-direction:column;gap:2px">${rs.map(r => `<a href="#/r/${r.k}" data-tip="${esc(r.tip || r.t)}" style="padding:5px 0">${esc(r.t)}</a>`).join('')}</div></div>`).join('')}</div>`;
}
function reportView(k, el, q) {
  const r = R[k]; if (!r) { el.innerHTML = '<div class="empty">Laporan tidak ditemukan.</div>'; return; }
  if (q.item) RF.item = q.item;
  if (q.acc) RF.acc = q.acc;
  const fl = r.f;
  const fh = [];
  if (fl.includes('range')) fh.push(`<input type="date" id="rf-from" value="${RF.from}" data-tip="Dari tanggal|Awal periode laporan."><input type="date" id="rf-to" value="${RF.to}" data-tip="Sampai tanggal|Akhir periode laporan."><select id="rf-q" data-tip="Periode cepat|Pilih periode yang sering dipakai."><option value="">Periode cepat</option><option value="m">Bulan ini</option><option value="pm">Bulan lalu</option><option value="y">Tahun ini</option><option value="py">Tahun lalu</option><option value="all">Semua</option></select>`);
  if (fl.includes('to')) fh.push(`<input type="date" id="rf-to" value="${RF.to}" data-tip="Per tanggal|Posisi saldo per tanggal ini.">`);
  if (fl.includes('unit')) fh.push(`<select id="rf-unit" data-tip="Unit usaha|Kosong = konsolidasi semua unit."><option value="">Semua unit</option>${SEGS.map(u => `<option ${RF.unit === u ? 'selected' : ''}>${u}</option>`).join('')}</select>`);
  if (fl.includes('bc')) fh.push(`<select id="rf-bc" data-tip="Basecamp|Kosong = semua lokasi."><option value="">Semua basecamp</option>${BCS().map(u => `<option ${RF.bc === u ? 'selected' : ''}>${esc(u)}</option>`).join('')}</select>`);
  if (fl.includes('proj')) fh.push(`<select id="rf-proj" data-tip="Proyek|Filter satu proyek."><option value="">Semua proyek</option>${D.all('proj').map(p => `<option value="${p.id}" ${RF.proj === p.id ? 'selected' : ''}>${esc(p.data.kode + ' ' + p.data.nama)}</option>`).join('')}</select>`);
  if (fl.includes('acc')) fh.push(`<select id="rf-acc" data-tip="Akun|Akun yang ditampilkan.">${accOpts(RF.acc)}</select>`);
  if (fl.includes('cash')) fh.push(`<select id="rf-acc" data-tip="Kas/bank|Rekening yang ditampilkan.">${CASH().map(a => `<option value="${a.kode}" ${RF.acc === a.kode ? 'selected' : ''}>${a.kode} ${esc(a.nama)}</option>`).join('')}</select>`);
  if (fl.includes('item')) fh.push(`<select id="rf-item" data-tip="Item|Barang yang ditampilkan."><option value="">Pilih item</option>${optsOf('item', RF.item, null, false)}</select>`);
  if (fl.includes('mode')) fh.push(`<div class="seg">${[['global', 'Total', 'Satu kolom total'], ['unit', 'Per unit', 'Kolom AMP, CMP, SCP, PCP, DPK, Proyek, HO'], ['bulan', 'Per bulan', 'Kolom Januari–Desember tahun laporan']].map(m => `<button data-m="${m[0]}" class="${RF.mode === m[0] ? 'on' : ''}" data-tip="${esc(m[1] + '|' + m[2])}">${m[1]}</button>`).join('')}</div>`);
  if (fl.includes('jkind')) { const ks = Object.keys(DT).filter(k => DT[k].jr || ['so', 'sph', 'po', 'spk', 'wo', 'bppb', 'pgj'].includes(k)).sort((a, b) => DT[a].t.localeCompare(DT[b].t)); fh.push(`<select id="rf-jkind" data-tip="Jenis dokumen|Tampilkan satu jenis dokumen saja."><option value="">Semua dokumen</option>${ks.map(k => `<option value="${k}" ${RF.jkind === k ? 'selected' : ''}>${esc(DT[k].t)}</option>`).join('')}</select>`); }
  if (fl.includes('memo')) fh.push(`<label class="chk" data-tip="Dokumen tanpa jurnal|Tampilkan juga dokumen yang belum/tidak membentuk jurnal: Sales Order, PO, dokumen menunggu Posting, Surat Jalan bernilai Rp0."><input type="checkbox" id="rf-memo" ${RF.memo !== '0' ? 'checked' : ''}> Termasuk dokumen tanpa jurnal</label>`);
  if (fl.includes('q')) fh.push(`<input type="search" id="rf-qs" placeholder="Cari nomor, customer, akun, keterangan" value="${esc(RF.q || '')}" style="min-width:240px" data-tip="Cari di jurnal|Nomor dokumen (mis. SO/AMP/2612/0001 juga menemukan SJ/Invoice/Kas Masuk turunannya), nama customer/vendor, kode/nama akun, keterangan, pembuat. Beberapa kata = semua harus cocok.">`);
  if (fl.includes('mode2')) fh.push(`<div class="seg">${[['cust', 'Customer'], ['produk', 'Produk'], ['unit', 'Unit']].map(m => `<button data-m="${m[0]}" class="${(RF.mode === m[0] || (m[0] === 'cust' && !['produk', 'unit'].includes(RF.mode))) ? 'on' : ''}">${m[1]}</button>`).join('')}</div>`);
  el.innerHTML = `<div class="ph"><div><a href="#/r" class="muted" style="font-size:12px">Laporan</a><h1 data-tip="${esc(r.tip || '')}">${esc(r.t)}</h1></div><div class="tools"><button class="btn" id="rf-pdf" data-tip="PDF|Unduh laporan dengan kop perusahaan.">${ic('print')}PDF</button><button class="btn" id="rf-xls" data-tip="Excel|Unduh data laporan.">${ic('dl')}Excel</button></div></div>
    <div class="fbar">${fh.join('')}</div><div id="rf-out"></div>`;
  let last = null;
  const run = () => {
    saveRF();
    let res; try { res = r.run(Object.assign({}, RF, { mode: fl.includes('mode2') && !['produk', 'unit', 'cust'].includes(RF.mode) ? 'cust' : RF.mode })); } catch (e) { console.error(e); $('#rf-out', el).innerHTML = `<div class="err">Gagal menyusun laporan: ${esc(e.message)}</div>`; return; }
    last = res;
    const isNum = v => typeof v === 'number';
    const cell = (v, i) => isNum(v) ? `<td class="num">${rp(v)}</td>` : `<td class="${i === 0 ? '' : ''}">${esc(v)}</td>`;
    $('#rf-out', el).innerHTML = `${res.note ? `<div class="${/tidak|Selisih|Dipotong/.test(res.note) ? 'warn' : 'info'}">${esc(res.note)}</div>` : ''}<div class="tw"><table class="t"><thead><tr>${res.head.map((h, i) => `<th class="${i && res.rows.some(x => isNum(x.c[i])) ? 'num' : ''}">${esc(h)}</th>`).join('')}</tr></thead><tbody>
    ${res.rows.map(x => `<tr class="${x.k || ''} ${x.href || x.acc ? 'lk' : ''}" ${x.href ? `data-href="${x.href}"` : x.acc ? `data-acc="${x.acc}"` : ''}>${x.c.map((v, i) => i === 0 && x.ind ? `<td class="ind${x.ind}">${esc(v)}</td>` : cell(v, i)).join('')}</tr>`).join('') || `<tr><td colspan="${res.head.length}" class="empty">Tidak ada data pada periode ini.</td></tr>`}</tbody>
    ${res.foot ? `<tfoot><tr>${res.foot.map((v, i) => cell(v, i)).join('')}</tr></tfoot>` : ''}</table></div>`;
    $$('tr[data-href]', el).forEach(t => t.onclick = () => location.hash = t.dataset.href);
    $$('tr[data-acc]', el).forEach(t => t.onclick = () => { RF.acc = t.dataset.acc; location.hash = '#/r/bb'; });
  };
  const bind = (id, k) => { const x = $(id, el); if (x) x.onchange = () => { RF[k] = x.value; run(); }; };
  bind('#rf-jkind', 'jkind');
  const mc = $('#rf-memo', el); if (mc) mc.onchange = () => { RF.memo = mc.checked ? '1' : '0'; run(); };
  const qs = $('#rf-qs', el); if (qs) qs.oninput = debounce(() => { RF.q = qs.value.trim(); run(); }, 250);
  bind('#rf-from', 'from'); bind('#rf-to', 'to'); bind('#rf-unit', 'unit'); bind('#rf-bc', 'bc'); bind('#rf-proj', 'proj'); bind('#rf-acc', 'acc'); bind('#rf-item', 'item');
  const qp = $('#rf-q', el); if (qp) qp.onchange = () => { const t = today(), y = +t.slice(0, 4), m = t.slice(0, 7); const pm = new Date(y, +t.slice(5, 7) - 2, 1); const pms = pm.getFullYear() + '-' + String(pm.getMonth() + 1).padStart(2, '0'); ({ m: () => { RF.from = m + '-01'; RF.to = t; }, pm: () => { RF.from = pms + '-01'; RF.to = monthEnd(pms); }, y: () => { RF.from = y + '-01-01'; RF.to = t; }, py: () => { RF.from = (y - 1) + '-01-01'; RF.to = (y - 1) + '-12-31'; }, all: () => { RF.from = '2000-01-01'; RF.to = t; } })[qp.value](); $('#rf-from', el).value = RF.from; $('#rf-to', el).value = RF.to; qp.value = ''; run(); };
  $$('[data-m]', el).forEach(b => b.onclick = () => { RF.mode = b.dataset.m; $$('[data-m]', el).forEach(x => x.classList.toggle('on', x === b)); run(); });
  const sub = () => [fl.includes('range') ? `Periode ${fmtDL(RF.from)} s.d. ${fmtDL(RF.to)}` : fl.includes('to') ? `Per ${fmtDL(RF.to)}` : '', [RF.unit && fl.includes('unit') ? 'Unit ' + RF.unit : '', RF.bc && fl.includes('bc') ? RF.bc : '', last && last.sub].filter(Boolean).join(' · ')];
  $('#rf-pdf', el).onclick = () => { if (!last) return; const fmt = v => typeof v === 'number' ? rp(v) : String(v ?? ''); const cs = {}; last.head.forEach((h, i) => { if (i && last.rows.some(x => typeof x.c[i] === 'number')) cs[i] = { halign: 'right' }; }); pdfReport({ title: r.t.toUpperCase(), sub: sub(), head: last.head, body: last.rows.map(x => x.c.map((v, i) => (i === 0 && x.ind ? '   '.repeat(x.ind) : '') + fmt(v))), foot: last.foot && last.foot.map(fmt), orient: last.orient || 'p', colStyles: cs, file: r.t + ' ' + RF.to }); };
  $('#rf-xls', el).onclick = () => { if (!last) return; xlsxExport(r.t, [{ name: r.t, rows: [[r.t], sub()].concat([last.head], last.rows.map(x => x.c), last.foot ? [last.foot] : []) }]); };
  run();
  return run;
}
