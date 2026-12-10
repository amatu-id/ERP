/* Definisi dokumen: kolom isian, baris, alur persetujuan, keterkaitan antardokumen, aturan jurnal. */
'use strict';
const T = { // keterangan kolom yang dipakai berulang
  no: 'Nomor dokumen|Dibuat otomatis oleh sistem saat dokumen pertama kali disimpan. Tidak bisa diubah.',
  tgl: 'Tanggal dokumen|Tanggal transaksi. Menentukan periode jurnal dan laporan.',
  unit: 'Unit usaha|Segmen usaha pemilik transaksi: AMP, CMP, SCP, PCP, DPK (peralatan), PRY (proyek) atau HO (kantor pusat). Dipakai untuk Laba Rugi per unit.',
  bc: 'Basecamp / lokasi|Lokasi fisik transaksi. Menentukan gudang dan pelaporan per basecamp.',
  ket: 'Keterangan|Catatan singkat yang ikut tercetak di dokumen.',
  cust: 'Customer|Pilih dari Master Customer. Customer jenis Internal otomatis memakai akun piutang dan pendapatan internal.',
  vend: 'Vendor|Pilih dari Master Vendor. Termin pembayaran vendor menentukan jatuh tempo hutang.',
  proj: 'Proyek|Isi bila transaksi milik proyek. Biaya masuk ke Pekerjaan Dalam Proses proyek dan dipotong dari sisa anggaran RAP.',
  ppn: 'PPN (%)|Tarif PPN. Isi 0 bila non-PKP atau bukan objek PPN.',
  pph: 'PPh (%)|Potongan PPh atas jasa: 2% PPh 23 untuk sewa alat/jasa, 1,75–4% PPh 4(2) untuk jasa konstruksi.',
  um: 'Potong uang muka|Dihitung otomatis dari uang muka yang sudah diterima/dibayar dan belum dipotong. Sistem menolak bila melebihi total tagihan.',
  top: 'Termin (hari)|Jumlah hari sampai jatuh tempo, dihitung dari tanggal dokumen.',
  item: 'Barang / jasa|Pilih dari Master Item. Satuan dan harga standar terisi otomatis.',
  qty: 'Jumlah|Kuantitas dalam satuan item. Tidak boleh melebihi sisa dokumen sumber.',
  harga: 'Harga satuan|Harga per satuan sebelum PPN.',
  kas: 'Akun kas/bank|Rekening kas atau bank yang dipakai menerima atau membayar.',
  ref: 'Dokumen sumber|Dokumen asal transaksi ini. Menghubungkan alur supaya posisi proses terlihat di Roadmap.',
  buaso: 'Jenis BUASO|B Bahan, U Upah, A Alat, S Subkon, O Overhead. Menentukan akun hutang dan akun biaya.',
  gud: 'Gudang|Lokasi stok. Kosongkan untuk memakai gudang otomatis: basecamp / unit.',
};
const BCS = () => { const m = D.all('bc').map(d => d.data.nama).filter(Boolean); return m.length ? m.sort() : ['Head Office']; };
const PPN_OPTS = ['0', '11', '12'];

/* pembantu definisi kolom isian */
const F = (k, l, t, tip, o = {}) => Object.assign({ k, l, t, tip }, o);
const HEAD = (o = {}) => [F('no', 'Nomor', 'no', T.no), F('tgl', 'Tanggal', 'date', T.tgl, { req: 1 }), F('unit', 'Unit usaha', 'unit', T.unit, { req: 1, def: o.unit }), F('bc', 'Basecamp', 'bc', T.bc)];
const L = (k, l, t, tip, o = {}) => Object.assign({ k, l, t, tip }, o);
const LN_ITEM = (o = {}) => [L('item', 'Barang / jasa', 'item', T.item, { w: 260, f: o.f }), L('qty', 'Jumlah', 'qty', T.qty, { w: 90 }), L('sat', 'Satuan', 'sat', 'Satuan|Mengikuti master item.', { w: 70, ro: 1 })].concat(o.noPrice ? [] : [L('harga', 'Harga', 'money', T.harga, { w: 120 }), L('jml', 'Jumlah (Rp)', 'calc', 'Jumlah|Jumlah × harga.', { w: 130 })]).concat([L('ket', 'Keterangan', 'text', 'Keterangan baris|Catatan untuk baris ini.', { w: 160 })]);

/* total standar */
function totals(d, o = {}) {
  const sub = round(sum(d.lines || [], l => o.amt ? o.amt(l) : num(l.qty) * num(l.harga)));
  const ppn = round(sub * num(d.ppn) / 100), pph = round(sub * num(d.pph) / 100), um = round(num(d.um)), ret = round(sub * num(d.ret) / 100);
  return { sub, ppn, pph, um, ret, total: round(sub + ppn - pph - um - ret), gross: round(sub + ppn) };
}
/* jumlah yang sudah dipakai dokumen turunan per baris sumber */
function consumed(srcId, lineKey, kinds) {
  let q = 0;
  kinds.forEach(k => D.live(k).forEach(c => (c.data.lines || []).forEach(l => { if (l.sd === srcId && l.sk === lineKey) q += num(l.qty); })));
  return q;
}
let children = (id, kinds) => kinds.flatMap(k => D.live(k).filter(c => c.data.ref === id || (c.data.refs || []).includes(id) || (c.data.lines || []).some(l => l.sd === id || l.ref === id)));
const partyName = d => { const p = d.data.cust || d.data.vend || d.data.emp; const x = p && D.get(p); return x ? x.data.nama : (d.data.penerima || ''); };
const projName = id => { const p = id && D.get(id); return p ? (p.data.kode ? p.data.kode + ' ' : '') + p.data.nama : ''; };

/* uang muka yang tersedia untuk dipotong */
function umSalesAvail(soId, exceptId) {
  const so = D.get(soId); if (!so) return 0;
  const dp = sum(D.live('ci').filter(c => c.data.st === 'posted' && c.data.jenis === 'DP' && c.data.ref === soId), c => num(c.data.jumlah));
  const used = sum(D.live('si').filter(s => s.data.ref === soId && s.id !== exceptId), s => num(s.data.um));
  return Math.max(0, round(dp - used));
}
function umBuyAvail(orderId, exceptId) {
  const paid = sum(D.live('umb').filter(u => u.data.st === 'posted' && u.data.ref === orderId), u => totals(u.data, { amt: l => num(l.jumlah) }).sub);
  const used = sum(['pi', 'dc'].flatMap(k => D.live(k)).filter(x => x.id !== exceptId && x.data.order === orderId), x => num(x.data.um));
  return Math.max(0, round(paid - used));
}

/* ---------- definisi dokumen ---------- */
const DT = {};
const def = (k, o) => { DT[k] = Object.assign({ k, flow: 'appr', lines: null, head: HEAD() }, o); };

