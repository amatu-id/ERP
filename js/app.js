/* Login & daftar, kerangka aplikasi, menu, beranda, pengaturan. */
'use strict';
const helpLink = () => waLink(ADMIN_WA, 'Halo Admin, saya butuh bantuan untuk aplikasi ' + APPNAME + '.');
const LOGIN_ERR = {
  name: 'Nama pengguna 3–32 karakter: huruf kecil, angka, titik, garis bawah atau minus.', pass: 'Password minimal 6 karakter.', wrong: 'Password salah.',
  locked: 'Terlalu banyak percobaan salah. Coba lagi 15 menit lagi.', noreg: 'Akun belum terdaftar. Pilih "Daftar Akun" dan masukkan kode referral.',
  ref: 'Kode referral salah. Belum punya kode? Hubungi admin.', taken: 'Nama pengguna sudah dipakai. Pilih nama lain, atau Masuk bila itu akun Anda.', off: 'Akun dinonaktifkan. Hubungi admin.',
};
function showAuth(msg, mode) {
  document.body.className = 'auth';
  $('#app').innerHTML = `<div class="authw"><aside class="brand"><div class="bgrid"></div><div class="bin">
    <div class="blogo"><img src="assets/logo.png" alt="Logo perusahaan"></div>
    <h1>Enterprise Resource Planning</h1><h2>Sistem Terintegrasi Perusahaan Kontraktor</h2><p>${esc(company().nama || 'PT. Armada Hada Graha')}</p>
    <ul class="bmods">${[['Marketing', 'SPH · SO · Invoice'], ['Produksi', 'AMP · CMP · SCP · PCP'], ['Pengadaan', 'BPPB · PO · SPK'], ['Proyek', 'RAB · RAP · Termin'], ['Keuangan', 'Kas · Hutang · Piutang'], ['Akuntansi', 'Jurnal · Neraca · L/R']].map(x => `<li><b>${x[0]}</b>${x[1]}</li>`).join('')}</ul>
    <div class="bfoot">Trust and Integrity</div></div></aside>
    <main class="authm"><div class="acard"><img class="amark" src="assets/logo.png" alt=""><div class="atabs" role="tablist"><button data-at="in" class="on" role="tab">Masuk</button><button data-at="up" role="tab">Daftar Akun</button><i></i></div><div class="abody"></div>
    <a class="ahelp" target="_blank" rel="noopener" href="${esc(helpLink())}">${ic('wa')}<span>Butuh bantuan? Hubungi admin <b>+62 822-9977-4825</b></span></a></div>
    <p class="acopy">&copy; ${new Date().getFullYear()} ${esc(company().nama || 'PT. Armada Hada Graha')}</p></main></div>`;
  const body = $('.abody');
  const draw = t => {
    $$('[data-at]').forEach(b => b.classList.toggle('on', b.dataset.at === t));
    $('.atabs i').style.transform = `translateX(${t === 'in' ? 0 : 100}%)`;
    body.innerHTML = t === 'in'
      ? `<form class="aform" autocomplete="on"><h3>Selamat datang</h3><p class="muted">Masuk dengan nama pengguna yang terdaftar.</p>${msg ? `<div class="amsg">${esc(msg)}</div>` : ''}
        <label>Nama pengguna<input name="name" autocomplete="username" autocapitalize="none" spellcheck="false" required placeholder="mis. budi" data-tip="Nama pengguna|Nama yang dibuat saat daftar akun. Huruf kecil tanpa spasi."></label>
        <label>Password<div class="pw"><input name="pass" type="password" autocomplete="current-password" required data-tip="Password|Minimal 6 karakter. Lupa password? Minta admin mereset."><button type="button" class="ib sm" data-eye aria-label="Lihat password">${ic('eye')}</button></div></label>
        <label class="chk"><input type="checkbox" name="rem" checked> Tetap masuk di perangkat ini</label>
        <button class="btn pri block" type="submit">Masuk</button><p class="muted sm">Belum punya akun? <a href="#" data-sw="up">Daftar akun</a> dengan kode referral dari admin.</p></form>`
      : `<form class="aform" autocomplete="off"><h3>Daftar akun baru</h3><p class="muted">Buat nama pengguna dan password, lalu masukkan kode referral dari admin.</p>
        <label>Nama lengkap<input name="nama" required placeholder="Nama sesuai KTP" data-tip="Nama lengkap|Tampil di dokumen dan riwayat persetujuan."></label>
        <div class="row2"><label>Nama pengguna<input name="name" autocapitalize="none" spellcheck="false" required placeholder="mis. budi" data-tip="Nama pengguna|3–32 karakter: huruf kecil, angka, titik, garis bawah atau minus. Dipakai untuk masuk."></label>
        <label>Divisi<select name="divisi" data-tip="Divisi|Bagian tempat Anda bekerja. Admin dapat mengubahnya.">${DIVISI.map(d => `<option>${d}</option>`).join('')}</select></label></div>
        <div class="row2"><label>Password<input name="pass" type="password" autocomplete="new-password" required minlength="6" placeholder="minimal 6 karakter" data-tip="Password|Minimal 6 karakter."></label>
        <label>Ulangi password<input name="pass2" type="password" autocomplete="new-password" required data-tip="Ulangi password|Harus sama dengan password."></label></div>
        <label>Kode referral<input name="ref" required autocomplete="off" spellcheck="false" placeholder="Masukkan kode referral dari admin" data-tip="Kode referral|Kode pendaftaran dari admin. Tanpa kode yang benar akun tidak bisa dibuat."></label>
        <button class="btn pri block" type="submit">Daftar & Masuk</button><p class="muted sm">Belum punya kode referral? Hubungi admin melalui WhatsApp di bawah.</p></form>`;
    const f = $('form', body);
    const eye = $('[data-eye]', f); if (eye) eye.onclick = () => { const i = $('[name=pass]', f); i.type = i.type === 'password' ? 'text' : 'password'; };
    const sw = $('[data-sw]', f); if (sw) sw.onclick = e => { e.preventDefault(); msg = ''; draw('up'); };
    f.onsubmit = async e => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(f)), btn = $('button[type=submit]', f);
      const err = m => { let el = $('.amsg', f); if (!el) { el = document.createElement('div'); el.className = 'amsg'; f.insertBefore(el, f.children[2]); } el.textContent = m; el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); };
      const name = String(fd.name || '').trim().toLowerCase();
      if (!/^[a-z0-9._-]{3,32}$/.test(name)) return err(LOGIN_ERR.name);
      if ((fd.pass || '').length < (t === 'up' ? 6 : 1)) return err(LOGIN_ERR.pass);
      if (t === 'up') { if (fd.pass !== fd.pass2) return err('Ulangi password tidak sama.'); if (!String(fd.ref || '').trim()) return err('Isi kode referral. Belum punya kode? Hubungi admin.'); }
      btn.classList.add('busy');
      try {
        const r = t === 'in' ? await rpc('erp_login', { p_name: name, p_pass: fd.pass }) : await rpc('erp_register', { p_name: name, p_pass: fd.pass, p_ref: String(fd.ref).trim(), p_nama: fd.nama, p_divisi: fd.divisi, p_jabatan: '' });
        if (r.err) { btn.classList.remove('busy'); if (r.err === 'noreg') { msg = LOGIN_ERR.noreg; return draw('up'); } return err(LOGIN_ERR[r.err] || r.err); }
        S.token = r.token; S.user = r.user;
        if (fd.rem !== undefined || t === 'up') { lsSet(LSP + 'token', r.token); lsSet(LSP + 'user', r.user); } else { lsDel(LSP + 'token'); sessionStorage.setItem(LSP + 'token', r.token); }
        startApp();
      } catch (e2) { btn.classList.remove('busy'); err('Tidak dapat terhubung ke server. Periksa koneksi internet.'); }
    };
    setTimeout(() => { const i = $('input', f); i && innerWidth > 760 && i.focus(); }, 60);
  };
  $$('[data-at]').forEach(b => b.onclick = () => { msg = ''; draw(b.dataset.at); });
  draw(mode || 'in');
}
function authLost() {
  clearInterval(S.timer); S.token = ''; lsDel(LSP + 'token'); IDB.clear(); S.docs.clear(); S.seq = 0;
  tabsReset(); showAuth('Sesi berakhir. Silakan masuk lagi.');
}
async function logout() {
  if (QUEUE.length && !(await ask('Keluar', 'Masih ada perubahan yang belum terkirim ke server. Tetap keluar?', 'Keluar', 1))) return;
  try { await rpc('erp_logout', { p_token: S.token }); } catch { }
  clearInterval(S.timer); S.token = ''; S.user = null; lsDel(LSP + 'token'); lsDel(LSP + 'user'); lsDel(LSP + 'queue'); QUEUE = []; await IDB.clear(); S.docs.clear(); S.seq = 0;
  tabsReset(); lsDel(LSP + 'tabs'); showAuth();
}

