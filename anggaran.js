/* SIPATUH – Estimasi kebutuhan gaji & TPP setahun (perencanaan anggaran).
 * Rumus mengikuti "Aplikasi Estimasi Gaji TPP 2027" (Excel bidang anggaran BPKAD HSU), dihitung per pegawai
 * dari baris SIMGAJI (judul kolom asli) + TPP per bulan. Murni hitungan, tanpa tampilan (bisa diuji di Node).
 */
(function (root) {
  'use strict';
  var ASUMSI_AWAL = {
    acresPns:0.05, acresP3k:0.016, acresKdh:0, naikTpp:0,
    blnThr:3, blnG13:6, tppX14:'YA', blnLantikCpns:1, kurangiPensiun:'TIDAK', rapelCpns:'TIDAK',
    berasLama:72420, berasBaru:72420, pphTpp12:0, pphTpp3:0.05, pphTpp4:0.15,
    bpjs:0.04, batasBpjs:12000000, tppDasarBpjs:'YA', jkk:0.0024, jkm:0.0072, blnIuran:12,
    stafGp:3682500, stafTkPersen:0.14, stafTfu:185000, stafJiwa:4, stafBulat:45, stafTpp:3200000
  };
  // 37 rekening, urutan & nama sama dengan sheet HITUNG GAJI
  var REKENING = [
    ['A','GAJI DAN TUNJANGAN (12 bulan + gaji ke-13 + THR)'],
    [1,'Belanja Gaji Pokok PNS','PNS','gp'],[2,'Belanja Gaji Pokok PPPK','P3K','gp'],
    [3,'Belanja Tunjangan Keluarga PNS','PNS','tk'],[4,'Belanja Tunjangan Keluarga PPPK','P3K','tk'],
    [5,'Belanja Tunjangan Jabatan PNS','PNS','tj'],[6,'Belanja Tunjangan Fungsional PNS','PNS','tf'],[7,'Belanja Tunjangan Fungsional PPPK','P3K','tf'],
    [8,'Belanja Tunjangan Fungsional Umum PNS','PNS','tfu'],[9,'Belanja Tunjangan Fungsional Umum PPPK','P3K','tfu'],
    [10,'Belanja Tunjangan Beras PNS','PNS','beras'],[11,'Belanja Tunjangan Beras PPPK','P3K','beras'],
    [12,'Belanja Tunjangan PPh/Tunjangan Khusus PNS','PNS','tpph'],[13,'Belanja Tunjangan PPh/Tunjangan Khusus PPPK','P3K','tpph'],
    [14,'Belanja Pembulatan Gaji PNS','PNS','bulat'],[15,'Belanja Pembulatan Gaji PPPK','P3K','bulat'],
    ['B','TPP (sudah termasuk PPh 21 atas TPP)'],
    [16,'TPP berdasarkan Beban Kerja PNS','PNS','tpp'],[17,'TPP berdasarkan Beban Kerja PPPK','P3K','tpp'],
    ['C','BUPATI / WAKIL BUPATI (masuk SETDA)'],
    [23,'Belanja Gaji Pokok KDH/WKDH','PEJABAT','gp'],[24,'Belanja Tunjangan Keluarga KDH/WKDH','PEJABAT','tk'],[25,'Belanja Tunjangan Jabatan KDH/WKDH','PEJABAT','tj'],
    [26,'Belanja Tunjangan Beras KDH/WKDH','PEJABAT','beras'],[27,'Belanja Tunjangan PPh/Tunjangan Khusus KDH/WKDH','PEJABAT','tpph'],[28,'Belanja Pembulatan Gaji KDH/WKDH','PEJABAT','bulat'],
    ['D','IURAN BAGIAN PEMERINTAH'],
    [29,'Iuran Jaminan Kesehatan PNS','PNS','iBpjs'],[30,'Iuran Jaminan Kesehatan PPPK','P3K','iBpjs'],[31,'Iuran Jaminan Kesehatan KDH/WKDH','PEJABAT','iBpjs'],
    [32,'Iuran Jaminan Kecelakaan Kerja PNS','PNS','iJkk'],[33,'Iuran Jaminan Kecelakaan Kerja PPPK','P3K','iJkk'],[34,'Iuran Jaminan Kecelakaan Kerja KDH/WKDH','PEJABAT','iJkk'],
    [35,'Iuran Jaminan Kematian PNS','PNS','iJkm'],[36,'Iuran Jaminan Kematian PPPK','P3K','iJkm'],[37,'Iuran Jaminan Kematian KDH/WKDH','PEJABAT','iJkm']
  ];
  var N = function (v) { v = Number(v); return isFinite(v) ? v : 0; };
  var R = function (v) { return Math.round(v); };   // ROUND(x,0) Excel untuk angka positif
  var ya = function (v) { return String(v || '').toUpperCase() === 'YA'; };
  function asumsi(a) { var o = {}; for (var k in ASUMSI_AWAL) o[k] = ASUMSI_AWAL[k]; for (k in (a || {})) if (a[k] !== '' && a[k] !== null && a[k] !== undefined) o[k] = typeof ASUMSI_AWAL[k] === 'number' ? N(a[k]) : a[k]; return o; }
  // "dd-mm-yyyy" atau Date → {y,m,d}
  function tgl(v) {
    if (v instanceof Date) return { y:v.getFullYear(), m:v.getMonth() + 1, d:v.getDate() };
    var s = String(v || '').trim(), m = s.match(/^(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})/); if (m) return { y:+m[3], m:+m[2], d:+m[1] };
    m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); return m ? { y:+m[1], m:+m[2], d:+m[3] } : null;
  }
  function bupOtomatis(eselon, jabatan) {
    var e = String(eselon || ''), j = String(jabatan || '').toUpperCase();
    if (e.charAt(0) === '2') return 60;
    if (j.indexOf('UTAMA') >= 0) return 65;
    if (/GURU|PENGAWAS SEKOLAH|PENGAWAS MAPEL|MADYA/.test(j)) return 60;
    return 58;
  }
  /** Bulan berakhir dibayar: 13 = setahun penuh; m = pensiun mulai bulan m (gaji dibayar s.d. m-1). */
  function bulanAkhir(A, tmt, tahun) { if (!ya(A.kurangiPensiun) || !tmt) return 13; return tmt.y < tahun ? 1 : tmt.y > tahun ? 13 : tmt.m; }
  function tarifPphTpp(A, asn, gol) {
    gol = String(gol || '').trim();
    if (asn === 'PEJABAT') return 0;
    if (asn === 'P3K') { var v = parseInt(gol, 10); if (!isFinite(v)) return 0; return v >= 13 ? A.pphTpp4 : v >= 9 ? A.pphTpp3 : A.pphTpp12; }
    var c = gol.charAt(0); return c === '4' ? A.pphTpp4 : c === '3' ? A.pphTpp3 : A.pphTpp12;
  }
  /**
   * Hitung satu pegawai.
   * g = baris SIMGAJI sebagai objek {judul kolom: nilai}; asn = 'PNS' | 'P3K' | 'PEJABAT'
   * tpp = {bruto, pph, naik100} per bulan (jumlah semua SKPD) atau null; naik100 = pengali TPP CPNS dari 80% ke 100% sejak dilantik (bawaan 1); adj = {pasangan, anak, tppManual, bup}
   */
  function hitungPegawai(A, tahun, asn, g, tpp, adj) {
    adj = adj || {};
    var V = N(g['Gaji Pokok']), Y = N(g['Tunjangan Keluarga']), Z = N(g['Tunjangan Jabatan']), AA = N(g['Tunjangan Fungsional']), AB = N(g['Tunjangan Fungsional Umum']),
      AC = N(g['Tunjangan Beras']), AD = N(g['Tunjangan PPh']), AE = N(g['Pembulatan Gaji']), istri = N(g['Jumlah Istri_Suami']), anak = N(g['Jumlah Anak']);
    var status = asn === 'P3K' ? 'PPPK' : asn === 'PEJABAT' ? 'KDH/WKDH' : (String(g['Status ASN'] || '').trim() === '3' ? 'CPNS' : 'PNS');
    var acres = asn === 'P3K' ? A.acresP3k : asn === 'PEJABAT' ? A.acresKdh : A.acresPns;
    var lahir = tgl(g['Tanggal Lahir Pegawai']), bup = '', tmt = null, ketPensiun = '';
    if (asn !== 'PEJABAT') {
      bup = N(adj.bup) > 0 ? N(adj.bup) : bupOtomatis(g['Eselon'], g['Nama Jabatan']);
      if (lahir) { var mm = lahir.m + 1, yy = lahir.y + bup; if (mm > 12) { mm -= 12; yy++; } tmt = { y:yy, m:mm }; }
      if (tmt) ketPensiun = tmt.y < tahun ? 'CEK: BUP sebelum ' + tahun : tmt.y === tahun ? 'PENSIUN bulan ' + tmt.m + ' ' + tahun : '';
    }
    var akhir = bulanAkhir(A, tmt, tahun);
    var bln = Math.min(12, akhir - 1) + (akhir > A.blnThr ? 1 : 0) + (akhir > A.blnG13 ? 1 : 0);
    var bln80 = status === 'CPNS' ? Math.min(bln, Math.min(12, A.blnLantikCpns - 1) + (A.blnLantikCpns > A.blnThr ? 1 : 0) + (A.blnLantikCpns > A.blnG13 ? 1 : 0)) : 0;
    var tambahPas = istri === 0 ? Math.min(N(adj.pasangan), 1) : 0, tambahAnak = Math.min(N(adj.anak), Math.max(0, 2 - anak));
    var o = { status:status, bup:bup, tmt:tmt ? tmt.y + '-' + (tmt.m < 10 ? '0' : '') + tmt.m : '', ketPensiun:ketPensiun, bln:bln, bln80:bln80 };
    o.gp = R((status === 'CPNS' ? V / 0.8 * (bln - bln80) + V * bln80 : V * bln) * (1 + acres));
    o.tk = R(o.gp * ((V === 0 ? 0 : Y / V) + 0.10 * tambahPas + 0.02 * tambahAnak));
    o.tj = Z * bln; o.tf = AA * bln; o.tfu = AB * bln;
    o.beras = (R(AC / A.berasLama) + tambahPas + tambahAnak) * A.berasBaru * bln;
    o.tpph = R(AD * bln * (1 + acres)); o.bulat = AE * bln;
    o.gaji = o.gp + o.tk + o.tj + o.tf + o.tfu + o.beras + o.tpph + o.bulat;
    var bruto = tpp ? N(tpp.bruto) : 0, pph = tpp ? N(tpp.pph) : 0, manual = N(adj.tppManual);
    o.blnTpp = Math.min(12, akhir - 1) + (ya(A.tppX14) ? (akhir > A.blnThr ? 1 : 0) + (akhir > A.blnG13 ? 1 : 0) : 0);
    // CPNS: TPP acuan 80% dibayar 100% sejak bulan pelantikan (rata-rata tertimbang bila dilantik di tengah tahun)
    var x100 = status === 'CPNS' && !(manual > 0) && tpp && N(tpp.naik100) > 1 ? N(tpp.naik100) : 1;
    var t80 = x100 > 1 ? Math.min(o.blnTpp, Math.min(12, A.blnLantikCpns - 1) + (ya(A.tppX14) ? (A.blnLantikCpns > A.blnThr ? 1 : 0) + (A.blnLantikCpns > A.blnG13 ? 1 : 0) : 0)) : 0;
    var kali = x100 > 1 && o.blnTpp > 0 ? (t80 + x100 * (o.blnTpp - t80)) / o.blnTpp : 1;
    o.tppAcuan = bruto - pph; pph = pph * kali;
    o.tppBulan = manual > 0 ? manual : o.tppAcuan * kali; o.tppNaik = kali > 1; o.tppSumber = manual > 0 ? 'MANUAL' : tpp ? 'DATA' : '';
    o.tppNet = R(o.tppBulan * o.blnTpp * (1 + A.naikTpp));
    o.tppPph = R((manual > 0 ? manual * tarifPphTpp(A, asn, g['golongan']) : pph) * o.blnTpp * (1 + A.naikTpp));
    o.tpp = o.tppNet + o.tppPph;
    o.blnIuran = Math.min(A.blnIuran, akhir - 1);
    var gpBln = bln === 0 ? 0 : o.gp / bln;
    o.iBpjs = R(Math.min((bln === 0 ? 0 : (o.gp + o.tk) / bln) + Z + AA + AB + (ya(A.tppDasarBpjs) ? o.tppBulan * (1 + A.naikTpp) : 0), A.batasBpjs) * A.bpjs * o.blnIuran);
    o.iJkk = R(gpBln * A.jkk * o.blnIuran); o.iJkm = R(gpBln * A.jkm * o.blnIuran);
    // Kekurangan gaji Desember tahun lalu: SK PNS terlambat, Desember masih dibayar 80%, sisanya 20% x 1 bulan dibayar di tahun anggaran (tanpa kenaikan & iuran)
    o.rapel = 0;
    if (status === 'CPNS' && ya(A.rapelCpns)) { var rGp = R(V / 0.8 - V), rTk = R((V / 0.8 - V) * (V === 0 ? 0 : Y / V)); o.gp += rGp; o.tk += rTk; o.rapel = rGp + rTk; o.gaji += o.rapel; }
    o.total = o.gaji + o.tpp + o.iBpjs + o.iJkk + o.iJkm;
    var jml = N(g['Jumlah Gaji dan Tunjangan']), sum = V + Y + Z + AA + AB + AC + AD + AE;
    o.cek = Math.abs(sum - jml) > 1 ? 'Jumlah gaji tidak cocok' : (asn !== 'PEJABAT' && !(bruto > 0) && !(manual > 0) ? 'BELUM ADA TPP' : '');
    return o;
  }
  /** Biaya staf cadangan untuk n orang (format lama: tiap SKPD +1, kecamatan +2), per rekening PNS. */
  function stafCadangan(A, n) {
    if (!n) return {};
    var tk = R(A.stafGp * A.stafTkPersen), beras = A.berasBaru * A.stafJiwa, x14 = 12 + (ya(A.tppX14) ? 2 : 0);
    return { gp:R(n * A.stafGp * 14 * (1 + A.acresPns)), tk:R(n * tk * 14 * (1 + A.acresPns)), tfu:R(n * A.stafTfu * 14), beras:R(n * beras * 14), bulat:R(n * A.stafBulat * 14),
      tpp:R(n * A.stafTpp * x14 * (1 + A.naikTpp) * (1 + A.pphTpp3)),
      iBpjs:R(n * Math.min((A.stafGp + tk) * (1 + A.acresPns) + A.stafTfu + (ya(A.tppDasarBpjs) ? A.stafTpp : 0), A.batasBpjs) * A.bpjs * A.blnIuran),
      iJkk:R(n * A.stafGp * (1 + A.acresPns) * A.jkk * A.blnIuran), iJkm:R(n * A.stafGp * (1 + A.acresPns) * A.jkm * A.blnIuran) };
  }
  /** CPNS baru: {gol, gp (100%/bln), jumlah, mulai (1-12), pasangan, anak, tfu, tpp (sebelum PPh)} → per rekening PNS. */
  function cpnsBaru(A, c) {
    var E = N(c.jumlah), F = N(c.mulai), D = N(c.gp), G = Math.min(N(c.pasangan), 1), H = Math.min(N(c.anak), 2);
    if (!(E > 0 && F > 0)) return { gp:0, tk:0, tfu:0, beras:0, tpp:0, iBpjs:0, iJkk:0, iJkm:0 };
    var K = Math.max(0, 13 - F) + (F <= A.blnThr ? 1 : 0) + (F <= A.blnG13 ? 1 : 0);
    var Kt = Math.max(0, 13 - F) + (ya(A.tppX14) ? (F <= A.blnThr ? 1 : 0) + (F <= A.blnG13 ? 1 : 0) : 0), bi = Math.min(A.blnIuran, 13 - F);
    var gc = String(c.gol || '').charAt(0), rate = gc === '4' ? A.pphTpp4 : gc === '3' ? A.pphTpp3 : A.pphTpp12, gp = R(D * 0.8 * E * K);
    return { gp:gp, tk:R(gp * (0.10 * G + 0.02 * H)), tfu:N(c.tfu) * E * K, beras:(1 + G + H) * A.berasBaru * E * K,
      tpp:R(N(c.tpp) * E * Kt * (1 + A.naikTpp) * (1 + rate)),
      iBpjs:R(Math.min(D * 0.8 * (1 + 0.10 * G + 0.02 * H) + N(c.tfu) + (ya(A.tppDasarBpjs) ? N(c.tpp) : 0), A.batasBpjs) * A.bpjs * E * bi),
      iJkk:R(D * 0.8 * A.jkk * E * bi), iJkm:R(D * 0.8 * A.jkm * E * bi) };
  }
  var KEY_PNS = { gp:1, tk:3, tfu:8, beras:10, bulat:14, tpp:16, iBpjs:29, iJkk:32, iJkm:35 };
  /**
   * Rekap per SKPD. pegawai: [{nip, nama, skpd, asn, g, tppList:[{skpd, bruto, pph}]}]; adj: {nip:{...}}
   * tambahan: {skpd:{staf:n, cpns:[...]}}; pagu: {skpd:{no:angka}}.
   * Semua kebutuhan pegawai (gaji, TPP semua SKPD, iuran) masuk SKPD tempat gajinya, sama dengan file Excel bidang anggaran.
   */
  function hitungSemua(opsi) {
    var A = asumsi(opsi.asumsi), T = Number(opsi.tahun), adj = opsi.adj || {}, per = {}, rinci = [];
    var kotak = function (sk) { return per[sk] || (per[sk] = { skpd:sk, d:{}, e:{}, f:{}, jml:{ PNS:0, CPNS:0, PPPK:0, KDH:0 }, belumTpp:0, tidakCocok:0, pensiun:0, gajiBulan:0, tppBulan:0 }); };
    var tambah = function (sk, kol, no, v) { if (!v) return; var b = kotak(sk)[kol]; b[no] = (b[no] || 0) + v; };
    (opsi.pegawai || []).forEach(function (p) {
      var list = p.tppList || [], sum = list.length ? { bruto:0, pph:0, naik100:p.tppNaik100 } : null;
      list.forEach(function (t) { sum.bruto += N(t.bruto); sum.pph += N(t.pph); });
      var o = hitungPegawai(A, T, p.asn, p.g, sum, adj[p.nip]);
      o.nip = p.nip; o.nama = p.nama; o.skpd = p.skpd; o.asn = p.asn; o.satker = p.satker || ''; o.tppSkpd = list.map(function (t) { return t.skpd; }).filter(function (s, i, a) { return s && a.indexOf(s) === i; });
      rinci.push(o);
      var b = kotak(p.skpd); b.jml[o.status === 'KDH/WKDH' ? 'KDH' : o.status]++; if (o.cek === 'BELUM ADA TPP') b.belumTpp++; if (o.cek === 'Jumlah gaji tidak cocok') b.tidakCocok++; if (/^PENSIUN/.test(o.ketPensiun)) b.pensiun++;
      b.gajiBulan += N(p.g['Jumlah Gaji dan Tunjangan']);
      REKENING.forEach(function (r) { if (typeof r[0] !== 'number' || r[2] !== p.asn || r[3] === 'tpp') return; tambah(p.skpd, 'd', r[0], o[r[3]]); });
      var noTpp = p.asn === 'P3K' ? 17 : p.asn === 'PNS' ? 16 : 0;
      if (noTpp) tambah(p.skpd, 'd', noTpp, o.tpp);
      if (sum) b.tppBulan += sum.bruto;
      if (o.tppSkpd.some(function (s) { return s !== p.skpd; })) b.tppLain = (b.tppLain || 0) + 1;
    });
    var tb = opsi.tambahan || {};
    Object.keys(tb).forEach(function (sk) {
      var st = stafCadangan(A, N(tb[sk].staf)); Object.keys(st).forEach(function (k) { tambah(sk, 'f', KEY_PNS[k], st[k]); });
      (tb[sk].cpns || []).forEach(function (c) { var x = cpnsBaru(A, c); Object.keys(x).forEach(function (k) { tambah(sk, 'e', KEY_PNS[k], x[k]); }); });
    });
    Object.keys(opsi.pagu || {}).forEach(function (sk) { kotak(sk); });
    return { asumsi:A, per:per, rinci:rinci };
  }
  /** Tabel HITUNG GAJI untuk daftar SKPD (null = semua). */
  function tabel(H, daftar, pagu) {
    var pilih = daftar ? daftar : Object.keys(H.per);
    // SKPD yang belum mengisi pagu sama sekali: selisihnya belum ada artinya, jadi tidak ditampilkan
    var belum = pilih.filter(function (sk) { var p = (pagu || {})[sk]; return !p || !Object.keys(p).some(function (n) { return p[n] !== '' && p[n] !== undefined && p[n] !== null; }); }).length;
    var rows = [], tot = { c:0, d:0, e:0, f:0, g:0, h:0 };
    REKENING.forEach(function (r) {
      if (typeof r[0] !== 'number') { rows.push({ judul:r[0] + '. ' + r[1] }); return; }
      var x = { no:r[0], nama:r[1], c:0, d:0, e:0, f:0 }, adaPagu = false;
      pilih.forEach(function (sk) { var b = H.per[sk]; if (b) { x.d += b.d[r[0]] || 0; x.e += b.e[r[0]] || 0; x.f += b.f[r[0]] || 0; }
        var p = pagu && pagu[sk]; if (p && p[r[0]] !== undefined && p[r[0]] !== '') { x.c += N(p[r[0]]); adaPagu = true; } });
      x.g = x.d + x.e + x.f; x.h = x.c - x.g;
      x.kosong = belum > 0 || !adaPagu;
      x.status = x.kosong ? (x.g === 0 ? '' : 'BELUM DIISI') : x.h < 0 ? 'KURANG' : x.h > 0 ? 'LEBIH' : 'PAS';
      ['c','d','e','f','g','h'].forEach(function (k) { tot[k] += x[k]; }); rows.push(x);
    });
    tot.belumPagu = belum; tot.jumlahSkpd = pilih.length; tot.kosong = belum > 0;
    tot.status = tot.kosong ? 'BELUM DIISI' : tot.h < 0 ? 'KURANG' : tot.h > 0 ? 'LEBIH' : 'PAS';
    return { rows:rows, total:tot };
  }
  var api = { ASUMSI_AWAL:ASUMSI_AWAL, REKENING:REKENING, asumsi:asumsi, hitungPegawai:hitungPegawai, stafCadangan:stafCadangan, cpnsBaru:cpnsBaru, hitungSemua:hitungSemua, tabel:tabel, bupOtomatis:bupOtomatis };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Anggaran = api;
})(this);