/* ===== MASTER DATA ===== */
def('bc', { t: 'Basecamp & Lokasi', mod: 'master', flow: 'none', head: [F('kode', 'Kode', 'text', 'Kode lokasi|Singkatan 2–4 huruf, dipakai di nomor dokumen.', { req: 1 }), F('nama', 'Nama', 'text', 'Nama basecamp|Nama lokasi seperti tertulis di laporan.', { req: 1 }), F('alamat', 'Alamat', 'text', 'Alamat|Alamat lengkap lokasi.', { w: 'w2' }), F('units', 'Unit yang beroperasi', 'text', 'Unit di lokasi|Contoh: AMP, CMP, SCP. Pisahkan dengan koma.')], cols: ['kode', 'nama', 'units', 'alamat'] });
def('cust', { t: 'Customer', mod: 'master', flow: 'none', head: [F('kode', 'Kode', 'text', 'Kode customer|Boleh dikosongkan.'), F('nama', 'Nama customer', 'text', 'Nama customer|Nama badan usaha atau perorangan sesuai faktur.', { req: 1, w: 'w2' }), F('jenis', 'Jenis', 'sel', 'Jenis customer|Eksternal = pihak luar. Internal = proyek/unit perusahaan sendiri (dieliminasi di laporan konsolidasi).', { opts: ['Eksternal', 'Internal', 'Pemerintah'] }), F('npwp', 'NPWP', 'text', 'NPWP|Wajib untuk faktur pajak.'), F('pic', 'Kontak (PIC)', 'text', 'PIC|Nama orang yang dihubungi.'), F('telp', 'Telepon / WA', 'text', 'Telepon|Nomor yang bisa dihubungi.'), F('top', 'Termin (hari)', 'num', T.top, { def: 30 }), F('limit', 'Batas kredit (Rp)', 'money', 'Batas kredit|Sales Order ditandai bila piutang terbuka melebihi batas ini. Isi 0 bila tidak dibatasi.'), F('alamat', 'Alamat', 'text', 'Alamat|Alamat penagihan.', { w: 'w4' })], cols: ['kode', 'nama', 'jenis', 'npwp', 'telp', 'top'] });
def('vend', { t: 'Vendor', mod: 'master', flow: 'none', head: [F('kode', 'Kode', 'text', 'Kode vendor|Boleh dikosongkan.'), F('nama', 'Nama vendor', 'text', 'Nama vendor|Nama sesuai faktur vendor.', { req: 1, w: 'w2' }), F('jenis', 'Jenis', 'sel', 'Jenis vendor|Kelompok utama barang/jasa yang dipasok.', { opts: ['Bahan', 'Upah', 'Alat', 'Subkon', 'Overhead', 'Jasa'] }), F('npwp', 'NPWP', 'text', 'NPWP|Untuk PPN Masukan dan bukti potong PPh.'), F('pkp', 'PKP', 'sel', 'Status PKP|Vendor PKP menerbitkan faktur PPN.', { opts: ['Ya', 'Tidak'] }), F('pic', 'Kontak (PIC)', 'text', 'PIC|Nama orang yang dihubungi.'), F('telp', 'Telepon / WA', 'text', 'Telepon|Nomor yang bisa dihubungi.'), F('top', 'Termin (hari)', 'num', T.top, { def: 30 }), F('bank', 'Bank & No. rekening', 'text', 'Rekening vendor|Dipakai saat pembayaran.', { w: 'w2' }), F('alamat', 'Alamat', 'text', 'Alamat|Alamat vendor.', { w: 'w2' })], cols: ['kode', 'nama', 'jenis', 'npwp', 'telp', 'top'] });
def('item', { t: 'Item Barang & Jasa', mod: 'master', flow: 'none', head: [F('kode', 'Kode', 'text', 'Kode item|Kode internal. Boleh dikosongkan.'), F('nama', 'Nama item', 'text', 'Nama item|Nama barang atau jasa.', { req: 1, w: 'w2' }), F('buaso', 'BUASO', 'sel', T.buaso, { opts: ['B', 'U', 'A', 'S', 'O'] }), F('jenis', 'Jenis', 'sel', 'Jenis item|Bahan dan Sparepart dicatat sebagai persediaan. Produk = hasil produksi unit. Jasa tidak dicatat di stok.', { opts: ['Bahan', 'Produk', 'Sparepart', 'Jasa'] }), F('kat', 'Kategori', 'text', 'Kategori|Pengelompokan bebas, mis. Agregat, BBM & Pelumas, Aspal.'), F('sat', 'Satuan', 'text', 'Satuan|Satuan stok dan transaksi, mis. Ton, M3, Liter.', { req: 1 }), F('unit', 'Unit', 'sel', 'Unit pemakai|Unit utama yang memakai item ini. Kosong = semua.', { opts: [''].concat(SEGS) }), F('harga', 'Harga standar (Rp)', 'money', 'Harga standar|Usulan harga di PO/SPH. Harga transaksi tetap bisa diubah.'), F('min', 'Stok minimum', 'num', 'Stok minimum|Laporan stok menandai item di bawah angka ini.'), F('akun', 'Akun khusus', 'acc', 'Akun khusus|Isi hanya bila item dibebankan ke akun tertentu, mis. 121.03 untuk pembelian alat berat. Kosong = akun otomatis.')], cols: ['kode', 'nama', 'buaso', 'jenis', 'kat', 'sat', 'unit', 'harga'] });
def('proj', { t: 'Proyek', mod: 'master', flow: 'none', head: [F('kode', 'Kode proyek', 'text', 'Kode proyek|Singkatan unik, mis. P26-001.', { req: 1 }), F('nama', 'Nama proyek', 'text', 'Nama proyek|Nama pekerjaan sesuai kontrak.', { req: 1, w: 'w2' }), F('cust', 'Pemberi kerja', 'cust', T.cust), F('nilai', 'Nilai kontrak (Rp)', 'money', 'Nilai kontrak|Nilai kontrak sebelum PPN, termasuk addendum.'), F('mulai', 'Mulai', 'date', 'Tanggal mulai|Sesuai SPMK.'), F('selesai', 'Selesai', 'date', 'Rencana selesai|Sesuai kontrak.'), F('status', 'Status', 'sel', 'Status proyek|Tender, Berjalan, Serah Terima 1 (PHO), Selesai (FHO), Batal.', { opts: ['Tender', 'Berjalan', 'PHO', 'FHO', 'Batal'] }), F('bc', 'Basecamp pendukung', 'bc', T.bc), F('lokasi', 'Lokasi', 'text', 'Lokasi proyek|Kota atau ruas jalan.', { w: 'w2' }), F('ret', 'Retensi (%)', 'num', 'Retensi|Persentase tagihan yang ditahan pemberi kerja sampai masa pemeliharaan selesai.', { def: 5 })], cols: ['kode', 'nama', 'cust', 'nilai', 'status', 'mulai', 'selesai'] });
def('emp', { t: 'Karyawan', mod: 'master', flow: 'none', head: [F('nik', 'NIK', 'text', 'NIK|Nomor induk karyawan.'), F('nama', 'Nama', 'text', 'Nama karyawan|Sesuai KTP.', { req: 1, w: 'w2' }), F('jabatan', 'Jabatan', 'text', 'Jabatan|Sesuai struktur organisasi.'), F('divisi', 'Divisi', 'sel', 'Divisi|Bagian tempat karyawan bekerja.', { opts: DIVISI }), F('unit', 'Unit', 'unit', 'Unit|Penentu akun biaya gaji: unit produksi ke biaya produksi, HO ke beban kantor, PRY ke biaya proyek.'), F('bc', 'Basecamp', 'bc', T.bc), F('kat', 'Kategori biaya', 'sel', 'Kategori biaya|Produksi = upah langsung (HPP). Staf = beban usaha.', { opts: ['Staf', 'Produksi'] }), F('status', 'Status', 'sel', 'Status|Hanya karyawan Aktif yang masuk penggajian.', { opts: ['Aktif', 'Kontrak', 'Harian', 'Nonaktif'] }), F('gaji', 'Gaji pokok (Rp)', 'money', 'Gaji pokok|Dipakai sebagai nilai awal di penggajian.'), F('masuk', 'Tanggal masuk', 'date', 'Tanggal masuk|Awal masa kerja.'), F('telp', 'WhatsApp', 'text', 'WhatsApp|Untuk koordinasi.')], cols: ['nik', 'nama', 'jabatan', 'divisi', 'unit', 'bc', 'status'] });
def('aset', { t: 'Aset Tetap', mod: 'aset', flow: 'none', head: [F('kode', 'Kode aset', 'text', 'Kode aset|Kode register aset.', { req: 1 }), F('nama', 'Nama aset', 'text', 'Nama aset|Nama dan tipe, mis. Excavator PC200.', { req: 1, w: 'w2' }), F('grup', 'Kelompok', 'sel', 'Kelompok aset|Menentukan akun aset, akumulasi dan biaya penyusutan.', { opts: ['Tanah', 'Bangunan', 'Alat Berat', 'Mesin & Instalasi', 'Kendaraan', 'Inventaris'] }), F('kat', 'Kategori', 'text', 'Kategori|Mis. Dump Truck, Excavator.'), F('nopol', 'No. polisi / seri', 'text', 'Identitas|Nomor polisi, nomor rangka atau nomor seri.'), F('tgl', 'Tanggal perolehan', 'date', 'Tanggal perolehan|Awal penyusutan dihitung dari bulan berikutnya.'), F('hp', 'Harga perolehan (Rp)', 'money', 'Harga perolehan|Nilai buku awal aset.'), F('umur', 'Umur ekonomis (tahun)', 'num', 'Umur ekonomis|Kelompok 1: 4 th, kelompok 2: 8 th, bangunan: 20 th.', { def: 8 }), F('akAwal', 'Akumulasi awal (Rp)', 'money', 'Akumulasi awal|Akumulasi penyusutan per tanggal saldo awal.'), F('akPer', 'Per tanggal', 'date', 'Tanggal saldo awal akumulasi|Penyusutan otomatis dihitung setelah tanggal ini.'), F('unit', 'Unit pemakai', 'unit', 'Unit pemakai|Aset unit produksi dan DPK disusutkan ke biaya produksi. HO ke beban usaha.'), F('lokasi', 'Lokasi', 'text', 'Lokasi|Posisi aset saat ini.'), F('kondisi', 'Kondisi', 'sel', 'Kondisi|Kondisi fisik terakhir.', { opts: ['Baik', 'Rusak Ringan', 'Rusak Berat', 'Scrap'] }), F('status', 'Status', 'sel', 'Status|Aset Terjual/Dihapus tidak disusutkan lagi.', { opts: ['Aktif', 'Tidak Aktif', 'Terjual', 'Dihapus'] })], cols: ['kode', 'nama', 'grup', 'nopol', 'tgl', 'hp', 'unit', 'kondisi', 'status'] });
def('bom', { t: 'BOM / Job Mix', mod: 'prod', flow: 'none', head: [F('kode', 'Kode', 'text', 'Kode BOM|Kode resep / job mix formula.', { req: 1 }), F('produk', 'Produk', 'item', 'Produk jadi|Item jenis Produk yang dihasilkan.', { req: 1, f: x => x.jenis === 'Produk' }), F('unit', 'Unit', 'unit', T.unit, { req: 1 }), F('per', 'Untuk per', 'num', 'Basis BOM|Kebutuhan bahan di bawah berlaku untuk jumlah produk ini, mis. 1 M3 atau 1 Ton.', { def: 1 }), F('ket', 'Keterangan', 'text', T.ket, { w: 'w4' })], lines: { cols: [L('item', 'Bahan', 'item', 'Bahan|Bahan baku yang dipakai.', { w: 280 }), L('qty', 'Kebutuhan', 'qty', 'Kebutuhan|Jumlah bahan per basis BOM.', { w: 110 }), L('sat', 'Satuan', 'sat', 'Satuan|Mengikuti master item.', { w: 80, ro: 1 }), L('ket', 'Keterangan', 'text', 'Keterangan|Catatan bahan.', { w: 200 })] }, cols: ['kode', 'produk', 'unit', 'per'] });

