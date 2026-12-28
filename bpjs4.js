/* SIPATUH – BPJS Kesehatan 4% bagian pemda (permintaan Vard 27 Des 2026).
 * Bahan: daftar setoran 1% kiriman BPJS (kolom Tanggal Bayar, NTPN, Akun, Nama Penyetor, Nilai, Keterangan;
 * boleh ada kolom lain / sheet lain). Akun 811113 = PNS, 811153 = PPPK.
 * - Setoran TPP bulan M dicocokkan dengan BPJS 1% di data TPP SIPATUH (biasanya TPP bulan M-1) per SKPD & ASN.
 * - Gaji induk tidak dibayar 4% oleh BPKAD; terusan/susulan/rapel/kekurangan ikut dibayar.
 * - 4% = 1% x 4. Bulan/baris yang sudah dibayar tidak ditagih lagi.
 * Murni hitungan (tanpa tampilan), bisa diuji di Node.
 */
(function (root) {
  'use strict';
  var BULAN = ['', 'JANUARI', 'FEBRUARI', 'MARET', 'APRIL', 'MEI', 'JUNI', 'JULI', 'AGUSTUS', 'SEPTEMBER', 'OKTOBER', 'NOVEMBER', 'DESEMBER'];
  var NAMA_BLN = { JAN: 1, JANUARI: 1, FEB: 2, FEBRUARI: 2, PEBRUARI: 2, MAR: 3, MARET: 3, APR: 4, APRIL: 4, MEI: 5, JUN: 6, JUNI: 6, JUL: 7, JULI: 7,
    AGU: 8, AGT: 8, AGS: 8, AGUSTUS: 8, AGUST: 8, SEP: 9, SEPT: 9, SEPTEMBER: 9, SEPYTEMBER: 9, OKT: 10, OKTOBER: 10, OCT: 10, NOV: 11, NOP: 11, NOVEMBER: 11, NOPEMBER: 11, DES: 12, DESEMBER: 12, DEC: 12 };
  var up = function (s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().toUpperCase(); };

  // Nama penyetor (dipotong BPJS 30 huruf) -> nama SKPD di SIPATUH. Urutan penting (yang khusus dulu).
  var PETA = [
    [/RUMAH SAKIT|RSUD|PAMBAL|PEMBALAH/, 'RSUD PB'], [/KEPEGAWAIAN/, 'BKPSDM'], [/PENGENDALIAN PENDUDUK,/, 'DP3A'], [/PEMBERDAYAAN PEREMPUAN|P3A\b/, 'DP3A'],
    [/PENGENDALIAN PENDUDUK/, 'DPPKB'], [/PENGELOLA(AN)? KEUANGAN|\bBPKAD\b/, 'BPKAD'], [/PENGELOLA(AN)? PAJAK|PENDAPATAN|BAPENDA/, 'BAPENDA'],
    [/PERINDUSTRIAN|KOPERASI|DKUPP/, 'DKUPP'], [/KESATUAN BANGSA|KESBANGPOL/, 'KESBANGPOL'], [/PENANGGULANGAN BENCANA|BPBD/, 'BPBD'],
    [/PERENCANAAN PEMBANGUNAN|BAPPERIDA/, 'BAPPERIDA'], [/DPRD|SETWAN/, 'SEKRETARIAT DPRD'], [/SEKRETARIAT DAERAH|SETDA/, 'SETDA'],
    [/KEPEMUDAAN|OLAH ?RAGA|DISPOPAR/, 'DISPOPAR'], [/KEPENDUDUKAN|DUKCAPIL/, 'DUKCAPIL'], [/KESEHATAN KAB|DINAS KESEHATAN|DINKES/, 'DINKES'],
    [/KETAHANAN PANGAN/, 'KETAHANAN PANGAN'], [/KOMUNIKASI|KOMINFO/, 'DISKOMINFOSANDI'], [/PEKERJAAN UMUM|DPUPR/, 'DPUPR'],
    [/PEMBERDAYAAN MASYARAKAT|DPMD|PEMBERMAS/, 'DPMD'], [/PENANAMAN MODAL|DPMPTSP/, 'DPMPTSP'], [/PENDIDIKAN|DISDIK/, 'DISDIK'],
    [/PERHUBUNGAN|DISHUB/, 'DISHUB'], [/PERIKANAN|DISKAN/, 'DISKAN'], [/PERPUSTAKAAN/, 'DINAS PERPUSTAKAAN DAN KEARSIPAN'],
    [/PERTANIAN/, 'DINAS PERTANIAN'], [/PERUMAHAN|DISPERKIM/, 'DISPERKIMLH'], [/DINAS SOSIAL|DINSOS/, 'DINSOS'], [/INSPEKTORAT/, 'INSPEKTORAT'],
    [/POLISI PAMONG|SATPOL/, 'SATPOLPP&PK'],
    [/PAMINGGIR/, 'KECAMATAN PAMINGGIR'], [/AMUNTAI SELATAN/, 'KECAMATAN AMUNTAI SELATAN'], [/AMUNTAI TENGAH/, 'KECAMATAN AMUNTAI TENGAH'],
    [/AMUNTAI UTARA/, 'KECAMATAN AMUNTAI UTARA'], [/BANJANG/, 'KECAMATAN BANJANG'], [/DANAU PANGGANG/, 'KECAMATAN DANAU PANGGANG'],
    [/HAUR GADING/, 'KECAMATAN HAUR GADING'], [/SUNGAI TABUKAN|SEI\.? TABUKAN/, 'KECAMATAN SUNGAI TABUKAN'], [/SUNGAI PANDAN|SEI\.? PANDAN/, 'KECAMATAN SUNGAI PANDAN'],
    [/BABIRIK/, 'KECAMATAN BABIRIK'], [/^BUD\b|BENDAHARA UMUM/, 'BUD']
  ];
  function skpdDari(penyetor, ket) {
    var a = up(penyetor), i;
    for (i = 0; i < PETA.length; i++) if (PETA[i][0].test(a)) return PETA[i][1];
    var b = up(ket);
    for (i = 0; i < PETA.length; i++) if (PETA[i][1] !== 'BUD' && PETA[i][0].test(b)) return PETA[i][1];
    return '';
  }

  function tanggal(v) {
    if (v instanceof Date) return new Date(v.getFullYear(), v.getMonth(), v.getDate());
    if (typeof v === 'number' && v > 20000 && v < 80000) { var d = new Date(Math.round((v - 25569) * 86400000)); return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()); }
    var s = String(v || '').trim(), m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/);
    if (m) return new Date(+m[3], +m[2] - 1, +m[1]);
    m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
    return null;
  }
  function angka(v) { if (typeof v === 'number') return v; var s = String(v == null ? '' : v).replace(/[^\d,.\-]/g, ''); if (!s) return NaN;
    if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/[.,]/g, ''); return Number(s); }

  /** sheets: [{nama, baris:[[...]]}] -> {rows:[setoran], dobel:n, sheetDipakai:[...]} */
  function bacaSetoran(sheets) {
    var out = [], seen = {}, dobel = 0, dipakai = [], adaPilah = false;
    sheets.forEach(function (sh) {
      var B = sh.baris || [], h = -1, I = null;
      for (var i = 0; i < Math.min(B.length, 40) && h < 0; i++) {
        var r = (B[i] || []).map(up), c = function (n) { return r.indexOf(n); };
        if (c('NTPN') >= 0 && c('NILAI') >= 0) { h = i; I = { tgl: c('TANGGAL BAYAR') >= 0 ? c('TANGGAL BAYAR') : c('TANGGAL BUKU'), ntpn: c('NTPN'), akun: c('AKUN'), nama: c('NAMA PENYETOR'), nilai: c('NILAI'), ket: c('KETERANGAN'), pilah: r.some(function (z) { return /^NILAI ?4 ?%$/.test(z); }) }; if (I.pilah) adaPilah = true; }
      }
      if (h < 0) return;
      var n0 = out.length;
      for (var j = h + 1; j < B.length; j++) {
        var x = B[j] || [], tg = tanggal(x[I.tgl]), nil = angka(x[I.nilai]);
        if (!tg || !isFinite(nil) || !nil) continue;
        var o = { tgl: tg, ntpn: String(x[I.ntpn] || '').trim(), akun: String(x[I.akun] || '').trim(), penyetor: String(I.nama >= 0 ? x[I.nama] || '' : '').trim(),
          nilai: Math.round(nil), ket: String(I.ket >= 0 ? x[I.ket] || '' : '').trim(), sheet: sh.nama };
        o.kunci = o.ntpn || (o.tgl.toISOString().slice(0, 10) + '|' + up(o.penyetor) + '|' + o.nilai);
        if (seen[o.kunci]) { dobel++; if (I.pilah) seen[o.kunci].pilah = true; continue; } seen[o.kunci] = o; o.pilah = !!I.pilah;
        o.asn = /811153/.test(o.akun) ? 'PPPK' : /811113/.test(o.akun) ? 'PNS' : /PPPK|P3K/.test(up(o.ket)) ? 'PPPK' : 'PNS';
        o.bulan = o.tgl.getMonth() + 1; o.tahun = o.tgl.getFullYear();
        o.skpd = skpdDari(o.penyetor, o.ket);
        out.push(o);
      }
      if (out.length > n0) dipakai.push(sh.nama + ' (' + (out.length - n0) + ')');
    });
    out.sort(function (a, b) { return a.tgl - b.tgl || String(a.skpd).localeCompare(String(b.skpd)); });
    return { rows: out, dobel: dobel, sheetDipakai: dipakai, adaPilah: adaPilah };
  }

  function bulanDisebut(ket) { var s = up(ket).replace(/[^A-Z0-9 ]/g, ' '), o = [];
    s.split(' ').forEach(function (w) { if (NAMA_BLN[w]) o.push(NAMA_BLN[w]); });
    var m = s.match(/\b(0[1-9]|1[0-2])(2\d)\b/); if (m) o.push(+m[1]); // "TPP 0926" = September 2026
    return o; }
  /** Jenis dari keterangan: TPP, TERUSAN, SUSULAN, RAPEL, KEKURANGAN, INDUK (gaji induk / tak jelas). */
  function jenisDari(ket) {
    var k = up(ket);
    if (/JASA PELAYANAN|JASPEL|KAPITASI|PARUH WAKTU|DANA TAMBAHAN PENGHASILAN/.test(k)) return 'LAIN';   // jaspel, paruh waktu, tamsil guru dari pusat: bukan tanggungan 4% menu ini
    if (/TERUSAN/.test(k)) return 'TERUSAN';
    if (/SUSULAN/.test(k)) return 'SUSULAN';
    if (/RAPEL/.test(k)) return 'RAPEL';
    if (/TPP|TAMBAHAN PENGHASILAN|TUNJANGAN TAMBAHAN|TUNJ\.? TAMB/.test(k)) return /KEKURANGAN|KURANG/.test(k) ? 'KEKURANGAN TPP' : 'TPP';
    if (/KEKURANGAN|KURANG/.test(k)) return 'KEKURANGAN';
    return 'INDUK';
  }
  var LABEL = { TPP: 'TPP', 'KEKURANGAN TPP': 'Kekurangan TPP', TERUSAN: 'Gaji terusan', SUSULAN: 'Gaji susulan', RAPEL: 'Rapel gaji', KEKURANGAN: 'Kekurangan gaji', INDUK: 'Gaji induk', LAIN: 'Jasa pelayanan dll.' };

  var ASN_ = function (a) { a = up(a); return /P3K|PPPK/.test(a) ? 'PPPK' : /PNS|CPNS/.test(a) ? 'PNS' : ''; };
  var JENIS_GAJI = { TERUSAN: 'TERUSAN', SUSULAN: 'SUSULAN', RAPEL: 'RAPEL' };

  /**
   * Tagihan 4% dari data SIPATUH (tanpa file BPJS).
   * tpp:  { <bulanTpp>: [[JENIS,NIP,NAMA,SKPD,NILAI,BPJS,PPH,BRUTO,METODE,KAT,STATUS,ASN], ...] } (hasil getTpp, jenis TPP)
   * gaji: { <bulan>: { TERUSAN: [[ASN,SATKER,PEG,KOTOR,POT,BERSIH,IWP1,IWP8]], SUSULAN: [...], RAPEL: [...] } } (hasil getRekapGaji)
   * satkerKe: function(satker) -> nama SKPD
   * Hasil: item per ASN x bulan bayar x jenis x SKPD. TPP bulan B dibayar (disetor) bulan B+1; TPP Desember dibayar Desember.
   */
  function tagihan(tpp, gaji, satkerKe) {
    var M = {};
    var tambah = function (asn, bb, jenis, tb, sk, nilai, n) {
      if (!asn || !nilai) return;
      var k = asn + '|' + bb + '|' + jenis + '|' + tb + '|' + sk;
      var x = M[k] = M[k] || { kunci: k, asn: asn, bulan: bb, jenis: jenis, tppBulan: tb, skpd: sk, nilai: 0, n: 0 };
      x.nilai += nilai; x.n += n || 1;
    };
    Object.keys(tpp || {}).forEach(function (b) { b = Number(b); var bb = b === 12 ? 12 : b + 1;
      (tpp[b] || []).forEach(function (r) { var asn = ASN_(r[11]) || (String(r[1]).length === 18 && String(r[1]).charAt(14) === '2' && Number(String(r[1]).slice(8, 12)) >= 2019 ? 'PPPK' : 'PNS');
        tambah(asn, bb, 'TPP', b, String(r[3] || ''), Math.round(Number(r[5]) || 0), 1); }); });
    Object.keys(gaji || {}).forEach(function (m) { m = Number(m);
      Object.keys(gaji[m] || {}).forEach(function (j) { (gaji[m][j] || []).forEach(function (r) {
        tambah(ASN_(r[0]), m, JENIS_GAJI[j] || j, 0, (satkerKe ? satkerKe(r[1]) : '') || String(r[1] || ''), Math.round(Number(r[6]) || 0), Number(r[2]) || 0); }); }); });
    return Object.keys(M).map(function (k) { return M[k]; }).sort(urutItem);
  }
  function urutItem(a, b) { return (a.asn === b.asn ? 0 : a.asn === 'PNS' ? -1 : 1) || a.bulan - b.bulan || (a.jenis === 'TPP' ? 0 : 1) - (b.jenis === 'TPP' ? 0 : 1) || String(a.jenis).localeCompare(b.jenis) || String(a.skpd).localeCompare(b.skpd); }

  /**
   * Cek silang dengan file BPJS (pilihan). items: hasil tagihan(); setoran: hasil bacaSetoran().rows.
   * Tiap item mendapat .setoran (jumlah setoran BPJS yang cocok) dan .status: COCOK / BEDA / BELUM SETOR / (kosong bila di luar periode file).
   * lebih: setoran BPJS yang tidak ada pasangannya di data (ADA DI BPJS, TIDAK ADA DI DATA), gaji induk dipisah (info).
   */
  function cekSilang(items, setoran, ntpnKe) {
    var bulanFile = {}, lebih = [], induk = [];
    setoran.forEach(function (o) { bulanFile[o.asn + '|' + o.bulan] = 1; o.jenis = jenisDari(o.ket); o.cocokKe = null; });
    var idx = {}; items.forEach(function (x) { x.setoran = 0; x.status = ''; x.ntpn = []; x.daftar = []; (idx[x.asn + '|' + x.skpd] = idx[x.asn + '|' + x.skpd] || []).push(x); });
    var pas = function (o, x) { x.setoran += o.nilai; x.ntpn.push(o.ntpn || '(tanpa NTPN)'); x.daftar.push(o); o.cocokKe = x.kunci; o.jenis = x.jenis; };
    var sebut = function (o) { return o.sebut || (o.sebut = bulanDisebut(o.ket)); };
    var calon = function (o, uji) { return (idx[o.asn + '|' + o.skpd] || []).filter(uji)[0]; };
    var putaran = function (boleh, uji) { setoran.forEach(function (o) { if (o.cocokKe || o.jenis === 'LAIN' || !boleh(o)) return; var x = calon(o, function (x) { return uji(o, x); }); if (x) pas(o, x); }); };
    var semua = function () { return true; }, tpp = function (x) { return x.jenis === 'TPP'; }, kosong = function (x) { return !x.setoran; };
    var cocokBulan = function (o, x) { return sebut(o).indexOf(x.tppBulan) >= 0; };
    // 1) TPP bernilai sama persis: (a) bulan setor = bulan bayar dan bulan TPP disebut; (b) bulan setor sama saja; (c) setor meleset 1 bulan tetapi bulan TPP disebut.
    putaran(semua, function (o, x) { return tpp(x) && kosong(x) && x.nilai === o.nilai && x.bulan === o.bulan && cocokBulan(o, x); });
    putaran(semua, function (o, x) { return tpp(x) && kosong(x) && x.nilai === o.nilai && x.bulan === o.bulan; });
    putaran(semua, function (o, x) { return tpp(x) && kosong(x) && x.nilai === o.nilai && Math.abs(x.bulan - o.bulan) <= 1 && cocokBulan(o, x); });
    // 2) gaji terusan/susulan/rapel bernilai sama persis pada bulan yang sama, apa pun bunyi keterangannya (sering tidak menyebut "terusan")
    putaran(function (o) { return o.jenis !== 'TPP'; }, function (o, x) { return !tpp(x) && kosong(x) && x.nilai === o.nilai && x.bulan === o.bulan && x.jenis === o.jenis; });
    putaran(function (o) { return o.jenis !== 'TPP'; }, function (o, x) { return !tpp(x) && kosong(x) && x.nilai === o.nilai && x.bulan === o.bulan; });
    // 3) TPP bernilai beda: bulan yang disebut harus bulan TPP itu (atau keterangan tidak menyebut bulan)
    putaran(function (o) { return o.jenis === 'TPP'; }, function (o, x) { return tpp(x) && kosong(x) && x.bulan === o.bulan && (!sebut(o).length || cocokBulan(o, x)); });
    // 4) setoran kekurangan TPP: menutup TPP SKPD itu yang setorannya masih kurang
    putaran(function (o) { return o.jenis === 'KEKURANGAN TPP'; }, function (o, x) { return tpp(x) && x.setoran && x.setoran + o.nilai === x.nilai && Math.abs(x.bulan - o.bulan) <= 1; });
    // 5) gaji terusan dll. yang disetor sebagian
    putaran(function (o) { return /^(TERUSAN|SUSULAN|RAPEL|KEKURANGAN)$/.test(o.jenis); }, function (o, x) { return !tpp(x) && x.bulan === o.bulan && x.setoran + o.nilai <= x.nilai && (x.jenis === o.jenis || (o.jenis === 'KEKURANGAN' && x.jenis === 'RAPEL')); });
    // 6) NTPN yang dulu diisi admin (ntpnKe: NTPN -> kunci iuran) dan belum mendapat pasangan
    putaran(function (o) { return (ntpnKe || {})[up(o.ntpn)]; }, function (o, x) { return x.kunci === ntpnKe[up(o.ntpn)] && x.setoran + o.nilai <= x.nilai; });
    items.forEach(function (x) {
      if (x.setoran) x.status = x.setoran === x.nilai ? 'COCOK' : 'BEDA';
      else if (bulanFile[x.asn + '|' + x.bulan]) x.status = 'BELUM SETOR';
    });
    setoran.forEach(function (o) { if (o.cocokKe) return; if (o.jenis === 'INDUK' || o.jenis === 'LAIN') induk.push(o); else lebih.push(o); });
    return { lebih: lebih, induk: induk, bulanFile: bulanFile };
  }

  /** Iuran yang setorannya baru sebagian dipecah: bagian yang sudah disetor bisa dibayar sekarang (kunci "<kunci>#<rupiah>"), sisanya tetap tertagih.
      sudahKunci = status.kunci; bagian yang pernah dibayar dikurangkan. */
  function pecahSebagian(items, sudahKunci) {
    var bayar = {}; Object.keys(sudahKunci || {}).forEach(function (k) { var i = k.lastIndexOf('#'); if (i > 0) bayar[k.slice(0, i)] = (bayar[k.slice(0, i)] || 0) + (parseInt(k.slice(i + 1), 10) || 0); });
    var out = [];
    items.forEach(function (x) {
      var lalu = bayar[x.kunci] || 0; if ((sudahKunci || {})[x.kunci]) { out.push(x); return; }
      var baru = function (o) { var y = {}; Object.keys(x).forEach(function (k) { y[k] = x[k]; }); Object.keys(o).forEach(function (k) { y[k] = o[k]; }); return y; };
      var d = (x.daftar || []).slice(), pot = lalu; d = d.filter(function (o) { if (pot >= o.nilai) { pot -= o.nilai; return false; } return true; });
      var masuk = Math.max(0, (x.setoran || 0) - lalu), sisa = x.nilai - lalu;
      if (sisa <= 0) return;
      if (x.status === 'BEDA' && x.setoran < x.nilai && masuk > 0) {
        out.push(baru({ kunci: x.kunci + '#' + masuk, nilai: masuk, setoran: masuk, status: 'COCOK', daftar: d, sebagian: true }));
        out.push(baru({ nilai: sisa - masuk, setoran: 0, status: 'BELUM SETOR', ntpn: [], daftar: [], sebagian: true }));
      } else if (lalu) out.push(baru({ nilai: sisa, setoran: masuk, status: masuk === sisa ? 'COCOK' : (x.status ? 'BELUM SETOR' : ''), daftar: d, sebagian: true }));
      else out.push(x);
    });
    return out;
  }

  /** Item yang belum dibayar 4%: sudah = { bulan: {PNS:[..], PPPK:[..]}, kunci: {kunci: tanggal} } */
  function belumDibayar(items, sudah) {
    sudah = sudah || {}; var sb = sudah.bulan || {}, sk = sudah.kunci || {};
    return items.filter(function (x) { return (sb[x.asn] || []).indexOf(x.bulan) < 0 && !sk[x.kunci]; });
  }
  /** Kelompok rekap per ASN x bulan bayar x (TPP / gaji lain). */
  function rekap(items) {
    var g = {};
    items.forEach(function (x) {
      var kel = x.jenis === 'TPP' ? 'TPP' : 'LAIN', k = x.asn + '|' + x.bulan + '|' + kel;
      var r = g[k] = g[k] || { id: k, asn: x.asn, bulan: x.bulan, kelompok: kel, nilai: 0, setoran: 0, n: 0, jenis: {}, tppBulan: {}, items: [] };
      r.nilai += x.nilai; r.setoran += x.setoran || 0; r.n++; r.jenis[x.jenis] = 1; if (x.tppBulan) r.tppBulan[x.tppBulan] = 1; r.items.push(x);
    });
    return Object.keys(g).map(function (k) { var r = g[k], tb = Object.keys(r.tppBulan).map(Number).sort(function (a, b) { return a - b; });
      r.uraian = r.kelompok === 'TPP' ? (tb.length ? 'TPP bulan ' + tb.map(function (b) { return cap(BULAN[b]); }).join(' & ') : 'TPP (hanya ada di file BPJS)') : Object.keys(r.jenis).map(function (j) { return LABEL[j] || j; }).join(' / ');
      r.empat = r.nilai * 4; return r; })
      .sort(function (a, b) { return (a.asn === b.asn ? 0 : a.asn === 'PNS' ? -1 : 1) || a.bulan - b.bulan || (a.kelompok === 'TPP' ? -1 : 1); });
  }
  function cap(s) { s = String(s || '').toLowerCase(); return s.charAt(0).toUpperCase() + s.slice(1); }

  var API = { bacaSetoran: bacaSetoran, tagihan: tagihan, cekSilang: cekSilang, pecahSebagian: pecahSebagian, belumDibayar: belumDibayar, rekap: rekap, skpdDari: skpdDari, jenisDari: jenisDari, bulanDisebut: bulanDisebut, LABEL: LABEL, BULAN: BULAN, cap: cap };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.Bpjs4 = API;
})(this);
