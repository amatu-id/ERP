/* SOP & Prosedur: flowchart lajur per divisi, langkah prosedur, dan tautan ke menu ERP. */
'use strict';
const DEP_NAME = { MKT: 'Marketing', FIN: 'Keuangan', PPIC: 'PPIC & Pengadaan', UNT: 'Unit Produksi', PRY: 'Proyek', HRD: 'HRD & Umum' };
const SOP_MAP = [ // judul langkah → menu ERP
  [/^RAPT|^RAB/, 'rab'], [/^RAP$/, 'rap'], [/Planning Project/, 'proj'], [/Opname Project/, 'opn'], [/Sales Invoice Project/, 'ip'], [/DP Customer$/, 'ip'],
  [/Sales Order/, 'so'], [/Cash In/, 'ci'], [/^BOM/, 'bom'], [/Work Order/, 'wo'], [/Material Usage/, 'mu'], [/Production Result/, 'pr'],
  [/Stok/, 'stok'], [/Sales Delivery/, 'sj'], [/^Sales Invoice|^Invoice/, 'si'], [/^BPPB/, 'bppb'], [/^PO/, 'po'], [/DP Vendor/, 'umb'],
  [/Purchase Receive/, 'rcv'], [/Purchase Invoice/, 'pi'], [/^SPK/, 'spk'], [/^Pengajuan|^RPB|^LPB/, 'pgj'], [/Cash Out/, 'co'],
  [/Opname SPK/, 'ops'], [/Direct Cost/, 'dc'], [/Request Order/, 'ro'], [/Kasbon/, 'kb'], [/Timesheet|Mobilisasi/, 'ts'],
];
const sopKind = t => { const m = SOP_MAP.find(([re]) => re.test(t)); return m ? m[1] : ''; };
const sopHref = k => k === 'stok' ? '#/r/stok' : k ? '#/d/' + k : '';
let SOPI = 0, SOPV = 'flow';
function sopPage(el) {
  const f = SOP[SOPI];
  el.innerHTML = `<div class="ph"><div><h1>SOP & Prosedur</h1><p>Alur kerja resmi. Setiap langkah terhubung ke menu ERP yang dipakai.</p></div></div>
  <div class="fbar"><div class="seg">${SOP.map((x, i) => `<button data-i="${i}" class="${i === SOPI ? 'on' : ''}" data-tip="${esc(x.kode + ' ' + x.judul + '|' + x.sub)}">${esc(x.kode)} ${esc(x.judul)}</button>`).join('')}</div><span class="sep"></span>
  <div class="seg"><button data-v="flow" class="${SOPV === 'flow' ? 'on' : ''}" data-tip="Flowchart|Diagram alur per lajur divisi.">Flowchart</button><button data-v="step" class="${SOPV === 'step' ? 'on' : ''}" data-tip="Prosedur langkah|Urutan langkah, penanggung jawab dan dokumen keluaran.">Prosedur</button></div>
  <button class="btn sm" id="sop-pdf" data-tip="PDF|Unduh prosedur langkah SOP ini.">${ic('print')}PDF</button></div>
  <div class="card mb"><div class="ch"><h3>${esc(f.kode)} · ${esc(f.judul)}</h3><span class="muted" style="font-size:12.5px">${esc(f.sub)}</span></div><div class="cb" id="sop-b"></div></div>`;
  $$('[data-i]', el).forEach(b => b.onclick = () => { SOPI = +b.dataset.i; sopPage(el); });
  $$('[data-v]', el).forEach(b => b.onclick = () => { SOPV = b.dataset.v; sopPage(el); });
  $('#sop-pdf', el).onclick = () => { const st = sopSteps(f); pdfReport({ title: 'SOP ' + f.kode + ' ' + f.judul.toUpperCase(), sub: [f.sub], head: ['No', 'Langkah', 'Divisi', 'Uraian', 'Dokumen keluaran', 'Menu ERP'], body: st.map((s, i) => [i + 1, s.t, DEP_NAME[s.dep] || s.dep, s.u, s.o, s.k ? DT[s.k] ? DT[s.k].t : 'Posisi Stok' : '']), orient: 'l', colStyles: { 3: { cellWidth: 90 } } }); };
  const b = $('#sop-b', el);
  if (SOPV === 'step') {
    b.innerHTML = `<div class="tw"><table class="t"><thead><tr><th>No</th><th>Langkah</th><th>Divisi</th><th>Uraian</th><th>Dokumen keluaran</th><th>Menu ERP</th></tr></thead><tbody>${sopSteps(f).map((s, i) => `<tr><td>${i + 1}</td><td><b>${esc(s.t)}</b></td><td>${esc(DEP_NAME[s.dep] || s.dep)}</td><td>${esc(s.u)}</td><td>${esc(s.o)}</td><td>${s.k ? `<a href="${sopHref(s.k)}">${esc(DT[s.k] ? DT[s.k].t : 'Posisi Stok')}</a>` : ''}</td></tr>`).join('')}</tbody></table></div>`;
  } else b.innerHTML = `<div class="sopw">${sopSvg(f)}</div><div class="legend" style="margin-top:10px"><span>Klik kotak untuk membuka menu ERP terkait.</span><span>Kotak hijau = transaksi kas, kuning = stok, belah ketupat = keputusan.</span></div>`;
  $$('[data-go]', b).forEach(g => g.addEventListener('click', () => { if (g.dataset.go) location.hash = g.dataset.go; }));
}
function sopSteps(f) { // urutan topologis sederhana: baris lalu kolom
  return f.nodes.slice().sort((a, b) => a.r - b.r || a.c - b.c).map(n => Object.assign({}, n, { k: sopKind(n.t) }));
}
function sopSvg(f) {
  const CW = 178, RH = 92, HW = 146, HH = 48, TOP = 44, cols = sum(f.kol, k => k.n), rows = Math.max(...f.nodes.map(n => n.r)) + 1;
  const W = cols * CW + 20, H = TOP + rows * RH + 16;
  const pos = {}; f.nodes.forEach(n => { pos[n.id] = { x: 10 + n.c * CW + CW / 2, y: TOP + n.r * RH + RH / 2, n }; });
  let lanes = '', x0 = 10;
  f.kol.forEach((k, i) => { const w = k.n * CW; lanes += `<rect class="lane" x="${x0}" y="6" width="${w}" height="${H - 12}" rx="6" style="fill:${i % 2 ? '#fbfcfd' : '#f5f8fb'}"/><text class="laneh" x="${x0 + w / 2}" y="26" text-anchor="middle">${esc(k.t)}</text>`; x0 += w; });
  const edges = f.edges.map(([a, b, t]) => {
    const A = pos[a], B = pos[b]; if (!A || !B) return '';
    let d, lx, ly;
    if (B.n.r > A.n.r) { const y1 = A.y + HH / 2, y2 = B.y - HH / 2, my = B.n.r === A.n.r + 1 ? (y1 + y2) / 2 : y2 - 14; d = `M${A.x},${y1} V${my} H${B.x} V${y2 - 2}`; lx = A.x + (B.x > A.x ? 6 : -6); ly = y1 + 12; }
    else if (B.n.r === A.n.r) { const s = B.x > A.x ? 1 : -1; d = `M${A.x + s * HW / 2},${A.y} H${B.x - s * (HW / 2 + 2)}`; lx = (A.x + B.x) / 2; ly = A.y - 5; }
    else { const s = B.x >= A.x ? 1 : -1, xx = A.x + s * (HW / 2 + 12); d = `M${A.x + s * HW / 2},${A.y} H${xx} V${B.y} H${B.x - s * (HW / 2 + 2)}`; lx = xx + 4; ly = (A.y + B.y) / 2; }
    return `<path class="ed" d="${d}" marker-end="url(#ar)"/>${t ? `<text x="${lx}" y="${ly}" font-size="10" fill="#6a7686">${esc(t)}</text>` : ''}`;
  }).join('');
  const wrap = (s, n) => { const w = s.split(' '), out = ['']; w.forEach(x => { if ((out[out.length - 1] + ' ' + x).trim().length > n) out.push(x); else out[out.length - 1] = (out[out.length - 1] + ' ' + x).trim(); }); return out.slice(0, 3); };
  const nodes = f.nodes.map(n => {
    const p = pos[n.id], k = sopKind(n.t), x = p.x - HW / 2, y = p.y - HH / 2, lines = wrap(n.t, 22);
    let shape;
    if (n.sh === 'putusan') shape = `<polygon points="${p.x},${y - 4} ${p.x + HW / 2},${p.y} ${p.x},${y + HH + 4} ${x},${p.y}"/>`;
    else if (n.sh === 'stok') shape = `<polygon points="${x + 10},${y} ${x + HW},${y} ${x + HW - 10},${y + HH} ${x},${y + HH}"/>`;
    else if (n.sh === 'awal') shape = `<rect x="${x}" y="${y}" width="${HW}" height="${HH}" rx="${HH / 2}"/>`;
    else shape = `<rect x="${x}" y="${y}" width="${HW}" height="${HH}" rx="7"/>`;
    const tip = `${n.t}|${n.u} Penanggung jawab: ${DEP_NAME[n.dep] || n.dep}. Dokumen: ${n.o}.${k ? ' Klik untuk membuka menu ' + (DT[k] ? DT[k].t : 'Posisi Stok') + '.' : ''}`;
    return `<g class="nd ${n.sh}" data-go="${sopHref(k)}" data-tip="${esc(tip)}" style="cursor:${k ? 'pointer' : 'default'}">${shape}${lines.map((l, i) => `<text x="${p.x}" y="${p.y + (i - (lines.length - 1) / 2) * 12 + 4}" text-anchor="middle">${esc(l)}</text>`).join('')}<text x="${x + HW - 4}" y="${y + HH - 4}" text-anchor="end" font-size="8.5" fill="#6a7686">${esc(n.dep)}</text></g>`;
  }).join('');
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg"><defs><marker id="ar" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#7d8a9b"/></marker></defs>${lanes}${edges}${nodes}</svg>`;
}