/* ===== MARKETING & PENJUALAN ===== */
def('sph', {
  t: 'Penawaran (SPH)', mod: 'jual', pre: 'SPH', div: 'Marketing',
  head: HEAD().concat([F('cust', 'Customer', 'cust', T.cust, { req: 1, w: 'w2' }), F('lokasi', 'Proyek / lokasi kirim', 'text', 'Lokasi|Nama proyek customer atau alamat pengiriman.', { w: 'w2' }), F('berlaku', 'Berlaku s.d.', 'date', 'Masa berlaku|Harga penawaran berlaku sampai tanggal ini.'), F('peluang', 'Peluang (%)', 'num', 'Peluang|Perkiraan kemungkinan menang, untuk forecast penjualan.', { def: 50 }), F('ppn', 'PPN (%)', 'sel', T.ppn, { opts: PPN_OPTS, def: '11' }), F('hasil', 'Hasil', 'sel', 'Hasil penawaran|Menang otomatis saat Sales Order dibuat dari penawaran ini.', { opts: ['Proses', 'Menang', 'Kalah'] }), F('ket', 'Keterangan', 'area', T.ket, { w: 'w4' })]),
  lines: { cols: LN_ITEM({ f: x => x.jenis !== 'Sparepart' }) }, total: d => totals(d), next: ['so'], party: 'cust',
  print: { title: 'SURAT PENAWARAN HARGA', sign: ['Hormat kami,', 'Disetujui customer,'] },
});
def('so', {
  t: 'Sales Order', mod: 'jual', pre: 'SO', div: 'Marketing', src: ['sph'], consume: ['sj', 'si'],
  head: HEAD().concat([F('cust', 'Customer', 'cust', T.cust, { req: 1, w: 'w2' }), F('ref', 'Dari penawaran', 'ref:sph', T.ref), F('po', 'No. PO customer', 'text', 'PO customer|Nomor pesanan dari customer, ikut tercetak di surat jalan dan invoice.'), F('proj', 'Proyek internal', 'proj', 'Proyek internal|Isi bila pesanan dari proyek sendiri (penjualan internal).'), F('lokasi', 'Lokasi kirim', 'text', 'Lokasi kirim|Alamat atau nama proyek tujuan pengiriman.', { w: 'w2' }), F('kirim', 'Rencana kirim', 'date', 'Rencana kirim|Tanggal pengiriman pertama yang dijanjikan.'), F('top', 'Termin (hari)', 'num', T.top), F('ppn', 'PPN (%)', 'sel', T.ppn, { opts: PPN_OPTS, def: '11' }), F('dp', 'Uang muka diminta (Rp)', 'money', 'Uang muka|DP yang diminta sebelum produksi/kirim. Pembayaran dicatat di Kas Masuk jenis DP.'), F('ket', 'Keterangan', 'area', T.ket, { w: 'w4' })]),
  lines: { cols: LN_ITEM({ f: x => x.jenis !== 'Sparepart' }) }, total: d => totals(d), next: ['ci', 'wo', 'sj', 'si', 'ts'], party: 'cust',
  check(d) { const c = D.get(d.cust); if (c && num(c.data.limit) > 0) { const open = sum(Object.values(ledger().ar).filter(r => r.pty === d.cust), r => r.deb - r.kre); if (open + totals(d).gross > num(c.data.limit)) return { warn: `Piutang terbuka customer ${rpx(open)} ditambah order ini melebihi batas kredit ${rpx(c.data.limit)}.` }; } },
  print: { title: 'SALES ORDER', sign: ['Dibuat oleh,', 'Disetujui,', 'Customer,'] },
});
def('ts', {
  t: 'Timesheet Alat (DPK)', mod: 'jual', pre: 'TS', div: 'Peralatan', flow: 'post', src: ['so'],
  head: HEAD({ unit: 'DPK' }).concat([F('ref', 'Sales Order', 'ref:so', T.ref, { req: 1 }), F('cust', 'Customer', 'cust', T.cust), F('jenis', 'Jenis', 'sel', 'Jenis timesheet|Mobilisasi dan Demobilisasi = berita acara serah terima alat. Pemakaian = jam kerja alat.', { opts: ['Mobilisasi', 'Pemakaian', 'Demobilisasi'] }), F('ket', 'Keterangan', 'area', T.ket, { w: 'w4' })]),
  lines: { cols: [L('item', 'Jasa sewa', 'item', 'Jasa sewa|Item jasa sesuai Sales Order.', { w: 220, f: x => x.jenis === 'Jasa' }), L('aset', 'Alat', 'aset', 'Alat|Unit alat atau kendaraan yang bekerja.', { w: 200 }), L('qty', 'Jam / hari', 'qty', 'Jam kerja|Jam atau hari kerja yang ditagihkan.', { w: 90 }), L('sat', 'Satuan', 'sat', 'Satuan|Jam, Hari atau Rit.', { w: 70, ro: 1 }), L('harga', 'Tarif', 'money', 'Tarif|Tarif sewa per satuan.', { w: 110 }), L('jml', 'Jumlah (Rp)', 'calc', 'Jumlah|Jam × tarif.', { w: 120 }), L('ket', 'Keterangan', 'text', 'Keterangan|Lokasi kerja, operator.', { w: 160 })] },
  total: d => totals(d), next: ['si'], party: 'cust', consume: ['si'], print: { title: 'TIMESHEET ALAT', sign: ['Operator,', 'Pengawas customer,', 'Kepala DPK,'] },
});
def('sj', {
  t: 'Surat Jalan', mod: 'jual', pre: 'SJ', div: 'Produksi', flow: 'post', src: ['so'], consume: ['si'],
  head: HEAD().concat([F('ref', 'Sales Order', 'ref:so', T.ref, { req: 1 }), F('cust', 'Customer', 'cust', T.cust), F('gud', 'Gudang asal', 'text', T.gud), F('kendaraan', 'Kendaraan', 'text', 'Kendaraan|Nomor polisi armada pengiriman.'), F('sopir', 'Sopir', 'text', 'Sopir|Nama pengemudi.'), F('lokasi', 'Tujuan', 'text', 'Tujuan|Lokasi bongkar.', { w: 'w2' }), F('ket', 'Keterangan', 'area', T.ket, { w: 'w4' })]),
  lines: { cols: LN_ITEM({ noPrice: 1 }) }, next: ['si'], party: 'cust',
  check(d, id) { return checkRemain(d, 'so', id); },
  jr(doc, ctx) {
    const d = doc.data, out = [];
    (d.lines || []).forEach(l => {
      const it = itemOf(l.item); if (!it || it.jenis === 'Jasa') return;
      const v = ctx.stockOut(doc, l.item, whOf(d), num(l.qty));
      ctx.L.lineCost[doc.id + '|' + l.k] = v;
      const inv = it.jenis === 'Produk' ? '116.07' : AC.invB(d, it);
      out.push({ a: '116.08', d: v, ket: it.nama }, { a: inv, c: v, ket: it.nama });
    });
    return out;
  },
  print: { title: 'SURAT JALAN', sign: ['Pengirim,', 'Sopir,', 'Penerima,'], noPrice: 1 },
});
def('si', {
  t: 'Sales Invoice', mod: 'jual', pre: 'INV', div: 'Keuangan', src: ['sj', 'ts', 'so'],
  head: HEAD().concat([F('ref', 'Sales Order', 'ref:so', T.ref, { req: 1 }), F('cust', 'Customer', 'cust', T.cust, { req: 1 }), F('fp', 'No. faktur pajak', 'text', 'Faktur pajak|Nomor seri faktur pajak keluaran.'), F('top', 'Termin (hari)', 'num', T.top), F('ppn', 'PPN (%)', 'sel', T.ppn, { opts: PPN_OPTS, def: '11' }), F('um', 'Potong uang muka (Rp)', 'money', T.um), F('ket', 'Keterangan', 'area', T.ket, { w: 'w4' })]),
  lines: { cols: LN_ITEM() }, total: d => totals(d), next: ['ci'], party: 'cust', due: 1,
  check(d, id) {
    const t = totals(d); if (num(d.um) > t.gross) return { err: 'Potongan uang muka melebihi total tagihan.' };
    const av = umSalesAvail(d.ref, id); if (num(d.um) > av + 1) return { err: `Potongan uang muka melebihi sisa uang muka yang diterima (${rpx(av)}).` };
    return checkRemain(d, null, id);
  },
  jr(doc, ctx) {
    const d = doc.data, t = totals(d), out = [], ar = AC.ar(d);
    out.push({ a: ar, d: t.total, ref: doc.id, pty: d.cust }, { a: AC.um(d), d: t.um, ref: d.ref, pty: d.cust }, { a: AC.rev(d), c: t.sub }, { a: '214.06', c: t.ppn });
    (d.lines || []).forEach(l => { const v = l.sd ? ctx.L.lineCost[l.sd + '|' + l.sk] : 0; if (v) out.push({ a: AC.hpp(d), d: v, ket: 'HPP' }, { a: '116.08', c: v }); });
    // data lama: harga pokok dari laporan penjualan, biayanya dibayar sebelum ERP dipakai
    const hl = round(num(d.hppLama)); if (hl) out.push({ a: AC.hpp(d), d: hl, ket: 'HPP data lama' }, { a: '333.02', c: hl });
    return out;
  },
  print: { title: 'INVOICE', sign: ['Hormat kami,'], terbilang: 1, bank: 1 },
});
def('ci', {
  t: 'Kas Masuk', mod: 'kas', pre: 'BKM', div: 'Keuangan', flow: 'post', src: ['so', 'si', 'ip', 'kb'],
  head: HEAD().concat([F('jenis', 'Jenis penerimaan', 'sel', 'Jenis penerimaan|DP = uang muka Sales Order. Pelunasan = pembayaran invoice. Termin Proyek = pembayaran invoice proyek. Pengembalian Kasbon = sisa kasbon. Lain-lain = pilih akun lawan.', { opts: ['DP', 'Pelunasan', 'Termin Proyek', 'Pengembalian Kasbon', 'Lain-lain'], req: 1 }), F('ref', 'Dokumen', 'ref:*', 'Dokumen dibayar|Sales Order untuk DP, Invoice untuk pelunasan, Invoice Proyek untuk termin, Kasbon untuk pengembalian.'), F('cust', 'Diterima dari', 'cust', T.cust), F('kas', 'Masuk ke', 'cash', T.kas, { req: 1 }), F('jumlah', 'Jumlah (Rp)', 'money', 'Jumlah diterima|Nilai bersih yang masuk ke rekening.', { req: 1 }), F('adm', 'Biaya bank (Rp)', 'money', 'Biaya bank|Potongan administrasi bank. Piutang tetap berkurang sebesar jumlah + biaya.'), F('pph', 'PPh dipotong (Rp)', 'money', 'PPh dipotong customer|Isi bila customer memotong PPh. Dicatat sebagai PPh dibayar di muka; piutang ikut berkurang.'), F('lawan', 'Akun lawan', 'acc', 'Akun lawan|Hanya untuk jenis Lain-lain, mis. 711.01 Jasa Giro.'), F('ket', 'Keterangan', 'area', T.ket, { w: 'w4' })]),
  total: d => ({ total: num(d.jumlah) + num(d.adm) + num(d.pph) }), party: 'cust',
  check(d) {
    const tot = num(d.jumlah) + num(d.adm) + num(d.pph);
    if (d.jenis === 'Pelunasan' || d.jenis === 'Termin Proyek') { const o = openAR(d.ref); if (tot > o + 1) return { err: `Jumlah melebihi sisa tagihan (${rpx(o)}).` }; }
    if (d.jenis === 'DP') { const so = D.get(d.ref); if (so && tot > totals(so.data).gross + 1) return { err: 'Uang muka melebihi nilai Sales Order.' }; }
    if (d.jenis === 'Lain-lain' && !d.lawan) return { err: 'Pilih akun lawan.' };
  },
  jr(doc) {
    const d = doc.data, tot = num(d.jumlah) + num(d.adm) + num(d.pph), r = D.get(d.ref), rd = r ? r.data : {};
    const out = [{ a: d.kas, d: num(d.jumlah) }, { a: '721.01', d: num(d.adm) }, { a: '118.07', d: num(d.pph) }];
    if (d.jenis === 'DP') out.push({ a: AC.um(Object.assign({}, rd, { cust: d.cust })), c: tot, ref: d.ref, pty: d.cust });
    else if (d.jenis === 'Pelunasan') out.push({ a: AC.ar(rd), c: tot, ref: d.ref, pty: d.cust });
    else if (d.jenis === 'Termin Proyek') out.push({ a: '112.01', c: tot, ref: d.ref, pty: d.cust, proj: rd.proj });
    else if (d.jenis === 'Pengembalian Kasbon') out.push({ a: '117.09', c: tot, ref: d.ref, pty: rd.emp });
    else out.push({ a: d.lawan || '719.01', c: tot });
    return out;
  },
  print: { title: 'BUKTI KAS MASUK', sign: ['Diterima oleh,', 'Disetujui,'], terbilang: 1 },
});

