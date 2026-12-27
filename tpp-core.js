/* Inti pengolahan Rekap TPP. Dipakai di browser (window.TPP) dan di node (untuk uji). */
(function (root) {
'use strict';
const ExcelJS = root.ExcelJS || (typeof require !== 'undefined' ? require('exceljs') : null);

// ---------- daftar SKPD ----------
const ORDER = ['KESBANGPOL','DISDIK','KECAMATAN SUNGAI PANDAN','SETDA','BKPSDM','BPBD','BAPENDA','BPKAD','BAPPERIDA','DISPOPAR','DUKCAPIL','KETAHANAN PANGAN','DISKOMINFOSANDI','DKUPP','DPUPR','DPMD','DPMPTSP','DPPKB','DISHUB','DISKAN','DINAS PERPUSTAKAAN DAN KEARSIPAN','DINAS PERTANIAN','DISPERKIMLH','DINSOS','INSPEKTORAT','KECAMATAN PAMINGGIR','KECAMATAN AMUNTAI SELATAN','KECAMATAN AMUNTAI TENGAH','KECAMATAN BANJANG','KECAMATAN DANAU PANGGANG','KECAMATAN HAUR GADING','KECAMATAN SUNGAI TABUKAN','KECAMATAN AMUNTAI UTARA','SATPOLPP&PK','RSUD PB','SEKRETARIAT DPRD','DP3A','KECAMATAN BABIRIK','DINKES'];
// kata kunci (nama file SKPD / nama unit SIPD) -> label. Dicek berurutan, yang lebih spesifik dulu.
const KEYS = [
 ['PEMBERDAYAAN PEREMPUAN','DP3A'],['PEMBERDAYAAN MASYARAKAT','DPMD'],['PENGENDALIAN PENDUDUK','DPPKB'],['KEPENDUDUKAN','DUKCAPIL'],
 ['BAKESBANGPOL','KESBANGPOL'],['KESBANGPOL','KESBANGPOL'],['KESATUAN BANGSA','KESBANGPOL'],['PENDIDIKAN','DISDIK'],['GURU','DISDIK'],
 ['SUNGAI PANDAN','KECAMATAN SUNGAI PANDAN'],['KANTOR BUPATI','SETDA'],['SEKRETARIAT DAERAH','SETDA'],['KEPEGAWAIAN','BKPSDM'],['BPBD','BPBD'],['BENCANA','BPBD'],
 ['PENDAPATAN','BAPENDA'],['PENGELOLAAN KEUANGAN','BPKAD'],['BAPPERIDA','BAPPERIDA'],['PERENCANAAN PEMBANGUNAN','BAPPERIDA'],['OLAH RAGA','DISPOPAR'],['OLAHRAGA','DISPOPAR'],['KEPEMUDAAN','DISPOPAR'],
 ['KETAHANAN PANGAN','KETAHANAN PANGAN'],['KOMUNIKASI','DISKOMINFOSANDI'],['KOPERASI','DKUPP'],['PEKERJAAN UMUM','DPUPR'],['PENANAMAN MODAL','DPMPTSP'],
 ['PERHUBUNGAN','DISHUB'],['PERIKANAN','DISKAN'],['PERPUSTAKAAN','DINAS PERPUSTAKAAN DAN KEARSIPAN'],['PERTANIAN','DINAS PERTANIAN'],['PERUMAHAN','DISPERKIMLH'],
 ['SOSIAL','DINSOS'],['S O S I A L','DINSOS'],['INSPEKTORAT','INSPEKTORAT'],['PAMINGGIR','KECAMATAN PAMINGGIR'],['AMUNTAI SELATAN','KECAMATAN AMUNTAI SELATAN'],
 ['AMUNTAI TENGAH','KECAMATAN AMUNTAI TENGAH'],['BANJANG','KECAMATAN BANJANG'],['DANAU PANGGANG','KECAMATAN DANAU PANGGANG'],['HAUR GADING','KECAMATAN HAUR GADING'],
 ['SUNGAI TABUKAN','KECAMATAN SUNGAI TABUKAN'],['AMUNTAI UTARA','KECAMATAN AMUNTAI UTARA'],['SATPOL','SATPOLPP&PK'],['SATUAN POLISI','SATPOLPP&PK'],
 ['RSUD','RSUD PB'],['PEMBALAH BATUNG','RSUD PB'],['PAMBALAH BATUNG','RSUD PB'],['DPRD','SEKRETARIAT DPRD'],['BABIRIK','KECAMATAN BABIRIK'],['KESEHATAN','DINKES'],
 ['DINKES','DINKES'],['DISDIK','DISDIK'],['DISHUB','DISHUB'],['DISKAN','DISKAN'],['DINSOS','DINSOS'],['DISPOPAR','DISPOPAR'],['DISPORA','DISPOPAR'],['DUKCAPIL','DUKCAPIL'],['DPUPR','DPUPR'],
 ['DISPERKIM','DISPERKIMLH'],['DKUPP','DKUPP'],['DPMPTSP','DPMPTSP'],['DPPKB','DPPKB'],['DP3A','DP3A'],['DPMD','DPMD'],['KOMINFO','DISKOMINFOSANDI'],['SETDA','SETDA'],['BKPSDM','BKPSDM'],['BPKAD','BPKAD'],['BAPENDA','BAPENDA'],['PERKIM','DISPERKIMLH']
];
function labelFor(text) {
  const f = String(text || '').toUpperCase().replace(/[\s_.]+/g, ' ');
  for (const [k, v] of KEYS) if (f.includes(k)) return v;
  return null;
}
function sipdLabel(text) {
  if (/RSUD|PAMBALAH|PEMBALAH/i.test(text)) return 'RSUD PB';
  return labelFor(text);
}

// ---------- utilitas ----------
const MONTHS = ['JANUARI','FEBRUARI','MARET','APRIL','MEI','JUNI','JULI','AGUSTUS','SEPTEMBER','OKTOBER','NOVEMBER','DESEMBER'];
const norm = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().toUpperCase();
function cv(v) { // nilai sel ExcelJS -> nilai biasa
  if (v == null) return null;
  if (typeof v === 'object' && !(v instanceof Date)) {
    if ('result' in v) return v.result === undefined ? null : cv(v.result);
    if ('formula' in v || 'sharedFormula' in v) return null;
    if (v.richText) return v.richText.map(t => t.text).join('');
    if ('text' in v) return v.text;
    if ('error' in v) return null;
  }
  return v;
}
function isFormula(v) { return v && typeof v === 'object' && ('formula' in v || 'sharedFormula' in v); }
function num(v) { v = cv(v); if (v == null || v === '') return 0; if (typeof v === 'number') return v; const n = Number(String(v).replace(/[^\d.-]/g, '')); return isNaN(n) ? 0 : n; }
const int = v => Math.round(num(v));
function nipStr(v) {
  v = cv(v);
  if (v == null) return '';
  if (typeof v === 'number') return Math.round(v).toLocaleString('fullwide', { useGrouping: false });
  return String(v).replace(/\s+/g, '').replace(/^'/, '');
}
const fmt = n => (Math.round(n) || 0).toLocaleString('id-ID');
// nama untuk dicocokkan
function nn(s) {
  s = String(s || '').toUpperCase().replace(/,.*$/, '');
  s = s.replace(/\bS\.?\s?PD\.?(\s?SD|\s?I)?\b/g, '');
  s = s.replace(/\b(MUHAMMAD|MUAHAMMAD|MUHAMAD|MOH|MOHD|MOHAMMAD)\b\.?/g, 'M ');
  s = s.replace(/\b(AKHMAD|AHMAD)\b/g, 'A ');
  s = s.replace(/\b(HJ|HAJI|HAJAH|H|DRS|DR|IR|ST)\b\.?/g, ' ');
  return s.replace(/[^A-Z]/g, '');
}
function ratio(a, b) { // kemiripan mirip difflib
  if (!a || !b) return 0;
  const m = a.length, n = b.length; let prev = new Array(n + 1).fill(0);
  for (let i = 1; i <= m; i++) { const cur = [0]; for (let j = 1; j <= n; j++) cur[j] = a[i - 1] === b[j - 1] ? prev[j - 1] + 1 : Math.max(prev[j], cur[j - 1]); prev = cur; }
  return 2 * prev[n] / (m + n);
}
function sim(a, b) { a = nn(a); b = nn(b); if (!a || !b) return 0; if (a.includes(b) || b.includes(a)) return 1; return ratio(a, b); }

async function loadWb(buf) { const wb = new ExcelJS.Workbook(); await wb.xlsx.load(buf); return wb; }
function sheetRows(ws, maxCol) { // array baris (indeks 1..), nilai mentah
  const rows = [];
  const mc = maxCol || ws.columnCount;
  for (let r = 1; r <= ws.rowCount; r++) { const row = ws.getRow(r); const a = []; for (let c = 1; c <= mc; c++) a.push(row.getCell(c).value); rows.push(a); }
  return rows;
}

// ---------- gaya tampilan Excel ----------
const ST = {
  head: { font: { bold: true, color: { argb: 'FFFFFFFF' } }, fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F4E78' } }, alignment: { vertical: 'middle', horizontal: 'center', wrapText: true } },
  border: { top: { style: 'thin', color: { argb: 'FFBFBFBF' } }, left: { style: 'thin', color: { argb: 'FFBFBFBF' } }, bottom: { style: 'thin', color: { argb: 'FFBFBFBF' } }, right: { style: 'thin', color: { argb: 'FFBFBFBF' } } },
  money: '#,##0',
  totalFill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDDEBF7' } },
  okFill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFC6EFCE' } },
  badFill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFC7CE' } },
  warnFill: { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFEB9C' } }
};
function styleHeader(ws, row, c1, c2) {
  const r = ws.getRow(row); r.height = 30;
  for (let c = c1; c <= c2; c++) { const cell = r.getCell(c); cell.font = ST.head.font; cell.fill = ST.head.fill; cell.alignment = ST.head.alignment; cell.border = ST.border; }
}
function styleBody(ws, r1, r2, c1, c2, moneyCols, textCols) {
  for (let r = r1; r <= r2; r++) {
    const row = ws.getRow(r);
    for (let c = c1; c <= c2; c++) {
      const cell = row.getCell(c); cell.border = ST.border;
      if (moneyCols && moneyCols.includes(c)) cell.numFmt = ST.money;
      if (textCols && textCols.includes(c)) cell.numFmt = '@';
    }
  }
}
function styleTotalRow(ws, r, c1, c2) { const row = ws.getRow(r); for (let c = c1; c <= c2; c++) { const cell = row.getCell(c); cell.font = { bold: true }; cell.fill = ST.totalFill; cell.border = ST.border; if (c > c1) cell.numFmt = ST.money; } }
function benarSalahCF(ws, ref) {
  ws.addConditionalFormatting({ ref, rules: [
    { type: 'containsText', operator: 'containsText', text: 'SALAH', style: { fill: ST.badFill, font: { color: { argb: 'FF9C0006' }, bold: true } }, priority: 1 },
    { type: 'containsText', operator: 'containsText', text: 'BENAR', style: { fill: ST.okFill, font: { color: { argb: 'FF006100' } } }, priority: 2 }
  ] });
}
function clearRows(ws, from) { // hapus semua baris mulai baris 'from' (spliceRows ExcelJS kadang meninggalkan baris lama)
  if (Array.isArray(ws._rows)) { if (ws._rows.length >= from) ws._rows.length = from - 1; }
  else if (ws.rowCount >= from) ws.spliceRows(from, ws.rowCount - from + 1);
}
function dropResults(wb) { // buang hasil rumus lama (bulan lalu) supaya Excel menghitung ulang semuanya
  for (const ws of wb.worksheets) ws.eachRow({ includeEmpty: false }, row => row.eachCell({ includeEmpty: false }, cell => {
    const v = cell.value;
    if (v && typeof v === 'object' && ('formula' in v || 'sharedFormula' in v) && 'result' in v) { const nv = Object.assign({}, v); delete nv.result; cell.value = nv; }
  }));
}
// Hasil rumus ikut disimpan (rumus.js) supaya angka tampil walau Excel dibuka tanpa Enable Editing.
async function tulis(wb) { if (typeof isiRumus === 'function') isiRumus(wb); return await wb.xlsx.writeBuffer(); }
async function toBuffer(wb, recalc) {
  if (recalc) { dropResults(wb); wb.calcProperties = Object.assign({}, wb.calcProperties, { fullCalcOnLoad: true }); }
  return tulis(wb);
}

// ---------- nama sheet ----------
// Nama lama (dipakai di dalam program & file bulan-bulan sebelumnya) -> nama baru yang lebih jelas di file hasil.
const SHEETS = {
  data: [['XX', 'REKAP PER SKPD'], ['XXX', 'CEK SP2D SIPD'], ['MASTER PNS', 'DATA PNS'], ['MASTER P3K', 'DATA P3K'], ['SKPD', 'STATUS LAPORAN SKPD']],
  gaji: [['PENCOCOKAN', 'PENCOCOKAN'], ['PENSIUN', 'PENSIUN & DOUBLE JOB'], ['TANPA TPP', 'DI SIPD TANPA TPP'], ['MASTER PNS', 'DATA TPP PNS'], ['MASTER P3K', 'DATA TPP P3K'], ['MASTER NIP', 'NIP SIPD'], ['MASTER SIPD', 'TARIKAN SIPD']]
};
const qName = n => /^[A-Za-z_][A-Za-z0-9_.]*$/.test(n) && !/^[A-Za-z]{1,3}\d+$/.test(n) ? n : "'" + n.replace(/'/g, "''") + "'";
function renameRefs(f, map) { // ganti nama sheet di dalam rumus
  return f.replace(/('(?:[^']|'')+'|[A-Za-z_][A-Za-z0-9_.]*)!/g, (m, ref) => {
    const n = ref[0] === "'" ? ref.slice(1, -1).replace(/''/g, "'") : ref;
    return map.has(n) ? qName(map.get(n)) + '!' : m;
  });
}
function renameSheets(wb, pairs) { // pairs: [[dari, ke]]
  const map = new Map();
  for (const [a, b] of pairs) { if (a === b) continue; const ws = wb.getWorksheet(a); if (ws && !wb.getWorksheet(b)) { ws.name = b; map.set(a, b); } }
  if (!map.size) return;
  for (const ws of wb.worksheets) ws.eachRow({ includeEmpty: false }, row => row.eachCell({ includeEmpty: false }, cell => {
    const v = cell.value;
    if (v && typeof v === 'object' && typeof v.formula === 'string') { const f = renameRefs(v.formula, map); if (f !== v.formula) cell.value = Object.assign({}, v, { formula: f }); }
  }));
}
const toOldNames = (wb, kind) => renameSheets(wb, SHEETS[kind].map(([a, b]) => [b, a]));
const toNewNames = (wb, kind) => renameSheets(wb, SHEETS[kind]);
function dropDefinedNames(wb) { try { const m = wb.definedNames.model.filter(d => d.name && d.name.startsWith('_xlnm')); wb.definedNames.model = m; } catch (e) { /* abaikan */ } }

// ================= TAHAP 1: GABUNGAN =================
function sheetKind(title) { const t = norm(title).replace(/\s/g, ''); return (t.includes('P3K') || t.includes('PPPK')) ? 'P3K' : 'PNS'; }
async function extractSkpd(buf) {
  const wb = await loadWb(buf);
  const out = { PNS: [], P3K: [] }, notes = [];
  let rekap = null;
  for (const ws of wb.worksheets) {
    const title = norm(ws.name);
    if (title.includes('REKAP')) {
      for (let r = 1; r <= ws.rowCount; r++) {
        const vals = ws.getRow(r).values.slice(1).map(cv);
        if (vals.some(v => typeof v === 'string' && norm(v) === 'TOTAL')) { const nums = vals.filter(v => typeof v === 'number'); if (nums.length >= 4) rekap = { bruto: nums[0], bpjs: nums[1], pph: nums[2], bayar: nums[3], n: nums[4] }; }
      }
      continue;
    }
    if (ws.state && ws.state !== 'visible') notes.push(`Sheet tersembunyi "${ws.name}" ikut dibaca.`);
    let hdr = 0, ci = {};
    for (let r = 1; r <= Math.min(ws.rowCount, 30) && !hdr; r++) {
      const vals = []; for (let c = 1; c <= 15; c++) vals.push(norm(cv(ws.getRow(r).getCell(c).value)));
      if (vals.includes('NAMA') && vals.some(v => v.startsWith('NIP') || v.startsWith('NIK'))) {
        hdr = r;
        vals.forEach((v, i) => { const c = i + 1;
          if ((v.startsWith('NIP') || v.startsWith('NIK')) && !ci.nip) ci.nip = c;
          else if (v === 'NAMA' && !ci.nama) ci.nama = c;
          else if (v.startsWith('BRUTO') || v.startsWith('BROTO')) ci.bruto = c;
          else if (v.startsWith('BPJS')) ci.bpjs = c;
          else if (v.startsWith('PPH')) ci.pph = c;
          else if (v.startsWith('DIBAYAR')) ci.bayar = c; });
      }
    }
    if (!hdr) { notes.push(`Sheet "${ws.name}": baris judul (NIP, NAMA, ...) tidak ditemukan, dilewati.`); continue; }
    if (Object.keys(ci).length < 6) notes.push(`Sheet "${ws.name}": kolom tidak lengkap (${Object.keys(ci).join(', ')}).`);
    const kind = sheetKind(ws.name);
    for (let r = hdr + 1; r <= ws.rowCount; r++) {
      const row = ws.getRow(r);
      const nip = cv(row.getCell(ci.nip).value), nama = cv(row.getCell(ci.nama).value), a1 = norm(cv(row.getCell(1).value));
      if (norm(nip).startsWith('TOTAL') || norm(nama).startsWith('TOTAL') || a1.startsWith('TOTAL') || a1.startsWith('JUMLAH')) break;
      if ((nip == null || nip === '') && (nama == null || nama === '')) continue;
      const g = k => ci[k] ? row.getCell(ci[k]).value : null;
      const b = int(g('bruto')), bp = int(g('bpjs')), pp = int(g('pph'));
      const bv = g('bayar');
      let bay;
      if (bv != null && !isFormula(bv) && typeof cv(bv) === 'number') bay = int(bv);
      else bay = b - (bp + pp);
      if (isFormula(g('bruto')) && cv(g('bruto')) == null) notes.push(`Sheet "${ws.name}" baris ${r}: BRUTO berupa rumus tanpa nilai, mohon simpan ulang file di Excel.`);
      const cached = cv(bv);
      if (typeof cached === 'number' && Math.abs(cached - bay) > 0.5) notes.push(`Sheet "${ws.name}" baris ${r}: DIBAYARKAN ${fmt(cached)} tidak sama dengan BRUTO-(BPJS+PPH) ${fmt(bay)}.`);
      out[kind].push({ nip: nipStr(nip), nama: nama == null ? '' : String(nama), bruto: b, bpjs: bp, pph: pp, bayar: bay, sheet: ws.name, row: r });
    }
  }
  return { rows: out, notes, rekap };
}
function readGabunganWb(wb) { // hasil: {PNS:[...], P3K:[...]}
  const res = { PNS: [], P3K: [] };
  const names = wb.worksheets.map(w => w.name);
  const pick = (want, alts) => wb.getWorksheet(want) || alts.map(a => wb.getWorksheet(a)).find(Boolean);
  const pns = pick('PNS', ['DATA PNS', 'MASTER PNS', 'Sheet2']), p3k = pick('P3K', ['DATA P3K', 'MASTER P3K', 'Sheet1']);
  for (const [k, ws] of [['PNS', pns], ['P3K', p3k]]) {
    if (!ws) continue;
    for (let r = 2; r <= ws.rowCount; r++) {
      const v = ws.getRow(r).values; const nip = nipStr(v[2]);
      if (!nip) continue;
      res[k].push({ no: cv(v[1]), nip, nama: cv(v[3]) == null ? '' : String(cv(v[3])), bruto: int(v[4]), bpjs: int(v[5]), pph: int(v[6]), bayar: int(v[7]), skpd: cv(v[8]) == null ? '' : String(cv(v[8])) });
    }
  }
  res._sheets = names;
  return res;
}
function pphOk(b, p) { return p === 0 || Math.abs(b * 5 / 105 - p) < 1 || Math.abs(b * 15 / 115 - p) < 1; }

const GAB_HDR = ['NO', 'NIK/NIP', 'NAMA', 'BRUTO      (Rp) ', 'BPJS           (Rp)', 'PPH 21              (Rp)', 'DIBAYARKAN                                (Rp)', 'SKPD'];
async function buildGabungan(files, prevBuf, opt) {
  // files: [{name, buffer, label}] ; prevBuf: gabungan bulan lalu (opsional)
  opt = opt || {};
  const rep = { skpd: [], issues: [], nipFilled: [], changes: [], missing: [], pphWarn: [], overridden: [], fileNotes: [] };
  let prev = null;
  if (prevBuf) prev = readGabunganWb(await loadWb(prevBuf));
  const byName = new Map(), prevBy = { PNS: new Map(), P3K: new Map() };
  if (prev) for (const k of ['PNS', 'P3K']) for (const r of prev[k]) {
    for (const key of [r.skpd + '|' + nn(r.nama), '|' + nn(r.nama)]) { if (!byName.has(key)) byName.set(key, new Set()); byName.get(key).add(r.nip); }
    prevBy[k].set(r.nip, r);
  }
  const groups = new Map();
  for (const f of files) {
    const label = f.label || labelFor(f.name);
    if (!label) { rep.issues.push(`File "${f.name}" belum dikenali SKPD-nya. Pilih SKPD-nya dulu.`); continue; }
    if (groups.has(label)) rep.issues.push(`SKPD ${label} punya lebih dari satu file ("${groups.get(label).name}" dan "${f.name}"). Yang dipakai file terakhir.`);
    groups.set(label, f);
  }
  const data = { PNS: [], P3K: [] };
  const labels = ORDER.filter(l => groups.has(l)).concat([...groups.keys()].filter(l => !ORDER.includes(l)));
  rep.missing = ORDER.filter(l => !groups.has(l));
  for (const L of labels) {
    const f = groups.get(L);
    const ex = await extractSkpd(f.buffer);
    ex.notes.forEach(n => rep.fileNotes.push(`${L}: ${n}`));
    const tot = { n: 0, bruto: 0, bpjs: 0, pph: 0, bayar: 0, pns: ex.rows.PNS.length, p3k: ex.rows.P3K.length };
    for (const kind of ['PNS', 'P3K']) for (const r of ex.rows[kind]) {
      let nip = r.nip;
      if (!nip) {
        const c = byName.get(L + '|' + nn(r.nama)) || byName.get('|' + nn(r.nama));
        if (c && c.size === 1) { nip = [...c][0]; rep.nipFilled.push({ skpd: L, kind, nama: norm(r.nama), nip, ok: !/000$/.test(nip) }); }
        else rep.issues.push(`${L} (${kind}): NIP kosong untuk ${norm(r.nama)} dan tidak ditemukan di gabungan bulan lalu.`);
      } else if (!/^\d{18}$/.test(nip)) rep.issues.push(`${L} (${kind}): NIP ${nip} untuk ${norm(r.nama)} tidak 18 digit.`);
      const okey = `${L}|${kind}|${r.nip}|${nn(r.nama)}`;
      if (opt.overrides && opt.overrides[okey] != null) {
        const np = Math.round(Number(opt.overrides[okey])) || 0;
        rep.overridden.push({ skpd: L, kind, nama: norm(r.nama), lama: r.pph, baru: np });
        r.pph = np; r.bayar = r.bruto - (r.bpjs + np);
      } else if (!pphOk(r.bruto, r.pph)) {
        const pv = prevBy[kind].get(nip);
        const stale = pv && pv.pph === r.pph && pv.bruto !== r.bruto;
        rep.pphWarn.push({ key: okey, skpd: L, kind, nip, nama: norm(r.nama), bpjs: r.bpjs, saran15: Math.round(r.bruto * 15 / 115), dpmptsp: L === 'DPMPTSP', bruto: r.bruto, pph: r.pph, saran5: Math.round(r.bruto * 5 / 105), stale, prevBruto: pv ? pv.bruto : null });
      }
      data[kind].push({ nip, nama: r.nama, bruto: r.bruto, bpjs: r.bpjs, pph: r.pph, bayar: r.bayar, skpd: L });
      tot.n++; tot.bruto += r.bruto; tot.bpjs += r.bpjs; tot.pph += r.pph; tot.bayar += r.bayar;
    }
    let cek = 'TIDAK ADA REKAP';
    if (ex.rekap) cek = (Math.abs(ex.rekap.bruto - tot.bruto) < 1 && Math.abs(ex.rekap.bpjs - tot.bpjs) < 1 && Math.abs(ex.rekap.pph - tot.pph) < 1 && Math.abs(ex.rekap.bayar - tot.bayar) < 1) ? 'BENAR' : 'SALAH';
    if (cek === 'SALAH' && rep.overridden.some(o => o.skpd === L)) cek = 'SALAH (karena PPH diperbaiki)';
    rep.skpd.push(Object.assign({ skpd: L, file: f.name, rekap: ex.rekap, cek }, tot));
  }
  if (prev) for (const kind of ['PNS', 'P3K']) {
    const now = new Map(data[kind].map(r => [r.nip, r]));
    for (const [nip, r] of prevBy[kind]) if (!now.has(nip) && groups.has(r.skpd)) rep.changes.push({ kind, status: 'Keluar', skpd: r.skpd, nip, nama: norm(r.nama) });
    for (const [nip, r] of now) { const p = prevBy[kind].get(nip); if (!p) rep.changes.push({ kind, status: 'Baru', skpd: r.skpd, nip, nama: norm(r.nama) }); else if (p.skpd !== r.skpd && !now.has(nip + '#')) rep.changes.push({ kind, status: `Pindah dari ${p.skpd}`, skpd: r.skpd, nip, nama: norm(r.nama) }); }
  }
  // tulis workbook
  const wb = new ExcelJS.Workbook();
  const widths = [6, 21, 38, 16, 14, 16, 18, 34];
  for (const kind of ['PNS', 'P3K']) {
    const ws = wb.addWorksheet(kind, { properties: { tabColor: { argb: kind === 'PNS' ? 'FF4472C4' : 'FF70AD47' } }, views: [{ state: 'frozen', ySplit: 1 }] });
    ws.addRow(GAB_HDR);
    data[kind].forEach((r, i) => ws.addRow([i + 1, r.nip, r.nama, r.bruto, r.bpjs, r.pph, r.bayar, r.skpd]));
    widths.forEach((w, i) => ws.getColumn(i + 1).width = w);
    styleHeader(ws, 1, 1, 8);
    styleBody(ws, 2, data[kind].length + 1, 1, 8, [4, 5, 6, 7], [2]);
    ws.autoFilter = { from: 'A1', to: `H${data[kind].length + 1}` };
  }
  rep.count = { PNS: data.PNS.length, P3K: data.P3K.length };
  rep.totals = {};
  for (const k of ['PNS', 'P3K']) rep.totals[k] = data[k].reduce((a, r) => { a.bruto += r.bruto; a.bpjs += r.bpjs; a.pph += r.pph; a.bayar += r.bayar; return a; }, { bruto: 0, bpjs: 0, pph: 0, bayar: 0 });
  return { buffer: await toBuffer(wb), data, report: rep };
}

// ================= SIPD REGISTER SP2D =================
const SP2D_RE = /(\d{2}\.\d{2}\/\d{2}\.\d\/\d+\/(LS|GU|UP|TU|GJ)\/[\d.]+\/[A-Z][A-Z0-9]*\/\d+\/\d{4})(.*?)\b(LS|GU|UP|TU|GJ)\s*Rp\s*([\d.]+),\d\d\s*Rp\s*([\d.]+),\d\d/g;
function parseSp2dText(text) {
  let t = text.replace(/\s+/g, ' ');
  t = t.replace(/\s*\/\s*/g, '/').replace(/Rp\s+/g, 'Rp').replace(/No \. Tanggal SP ?2 ?D.*?Bruto Potongan/g, ' ').replace(/(\d)\s+\.(\d)/g, '$1.$2');
  const rows = []; let m;
  SP2D_RE.lastIndex = 0;
  while ((m = SP2D_RE.exec(t))) rows.push({ nomor: m[1], ket: m[3].trim(), jenis: m[4], bruto: Number(m[5].replace(/\./g, '')), potongan: Number(m[6].replace(/\./g, '')) });
  return rows;
}
function isTpp(ket) { return /tunjangan|penghasilan|\bTPP\b/i.test(ket) && !/honor|ganti uang|tunjangan profesi|carry over|iuran/i.test(ket); }
async function readSp2d(file) { // file: {name, buffer}; PDF atau Excel
  let text = '';
  if (/\.pdf$/i.test(file.name)) {
    const pdfjs = root.pdfjsLib || (typeof require !== 'undefined' ? require('pdfjs-dist/legacy/build/pdf.js') : null);
    const doc = await pdfjs.getDocument({ data: new Uint8Array(file.buffer), disableFontFace: true }).promise;
    const parts = [];
    for (let p = 1; p <= doc.numPages; p++) { const tc = await (await doc.getPage(p)).getTextContent(); parts.push(tc.items.map(i => i.str).join(' ')); }
    text = parts.join(' ');
  } else {
    const wb = await loadWb(file.buffer);
    const parts = [];
    for (const ws of wb.worksheets) for (let r = 1; r <= ws.rowCount; r++) {
      const vals = ws.getRow(r).values.slice(1).map(v => { v = cv(v); if (typeof v === 'number') return 'Rp' + Math.round(v).toLocaleString('id-ID') + ',00'; return v == null ? '' : String(v); });
      parts.push(vals.join(' '));
    }
    text = parts.join('\n');
  }
  return parseSp2dText(text);
}
// Bulan yang disebut di keterangan SP2D (NOPEMBER = NOVEMBER, PEBRUARI = FEBRUARI).
function bulanDisebut(ket) {
  const up = String(ket || '').toUpperCase(), out = new Set(), AL = { NOPEMBER: 'NOVEMBER', PEBRUARI: 'FEBRUARI' };
  const re = /\b(JANUARI|FEBRUARI|PEBRUARI|MARET|APRIL|MEI|JUNI|JULI|AGUSTUS|SEPTEMBER|OKTOBER|NOVEMBER|NOPEMBER|DESEMBER)\b/g; let m;
  while ((m = re.exec(up))) out.add(MONTHS.indexOf(AL[m[1]] || m[1]) + 1);
  return [...out];
}
// month: satu bulan (angka) atau beberapa bulan (array) untuk laporan gabungan.
// SP2D masuk ke bulan TERAKHIR yang disebut di keterangannya (kekurangan bulan lalu ikut SP2D bulan berjalan);
// SP2D tanpa nama bulan tetap dipakai.
function aggregateSp2d(rows, month) {
  const tpp = [], skipped = [], agg = new Map();
  const set = Array.isArray(month) ? month.map(Number) : (month ? [Number(month)] : []);
  for (const r of rows) {
    if (!isTpp(r.ket)) continue;
    const b = bulanDisebut(r.ket), milik = b.length ? Math.max(...b) : 0;
    if (set.length && milik && !set.includes(milik)) { skipped.push(Object.assign({ alasan: `bulan ${MONTHS[milik - 1]}` }, r)); continue; }
    const label = sipdLabel(r.ket);
    r.label = label; tpp.push(r);
    if (!label) continue;
    const a = agg.get(label) || { bruto: 0, potongan: 0, n: 0 };
    a.bruto += r.bruto; a.potongan += r.potongan; a.n++; agg.set(label, a);
  }
  for (const a of agg.values()) a.neto = a.bruto - a.potongan;
  return { tpp, skipped, agg };
}

// ================= TAHAP 2: DATA TPP =================
// aggSiap: jumlah SP2D per SKPD yang sudah jadi (dari bacaSp2dTersimpan), dipakai gabungan sekali klik.
async function buildDataTpp(templateBuf, gab, sp2dFiles, month, aggSiap) {
  const wb = await loadWb(templateBuf);
  toOldNames(wb, 'data');
  const rep = { xxx: [], skpdStatus: [], sp2d: null, unmatchedSp2d: [] };
  const fillMaster = (name, rows) => {
    const ws = wb.getWorksheet(name); if (!ws) throw new Error(`Sheet "${name}" tidak ada di template Data TPP.`);
    clearRows(ws, 2);
    rows.forEach((r, i) => { const rr = i + 2; ws.getRow(rr).values = [i + 1, r.nip, r.nama, r.bruto, r.bpjs, r.pph, r.bayar, r.skpd]; });
    // Kolom BRUTO UNTUK BPJS tidak lagi di sini (sudah ada file LAPORAN BPJS tersendiri, permintaan Vard 3 Des 2026)
    ws.getRow(1).getCell(1).value = 'NO';
    for (const c of [9, 10, 11, 12]) { const h = ws.getRow(1).getCell(c); h.value = null; h.style = {}; ws.getColumn(c).style = {}; ws.getColumn(c).width = 10; }
    styleHeader(ws, 1, 1, 8);
    styleBody(ws, 2, rows.length + 1, 1, 8, [4, 5, 6, 7], [2]);
    ws.views = [{ state: 'frozen', ySplit: 1 }];
    ws.autoFilter = { from: 'A1', to: `H${rows.length + 1}` };
  };
  fillMaster('MASTER PNS', gab.PNS); fillMaster('MASTER P3K', gab.P3K);
  // jumlah per SKPD (dihitung sendiri untuk laporan)
  const sum = new Map();
  for (const r of gab.PNS.concat(gab.P3K)) { const a = sum.get(r.skpd) || { bruto: 0, pot: 0, bayar: 0 }; a.bruto += r.bruto; a.pot += r.bpjs + r.pph; a.bayar += r.bayar; sum.set(r.skpd, a); }
  let agg = aggSiap || null;
  if (sp2dFiles && sp2dFiles.length) {
    let rows = [];
    for (const f of sp2dFiles) rows = rows.concat(await readSp2d(f));
    const A = aggregateSp2d(rows, month); agg = A.agg; rep.sp2d = { total: rows.length, tpp: A.tpp, skipped: A.skipped };
    rep.unmatchedSp2d = A.tpp.filter(r => !r.label);
  }
  const x = wb.getWorksheet('XXX');
  if (x) {
    for (let r = 2; r <= x.rowCount; r++) {
      const L = cv(x.getRow(r).getCell(2).value); if (!L || typeof L !== 'string') continue;
      const row = x.getRow(r);
      if (agg) { const a = agg.get(L); row.getCell(9).value = a ? a.bruto : null; row.getCell(10).value = a ? a.potongan : null; row.getCell(11).value = a ? a.neto : null; }
      else { row.getCell(9).value = null; row.getCell(10).value = null; row.getCell(11).value = null; }
      [9, 10, 11].forEach(c => row.getCell(c).numFmt = ST.money);
      const s = sum.get(L) || { bruto: 0, pot: 0, bayar: 0 }, a = agg && agg.get(L);
      rep.xxx.push({ skpd: L, bruto: s.bruto, pot: s.pot, bayar: s.bayar, sBruto: a ? a.bruto : null, sPot: a ? a.potongan : null, sNeto: a ? a.neto : null,
        cek: !a ? (agg ? 'TIDAK ADA SP2D' : 'BELUM DIISI') : [a.bruto === s.bruto, a.potongan === s.pot, a.neto === s.bayar] });
    }
    benarSalahCF(x, 'M2:O60');
    for (let c = 3; c <= 11; c++) if (c !== 8) x.getColumn(c).numFmt = ST.money;
  }
  const xx = wb.getWorksheet('XX');
  if (xx) { for (const c of [3, 4, 5, 6, 10, 11, 12, 13, 17, 18, 19, 20]) xx.getColumn(c).numFmt = ST.money; }
  // Sheet STATUS LAPORAN SKPD tidak dipakai lagi (permintaan Vard 3 Des 2026): dihapus dari file. Status tetap dihitung untuk layar.
  const sk = wb.getWorksheet('SKPD');
  const daftarSk = sk ? [] : rep.xxx.map(x => x.skpd);
  if (sk) for (let r = 2; r <= sk.rowCount; r++) { const L = cv(sk.getRow(r).getCell(2).value); if (L) daftarSk.push(L); }
  for (const L of daftarSk) rep.skpdStatus.push({ skpd: L, status: sum.has(L) ? 'SUDAH' : 'BELUM' });
  if (sk) wb.removeWorksheet(sk.id);
  toNewNames(wb, 'data');
  for (const [n, c] of [['DATA PNS', 'FF4472C4'], ['DATA P3K', 'FF70AD47']]) { const w = wb.getWorksheet(n); if (w) w.properties.tabColor = { argb: c }; }
  return { buffer: await toBuffer(wb, true), report: rep };
}
// Jumlah SP2D per SKPD yang tersimpan di sheet CEK SP2D SIPD: Map SKPD -> {bruto, potongan, neto} (null = SP2D-nya kosong).
function bacaSp2dTersimpan(wb) {
  toOldNames(wb, 'data');
  const x = wb.getWorksheet('XXX'), out = new Map(); if (!x) return out;
  for (let r = 2; r <= x.rowCount; r++) { const row = x.getRow(r), L = cv(row.getCell(2).value); if (!L || typeof L !== 'string') continue;
    const v = [9, 10, 11].map(c => cv(row.getCell(c).value)); out.set(L, v.every(n => typeof n === 'number') ? { bruto: v[0], potongan: v[1], neto: v[2] } : null); }
  return out;
}
// Satu file tarikan SIPD dari beberapa file PNS/P3K GAJI (bulan terbaru dulu): semua pegawai bulan terbaru,
// ditambah pegawai yang hanya ada di bulan sebelumnya. Kolom disamakan menurut judulnya.
async function gabungTarikan(bufs) {
  const wb = new ExcelJS.Workbook(), ws = wb.addWorksheet('TARIKAN'), ada = new Set(); let judul = null;
  for (const buf of bufs) {
    const w = await loadWb(buf); toOldNames(w, 'gaji'); const m = w.getWorksheet('MASTER SIPD'); if (!m) throw new Error('Sheet TARIKAN SIPD tidak ada di file pencocokan gaji.');
    const s = sheetRows(m), h = s[0].map(v => String(cv(v) == null ? '' : cv(v)).trim()), iN = h.indexOf('nip'); if (iN < 0) throw new Error('Kolom "nip" tidak ada di sheet TARIKAN SIPD.');
    if (!judul) { judul = h; ws.addRow(h); }
    const urut = judul.map(n => h.indexOf(n));
    for (const row of s.slice(1)) { const k = nipStr(row[iN]); if (!k || ada.has(k)) continue; ada.add(k); ws.addRow(urut.map(i => i < 0 ? null : cv(row[i]))); }
  }
  return wb.xlsx.writeBuffer();
}
function readDataTppMasters(wb) {
  toOldNames(wb, 'data');
  const res = {};
  for (const [k, n] of [['PNS', 'MASTER PNS'], ['P3K', 'MASTER P3K']]) {
    const ws = wb.getWorksheet(n); res[k] = [];
    if (!ws) continue;
    for (let r = 2; r <= ws.rowCount; r++) { const v = ws.getRow(r).values; const nip = nipStr(v[2]); if (!nip) continue;
      res[k].push({ no: cv(v[1]), nip, nama: cv(v[3]) == null ? '' : String(cv(v[3])), bruto: int(v[4]), bpjs: int(v[5]), pph: int(v[6]), bayar: int(v[7]), skpd: cv(v[8]) == null ? '' : String(cv(v[8])) }); }
  }
  return res;
}

// ================= TAHAP 3: PENCOCOKAN GAJI SIPD =================
// Mencocokkan NIP di rekap TPP dengan SIPD (SIPD dianggap benar). sipdNama: Map NIP -> nama di SIPD.
function cocokkanNip(tpp, sipdNama) {
  const tppNips = new Set(tpp.map(r => r.nip)), semua = [...sipdNama.keys()];
  const match = new Map(), fixed = [], notFound = [];
  tpp.forEach((r, i) => {
    const nip = r.nip;
    if (sipdNama.has(nip) && sim(sipdNama.get(nip), r.nama) >= 0.6) { match.set(i, nip); return; }
    let how = '15 digit awal NIP sama';
    let cand = semua.filter(k => k.slice(0, 15) === nip.slice(0, 15) && sim(sipdNama.get(k), r.nama) >= 0.6);
    if (!cand.length) { how = 'NIP beda, dicocokkan dari nama'; cand = semua.filter(k => nn(sipdNama.get(k)) === nn(r.nama) && (!tppNips.has(k) || k === nip)); }
    if (cand.length === 1) { match.set(i, cand[0]); fixed.push({ skpd: r.skpd, nama: norm(r.nama), lama: nip, baru: cand[0], how, perluCek: how.startsWith('NIP beda') }); }
    else notFound.push({ skpd: r.skpd, nama: norm(r.nama), nip, bruto: r.bruto });
  });
  return { match, fixed, notFound };
}
async function buildPencocokan(templateBuf, sipdBuf, master, kind) {
  const masterName = kind === 'PNS' ? 'MASTER PNS' : 'MASTER P3K';
  const wb = await loadWb(templateBuf);
  toOldNames(wb, 'gaji'); dropDefinedNames(wb);
  const sw = (await loadWb(sipdBuf)).worksheets[0];
  const sAll = sheetRows(sw);
  const hdr = sAll[0].map(v => String(cv(v) == null ? '' : cv(v)).trim());
  const iN = hdr.indexOf('nip'), iNama = hdr.indexOf('nama'), iSkpd = hdr.indexOf('nmskpd'), iTpp = hdr.indexOf('tjtpp');
  if (iN < 0) {
    throw new Error('Kolom "nip" tidak ditemukan di tarikan SIPD ' + kind + '. Kotak ini harus diisi file tarikan gaji dari SIPD (baris pertama berisi judul kolom nip, nama, nmskpd, tjtpp), bukan file ' + kind + ' GAJI bulan lalu.'); }
  const sipd = new Map();
  for (const r of sAll.slice(1)) { const k = nipStr(r[iN]); if (k) sipd.set(k, r); }
  const sName = k => String(cv(sipd.get(k)[iNama]) || '');
  const tpp = master.map(r => Object.assign({}, r));
  const { match, fixed, notFound } = cocokkanNip(tpp, new Map([...sipd.keys()].map(k => [k, sName(k)])));
  const rep = { fixed, notFound, double: [], tanpa: [], pensiun: [], kind };
  const agg = new Map();
  for (const [i, k] of match) { const a = agg.get(k) || { rows: [] }; a.rows.push(tpp[i]); agg.set(k, a); }
  for (const [k, a] of agg) {
    const rs = a.rows; a.vals = ['bruto', 'bpjs', 'pph', 'bayar'].map(f => rs.reduce((s, x) => s + x[f], 0));
    const main = rs.reduce((m, x) => x.bruto > m.bruto ? x : m, rs[0]); a.nama = main.nama; a.skpd = main.skpd; a.main = main;
    if (rs.length > 1) rep.double.push({ nip: k, nama: norm(main.nama), rows: rs.map(x => ({ skpd: x.skpd, nip: x.nip, nama: x.nama, bruto: x.bruto, bpjs: x.bpjs, pph: x.pph, bayar: x.bayar })), real: rs.filter(x => x.bruto > 0).length > 1 });
  }
  const cnt = new Map();
  for (const [k, a] of agg) { const s = String(cv(sipd.get(k)[iSkpd]) || '').trim(); const m = cnt.get(s) || new Map(); m.set(a.skpd, (m.get(a.skpd) || 0) + 1); cnt.set(s, m); }
  const skpdMap = new Map([...cnt].map(([s, m]) => [s, [...m].sort((a, b) => b[1] - a[1])[0][0]]));
  const oldKet = new Map();
  for (const n of ['TANPA TPP', 'PENSIUN']) { const ws = wb.getWorksheet(n); if (!ws) continue; for (let r = 2; r <= ws.rowCount; r++) { const v = ws.getRow(r).values; const k = nipStr(v[1]); const ket = cv(v[8]); if (k && ket && ket !== 'DOUBLE JOB') oldKet.set(k, ket); } }
  const snips = [...sipd.keys()].sort();
  const tot = ['bruto', 'bpjs', 'pph', 'bayar'].map(f => tpp.reduce((s, x) => s + x[f], 0));
  // MASTER SIPD
  let ws = wb.getWorksheet('MASTER SIPD') || wb.addWorksheet('MASTER SIPD');
  clearRows(ws, 1);
  sAll.forEach((row, i) => { ws.getRow(i + 1).values = row.map(cv); });
  // MASTER NIP
  ws = wb.getWorksheet('MASTER NIP') || wb.addWorksheet('MASTER NIP');
  clearRows(ws, 2);
  snips.forEach((k, i) => { ws.getRow(i + 2).values = [k, sName(k)]; });
  styleHeader(ws, 1, 1, 2); styleBody(ws, 2, snips.length + 1, 1, 2, [], [1]); ws.views = [{ state: 'frozen', ySplit: 1 }];
  ws.getColumn(1).width = 21; ws.getColumn(2).width = 40;
  // MASTER (TPP) urut NIP
  ws = wb.getWorksheet(masterName) || wb.addWorksheet(masterName);
  clearRows(ws, 2);
  const ts = tpp.slice().sort((a, b) => a.nip < b.nip ? -1 : a.nip > b.nip ? 1 : 0);
  ts.forEach((r, i) => { ws.getRow(i + 2).values = [r.no, r.nip, r.nama, r.bruto, r.bpjs, r.pph, r.bayar, r.skpd]; });
  let n = ts.length + 1, b = n + 9;
  styleHeader(ws, 1, 1, 8); styleBody(ws, 2, n, 1, 8, [4, 5, 6, 7], [2]); ws.views = [{ state: 'frozen', ySplit: 1 }];
  ws.getRow(b).getCell(3).value = 'TOTAL MASTER SKPD'; ws.getRow(b + 2).getCell(3).value = 'DATA REKAP SP2D';
  'DEFG'.split('').forEach((col, j) => { ws.getRow(b).getCell(4 + j).value = { formula: `SUM(${col}2:${col}${n})` }; ws.getRow(b + 2).getCell(4 + j).value = tot[j]; ws.getRow(b + 4).getCell(4 + j).value = { formula: `IF(${col}${b}=${col}${b + 2},"BENAR","SALAH")` }; });
  styleTotalRow(ws, b, 3, 7); styleTotalRow(ws, b + 2, 3, 7); benarSalahCF(ws, `D${b + 4}:G${b + 4}`);
  ws.autoFilter = { from: 'A1', to: `H${n}` };
  // PENCOCOKAN
  ws = wb.getWorksheet('PENCOCOKAN') || wb.addWorksheet('PENCOCOKAN');
  clearRows(ws, 2);
  ws.getRow(1).getCell(11).value = 'CATATAN';
  const fixedBy = new Map(rep.fixed.map(x => [x.baru, x]));
  const tanpa = [];
  snips.forEach((k, idx) => {
    const r = idx + 2, s = sipd.get(k); let vals, note = '';
    if (agg.has(k)) {
      const a = agg.get(k); vals = [k, sName(k), k, a.nama, ...a.vals, a.skpd];
      if (fixedBy.has(k)) note = `NIP di rekap SKPD ${fixedBy.get(k).lama}, diperbaiki sesuai SIPD` + (fixedBy.get(k).perluCek ? ' (NIP beda jauh, mohon cek)' : '');
      if (a.rows.length > 1) { const real = a.rows.filter(x => x.bruto > 0).length > 1; note = (note ? note + '; ' : '') + (real ? 'DOUBLE JOB: ' + a.rows.map(x => `${x.skpd} ${fmt(x.bruto)}`).join(' + ') + ' (rincian di sheet PENSIUN & DOUBLE JOB)' : 'Ada baris 0 di SKPD lain (lihat sheet PENSIUN & DOUBLE JOB)'); }
    } else {
      const sk = skpdMap.get(String(cv(s[iSkpd]) || '').trim()) || String(cv(s[iSkpd]) || '').trim();
      vals = [k, sName(k), k, sName(k), 0, 0, 0, 0, sk];
      const tt = num(s[iTpp]);
      note = 'Tidak ada di rekap TPP' + (tt ? ` (tjtpp di SIPD Rp${fmt(tt)})` : '');
      tanpa.push([k, sName(k), 0, 0, 0, 0, sk, oldKet.get(k) || null]); rep.tanpa.push({ nip: k, nama: sName(k), skpd: sk, tjtpp: tt });
    }
    ws.getRow(r).values = [...vals, { formula: `IF(A${r}=C${r},"BENAR","SALAH")` }, note || null];
  });
  const last = snips.length + 1;
  styleHeader(ws, 1, 1, 11); styleBody(ws, 2, last, 1, 11, [5, 6, 7, 8], [1, 3]);
  for (let r = 2; r <= last; r++) { const c = ws.getRow(r).getCell(11); if (c.value) { c.fill = ST.warnFill; c.alignment = { wrapText: false }; } }
  benarSalahCF(ws, `J2:J${last}`);
  ws.views = [{ state: 'frozen', ySplit: 1 }];
  ws.getColumn(11).width = 60;
  // PENSIUN: atas = tidak ada di SIPD + baris 0 dari double; bawah (mulai baris 20) = rincian double job
  let wp = wb.getWorksheet('PENSIUN');
  const top = rep.notFound.map(x => { const t = tpp.find(y => y.nip === x.nip && norm(y.nama) === x.nama) || {}; return [t.nip, t.nama, t.bruto || 0, t.bpjs || 0, t.pph || 0, t.bayar || 0, t.skpd, oldKet.get(t.nip) || null]; });
  const blocks = [];
  for (const d of rep.double) {
    if (d.real) { const rs = d.rows.slice().sort((p, q) => p.bruto - q.bruto); blocks.push(rs); }
    else d.rows.filter(x => x.bruto === 0).forEach(x => top.push([x.nip, x.nama, 0, 0, 0, 0, x.skpd, null]));
  }
  rep.pensiun = top.map(t => ({ nip: t[0], nama: t[1], bruto: t[2], skpd: t[6] }));
  if (!wp && (top.length || blocks.length)) { wp = wb.addWorksheet('PENSIUN'); wp.getRow(1).values = ['NIK/NIP', 'NAMA', 'BRUTO      (Rp) ', 'BPJS           (Rp)', 'PPH 21              (Rp)', 'DIBAYARKAN                                (Rp)', 'SKPD', 'KET']; }
  let topEnd = 19;
  if (wp) {
    clearRows(wp, 2);
    if (!cv(wp.getRow(1).getCell(8).value)) wp.getRow(1).getCell(8).value = 'KET';
    top.forEach((t, i) => { wp.getRow(i + 2).values = t; });
    topEnd = Math.max(19, top.length + 3);
    let r = topEnd + 1;
    for (const rs of blocks) {
      const start = r;
      rs.forEach((x, j) => { wp.getRow(r).values = [x.nip, x.nama, x.bruto, x.bpjs, x.pph, x.bayar, x.skpd, j === 0 ? 'DOUBLE JOB' : null]; r++; });
      'CDEF'.split('').forEach((col, j) => { wp.getRow(r).getCell(3 + j).value = { formula: rs.map((_, q) => `${col}${start + q}`).join('+') }; });
      styleTotalRow(wp, r, 2, 6); wp.getRow(r).getCell(2).value = 'JUMLAH';
      r += 4;
    }
    styleHeader(wp, 1, 1, 8); styleBody(wp, 2, Math.max(2, top.length + 1), 1, 8, [3, 4, 5, 6], [1]);
    styleBody(wp, topEnd + 1, r, 1, 8, [3, 4, 5, 6], [1]);
    [21, 34, 16, 14, 16, 18, 30, 14].forEach((w, i) => wp.getColumn(i + 1).width = w);
  }
  // TANPA TPP
  const wt = wb.getWorksheet('TANPA TPP') || wb.addWorksheet('TANPA TPP');
  clearRows(wt, 2);
  if (!cv(wt.getRow(1).getCell(8).value)) wt.getRow(1).getCell(8).value = 'KET';
  tanpa.forEach((t, i) => { wt.getRow(i + 2).values = t; });
  styleHeader(wt, 1, 1, 8); styleBody(wt, 2, Math.max(2, tanpa.length + 1), 1, 8, [3, 4, 5, 6], [1]);
  // blok total PENCOCOKAN
  b = last + 10;
  const lab = [[0, 'TOTAL PENCOCOKAN'], [1, 'TOTAL PENSIUN'], [2, 'TOTAL PENSIUN + PENCOCOKAN'], [4, 'DATA REKAP'], [6, 'SELISIH'], [7, 'TOTAL PENSIUN + PENCOCOKAN : DATA REKAP']];
  lab.forEach(([o, t]) => ws.getRow(b + o).getCell(4).value = t);
  'EFGH'.split('').forEach((col, j) => {
    const pc = 'CDEF'[j];
    ws.getRow(b).getCell(5 + j).value = { formula: `SUM(${col}2:${col}${last})` };
    ws.getRow(b + 1).getCell(5 + j).value = wp ? { formula: `SUM(PENSIUN!${pc}2:${pc}${topEnd})` } : 0;
    ws.getRow(b + 2).getCell(5 + j).value = { formula: `${col}${b}+${col}${b + 1}` };
    ws.getRow(b + 4).getCell(5 + j).value = tot[j];
    ws.getRow(b + 6).getCell(5 + j).value = { formula: `${col}${b + 2}-${col}${b + 4}` };
    ws.getRow(b + 7).getCell(5 + j).value = { formula: `IF(${col}${b + 2}=${col}${b + 4},"BENAR","SALAH")` };
  });
  [0, 1, 2, 4, 6].forEach(o => styleTotalRow(ws, b + o, 4, 8)); benarSalahCF(ws, `E${b + 7}:H${b + 7}`);
  ws.autoFilter = { from: 'A1', to: `K${last}` };
  // hitung sendiri untuk laporan
  const pcTot = [0, 0, 0, 0]; for (const a of agg.values()) a.vals.forEach((v, j) => pcTot[j] += v);
  const penTot = [0, 0, 0, 0]; for (const t of top) [2, 3, 4, 5].forEach((c, j) => penTot[j] += t[c] || 0);
  rep.check = { pencocokan: pcTot, pensiun: penTot, rekap: tot, ok: pcTot.every((v, j) => v + penTot[j] === tot[j]) };
  rep.rows = snips.map(k => agg.has(k) ? { nip: k, bruto: agg.get(k).vals[0], pph: agg.get(k).vals[2], bayar: agg.get(k).vals[3] } : { nip: k, bruto: 0, pph: 0, bayar: 0 });
  rep.count = { sipd: snips.length, tpp: tpp.length };
  wb.views = [{ activeTab: wb.worksheets.indexOf(ws) }];
  toNewNames(wb, 'gaji');
  return { buffer: await toBuffer(wb, true), report: rep };
}
async function readPencocokanRows(buf) {
  const ws = (await loadWb(buf)).getWorksheet('PENCOCOKAN'); const rows = [];
  for (let r = 2; r <= ws.rowCount; r++) { const v = ws.getRow(r).values; const a = nipStr(v[1]); if (!a) continue; rows.push({ nip: nipStr(v[3]) || a, bruto: int(v[5]), pph: int(v[7]), bayar: int(v[8]) }); }
  return rows;
}

// ================= TAHAP 4: FORMAT UPLOAD (format TIDAK diubah) =================
// File diolah langsung di tingkat XML: semua bagian file (gaya, lebar kolom, Sheet2, Sheet3, dll)
// tetap sama persis dengan format bulan lalu. Yang diganti hanya isi baris data di Sheet1.
const xmlEsc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function colOf(ref) { return ref.replace(/\d+/g, ''); }
async function buildUpload(templateBuf, rows, year, month) {
  const JSZip = root.JSZip || (typeof require !== 'undefined' ? require('jszip') : null);
  const zip = await JSZip.loadAsync(templateBuf);
  const wbXml = await zip.file('xl/workbook.xml').async('string');
  const rels = await zip.file('xl/_rels/workbook.xml.rels').async('string');
  const firstRid = (wbXml.match(/<sheet [^>]*r:id="([^"]+)"/) || [])[1];
  const tgt = (rels.match(new RegExp('<Relationship [^>]*Id="' + firstRid + '"[^>]*>')) || [''])[0].match(/Target="([^"]+)"/)[1];
  const sheetPath = 'xl/' + tgt.replace(/^\/?xl\//, '').replace(/^\//, '');
  let xml = await zip.file(sheetPath).async('string');
  const sstPath = 'xl/sharedStrings.xml';
  let sst = zip.file(sstPath) ? await zip.file(sstPath).async('string') : null;
  const inline = !sst; // file format yang disimpan ulang (mis. openpyxl) memakai teks langsung di sel (inlineStr)
  const sis = inline ? [] : sst.match(/<si>[\s\S]*?<\/si>/g) || [];
  const sstText = sis.map(x => (x.match(/<t[^>]*>([\s\S]*?)<\/t>/g) || []).map(t => t.replace(/<[^>]+>/g, '')).join(''));
  const sstIdx = new Map(); sstText.forEach((t, i) => { if (!sstIdx.has(t)) sstIdx.set(t, i); });
  const added = [];
  const sid = t => { t = String(t); if (sstIdx.has(t)) return sstIdx.get(t); const i = sis.length + added.length; added.push(t); sstIdx.set(t, i); return i; };
  const sdStart = xml.indexOf('<sheetData>'), sdEnd = xml.indexOf('</sheetData>');
  if (sdStart < 0 || sdEnd < 0) throw new Error('Sheet1 format upload tidak terbaca.');
  const body = xml.slice(sdStart + 11, sdEnd);
  const rowXml = body.match(/<row [^>]*?(\/>|>[\s\S]*?<\/row>)/g) || [];
  const rowNum = r => Number(r.match(/ r="(\d+)"/)[1]);
  const header = rowXml.filter(r => rowNum(r) === 1);
  const oldRows = rowXml.filter(r => rowNum(r) > 1);
  // gaya & atribut baris dari baris data contoh
  const sample = oldRows.find(r => /<c r="A\d+"[^>]*t="(s|inlineStr)"/.test(r)) || oldRows[0];
  const rowAttr = (sample.match(/^<row ([^>]*?)\/?>/)[1]).replace(/ ?r="\d+"/, '').trim();
  const cellS = {}, cellN = {}; (sample.match(/<c [^>]*>/g) || []).forEach(c => { const ref = c.match(/r="([A-Z]+)\d+"/)[1]; const s = c.match(/ s="(\d+)"/); cellS[ref] = s ? s[1] : null; cellN[ref] = / t="n"/.test(c); });
  // POTONGAN: ikuti bentuk yang paling banyak di format lama (teks '0' atau angka 0)
  let eText = 0, eNum = 0;
  for (const r of oldRows) { const m = r.match(/<c r="E\d+"([^>]*)>/); if (!m || !/<v>|<is>/.test(r.slice(r.indexOf(m[0])))) continue; if (/t="(s|inlineStr|str)"/.test(m[1])) eText++; else eNum++; }
  const zeroText = eText > eNum;
  const serial = Math.round((Date.UTC(year, month - 1, 1) - Date.UTC(1899, 11, 30)) / 86400000);
  const S = c => cellS[c] != null ? ` s="${cellS[c]}"` : '';
  const N = c => S(c) + (cellN[c] ? ' t="n"' : ''); // angka: tulis t="n" bila format bulan lalu menulisnya
  const teks = (c, r, t) => inline ? `<c r="${c}${r}"${S(c)} t="inlineStr"><is><t>${xmlEsc(String(t))}</t></is></c>` : `<c r="${c}${r}"${S(c)} t="s"><v>${sid(String(t))}</v></c>`;
  const out = [];
  const emptyCell = c => /^<c [^>]*?(\/>|><\/c>)$/.test(c) ? c : c.replace(/<c ([^>]*?)(\/>|>[\s\S]*?<\/c>)/, (m, attrs) => '<c ' + attrs.replace(/\s*t="[^"]*"/, '').replace(/\s*$/, '') + '/>');
  const oldBy = new Map(oldRows.map(r => [rowNum(r), r]));
  rows.forEach((x, i) => {
    const r = i + 2;
    const extra = ((oldBy.get(r) || '').match(/<c [^>]*?(\/>|>[\s\S]*?<\/c>)/g) || []).filter(c => !/r="[A-G]\d+"/.test(c)).map(emptyCell).join('');
    out.push(`<row r="${r}"${rowAttr ? ' ' + rowAttr : ''}>` +
      teks('A', r, x.nip) +
      `<c r="B${r}"${N('B')}><v>${serial}</v></c><c r="C${r}"${N('C')}><v>${serial}</v></c>` +
      `<c r="D${r}"${N('D')}><v>${Math.round(x.bruto)}</v></c>` +
      (zeroText ? teks('E', r, '0') : `<c r="E${r}"${N('E')}><v>0</v></c>`) +
      `<c r="F${r}"${N('F')}><v>${Math.round(x.pph)}</v></c><c r="G${r}"${N('G')}><v>${Math.round(x.bayar)}</v></c>${extra}</row>`);
  });
  // baris lama setelah data baru: isinya dikosongkan, gayanya tetap (sama seperti format bulan lalu)
  for (const r of oldRows) {
    const n = rowNum(r); if (n <= rows.length + 1) continue;
    out.push(r.replace(/<c [^>]*?(\/>|>[\s\S]*?<\/c>)/g, emptyCell));
  }
  xml = xml.slice(0, sdStart + 11) + header.join('') + out.join('') + xml.slice(sdEnd);
  const lastRow = Math.max(rows.length + 1, oldRows.length ? rowNum(oldRows[oldRows.length - 1]) : 1);
  xml = xml.replace(/<dimension ref="([A-Z]+)1:([A-Z]+)(\d+)"\/>/, (m, c1, c2) => `<dimension ref="${c1}1:${c2}${lastRow}"/>`);
  zip.file(sheetPath, xml);
  // sharedStrings: string lama tetap di tempatnya, string baru ditambahkan di belakang
  if (!inline) { const cnt = (xml.match(/t="s"/g) || []).length;
  sst = sst.replace('</sst>', added.map(t => `<si><t>${xmlEsc(t)}</t></si>`).join('') + '</sst>')
           .replace(/uniqueCount="\d+"/, `uniqueCount="${sis.length + added.length}"`);
  sst = sst.replace(/ count="\d+"/, m => ` count="${Number(m.match(/\d+/)[0]) + added.length + cnt}"`);
  zip.file(sstPath, sst); }
  const buffer = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
  return { buffer, report: { rows: rows.length, bruto: rows.reduce((s, x) => s + x.bruto, 0), pph: rows.reduce((s, x) => s + x.pph, 0), bayar: rows.reduce((s, x) => s + x.bayar, 0), zeroText } };
}


// Isi pokok file tarikan gaji: jumlah pegawai, bulan gaji (tglgaji), dan jenis ASN (angka ke-13/14 NIP P3K = 21). null bila bukan tarikan gaji.
async function infoTarikan(buf) {
  const s = sheetRows((await loadWb(buf)).worksheets[0]); if (!s.length) return null;
  const h = s[0].map(v => String(cv(v) == null ? '' : cv(v)).trim()), iN = h.indexOf('nip'), iT = h.indexOf('tglgaji'); if (iN < 0 || h.indexOf('nama') < 0) return null;
  const nips = s.slice(1).map(r => nipStr(r[iN])).filter(Boolean); if (!nips.length) return null;
  const p3k = nips.filter(x => x.slice(12, 14) === '21').length, o = { n: nips.length, jenis: p3k > nips.length / 2 ? 'P3K' : 'PNS', tahun: 0, bulan: 0 };
  const t = iT < 0 ? null : cv(s[1][iT]), m = t instanceof Date ? [0, t.getUTCFullYear(), t.getUTCMonth() + 1] : /^(\d{4})-(\d{1,2})/.exec(String(t || ''));
  if (m) { o.tahun = Number(m[1]); o.bulan = Number(m[2]); }
  return o;
}
// ================= LAPORAN BPJS (menu BPJS, setelah tahap 3) =================
// Dari file PNS/P3K GAJI (hasil tahap 3): daftar NIP -> nama SIPD, dan jumlah Data TPP yang dipakai waktu pencocokan.
async function readSipdNama(buf, kind) {
  const wb = await loadWb(buf); toOldNames(wb, 'gaji');
  const ws = wb.getWorksheet('MASTER NIP'), m = new Map(), t = wb.getWorksheet('MASTER ' + kind); if (!ws) return { nama: m, tpp: null };
  const tpp = t ? { n: 0, bruto: 0, bpjs: 0, pph: 0 } : null;
  if (t) for (let r = 2; r <= t.rowCount; r++) { const v = t.getRow(r).values; if (!nipStr(v[2])) continue; tpp.n++; tpp.bruto += int(v[4]); tpp.bpjs += int(v[5]); tpp.pph += int(v[6]); }
  for (let r = 2; r <= ws.rowCount; r++) { const v = ws.getRow(r).values, k = nipStr(v[1]); if (k) m.set(k, String(cv(v[2]) == null ? '' : cv(v[2]))); }
  return { nama: m, tpp };
}
// Urutan SKPD di sheet rekap Data TPP, supaya rekap BPJS urut sama.
function urutanSkpd(wb) {
  toOldNames(wb, 'data');
  const ws = wb.getWorksheet('XX'), out = []; if (!ws) return out;
  for (let r = 4; r <= ws.rowCount; r++) { const a = cv(ws.getRow(r).getCell(1).value), b = cv(ws.getRow(r).getCell(2).value); if (typeof a !== 'number' || !b) break; out.push(String(b)); }
  return out;
}
// Baris Data TPP dengan NIP yang sudah dibetulkan sesuai SIPD. NIP yang hanya cocok dari nama ditandai merah,
// kecuali data gaji SIMGAJI juga memakai NIP SIPD itu dan tidak mengenal NIP lama.
function barisBpjs(master, sipdNama, gaji) {
  const { match, fixed, notFound } = cocokkanNip(master, sipdNama), gagal = new Set(notFound.map(x => x.nip));
  const ragu = new Set(fixed.filter(x => x.perluCek).map(x => x.lama));
  const rows = master.map((r, i) => {
    const x = Object.assign({}, r, { catatan: [], catatanMerah: [] }), baru = match.get(i);
    if (baru && baru !== r.nip) {
      x.nip = baru; const ket = 'NIP di file SKPD ' + r.nip + ', dibetulkan sesuai SIPD';
      if (ragu.has(r.nip) && !(gaji && gaji[baru] && !gaji[r.nip])) x.catatanMerah.push(ket + ' (hanya cocok dari nama, pastikan ke SKPD)'); else x.catatan.push(ket);
    } else if (gagal.has(r.nip)) x.catatan.push('Tidak ada di tarikan gaji SIPD (pensiun / pindah / CPNS baru?)');
    return x;
  });
  return { rows, fixed, notFound };
}
// ---------- LAPORAN BPJS (permintaan Vard 3 Des 2026) ----------
// Satu file: REKAP PER SKPD, DATA PNS, DATA P3K, PERLU DICEK. BRUTO UNTUK BPJS = BRUTO - PPH 21 (= TPP yang dibayar sebelum pajak).
// Data BPJS harus benar (salah = BPJS pegawai bisa nonaktif), jadi tiap pegawai dicek:
//   MERAH : NIP bukan 18 angka, NIP ganda, NIP tidak ada di data gaji, nama beda dengan data gaji, BPJS 0/kurang dari 1%.
//   ORANYE: BPJS lebih dari 1% (lebih potong, tidak merugikan pegawai) atau tanpa data gaji (batas Rp12 jt belum pasti).
// gaji: { nip: { nama, dasar } } dari SIPATUH (dasar = gaji pokok + tunjangan dasar BPJS), atau null.
function namaMirip(a, b) { // true bila nama sama/beda ejaan saja (gelar diabaikan); false bila benar-benar orang lain
  const bersih = x => { let s = String(x || '').toUpperCase().split(',')[0];
    for (let i = 0; i < 3; i++) s = s.replace(/\s+(S|A|M|D)\.\s?[A-Z]{1,5}(\.\s?[A-Z]{1,5})*\.?\s*$/, ''); // gelar di belakang tanpa koma: "ARIFIN S.Ag"
    s = s.replace(/\b(MUHAMMAD|MUAHAMMAD|MUHAMAD|MUHAMMMAD|MOH|MOHD|MOHAMMAD|MOHAMAD)\b\.?/g, 'M ');
    return s.replace(/\b(DR|DRS|DRA|DRG|IR|H|HJ|APT|NS)\b\.?/g, ' ').replace(/[^A-Z]/g, ''); };
  const A = bersih(a), B = bersih(b); if (!A || !B) return true; if (A === B || A.includes(B) || B.includes(A)) return true;
  const bi = x => { const m = new Map(); for (let i = 0; i < x.length - 1; i++) { const k = x.slice(i, i + 2); m.set(k, (m.get(k) || 0) + 1); } return m; };
  const ma = bi(A), mb = bi(B); let sama = 0; for (const [k, v] of ma) sama += Math.min(v, mb.get(k) || 0);
  return (2 * sama) / (A.length - 1 + B.length - 1) >= 0.5;
}
async function buildBpjs(gab, month, year, skpdOrder, gaji, bulanGaji, nBulan, kirim) {
  // kirim = true: versi untuk dikirim ke BPJS (permintaan Vard 27 Des 2026): tanpa catatan, kolom CEK, warna, dan sheet PERLU DICEK
  const NK = kirim ? 8 : 10; // versi kirim juga tanpa kolom BPJS SEHARUSNYA
  const NB = Math.max(1, Number(nBulan) || 1); // laporan gabungan beberapa bulan: batas 12 jt & selisih pembulatan dikali jumlah bulan
  const wb = new ExcelJS.Workbook(); wb.creator = 'SIPATUH BPKAD HSU';
  const BLN = MONTHS[month - 1] || '', BLG = bulanGaji ? (MONTHS[bulanGaji - 1] || '') : '';
  const fill = c => ({ type: 'pattern', pattern: 'solid', fgColor: { argb: c } });
  const MERAH = fill('FFFFC7CE'), ORANYE = fill('FFFFE5CC'), hijau = fill('FF70AD47');
  const nol = () => ({ n: 0, dasar: 0, bpjs: 0 });
  const rep = { PNS: nol(), P3K: nol(), merah: 0, merahNip: 0, merahPotong: 0, oranye: 0, masalah: [], adaGaji: !!gaji };
  const daftar = (skpdOrder && skpdOrder.length ? skpdOrder.slice() : ORDER.slice());
  const per = {}, hitungNip = {};
  // Baris TPP 0 (BPJS juga 0) tidak masuk laporan BPJS. Pegawai dengan TPP dari 2 SKPD tetap 2 baris (keputusan Vard 3 Des 2026),
  // tetapi batas Rp12 jt dan cek kurang/lebih potong dihitung gabungan per NIP.
  const ada = r => ((r.bruto || 0) - (r.pph || 0)) !== 0 || (r.bpjs || 0) !== 0;
  const gabNip = {}, sisaNip = {};
  for (const k of ['PNS', 'P3K']) for (const r of (gab[k] || [])) { if (!ada(r)) continue; const nip = String(r.nip || '');
    hitungNip[nip] = (hitungNip[nip] || 0) + 1; const x = gabNip[nip] = gabNip[nip] || { dasar: 0, bpjs: 0, skpd: [] };
    x.dasar += (r.bruto || 0) - (r.pph || 0); x.bpjs += r.bpjs || 0; x.skpd.push(r.skpd); }
  const R = wb.addWorksheet('REKAP PER SKPD', { views: [{ state: 'frozen', ySplit: 4 }], pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, paperSize: 9 } });
  const akhirData = {};
  for (const k of ['PNS', 'P3K']) {
    const rows = (gab[k] || []).filter(ada);
    const ws = wb.addWorksheet('DATA ' + k, { views: [{ state: 'frozen', ySplit: 1 }] });
    ws.properties.tabColor = { argb: k === 'PNS' ? 'FF4472C4' : 'FF70AD47' };
    ws.getRow(1).values = ['NO', 'NIK/NIP', 'NAMA', 'SKPD', 'BRUTO (Rp)', 'PPH 21 (Rp)', 'BRUTO UNTUK BPJS (BRUTO - PPH21)', 'BPJS (Rp)', 'BPJS SEHARUSNYA (1%)', 'CEK'].slice(0, NK);
    styleHeader(ws, 1, 1, NK); ws.getRow(1).getCell(7).fill = hijau;
    rows.forEach((r, i) => {
      const n = i + 2, dasar = (r.bruto || 0) - (r.pph || 0), bpjs = r.bpjs || 0, nip = String(r.nip || '');
      const g = gaji ? gaji[nip] : null, batas = (g ? Math.max(0, 12000000 - (g.dasar || 0)) : 12000000) * NB;
      const dua = hitungNip[nip] > 1, G = gabNip[nip];
      const sisa = dua ? (sisaNip[nip] === undefined ? batas : sisaNip[nip]) : batas;
      const harus = Math.round(Math.min(Math.max(dasar, 0), sisa) * 0.01), merah = (r.catatanMerah || []).slice(), oranye = (r.catatan || []).slice();
      if (dua) sisaNip[nip] = Math.max(0, sisa - Math.max(dasar, 0));
      if (!/^\d{18}$/.test(nip)) merah.push('NIP bukan 18 angka');
      if (dua) oranye.push('TPP dari ' + hitungNip[nip] + ' SKPD (' + G.skpd.join(' + ') + '): batas Rp12 jt & BPJS dicek gabungan');
      if (gaji && /^\d{18}$/.test(nip) && !g) merah.push('NIP tidak ada di data gaji ' + BLG + ' (salah ketik / pensiun / pindah?)');
      if (g && !namaMirip(r.nama, g.nama)) merah.push('NAMA LAIN: di file SKPD "' + r.nama + '", di data gaji NIP ini milik ' + g.nama + ' (NIP salah?)');
      if (dasar < 0) merah.push('Bruto untuk BPJS minus');
      else if (dasar === 0) { if (bpjs) merah.push('BPJS dipotong padahal TPP 0'); }
      else if (dua) { const hT = Math.round(Math.min(Math.max(G.dasar, 0), batas) * 0.01);
        if (G.bpjs - hT < -NB) merah.push('BPJS KURANG ' + fmt(hT - G.bpjs) + ' gabungan ' + hitungNip[nip] + ' SKPD (dipotong ' + fmt(G.bpjs) + ', seharusnya ' + fmt(hT) + ')');
        else if (G.bpjs - hT > NB) oranye.push('BPJS lebih ' + fmt(G.bpjs - hT) + ' gabungan ' + hitungNip[nip] + ' SKPD (lebih potong)'); }
      else if (!bpjs) merah.push('BPJS 0 padahal TPP dibayar');
      else if (bpjs - harus < -NB) merah.push('BPJS KURANG ' + fmt(harus - bpjs) + ' (seharusnya ' + fmt(harus) + ')');
      else if (bpjs - harus > NB) oranye.push('BPJS lebih ' + fmt(bpjs - harus) + ' dari 1% (lebih potong)');
      if (!g && gaji === null) oranye.push('Tanpa data gaji: batas Rp12 jt belum dicek');
      if (g && dasar > batas) oranye.push('Kena batas Rp12 jt bersama gaji (dasar gaji ' + fmt(g.dasar) + ')');
      const ket = merah.concat(oranye).join('; ');
      const namaBenar = g && g.nama ? g.nama : r.nama; // nama resmi dari SIMGAJI (nama di file SKPD bisa salah ketik)
      ws.getRow(n).values = [i + 1, nip, namaBenar, r.skpd, r.bruto || 0, r.pph || 0, { formula: `E${n}-F${n}`, result: dasar }, bpjs, harus, ket || 'OK'].slice(0, NK);
      if (!kirim && (merah.length || (oranye.length && !/batas Rp12 jt bersama/.test(ket) || (oranye.length > 1)))) {
        const f = merah.length ? MERAH : ORANYE; if (merah.length || oranye.some(x => !/Kena batas/.test(x))) for (let c = 1; c <= 10; c++) ws.getRow(n).getCell(c).fill = f;
      }
      if (merah.length) { rep.merah++; if (merah.some(x => !/^BPJS (KURANG|0 padahal)/.test(x))) rep.merahNip++; else rep.merahPotong++; } else if (oranye.some(x => !/Kena batas/.test(x))) rep.oranye++;
      if (merah.length || oranye.some(x => !/Kena batas/.test(x))) rep.masalah.push({ asn: k, nip, nama: g && g.nama ? g.nama : r.nama, skpd: r.skpd, dasar, bpjs, harus, ket, merah: merah.length > 0, potong: merah.length > 0 && merah.every(x => /^BPJS (KURANG|0 padahal)/.test(x)) });
      rep[k].n++; rep[k].dasar += dasar; rep[k].bpjs += bpjs;
      const sk = r.skpd || '(tanpa SKPD)'; if (!daftar.includes(sk)) daftar.push(sk);
      const q = (per[sk] = per[sk] || { PNS: nol(), P3K: nol() })[k]; q.n++; q.dasar += dasar; q.bpjs += bpjs;
    });
    const last = Math.max(rows.length + 1, 2), t = last + 1; akhirData[k] = last;
    styleBody(ws, 2, last, 1, NK, [5, 6, 7, 8, 9].filter(c => c <= NK), [2]);
    ws.getRow(t).values = ['TOTAL', null, null, null, { formula: `SUM(E2:E${last})` }, { formula: `SUM(F2:F${last})` }, { formula: `SUM(G2:G${last})`, result: rep[k].dasar }, { formula: `SUM(H2:H${last})`, result: rep[k].bpjs }, { formula: `SUM(I2:I${last})` }, null].slice(0, NK);
    ws.mergeCells(`A${t}:D${t}`); styleTotalRow(ws, t, 1, NK);
    ws.autoFilter = { from: 'A1', to: `${kirim ? 'H' : 'J'}${last}` };
    [6, 21, 34, 28, 15, 14, 20, 13, 14, 60].slice(0, NK).forEach((w, i) => { ws.getColumn(i + 1).width = w; });
  }
  R.mergeCells('A1:K1'); R.getCell('A1').value = `LAPORAN BPJS ATAS TPP ${BLN.toUpperCase()} ${year}`; R.getCell('A1').font = { bold: true, size: 14 }; R.getCell('A1').alignment = { horizontal: 'center' };
  R.mergeCells('A2:K2');
  if (!kirim) R.getCell('A2').value = 'Bruto untuk BPJS = BRUTO - PPH 21 (TPP dibayar sebelum pajak). Nama dari data gaji SIMGAJI. ' + (gaji ? `Dicek per pegawai terhadap data gaji ${BLG} ${year}: ` : 'Data gaji tidak tersedia: ') + (rep.merah ? `${rep.merah} pegawai MERAH: ${rep.merahNip} masalah NIP/nama, ${rep.merahPotong} BPJS kurang dipotong (lihat sheet PERLU DICEK).` : 'tidak ada yang merah.') + (rep.oranye ? ` ${rep.oranye} oranye (info).` : '');
  R.getCell('A2').font = { italic: true, size: 9, bold: rep.merah > 0, color: { argb: rep.merah ? 'FF9C0006' : 'FF666666' } }; R.getCell('A2').alignment = { horizontal: 'center', wrapText: true }; R.getRow(2).height = 28;
  R.mergeCells('A3:A4'); R.mergeCells('B3:B4'); R.mergeCells('C3:E3'); R.mergeCells('F3:H3'); R.mergeCells('I3:K3');
  R.getCell('A3').value = 'NO'; R.getCell('B3').value = 'SKPD'; R.getCell('C3').value = 'PNS'; R.getCell('F3').value = 'P3K'; R.getCell('I3').value = 'TOTAL';
  [3, 6, 9].forEach(i => { R.getRow(4).getCell(i).value = 'JUMLAH PEGAWAI'; R.getRow(4).getCell(i + 1).value = 'BRUTO UNTUK BPJS'; R.getRow(4).getCell(i + 2).value = 'BPJS (Rp)'; });
  styleHeader(R, 3, 1, 11); styleHeader(R, 4, 1, 11);
  const rng = (k, col) => `'DATA ${k}'!$${col}$2:$${col}$${akhirData[k]}`;
  daftar.forEach((sk, i) => {
    const n = 5 + i, q = per[sk] || { PNS: nol(), P3K: nol() }, row = R.getRow(n);
    row.getCell(1).value = i + 1; row.getCell(2).value = sk;
    ['PNS', 'P3K'].forEach((k, j) => {
      const c = 3 + j * 3;
      row.getCell(c).value = { formula: `COUNTIF(${rng(k, 'D')},B${n})`, result: q[k].n };
      row.getCell(c + 1).value = { formula: `SUMIF(${rng(k, 'D')},B${n},${rng(k, 'G')})`, result: q[k].dasar };
      row.getCell(c + 2).value = { formula: `SUMIF(${rng(k, 'D')},B${n},${rng(k, 'H')})`, result: q[k].bpjs };
    });
    row.getCell(9).value = { formula: `C${n}+F${n}`, result: q.PNS.n + q.P3K.n };
    row.getCell(10).value = { formula: `D${n}+G${n}`, result: q.PNS.dasar + q.P3K.dasar };
    row.getCell(11).value = { formula: `E${n}+H${n}`, result: q.PNS.bpjs + q.P3K.bpjs };
  });
  const a = 5, z = 4 + daftar.length, t = z + 1;
  styleBody(R, a, z, 1, 11, [3, 4, 5, 6, 7, 8, 9, 10, 11]);
  R.mergeCells(`A${t}:B${t}`); R.getCell(`A${t}`).value = 'TOTAL';
  'CDEFGHIJK'.split('').forEach(c => { R.getCell(`${c}${t}`).value = { formula: `SUM(${c}${a}:${c}${z})` }; });
  styleTotalRow(R, t, 1, 11);
  [6, 36, 11, 18, 14, 11, 18, 14, 11, 18, 14].forEach((w, i) => { R.getColumn(i + 1).width = w; });
  for (let n = a; n <= t; n++) R.getRow(n).getCell(1).alignment = { horizontal: 'center' };
  // PERLU DICEK: merah dulu, lalu oranye (tidak ada di versi kirim)
  rep.total = { n: rep.PNS.n + rep.P3K.n, dasar: rep.PNS.dasar + rep.P3K.dasar, bpjs: rep.PNS.bpjs + rep.P3K.bpjs };
  if (kirim) return { buffer: await tulis(wb), report: rep };
  const C = wb.addWorksheet('PERLU DICEK', { views: [{ state: 'frozen', ySplit: 1 }] });
  C.properties.tabColor = { argb: rep.merah ? 'FFC00000' : 'FFFFC000' };
  C.getRow(1).values = ['NO', 'TANDA', 'ASN', 'SKPD', 'NIK/NIP', 'NAMA', 'BRUTO UNTUK BPJS', 'BPJS', 'BPJS SEHARUSNYA', 'MASALAH'];
  styleHeader(C, 1, 1, 10);
  const urut = rep.masalah.slice().sort((x, y) => (y.merah - x.merah) || String(x.skpd).localeCompare(String(y.skpd)));
  urut.forEach((m, i) => { const n = i + 2; C.getRow(n).values = [i + 1, m.merah ? 'MERAH' : 'ORANYE', m.asn, m.skpd, m.nip, m.nama, m.dasar, m.bpjs, m.harus, m.ket];
    for (let c = 1; c <= 10; c++) C.getRow(n).getCell(c).fill = m.merah ? MERAH : ORANYE; });
  if (!urut.length) C.getRow(2).values = [null, 'OK', null, null, null, 'Tidak ada pegawai yang perlu dicek.'];
  styleBody(C, 2, Math.max(urut.length + 1, 2), 1, 10, [7, 8, 9], [5]);
  [5, 9, 6, 26, 21, 32, 16, 12, 14, 70].forEach((w, i) => { C.getColumn(i + 1).width = w; });
  rep.total = { n: rep.PNS.n + rep.P3K.n, dasar: rep.PNS.dasar + rep.P3K.dasar, bpjs: rep.PNS.bpjs + rep.P3K.bpjs };
  return { buffer: await tulis(wb), report: rep };
}
const API = { bacaSp2dTersimpan, gabungTarikan, infoTarikan, readSipdNama, urutanSkpd, barisBpjs, bulanDisebut, buildBpjs, namaMirip, ORDER, KEYS, MONTHS, labelFor, sipdLabel, buildGabungan, readGabunganWb, loadWb, buildDataTpp, readDataTppMasters, readSp2d, aggregateSp2d, parseSp2dText, buildPencocokan, readPencocokanRows, buildUpload, fmt, nn, sim };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.TPP = API;
})(typeof window !== 'undefined' ? window : globalThis);
