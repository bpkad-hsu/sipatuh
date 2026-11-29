/* hitung.js - rumus PPh 21 (TER bulanan & rampung) untuk aplikasi Pajak ASN.
   Dasar: PP 58/2023 (tabel TER) dan PMK 168/2023 (PTKP, biaya jabatan, masa pajak terakhir). */
(function (root) {
  'use strict';

  // Tabel TER bulanan: [batas atas bruto sebulan, tarif]
  var TER = {
    A: [[5400000,0],[5650000,.0025],[5950000,.005],[6300000,.0075],[6750000,.01],[7500000,.0125],[8550000,.015],[9650000,.0175],[10050000,.02],[10350000,.0225],[10700000,.025],[11050000,.03],[11600000,.035],[12500000,.04],[13750000,.05],[15100000,.06],[16950000,.07],[19750000,.08],[24150000,.09],[26450000,.10],[28000000,.11],[30050000,.12],[32400000,.13]],
    B: [[6200000,0],[6500000,.0025],[6850000,.005],[7300000,.0075],[9200000,.01],[10750000,.015],[11250000,.02],[11600000,.025],[12600000,.03],[13600000,.04],[14950000,.05],[16400000,.06],[18450000,.07],[21850000,.08],[26000000,.09],[27700000,.10],[29350000,.11],[31450000,.12]],
    C: [[6600000,0],[6950000,.0025],[7350000,.005],[7800000,.0075],[8850000,.01],[9800000,.0125],[10950000,.015],[11200000,.0175],[12050000,.02],[12950000,.03],[14150000,.04],[15550000,.05],[17050000,.06],[19500000,.07],[22700000,.08],[26600000,.09],[28100000,.10],[30100000,.11]]
  };
  var KATEGORI = { 'TK/0':'A','TK/1':'A','K/0':'A','TK/2':'B','K/1':'B','TK/3':'B','K/2':'B','K/3':'C' };
  var PTKP = { 'TK/0':54e6,'TK/1':58.5e6,'K/0':58.5e6,'TK/2':63e6,'K/1':63e6,'TK/3':67.5e6,'K/2':67.5e6,'K/3':72e6 };
  var BULAN_THR = 3, BULAN_G13 = 6;   // dipakai hanya untuk estimasi bila THR/gaji-13 belum diunggah

  function num(x) { var n = Number(x); return isFinite(n) ? n : 0; }

  /** Tarif TER; null jika bruto di luar tabel (hitung manual). */
  function tarifTER(kat, bruto) {
    var t = TER[kat]; if (!t) return null;
    for (var i = 0; i < t.length; i++) if (bruto <= t[i][0]) return t[i][1];
    return null;
  }
  function pphTER(kat, bruto) { var r = tarifTER(kat, bruto); return r === null ? null : Math.floor(bruto * r); }

  /** Tarif Pasal 17 UU HPP atas PKP setahun (PKP dibulatkan ke bawah ribuan). */
  function pasal17(pkp) {
    pkp = Math.floor(Math.max(0, pkp) / 1000) * 1000;
    var L = [[60e6,.05],[250e6,.15],[500e6,.25],[5e9,.30],[Infinity,.35]], lo = 0, t = 0;
    for (var i = 0; i < L.length; i++) { if (pkp > lo) t += (Math.min(pkp, L[i][0]) - lo) * L[i][1]; lo = L[i][0]; }
    return Math.round(t);
  }

  /** ASN dari NIP: P3K jika angka ke-13-14 = "21"; PEJABAT jika bukan 18 digit. */
  function asnDariNip(nip) {
    nip = String(nip || '').trim();
    if (!/^\d{18}$/.test(nip)) return 'PEJABAT';
    return nip.substr(12, 2) === '21' ? 'P3K' : 'PNS';
  }
  function wanita(nip) { nip = String(nip || '').trim(); return /^\d{18}$/.test(nip) && nip.charAt(14) === '2'; }

  /** Status PTKP otomatis dari data keluarga; wanita kawin -> TK/0 (PMK 168/2023 Pasal 9). */
  function statusOtomatis(nip, kawin, anak) {
    var a = Math.min(3, Math.max(0, Math.floor(num(anak))));
    var k = String(kawin) === '1' || kawin === true;
    if (k && wanita(nip)) return 'TK/0';
    return (k ? 'K/' : 'TK/') + a;
  }

  /** PPh TPP satu bulan (selain masa pajak terakhir): TER atas gaji + seluruh TPP bulan itu, dikurangi yang sudah dipotong. */
  function hitungTppBulan(o) {
    var kat = KATEGORI[o.status] || 'A';
    var brutoGab = num(o.brutoGaji) + num(o.nilaiTppLain) + num(o.nilaiTpp);
    var tarif = tarifTER(kat, brutoGab);
    if (tarif === null) return { kategori:kat, brutoGab:brutoGab, tarif:null, pphTotal:null, pphTpp:null, catatan:'Bruto di luar tabel TER, hitung manual' };
    var pphTotal = Math.floor(brutoGab * tarif);
    var sisa = pphTotal - num(o.pphGaji) - num(o.pphTppLain);
    return { kategori:kat, brutoGab:brutoGab, tarif:tarif, pphTotal:pphTotal, pphTpp:Math.max(0, sisa),
      catatan: sisa < 0 ? 'PPh gaji sudah lebih besar dari PPh total (cek status PTKP)' : '' };
  }

  /**
   * Rampung (masa pajak terakhir: Desember atau bulan berhenti).
   * p = { nip, asn, status, bulan:{1..12:{brutoGaji,pphGaji,dasarPensiun,dasarThr,adaInduk,brutoInduk,ekstraGaji,nilaiTpp,pphTpp,adaTpp,nilaiTppRutin}}, berhenti:{bulan,disetahunkan} }
   * opsi = { estimasi:'terakhir'|'rata'|'tidak', tambahThrG13:true, adaThr:bool, adaG13:bool }
   */
  function hitungRampung(p, opsi) {
    opsi = opsi || {};
    var akhir = p.berhenti && p.berhenti.bulan ? Math.min(12, Math.max(1, num(p.berhenti.bulan))) : 12;
    var kat = KATEGORI[p.status] || 'A';
    var B = p.bulan || {};
    var aktual = [], awal = null;
    for (var m = 1; m <= akhir; m++) { var d = B[m]; if (d && (d.adaInduk || d.adaTpp)) { aktual.push(m); if (awal === null) awal = m; } }
    if (!aktual.length) return null;
    // Bulan sebelum data pertama yang datanya belum diunggah se-kabupaten dianggap tetap bekerja (diisi estimasi).
    // Jika bulan itu sudah ada data se-kabupaten tapi pegawai ini tidak ada, berarti pegawai baru mulai di bulan pertamanya.
    var adaGlobal = opsi.bulanAdaGaji || {};
    if (opsi.estimasi !== 'tidak') while (awal > 1 && !adaGlobal[awal - 1]) awal--;
    // acuan untuk bulan yang belum ada data
    function acuan(field) {
      var xs = aktual.filter(function (m) { return B[m] && B[m].adaInduk; }).map(function (m) { return num(B[m][field]); });
      if (field === 'nilaiTppRutin') xs = aktual.filter(function (m) { return B[m] && B[m].adaTpp; }).map(function (m) { return num(B[m].nilaiTppRutin); });
      if (!xs.length) return 0;
      if (opsi.estimasi === 'rata') return xs.reduce(function (a, b) { return a + b; }, 0) / xs.length;
      return xs[xs.length - 1];
    }
    var ref = { gaji:acuan('brutoInduk'), pens:acuan('dasarPensiun'), thr:acuan('dasarThr'), tpp:acuan('nilaiTppRutin') };
    var bruto = 0, dipotong = 0, pensiun = 0, nEst = 0, rinci = [];
    for (m = awal; m <= akhir; m++) {
      var x = B[m], g, t, pot, pens, est = false;
      var adaG = x && x.adaInduk, adaT = x && x.adaTpp;
      if ((!adaG || !adaT) && opsi.estimasi === 'tidak') { /* tanpa estimasi: pakai yang ada saja */ }
      g = adaG ? num(x.brutoGaji) : (opsi.estimasi === 'tidak' ? num(x && x.brutoGaji) : ref.gaji + num(x && x.ekstraGaji));
      t = adaT ? num(x.nilaiTpp) : (opsi.estimasi === 'tidak' ? 0 : ref.tpp);
      pens = adaG ? num(x.dasarPensiun) : (opsi.estimasi === 'tidak' ? 0 : ref.pens);
      if ((!adaG || !adaT) && opsi.estimasi !== 'tidak') { est = true; nEst++; }
      if (m < akhir) {
        if (adaG && adaT) pot = num(x.pphGaji) + num(x.pphTpp);
        else if (opsi.estimasi === 'tidak') pot = num(x && x.pphGaji) + num(x && x.pphTpp);
        else pot = (adaG ? num(x.pphGaji) : 0) + (adaT ? num(x.pphTpp) : 0) + Math.max(0, num(pphTER(kat, g + t)) - (adaG ? num(x.pphGaji) : 0) - (adaT ? num(x.pphTpp) : 0));
        dipotong += pot;
      }
      bruto += g + t; pensiun += pens;
      rinci.push({ bulan:m, gaji:g, tpp:t, estimasi:est });
    }
    // THR & gaji ke-13 yang belum diunggah (estimasi)
    var ekstra = 0;
    if (opsi.tambahThrG13 && opsi.estimasi !== 'tidak') {
      [[BULAN_THR, opsi.adaThr], [BULAN_G13, opsi.adaG13]].forEach(function (z) {
        if (!z[1] && z[0] >= awal && z[0] <= akhir) {
          // potongan PPh atas THR/gaji-13 yang belum ada datanya dianggap 0 (perkiraan aman: rampung tidak terlalu kecil)
          ekstra += ref.thr; bruto += ref.thr;
        }
      });
    }
    var n = akhir - awal + 1;
    var iuran = p.asn === 'PNS' ? Math.round(pensiun * 0.0475) : 0;
    var ptkp = PTKP[p.status] || PTKP['TK/0'];
    var setahunkan = !!(p.berhenti && p.berhenti.disetahunkan && n < 12);
    function pajakDari(brutoTotal) {
      var bj = Math.min(brutoTotal * 0.05, 500000 * n);
      var neto = brutoTotal - bj - iuran;
      if (setahunkan) { var pk = Math.floor((neto * 12 / n - ptkp) / 1000) * 1000; return { bj:bj, neto:neto, pkp:Math.max(0, pk), pajak:Math.round(pasal17(pk) * n / 12) }; }
      var pkp = Math.floor((neto - ptkp) / 1000) * 1000;
      return { bj:bj, neto:neto, pkp:Math.max(0, pkp), pajak:pasal17(pkp) };
    }
    // gross-up: tunjangan PPh (yang sudah dibayar + masa terakhir) ikut menambah bruto
    var akhirPph = 0, r;
    for (var it = 0; it < 60; it++) {
      r = pajakDari(bruto + dipotong + Math.max(0, akhirPph));
      var baru = r.pajak - dipotong;
      if (Math.abs(baru - akhirPph) < 1) { akhirPph = baru; break; }
      akhirPph = baru;
    }
    var xa = B[akhir] || {};
    var pphGajiAkhir = xa.adaInduk ? num(xa.pphGaji) : null;
    return {
      bulanAwal:awal, bulanAkhir:akhir, jumlahBulan:n, bulanEstimasi:nEst, ekstraEstimasi:ekstra,
      status:p.status, kategori:kat, ptkp:ptkp,
      bruto:Math.round(bruto + dipotong + Math.max(0, akhirPph)), biayaJabatan:Math.round(r.bj), iuranPensiun:iuran,
      neto:Math.round(r.neto), pkp:r.pkp, pphSetahun:r.pajak, sudahDipotong:Math.round(dipotong),
      pphAkhir:Math.round(akhirPph), pphGajiAkhir:pphGajiAkhir,
      pphTppAkhir: pphGajiAkhir === null ? null : Math.round(akhirPph - pphGajiAkhir),
      disetahunkan:setahunkan, rinci:rinci
    };
  }

  /** Tarif cara lama (PPh final atas TPP sesuai golongan): PNS gol I-II 0%, III 5%, IV 15%.
      P3K: gol I-VIII 0%, IX-XII 5%, XIII-XVII 15% (setara golongan PNS; sesuaikan bila ketentuan daerah berbeda). */
  function tarifGolongan(gol, asn) {
    gol = String(gol || '').trim().toUpperCase();
    if (asn === 'P3K') { var n = parseInt(gol, 10); if (!isFinite(n)) return null; return n <= 8 ? 0 : (n <= 12 ? 0.05 : 0.15); }
    var d = gol.charAt(0);
    if (d === '1' || d === '2') return 0; if (d === '3') return 0.05; if (d === '4') return 0.15;
    if (/^IV/.test(gol)) return 0.15; if (/^III/.test(gol)) return 0.05; if (/^I/.test(gol)) return 0;
    return null;
  }

  var api = { TER:TER, KATEGORI:KATEGORI, PTKP:PTKP, tarifTER:tarifTER, pphTER:pphTER, pasal17:pasal17,
    asnDariNip:asnDariNip, wanita:wanita, statusOtomatis:statusOtomatis, tarifGolongan:tarifGolongan, hitungTppBulan:hitungTppBulan, hitungRampung:hitungRampung };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Hitung = api;
})(this);