/* ===== PRODUKSI ===== */
def('wo', {
  t: 'Work Order', mod: 'prod', pre: 'WO', div: 'PPIC & Pengadaan', src: ['so'],
  head: HEAD().concat([F('ref', 'Sales Order', 'ref:so', 'Sales Order|Pesanan yang menjadi dasar produksi. Kosongkan untuk produksi stok.'), F('produk', 'Produk', 'item', 'Produk|Item jenis Produk yang akan dibuat.', { req: 1, f: x => x.jenis === 'Produk' }), F('qty', 'Jumlah produksi', 'num', 'Jumlah produksi|Target volume sesuai satuan produk.', { req: 1 }), F('bom', 'BOM / Job mix', 'ref:bom', 'BOM|Resep bahan. Pemakaian bahan dihitung otomatis dari BOM × jumlah.'), F('mulai', 'Rencana mulai', 'date', 'Rencana mulai|Tanggal produksi dijadwalkan.'), F('selesai', 'Target selesai', 'date', 'Target selesai|Lewat tanggal ini lampu Roadmap berubah merah.'), F('ket', 'Keterangan', 'area', T.ket, { w: 'w4' })]),
  next: ['bppb', 'mu', 'pr'], party: null,
  print: { title: 'WORK ORDER', sign: ['PPIC,', 'Kepala Unit,', 'Disetujui,'] },
});
def('mu', {
  t: 'Pemakaian Bahan', mod: 'prod', pre: 'MU', div: 'Produksi', flow: 'post', src: ['wo'],
  head: HEAD().concat([F('ref', 'Work Order', 'ref:wo', 'Work Order|Pemakaian dibebankan ke WO ini. Nilainya menjadi harga pokok produk.'), F('gud', 'Gudang', 'text', T.gud), F('ket', 'Keterangan', 'area', T.ket, { w: 'w4' })]),
  lines: { cols: LN_ITEM({ noPrice: 1, f: x => x.jenis === 'Bahan' || x.jenis === 'Sparepart' }) },
  check(d) { const bad = (d.lines || []).filter(l => l.item && num(l.qty) > stockQty(l.item, whOf(d)) + 1e-6); if (bad.length) return { warn: 'Stok tidak cukup untuk: ' + bad.map(l => itemOf(l.item).nama + ' (tersedia ' + fmtQ(stockQty(l.item, whOf(d))) + ')').join(', ') + '. Ajukan BPPB atau periksa penerimaan barang.' }; },
  jr(doc, ctx) {
    const d = doc.data, out = []; let tot = 0;
    (d.lines || []).forEach(l => { const it = itemOf(l.item); if (!it || it.jenis === 'Jasa') return; const v = ctx.stockOut(doc, l.item, whOf(d), num(l.qty)); tot += v; out.push({ a: AC.invB(d, it), c: v, ket: it.nama }); });
    out.unshift({ a: d.ref ? AC.wip(d) : (AC.isProj(d) ? '116.05' : '521.07'), d: tot });
    if (d.ref) ctx.L.cost['wo:' + d.ref] = (ctx.L.cost['wo:' + d.ref] || 0) + tot;
    return out;
  },
  print: { title: 'BUKTI PEMAKAIAN BAHAN', sign: ['Gudang,', 'Kepala Unit,'], noPrice: 1 },
});
def('pr', {
  t: 'Hasil Produksi', mod: 'prod', pre: 'PR', div: 'Produksi', flow: 'post', src: ['wo'],
  head: HEAD().concat([F('ref', 'Work Order', 'ref:wo', 'Work Order|Hasil produksi dari WO ini. Nilai bahan WO dipindahkan ke stok produk jadi.'), F('produk', 'Produk', 'item', 'Produk|Produk yang dihasilkan.', { req: 1, f: x => x.jenis === 'Produk' }), F('qty', 'Jumlah hasil', 'num', 'Jumlah hasil|Volume produk jadi yang masuk stok.', { req: 1 }), F('gud', 'Gudang', 'text', T.gud), F('jam', 'Jam operasi', 'text', 'Jam operasi|Mis. 08.00–16.00.'), F('rit', 'Ritase', 'num', 'Ritase|Jumlah rit material.'), F('ket', 'Catatan produksi', 'area', 'Catatan|Kendala mesin, cuaca, jam berhenti.', { w: 'w4' })]),
  total: d => ({ total: 0 }),
  jr(doc, ctx) {
    const d = doc.data; let v = 0;
    if (d.ref) {
      const wo = D.get(d.ref), wq = wo ? num(wo.data.qty) : 0, key = 'wo:' + d.ref, done = ctx.L.cost[key + ':q'] || 0, avail = (ctx.L.cost[key] || 0) - (ctx.L.cost[key + ':v'] || 0);
      const rem = Math.max(wq - done, num(d.qty)); v = round(avail * Math.min(1, num(d.qty) / (rem || 1)));
      ctx.L.cost[key + ':q'] = done + num(d.qty); ctx.L.cost[key + ':v'] = (ctx.L.cost[key + ':v'] || 0) + v;
    }
    ctx.stockIn(doc, d.produk, whOf(d), num(d.qty), v);
    return [{ a: '116.07', d: v, ket: 'Hasil produksi' }, { a: AC.wip(d), c: v }];
  },
  print: { title: 'LAPORAN HASIL PRODUKSI', sign: ['Operator,', 'Kepala Unit,'] },
});
def('mt', {
  t: 'Perawatan & Perbaikan Alat', mod: 'aset', pre: 'MT', div: 'Peralatan', flow: 'post',
  head: HEAD().concat([F('aset', 'Alat / mesin', 'aset', 'Alat|Aset yang diperbaiki.'), F('alat', 'Nama alat (bila tidak di register)', 'text', 'Nama alat|Isi bila alat belum ada di daftar aset.'), F('jenis', 'Jenis', 'sel', 'Jenis pekerjaan|Perawatan rutin atau perbaikan kerusakan.', { opts: ['Perawatan', 'Perbaikan', 'Overhaul'] }), F('status', 'Status', 'sel', 'Status alat|Dalam Perbaikan menandai alat tidak siap pakai.', { opts: ['Dijadwalkan', 'Dalam Perbaikan', 'Selesai'] }), F('kerusakan', 'Kerusakan', 'area', 'Kerusakan|Uraian masalah.', { w: 'w2' }), F('tindakan', 'Tindakan', 'area', 'Tindakan|Pekerjaan yang dilakukan.', { w: 'w2' }), F('biaya', 'Perkiraan biaya (Rp)', 'money', 'Perkiraan biaya|Biaya riil dicatat lewat BPPB → PO/SPK.'), F('selesai', 'Tanggal selesai', 'date', 'Tanggal selesai|Diisi saat alat kembali siap.')]),
  next: ['bppb'], cols2: ['jenis', 'status'],
  print: { title: 'LAPORAN PERAWATAN ALAT', sign: ['Mekanik,', 'Kepala Peralatan,'] },
});