/* ---------- menu ---------- */
const NAV = [
  ['home', 'Beranda', 'home', '#/', 'Ringkasan kinerja, tugas yang menunggu tindakan Anda, dan posisi proses per unit.'],
  ['cari', 'Cari Dokumen', 'search', '#/cari', 'Cari dokumen di semua modul: nomor, customer/vendor, keterangan, dokumen sumber, pembuat.'],
  ['road', 'Roadmap Proses', 'road', '#/roadmap', 'Lampu indikator posisi setiap pesanan, pengadaan, proyek dan kasbon: berhenti di divisi mana.'],
  ['jual', 'Marketing & Penjualan', 'tag', [['sph', 'Penawaran (SPH)'], ['so', 'Sales Order'], ['sj', 'Surat Jalan'], ['si', 'Sales Invoice'], ['ts', 'Timesheet Alat (DPK)'], ['cust', 'Customer'], ['r:sorek', 'Monitoring SO'], ['r:sph', 'Penawaran & Konversi']]],
  ['prod', 'Produksi Basecamp', 'hard', [['wo', 'Work Order'], ['mu', 'Pemakaian Bahan'], ['pr', 'Hasil Produksi'], ['bom', 'BOM / Job Mix'], ['mt', 'Perawatan Alat'], ['r:prod', 'Laporan Produksi']]],
  ['beli', 'Pengadaan', 'cart', [['bppb', 'BPPB'], ['po', 'Purchase Order'], ['spk', 'SPK'], ['umb', 'Uang Muka Pembelian'], ['rcv', 'Penerimaan Barang'], ['ops', 'Opname SPK'], ['pi', 'Faktur Pembelian'], ['dc', 'Direct Cost'], ['rapu', 'Anggaran Unit (RAPU)'], ['vend', 'Vendor'], ['r:mon', 'Monitoring Pengadaan']]],
  ['stok', 'Gudang & Persediaan', 'box', [['r:stok', 'Posisi Stok'], ['r:kartu', 'Kartu Stok'], ['stk', 'Mutasi Stok'], ['item', 'Item Barang & Jasa'], ['bc', 'Basecamp & Lokasi'], ['r:mutasi', 'Mutasi Persediaan']]],
  ['pry', 'Proyek', 'flow', [['proj', 'Daftar Proyek'], ['rab', 'RAB / Tender'], ['rap', 'RAP'], ['opn', 'Opname Progress'], ['ip', 'Invoice Proyek'], ['r:mproj', 'Monitoring Proyek'], ['r:lrp', 'Laba Rugi Proyek']]],
  ['kas', 'Keuangan', 'wallet', [['ci', 'Kas Masuk'], ['pgj', 'Pengajuan Pembayaran'], ['co', 'Kas Keluar'], ['tf', 'Transfer Kas & Bank'], ['ro', 'Request Order'], ['kb', 'Kasbon'], ['kbr', 'Pertanggungjawaban Kasbon'], ['r:kas', 'Kas & Bank Harian'], ['r:ar', 'Umur Piutang'], ['r:ap', 'Umur Hutang'], ['r:pgjrek', 'Rekap Pengajuan']]],
  ['akt', 'Akuntansi', 'book', [['coa', 'Chart of Accounts (COA)'], ['ju', 'Jurnal Umum'], ['r:jr', 'Daftar Jurnal'], ['r:bb', 'Buku Besar'], ['r:tb', 'Neraca Saldo'], ['r:nrc', 'Neraca'], ['r:lr', 'Laba Rugi'], ['r:ak', 'Arus Kas'], ['r:ppn', 'Rekap PPN']]],
  ['sdm', 'SDM & Aset', 'user', [['emp', 'Karyawan'], ['gaji', 'Penggajian'], ['aset', 'Aset Tetap'], ['dep', 'Proses Penyusutan'], ['r:aset', 'Daftar Aset & Nilai Buku']]],
  ['rep', 'Semua Laporan', 'chart', '#/r', 'Daftar seluruh laporan keuangan dan operasional.'],
  ['sop', 'SOP & Prosedur', 'sop', '#/sop', 'Flowchart dan prosedur kerja per divisi, terhubung ke menu ERP.'],
  ['set', 'Pengaturan', 'gear', '#/set', 'Profil perusahaan, pengguna & hak akses, kode referral, bagan akun.'],
];
const NAV_OPEN = new Set((lsGet(LSP + 'nav', ['jual']) || []).slice(0, 1)); // satu grup menu terbuka pada satu waktu
const PAGES = { coa: ['#/coa', 'Chart of Accounts (COA)|Indeks/daftar induk seluruh akun keuangan di buku besar: hierarki induk–rinci, saldo awal, mutasi dan saldo akhir per periode akuntansi. Tambah, ubah atau nonaktifkan akun.'] };
const navHref = x => PAGES[x] ? PAGES[x][0] : x.startsWith('r:') ? '#/r/' + x.slice(2) : '#/d/' + x;
function navTip(x) { if (PAGES[x]) return PAGES[x][1]; if (x.startsWith('r:')) { const r = R[x.slice(2)]; return r ? r.tip || r.t : ''; } const t = DT[x]; return t ? (t.long || t.t) + '|' + (t.div ? 'Dikerjakan oleh ' + t.div + '. ' : '') + ({ appr: 'Alur: Draft → Diajukan → Disetujui' + (t.jr ? ' → Posting.' : '.'), post: 'Alur: Draft → Posting.', pgj: 'Alur: Pengajuan → Rencana Bayar → LPB direksi → Kas Keluar.', none: 'Data master.' }[t.flow] || '') : ''; }
function shell() {
  document.body.className = '';
  const u = S.user;
  $('#app').innerHTML = `<div class="shell"><aside class="side"><div class="sbrand"><img src="assets/mark.png" onerror="this.src='assets/logo.png'" alt=""><div><b>ERP Kontraktor</b><span>${esc(company().singkat || 'PT. Armada Hada Graha')}</span></div></div>
    <nav class="snav">${NAV.map(n => Array.isArray(n[3]) ? `<div class="sgrp ${NAV_OPEN.has(n[0]) ? 'open' : ''}" data-g="${n[0]}"><button class="sgh">${ic(n[2])}${esc(n[1])}${ic('chev', 'ic ch')}</button><div class="sitems">${n[3].map(([k, l]) => `<a href="${navHref(k)}" data-nav="${k}" data-tip="${esc(navTip(k))}">${esc(l)}</a>`).join('')}</div></div>` : (n[0] === 'set' && !can.admin() && !can.director() ? '' : `<div class="sgrp"><a class="sgh" href="${n[3]}" data-nav="${n[0]}" data-tip="${esc(n[1] + '|' + n[4])}">${ic(n[2])}${esc(n[1])}</a></div>`)).join('')}</nav>
    <div class="sfoot">Versi 1.0 · data tersimpan di server</div></aside>
    <div class="main"><header class="top"><button class="ib menu" id="b-menu" aria-label="Menu" data-tip="Menu|Tampilkan atau sembunyikan menu samping (layar penuh).">${ic('menu')}</button><div class="crumb" id="crumb"></div>
    <div class="gsrch"><span>${ic('search')}</span><input id="gq" placeholder="Cari dokumen, customer, vendor" autocomplete="off" data-tip="Pencarian cepat|Cari nomor dokumen, nama customer, vendor, item atau proyek. Tekan Enter untuk melihat semua hasil."><div class="gres hide" id="gres"></div></div>
    <div class="sync" id="sync"></div>
    ${bellHTML()}
    <button class="ubtn" id="b-user" data-tip="${esc(u.nama + '|' + (ROLES[u.role] || u.role) + (u.divisi ? ' · ' + u.divisi : '') + '. Klik untuk profil, ganti password atau keluar.')}"><span class="av">${esc((u.nama || u.uname).slice(0, 1).toUpperCase())}</span><span><b>${esc(u.nama)}</b><small>${esc(ROLES[u.role] || u.role)}</small></span></button></header>
    <nav class="tabs" id="tabs" aria-label="Tab halaman terbuka"></nav>
    <main class="page" id="page"></main></div></div>`;
  if (lsGet(LSP + 'sideoff', false)) document.body.classList.add('side-off');
  $$('.sgrp[data-g] .sgh').forEach(b => b.onclick = () => { const g = b.parentElement, op = !g.classList.contains('open'); navOpen(op ? g : null); });
  $$('.snav a[data-nav]').forEach(a => a.addEventListener('click', tabNavClick));
  $('#b-menu').onclick = () => {
    if (innerWidth > 980) { const off = document.body.classList.toggle('side-off'); lsSet(LSP + 'sideoff', off); return; } document.body.classList.toggle('nav-open'); if (document.body.classList.contains('nav-open')) { const dm = document.createElement('div'); dm.className = 'dim'; dm.onclick = () => { document.body.classList.remove('nav-open'); dm.remove(); }; document.body.appendChild(dm); } };
  $('#b-user').onclick = profileDlg;
  gsearch();
  setSync('');
  renderBell();
}
/* ---------- pencarian dokumen ---------- */
const docHay = d => { const x = d.data; return [x.no, x.kode, x.nama, x.ket, x.lokasi, x.fp, x.nopol, partyName(d), DT[d.kind].t, ST_LABEL[x.st] || '', d.by, ...refChain(d)].join(' ').toLowerCase(); };
function docSearch(q, o = {}) { // semua kata harus cocok; nomor yang cocok di atas, lalu terbaru
  const s = String(q || '').trim().toLowerCase(), ws = s.split(/\s+/).filter(Boolean); if (!ws.length && !o.kind && !o.st && !o.per) return [];
  const hits = [];
  for (const d of S.docs.values()) {
    if (d.del || !DT[d.kind]) continue;
    if (o.kind && d.kind !== o.kind) continue;
    if (o.st && (d.data.st || (DT[d.kind].flow === 'none' ? '' : 'draft')) !== o.st) continue;
    if (o.per && !(d.data.tgl || '').startsWith(o.per)) continue;
    if (ws.length) { const h = docHay(d); if (!ws.every(w => h.includes(w))) continue; }
    const no = String(d.data.no || d.data.kode || '').toLowerCase();
    hits.push({ d, r: !s ? 2 : no === s ? 0 : no.includes(s) ? 1 : 2 });
  }
  hits.sort((a, b) => a.r - b.r || (b.d.data.tgl || '').localeCompare(a.d.data.tgl || '') || (b.d.created || b.d.at || '').localeCompare(a.d.created || a.d.at || ''));
  return hits.map(h => h.d);
}
function gsearch() {
  const q = $('#gq'), box = $('#gres');
  const run = () => {
    const s = q.value.trim().toLowerCase(); if (s.length < 2) { box.classList.add('hide'); return; }
    const all = docSearch(s), hits = all.slice(0, 12);
    const navHits = NAV.flatMap(n => Array.isArray(n[3]) ? n[3].map(([k, l]) => ({ k, l })) : [{ k: n[3], l: n[1], raw: 1 }]).filter(x => x.l.toLowerCase().includes(s)).slice(0, 4);
    box.innerHTML = navHits.map(x => `<a href="${x.raw ? x.k : navHref(x.k)}"><b>${esc(x.l)}</b><span>menu</span></a>`).join('')
      + hits.map(d => `<a href="${docHref(d)}"><b>${esc(d.data.no || d.data.kode || d.data.nama || '')}</b> ${esc(partyName(d) || (d.data.no ? d.data.nama || '' : ''))}<span>${esc(DT[d.kind].t)}${d.data.tgl ? ' · ' + fmtD(d.data.tgl) : ''}</span></a>`).join('')
      + (all.length ? `<a href="#/cari?q=${encodeURIComponent(q.value.trim())}" class="gall"><b>Lihat semua ${all.length.toLocaleString('id-ID')} hasil</b><span>Enter ↵</span></a>` : navHits.length ? '' : '<div class="empty">Tidak ditemukan</div>');
    box.classList.remove('hide');
  };
  q.oninput = debounce(run, 150);
  q.onkeydown = e => {
    if (e.key === 'Enter') {
      const v = q.value.trim(); if (v.length < 2) return;
      const res = docSearch(v), exact = res[0] && String(res[0].data.no || '').toLowerCase() === v.toLowerCase();
      location.hash = res.length === 1 || exact ? docHref(res[0]) : '#/cari?q=' + encodeURIComponent(v);
      box.classList.add('hide'); q.value = ''; q.blur();
    }
    if (e.key === 'Escape') box.classList.add('hide');
  };
  document.addEventListener('click', e => { if (!e.target.closest('.gsrch')) box.classList.add('hide'); else if (e.target.closest('#gres a')) { box.classList.add('hide'); q.value = ''; } });
}
const CARI = { q: '', kind: '', st: '', per: '' };
function searchPage(el, qp) {
  const f = CARI; if (qp.q != null) f.q = qp.q;
  const kinds = Object.keys(DT).sort((a, b) => DT[a].t.localeCompare(DT[b].t));
  el.innerHTML = `<div class="ph"><div><h1>Cari Dokumen</h1><p>Cari di semua modul: nomor dokumen, customer/vendor, proyek, keterangan, nomor dokumen sumber (SO → SJ → Invoice → Kas Masuk) dan nama pembuat.</p></div><div class="tools"><button class="btn" id="cs-x" data-tip="Unduh Excel|Unduh hasil pencarian.">${ic('dl')}Excel</button></div></div>
    <div class="fbar"><input type="search" id="cs-q" placeholder="Ketik nomor, nama, keterangan…" value="${esc(f.q)}" style="min-width:300px" data-tip="Kata kunci|Beberapa kata = semua harus cocok. Contoh: AMP 2612, invoice Aan.">
    <select id="cs-k" data-tip="Jenis dokumen|Batasi ke satu jenis."><option value="">Semua jenis</option>${kinds.map(k => `<option value="${k}" ${f.kind === k ? 'selected' : ''}>${esc(DT[k].t)}</option>`).join('')}</select>
    <select id="cs-s" data-tip="Status|Draft, Diajukan, Disetujui, Posting, Batal."><option value="">Semua status</option>${Object.entries(ST_LABEL).map(([k, v]) => `<option value="${k}" ${f.st === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
    <input type="month" id="cs-p" value="${esc(f.per)}" data-tip="Periode|Kosongkan untuk semua bulan."></div>
    <div id="cs-n" class="muted" style="font-size:12px;margin:-4px 0 8px"></div><div class="tw" id="cs-t"></div>`;
  let res = [];
  const any = () => f.q || f.kind || f.st || f.per;
  const draw = () => {
    res = docSearch(f.q, f);
    const shown = res.slice(0, 500);
    $('#cs-n', el).textContent = !any() ? 'Ketik kata kunci atau pilih filter.' : `${res.length.toLocaleString('id-ID')} dokumen ditemukan${res.length > 500 ? ' · 500 teratas ditampilkan' : ''} · terbaru di atas.`;
    $('#cs-t', el).innerHTML = shown.length ? `<table class="t"><thead><tr><th>Tanggal</th><th>Nomor</th><th>Jenis</th><th>Pihak</th><th>Dokumen sumber</th><th>Keterangan</th><th>Status</th><th class="num">Nilai</th></tr></thead><tbody>${shown.map(d => {
      const x = d.data, T0 = DT[d.kind], r = x.ref && D.get(x.ref); let tot = null; try { tot = T0.total ? T0.total(x).total : null; } catch { }
      return `<tr class="lk" data-href="${docHref(d)}"><td>${fmtD(x.tgl || '')}</td><td><b>${esc(x.no || x.kode || x.nama || '')}</b></td><td>${esc(T0.t)}</td><td>${esc(partyName(d) || (x.no ? x.nama || '' : ''))}</td><td>${r ? esc(r.data.no || r.data.nama || '') : ''}</td><td>${esc(String(x.ket || '').slice(0, 70))}</td><td>${T0.flow === 'none' ? '<span class="muted">Master</span>' : stBadge(x.st, d)}</td><td class="num">${tot != null && !isNaN(tot) ? rp(tot) : ''}</td></tr>`;
    }).join('')}</tbody></table>` : any() ? '<div class="empty">Tidak ada dokumen yang cocok.</div>' : '';
    $$('tr[data-href]', el).forEach(t => t.onclick = () => location.hash = t.dataset.href);
  };
  const qi = $('#cs-q', el);
  qi.oninput = debounce(() => { f.q = qi.value.trim(); history.replaceState(null, '', '#/cari' + (f.q ? '?q=' + encodeURIComponent(f.q) : '')); draw(); }, 200);
  $('#cs-k', el).onchange = e => { f.kind = e.target.value; draw(); };
  $('#cs-s', el).onchange = e => { f.st = e.target.value; draw(); };
  $('#cs-p', el).onchange = e => { f.per = e.target.value; draw(); };
  $('#cs-x', el).onclick = () => xlsxExport('Pencarian dokumen', [{ name: 'Hasil', rows: [['Tanggal', 'Nomor', 'Jenis', 'Pihak', 'Dokumen sumber', 'Keterangan', 'Status', 'Nilai']].concat(res.map(d => { const x = d.data, T0 = DT[d.kind], r = x.ref && D.get(x.ref); let t = ''; try { t = T0.total ? T0.total(x).total : ''; } catch { } return [x.tgl || '', x.no || x.kode || x.nama || '', T0.t, partyName(d), r ? r.data.no || '' : '', x.ket || '', ST_LABEL[x.st] || '', t]; })) }]);
  draw(); if (!f.q) qi.focus();
  return draw;
}
function profileDlg() {
  const u = S.user;
  const m = modal('Profil', `<div class="fgrid" style="grid-template-columns:1fr 1fr"><label class="fld"><span>Nama lengkap</span><input id="p-nama" value="${esc(u.nama)}" data-tip="Nama lengkap|Tampil di dokumen dan riwayat."></label><label class="fld"><span>Jabatan</span><input id="p-jab" value="${esc(u.jabatan || '')}" data-tip="Jabatan|Mis. Admin Unit AMP."></label>
    <label class="fld"><span>Nama pengguna</span><div class="ro">${esc(u.uname)}</div></label><label class="fld"><span>Hak akses</span><div class="ro">${esc(ROLES[u.role])} · ${esc(u.divisi || '-')}</div></label>
    <label class="fld"><span>Password lama</span><input id="p-old" type="password" data-tip="Password lama|Diisi hanya bila ingin mengganti password."></label><label class="fld"><span>Password baru</span><input id="p-new" type="password" data-tip="Password baru|Minimal 6 karakter. Sesi di perangkat lain akan keluar."></label></div>`,
    `<button class="btn bad" id="p-out">${ic('out')}Keluar</button><span class="grow"></span><button class="btn" data-x2>Tutup</button><button class="btn pri" id="p-save">Simpan</button>`);
  $('[data-x2]', m).onclick = closeModal;
  $('#p-out', m).onclick = () => { closeModal(); logout(); };
  $('#p-save', m).onclick = async () => {
    const r = await rpc('erp_profile', { p_token: S.token, p_nama: $('#p-nama').value, p_jabatan: $('#p-jab').value, p_old: $('#p-old').value, p_new: $('#p-new').value }).catch(e => ({ err: e.message }));
    if (r.err) return toast({ wrong: 'Password lama salah.', pass: 'Password baru minimal 6 karakter.' }[r.err] || r.err, 'bad');
    S.user = r.user; lsSet(LSP + 'user', r.user); closeModal(); toast('Profil tersimpan.', 'ok'); shell(); route();
  };
}

/* ---------- router ---------- */
let CUR = null;
function navOpen(gr) { // akordeon: hanya satu grup menu terbuka
  $$('.sgrp[data-g].open').forEach(x => { if (x !== gr) x.classList.remove('open'); });
  NAV_OPEN.clear(); if (gr) { gr.classList.add('open'); NAV_OPEN.add(gr.dataset.g); }
  lsSet(LSP + 'nav', [...NAV_OPEN]);
}
function routeOf(p, q) {
  if (!p.length) return { nav: 'home', crumb: 'Beranda', run: el => home(el) };
  if (p[0] === 'roadmap') return { nav: 'road', crumb: 'Roadmap Proses', run: el => roadmapPage(el) };
  if (p[0] === 'd' && p[1]) { const T0 = DT[p[1]]; return { nav: p[1], crumb: T0 ? (navGroupOf(p[1]) ? navGroupOf(p[1]) + ' / ' : '') + '<b>' + esc(T0.t) + '</b>' : '', run: el => { if (p[2]) { formView(p[1], p[2], el, q); return null; } return listView(p[1], el); } }; }
  if (p[0] === 'r' && p[1]) return { nav: 'r:' + p[1], rep: 1, crumb: 'Laporan / <b>' + esc(R[p[1]] ? R[p[1]].t : '') + '</b>', run: el => reportView(p[1], el, q) };
  if (p[0] === 'r') return { nav: 'rep', crumb: 'Laporan', run: el => { reportIndex(el); } };
  if (p[0] === 'coa') return { nav: 'coa', crumb: 'Akuntansi / <b>Chart of Accounts (COA)</b>', run: el => coaPage(el, q) };
  if (p[0] === 'cari') return { nav: 'cari', crumb: 'Cari Dokumen', run: el => searchPage(el, q) };
  if (p[0] === 'sop') return { nav: 'sop', crumb: 'SOP & Prosedur', run: el => { sopPage(el); } };
  if (p[0] === 'set') return { nav: 'set', crumb: 'Pengaturan', run: el => { settings(el); } };
  return { nav: '', crumb: 'Halaman', run: el => { el.innerHTML = '<div class="empty">Halaman tidak ditemukan.</div>'; } };
}
function route(force) {
  const h = location.hash || '#/'; const [path, qs] = h.slice(1).split('?'); const q = Object.fromEntries(new URLSearchParams(qs || ''));
  const p = path.split('/').filter(Boolean); if (!$('#page')) return;
  document.body.classList.remove('nav-open'); const dm = $('.dim'); dm && dm.remove();
  closeModal();
  tabsInit();
  const v = routeOf(p, q), nav = v.nav;
  tabShow(h, v, force === true);
  $('#crumb').innerHTML = v.crumb.includes('<b>') ? v.crumb : '<b>' + esc(v.crumb) + '</b>';
  $$('[data-nav]').forEach(a => a.classList.toggle('on', a.dataset.nav === nav));
  const g = $(`.snav [data-nav="${nav}"]`); if (g) { const gr = g.closest('.sgrp[data-g]'); if (gr && !gr.classList.contains('open')) navOpen(gr); }
}
const navGroupOf = k => { const n = NAV.find(n => Array.isArray(n[3]) && n[3].some(x => x[0] === k)); return n ? n[1] : ''; };
const refresh = debounce(() => { TABS.forEach(t => { if (t !== TAB_ON && t.cur) t.stale = true; }); if (CUR && !$('#modal') && !document.activeElement.closest('.fbar') && !/\/d\/[^/]+\/[^/]+/.test(location.hash)) CUR(); }, 400);

/* ---------- beranda ---------- */
function home(el) {
  const draw = () => {
    const t = today(), m = t.slice(0, 7), y0 = t.slice(0, 4) + '-01-01';
    const pl = f => { const b = balances(f); return sum(COA.filter(a => !a.h && isPL(a)), a => (b[a.kode] ? b[a.kode].bal : 0) * (['R', 'OI'].includes(a.tipe) ? 1 : -1)); };
    const bm = balances({ from: m + '-01', to: t }), by = balances({ from: y0, to: t }), ball = balances({ to: t });
    const revM = sum(COA.filter(a => a.tipe === 'R'), a => bm[a.kode] ? bm[a.kode].bal : 0), revY = sum(COA.filter(a => a.tipe === 'R'), a => by[a.kode] ? by[a.kode].bal : 0);
    const cash = sum(CASH(), a => ball[a.kode] ? ball[a.kode].bal : 0);
    const ar = sum(COA.filter(a => /^112\.0[1-6]/.test(a.kode)), a => ball[a.kode] ? ball[a.kode].bal : 0);
    const ap = sum(COA.filter(a => /^211\./.test(a.kode) || /^215\.0[1-3]/.test(a.kode)), a => ball[a.kode] ? ball[a.kode].bal : 0);
    const kpi = (l, v, s, tip) => `<div class="card kpi" data-tip="${esc(tip)}"><small>${l}</small><b>${v}</b><span>${s}</span></div>`;
    // tugas menunggu
    const me = S.user, task = [];
    for (const d of S.docs.values()) {
      if (d.del || !DT[d.kind] || d.data.noJr || d.data.src === 'graylite') continue; const st = d.data.st, T0 = DT[d.kind]; // arsip Graylite tidak masuk daftar tugas
      if (st === 'diajukan' && T0.flow === 'appr' && can.approve()) { const need2 = T0.total && T0.total(d.data).total > LIMIT_DIR(); if (!need2 || !d.data.ap1 || can.director()) task.push([d, 'Menunggu persetujuan']); }
      else if (st === 'diajukan' && T0.flow === 'pgj' && me.divisi === 'Keuangan') task.push([d, 'Jadwalkan pembayaran (RPB)']);
      else if (st === 'rpb' && can.director()) task.push([d, 'Lembar Persetujuan Bayar']);
      else if (st === 'disetujui' && T0.jr && T0.flow === 'appr') task.push([d, 'Siap Posting']);
      else if (st === 'ditolak' && d.by === me.uname) task.push([d, 'Ditolak, perlu revisi']);
      else if (st === 'draft' && d.by === me.uname) task.push([d, 'Draft belum diajukan']);
      if (task.length > 60) break;
    }
    const lateRoads = D.live('so').concat(D.live('bppb')).map(r => ({ r, x: roadOf(r) })).filter(o => o.x && o.x.late).slice(0, 12);
    // penjualan & produksi per unit bulan ini
    const perUnit = UNITS.concat(['DPK', 'PRY']).map(u => { const b = balances({ from: m + '-01', to: t, unit: u }); const rev = sum(COA.filter(a => a.tipe === 'R'), a => b[a.kode] ? b[a.kode].bal : 0); const prod = sum(D.live('pr').filter(p => p.data.st === 'posted' && p.data.unit === u && (p.data.tgl || '').startsWith(m)), p => num(p.data.qty)); const so = D.live('so').filter(s => s.data.unit === u && (s.data.tgl || '').startsWith(m)).length; return `<tr><td><b>${u}</b> <span class="muted">${UNIT_NAME[u]}</span></td><td class="num">${so}</td><td class="num">${fmtQ(prod)}</td><td class="num">${rp(rev)}</td><td class="num">${rp(pl({ from: m + '-01', to: t, unit: u }))}</td></tr>`; }).join('');
    const errs = ledger().errs;
    el.innerHTML = `<div class="ph"><div><h1>Selamat datang, ${esc(me.nama.split(' ')[0])}</h1><p>${fmtDL(t)} · ${esc(ROLES[me.role])}${me.divisi ? ' · ' + esc(me.divisi) : ''}</p></div><div class="tools"><a class="btn" href="#/roadmap" data-tip="Roadmap|Lihat posisi semua proses.">${ic('road')}Roadmap</a><a class="btn" href="#/r/lr" data-tip="Laba Rugi|Laporan laba rugi.">${ic('chart')}Laba Rugi</a></div></div>
    ${errs.length ? `<div class="err">${errs.length} dokumen gagal dijurnal: ${errs.slice(0, 3).map(e => esc((e.doc.data.no || '') + ' ' + e.msg)).join('; ')}</div>` : ''}
    <div class="grid g4 mb">${kpi('Pendapatan bulan ini', rp(revM), 'Tahun berjalan ' + rp(revY), 'Pendapatan|Pendapatan usaha dari jurnal invoice dan opname proyek yang sudah Posting.')}${kpi('Laba bersih tahun berjalan', rp(pl({ from: y0, to: t })), 'Bulan ini ' + rp(pl({ from: m + '-01', to: t })), 'Laba bersih|Pendapatan dikurangi seluruh biaya, sesuai Laba Rugi.')}${kpi('Kas & bank', rp(cash), 'Saldo semua rekening', 'Kas & bank|Saldo akun 111 per hari ini.')}${kpi('Piutang / Hutang', rp(ar) + ' / ' + rp(ap), 'Piutang usaha / hutang usaha', 'Piutang dan hutang|Saldo piutang usaha (112) dan hutang usaha (211) serta biaya yang masih harus dibayar.')}</div>
    <div class="grid g2 mb"><div class="card"><div class="ch"><h3 data-tip="Posisi pesanan|Jumlah Sales Order yang sedang berjalan per unit, menurut divisi yang memegang tahap saat ini. Merah berarti ada yang terlambat.">Posisi pesanan per unit dan divisi</h3><div class="tools"><a class="btn sm" href="#/roadmap">Detail</a></div></div><div class="cb">${roadMatrix()}</div></div>
    <div class="card"><div class="ch"><h3>Menunggu tindakan</h3><span class="muted" style="font-size:12px">${task.length}</span></div><div class="cb" style="max-height:300px;overflow:auto;padding:6px 16px">${task.length ? task.slice(0, 40).map(([d, w]) => `<a href="${docHref(d)}" style="display:flex;gap:10px;padding:7px 0;border-bottom:1px dashed var(--line);color:inherit"><span style="flex:1"><b>${esc(DT[d.kind].t)}</b> ${esc(d.data.no || '')} <span class="muted">${esc(partyName(d))}</span></span><span class="muted" style="font-size:12px">${esc(w)}</span></a>`).join('') : '<div class="empty">Tidak ada tugas yang menunggu.</div>'}</div></div></div>
    <div class="grid g2"><div class="card"><div class="ch"><h3 data-tip="Kinerja unit|SO baru, volume hasil produksi, pendapatan dan laba bulan berjalan per unit usaha.">Kinerja unit bulan ini</h3></div><div class="cb"><div class="tw"><table class="t"><thead><tr><th>Unit</th><th class="num">SO baru</th><th class="num">Produksi</th><th class="num">Pendapatan</th><th class="num">Laba</th></tr></thead><tbody>${perUnit}</tbody></table></div></div></div>
    <div class="card"><div class="ch"><h3>Proses terlambat</h3></div><div class="cb" style="padding:6px 16px">${lateRoads.length ? lateRoads.map(o => `<a href="${docHref(o.r)}" style="display:flex;gap:10px;align-items:center;padding:7px 0;border-bottom:1px dashed var(--line);color:inherit"><span class="lamp late" style="width:11px;height:11px"></span><span style="flex:1"><b>${esc(o.r.data.no)}</b> <span class="muted">${esc(partyName(o.r))}</span></span><span style="font-size:12px">${esc(o.x.at.t)} · ${esc(o.x.at.dv)}</span></a>`).join('') : '<div class="empty">Tidak ada proses terlambat.</div>'}</div></div></div>`;
  };
  draw();
  return draw;
}

/* ---------- pengaturan ---------- */
async function settings(el) {
  if (!can.admin() && !can.director()) { el.innerHTML = '<div class="empty">Hanya admin dan direktur.</div>'; return; }
  const c = Object.assign({ nama: 'PT. Armada Hada Graha', singkat: 'PT. Armada Hada Graha', alamat: '', telp: '', npwp: '', bank: '', limitDir: 100000000 }, company());
  await loadUsers();
  let ref = '';
  if (can.admin()) { try { const r = await rpc('erp_ref_get', { p_token: S.token }); ref = r.ref || ''; } catch { } }
  el.innerHTML = `<div class="ph"><div><h1>Pengaturan</h1></div></div>
  <div class="grid g2 mb"><div class="card"><div class="ch"><h3>Profil perusahaan</h3></div><div class="cb"><div class="fgrid" style="grid-template-columns:1fr 1fr">
    <label class="fld w2"><span data-tip="Nama perusahaan|Tampil di kop semua dokumen dan laporan.">Nama perusahaan</span><input id="c-nama" value="${esc(c.nama)}"></label>
    <label class="fld w2"><span>Alamat</span><input id="c-alamat" value="${esc(c.alamat)}" data-tip="Alamat|Dicetak di bawah nama perusahaan pada kop."></label>
    <label class="fld"><span>Telepon</span><input id="c-telp" value="${esc(c.telp)}" data-tip="Telepon kantor|Dicetak di kop."></label><label class="fld"><span>NPWP</span><input id="c-npwp" value="${esc(c.npwp)}" data-tip="NPWP perusahaan|Untuk faktur pajak."></label>
    <label class="fld w2"><span>Rekening penerimaan</span><input id="c-bank" value="${esc(c.bank)}" placeholder="Bank ... No. rekening ... a.n. ..." data-tip="Rekening penerimaan|Dicetak di invoice sebagai tujuan pembayaran."></label>
    <label class="fld w2"><span>Batas persetujuan direktur (Rp)</span><input id="c-lim" class="num" value="${esc(c.limitDir)}" data-tip="Batas persetujuan direktur|Dokumen dengan nilai di atas angka ini harus disetujui manager lalu direktur. Di bawahnya cukup manager."></label>
  </div><div style="margin-top:12px"><button class="btn pri" id="c-save">Simpan profil</button></div></div></div>
  ${can.admin() ? `<div class="card"><div class="ch"><h3>Kode referral pendaftaran</h3></div><div class="cb"><p class="muted" style="margin-top:0">Orang yang mendaftar harus memasukkan kode ini. Pendaftar pertama menjadi admin; berikutnya menjadi Staf.</p><div style="display:flex;gap:8px"><input id="c-ref" value="${esc(ref)}" style="height:34px;padding:0 10px;border:1px solid var(--line2);border-radius:8px;flex:1" data-tip="Kode referral|Huruf/angka, minimal 4 karakter. Kode lama langsung tidak berlaku."><button class="btn" id="c-refs">Ganti kode</button></div></div></div>` : ''}</div>
  <div class="card mb"><div class="ch"><h3>Pengguna & hak akses</h3><span class="muted" style="font-size:12px">${S.users.length} akun</span></div><div class="cb"><div class="tw"><table class="t"><thead><tr><th>Nama</th><th>Pengguna</th><th data-tip="Hak akses|Admin: semua termasuk pengguna. Direktur: semua persetujuan. Manager: persetujuan di bawah batas direktur dan pembatalan. Staf: membuat & mengajukan. Hanya lihat: tidak bisa mengubah.">Hak akses</th><th>Divisi</th><th>Aktif</th><th>Terakhir masuk</th>${can.admin() ? '<th></th>' : ''}</tr></thead><tbody>
  ${S.users.map(u => `<tr><td><b>${esc(u.nama)}</b><br><span class="muted">${esc(u.jabatan || '')}</span></td><td>${esc(u.uname)}</td><td>${can.admin() ? `<select data-u="${u.id}" data-k="role">${Object.entries(ROLES).map(([k, v]) => `<option value="${k}" ${u.role === k ? 'selected' : ''}>${v}</option>`).join('')}</select>` : esc(ROLES[u.role])}</td><td>${can.admin() ? `<select data-u="${u.id}" data-k="divisi"><option value="">—</option>${DIVISI.map(d => `<option ${u.divisi === d ? 'selected' : ''}>${d}</option>`).join('')}</select>` : esc(u.divisi)}</td><td>${can.admin() ? `<input type="checkbox" data-u="${u.id}" data-k="aktif" ${u.aktif ? 'checked' : ''}>` : (u.aktif ? 'Ya' : 'Tidak')}</td><td class="muted">${u.seen ? fmtTS(u.seen) : '-'}</td>${can.admin() ? `<td><button class="btn sm" data-reset="${u.id}" data-tip="Reset password|Buat password baru untuk pengguna ini.">Reset password</button></td>` : ''}</tr>`).join('')}</tbody></table></div></div></div>
  <div class="card"><div class="ch"><h3>Bagan akun tambahan</h3><div class="tools"><button class="btn sm" id="coa-add" data-tip="Tambah akun|Akun baru melengkapi bagan akun standar. Pilih tipe, saldo normal dan kelompok arus kas dengan benar supaya laporan tepat.">${ic('plus')}Tambah akun</button><a class="btn sm" href="#/coa">Buka Chart of Accounts</a></div></div><div class="cb">${D.all('coa').length ? `<div class="tw"><table class="t"><thead><tr><th>Kode</th><th>Nama</th><th>Tipe</th><th>Normal</th><th>Arus kas</th></tr></thead><tbody>${D.all('coa').map(a => `<tr class="lk" data-coa="${a.id}"><td>${esc(a.data.kode)}</td><td>${esc(a.data.nama)}</td><td>${TYPE_NAME[a.data.tipe]}</td><td>${a.data.normal}</td><td>${CF_NAME[a.data.cf] || ''}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted" style="margin:0">Belum ada akun tambahan. Bagan akun standar sudah mencakup proyek, unit produksi, DPK dan kantor pusat.</p>'}</div></div>`;
  $('#c-save').onclick = async () => { const d = { nama: $('#c-nama').value, singkat: $('#c-nama').value, alamat: $('#c-alamat').value, telp: $('#c-telp').value, npwp: $('#c-npwp').value, bank: $('#c-bank').value, limitDir: num($('#c-lim').value) }; await put({ id: 'cfgCompany', kind: 'cfg', data: d }); toast('Profil perusahaan tersimpan.', 'ok'); };
  const rs = $('#c-refs'); if (rs) rs.onclick = async () => { const r = await rpc('erp_ref_set', { p_token: S.token, p_ref: $('#c-ref').value }); toast(r.ok ? 'Kode referral diganti.' : 'Kode minimal 4 karakter.', r.ok ? 'ok' : 'bad'); };
  $$('[data-u]').forEach(i => i.onchange = async () => {
    const u = S.users.find(x => x.id === +i.dataset.u); const nu = Object.assign({}, u); nu[i.dataset.k] = i.type === 'checkbox' ? i.checked : i.value;
    const r = await rpc('erp_user_set', { p_token: S.token, p_uid: u.id, p_role: nu.role, p_divisi: nu.divisi, p_aktif: nu.aktif });
    if (r.ok) { Object.assign(u, nu); toast('Hak akses diperbarui.', 'ok'); } else { toast(r.err === 'self' ? 'Tidak bisa menurunkan atau menonaktifkan akun sendiri.' : 'Gagal: ' + r.err, 'bad'); settings(el); }
  });
  $$('[data-reset]').forEach(b => b.onclick = async () => { const p = await prompt2('Reset password', 'Password baru (minimal 6 karakter)', ''); if (!p) return; const r = await rpc('erp_user_reset', { p_token: S.token, p_uid: +b.dataset.reset, p_new: p.trim() }); toast(r.ok ? 'Password direset. Sampaikan ke pengguna.' : 'Gagal: ' + r.err, r.ok ? 'ok' : 'bad'); });
  const coaDlg = id => {
    const a = id ? D.get(id).data : { kode: '', nama: '', tipe: 'X', normal: 'D', cf: 'op' };
    const m = modal(id ? 'Ubah akun' : 'Tambah akun', `<div class="fgrid" style="grid-template-columns:1fr 1fr"><label class="fld"><span>Kode</span><input id="a-k" value="${esc(a.kode)}" placeholder="mis. 612.05" data-tip="Kode akun|Format 3 digit induk + titik + 2 digit, mis. 612.05."></label><label class="fld"><span>Nama</span><input id="a-n" value="${esc(a.nama)}"></label>
      <label class="fld"><span>Tipe</span><select id="a-t">${Object.entries(TYPE_NAME).map(([k, v]) => `<option value="${k}" ${a.tipe === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label><label class="fld"><span>Saldo normal</span><select id="a-o"><option value="D" ${a.normal === 'D' ? 'selected' : ''}>Debit</option><option value="C" ${a.normal === 'C' ? 'selected' : ''}>Kredit</option></select></label>
      <label class="fld w2"><span data-tip="Arus kas|Menentukan bagian laporan arus kas saat akun ini menjadi lawan transaksi kas. Non-kas untuk penyusutan, revaluasi, cadangan.">Kelompok arus kas</span><select id="a-c">${Object.entries(CF_NAME).map(([k, v]) => `<option value="${k}" ${a.cf === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label></div>`,
      `<button class="btn" data-x3>Batal</button><button class="btn pri" id="a-s">Simpan</button>`);
    $('[data-x3]', m).onclick = closeModal;
    $('#a-s', m).onclick = async () => { const d = { kode: $('#a-k').value.trim(), nama: $('#a-n').value.trim(), tipe: $('#a-t').value, normal: $('#a-o').value, cf: $('#a-c').value }; if (!/^\d{3}\.\d{2}$/.test(d.kode) || !d.nama) return toast('Kode harus format 000.00 dan nama wajib diisi.', 'bad'); await put({ id: id || 'coa' + d.kode.replace('.', ''), kind: 'coa', data: d }); closeModal(); settings(el); };
  };
  $('#coa-add').onclick = () => coaDlg();
  $$('[data-coa]').forEach(r => r.onclick = () => coaDlg(r.dataset.coa));
}

/* ---------- mulai ---------- */
async function startApp() {
  if (!S.token) S.token = sessionStorage.getItem(LSP + 'token') || '';
  if (!S.token) return showAuth();
  $('#app').innerHTML = '<div class="boot"><img src="assets/logo.png" alt=""><i></i></div>';
  await loadCache();
  try { const r = await rpc('erp_me', { p_token: S.token }); if (r.err) return authLost(); S.user = r.user; lsSet(LSP + 'user', r.user); } catch { if (!S.user) return showAuth('Tidak dapat terhubung ke server.'); }
  buildCOA();
  shell();
  if (!S.docs.size) $('#page').innerHTML = '<div class="boot" style="min-height:50vh"><span class="muted">Mengunduh data perusahaan…</span><i></i></div>';
  loadUsers();
  await sync(!S.docs.size);
  route();
  onData(() => { buildCOA(); refresh(); });
  N.first = true; N.list = []; N.ver = ''; notifPull();
  clearInterval(S.timer); S.timer = setInterval(() => { sync(); notifPull(); }, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { sync(); notifPull(); } });
}
window.addEventListener('hashchange', () => { if (S.user && $('#page')) route(); });
startApp();
