/* Bagan akun (COA) dan mesin buku besar.
   Perbaikan dari COA Graylite: arus kas dipetakan ke Operasi/Investasi/Pendanaan, pos non-kas keluar dari arus kas,
   saldo normal cadangan piutang = Kredit, kas dibatasi dipisah, akun sewa & biaya produksi unit ditambahkan,
   penyesuaian saldo awal dipindah ke ekuitas tersendiri, satu pola penomoran 3 digit induk + 2 digit rinci. */
'use strict';
// [kode, nama, tipe, normal, arus kas]  tipe: A aset, L kewajiban, E ekuitas, R pendapatan, H harga pokok, X beban usaha, OI pendapatan lain, OX beban lain, T pajak
// arus kas: kas = kas & setara kas, op = operasi, inv = investasi, fin = pendanaan, non = non-kas
const COA_BASE = [
  ['1', 'ASET', 'A', 'D', '', 1], ['11', 'Aset Lancar', 'A', 'D', '', 1],
  ['111', 'Kas dan Setara Kas', 'A', 'D', 'kas', 1],
  ['111.01', 'Kas Kantor Pusat', 'A', 'D', 'kas'], ['111.02', 'Kas Proyek', 'A', 'D', 'kas'], ['111.03', 'Kas Basecamp', 'A', 'D', 'kas'],
  ['111.04', 'Bank Operasional', 'A', 'D', 'kas'], ['111.05', 'Bank Penerimaan', 'A', 'D', 'kas'], ['111.06', 'Deposito < 3 bulan', 'A', 'D', 'kas'],
  ['112', 'Piutang Usaha', 'A', 'D', 'op', 1],
  ['112.01', 'Piutang Usaha Proyek', 'A', 'D', 'op'], ['112.02', 'Piutang Usaha Unit', 'A', 'D', 'op'], ['112.03', 'Piutang Internal Proyek ke Unit', 'A', 'D', 'op'],
  ['112.04', 'Piutang Internal Unit ke Proyek', 'A', 'D', 'op'], ['112.05', 'Piutang Belum Ditagih (Progress)', 'A', 'D', 'op'], ['112.06', 'Piutang Retensi', 'A', 'D', 'op'],
  ['112.09', 'Cadangan Kerugian Piutang', 'A', 'C', 'non'],
  ['113', 'Piutang Lain-lain', 'A', 'D', 'op', 1], ['113.01', 'Piutang Karyawan', 'A', 'D', 'op'], ['113.02', 'Piutang Lain-lain', 'A', 'D', 'op'],
  ['116', 'Persediaan', 'A', 'D', 'op', 1],
  ['116.02', 'Persediaan Bahan Proyek', 'A', 'D', 'op'], ['116.03', 'Persediaan Bahan Baku Unit', 'A', 'D', 'op'], ['116.04', 'Persediaan Sparepart', 'A', 'D', 'op'],
  ['116.05', 'Pekerjaan Proyek Dalam Proses', 'A', 'D', 'op'], ['116.06', 'Produksi Unit Dalam Proses', 'A', 'D', 'op'], ['116.07', 'Persediaan Produk Jadi Unit', 'A', 'D', 'op'],
  ['116.08', 'Persediaan Terkirim Belum Ditagih', 'A', 'D', 'op'],
  ['117', 'Uang Muka', 'A', 'D', 'op', 1],
  ['117.07', 'Uang Muka Pembelian Proyek', 'A', 'D', 'op'], ['117.08', 'Uang Muka Pembelian Unit', 'A', 'D', 'op'], ['117.09', 'Kasbon / Uang Muka Personal', 'A', 'D', 'op'],
  ['118', 'Pajak Dibayar di Muka', 'A', 'D', 'op', 1],
  ['118.06', 'PPN Masukan', 'A', 'D', 'op'], ['118.07', 'PPh 23 Dibayar di Muka', 'A', 'D', 'op'], ['118.08', 'PPh 25 Dibayar di Muka', 'A', 'D', 'op'],
  ['119', 'Kas yang Dibatasi Penggunaannya', 'A', 'D', 'inv', 1], ['119.01', 'Jaminan Garansi Bank', 'A', 'D', 'inv'], ['119.02', 'Cover Tunai', 'A', 'D', 'inv'],
  ['12', 'Aset Tidak Lancar', 'A', 'D', '', 1],
  ['121', 'Aset Tetap', 'A', 'D', 'inv', 1],
  ['121.01', 'Tanah', 'A', 'D', 'inv'], ['121.02', 'Bangunan', 'A', 'D', 'inv'], ['121.03', 'Alat Berat', 'A', 'D', 'inv'], ['121.04', 'Mesin & Instalasi Plant', 'A', 'D', 'inv'],
  ['121.05', 'Kendaraan', 'A', 'D', 'inv'], ['121.06', 'Inventaris Kantor', 'A', 'D', 'inv'],
  ['122', 'Akumulasi Penyusutan', 'A', 'C', 'non', 1],
  ['122.02', 'Akm. Penyusutan Bangunan', 'A', 'C', 'non'], ['122.03', 'Akm. Penyusutan Alat Berat', 'A', 'C', 'non'], ['122.04', 'Akm. Penyusutan Mesin & Instalasi', 'A', 'C', 'non'],
  ['122.05', 'Akm. Penyusutan Kendaraan', 'A', 'C', 'non'], ['122.06', 'Akm. Penyusutan Inventaris', 'A', 'C', 'non'],
  ['2', 'KEWAJIBAN', 'L', 'C', '', 1], ['21', 'Kewajiban Jangka Pendek', 'L', 'C', '', 1],
  ['211', 'Hutang Usaha', 'L', 'C', 'op', 1],
  ['211.21', 'Hutang Usaha Proyek - Bahan', 'L', 'C', 'op'], ['211.22', 'Hutang Usaha Proyek - Upah', 'L', 'C', 'op'], ['211.23', 'Hutang Usaha Proyek - Alat', 'L', 'C', 'op'],
  ['211.24', 'Hutang Usaha Proyek - Subkon', 'L', 'C', 'op'], ['211.25', 'Hutang Usaha Proyek - Overhead', 'L', 'C', 'op'],
  ['211.31', 'Hutang Usaha Unit - Bahan', 'L', 'C', 'op'], ['211.32', 'Hutang Usaha Unit - Upah', 'L', 'C', 'op'], ['211.33', 'Hutang Usaha Unit - Alat', 'L', 'C', 'op'],
  ['211.34', 'Hutang Usaha Unit - Subkon', 'L', 'C', 'op'], ['211.35', 'Hutang Usaha Unit - Overhead', 'L', 'C', 'op'],
  ['211.41', 'Hutang Internal Unit ke Proyek', 'L', 'C', 'op'], ['211.42', 'Hutang Internal Proyek ke Unit', 'L', 'C', 'op'],
  ['211.51', 'Hutang Belum Difaktur', 'L', 'C', 'op'],
  ['212', 'Uang Muka Penjualan', 'L', 'C', 'op', 1], ['212.01', 'Uang Muka Proyek', 'L', 'C', 'op'], ['212.02', 'Uang Muka Unit', 'L', 'C', 'op'], ['212.03', 'Penerimaan Belum Teralokasi', 'L', 'C', 'op'],
  ['213', 'Hutang Bank Jangka Pendek', 'L', 'C', 'fin', 1], ['213.01', 'Kredit Modal Kerja', 'L', 'C', 'fin'],
  ['214', 'Hutang Pajak', 'L', 'C', 'op', 1],
  ['214.01', 'Hutang PPh Pasal 4 ayat 2', 'L', 'C', 'op'], ['214.02', 'Hutang PPh 21', 'L', 'C', 'op'], ['214.04', 'Hutang PPh 23', 'L', 'C', 'op'], ['214.05', 'Hutang PPh 29', 'L', 'C', 'op'], ['214.06', 'PPN Keluaran', 'L', 'C', 'op'],
  ['215', 'Biaya Masih Harus Dibayar', 'L', 'C', 'op', 1],
  ['215.01', 'Hutang Gaji dan Upah', 'L', 'C', 'op'], ['215.02', 'Hutang Biaya Operasional', 'L', 'C', 'op'], ['215.03', 'Hutang Kasbon Karyawan', 'L', 'C', 'op'],
  ['215.04', 'Hutang BPJS', 'L', 'C', 'op'], ['215.07', 'Hutang Retensi', 'L', 'C', 'op'],
  ['22', 'Kewajiban Jangka Panjang', 'L', 'C', '', 1],
  ['221.01', 'Kredit Investasi', 'L', 'C', 'fin'], ['222.01', 'Hutang Sewa Pembiayaan (Leasing)', 'L', 'C', 'fin'], ['223.01', 'Hutang Pemegang Saham', 'L', 'C', 'fin'],
  ['3', 'EKUITAS', 'E', 'C', '', 1],
  ['311.01', 'Modal Disetor', 'E', 'C', 'fin'], ['321.01', 'Selisih Revaluasi Aset Tetap', 'E', 'C', 'non'],
  ['331.01', 'Laba Ditahan', 'E', 'C', 'non'], ['332.01', 'Laba Tahun Berjalan', 'E', 'C', 'non'], ['333.01', 'Penyesuaian Saldo Awal', 'E', 'C', 'non'], ['333.02', 'Biaya Dibayar di Luar Sistem (Data Lama)', 'E', 'C', 'non'], ['333.03', 'Penerimaan Diterima di Luar Sistem (Data Lama)', 'E', 'C', 'non'], ['334.01', 'Dividen', 'E', 'D', 'fin'],
  ['4', 'PENDAPATAN USAHA', 'R', 'C', '', 1],
  ['411.01', 'Pendapatan Proyek', 'R', 'C', 'op'], ['411.02', 'Pendapatan Unit - Penjualan Produk', 'R', 'C', 'op'], ['411.03', 'Pendapatan Sewa Alat & Kendaraan (DPK)', 'R', 'C', 'op'],
  ['411.04', 'Pendapatan Unit ke Proyek (Internal)', 'R', 'C', 'op'], ['411.05', 'Pendapatan Usaha Lain', 'R', 'C', 'op'],
  ['5', 'HARGA POKOK', 'H', 'D', '', 1],
  ['511.01', 'Harga Pokok Proyek', 'H', 'D', 'op'], ['511.02', 'Harga Pokok Penjualan Produk Unit', 'H', 'D', 'op'], ['511.03', 'Harga Pokok Sewa Alat', 'H', 'D', 'op'], ['511.04', 'Harga Pokok Internal ke Proyek', 'H', 'D', 'op'],
  ['521', 'Biaya Produksi Unit', 'H', 'D', 'op', 1],
  ['521.01', 'Penyusutan Alat Produksi', 'H', 'D', 'non'], ['521.02', 'BBM Alat Produksi', 'H', 'D', 'op'], ['521.03', 'Listrik Plant', 'H', 'D', 'op'],
  ['521.04', 'Upah Langsung Produksi', 'H', 'D', 'op'], ['521.05', 'Sewa & Pemeliharaan Alat Produksi', 'H', 'D', 'op'], ['521.06', 'Subkon Produksi', 'H', 'D', 'op'],
  ['521.07', 'Pemakaian Bahan Produksi', 'H', 'D', 'op'], ['521.08', 'Selisih Persediaan', 'H', 'D', 'op'], ['521.09', 'Overhead Produksi Lain', 'H', 'D', 'op'],
  ['6', 'BEBAN USAHA', 'X', 'D', '', 1],
  ['611.01', 'Gaji dan Tunjangan Kantor', 'X', 'D', 'op'], ['611.02', 'BPJS Ketenagakerjaan & Kesehatan', 'X', 'D', 'op'],
  ['612.01', 'Alat Tulis & Cetakan', 'X', 'D', 'op'], ['612.02', 'Listrik, Air & Telepon Kantor', 'X', 'D', 'op'], ['612.03', 'Sewa Kantor', 'X', 'D', 'op'], ['612.04', 'Perizinan & Legal', 'X', 'D', 'op'], ['612.09', 'Operasional Kantor Lain', 'X', 'D', 'op'],
  ['613.01', 'Asuransi', 'X', 'D', 'op'], ['614.01', 'Pemeliharaan Kendaraan & Inventaris', 'X', 'D', 'op'], ['615.01', 'Perjalanan Dinas', 'X', 'D', 'op'],
  ['616.01', 'Penyusutan Aset Kantor & Kendaraan', 'X', 'D', 'non'], ['617.01', 'BBM, Parkir & Tol', 'X', 'D', 'op'],
  ['621.01', 'Pemasaran & Promosi', 'X', 'D', 'op'], ['621.02', 'Entertain & Jamuan', 'X', 'D', 'op'],
  ['631.01', 'Gaji Staf Unit (non-produksi)', 'X', 'D', 'op'], ['631.02', 'Operasional Basecamp', 'X', 'D', 'op'],
  ['641.01', 'Beban Kerugian Piutang', 'X', 'D', 'non'],
  ['7', 'PENDAPATAN DAN BEBAN LAIN', 'OI', 'C', '', 1],
  ['711.01', 'Jasa Giro', 'OI', 'C', 'op'], ['712.01', 'Bunga Deposito', 'OI', 'C', 'op'], ['713.01', 'Laba Penjualan Aset Tetap', 'OI', 'C', 'inv'], ['719.01', 'Pendapatan Lain-lain', 'OI', 'C', 'op'],
  ['721.01', 'Biaya Administrasi Bank', 'OX', 'D', 'op'], ['723.01', 'Beban Bunga Pinjaman', 'OX', 'D', 'op'], ['724.01', 'Rugi Penjualan Aset Tetap', 'OX', 'D', 'inv'], ['729.01', 'Beban Lain-lain', 'OX', 'D', 'op'],
  ['8', 'PAJAK PENGHASILAN', 'T', 'D', '', 1], ['811.01', 'Beban Pajak Penghasilan', 'T', 'D', 'op'],
];
const TYPE_NAME = { A: 'Aset', L: 'Kewajiban', E: 'Ekuitas', R: 'Pendapatan', H: 'Harga Pokok', X: 'Beban Usaha', OI: 'Pendapatan Lain', OX: 'Beban Lain', T: 'Pajak' };
const CF_NAME = { kas: 'Kas & setara kas', op: 'Operasi', inv: 'Investasi', fin: 'Pendanaan', non: 'Non-kas' };
let COA = [], COAM = {};
function buildCOA() {
  const extra = D.all('coa').map(d => [d.data.kode, d.data.nama, d.data.tipe, d.data.normal, d.data.cf, d.data.header ? 1 : 0, d.data.aktif === false]);
  const m = new Map(COA_BASE.map(a => [a[0], a]));
  extra.forEach(a => m.set(a[0], a));
  COA = Array.from(m.values()).filter(a => !a[6]).map(a => ({ kode: a[0], nama: a[1], tipe: a[2], normal: a[3], cf: a[4], h: !!a[5] }))
    .sort((a, b) => a.kode.localeCompare(b.kode, 'en', { numeric: true }));
  COAM = Object.fromEntries(COA.map(a => [a.kode, a]));
}
const accName = k => (COAM[k] ? COAM[k].nama : k);
const accOpts = (sel, f = a => !a.h) => COA.filter(f).map(a => `<option value="${a.kode}" ${a.kode === sel ? 'selected' : ''}>${a.kode} ${esc(a.nama)}</option>`).join('');
const CASH = () => COA.filter(a => !a.h && a.cf === 'kas');