/* ===== PENGADAAN ===== */
def('bppb', {
  t: 'BPPB', long: 'Bukti Permintaan Pengadaan Barang/Jasa', mod: 'beli', pre: 'BPPB', div: 'Produksi', src: ['wo', 'mt'], consume: ['po', 'spk'],
  head: HEAD().concat([F('buaso', 'Jenis', 'sel', T.buaso, { opts: ['B', 'U', 'A', 'S', 'O'], req: 1 }), F('proj', 'Proyek', 'proj', T.proj), F('ref', 'Dasar permintaan', 'ref:*', 'Dasar permintaan|Work Order atau perawatan alat yang membutuhkan barang/jasa ini.'), F('peminta', 'Peminta', 'text', 'Peminta|Nama atau jabatan yang meminta.'), F('perlu', 'Dibutuhkan tanggal', 'date', 'Tanggal dibutuhkan|PPIC memprioritaskan PO/SPK berdasarkan tanggal ini.'), F('ket', 'Keperluan', 'area', 'Keperluan|Alasan pengadaan.', { w: 'w4' })]),
  lines: { cols: LN_ITEM() }, total: d => totals(d), next: ['po', 'spk'],
  check(d, id) { return budgetCheck(d, id); },
  print: { title: 'BUKTI PERMINTAAN PENGADAAN BARANG / JASA', sign: ['Peminta,', 'Kepala Unit,', 'PPIC,'] },
});
def('po', {
  t: 'Purchase Order', mod: 'beli', pre: 'PO', div: 'PPIC & Pengadaan', src: ['bppb'], consume: ['rcv'],
  head: HEAD().concat([F('vend', 'Vendor', 'vend', T.vend, { req: 1, w: 'w2' }), F('ref', 'BPPB', 'ref:bppb', T.ref), F('proj', 'Proyek', 'proj', T.proj), F('buaso', 'Jenis', 'sel', T.buaso, { opts: ['B', 'O'], def: 'B' }), F('kirim', 'Tanggal kirim', 'date', 'Tanggal kirim|Janji kirim vendor.'), F('top', 'Termin (hari)', 'num', T.top), F('ppn', 'PPN (%)', 'sel', T.ppn, { opts: PPN_OPTS, def: '11' }), F('ket', 'Keterangan', 'area', T.ket, { w: 'w4' })]),
  lines: { cols: LN_ITEM({ f: x => x.jenis !== 'Produk' }) }, total: d => totals(d), next: ['umb', 'rcv'], party: 'vend',
  check(d, id) { const r = checkRemain(d, 'bppb', id); if (r) return r; return budgetCheck(d, id); },
  print: { title: 'PURCHASE ORDER', sign: ['Dibuat,', 'Manager Pengadaan,', 'Direktur,'], terbilang: 1 },
});
def('spk', {
  t: 'SPK (Upah/Alat/Subkon)', mod: 'beli', pre: 'SPK', div: 'PPIC & Pengadaan', src: ['bppb'], consume: ['ops'],
  head: HEAD().concat([F('vend', 'Vendor / mandor', 'vend', T.vend, { req: 1, w: 'w2' }), F('ref', 'BPPB', 'ref:bppb', T.ref), F('proj', 'Proyek', 'proj', T.proj), F('buaso', 'Jenis', 'sel', T.buaso, { opts: ['U', 'A', 'S'], req: 1 }), F('mulai', 'Mulai', 'date', 'Mulai kerja|Tanggal mulai pekerjaan.'), F('selesai', 'Selesai', 'date', 'Target selesai|Batas waktu pekerjaan.'), F('top', 'Termin (hari)', 'num', T.top), F('ppn', 'PPN (%)', 'sel', T.ppn, { opts: PPN_OPTS, def: '0' }), F('pph', 'PPh (%)', 'num', T.pph, { def: 2 }), F('ket', 'Lingkup pekerjaan', 'area', 'Lingkup|Uraian pekerjaan dan syarat.', { w: 'w4' })]),
  lines: { cols: LN_ITEM({ f: x => x.jenis === 'Jasa' || 'UAS'.includes(x.buaso) }) }, total: d => totals(d), next: ['umb', 'ops'], party: 'vend',
  check(d, id) { const r = checkRemain(d, 'bppb', id); if (r) return r; return budgetCheck(d, id); },
  print: { title: 'SURAT PERINTAH KERJA', sign: ['Pemberi kerja,', 'Penerima kerja,'], terbilang: 1 },
});
def('umb', {
  t: 'Uang Muka Pembelian', mod: 'beli', pre: 'UMB', div: 'Keuangan', src: ['po', 'spk'],
  head: HEAD().concat([F('ref', 'PO / SPK', 'ref:*', 'PO / SPK|Pesanan yang diberi uang muka. Uang muka dipotong otomatis di faktur pembelian.', { req: 1 }), F('vend', 'Vendor', 'vend', T.vend, { req: 1 }), F('proj', 'Proyek', 'proj', T.proj), F('buaso', 'Jenis', 'sel', T.buaso, { opts: ['B', 'U', 'A', 'S', 'O'] }), F('ket', 'Keterangan', 'area', T.ket, { w: 'w4' })]),
  lines: { cols: [L('uraian', 'Uraian', 'text', 'Uraian|Mis. DP 30% PO.', { w: 360 }), L('jumlah', 'Jumlah (Rp)', 'money', 'Jumlah|Nilai uang muka.', { w: 160 })] },
  total: d => totals(d, { amt: l => num(l.jumlah) }), party: 'vend', pay: 1,
  check(d, id) { const o = D.get(d.ref); if (!o) return; const paid = sum(D.live('umb').filter(u => u.id !== id && u.data.ref === d.ref), u => totals(u.data, { amt: l => num(l.jumlah) }).sub); const t = totals(d, { amt: l => num(l.jumlah) }).sub; if (paid + t > totals(o.data).gross + 1) return { err: `Total uang muka (${rpx(paid + t)}) melebihi nilai pesanan (${rpx(totals(o.data).gross)}).` }; },
  jr(doc) { const d = doc.data, t = totals(d, { amt: l => num(l.jumlah) }); return [{ a: AC.umb(d), d: t.sub, ref: d.ref, pty: d.vend }, { a: AC.ap(d, d.buaso), c: t.sub, ref: doc.id, pty: d.vend }]; },
  print: { title: 'PERMINTAAN UANG MUKA PEMBELIAN', sign: ['Keuangan,', 'Disetujui,'], terbilang: 1 },
});
def('rcv', {
  t: 'Penerimaan Barang', long: 'Penerimaan Barang (BAPB)', mod: 'beli', pre: 'BAPB', div: 'Gudang & Logistik', flow: 'post', src: ['po'], consume: ['pi'],
  head: HEAD().concat([F('ref', 'Purchase Order', 'ref:po', T.ref, { req: 1 }), F('vend', 'Vendor', 'vend', T.vend), F('proj', 'Proyek', 'proj', T.proj), F('gud', 'Gudang', 'text', T.gud), F('sjv', 'No. surat jalan vendor', 'text', 'Surat jalan vendor|Nomor dokumen pengiriman dari vendor.'), F('ket', 'Keterangan', 'area', T.ket, { w: 'w4' })]),
  lines: { cols: LN_ITEM() }, total: d => totals(d), next: ['pi'], party: 'vend',
  check(d, id) { return checkRemain(d, 'po', id); },
  jr(doc, ctx) {
    const d = doc.data, out = [];
    (d.lines || []).forEach(l => {
      const it = itemOf(l.item) || {}, v = round(num(l.qty) * num(l.harga));
      if (it.jenis === 'Jasa' || !l.item) out.push({ a: AC.cost(d, (D.get(d.ref) || { data: {} }).data.buaso || 'O', it), d: v, ket: it.nama });
      else { ctx.stockIn(doc, l.item, whOf(d), num(l.qty), v); out.push({ a: it.akun || AC.invB(d, it), d: v, ket: it.nama }); }
    });
    out.push({ a: '211.51', c: sum(out, x => x.d), ref: doc.id, pty: d.vend });
    return out;
  },
  print: { title: 'BERITA ACARA PENERIMAAN BARANG', sign: ['Diserahkan,', 'Diterima gudang,', 'Diketahui,'] },
});
def('ops', {
  t: 'Opname SPK', mod: 'beli', pre: 'OPS', div: 'PPIC & Pengadaan', flow: 'post', src: ['spk'], consume: ['dc'],
  head: HEAD().concat([F('ref', 'SPK', 'ref:spk', T.ref, { req: 1 }), F('vend', 'Vendor', 'vend', T.vend), F('proj', 'Proyek', 'proj', T.proj), F('periode', 'Periode pekerjaan', 'text', 'Periode|Rentang tanggal pekerjaan yang diopname.'), F('ket', 'Keterangan', 'area', T.ket, { w: 'w4' })]),
  lines: { cols: LN_ITEM() }, total: d => totals(d), next: ['dc'], party: 'vend',
  check(d, id) { return checkRemain(d, 'spk', id); },
  jr(doc) { const d = doc.data, sp = D.get(d.ref), b = sp ? sp.data.buaso : 'S', v = totals(d).sub; return [{ a: AC.cost(d, b), d: v }, { a: '211.51', c: v, ref: doc.id, pty: d.vend }]; },
  print: { title: 'BERITA ACARA OPNAME PEKERJAAN', sign: ['Pelaksana,', 'Pengawas,', 'Vendor,'] },
});
def('pi', {
  t: 'Faktur Pembelian', mod: 'beli', pre: 'PI', div: 'Keuangan', src: ['rcv'],
  head: HEAD().concat([F('ref', 'Penerimaan barang', 'ref:rcv', T.ref, { req: 1 }), F('order', 'Purchase Order', 'ref:po', 'Purchase Order|Terisi otomatis dari penerimaan barang.', { ro: 1 }), F('vend', 'Vendor', 'vend', T.vend, { req: 1 }), F('proj', 'Proyek', 'proj', T.proj), F('fv', 'No. faktur vendor', 'text', 'Faktur vendor|Nomor invoice dari vendor.'), F('fp', 'No. faktur pajak', 'text', 'Faktur pajak masukan|Nomor seri faktur pajak vendor.'), F('top', 'Termin (hari)', 'num', T.top), F('ppn', 'PPN (%)', 'sel', T.ppn, { opts: PPN_OPTS }), F('um', 'Potong uang muka (Rp)', 'money', T.um), F('ket', 'Keterangan', 'area', T.ket, { w: 'w4' })]),
  lines: { cols: LN_ITEM() }, total: d => totals(d), party: 'vend', pay: 1, due: 1,
  check(d, id) { const t = totals(d); if (num(d.um) > t.gross) return { err: 'Potongan uang muka melebihi total faktur.' }; const av = umBuyAvail(d.order, id); if (num(d.um) > av + 1) return { err: `Potongan uang muka melebihi uang muka yang sudah dibayar (${rpx(av)}).` }; return checkRemain(d, 'rcv', id); },
  jr(doc) {
    const d = doc.data, t = totals(d), r = D.get(d.ref), rv = r ? sum(r.data.lines || [], l => (d.lines || []).some(x => x.sk === l.k) ? num(l.qty) * num(l.harga) * (num((d.lines.find(x => x.sk === l.k) || {}).qty) / (num(l.qty) || 1)) : 0) : t.sub;
    const po = D.get(d.order) || r && D.get(r.data.ref), b = po ? po.data.buaso || 'B' : 'B';
    const out = [{ a: '211.51', d: rv, ref: d.ref, pty: d.vend }, { a: '118.06', d: t.ppn }, { a: AC.umb(d), c: t.um, ref: d.order, pty: d.vend }, { a: AC.ap(d, b), c: t.total, ref: doc.id, pty: d.vend }];
    if (Math.abs(t.sub - rv) > 0.5) out.push({ a: AC.isProj(d) ? '116.05' : '521.08', d: t.sub - rv, ket: 'Selisih harga faktur' });
    return out;
  },
  print: { title: 'FAKTUR PEMBELIAN', sign: ['Diperiksa,', 'Disetujui,'] },
});
def('dc', {
  t: 'Direct Cost (Faktur Jasa)', mod: 'beli', pre: 'DC', div: 'Keuangan', src: ['ops'],
  head: HEAD().concat([F('ref', 'Opname SPK', 'ref:ops', T.ref, { req: 1 }), F('order', 'SPK', 'ref:spk', 'SPK|Terisi otomatis dari opname.', { ro: 1 }), F('vend', 'Vendor', 'vend', T.vend, { req: 1 }), F('proj', 'Proyek', 'proj', T.proj), F('fv', 'No. tagihan vendor', 'text', 'Tagihan vendor|Nomor invoice vendor.'), F('top', 'Termin (hari)', 'num', T.top), F('ppn', 'PPN (%)', 'sel', T.ppn, { opts: PPN_OPTS }), F('pph', 'PPh (%)', 'num', T.pph), F('pphj', 'Jenis PPh', 'sel', 'Jenis PPh|PPh 23 untuk sewa alat & jasa umum, PPh 4(2) untuk jasa konstruksi.', { opts: ['PPh 23', 'PPh 4(2)'] }), F('um', 'Potong uang muka (Rp)', 'money', T.um), F('ket', 'Keterangan', 'area', T.ket, { w: 'w4' })]),
  lines: { cols: LN_ITEM() }, total: d => totals(d), party: 'vend', pay: 1, due: 1,
  check(d, id) { const t = totals(d); if (num(d.um) > t.gross - t.pph) return { err: 'Potongan uang muka melebihi total tagihan.' }; const av = umBuyAvail(d.order, id); if (num(d.um) > av + 1) return { err: `Potongan uang muka melebihi uang muka yang sudah dibayar (${rpx(av)}).` }; return checkRemain(d, 'ops', id); },
  jr(doc) {
    const d = doc.data, t = totals(d), o = D.get(d.ref), ov = o ? totals(o.data).sub : t.sub, sp = D.get(d.order), b = sp ? sp.data.buaso : 'S';
    const out = [{ a: '211.51', d: ov, ref: d.ref, pty: d.vend }, { a: '118.06', d: t.ppn }, { a: d.pphj === 'PPh 4(2)' ? '214.01' : '214.04', c: t.pph }, { a: AC.umb(d), c: t.um, ref: d.order, pty: d.vend }, { a: AC.ap(d, b), c: t.total, ref: doc.id, pty: d.vend }];
    if (Math.abs(t.sub - ov) > 0.5) out.push({ a: AC.cost(d, b), d: t.sub - ov, ket: 'Selisih nilai tagihan' });
    return out;
  },
  print: { title: 'DIRECT COST', sign: ['Diperiksa,', 'Disetujui,'] },
});
def('ro', {
  t: 'Request Order', long: 'Request Order (Permintaan Dana Operasional)', mod: 'kas', pre: 'RO', div: 'HRD & Umum',
  head: HEAD().concat([F('penerima', 'Dibayarkan kepada', 'text', 'Penerima|Pihak yang menerima pembayaran.', { req: 1 }), F('proj', 'Proyek', 'proj', T.proj), F('ket', 'Keperluan', 'area', 'Keperluan|Tujuan pengeluaran.', { w: 'w4' })]),
  lines: { cols: [L('uraian', 'Uraian', 'text', 'Uraian|Rincian biaya.', { w: 300 }), L('akun', 'Akun biaya', 'acc', 'Akun biaya|Akun beban yang didebit, mis. 612.02 Listrik kantor.', { w: 240 }), L('jumlah', 'Jumlah (Rp)', 'money', 'Jumlah|Nilai biaya.', { w: 140 })] },
  total: d => totals(d, { amt: l => num(l.jumlah) }), pay: 1, party: null,
  jr(doc) { const d = doc.data, out = (d.lines || []).map(l => ({ a: l.akun || '612.09', d: num(l.jumlah), ket: l.uraian })); out.push({ a: '215.02', c: sum(out, x => x.d), ref: doc.id, pty: d.penerima }); return out; },
  print: { title: 'REQUEST ORDER', sign: ['Pemohon,', 'Atasan,', 'Disetujui,'], terbilang: 1 },
});
def('kb', {
  t: 'Kasbon', mod: 'kas', pre: 'KB', div: 'Keuangan',
  head: HEAD().concat([F('emp', 'Karyawan', 'emp', 'Penerima kasbon|Karyawan yang bertanggung jawab atas kasbon.', { req: 1 }), F('proj', 'Proyek', 'proj', T.proj), F('jumlah', 'Jumlah (Rp)', 'money', 'Jumlah kasbon|Uang yang diserahkan.', { req: 1 }), F('batas', 'Batas pertanggungjawaban', 'date', 'Batas pertanggungjawaban|Kasbon yang lewat tanggal ini tampil merah di Roadmap.'), F('ket', 'Keperluan', 'area', 'Keperluan|Tujuan penggunaan kasbon.', { w: 'w4' })]),
  total: d => ({ total: num(d.jumlah) }), pay: 1, next: ['kbr', 'ci'], party: 'emp',
  jr(doc) { const d = doc.data; return [{ a: '117.09', d: num(d.jumlah), ref: doc.id, pty: d.emp }, { a: '215.03', c: num(d.jumlah), ref: doc.id, pty: d.emp }]; },
  print: { title: 'BUKTI KASBON', sign: ['Penerima,', 'Atasan,', 'Keuangan,'], terbilang: 1 },
});
def('kbr', {
  t: 'Pertanggungjawaban Kasbon', mod: 'kas', pre: 'PJK', div: 'Keuangan', src: ['kb'],
  head: HEAD().concat([F('ref', 'Kasbon', 'ref:kb', T.ref, { req: 1 }), F('emp', 'Karyawan', 'emp', 'Karyawan|Penerima kasbon.'), F('proj', 'Proyek', 'proj', T.proj), F('ket', 'Keterangan', 'area', 'Keterangan|Sisa kasbon dikembalikan lewat Kas Masuk jenis Pengembalian Kasbon.', { w: 'w4' })]),
  lines: { cols: [L('uraian', 'Uraian', 'text', 'Uraian|Rincian pemakaian sesuai nota.', { w: 300 }), L('akun', 'Akun biaya', 'acc', 'Akun biaya|Akun beban atau biaya proyek.', { w: 240 }), L('jumlah', 'Jumlah (Rp)', 'money', 'Jumlah|Nilai nota.', { w: 140 })] },
  total: d => totals(d, { amt: l => num(l.jumlah) }), party: 'emp',
  check(d) { const k = D.get(d.ref); if (!k) return; const open = openAP(d.ref, '117.09') * -1; const t = totals(d, { amt: l => num(l.jumlah) }).sub; if (t > num(k.data.jumlah) + 1) return { err: `Pemakaian melebihi nilai kasbon (${rpx(k.data.jumlah)}). Kekurangan diajukan lewat Request Order.` }; },
  jr(doc) { const d = doc.data, out = (d.lines || []).map(l => ({ a: l.akun || '612.09', d: num(l.jumlah), ket: l.uraian })); out.push({ a: '117.09', c: sum(out, x => x.d), ref: d.ref, pty: d.emp }); return out; },
  print: { title: 'PERTANGGUNGJAWABAN KASBON', sign: ['Penerima kasbon,', 'Diperiksa,'] },
});
def('pgj', {
  t: 'Pengajuan Pembayaran', mod: 'kas', pre: 'PGJ', div: 'Keuangan', flow: 'pgj',
  head: [F('no', 'Nomor', 'no', T.no), F('tgl', 'Tanggal', 'date', T.tgl, { req: 1 }), F('bayar', 'Rencana bayar', 'date', 'Rencana bayar (RPB)|Tanggal pembayaran yang dijadwalkan di Rencana Pembayaran.'), F('kas', 'Dibayar dari', 'cash', T.kas), F('unit', 'Unit usaha', 'unit', T.unit), F('bc', 'Basecamp', 'bc', T.bc), F('ket', 'Keterangan', 'area', T.ket, { w: 'w2' })],
  lines: { cols: [L('ref', 'Dokumen hutang', 'payref', 'Dokumen hutang|Faktur pembelian, direct cost, uang muka, request order, kasbon atau gaji yang sudah Posting dan belum lunas.', { w: 220 }), L('pty', 'Penerima', 'ro', 'Penerima|Vendor atau pihak penerima.', { w: 200 }), L('sisa', 'Sisa hutang', 'ro$', 'Sisa hutang|Saldo yang belum dibayar per hari ini.', { w: 130 }), L('jumlah', 'Diajukan (Rp)', 'money', 'Jumlah diajukan|Boleh sebagian. Tidak boleh melebihi sisa hutang.', { w: 140 }), L('ket', 'Keterangan', 'text', 'Keterangan|Catatan pembayaran.', { w: 160 })] },
  total: d => totals(d, { amt: l => num(l.jumlah) }), next: ['co'],
  check(d, id) { for (const l of d.lines || []) { const s = payOpen(l.ref, id); if (num(l.jumlah) > s + 1) return { err: `Pengajuan ${payLabel(l.ref)} melebihi sisa hutang (${rpx(s)}).` }; } },
  print: { title: 'PENGAJUAN PEMBAYARAN', sign: ['Diajukan,', 'Diperiksa,', 'Disetujui direksi,'], terbilang: 1 },
});
def('co', {
  t: 'Kas Keluar', mod: 'kas', pre: 'BKK', div: 'Keuangan', flow: 'post', src: ['pgj'],
  head: HEAD().concat([F('ref', 'Pengajuan (LPB)', 'ref:pgj', 'Lembar Persetujuan Bayar|Pembayaran hutang harus melalui pengajuan yang sudah disetujui direksi.'), F('kas', 'Dibayar dari', 'cash', T.kas, { req: 1 }), F('adm', 'Biaya bank (Rp)', 'money', 'Biaya transfer|Dicatat sebagai beban administrasi bank.'), F('ket', 'Keterangan', 'area', T.ket, { w: 'w4' })]),
  lines: { cols: [L('ref', 'Dokumen', 'payref', 'Dokumen dibayar|Terisi dari pengajuan.', { w: 220 }), L('pty', 'Penerima', 'ro', 'Penerima|Pihak yang dibayar.', { w: 200 }), L('akun', 'Akun', 'acc', 'Akun debit|Akun hutang dokumen. Untuk pengeluaran tanpa dokumen pilih akun biaya.', { w: 220 }), L('jumlah', 'Jumlah (Rp)', 'money', 'Jumlah dibayar|Nilai yang ditransfer.', { w: 140 })] },
  total: d => ({ sub: sum(d.lines || [], l => num(l.jumlah)), total: sum(d.lines || [], l => num(l.jumlah)) + num(d.adm) }),
  check(d, id) { if (!d.ref && !can.approve()) return { err: 'Kas keluar tanpa pengajuan hanya untuk manager/direktur.' }; for (const l of d.lines || []) if (l.ref) { const s = payOpen(l.ref, id, 'co'); if (num(l.jumlah) > s + 1) return { err: `Pembayaran ${payLabel(l.ref)} melebihi sisa hutang (${rpx(s)}).` }; } },
  jr(doc) { const d = doc.data, out = (d.lines || []).map(l => ({ a: l.akun || payAcc(l.ref), d: num(l.jumlah), ref: l.ref, pty: l.pid || '' })); out.push({ a: '721.01', d: num(d.adm) }, { a: d.kas, c: sum(out, x => x.d) + num(d.adm) }); return out; },
  print: { title: 'BUKTI KAS KELUAR', sign: ['Dibayar,', 'Diterima,', 'Disetujui,'], terbilang: 1 },
});
def('tf', {
  t: 'Transfer Kas & Bank', mod: 'kas', pre: 'TF', div: 'Keuangan', flow: 'post',
  head: [F('no', 'Nomor', 'no', T.no), F('tgl', 'Tanggal', 'date', T.tgl, { req: 1 }), F('dari', 'Dari akun', 'cash', 'Akun asal|Kas/bank yang berkurang.', { req: 1 }), F('ke', 'Ke akun', 'cash', 'Akun tujuan|Kas/bank yang bertambah.', { req: 1 }), F('jumlah', 'Jumlah (Rp)', 'money', 'Jumlah|Nilai yang dipindahkan.', { req: 1 }), F('adm', 'Biaya bank (Rp)', 'money', 'Biaya transfer|Dibebankan dari akun asal.'), F('ket', 'Keterangan', 'area', T.ket, { w: 'w2' })],
  total: d => ({ total: num(d.jumlah) }), check: d => d.dari === d.ke ? { err: 'Akun asal dan tujuan sama.' } : null,
  jr(doc) { const d = doc.data; return [{ a: d.ke, d: num(d.jumlah) }, { a: '721.01', d: num(d.adm) }, { a: d.dari, c: num(d.jumlah) + num(d.adm) }]; },
  print: { title: 'BUKTI TRANSFER KAS / BANK', sign: ['Dibuat,', 'Disetujui,'] },
});
def('ju', {
  t: 'Jurnal Umum', long: 'Jurnal Umum / Memorial', mod: 'akt', pre: 'JU', div: 'Akuntansi & Pajak',
  head: [F('no', 'Nomor', 'no', T.no), F('tgl', 'Tanggal', 'date', T.tgl, { req: 1 }), F('jenis', 'Jenis', 'sel', 'Jenis jurnal|Saldo Awal untuk migrasi neraca, Penyesuaian untuk koreksi akhir bulan.', { opts: ['Umum', 'Penyesuaian', 'Saldo Awal', 'Koreksi'] }), F('unit', 'Unit usaha', 'unit', T.unit), F('bc', 'Basecamp', 'bc', T.bc), F('proj', 'Proyek', 'proj', T.proj), F('ket', 'Keterangan', 'area', T.ket, { w: 'w2' })],
  lines: { cols: [L('akun', 'Akun', 'acc', 'Akun|Pilih akun rinci (bukan induk).', { w: 280 }), L('ket', 'Keterangan', 'text', 'Keterangan baris|Uraian.', { w: 220 }), L('debit', 'Debit', 'money', 'Debit|Isi salah satu: debit atau kredit.', { w: 140 }), L('kredit', 'Kredit', 'money', 'Kredit|Isi salah satu: debit atau kredit.', { w: 140 })] },
  total: d => ({ debit: sum(d.lines || [], l => num(l.debit)), kredit: sum(d.lines || [], l => num(l.kredit)), total: sum(d.lines || [], l => num(l.debit)) }),
  check(d) { const a = sum(d.lines || [], l => num(l.debit)), b = sum(d.lines || [], l => num(l.kredit)); if (Math.abs(a - b) > 0.5) return { err: `Jurnal belum seimbang. Selisih ${rpx(a - b)}.` }; if ((d.lines || []).some(l => l.akun && COAM[l.akun] && COAM[l.akun].h)) return { err: 'Akun induk tidak bisa dijurnal. Pilih akun rinci.' }; },
  jr(doc) { return (doc.data.lines || []).map(l => ({ a: l.akun, d: num(l.debit), c: num(l.kredit), ket: l.ket })); },
  print: { title: 'BUKTI JURNAL', sign: ['Dibuat,', 'Diperiksa,'] },
});
def('stk', {
  t: 'Mutasi Stok', mod: 'stok', pre: 'MS', div: 'Gudang & Logistik', flow: 'post',
  head: HEAD().concat([F('jenis', 'Jenis mutasi', 'sel', 'Jenis mutasi|Masuk = penerimaan tanpa PO. Keluar = pemakaian non-produksi. Penyesuaian = hasil stock opname (isi selisih, boleh minus). Transfer = pindah gudang.', { opts: ['Masuk', 'Keluar', 'Penyesuaian', 'Transfer'], req: 1 }), F('gud', 'Gudang', 'text', T.gud), F('ke', 'Gudang tujuan', 'text', 'Gudang tujuan|Hanya untuk transfer. Format: Basecamp / Unit.'), F('lawan', 'Akun lawan', 'acc', 'Akun lawan|Masuk: sumber barang. Keluar: akun biaya pemakaian. Kosong = otomatis.'), F('ket', 'Keterangan', 'area', T.ket, { w: 'w4' })]),
  lines: { cols: LN_ITEM({ f: x => x.jenis !== 'Jasa' }) }, total: d => totals(d),
  jr(doc, ctx) {
    const d = doc.data, out = [], wh = whOf(d);
    (d.lines || []).forEach(l => {
      const it = itemOf(l.item); if (!it) return; const ia = it.jenis === 'Produk' ? '116.07' : AC.invB(d, it); let q = num(l.qty);
      if (d.jenis === 'Masuk' || (d.jenis === 'Penyesuaian' && q > 0)) { const v = round(q * (num(l.harga) || 0)); ctx.stockIn(doc, l.item, wh, q, v); out.push({ a: ia, d: v, ket: it.nama }, { a: d.lawan || (d.jenis === 'Masuk' ? '333.01' : '521.08'), c: v }); }
      else if (d.jenis === 'Keluar' || d.jenis === 'Penyesuaian') { const v = ctx.stockOut(doc, l.item, wh, Math.abs(q)); out.push({ a: d.lawan || (d.jenis === 'Keluar' ? AC.cost(d, 'B') : '521.08'), d: v, ket: it.nama }, { a: ia, c: v }); }
      else if (d.jenis === 'Transfer') { const v = ctx.stockOut(doc, l.item, wh, q); ctx.stockIn(doc, l.item, d.ke || wh, q, v); }
    });
    return out;
  },
  print: { title: 'BUKTI MUTASI STOK', sign: ['Gudang,', 'Diketahui,'] },
});

/* ===== PROYEK ===== */
def('rab', {
  t: 'RAB Proyek', long: 'RAB / Penawaran Tender', mod: 'pry', pre: 'RAB', div: 'Proyek',
  head: [F('no', 'Nomor', 'no', T.no), F('tgl', 'Tanggal', 'date', T.tgl, { req: 1 }), F('proj', 'Proyek', 'proj', T.proj, { req: 1, w: 'w2' }), F('jenis', 'Jenis', 'sel', 'Jenis RAB|Penawaran Tender dibuat sebelum kontrak. RAB Kontrak = nilai resmi. Addendum menambah/mengurangi pekerjaan.', { opts: ['Penawaran Tender', 'RAB Kontrak', 'Addendum'], req: 1 }), F('ppn', 'PPN (%)', 'sel', T.ppn, { opts: PPN_OPTS, def: '11' }), F('ket', 'Keterangan', 'area', T.ket, { w: 'w4' })],
  lines: { cols: [L('kode', 'No.', 'text', 'Nomor item|Nomor pekerjaan di BoQ.', { w: 70 }), L('uraian', 'Uraian pekerjaan', 'text', 'Uraian|Item pekerjaan BoQ.', { w: 320 }), L('qty', 'Volume', 'qty', 'Volume|Volume kontrak.', { w: 90 }), L('sat', 'Satuan', 'text', 'Satuan|M3, M2, Ton, LS.', { w: 70 }), L('harga', 'Harga satuan', 'money', 'Harga satuan|Harga jual per satuan.', { w: 130 }), L('jml', 'Jumlah (Rp)', 'calc', 'Jumlah|Volume × harga.', { w: 140 })] },
  total: d => totals(d), next: ['rap'], unitless: 1,
  print: { title: 'RENCANA ANGGARAN BIAYA', sign: ['Disusun,', 'Diperiksa,', 'Disetujui,'] },
});
def('rap', {
  t: 'RAP Proyek', long: 'RAP (Rencana Anggaran Pelaksanaan)', mod: 'pry', pre: 'RAP', div: 'Proyek', src: ['rab'],
  head: [F('no', 'Nomor', 'no', T.no), F('tgl', 'Tanggal', 'date', T.tgl, { req: 1 }), F('proj', 'Proyek', 'proj', T.proj, { req: 1, w: 'w2' }), F('ref', 'RAB', 'ref:rab', 'RAB acuan|RAB kontrak yang dianggarkan.'), F('ket', 'Keterangan', 'area', 'Keterangan|RAP yang sudah Posting menjadi batas anggaran BPPB, PO dan SPK proyek.', { w: 'w4' })],
  lines: { cols: [L('uraian', 'Pekerjaan', 'text', 'Pekerjaan|Item pekerjaan dari RAB.', { w: 200 }), L('buaso', 'BUASO', 'sel', T.buaso, { w: 70, opts: ['B', 'U', 'A', 'S', 'O'] }), L('item', 'Sumber daya', 'item', 'Sumber daya|Bahan, upah, alat, subkon atau overhead.', { w: 220 }), L('qty', 'Volume', 'qty', 'Volume|Volume pekerjaan × koefisien.', { w: 90 }), L('sat', 'Satuan', 'sat', 'Satuan|Mengikuti item.', { w: 60, ro: 1 }), L('harga', 'Harga', 'money', 'Harga|Harga anggaran.', { w: 120 }), L('jml', 'Anggaran (Rp)', 'calc', 'Anggaran|Volume × harga.', { w: 130 })] },
  total: d => totals(d), unitless: 1,
  print: { title: 'RENCANA ANGGARAN PELAKSANAAN', sign: ['Disusun,', 'Disetujui,'] },
});
def('opn', {
  t: 'Opname Progress Proyek', mod: 'pry', pre: 'OPN', div: 'Proyek',
  head: [F('no', 'Nomor', 'no', T.no), F('tgl', 'Tanggal', 'date', T.tgl, { req: 1 }), F('proj', 'Proyek', 'proj', T.proj, { req: 1, w: 'w2' }), F('progres', 'Progress kumulatif (%)', 'num', 'Progress fisik kumulatif|Persentase pekerjaan selesai sampai tanggal ini menurut berita acara.', { req: 1 }), F('periode', 'Periode', 'text', 'Periode|Rentang tanggal progress.'), F('ket', 'Keterangan', 'area', 'Keterangan|Saat Posting pendapatan diakui sebesar selisih progress × nilai kontrak, dan biaya proyek yang sudah terjadi dibebankan ke harga pokok.', { w: 'w4' })],
  total: d => { const p = D.get(d.proj), nk = p ? num(p.data.nilai) : 0, prev = prevProgress(d); return { nk, prev, now: num(d.progres), total: round(nk * (num(d.progres) - prev) / 100) }; },
  next: ['ip'], unitless: 1,
  check(d, id) { const prev = prevProgress(d, id); if (num(d.progres) < prev) return { err: `Progress kumulatif lebih kecil dari opname sebelumnya (${prev}%).` }; if (num(d.progres) > 100) return { err: 'Progress melebihi 100%.' }; },
  jr(doc) {
    const d = doc.data, t = DT.opn.total(d), b = balances({ proj: d.proj, to: d.tgl })['116.05'];
    return [{ a: '112.05', d: t.total, ref: d.proj, proj: d.proj, unit: 'PRY' }, { a: '411.01', c: t.total, proj: d.proj, unit: 'PRY' }, { a: '511.01', d: b ? b.bal : 0, proj: d.proj, unit: 'PRY' }, { a: '116.05', c: b ? b.bal : 0, proj: d.proj, unit: 'PRY' }];
  },
  print: { title: 'BERITA ACARA OPNAME PROGRESS', sign: ['Pelaksana,', 'Konsultan,', 'Pemberi kerja,'] },
});
def('ip', {
  t: 'Invoice Proyek', long: 'Invoice Proyek (Uang Muka / Termin)', mod: 'pry', pre: 'IP', div: 'Keuangan', src: ['opn'],
  head: [F('no', 'Nomor', 'no', T.no), F('tgl', 'Tanggal', 'date', T.tgl, { req: 1 }), F('proj', 'Proyek', 'proj', T.proj, { req: 1, w: 'w2' }), F('jenis', 'Jenis', 'sel', 'Jenis tagihan|Uang Muka = tagihan DP kontrak. Termin = tagihan progress dari opname.', { opts: ['Termin', 'Uang Muka'], req: 1 }), F('ref', 'Opname', 'ref:opn', 'Opname progress|Dasar tagihan termin.'), F('cust', 'Pemberi kerja', 'cust', T.cust), F('ppn', 'PPN (%)', 'sel', T.ppn, { opts: PPN_OPTS, def: '11' }), F('ret', 'Retensi (%)', 'num', 'Retensi|Ditahan pemberi kerja, dicatat sebagai Piutang Retensi.'), F('um', 'Potong uang muka (Rp)', 'money', T.um), F('fp', 'No. faktur pajak', 'text', 'Faktur pajak|Nomor seri faktur keluaran.'), F('top', 'Termin (hari)', 'num', T.top), F('ket', 'Keterangan', 'area', T.ket, { w: 'w4' })],
  lines: { cols: [L('uraian', 'Uraian', 'text', 'Uraian|Mis. Termin 2 (progress 40%).', { w: 400 }), L('jumlah', 'Nilai (Rp)', 'money', 'Nilai|Dasar pengenaan sebelum PPN.', { w: 160 })] },
  total: d => totals(d, { amt: l => num(l.jumlah) }), next: ['ci'], party: 'cust', unitless: 1, due: 1,
  check(d, id) { const t = totals(d, { amt: l => num(l.jumlah) }); if (num(d.um) > t.gross) return { err: 'Potongan uang muka melebihi total tagihan.' }; const dp = sum(D.live('ip').filter(x => x.id !== id && x.data.proj === d.proj && x.data.jenis === 'Uang Muka'), x => totals(x.data, { amt: l => num(l.jumlah) }).sub); const used = sum(D.live('ip').filter(x => x.id !== id && x.data.proj === d.proj && x.data.jenis === 'Termin'), x => num(x.data.um)); if (num(d.um) > dp - used + 1) return { err: `Potongan uang muka melebihi sisa uang muka proyek (${rpx(dp - used)}).` }; },
  jr(doc) {
    const d = doc.data, t = totals(d, { amt: l => num(l.jumlah) }), x = { proj: d.proj, unit: 'PRY' };
    if (d.jenis === 'Uang Muka') return [Object.assign({ a: '112.01', d: t.gross, ref: doc.id, pty: d.cust }, x), Object.assign({ a: '212.01', c: t.sub, ref: d.proj, pty: d.cust }, x), Object.assign({ a: '214.06', c: t.ppn }, x)];
    return [Object.assign({ a: '112.01', d: t.total, ref: doc.id, pty: d.cust }, x), Object.assign({ a: '112.06', d: t.ret, ref: d.proj, pty: d.cust }, x), Object.assign({ a: '212.01', d: t.um, ref: d.proj, pty: d.cust }, x), Object.assign({ a: '112.05', c: t.sub, ref: d.proj }, x), Object.assign({ a: '214.06', c: t.ppn }, x)];
  },
  print: { title: 'INVOICE PROYEK', sign: ['Hormat kami,'], terbilang: 1, bank: 1 },
});
def('rapu', {
  t: 'Anggaran Unit (RAPU)', mod: 'beli', pre: 'RAPU', div: 'PPIC & Pengadaan',
  head: HEAD().concat([F('tahun', 'Tahun anggaran', 'num', 'Tahun|Anggaran berlaku untuk tahun ini.', { req: 1 }), F('ket', 'Keterangan', 'area', 'Keterangan|RAPU yang sudah Posting menjadi batas BPPB/PO/SPK unit per jenis BUASO dalam tahun berjalan.', { w: 'w4' })]),
  lines: { cols: [L('buaso', 'BUASO', 'sel', T.buaso, { w: 80, opts: ['B', 'U', 'A', 'S', 'O'] }), L('uraian', 'Uraian', 'text', 'Uraian|Pos anggaran.', { w: 320 }), L('jumlah', 'Anggaran (Rp)', 'money', 'Anggaran|Plafon tahunan.', { w: 160 })] },
  total: d => totals(d, { amt: l => num(l.jumlah) }),
  print: { title: 'RENCANA ANGGARAN UNIT', sign: ['Disusun,', 'Disetujui,'] },
});