/* ---------- penentuan akun ---------- */
const AC = {
  isProj: d => !!(d.proj) || d.unit === 'PRY',
  ar: d => AC.isProj(d) ? '112.01' : (custOf(d).jenis === 'Internal' ? '112.04' : '112.02'),
  um: d => AC.isProj(d) ? '212.01' : '212.02',
  rev: d => AC.isProj(d) ? '411.01' : d.unit === 'DPK' ? '411.03' : custOf(d).jenis === 'Internal' ? '411.04' : '411.02',
  hpp: d => AC.isProj(d) ? '511.01' : d.unit === 'DPK' ? '511.03' : custOf(d).jenis === 'Internal' ? '511.04' : '511.02',
  invB: (d, it) => it && it.jenis === 'Sparepart' ? '116.04' : AC.isProj(d) ? '116.02' : '116.03',
  wip: d => AC.isProj(d) ? '116.05' : '116.06',
  ap: (d, buaso) => (AC.isProj(d) ? '211.2' : '211.3') + ({ B: '1', U: '2', A: '3', S: '4', O: '5' }[buaso || 'B'] || '1'),
  umb: d => AC.isProj(d) ? '117.07' : '117.08',
  cost: (d, buaso, it) => { // akun beban/aset untuk jasa (U/A/S/O) atau bahan langsung pakai
    if (it && it.akun) return it.akun;
    if (AC.isProj(d)) return '116.05';
    if (d.unit === 'HO') return { U: '611.01', A: '614.01', S: '612.09', O: '612.09' }[buaso] || '612.09';
    return { U: '521.04', A: '521.05', S: '521.06', O: '521.09', B: '521.07' }[buaso] || '521.09';
  },
};
const custOf = d => { const c = d && d.cust && D.get(d.cust); return c ? c.data : {}; };
const itemOf = id => { const x = id && D.get(id); return x ? x.data : null; };
const whOf = d => d.gud || ((d.bc || 'Head Office') + ' / ' + (AC.isProj(d) ? 'Proyek ' + (d.proj ? (D.get(d.proj) || { data: {} }).data.kode || '' : '') : (d.unit || 'Umum')));