/* ===== SDM & ASET ===== */
def('gaji', {
  t: 'Penggajian', mod: 'sdm', pre: 'GJ', div: 'HRD & Umum',
  head: [F('no', 'Nomor', 'no', T.no), F('tgl', 'Tanggal', 'date', T.tgl, { req: 1 }), F('periode', 'Periode', 'month', 'Periode gaji|Bulan gaji.', { req: 1 }), F('bc', 'Basecamp', 'bc', 'Basecamp|Kosongkan untuk semua lokasi.'), F('ket', 'Keterangan', 'area', T.ket, { w: 'w4' })],
  lines: { cols: [L('emp', 'Karyawan', 'emp', 'Karyawan|Karyawan aktif.', { w: 220 }), L('gaji', 'Gaji pokok', 'money', 'Gaji pokok|Sesuai master karyawan.', { w: 120 }), L('tunj', 'Tunjangan & lembur', 'money', 'Tunjangan|Tunjangan, uang makan, lembur.', { w: 120 }), L('bpjs', 'Potongan BPJS', 'money', 'BPJS|Iuran BPJS bagian karyawan.', { w: 110 }), L('pph21', 'PPh 21', 'money', 'PPh 21|Pajak penghasilan karyawan dipotong perusahaan.', { w: 100 }), L('neto', 'Diterima', 'ro$', 'Gaji bersih|Gaji + tunjangan − BPJS − PPh 21.', { w: 120 })] },
  total: d => { const g = sum(d.lines || [], l => num(l.gaji) + num(l.tunj)); const p = sum(d.lines || [], l => num(l.bpjs) + num(l.pph21)); return { sub: g, total: g - p }; },
  pay: 1,
  jr(doc) {
    const d = doc.data, out = [];
    (d.lines || []).forEach(l => { const e = D.get(l.emp), ed = e ? e.data : {}; const a = ed.unit === 'PRY' ? '116.05' : ed.unit === 'HO' || !ed.unit ? '611.01' : ed.kat === 'Produksi' ? '521.04' : '631.01'; out.push({ a, d: num(l.gaji) + num(l.tunj), unit: ed.unit || 'HO', bc: ed.bc || '', ket: ed.nama }); });
    out.push({ a: '215.04', c: sum(d.lines || [], l => num(l.bpjs)) }, { a: '214.02', c: sum(d.lines || [], l => num(l.pph21)) }, { a: '215.01', c: DT.gaji.total(d).total, ref: doc.id, pty: 'Karyawan' });
    return out;
  },
  print: { title: 'DAFTAR GAJI', sign: ['HRD,', 'Keuangan,', 'Direktur,'], orient: 'l' },
});
def('dep', {
  t: 'Proses Penyusutan', mod: 'aset', pre: 'DEP', div: 'Akuntansi & Pajak', flow: 'post',
  head: [F('no', 'Nomor', 'no', T.no), F('tgl', 'Tanggal', 'date', 'Tanggal|Akhir bulan periode penyusutan.', { req: 1 }), F('periode', 'Periode', 'month', 'Periode|Bulan yang disusutkan. Sistem menghitung garis lurus untuk semua aset aktif.', { req: 1 }), F('ket', 'Keterangan', 'area', T.ket, { w: 'w4' })],
  total: d => ({ total: sum(depRows(d.periode), r => r.v) }),
  check(d, id) { if (D.live('dep').some(x => x.id !== id && x.data.periode === d.periode)) return { err: 'Penyusutan periode ini sudah diproses.' }; },
  jr(doc) {
    const out = [];
    depRows(doc.data.periode).forEach(r => { out.push({ a: r.beban, d: r.v, unit: r.unit, ket: r.nama }, { a: r.akm, c: r.v, unit: r.unit }); });
    return out;
  },
  print: { title: 'DAFTAR PENYUSUTAN', sign: ['Akuntansi,', 'Disetujui,'] },
});

/* ---------- pembantu aturan ---------- */
const GRUP_ACC = { 'Tanah': ['121.01', '', ''], 'Bangunan': ['121.02', '122.02', '616.01'], 'Alat Berat': ['121.03', '122.03', '521.01'], 'Mesin & Instalasi': ['121.04', '122.04', '521.01'], 'Kendaraan': ['121.05', '122.05', '521.01'], 'Inventaris': ['121.06', '122.06', '616.01'] };
function depRows(per) {
  if (!per) return [];
  const end = monthEnd(per), out = [];
  D.all('aset').forEach(a => {
    const x = a.data, g = GRUP_ACC[x.grup]; if (!g || !g[1] || !x.tgl || x.tgl > end || ['Terjual', 'Dihapus'].includes(x.status)) return;
    const hp = num(x.hp), life = num(x.umur) * 12; if (!hp || !life) return;
    const m = hp / life, start = x.akPer && x.akPer > x.tgl ? x.akPer : x.tgl;
    const [ys, ms] = start.split('-').map(Number), [ye, me] = per.split('-').map(Number), elapsed = (ye - ys) * 12 + (me - ms);
    if (elapsed < 1) return;
    const base = x.akPer && x.akPer > x.tgl ? num(x.akAwal) : 0, before = Math.min(hp, base + m * (elapsed - 1));
    const v = round(Math.min(m, hp - before)); if (v <= 0) return;
    const prod = UNITS.includes(x.unit) || x.unit === 'DPK';
    out.push({ id: a.id, kode: x.kode, nama: x.nama, grup: x.grup, unit: x.unit || 'HO', v, akm: g[1], beban: prod ? '521.01' : '616.01', ak: round(before + v), nb: round(hp - before - v) });
  });
  return out;
}
function prevProgress(d, id) { return Math.max(0, ...D.live('opn').filter(o => o.id !== id && o.data.proj === d.proj && o.data.st === 'posted' && (o.data.tgl || '') <= (d.tgl || '9')).map(o => num(o.data.progres))); }
/* sisa jumlah baris terhadap dokumen sumber */
function checkRemain(d, srcKind, id) {
  for (const l of d.lines || []) {
    if (!l.sd || !l.sk) continue;
    const src = D.get(l.sd); if (!src) continue;
    const sl = (src.data.lines || []).find(x => x.k === l.sk); if (!sl) continue;
    const kinds = DT[src.kind].consume || [];
    const mine = sum(d.lines.filter(x => x.sd === l.sd && x.sk === l.sk), x => num(x.qty));
    const others = consumedExcept(l.sd, l.sk, kinds, id);
    if (others + mine > num(sl.qty) + 1e-6) return { err: `Jumlah ${(itemOf(l.item) || {}).nama || l.uraian || ''} melebihi sisa ${DT[src.kind].t} ${src.data.no || ''} (sisa ${fmtQ(num(sl.qty) - others)}).` };
  }
}
function consumedExcept(srcId, key, kinds, id) {
  let q = 0; kinds.forEach(k => D.live(k).forEach(c => { if (c.id === id) return; (c.data.lines || []).forEach(l => { if (l.sd === srcId && l.sk === key) q += num(l.qty); }); }));
  return q;
}
const remainOf = (src, line) => round(num(line.qty) - consumedExcept(src.id, line.k, DT[src.kind].consume || [], null), 6);
/* kontrol anggaran: RAP untuk proyek, RAPU untuk unit */
function budgetCheck(d, id) {
  const t = totals(d).sub; if (!t) return;
  const b = d.buaso || 'B', yr = (d.tgl || today()).slice(0, 4);
  const kindsUsed = ['po', 'spk'];
  if (d.proj) {
    const raps = D.live('rap').filter(r => r.data.proj === d.proj && ['disetujui', 'posted'].includes(r.data.st)); if (!raps.length) return { warn: 'Proyek belum memiliki RAP yang Posting. Pengadaan tidak terkontrol anggaran.' };
    const bud = sum(raps.flatMap(r => r.data.lines || []).filter(l => l.buaso === b), l => num(l.qty) * num(l.harga));
    const used = sum(kindsUsed.flatMap(k => D.live(k)).filter(x => x.id !== id && x.data.proj === d.proj && (x.data.buaso || 'B') === b), x => totals(x.data).sub);
    if (used + t > bud + 1) return { warn: `Melebihi sisa anggaran RAP ${b}: anggaran ${rpx(bud)}, terpakai ${rpx(used)}, sisa ${rpx(bud - used)}.` };
  } else if (UNITS.includes(d.unit)) {
    const r = D.live('rapu').filter(x => x.data.unit === d.unit && String(x.data.tahun) === yr && ['disetujui', 'posted'].includes(x.data.st) && (!x.data.bc || x.data.bc === d.bc)); if (!r.length) return;
    const bud = sum(r.flatMap(x => x.data.lines || []).filter(l => l.buaso === b), l => num(l.jumlah));
    const used = sum(kindsUsed.flatMap(k => D.live(k)).filter(x => x.id !== id && !x.data.proj && x.data.unit === d.unit && (x.data.tgl || '').startsWith(yr) && (x.data.buaso || 'B') === b), x => totals(x.data).sub);
    if (used + t > bud + 1) return { warn: `Melebihi sisa anggaran RAPU ${d.unit} ${b} ${yr}: sisa ${rpx(bud - used)}.` };
  }
}
/* hutang yang bisa diajukan/dibayar */
const PAYK = ['pi', 'dc', 'umb', 'ro', 'kb', 'gaji'];
function payAcc(ref) { const L = ledger(); const r = Object.values(L.ap).find(x => x.ref === ref && x.kre > 0 && !/^117/.test(x.a)); return r ? r.a : '215.02'; }
function payOpen(ref, exceptId, kind) {
  const L = ledger(); let o = 0; Object.values(L.ap).forEach(x => { if (x.ref === ref && !/^117/.test(x.a)) o += x.kre - x.deb; });
  if (kind !== 'co') { // pengajuan lain yang belum dibayar ikut mengurangi
    D.live('pgj').forEach(p => { if (p.id === exceptId || ['ditolak'].includes(p.data.st)) return; const paid = D.live('co').some(c => c.data.ref === p.id && c.data.st === 'posted'); if (paid) return; (p.data.lines || []).forEach(l => { if (l.ref === ref) o -= num(l.jumlah); }); });
  }
  return round(o);
}
const payLabel = ref => { const d = ref && D.get(ref); return d ? DT[d.kind].t + ' ' + (d.data.no || '') : (ref || ''); };
function payables() { // dokumen hutang terbuka
  const L = ledger(), m = {};
  Object.values(L.ap).forEach(x => { if (/^117/.test(x.a)) return; const d = D.get(x.ref); if (!d || !PAYK.includes(d.kind)) return; m[x.ref] = (m[x.ref] || 0) + x.kre - x.deb; });
  return Object.entries(m).filter(([, v]) => v > 0.5).map(([ref, v]) => ({ ref, sisa: round(v), d: D.get(ref) }));
}
/* dokumen hutang dapat langsung diajukan pembayarannya */
PAYK.forEach(k => { DT[k].next = (DT[k].next || []).concat('pgj'); });