/* ---------- mesin buku besar: jurnal otomatis dari dokumen berstatus Posting ---------- */
/* Jurnal proyek arsip Graylite (data.glJr). Kas & hutang Graylite tidak ikut dimigrasi, jadi pelunasan piutang
   (dari sisa piutang laporan Graylite) memakai akun data lama: 333.03 penerimaan di luar sistem, 333.02 biaya dibayar di luar sistem. Opname Graylite
   tidak memuat progress, jadi pendapatan proyek diakui saat invoice termin dan biaya saat barang/jasa diterima. */
const GLJR = {
  ip(doc) {
    const d = doc.data, t = totals(d, { amt: l => num(l.jumlah) }), x = { proj: d.proj, unit: 'PRY' }, out = [];
    if (d.jenis === 'Uang Muka') out.push({ a: '112.01', d: t.gross, ref: doc.id, pty: d.cust }, { a: '212.01', c: t.sub, ref: d.proj, pty: d.cust }, { a: '214.06', c: t.ppn });
    else out.push({ a: '112.01', d: t.total, ref: doc.id, pty: d.cust }, { a: '112.06', d: t.ret, ref: d.proj, pty: d.cust }, { a: '212.01', d: t.um, ref: d.proj, pty: d.cust }, { a: '411.01', c: t.sub, ket: 'Pendapatan termin (Graylite)' }, { a: '214.06', c: t.ppn });
    if (num(d.glBayar)) out.push({ a: '333.03', d: num(d.glBayar), ket: 'Pelunasan tercatat di Graylite' }, { a: '112.01', c: num(d.glBayar), ref: doc.id, pty: d.cust });
    return out.map(l => Object.assign(l, x));
  },
  rcv(doc) {
    const d = doc.data, x = { proj: d.proj, unit: 'PRY' };
    const out = (d.lines || []).map(l => Object.assign({ a: '511.01', d: round(num(l.qty) * num(l.harga)), ket: (itemOf(l.item) || {}).nama || '' }, x));
    out.push(Object.assign({ a: '333.02', c: sum(out, l => l.d), ket: 'Biaya proyek dibayar di Graylite' }, x));
    return out;
  },
};
const jrOf = d => d.data.glJr ? GLJR[d.kind] : !d.data.noJr && DT[d.kind] && DT[d.kind].jr;
const KORDER = { ju: 0, aset: 1, stk: 2, rcv: 3, ops: 4, pi: 5, dc: 6, umb: 7, mu: 8, pr: 9, sj: 10, ts: 11, opn: 12, si: 13, ip: 14, ro: 15, kb: 16, kbr: 17, gaji: 18, dep: 19, ci: 20, co: 21, tf: 22 };
let LEDGER = null, LEDGER_VER = -1;
/* memo Daftar Jurnal: dokumen yang tercatat di alur administrasi tetapi (belum) membentuk jurnal */
const MEMO_ADM = {
  so: 'Pesanan penjualan tidak menimbulkan jurnal. HPP terbentuk saat Surat Jalan diposting; piutang, pendapatan dan PPN saat Sales Invoice diposting.',
  sph: 'Penawaran harga belum menimbulkan jurnal. Lanjutkan ke Sales Order.',
  wo: 'Perintah produksi. Jurnal terbentuk dari Pemakaian Bahan dan Hasil Produksi.',
  bppb: 'Permintaan barang. Jurnal terbentuk saat barang diterima atau faktur pembelian diposting.',
  po: 'Komitmen pembelian. Jurnal terbentuk saat Penerimaan Barang / Faktur Pembelian diposting.',
  spk: 'Komitmen subkon. Jurnal terbentuk saat Opname SPK / Faktur Pembelian diposting.',
  rab: 'Anggaran proyek, tanpa jurnal.', rap: 'Anggaran pelaksanaan proyek, tanpa jurnal.', rapu: 'Anggaran, tanpa jurnal.',
  pgj: 'Pengajuan pembayaran. Jurnal terbentuk saat Kas Keluar diposting.',
  mt: 'Catatan perawatan alat. Biaya riil dijurnal lewat BPPB → PO/SPK.',
};
function memoOf(d, why) {
  const x = d.data;
  const its = (x.lines || []).map(l => (itemOf(l.item) || {}).nama).filter(Boolean);
  const msg = why === 'nol' ? (d.kind === 'sj' || d.kind === 'mu' ? `Diposting, tetapi HPP Rp0: ${its.join(', ') || 'barang'} di gudang ${whOf(x)} belum punya nilai stok (isi saldo awal / Hasil Produksi / Penerimaan Barang, atau pilih basecamp yang benar). Jurnal HPP terbentuk otomatis setelah stok bernilai.` : 'Diposting dengan nilai Rp0, tidak ada baris jurnal.')
    : why === 'tunggu' ? `Status ${({ diajukan: 'Diajukan', disetujui: 'Disetujui', selesai: 'Selesai', rpb: 'Rencana Bayar' })[x.st] || x.st}: jurnal terbentuk otomatis saat dokumen diposting.`
    : MEMO_ADM[d.kind] || 'Dokumen administrasi tanpa nilai akuntansi.';
  return { id: d.id, kind: d.kind, no: x.no, tgl: x.tgl || '', ket: x.ket || DT[d.kind].t, unit: x.proj ? 'PRY' : x.unit || 'HO', bc: x.bc || '', why, msg, created: d.created || '', at: d.at || '', by: d.by || '', memo: 1 };
}
function ledger() {
  if (LEDGER && LEDGER_VER === S.ver) return LEDGER;
  buildCOA();
  const L = { jr: [], memo: [], moves: [], cost: {}, ar: {}, ap: {}, errs: [], stock: {}, lineCost: {} };
  const docs = [];
  for (const d of S.docs.values()) {
    if (d.del || !DT[d.kind]) continue;
    const st = d.data.st || 'draft', jf = jrOf(d);
    if (st === 'posted' && jf) docs.push(d); // noJr: arsip Graylite, tidak dijurnal; glJr: jurnal proyek Graylite
    else if (DT[d.kind].flow !== 'none' && !d.data.noJr && ['diajukan', 'disetujui', 'posted', 'selesai', 'rpb'].includes(st)) L.memo.push(memoOf(d, jf ? 'tunggu' : 'adm')); // dokumen aktif tanpa jurnal: tampil di Daftar Jurnal sebagai memo
  }
  docs.sort((a, b) => (a.data.tgl || '').localeCompare(b.data.tgl || '') || (KORDER[a.kind] ?? 50) - (KORDER[b.kind] ?? 50) || (a.created || '').localeCompare(b.created || ''));
  const st = L.stock; // kunci item|gudang → {q, v}
  const ctx = {
    L,
    stockIn(d, itemId, wh, q, v) { const k = itemId + '|' + wh; const s = st[k] || (st[k] = { q: 0, v: 0 }); s.q += q; s.v += v; L.moves.push({ tgl: d.data.tgl, doc: d.id, kind: d.kind, no: d.data.no, item: itemId, wh, q, v }); },
    stockOut(d, itemId, wh, q) { // nilai keluar = rata-rata tertimbang; bila stok habis nilai 0 dan jumlah tetap tercatat (ditandai minus)
      const k = itemId + '|' + wh; const s = st[k] || (st[k] = { q: 0, v: 0 });
      const avg = s.q > 0 ? s.v / s.q : 0; const v = round(Math.min(s.v, avg * q) * (s.q > 0 ? 1 : 0), 2);
      s.q -= q; s.v -= v; if (s.q <= 1e-9) { if (s.q > -1e-9) s.q = 0; if (s.v < 0.01) s.v = 0; }
      L.moves.push({ tgl: d.data.tgl, doc: d.id, kind: d.kind, no: d.data.no, item: itemId, wh, q: -q, v: -v });
      return v;
    },
  };
  for (const d of docs) {
    let lines;
    try { lines = jrOf(d)(d, ctx) || []; } catch (e) { L.errs.push({ doc: d, msg: e.message }); continue; }
    lines = lines.filter(l => Math.abs(l.d || 0) > 0.004 || Math.abs(l.c || 0) > 0.004).map(l => {
      const x = { a: l.a, d: round(l.d || 0), c: round(l.c || 0), ket: l.ket || '', ref: l.ref || '', pty: l.pty || '', unit: l.unit || d.data.unit || '', bc: l.bc || d.data.bc || '', proj: l.proj || d.data.proj || '' };
      if (x.d < 0) { x.c -= x.d; x.d = 0; } if (x.c < 0) { x.d -= x.c; x.c = 0; }
      return x;
    });
    if (!lines.length) { L.memo.push(memoOf(d, 'nol')); continue; }
    const td = sum(lines, l => l.d), tc = sum(lines, l => l.c);
    if (Math.abs(td - tc) > 1) L.errs.push({ doc: d, msg: `Jurnal tidak seimbang: debit ${rp(td)} kredit ${rp(tc)}` });
    else if (Math.abs(td - tc) > 0.004) lines[lines.length - 1][td > tc ? 'c' : 'd'] += Math.abs(td - tc);
    const j = { id: d.id, kind: d.kind, no: d.data.no, tgl: d.data.tgl, ket: d.data.ket || DT[d.kind].t, lines, created: d.created || '', at: d.at || '', by: d.by || '' };
    L.jr.push(j);
    lines.forEach(l => { // buku pembantu piutang & hutang per dokumen sumber
      if (!l.ref) return;
      const acc = COAM[l.a]; if (!acc) return;
      if (/^112\.0[1-6]|^212\./.test(l.a)) { const r = L.ar[l.ref] || (L.ar[l.ref] = { ref: l.ref, pty: l.pty, a: l.a, deb: 0, kre: 0, tx: [] }); r.deb += l.d; r.kre += l.c; r.tx.push({ tgl: d.data.tgl, no: d.data.no, id: d.id, d: l.d, c: l.c }); if (l.pty) r.pty = l.pty; }
      if (/^211\.|^215\.0[1-4]|^117\.0[789]/.test(l.a)) { const r = L.ap[l.ref + '|' + l.a] || (L.ap[l.ref + '|' + l.a] = { ref: l.ref, pty: l.pty, a: l.a, deb: 0, kre: 0, tx: [] }); r.deb += l.d; r.kre += l.c; r.tx.push({ tgl: d.data.tgl, no: d.data.no, id: d.id, d: l.d, c: l.c }); if (l.pty) r.pty = l.pty; }
    });
  }
  LEDGER = L; LEDGER_VER = S.ver;
  return L;
}
/* saldo akun per filter */
function glLines(f = {}) {
  const out = [];
  for (const j of ledger().jr) {
    if (f.from && j.tgl < f.from) continue;
    if (f.to && j.tgl > f.to) continue;
    for (const l of j.lines) {
      if (f.unit && (f.unit === 'PRY' ? !(l.proj || l.unit === 'PRY') : l.unit !== f.unit || l.proj)) continue;
      if (f.bc && l.bc !== f.bc) continue;
      if (f.proj && l.proj !== f.proj) continue;
      if (f.acc && l.a !== f.acc) continue;
      out.push({ j, l });
    }
  }
  return out;
}
function balances(f = {}) { // {kode: {d, c, bal (normal)}}
  const m = {};
  glLines(f).forEach(({ l }) => { const x = m[l.a] || (m[l.a] = { d: 0, c: 0 }); x.d += l.d; x.c += l.c; });
  Object.entries(m).forEach(([k, x]) => { const a = COAM[k]; x.bal = a && a.normal === 'C' ? x.c - x.d : x.d - x.c; });
  return m;
}
const segOf = l => l.proj ? 'PRY' : (l.unit || 'HO');
/* saldo terbuka per dokumen (piutang/hutang) */
function openAR(ref) { const r = ledger().ar[ref]; return r ? round(r.deb - r.kre) : 0; }
function openAP(ref, a) { const L = ledger(); let t = 0; Object.values(L.ap).forEach(r => { if (r.ref === ref && (!a || r.a === a)) t += r.kre - r.deb; }); return round(t); }
function stockQty(itemId, wh) { const s = ledger().stock[itemId + '|' + wh]; return s ? s.q : 0; }
