/* app.js - tampilan & alur aplikasi Pajak ASN */
(function () {
  'use strict';
  var H = window.Hitung;
  (function () { var st = document.createElement('style'); st.textContent = 'tr.oren td, tr.oren:nth-child(even) td { background:#fff1e0; }' +
    '.langkah{display:flex;gap:14px;align-items:flex-start;padding:14px 0;border-bottom:1px solid #e3ebe7}.langkah:last-of-type{border-bottom:0}' +
    '.langkah .no{flex:0 0 30px;height:30px;border-radius:50%;background:#1d4d41;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:700}' +
    '.langkah .isi{flex:1;min-width:0}.langkah .isi>b{font-size:15px}.langkah .kecil{font-size:13px;color:#4a5a55;margin:4px 0 2px;line-height:1.5}.langkah .baris{margin-top:8px}label.sembunyi{display:none}'; document.head.appendChild(st); })();
  var S = { token:null, user:null, tahun:new Date().getFullYear(), tab:'dasbor', dasbor:null, bulanDasbor:null, hasilTpp:null, hasilRampung:null };
  var BULAN = ['','Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
  var JENIS_GAJI = [['INDUK','Gaji Induk'],['G13','Gaji ke-13'],['THR','THR'],['RAPEL','Rapel / Kekurangan'],['SUSULAN','Gaji Susulan'],['TERUSAN','Gaji Terusan'],['LAIN','Lainnya']];
  var JENIS_TPP = [['TPP','TPP Bulanan'],['TPP13','TPP ke-13'],['THRTPP','THR TPP'],['RAPELTPP','Rapel TPP']];
  var $ = function (id) { return document.getElementById(id); };
  var isAdmin = function () { return S.user && S.user.ROLE === 'ADMIN'; };
  var isBpjs = function () { return S.user && S.user.ROLE === 'BPJS'; }; // akun BPJS Kesehatan: hanya unduh file yang dibagikan admin
  var isAnggaran = function () { return S.user && S.user.ROLE === 'ANGGARAN'; }; // akun …_anggaran: hanya Beranda & Anggaran Gaji

  /* ---------- alat bantu ---------- */
  function normalTeks(x) { return String(x || '').replace(/\s+/g, ' ').trim().toUpperCase(); }
  function rp(x) { if (x === null || x === undefined || x === '') return ''; var n = Number(x); return isFinite(n) ? Math.round(n).toLocaleString('id-ID') : String(x); }
  function esc(s) { return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function num(x) { if (typeof x === 'number') return x; var s = String(x || '').replace(/[^\d,.\-]/g, ''); if (/,\d{1,2}$/.test(s) && s.indexOf('.') >= 0) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/[.,](?=\d{3}(\D|$))/g, '').replace(',', '.'); var n = Number(s); return isFinite(n) ? n : 0; }
  function muat(on, teks) { $('muat').classList.toggle('sembunyi', !on); if (teks) $('muatTeks').textContent = teks; }
  function simpanSesi() { try { sessionStorage.setItem('sipatuh', JSON.stringify({ token:S.token, user:S.user })); } catch (e) {} }
  function bacaSesi() { try { var o = JSON.parse(sessionStorage.getItem('sipatuh') || 'null'); if (o) { S.token = o.token; S.user = o.user; } } catch (e) {} }
  function hapusSesi() { S.token = null; S.user = null; try { sessionStorage.removeItem('sipatuh'); sessionStorage.removeItem('sipatuh_admin'); } catch (e) {} }
  function pesan(el, jenis, teks) { el.innerHTML = '<div class="' + jenis + '">' + teks + '</div>'; }
  function opsi(arr, pilih) { return arr.map(function (a) { var v = Array.isArray(a) ? a[0] : a, t = Array.isArray(a) ? a[1] : a; return '<option value="' + esc(v) + '"' + (String(v) === String(pilih) ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join(''); }
  function opsiBulan(pilih) { var a = []; for (var i = 1; i <= 12; i++) a.push([i, BULAN[i]]); return opsi(a, pilih || (new Date().getMonth() + 1)); }

  function api(action, data) {
    if (!/^https:\/\/script\.google\.com\//.test(API_URL)) return Promise.reject(new Error('Alamat API belum diisi di config.js.'));
    if (['uploadGaji','saveTpp','setStatus','setPtkp','saveMap','adminSaveUser','setTakBayar'].indexOf(action) >= 0) S.dasbor = null; // data berubah: dasbor diambil ulang
    var body = Object.assign({ action:action, token:S.token }, data || {});
    var baca = /^(get|list|daftar|dasbor|total|status|me$)/.test(action); // aksi baca aman dicoba sekali lagi bila koneksi putus
    var kirim = function (sisa) { return fetch(API_URL, { method:'POST', body:JSON.stringify(body) }).then(function (r) { return r.json(); }).catch(function (e) {
      if (sisa) return new Promise(function (ok) { setTimeout(ok, 1500); }).then(function () { return kirim(sisa - 1); });
      throw new Error('SIPATUH tidak bisa menghubungi server. Periksa internet, lalu coba lagi.' + (baca ? '' : ' Bila tadi sedang menyimpan, periksa dulu apakah datanya sudah masuk.')); }); };
    return kirim(baca ? 1 : 0)
      .then(function (j) {
        if (!j.ok && j.error === 'SESI_HABIS') { hapusSesi(); tampil(); throw new Error(j.pesan); }
        if (!j.ok && j.error === 'WAJIB_GANTI') { S.user.WAJIB_GANTI = true; tampil(); throw new Error(j.pesan); }
        if (!j.ok) throw new Error(j.pesan || j.error || 'Gagal');
        return j;
      });
  }
  function jalan(teks, janji) {
    muat(true, teks);
    return janji.then(function (x) { muat(false); return x; }, function (e) { muat(false); alert(e.message || e); throw e; });
  }

  /* ---------- baca Excel ---------- */
  function bacaFile(file) {
    return new Promise(function (ok, gagal) {
      var fr = new FileReader();
      fr.onload = function () { try { ok(XLSX.read(new Uint8Array(fr.result), { type:'array', cellDates:false })); } catch (e) { gagal(e); } };
      fr.onerror = gagal; fr.readAsArrayBuffer(file);
    });
  }
  function barisSheet(ws) { return XLSX.utils.sheet_to_json(ws, { header:1, raw:true, defval:'' }); }
  function cariKepala(rows, uji) { for (var i = 0; i < Math.min(rows.length, 30); i++) if (rows[i].some(function (c) { return uji(String(c).trim().toUpperCase()); })) return i; return -1; }
  /* Nama dibandingkan longgar: gelar (di belakang koma maupun tanpa koma), ejaan NOR/NOOR, M./MUHAMMAD, A./AHMAD/AKHMAD tidak dianggap beda.
     Ambang 0,6 sama dengan pencocokan gaji SIPD di Laporan TPP. */
  var GELAR_NAMA = /^(SE|SH|SKM|ST|SP|SPD|SKOM|SKEP|SIP|SSOS|SAP|SAG|SPT|SSI|STP|SHI|SPDI|SPDSD|MM|MSI|MPD|MH|MT|MAP|MAG|MKES|MA|AMD|AMK|AMKEB|AMKEP|APT|NS|BSC|MBA|MSC|DR|DRS|DRA|IR|H|HJ)$/;
  function kunciNama(s) {
    s = String(s || '').toUpperCase(); var k = s.indexOf(','); if (k >= 0) s = s.slice(0, k).trim() ? s.slice(0, k) : s.slice(k + 1);
    var t = s.trim().split(/\s+/).filter(function (w, i) { return i === 0 || !/^[A-Z]{1,2}(\.[A-Z]{1,4})+\.?$/.test(w); });
    while (t.length > 1 && GELAR_NAMA.test(t[t.length - 1].replace(/[^A-Z]/g, ''))) t.pop();
    s = t.join(' ').replace(/\bS\.?\s?PD\.?(\s?SD|\s?I)?\b/g, '').replace(/\b(MUHAMMAD|MUAHAMMAD|MUHAMAD|MOH|MOHD|MOHAMMAD)\b\.?/g, 'M ').replace(/\b(AKHMAD|AHMAD)\b/g, 'A ');
    return s.replace(/\b(HJ|HAJI|HAJAH|H|DRS|DR|IR|ST)\b\.?/g, ' ').replace(/[^A-Z]/g, '');
  }
  function miripNama(x, y) {
    var a = kunciNama(x), b = kunciNama(y); if (!a || !b) return 0;
    if ((a.indexOf(b) >= 0 || b.indexOf(a) >= 0) && Math.min(a.length, b.length) / Math.max(a.length, b.length) >= 0.6) return 1;
    var prev = [], i, j; for (j = 0; j <= b.length; j++) prev.push(0);
    for (i = 1; i <= a.length; i++) { var cur = [0]; for (j = 1; j <= b.length; j++) cur[j] = a[i - 1] === b[j - 1] ? prev[j - 1] + 1 : Math.max(prev[j], cur[j - 1]); prev = cur; }
    return 2 * prev[b.length] / (a.length + b.length);
  }
  /** Indeks data gaji satu bulan: [{nip, nama, skpd}] */
  function indeksGaji(list) {
    var I = { nip:{}, p15:{}, nama:{}, semua:list };
    list.forEach(function (g) { I.nip[g.nip] = g; (I.p15[g.nip.slice(0, 15)] = I.p15[g.nip.slice(0, 15)] || []).push(g); var k = kunciNama(g.nama); (I.nama[k] = I.nama[k] || []).push(g); });
    return I;
  }
  /** Cari NIP yang benar dari data gaji. Hasil null = tidak perlu/tidak bisa diubah; {nip, cara, cek} = diganti. */
  function cariNipBenar(nip, nama, skpd, I) {
    if (/^\d{15}/.test(nip)) {
      var c = (I.p15[nip.slice(0, 15)] || []).filter(function (x) { return miripNama(nama, x.nama) >= 0.6; });
      if (c.length === 1) return { nip:c[0].nip, cara:'digit akhir NIP salah' + (/000$/.test(nip) ? ' (NIP rusak jadi angka di Excel)' : ''), cek:false, g:c[0] };
    }
    var k = kunciNama(nama), c2 = I.nama[k] || [], sama = c2.filter(function (x) { return x.skpd === skpd; });
    if (sama.length === 1) c2 = sama;
    if (!c2.length && k.length >= 5) c2 = I.semua.filter(function (x) { return x.skpd === skpd && miripNama(nama, x.nama) >= 0.85; });
    if (c2.length === 1) { var g = I.nip[nip];
      return { nip:c2[0].nip, cara:!nip ? 'NIP kosong, diisi dari nama' : g ? 'NIP milik ' + String(g.nama).trim() + ', diganti NIP dari nama' : 'NIP tidak ada di data gaji, diganti NIP dari nama', cek:true, g:c2[0] }; }
    return null;
  }
  /** Angka di sheet REKAP TOTAL file SKPD (baris TOTAL): bruto, bpjs, pph, dibayarkan. */
  function bacaRekapSkpd(wb) {
    var hasil = null;
    wb.SheetNames.forEach(function (nm) { if (!/REKAP/i.test(nm)) return;
      barisSheet(wb.Sheets[nm]).forEach(function (r) {
        if (r.some(function (c) { return typeof c === 'string' && c.replace(/\s+/g, ' ').trim().toUpperCase() === 'TOTAL'; })) {
          var a = r.filter(function (c) { return typeof c === 'number'; }); if (a.length >= 4) hasil = { bruto:a[0], bpjs:a[1], pph:a[2], bayar:a[3] }; }
      }); });
    return hasil;
  }

  function nipTeks(v) {
    if (typeof v === 'number') { var s = v.toLocaleString('fullwide', { useGrouping:false }); return { nip:s, rusak:s.length === 18 }; }
    return { nip:String(v || '').replace(/\s/g, ''), rusak:false };
  }

  /** Salinan utuh file SIMGAJI (semua kolom, urutan & jenis isi sama) untuk diunduh SKPD lalu diunggah ke SIPD.
   *  Kode Bank / Nama Bank yang kosong diisi sama: 122 / BPD KALSEL. */
  var BANK_KODE = '122', BANK_NAMA = 'BPD KALSEL';
  function mentahGaji(wb) {
    var kolom = null, rows = [], isiBank = 0;
    wb.SheetNames.forEach(function (nm) {
      var ws = wb.Sheets[nm]; if (!ws['!ref']) return;
      var rg = XLSX.utils.decode_range(ws['!ref']), all = [];
      for (var R = rg.s.r; R <= rg.e.r; R++) { // baca sel apa adanya: teks tetap teks (termasuk teks kosong), angka tetap angka
        var br = [];
        for (var C = rg.s.c; C <= rg.e.c; C++) { var sel = ws[XLSX.utils.encode_cell({ r:R, c:C })];
          br.push(!sel ? null : sel.t === 's' || sel.t === 'str' ? String(sel.v === undefined ? '' : sel.v) : sel.t === 'd' ? (sel.w || String(sel.v)) : sel.t === 'z' || sel.t === 'e' ? null : sel.v); }
        all.push(br);
      }
      var k = -1; for (var i = 0; i < Math.min(all.length, 30); i++) if ((all[i] || []).some(function (c) { return String(c || '').trim().toUpperCase() === 'NIP PEGAWAI'; })) { k = i; break; }
      if (k < 0) return;
      var h = all[k].map(function (c) { return c === null ? null : String(c); });
      if (!kolom) kolom = h;
      var up = h.map(function (c) { return String(c || '').trim().toUpperCase(); });
      var iNip = up.indexOf('NIP PEGAWAI'), iSat = up.indexOf('NAMA SATKER'), iKb = up.indexOf('KODE BANK'), iNb = up.indexOf('NAMA BANK');
      for (var j = k + 1; j < all.length; j++) {
        var r = all[j] || []; var n = nipTeks(r[iNip]); if (!n.nip) continue;
        var o = []; for (var c = 0; c < h.length; c++) o.push(r[c] === undefined ? null : r[c]);
        if (iKb >= 0 && (o[iKb] === null || String(o[iKb]).trim() === '')) { o[iKb] = BANK_KODE; isiBank++; }
        if (iNb >= 0 && (o[iNb] === null || String(o[iNb]).trim() === '')) { o[iNb] = BANK_NAMA; }
        rows.push([n.nip, String(r[iSat] || '').replace(/\s+/g, ' ').trim(), H.asnDariNip(n.nip), JSON.stringify(o)]);
      }
    });
    return { kolom:kolom, rows:rows, isiBank:isiBank };
  }

  /** File ekspor SIMGAJI (47 kolom). */
  function parseGaji(wb) {
    var hasil = [], rusak = 0;
    wb.SheetNames.forEach(function (nm) {
      var rows = barisSheet(wb.Sheets[nm]);
      var k = cariKepala(rows, function (c) { return c === 'NIP PEGAWAI'; }); if (k < 0) return;
      var h = rows[k].map(function (c) { return String(c).trim().toUpperCase(); });
      var c = function (nama) { return h.indexOf(nama.toUpperCase()); };
      var I = { nip:c('NIP Pegawai'), nama:c('Nama Pegawai'), sat:c('Nama Satker'), gol:c('golongan'), kawin:c('Status Pernikahan'), anak:c('Jumlah Anak'),
        jml:c('Jumlah Gaji dan Tunjangan'), pph:c('Tunjangan PPh'), bul:c('Pembulatan Gaji'), gp:c('Gaji Pokok'), tk:c('Tunjangan Keluarga'),
        tj:c('Tunjangan Jabatan'), tf:c('Tunjangan Fungsional'), tfu:c('Tunjangan Fungsional Umum') };
      if (I.jml < 0 || I.pph < 0 || I.sat < 0) throw new Error('Sheet "' + nm + '" bukan format ekspor SIMGAJI (kolom Jumlah Gaji dan Tunjangan / Tunjangan PPh / Nama Satker tidak ada).');
      for (var i = k + 1; i < rows.length; i++) {
        var r = rows[i], n = nipTeks(r[I.nip]); if (!n.nip) continue; if (n.rusak) rusak++;
        var v = function (j) { return j < 0 ? 0 : num(r[j]); };
        hasil.push([n.nip, String(r[I.nama]).replace(/\s+/g, ' ').trim(), String(r[I.sat]).replace(/\s+/g, ' ').trim(), '', String(r[I.gol]).trim(),
          String(r[I.kawin]).trim() === '1' ? 1 : 0, v(I.anak), v(I.jml) - v(I.pph) - v(I.bul), v(I.pph),
          v(I.gp) + v(I.tk), v(I.gp) + v(I.tk) + v(I.tj) + v(I.tf) + v(I.tfu), H.asnDariNip(n.nip)]);
      }
    });
    return { rows:hasil, nipAngka:rusak };
  }

  /** File TPP: template aplikasi (NIP, NAMA, NILAI TPP, BPJS, PPH 21) atau format MASTER (NIK/NIP, NAMA, BRUTO, BPJS, PPH 21, DIBAYARKAN, SKPD). */
  function parseTpp(wb, simpanRusak) {
    var hasil = [], rusak = 0, adaPph = false, dilewati = [], komponen = [], sheetLewat = [];
    // Sheet gabungan, mis. "PNS (F)+(J)" = Februari + Januari terlambat. Sheet "PNS (F)" dan "PNS (J)" hanya rinciannya.
    var dasar = function (nm) { return String(nm).toUpperCase().replace(/\(.*$/, '').replace(/\s+/g, ' ').trim(); };
    var gab = {}; wb.SheetNames.forEach(function (nm) { var m = String(nm).toUpperCase().match(/\(([A-Z]+)\)\s*\+\s*\(([A-Z]+)\)/); if (m) gab[dasar(nm)] = [m[1], m[2]]; });
    var peranSheet = function (nm) { var u = String(nm).toUpperCase(), g = gab[dasar(nm)]; if (!g || /\+/.test(u)) return 'pakai';
      var m = u.match(/\(([A-Z]+)\)\s*$/); return m && g.indexOf(m[1]) >= 0 ? m[1] : 'pakai'; };
    var info = null, nol = [], salahNilai = [];
    if (wb.Sheets.INFO) { info = {}; barisSheet(wb.Sheets.INFO).forEach(function (r) { if (r[0]) info[String(r[0]).trim().toUpperCase()] = r[1]; }); if (!info.VERSI) info = null; }
    var reThr = /THR|GAJI\s*-?\s*13|KE\s*-?\s*13/i;
    var adaBulanan = wb.SheetNames.some(function (nm) { return !reThr.test(nm) && !/REKAP/i.test(nm); });
    wb.SheetNames.forEach(function (nm) {
      if (/^INFO$/i.test(nm)) return;
      var rows = barisSheet(wb.Sheets[nm]);
      if (adaBulanan && reThr.test(nm)) { sheetLewat.push(nm + ' (THR/gaji 13, bukan TPP bulanan)'); return; }
      var k = cariKepala(rows, function (c) { return /NIP/.test(c); });
      var nipTanpaJudul = -1;
      if (k < 0) { // judul kolom NIP kosong (mis. Diskan P3K Agustus): cari baris judul NAMA + BRUTO, NIP = kolom berisi angka 18 digit
        k = cariKepala(rows, function (c) { return /^(NILAI )?BR[UO]TO/.test(c); }); if (k < 0) return;
        for (var j = 0; j < rows[k].length && nipTanpaJudul < 0; j++) { var cnt = 0; for (var q = k + 1; q < Math.min(rows.length, k + 8); q++) if (/^\d{18}$/.test(nipTeks(rows[q][j]).nip)) cnt++; if (cnt >= 1) nipTanpaJudul = j; }
        if (nipTanpaJudul < 0) return;
      }
      var h = rows[k].map(function (c) { return String(c).replace(/\s+/g, ' ').trim().toUpperCase(); });
      if (nipTanpaJudul >= 0) h[nipTanpaJudul] = 'NIP';
      if (h.filter(function (c) { return /NIP/.test(c); }).length > 1) { sheetLewat.push(nm + ' (lembar kerja: kolom NIP lebih dari satu)'); return; }
      var peran = peranSheet(nm); if (peran !== 'pakai') sheetLewat.push(nm + ' (rincian, sudah termasuk di sheet gabungan)');
      var cari = function (re, kecuali) { for (var i = 0; i < h.length; i++) if (re.test(h[i]) && !(kecuali && kecuali.test(h[i]))) return i; return -1; };
      var I = { nip:cari(/NIP/), nama:cari(/NAMA/), nilai:cari(/NILAI TPP|TPP SEBELUM/), bruto:cari(/^(NILAI )?BR[UO]TO/, /BPJS/), bpjs:cari(/BPJS/, /BRUTO/), pph:cari(/PPH/), skpd:cari(/SKPD/) };
      if (I.nilai < 0 && I.bruto < 0) return;
      I.bayar = cari(/DIBAYAR|DITERIMA|BERSIH/);
      // rincian (template 2027 versi 4): TPP Perbup, pelaksanaan tugas, kondisi kerja, kelangkaan profesi, nilai kinerja, absensi, jabatan
      I.ri = { d:cari(/PERBUP/), e:cari(/PELAKSANAAN TUGAS/), f:cari(/KONDISI KERJA/), g:cari(/KELANGKAAN/), j:cari(/KINERJA/, /JUMLAH|POTONGAN/), l:cari(/ABSEN/, /JUMLAH|POTONGAN/), jab:cari(/^JABATAN/) };
      var adaRi = I.ri.d >= 0 && I.ri.j >= 0 && I.ri.l >= 0;
      var bacaRi = function (r) { if (!adaRi) return null; var o = {}, isi = false;
        ['d', 'e', 'f', 'g'].forEach(function (x) { var c = I.ri[x]; if (c >= 0 && String(r[c] === undefined || r[c] === null ? '' : r[c]).trim() !== '') { o[x] = num(r[c]); isi = true; } });
        if (!isi) return null;
        ['j', 'l'].forEach(function (x) { o[x] = persenRi(r[I.ri[x]]); });
        if (I.ri.jab >= 0 && String(r[I.ri.jab] || '').trim()) o.jab = String(r[I.ri.jab]).replace(/\s+/g, ' ').trim();
        return o; };
      var lewatTotal = false, nipSheet = {}, adaBayar = false, mulaiSheet = hasil.length;
      for (var i = k + 1; i < rows.length; i++) {
        var r = rows[i], n = nipTeks(r[I.nip]);
        if (lewatTotal && nipSheet[n.nip]) { sheetLewat.push(nm + ' baris ' + (i + 1) + ' (' + String(r[I.nama] || '').trim() + ': hitungan coretan di bawah TOTAL, NIP sudah ada di atas)'); continue; }
        if (!/^\d{18}$/.test(n.nip) && !/^[A-Z]{2}\d+/.test(n.nip)) {
          if (/^(SUB\s*)?(TOTAL|JUMLAH)/i.test(n.nip) || /^(SUB\s*)?(TOTAL|JUMLAH)/i.test(String(r[0] || '').trim())) { lewatTotal = true; continue; } // baris total di bawah tabel
          if (simpanRusak && String(r[I.nama] || '').trim() && !/^(SUB\s*)?(TOTAL|JUMLAH)/i.test(String(r[I.nama]).trim())) {
            var pph0 = I.pph >= 0 ? num(r[I.pph]) : 0;
            (peran === 'pakai' ? hasil : komponen).push({ nip:/^\d+$/.test(n.nip) ? n.nip : '', nipFile:n.nip, nama:String(r[I.nama]).replace(/\s+/g, ' ').trim(), nilai:I.nilai >= 0 ? (nilaiRinci(bacaRi(r)) !== null ? nilaiRinci(bacaRi(r)) : num(r[I.nilai])) : num(r[I.bruto]) - pph0, rinci:bacaRi(r), bpjs:I.bpjs >= 0 ? num(r[I.bpjs]) : 0, pphFile:pph0, skpd:I.skpd >= 0 ? String(r[I.skpd]).trim() : '', sheet:nm, kode:peran });
            continue;
          }
          if (peran !== 'pakai') continue;
          if (n.nip || String(r[I.nama] || '').trim()) dilewati.push('Baris ' + (i + 1) + ' (' + nm + '): NIP "' + esc(n.nip || '(kosong)') + '" ' + esc(String(r[I.nama] || '')));
          continue;
        }
        var pph = I.pph >= 0 ? num(r[I.pph]) : 0;
        var nilai = I.nilai >= 0 ? num(r[I.nilai]) : num(r[I.bruto]) - pph, ri = bacaRi(r), nRi = nilaiRinci(ri), beda = null;
        if (nRi !== null && I.nilai >= 0 && Math.abs(nRi - nilai) >= 1) { beda = nilai; nilai = nRi; } // rincian menang: NILAI TPP dihitung ulang dari rincian
        if (info && I.nilai >= 0) {
          var mentah = r[I.nilai], nmB = String(r[I.nama] || '').replace(/\s+/g, ' ').trim();
          if (typeof mentah === 'string' && mentah.trim() !== '' && !/^[\d.,\s-]+$/.test(mentah.trim())) { salahNilai.push(nm + ' baris ' + (i + 1) + ' ' + nmB + ': NILAI TPP "' + mentah + '" bukan angka'); continue; }
          if (nilai < 0) { salahNilai.push(nm + ' baris ' + (i + 1) + ' ' + nmB + ': NILAI TPP minus (' + rp(nilai) + ')'); continue; }
          if (!nilai) { nol.push(nmB + ' (' + nm + ')'); continue; }
        }
        if (peran !== 'pakai') { komponen.push({ nip:n.nip, nilai:nilai, bpjs:I.bpjs >= 0 ? num(r[I.bpjs]) : 0, pphFile:pph, sheet:nm, kode:peran }); continue; }
        if (n.rusak) rusak++; if (I.pph >= 0 && String(r[I.pph]) !== '') adaPph = true;
        nipSheet[n.nip] = true;
        hasil.push({ nip:n.nip, nama:String(r[I.nama] || '').replace(/\s+/g, ' ').trim(), nilai:nilai, rinci:ri, nilaiDiketik:beda, bpjs:I.bpjs >= 0 ? num(r[I.bpjs]) : 0, pphFile:pph, skpd:I.skpd >= 0 ? String(r[I.skpd]).trim() : '', rusakAngka:n.rusak, sheet:nm,
          bayarFile:I.bayar >= 0 ? num(r[I.bayar]) : null }); // sel kosong = 0 (mis. Setda Okt: TPP tidak dibayar tapi bruto & PPh terisi)
        if (I.bayar >= 0 && num(r[I.bayar])) adaBayar = true;
      }
      if (!adaBayar) for (var z = mulaiSheet; z < hasil.length; z++) hasil[z].bayarFile = null;
    });
    // Sheet kekurangan / susulan / rapel di file yang sama (mis. DPMD Des: "KEKURANGAN PEMBAYARAN TPP" Jan-Jul, satu baris per bulan):
    // dijumlahkan ke baris NIP yang sama, sehingga tiap NIP tetap satu baris (aturan: TPP terlambat/kekurangan masuk bulan dibayar).
    var reKurang = /KURANG|SUSUL|RAPEL|TAMBAH/i, posNip = {}, gabung = [];
    hasil = hasil.filter(function (r) {
      if (!r.nip) return true;
      var a = posNip[r.nip];
      if (a && (reKurang.test(r.sheet) || reKurang.test(a.sheet))) {
        a.nilai += r.nilai; a.bpjs += r.bpjs; a.pphFile += r.pphFile;
        a.bayarFile = a.bayarFile === null || a.bayarFile === undefined || r.bayarFile === null || r.bayarFile === undefined ? null : a.bayarFile + r.bayarFile;
        a.tambahanSheet = (a.tambahanSheet || 0) + 1; gabung.push(r.nama + ' (' + r.sheet + ')'); return false;
      }
      if (!a) posNip[r.nip] = r; return true;
    });
    if (gabung.length) sheetLewat.push(gabung.length + ' baris sheet kekurangan/susulan dijumlahkan ke NIP yang sama: ' + gabung.slice(0, 10).join(', ') + (gabung.length > 10 ? ', …' : ''));
    return { rows:hasil, nipAngka:rusak, adaPph:adaPph, dilewati:dilewati, komponen:komponen, sheetLewat:sheetLewat, tpl:info, nol:nol, salahNilai:salahNilai };
  }

  /** Unduh Excel rapi: judul kolom berwarna dan tetap terlihat saat digulir, angka uang bertitik, baris jumlah tebal. Nilainya tetap angka asli.
      Bila ExcelJS tidak bisa dimuat, file tetap jadi tanpa hiasan. */
  function unduhXlsx(namaFile, sheets) {
    return muatExcelJS().then(function (Ex) {
      var wb = new Ex.Workbook(), garis = { style:'thin', color:{ argb:'FFD0DAD6' } }, tepi = { top:garis, left:garis, bottom:garis, right:garis };
      sheets.forEach(function (s) {
        var n = s.data.reduce(function (m, r) { return Math.max(m, r.length); }, 1), isi = function (v) { return v !== '' && v !== null && v !== undefined; };
        var kep = -1; for (var i = 0; i < Math.min(s.data.length, 8) && kep < 0; i++) { var r0 = s.data[i].filter(isi); if (r0.length >= Math.min(2, n) && r0.every(function (v) { return typeof v === 'string'; }) && r0.length >= n * 0.5) kep = i; }
        var judul = kep >= 0 ? s.data[kep].map(function (v) { return String(v || '').toUpperCase(); }) : [];
        var ws = wb.addWorksheet(s.nama.slice(0, 31), { views:kep >= 0 ? [{ state:'frozen', ySplit:kep + 1 }] : [], pageSetup:{ paperSize:9, orientation:n > 8 ? 'landscape' : 'portrait', fitToPage:true, fitToWidth:1, fitToHeight:s.data.length <= 60 ? 1 : 0 } });
        (s.lebar || []).forEach(function (w, k) { ws.getColumn(k + 1).width = Math.max(w, 5); });
        s.data.forEach(function (r, i) {
          var b = ws.addRow(r.map(function (v) { return isi(v) && !(typeof v === 'number' && !isFinite(v)) ? v : null; }));
          if (i === kep) { b.height = 15 * Math.max(2, Math.min(5, Math.max.apply(null, r.map(function (v, k) { return Math.ceil(String(v || '').length * 1.25 / Math.max((s.lebar || [])[k] || 9, 5)); })))) + 4; for (var k = 1; k <= r.length; k++) { var c = b.getCell(k); if (!isi(r[k - 1])) continue; c.font = { name:'Calibri', size:11, bold:true, color:{ argb:'FFFFFFFF' } }; c.fill = { type:'pattern', pattern:'solid', fgColor:{ argb:'FF1C4F43' } }; c.alignment = { horizontal:'center', vertical:'middle', wrapText:true }; c.border = tepi; } return; }
          var tebal = i < kep || r.slice(0, 2).some(function (v) { return /^(JUMLAH|TOTAL)/i.test(String(v)); });
          if (i > kep && kep >= 0 && r.some(isi)) judul.forEach(function (h, k) { if (h) b.getCell(k + 1).border = tepi; });
          r.forEach(function (v, k) { if (!isi(v)) return; var c = b.getCell(k + 1); if (tebal) c.font = { name:'Calibri', size:11, bold:true };
            if (typeof v === 'number' && Math.abs(v) >= 1000 && !/TAHUN|KODE|^NO\b/.test(judul[k] || '')) c.numFmt = '#,##0'; });
        });
        if (kep >= 0 && kep + 1 < s.data.length && !s.data[kep].some(function (v) { return !isi(v); })) ws.autoFilter = { from:{ row:kep + 1, column:1 }, to:{ row:s.data.length, column:s.data[kep].length } };
      });
      return tulisExcel(wb).then(function (b) { simpanBlob(new Blob([b], { type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), namaFile); });
    }).catch(function (e) { console.warn(e);
      var wb = XLSX.utils.book_new(); sheets.forEach(function (s) { var ws = XLSX.utils.aoa_to_sheet(s.data); ws['!cols'] = (s.lebar || []).map(function (w) { return { wch:w }; }); XLSX.utils.book_append_sheet(wb, ws, s.nama.slice(0, 31)); });
      XLSX.writeFile(wb, namaFile); });
  }

  /* ---------- tabel berhalaman ---------- */
  function tabel(el, kolom, rows, o) {
    o = o || {}; var hal = 0, per = o.per || 50, cari = '';
    function gambar() {
      var data = cari ? rows.filter(function (r) { return r._cari.indexOf(cari) >= 0; }) : rows;
      var maks = Math.max(1, Math.ceil(data.length / per)); if (hal >= maks) hal = maks - 1;
      var pot = data.slice(hal * per, hal * per + per);
      el.innerHTML = '<div class="hal"><input placeholder="Cari NIP / nama / SKPD" value="' + esc(cari) + '" style="min-width:240px"> <span>' + data.length.toLocaleString('id-ID') + ' baris</span>' +
        ' <button class="ke2">‹</button> <span>Hal ' + (hal + 1) + '/' + maks + '</span> <button class="ke2">›</button></div>' +
        '<div class="tabel"><table><thead><tr>' + kolom.map(function (k) { return '<th>' + esc(k[1]) + '</th>'; }).join('') + '</tr></thead><tbody>' +
        pot.map(function (r) { return '<tr' + (r._merah ? ' class="merah"' : r._oren ? ' class="oren"' : '') + '>' + kolom.map(function (k) { var v = r[k[0]]; return k[2] === 'n' ? '<td class="n">' + rp(v) + '</td>' : '<td>' + esc(v) + '</td>'; }).join('') + '</tr>'; }).join('') +
        '</tbody></table></div>';
      var inp = el.querySelector('input'), b = el.querySelectorAll('.hal button');
      inp.oninput = function () { cari = inp.value.toUpperCase(); hal = 0; gambar(); var x = el.querySelector('input'); x.focus(); x.setSelectionRange(x.value.length, x.value.length); };
      b[0].onclick = function () { if (hal > 0) { hal--; gambar(); } };
      b[1].onclick = function () { hal++; gambar(); };
    }
    rows.forEach(function (r) { r._cari = [r.nip, r.nama, r.skpd, r.ket || ''].join(' ').toUpperCase(); });
    gambar();
  }

  /* ---------- tampilan utama ---------- */
  /* Mode "Lihat sebagai": admin melihat tampilan akun lain. Penyimpanan ditolak oleh Code.gs, bukan hanya disembunyikan di sini. */
  var NAMA_PERAN = { SKPD:'operator SKPD', ANGGARAN:'akun anggaran', BPJS:'akun BPJS' };
  function mulaiLihat(role, skpd) {
    return jalan('Membuka tampilan…', api('lihatSebagai', { role:role, skpd:skpd })).then(function (j) {
      sessionStorage.setItem('sipatuh_admin', JSON.stringify({ token:S.token, user:S.user })); S.token = j.token; S.user = j.user; simpanSesi(); location.reload(); });
  }
  function selesaiLihat() { var a = sessionStorage.getItem('sipatuh_admin'); if (!a) { hapusSesi(); return tampil(); } sessionStorage.setItem('sipatuh', a); sessionStorage.removeItem('sipatuh_admin'); location.reload(); }
  function gambarLihat() {
    var b = $('lihatBar'), on = !!S.user.LIHAT; $('bGantiPin').style.display = on ? 'none' : ''; $('bKeluar').textContent = on ? 'Kembali ke admin' : 'Keluar';
    if (!on) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('div'); b.id = 'lihatBar'; b.className = 'lihatBar'; var k = document.querySelector('#vUtama .kanan'); k.insertBefore(b, k.firstChild); }
    b.innerHTML = '<span>Anda melihat sebagai <b>' + NAMA_PERAN[S.user.ROLE] + (S.user.ROLE === 'BPJS' ? '' : ' ' + esc(rapi(S.user.NAMA_SKPD))) + '</b>. Hanya untuk melihat, perubahan tidak disimpan.</span><button class="kecil">Kembali ke admin</button>';
    b.querySelector('button').onclick = selesaiLihat;
  }
  function tampilAkun() {
    var pin = !!S.user.WAJIB_GANTI, em = S.user.EMAIL === '', adaEmail = S.user.EMAIL !== undefined, wajib = pin || em;
    $('vGanti').classList.remove('sembunyi'); $('gPesan').innerHTML = '';
    $('gJudul').textContent = !wajib ? 'Akun Saya' : pin ? (em ? 'Ganti PIN dan isi email' : 'Ganti PIN') : 'Isi email';
    $('gKet').textContent = (!wajib ? 'Ubah email atau PIN Anda. Kosongkan ketiga kotak PIN kalau PIN tidak diganti.' : 'Wajib diisi sebelum melanjutkan.') +
      (wajib && !pin ? '' : ' PIN minimal 6 karakter dan tidak mudah ditebak.') + (adaEmail ? ' Gunakan email kantor atau dinas; Gmail dan Yahoo boleh. Email dipakai untuk pemberitahuan resmi dari BPKAD dan untuk Lupa PIN; boleh lebih dari satu, pisahkan dengan koma.' : '');
    document.querySelectorAll('.gPin').forEach(function (e) { e.style.display = wajib && !pin ? 'none' : ''; });
    $('gEmailKotak').style.display = adaEmail ? '' : 'none'; $('gEmail').value = S.user.EMAIL || '';
    $('gBatal').textContent = wajib ? 'Keluar' : 'Kembali';
    ['gLama','gBaru','gUlang'].forEach(function (i) { $(i).value = ''; $(i).disabled = wajib && !pin; });
  }
  // Cadangan database: satu kali sehari, di latar belakang. Gagal di sini tidak mengganggu pekerjaan; hasilnya terlihat di menu Pengaturan.
  function cadanganHarian() {
    if (S.cadangan || S.user.LIHAT || isBpjs()) return; S.cadangan = true;
    api('cadangan', {}).catch(function (e) { console.warn('cadangan', e.message); });
  }
  function kartuCadangan() {
    api('cadangan', { daftar:true }).then(function (j) {
      var f = j.files, hari = new Date(Date.now() + 288e5).toISOString().slice(0, 10), basi = !f.length || (new Date(hari) - new Date(f[0].waktu.slice(0, 10))) / 864e5 > 3;
      $('aCad').innerHTML = (f.length ? '<div class="' + (basi ? 'peringatan' : 'info') + '">Cadangan terakhir: <b>' + esc(f[0].waktu) + '</b> WITA (' + esc(f[0].jenis) + ').</div>' : '<div class="peringatan">Belum ada cadangan. Klik <b>Buat cadangan sekarang</b>.</div>') +
        (f.length ? '<div class="tabel"><table><thead><tr><th>Waktu (WITA)</th><th>Jenis</th><th></th></tr></thead><tbody>' + f.map(function (x) { return '<tr><td>' + esc(x.waktu) + '</td><td>' + esc(x.jenis) + '</td><td><a href="' + esc(x.url) + '" target="_blank" rel="noopener">Buka</a></td></tr>'; }).join('') + '</tbody></table></div>' : '') +
        '<p><a href="' + esc(j.url) + '" target="_blank" rel="noopener">Buka folder cadangan di Google Drive</a></p>';
    }).catch(function (e) { pesan($('aCad'), 'galat', /AKSI_TIDAK_DIKENAL/.test(e.message) ? 'Cadangan perlu Code.gs versi 2.5. Deploy versi baru dulu.' : 'Daftar cadangan tidak bisa dibaca: ' + esc(e.message)); });
  }
  /** Kartu yang jarang dipakai dilipat; judulnya diklik untuk membuka, dan pilihan terakhir diingat di komputer itu. */
  var LIPAT = { gaji:/^(Pemberitahuan ke SKPD|Tandai gaji yang tidak dibayarkan)/, tpp:/^(Unggah TPP satu file|Cek data gaji)/, admin:/^(Tambah \/ ubah|Akun Anggaran|Impor banyak|Peta Satker)/, atur:/^Cadangan/ };
  function bukaKartu(k, buka) { if (!k) return; k.classList.toggle('tutup', !buka); k.querySelector('h2').setAttribute('aria-expanded', buka ? 'true' : 'false'); }
  function rapikanKartu() {
    var re = LIPAT[S.tab]; if (!re || !isAdmin()) return;
    var ingat = {}; try { ingat = JSON.parse(localStorage.getItem('sipatuh_lipat') || '{}') || {}; } catch (e) {}
    Array.prototype.forEach.call(document.querySelectorAll('#isi > .kartu'), function (k) {
      var h = k.querySelector('h2'), nm = h ? h.textContent.trim() : ''; if (!h || !re.test(nm) || k.classList.contains('lipat')) return;
      var kunci = S.tab + '|' + nm.replace(/\d{4}/g, ''); k.classList.add('lipat'); h.tabIndex = 0; h.setAttribute('role', 'button'); bukaKartu(k, !!ingat[kunci] || window.BUKA_SEMUA === true);
      var ganti = function () { var b = k.classList.contains('tutup'); bukaKartu(k, b); ingat[kunci] = b; try { localStorage.setItem('sipatuh_lipat', JSON.stringify(ingat)); } catch (e) {} };
      h.onclick = ganti; h.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ganti(); } };
    });
  }
  new MutationObserver(rapikanKartu).observe($('isi'), { childList:true });
  /** SKPD yang sudah mengunggah tetapi belum klik Simpan diingatkan sebelum pindah halaman. */
  function bolehPindah() {
    if (S.tab === 'anggaran' && S.cekAnggaran && $('anHasil') && $('anHasil').innerHTML) { var x = []; try { x = S.cekAnggaran(); } catch (e) {} if (x.length && !confirm('Isian ' + x.join(' dan ') + ' BELUM disimpan. Tinggalkan halaman ini?')) return false; }
    if (!S.belumSimpan) return true; if (!confirm(S.belumSimpan + ' BELUM disimpan. Tinggalkan halaman ini?\n\nKlik Batal, lalu klik tombol Simpan.')) return false; S.belumSimpan = ''; return true; }
  window.addEventListener('beforeunload', function (e) { if (S.token && S.belumSimpan) { e.preventDefault(); e.returnValue = ''; } });
  function tampil() {
    ['vLogin','vGanti','vUtama'].forEach(function (v) { $(v).classList.add('sembunyi'); });
    if (!S.token) { $('vLogin').classList.remove('sembunyi'); return; }
    // Login pertama / PIN di-reset: wajib ganti PIN; email kosong: wajib isi email. EMAIL undefined = Code.gs lama, tidak dipaksa.
    if (S.user.WAJIB_GANTI || S.user.EMAIL === '' || S.akunSaya) { tampilAkun(); return; }
    $('vUtama').classList.remove('sembunyi');
    gambarLihat(); cadanganHarian();
    $('hUser').textContent = rapi(S.user.NAMA_SKPD); $('hInisial').textContent = String(S.user.NAMA_SKPD || '?').replace(/[^A-Z0-9 ]/gi, '').split(/\s+/).filter(Boolean).slice(0, 2).map(function (w) { return w[0]; }).join('').toUpperCase();
    $('hPeran').textContent = (isAnggaran() || isBpjs() ? '' : (isAdmin() ? 'Administrator' : 'Operator SKPD') + ' · ') + S.user.USERNAME;
    var menu = isAdmin()
      ? [['PEKERJAAN', [['dasbor','Dasbor'],['gaji','Gaji'],['tpp','Hitung TPP'],['rampung','Estimasi & Rampung'],['anggaran','Anggaran Gaji'],['realisasi','Realisasi Anggaran']]],
         ['DATA', [['pegawai','Pegawai'],['unduh','Unduh']]],
         ['ADMIN', [['laporan','Laporan TPP'],['bpjs4','BPJS'],['atur','Pengaturan'],['admin','Pengguna & SKPD']]]]
      : isBpjs() ? [['MENU BPJS', [['bagi','Data untuk BPJS']]]]
      : isAnggaran() ? [['MENU ANGGARAN', [['dasbor','Beranda'],['anggaran','Anggaran Gaji'],['realisasi','Realisasi Anggaran']]]]
      : [['MENU SKPD', [['dasbor','Beranda'],['gaji','Gaji'],['tpp','TPP Bulanan']]]]; // Anggaran Gaji lewat akun …_anggaran; menu lain khusus BPKAD
    var judul = {};
    $('tab').innerHTML = menu.map(function (g) { return '<div class="m-grup">' + g[0] + '</div>' + g[1].map(function (t) { judul[t[0]] = t[1];
      return '<button data-t="' + t[0] + '" class="' + (S.tab === t[0] ? 'aktif' : '') + '">' + ikon(t[0], 'm-ikon') + t[1] + '</button>'; }).join(''); }).join('');
    $('tab').querySelectorAll('button').forEach(function (b) { b.onclick = function () { if (!bolehPindah()) return; S.tab = b.dataset.t; document.body.classList.remove('menu-buka'); tampil(); }; });
    if (!judul[S.tab]) { S.tab = isBpjs() ? 'bagi' : 'dasbor'; if (isBpjs()) return tampil(); }
    $('tahun').parentNode.style.display = isBpjs() ? 'none' : '';
    $('judulHal').textContent = judul[S.tab]; $('aksiHal').innerHTML = '';
    tampilPemberitahuan();
    ({ dasbor:vDasbor, gaji:vGaji, tpp:vTpp, rampung:vRampung, pegawai:vPegawai, unduh:vUnduh, admin:vAdmin, laporan:vLaporan, bpjs4:vBpjs, atur:vAtur, anggaran:vAnggaran, realisasi:vRealisasi, bagi:vBagi })[S.tab]();
    tampilPanduan();
  }

  /* ---------- DASBOR ---------- */
  var IKON = { atur:'<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
    dasbor:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    gaji:'<rect x="2" y="5" width="20" height="15" rx="2"/><path d="M2 10h20M16 15h2"/>',
    tpp:'<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M8 6h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15h.01M8 18h8"/>',
    rampung:'<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M9 16l2 2 4-4"/>',
    pegawai:'<circle cx="9" cy="8" r="4"/><path d="M2 21v-1a6 6 0 0 1 12 0v1M16 4a4 4 0 0 1 0 8M22 21v-1a6 6 0 0 0-4-5.6"/>',
    unduh:'<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
    anggaran:'<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>',
    realisasi:'<path d="M3 21h18"/><rect x="5" y="11" width="4" height="7" rx="1"/><rect x="15" y="5" width="4" height="13" rx="1"/><path d="M10 4h4M10 8h2"/>',
    laporan:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h6"/>',
    bpjs4:'<path d="M12 21s-7-4.4-9.2-9A5.2 5.2 0 0 1 12 6.3 5.2 5.2 0 0 1 21.2 12C19 16.6 12 21 12 21z"/><path d="M12 10v5M9.5 12.5h5"/>',
    admin:'<path d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z"/><path d="M9 12l2 2 4-4"/>',
    centang:'<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>',
    uang:'<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>',
    struk:'<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2z"/><path d="M9 8h6M9 12h6"/>',
    persen:'<path d="M19 5L5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/>',
    awas:'<path d="M12 3l10 18H2z"/><path d="M12 10v4M12 17.5h.01"/>',
    segar:'<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>'
  };
  IKON.bagi = IKON.unduh;
  function ikon(n, k) { return '<svg viewBox="0 0 24 24" class="' + (k || 'ik') + '" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + (IKON[n] || '') + '</svg>'; }
  var SINGKAT = ['BPJS','DPRD','SDM','RSUD','BPBD','DPMPTSP','DPPKB','BPKAD','SKPD','TPP','HSU','PB','PK','SATPOLPP&PK','P3K','PNS','SD','SMP','TK','SDN'];
  function namaJenisTpp(k) { var x = JENIS_TPP.filter(function (z) { return z[0] === k; })[0]; return x ? x[1] : k; }
  function rapi(s) { if (!/\s/.test(String(s || '').trim())) return String(s || '').trim(); // singkatan satu kata (DISDIK, DP3A) tetap huruf besar
    return String(s || '').toLowerCase().replace(/[^\s,.()\-]+/g, function (w) { var U = w.toUpperCase(); if (SINGKAT.indexOf(U) >= 0) return U; if (['dan','di','ke'].indexOf(w) >= 0) return w; return w.charAt(0).toUpperCase() + w.slice(1); }).replace(/^./, function (c) { return c.toUpperCase(); }); }
  function rpR(n) { n = Number(n) || 0; var a = Math.abs(n), f = function (x, d) { return x.toLocaleString('id-ID', { maximumFractionDigits:d }); };
    if (a >= 1e9) return 'Rp ' + f(n / 1e9, 2) + ' M'; if (a >= 1e6) return 'Rp ' + f(n / 1e6, 1) + ' jt'; return 'Rp ' + rp(n); }
  function angka(n) { return (Number(n) || 0).toLocaleString('id-ID'); }
  /** Ringkasan per bulan (sama persis dengan ringkasTahun_ di Code.gs); dipakai bila Code.gs belum versi 2.6. */
  function ringkasTahun(gaji, tpp) {
    var B = {}, NIP = {}, m;
    for (m = 1; m <= 12; m++) { B[m] = {ada:false, peg:0, asn:{PNS:0, P3K:0, PEJABAT:0}, pphG:0, nilaiT:0, pphT:0, skpd:{}, sudah:{}, tppAsn:{PNS:0, P3K:0, PEJABAT:0}, punyaTpp:0, tanpaGaji:[], dua:[], jg:{}, jt:{}, nt:{}}; NIP[m] = {g:{}, t:{}, s:{}}; }
    var sk = function(b, n){ return b.skpd[n] || (b.skpd[n] = [0, 0]); };
    gaji.forEach(function(r){ var b = B[r[0]], n = NIP[r[0]]; if (!b) return; var x = Number(r[9]) || 0; b.pphG += x; sk(b, r[4])[0] += x; b.jg[r[1]] = (b.jg[r[1]] || 0) + 1;
      if (r[1] === 'INDUK') { b.ada = true; if (!n.g[r[2]]) { n.g[r[2]] = 1; b.peg++; b.asn[r[12]] = (b.asn[r[12]] || 0) + 1; } } });
    tpp.forEach(function(r){ var b = B[r[0]], n = NIP[r[0]]; if (!b) return; var x = Number(r[7]) || 0; b.ada = true; b.nilaiT += Number(r[5]) || 0; b.nt[r[4]] = (b.nt[r[4]] || 0) + (Number(r[5]) || 0); b.pphT += x; sk(b, r[4])[1] += x; if (r[1] !== 'TPP') { var jt = b.jt[r[1]] = b.jt[r[1]] || {}; jt[r[4]] = (jt[r[4]] || 0) + 1; }
      if (r[1] === 'TPP') { b.sudah[r[4]] = (b.sudah[r[4]] || 0) + 1; (n.s[r[2]] = n.s[r[2]] || {})[r[4]] = 1; if (!n.t[r[2]]) { n.t[r[2]] = [r[3], r[4]]; b.tppAsn[r[9]] = (b.tppAsn[r[9]] || 0) + 1; } } });
    for (m = 1; m <= 12; m++) { var b = B[m], n = NIP[m];
      Object.keys(n.t).forEach(function(k){ if (n.g[k]) b.punyaTpp++; else if (b.peg) b.tanpaGaji.push([k, n.t[k][0], n.t[k][1]]); });
      Object.keys(n.s).forEach(function(k){ var d = Object.keys(n.s[k]); if (d.length > 1) b.dua.push([k, n.t[k][0], d.join(' | ')]); }); }
    return B;
  }
  function ambilDasbor(paksa) {
    if (!paksa && S.dasbor && S.dasbor.tahun === S.tahun) return Promise.resolve(S.dasbor);
    var th = S.tahun, jadi = function (b, skpd, periode, batas) { S.dasbor = { tahun:th, batas:batas, bulan:b, skpd:skpd, periode:periode, waktu:new Date() }; return S.dasbor; };
    return api('dasbor', { tahun:th, segar:!!paksa }).then(function (j) { return jadi(j.bulan, j.skpd, j.periode, j.batas); }, function (e) {
      if (!/AKSI_TIDAK_DIKENAL|hanya untuk|Mode lihat/.test(e.message)) throw e;
      return Promise.all([api('getTahunan', { tahun:th }), api('daftarSkpd'), api('listPeriode', { tahun:th })]).then(function (x) { return jadi(ringkasTahun(x[0].gaji, x[0].tpp), x[1].skpd, x[2].periode); });
    });
  }
  function kpi(nada, ik, judul, nilai, ket, ekstra) {
    return '<div class="kpi n-' + nada + '"><div class="kpi-j">' + judul + '<i></i></div>' +
      '<div class="kpi-n">' + String(nilai).replace(/^Rp /, '<small class="rp">Rp</small>') + '</div><div class="kpi-k">' + ket + '</div>' + (ekstra || '') + '</div>';
  }
  function batang(label, nilai, maks, teks, nada, nilai2) {
    var p = maks ? Math.max(nilai ? 1 : 0, nilai / maks * 100) : 0, p2 = maks && nilai2 ? nilai2 / maks * 100 : 0;
    return '<div class="bt"><div class="bt-l" title="' + esc(label) + '">' + esc(label) + '</div><div class="bt-r"><span class="w-' + (nada || 'utama') + '" style="width:' + p.toFixed(1) + '%"></span>' +
      (p2 ? '<span class="w-emas" style="width:' + p2.toFixed(1) + '%"></span>' : '') + '</div><div class="bt-n">' + teks + '</div></div>';
  }
  function donat(bagian, tot) {
    var r = 50, k = 2 * Math.PI * r, mulai = 0, jml = bagian.reduce(function (a, b) { return a + b[1]; }, 0);
    var busur = jml ? bagian.filter(function (b) { return b[1]; }).map(function (b) { var pj = b[1] / jml * k, s = '<circle r="' + r + '" cx="70" cy="70" fill="none" stroke-width="14" class="d-' + b[2] + '" stroke-dasharray="' + Math.max(pj - 2, 0.5).toFixed(2) + ' ' + (k - Math.max(pj - 2, 0.5)).toFixed(2) + '" stroke-dashoffset="' + (-mulai).toFixed(2) + '" transform="rotate(-90 70 70)"/>'; mulai += pj; return s; }).join('') : '';
    return '<svg viewBox="0 0 140 140" class="donat" role="img" aria-label="Komposisi jenis ASN"><circle r="' + r + '" cx="70" cy="70" fill="none" stroke-width="14" class="d-latar"/>' + busur + '<text x="70" y="72" class="d-angka">' + angka(tot) + '</text><text x="70" y="90" class="d-ket">pegawai</text></svg>';
  }
  function tren(data, bulanPilih) {
    var maks = Math.max.apply(null, data.map(function (d) { return Math.max(d[0], d[1]); }).concat([1]));
    var hp = window.innerWidth < 720, W = hp ? 360 : 680, Hh = hp ? 230 : 330, kiri = hp ? 48 : 56, bawah = 28, atas = 10, lebar = (W - kiri - 6) / 12, tinggi = Hh - bawah - atas, g = '';
    for (var i = 0; i <= 4; i++) { var y = atas + tinggi * (1 - i / 4); g += '<line x1="' + kiri + '" x2="' + W + '" y1="' + y + '" y2="' + y + '" class="t-grid"/><text x="' + (kiri - 8) + '" y="' + (y + 4) + '" class="t-sumbu" text-anchor="end">' + (i ? rpR(maks * i / 4).replace('Rp ', '') : '0') + '</text>'; }
    data.forEach(function (d, m) {
      var tengah = kiri + m * lebar + lebar / 2, bw = Math.min(14, lebar * 0.3);
      if (m + 1 === bulanPilih) g += '<rect x="' + (kiri + m * lebar + 2).toFixed(1) + '" y="' + atas + '" width="' + (lebar - 4).toFixed(1) + '" height="' + tinggi + '" rx="6" class="t-sorot"/>';
      [[d[0], 't-g', -bw - 1, 'PPh gaji'], [d[1], 't-t', 1, 'PPh TPP']].forEach(function (z) { var h = z[0] / maks * tinggi;
        g += '<rect x="' + (tengah + z[2]).toFixed(1) + '" y="' + (atas + tinggi - h).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + h.toFixed(1) + '" rx="3" class="' + z[1] + '"><title>' + BULAN[m + 1] + ' · ' + z[3] + ' ' + rpR(z[0]) + '</title></rect>'; });
      g += '<text x="' + tengah.toFixed(1) + '" y="' + (Hh - 8) + '" class="t-sumbu' + (m + 1 === bulanPilih ? ' t-aktif' : '') + '" text-anchor="middle">' + BULAN[m + 1].slice(0, 3) + '</text>';
    });
    return '<svg viewBox="0 0 ' + W + ' ' + Hh + '" class="tren" role="img" aria-label="PPh gaji dan PPh TPP per bulan">' + g + '</svg>';
  }
  function legenda() { return '<div class="legenda"><span><i class="w-utama"></i>PPh gaji</span><span><i class="w-emas"></i>PPh TPP</span></div>'; }
  function tglPanjang(s) { var p = String(s).split('-'); return Number(p[2]) + ' ' + BULAN[Number(p[1])] + ' ' + p[0]; }
  /** Keterangan batas unggah TPP satu bulan: {tgl, sisa (hari, minus = lewat), teks}; null bila BPKAD belum menetapkan. */
  function batasTpp(B, m) {
    var t = B && B.tgl && B.tgl[m]; if (!t) return null;
    var h = function (s) { var p = String(s).split('-'); return Date.UTC(+p[0], +p[1] - 1, +p[2]) / 864e5; }, sisa = h(t) - h(B.hariIni);
    return { tgl:t, sisa:sisa, teks:'Batas unggah TPP ' + BULAN[m] + ': <b>' + tglPanjang(t) + '</b>, ' + (sisa > 0 ? 'sisa ' + sisa + ' hari' : sisa === 0 ? 'hari ini' : 'sudah lewat ' + (-sisa) + ' hari') };
  }
  function vDasbor() {
    $('isi').innerHTML = '<div class="memuat"><span class="putar"></span>Memuat data tahun ' + S.tahun + '…</div>';
    ambilDasbor(false).then(gambarDasbor).catch(function (e) { pesan($('isi'), 'galat', esc(e.message)); });
  }
  function gambarDasbor(D) {
    var admin = isAdmin(), adaBulan = {}; for (var a0 = 1; a0 <= 12; a0++) if (D.bulan[a0].ada) adaBulan[a0] = 1;
    var akhir = Math.max.apply(null, Object.keys(adaBulan).map(Number).concat([0]));
    var m = S.bulanDasbor || akhir || (new Date().getMonth() + 1), R = D.bulan[m];
    var asn = R.asn, pphG = R.pphG, perSkpd = R.skpd, nilaiT = R.nilaiT, pphT = R.pphT, sudah = R.sudah, tppAsn = R.tppAsn;
    var jmlPeg = R.peg, adaInduk = jmlPeg > 0, tanpaGaji = R.tanpaGaji, duaSkpd = R.dua, punyaTpp = R.punyaTpp;
    if (!admin && R.nt) { nilaiT = R.nt[S.user.NAMA_SKPD] || 0; pphT = (perSkpd[S.user.NAMA_SKPD] || [0, 0])[1]; } // tanpa TPP pegawai pindahan yang dibayar SKPD lain
    var daftar = admin ? D.skpd : [S.user.NAMA_SKPD];
    var belum = daftar.filter(function (s) { return !sudah[s]; });
    var jmlSudah = daftar.length - belum.length, persen = Math.round(jmlSudah / (daftar.length || 1) * 100);
    var cek = tanpaGaji.length + duaSkpd.length;
    var bt = batasTpp(D.batas, m), telat = bt && bt.sisa < 0;
    // kepala halaman
    var bOpsi = []; for (var b = 1; b <= 12; b++) bOpsi.push([b, BULAN[b] + (adaBulan[b] ? '' : ' · kosong')]);
    $('aksiHal').innerHTML = '<span class="stempel">Diperbarui ' + D.waktu.toLocaleTimeString('id-ID', { hour:'2-digit', minute:'2-digit' }) + '</span>' +
      '<label class="sebaris"><span class="lbl">Bulan</span><select id="dBulan">' + opsi(bOpsi, m) + '</select></label>' +
      '<button class="ke2 tombol-ik" id="dSegar" title="Ambil data terbaru">' + ikon('segar') + 'Segarkan</button>';
    $('dBulan').onchange = function () { S.bulanDasbor = Number(this.value); gambarDasbor(D); };
    $('dSegar').onclick = function () { jalan('Mengambil data terbaru…', ambilDasbor(true)).then(gambarDasbor); };
    var h = '<div class="sapa"><div><h2>Ringkasan ' + BULAN[m] + ' ' + S.tahun + '</h2><p>' + (admin ? 'Seluruh SKPD Kabupaten Hulu Sungai Utara' : esc(rapi(S.user.NAMA_SKPD))) + '</p></div></div>';
    // SKPD: yang harus dikerjakan paling atas
    if (!admin && !isAnggaran()) {
      var saya = S.user.NAMA_SKPD, lalu = []; for (var bl = 1; bl < m; bl++) if (D.bulan[bl].peg && !D.bulan[bl].sudah[saya]) lalu.push(bl);
      var sd = sudah[saya];
      h += '<div class="tugas ' + (sd ? 'beres' : telat ? 'telat' : 'tunggu') + '"><div class="tugas-ik">' + ikon(sd ? 'centang' : 'awas') + '</div><div class="tugas-isi"><small>TPP ' + BULAN[m] + ' ' + S.tahun + '</small><b>' + (sd ? 'Sudah tersimpan' : telat ? 'Terlambat, belum diunggah' : 'Belum diunggah') + '</b><p>' +
        (sd ? angka(sd) + ' pegawai. Tinggal unduh file lengkap untuk SIPD dan tanda terima bila belum.' : (bt ? bt.teks + '.' : 'Unduh template, isi, unggah, lalu simpan.')) + '</p></div>' +
        '<button id="dKeTpp" data-b="' + m + '"' + (sd ? ' class="ke2"' : '') + '>' + (sd ? 'Buka TPP ' + BULAN[m] : 'Unggah TPP ' + BULAN[m]) + '</button></div>';
      if (lalu.length) h += '<div class="peringatan">Bulan sebelumnya yang belum diunggah: ' + lalu.map(function (x) { return '<a href="#" class="dLalu" data-b="' + x + '"><b>' + BULAN[x] + '</b></a>'; }).join(', ') + '.</div>';
    }
    // kartu angka
    var prog = '<div class="kpi-p"><span style="width:' + persen + '%"></span></div>';
    h += '<div class="kpi-baris' + (admin ? '' : ' empat') + '">' +
      kpi('utama', 'pegawai', 'Pegawai digaji', angka(jmlPeg), adaInduk ? 'PNS ' + angka(asn.PNS) + ' · P3K ' + angka(asn.P3K) : 'Gaji induk belum diunggah') +
      (admin ? kpi('baik', 'centang', 'SKPD sudah unggah TPP', jmlSudah + '<small> / ' + daftar.length + '</small>', belum.length ? belum.length + ' SKPD belum unggah' : 'Semua SKPD sudah unggah', prog)
             : '') +
      kpi('biru', 'uang', 'Nilai TPP', rpR(nilaiT), 'Sebelum pajak') +
      kpi('ungu', 'struk', 'PPh gaji', rpR(pphG), 'Dari data gaji') +
      kpi('oranye', 'persen', 'PPh TPP', rpR(pphT), 'Total PPh ' + rpR(pphG + pphT)) +
      (admin ? kpi(cek ? 'bahaya' : 'utama', 'awas', 'Perlu dicek', angka(cek), cek ? 'Tanpa gaji ' + angka(tanpaGaji.length) + ' · ganda ' + angka(duaSkpd.length) : 'Tidak ada temuan') : '') + '</div>';
    // pemberitahuan
    if (admin && bt && !belum.length) h += '<div class="sukses" style="margin-bottom:16px">' + 'Semua SKPD sudah mengunggah TPP ' + BULAN[m] + '. Batasnya ' + tglPanjang(bt.tgl) + '.</div>';
    if (admin && belum.length) h += '<div class="seru ' + (telat ? 'bahaya' : 'waspada') + '"><div class="seru-ik">' + ikon('awas') + '</div><div class="seru-isi"><div class="seru-j"><b>' + belum.length + ' SKPD belum mengunggah TPP ' + BULAN[m] + '</b><button class="ke2 kecil" id="dBelum">' + ikon('unduh') + 'Unduh daftar</button>' + (D.batas ? '<button class="ke2 kecil" id="dIngat">Kirim email pengingat</button>' : '') + '</div>' + (bt ? '<p>' + bt.teks + '.</p>' : '') +
      '<ul class="daftar-skpd">' + belum.map(function (s) { return '<li>' + esc(rapi(s)) + '</li>'; }).join('') + '</ul></div></div>';
    if (cek) h += '<div class="seru bahaya"><div class="seru-ik">' + ikon('awas') + '</div><div class="seru-isi"><div class="seru-j"><b>' + angka(cek) + ' data TPP perlu dicek</b><button class="ke2 kecil" id="dCek">' + ikon('unduh') + 'Unduh daftar</button></div><p>' +
      (tanpaGaji.length ? angka(tanpaGaji.length) + ' NIP ada di TPP tetapi tidak ada di gaji induk. ' : '') + (duaSkpd.length ? angka(duaSkpd.length) + ' NIP diunggah oleh lebih dari 1 SKPD.' : '') + '</p></div></div>';
    // baris 1: tren + jenis ASN
    var dt = []; for (var q = 1; q <= 12; q++) dt.push([D.bulan[q].pphG, !admin && D.bulan[q].nt ? (D.bulan[q].skpd[S.user.NAMA_SKPD] || [0, 0])[1] : D.bulan[q].pphT]);
    var totTh = dt.reduce(function (a, d) { return a + d[0] + d[1]; }, 0);
    var grafik = '<div class="panel-baris"><div class="panel"><div class="panel-k"><div><h3>PPh per bulan</h3><p>Tahun ' + S.tahun + ' · total ' + rpR(totTh) + '</p></div>' + legenda() + '</div><div class="panel-isi">' + tren(dt, m) + '</div></div>' +
      '<div class="panel"><div class="panel-k"><div><h3>Jenis ASN</h3><p>Pegawai digaji ' + BULAN[m] + '</p></div></div><div class="panel-isi donat-baris">' + donat([['PNS', asn.PNS, 'pns'], ['P3K', asn.P3K, 'p3k']].concat(lihatPejabat() ? [['Pejabat', asn.PEJABAT || 0, 'pjb']] : []), jmlPeg) +
      '<table class="d-tabel"><thead><tr><th></th><th>Digaji</th><th>Ada TPP</th></tr></thead><tbody>' + [['PNS', asn.PNS, tppAsn.PNS, 'pns'], ['P3K', asn.P3K, tppAsn.P3K, 'p3k']].concat(lihatPejabat() ? [['Pejabat', asn.PEJABAT || 0, tppAsn.PEJABAT || 0, 'pjb']] : []).map(function (x) {
        return '<tr><td><i class="d-' + x[3] + '"></i>' + x[0] + '</td><td>' + angka(x[1]) + '</td><td>' + angka(x[2]) + '</td></tr>'; }).join('') + '</tbody></table></div></div></div>';
    if (admin) h += grafik;
    // baris 2: per SKPD + kelengkapan
    var urut = Object.keys(perSkpd).map(function (s) { return [s, perSkpd[s][0], perSkpd[s][1]]; }).sort(function (a, b) { return (b[1] + b[2]) - (a[1] + a[2]); }).slice(0, 8);
    var mk = urut.length ? urut[0][1] + urut[0][2] : 1;
    if (admin) h += '<div class="panel"><div class="panel-k"><div><h3>PPh per SKPD</h3><p>8 terbesar · ' + BULAN[m] + '</p></div>' + legenda() + '</div><div class="panel-isi">' +
      (urut.length ? urut.map(function (u) { return batang(rapi(u[0]), u[1], mk, rpR(u[1] + u[2]), 'utama', u[2]); }).join('') : '<p class="kosong">Belum ada data bulan ini.</p>') + '</div></div>';
    // data tersimpan
    var p = D.periode, sel = function (jd, b, js) {
      if (!admin && D.bulan[b].jg) { var q = D.bulan[b], n = jd === 'GAJI' ? q.jg[js] : js === 'TPP' ? q.sudah[S.user.NAMA_SKPD] : (q.jt[js] || {})[S.user.NAMA_SKPD]; return n ? '<span class="ok">' + rp(n) + '</span>' : '<span class="tidak">–</span>'; } // SKPD hanya melihat jumlahnya sendiri
      var x = p.filter(function (z) { return z.JENIS_DATA === jd && Number(z.BULAN) === b && z.JENIS === js; })[0]; return x ? '<span class="ok">' + rp(x.JUMLAH_BARIS) + '</span>' : '<span class="tidak">–</span>'; };
    var baris = [['GAJI','INDUK','Gaji induk'],['GAJI','G13','Gaji ke-13'],['GAJI','THR','THR'],['GAJI','TERUSAN','Gaji terusan'],['GAJI','SUSULAN','Gaji susulan'],['GAJI','RAPEL','Rapel / kekurangan gaji'],['TPP','TPP','TPP bulanan'],['TPP','TPP13','TPP ke-13'],['TPP','THRTPP','THR TPP'],['TPP','RAPELTPP','Rapel TPP']];
    var g = '<div class="tabel"><table class="grid12"><thead><tr><th style="text-align:left">Data</th>'; for (var c = 1; c <= 12; c++) g += '<th>' + BULAN[c].slice(0, 3) + '</th>';
    g += '</tr></thead><tbody>' + baris.map(function (x) { var isi = ''; for (var c = 1; c <= 12; c++) isi += sel(x[0], c, x[1]); if (!admin && isi.indexOf('class="ok"') < 0) return ''; var tr = '<tr><td style="text-align:left">' + x[2] + '</td>'; for (c = 1; c <= 12; c++) tr += '<td>' + sel(x[0], c, x[1]) + '</td>'; return tr + '</tr>'; }).join('') + '</tbody></table></div>';
    h += '<div class="panel"><div class="panel-k"><div><h3>Data tersimpan per bulan</h3><p>' + (admin ? 'Angka = jumlah baris pegawai yang tersimpan, seluruh SKPD' : 'Angka = jumlah pegawai ' + esc(rapi(S.user.NAMA_SKPD)) + ' yang tersimpan') + '</p></div></div><div class="panel-isi">' + g + '</div></div>';
    if (!admin) h += grafik.slice(grafik.indexOf('<div class="panel">'), grafik.indexOf('<div class="panel">', 30)); // Jenis ASN sudah ada di angka Pegawai digaji
    $('isi').innerHTML = h;
    if ($('dBelum')) $('dBelum').onclick = function () { unduhXlsx('SKPD_Belum_Unggah_TPP_' + S.tahun + '_' + ('0' + m).slice(-2) + '.xlsx', [{ nama:'BELUM', data:[['NO','SKPD']].concat(belum.map(function (s, i) { return [i + 1, s]; })), lebar:[5,50] }]); };
    if ($('dIngat')) $('dIngat').onclick = function () {
      jalan('Memeriksa alamat email…', api('ingatkan', { tahun:S.tahun, bulan:m, cek:true })).then(function (j) {
        if (!j.adaEmail) return alert('Tidak ada yang bisa dikirimi. ' + j.belum + ' SKPD belum unggah, tetapi belum ada yang mengisi email.');
        if (!confirm('Kirim email pengingat TPP ' + BULAN[m] + ' ' + S.tahun + ' ke ' + j.adaEmail + ' SKPD sekarang?' + (j.tanpaEmail.length ? '\n\nTidak bisa dikirimi karena belum mengisi email (' + j.tanpaEmail.length + '): ' + j.tanpaEmail.join(', ') : ''))) return;
        return jalan('Mengirim email…', api('ingatkan', { tahun:S.tahun, bulan:m })).then(function (h) { alert('Terkirim ke ' + h.terkirim.length + ' SKPD.' + (h.gagal.length ? '\nGagal: ' + h.gagal.join(', ') : '')); });
      }).catch(function () {});
    };
    var keTpp = function (e) { if (e) e.preventDefault(); S.tppBulan = Number(this.dataset.b); S.tab = 'tpp'; tampil(); window.scrollTo(0, 0); };
    if ($('dKeTpp')) $('dKeTpp').onclick = keTpp;
    Array.prototype.forEach.call(document.querySelectorAll('.dLalu'), function (x) { x.onclick = keTpp; });
    if ($('dCek')) $('dCek').onclick = function () {
      var d = [['NO','MASALAH','NIP','NAMA','SKPD']];
      tanpaGaji.forEach(function (n) { d.push([d.length, 'Ada di TPP, tidak ada di gaji induk', n[0], n[1], n[2]]); });
      duaSkpd.forEach(function (n) { d.push([d.length, 'NIP diunggah lebih dari 1 SKPD', n[0], n[1], n[2]]); });
      unduhXlsx('TPP_Perlu_Dicek_' + S.tahun + '_' + ('0' + m).slice(-2) + '.xlsx', [{ nama:'CEK', data:d, lebar:[5,36,22,32,50] }]);
    };
  }

  /* ---------- REKAP BERSIH (format SIMGAJI) ---------- */
  // Kode & nama SKPD versi SIMGAJI (KDSKPD/NMSKPD), dari rekap Desember 2026. Satker baru: ditebak dari awal namanya.
  var KD_NAMA = {"001": "SEKERTARIAT DPRD   HSU", "002": "KEPALA DAERAH/ BUPATI     HSU", "003": "SEKERTARIAT KANTOR BUPATI      HSU", "004": "KTR CAMAT AMUNTAI SELATAN", "005": "KTR CAMAT AMUNTAI UTARA", "006": "KTR CAMAT AMUNTAI TENGAH", "007": "KTR CAMAT SUNGAI PANDAN", "008": "KTR CAMAT BANJANG", "009": "KTR CAMAT DANAU PANGGANG", "010": "KTR CAMAT BABIRIK", "011": "DINAS PERUMAHAN, KAWASAN PEMUKIMAN & LINGKUNGAN HIDUP", "012": "D I N A S  S O S I A L", "013": "DINAS KOMUNIKASI, INFORMATIKA DAN PERSANDIAN", "014": "BADAN PENANGULANGAN BENCANA DAERAH", "015": "BADAN PENGELOLAAN KEUANGAN DAN ASET DAERAH", "016": "BADAN PENDAPATAN DAERAH", "017": "INSPEKTORAT", "018": "BADAN PERENCANAAN PEMBANGUNAN, RISET DAN INOVASI DAERAH", "019": "DINAS PERPUSTAKAAN DAN KEARSIPAN", "020": "DINAS PEMBERDAYAAN MASYARAKAT DAN DESA", "021": "DINAS KEPENDUDUKAN DAN PENCATATAN SIPIL", "022": "BADAN KEPEGAWAIAN DAN PENGEMBANGAN SDM", "023": "DINAS PEKERJAAN UMUM DAN PENATAAN RUANG", "025": "DINAS PERHUBUNGAN", "026": "DINAS KESEHATAN", "027": "RSUD PEMBALAH BATUNG", "028": "DINAS PENDIDIKAN DAN KEBUDAYAAN", "029": "PENYELENGARAAN  TAMAN KANAK-KANAK", "030": "PENYELENGGARAAN GURU-GURU SD NEGERI", "031": "DINAS PERTANIAN", "032": "DINAS KEPEMUDAAN, OLAHRAGA DAN PARIWISATA", "033": "DINAS PERIKANAN", "034": "DINAS KOPERASI, USAHA KECIL MENENGAH, PERINDUSTRIAN DAN PERDAGANGAN", "035": "DINAS KETAHANAN PANGAN", "036": "SATUAN POLISI PAMONG PRAJA DAN PEMADAM KEBAKARAN", "038": "DINAS PEMBERDAYAAN PEREMPUAN DAN PERLINDUNGAN ANAK", "039": "DINAS PENANAMAN MODAL DAN PELAYANAN TERPADU SATU PINTU", "040": "KTR CAMAT HAUR GADING", "041": "KTR CAMAT SUNGAI TABUKAN", "042": "KTR CAMAT PAMINGGIR", "052": "BADAN KESATUAN BANGSA DAN POLITIK", "053": "DINAS PENGENDALIAN PENDUDUK DAN KELUARGA BERENCANA", "054": "PENYELENGGARA GURU SLTP"};
  var KD_SATKER = {"BADAN KEPEGAWAIAN DAN PENGEMBANGAN SDM": "022", "BADAN KESATUAN BANGSA DAN POLITIK": "052", "BADAN PENANGGULANGAN BENCANA DAERAH": "014", "BADAN PENDAPATAN DAERAH": "016", "BADAN PENGELOLAAN KEUANGAN DAN ASET DAERAH": "015", "BADAN PERENCANAAN PEMBANGUNAN, RISET DAN INOVASI DAERAH": "018", "BAGIAN HUKUM": "003", "BAGIAN KESEJAHTERAAN RAKYAT": "003", "BAGIAN ORGANISASI": "003", "BAGIAN PEMBANGUNAN": "003", "BAGIAN PENGADAAN BARANG DAN JASA": "003", "BAGIAN PEREKONOMIAN DAN SUMBER DAYA ALAM": "003", "BAGIAN TATA HUMAS & PROTOKOL": "003", "BAGIAN TATA PEMERINTAHAN": "003", "BAGIAN UMUM": "003", "DINAS KEPEMUDAAN, OLAH RAGA DAN PARIWISATA": "032", "DINAS KEPENDUDUKAN DAN PENCATATAN SIPIL": "021", "DINAS KESEHATAN": "026", "DINAS KETAHANAN PANGAN": "035", "DINAS KOMUNIKASI , INFORMATIKA DAN PERSANDIAN": "013", "DINAS KOPERASI, USAHA KECIL MENENGAH, PERINDUSTRIAN DAN PERDAGANGAN": "034", "DINAS PEKERJAAN UMUM DAN PENATAAN RUANG": "023", "DINAS PEMBERDAYAAN MASYARAKAT DAN DESA": "020", "DINAS PEMBERDAYAAN PEREMPUAN DAN PERLINDUNGAN ANAK": "038", "DINAS PENANAMAN MODAL, PELAYANAN TERPADU SATU PINTU": "039", "DINAS PENDIDIKAN": "028", "DINAS PENDIDIKAN DAN KEBUDAYAAN": "028", "DINAS PENGENDALIAN PENDUDUK DAN KELUARGA BERENCANA": "053", "DINAS PERHUBUNGAN": "025", "DINAS PERIKANAN": "033", "DINAS PERPUSTAKAAN DAN KEARSIPAN": "019", "DINAS PERTANIAN": "031", "DINAS PERUMAHAN, KAWASAN PEMUKIMAN DAN LINGKUNGAI HIDUP": "011", "DINAS SOSIAL": "012", "INSPEKTORAT": "017", "KELURAHAN ANTASARI": "006", "KELURAHAN KEBUN SARI": "006", "KELURAHAN MURUNG SARI": "006", "KELURAHAN PALIWARA": "006", "KELURAHAN SUNGAI MALANG": "006", "KEPALA DAERAH": "002", "KTR CAMAT BANJANG": "008", "KTR CAMAT DANAU PANGGANG": "009", "KTR CAMAT HAUR GADING": "040", "KTR CAMAT PAMINGGIR": "042", "KTR CAMAT SUNGAI PANDAN": "007", "KTR CAMAT SUNGAI TABUKAN": "041", "KTR.CAMAT AMUNTAI SELATAN": "004", "KTR.CAMAT AMUNTAI TENGAH": "006", "KTR.CAMAT AMUNTAI UTARA": "005", "KTR.CAMAT BABIRIK": "010", "PUSKESMAS ALABIO": "026", "PUSKESMAS AMUNTAI SELATAN": "026", "PUSKESMAS BABIRIK": "026", "PUSKESMAS BANJANG": "026", "PUSKESMAS DANAU PANGGANG": "026", "PUSKESMAS GUNTUNG": "026", "PUSKESMAS HAUR GADING": "026", "PUSKESMAS PAMINGGIR": "026", "PUSKESMAS PASAR SABTU": "026", "PUSKESMAS SAPALA": "026", "PUSKESMAS SUNGAI KARIAS": "026", "PUSKESMAS SUNGAI MALANG": "026", "PUSKESMAS SUNGAI TURAK": "026", "RSUD PEMBALAH BATUNG": "027", "SATUAN POLISI PAMONG PRAJA DAN PEMADAM KEBAKARAN": "036", "SDN AMBAHAI 1 (DANAU PANGGANG)": "030", "SDN ANTASARI 1 ( AMUNTAI II )": "030", "SDN ANTASARI 2 ( AMUNTAI II )": "030", "SDN BABIRIK HILIR 2 (DANAU PANGGANG)": "030", "SDN BABIRIK HILIR 3 (DANAU PANGGANG)": "030", "SDN BABIRIK HULU (DANAU PANGGANG)": "030", "SDN BANJANG 1 ( AMUNTAI II )": "030", "SDN BANJANG 2 ( AMUNTAI II )": "030", "SDN BANUA HANYAR 1 (SUNGAI PANDAN)": "030", "SDN BANUA HANYAR 2 (SUNGAI PANDAN)": "030", "SDN BANYU HIRANG ( WILAYAH AMUNTAI I )": "030", "SDN BANYU TAJUN DALAM (SUNGAI PANDAN)": "030", "SDN BANYU TAJUN PANGKALAN (SUNGAI PANDAN)": "030", "SDN BARARAWA (DANAU PANGGANG)": "030", "SDN BARU (DANAU PANGGANG)": "030", "SDN BARUH TABING ( AMUNTAI II )": "030", "SDN BAYUR ( WILAYAH AMUNTAI I )": "030", "SDN BERINGIN ( AMUNTAI II )": "030", "SDN BITIN (DANAU PANGGANG)": "030", "SDN CAKRU ( AMUNTAI II )": "030", "SDN CANGKERING ( WILAYAH AMUNTAI I )": "030", "SDN DANAU CERMIN ( AMUNTAI II )": "030", "SDN DANAU PANGGANG (DANAU PANGGANG)": "030", "SDN DANAU TERATE ( AMUNTAI II )": "030", "SDN DARUSSALAM (DANAU PANGGANG)": "030", "SDN GARUNGGANG ( AMUNTAI II )": "030", "SDN GELAGAH HULU (SUNGAI PANDAN)": "030", "SDN GUNTUNG ( AMUNTAI II )": "030", "SDN HAMBUKU HILIR (DANAU PANGGANG)": "030", "SDN HAMBUKU LIMA (DANAU PANGGANG)": "030", "SDN HAMBUKU PASAR (SUNGAI PANDAN)": "030", "SDN HAMBUKU RAYA (SUNGAI PANDAN)": "030", "SDN HARUSAN ( WILAYAH AMUNTAI I )": "030", "SDN HAUR GADING ( WILAYAH AMUNTAI I )": "030", "SDN ILIR MESJID ( WILAYAH AMUNTAI I )": "030", "SDN JALAN LURUS (SUNGAI PANDAN)": "030", "SDN JUMBA 1 ( WILAYAH AMUNTAI I )": "030", "SDN JUMBA 2 ( WILAYAH AMUNTAI I )": "030", "SDN KALUDAN KECIL ( AMUNTAI II )": "030", "SDN KALUDAN LUAR ( AMUNTAI II )": "030", "SDN KALUMPANG 1 (DANAU PANGGANG)": "030", "SDN KALUMPANG 2 (DANAU PANGGANG)": "030", "SDN KALUMPANG LUAR (DANAU PANGGANG)": "030", "SDN KAMAYAHAN ( AMUNTAI II )": "030", "SDN KAYAKAH ( WILAYAH AMUNTAI I )": "030", "SDN KEBUN SARI 1 ( AMUNTAI II )": "030", "SDN KEBUN SARI 2 ( AMUNTAI II )": "030", "SDN KERAMAT (WILAYAH AMUNTAI I)": "030", "SDN KOTA RADEN HILIR ( AMUNTAI II )": "030", "SDN KOTA RADEN HL.1 ( AMUNTAI II )": "030", "SDN KOTA RADEN HULU 2 ( AMUNTAI II )": "030", "SDN KOTA RAJA ( WILAYAH AMUNTAI I )": "030", "SDN LONGKONG (DANAU PANGGANG)": "030", "SDN MANARAP (DANAU PANGGANG)": "030", "SDN MANARAP HULU (DANAU PANGGANG)": "030", "SDN MUARA BARUH (WILAYAH AMUNTAI I )": "030", "SDN MUARA TAPUS ( AMUNTAI II )": "030", "SDN MURUNG ASAM (SUNGAI PANDAN)": "030", "SDN MURUNG KARANGAN ( AMUNTAI II )": "030", "SDN MURUNG KUPANG (DANAU PANGGANG)": "030", "SDN MURUNG PADANG ( AMUNTAI II )": "030", "SDN MURUNG PANGGANG ( WILAYAH AMUNTAI I )": "030", "SDN MURUNG PANTI (DANAU PANGGANG)": "030", "SDN MURUNG PANTI HILIR (DANAU PANGGANG)": "030", "SDN MURUNG SARI 1 ( AMUNTAI II )": "030", "SDN MURUNG SARI 2 ( AMUNTAI II )": "030", "SDN MURUNG SARI 4 ( AMUNTAI II )": "030", "SDN MURUNG SARI 5 ( AMUNTAI II )": "030", "SDN NELAYAN (SUNGAI PANDAN)": "030", "SDN PADANG BASAR ( AMUNTAI II )": "030", "SDN PADANG BASAR HULU ( AMUNTAI II )": "030", "SDN PADANG LUAR ( AMUNTAI II )": "030", "SDN PADANG TANGGUL ( WILAYAH AMUNTAI I )": "030", "SDN PAJUKUNGAN HULU 1 (DANAU PANGGANG)": "030", "SDN PAKACANGAN ( AMUNTAI II )": "030", "SDN PAL BATU (DANAU PANGGANG)": "030", "SDN PALAMPITAN 1 ( WILAYAH AMUNTAI I )": "030", "SDN PALAMPITAN HILIR ( WILAYAH AMUNTAI I )": "030", "SDN PALIMBANGAN ( WILAYAH AMUNTAI I )": "030", "SDN PALIMBANGAN GUSTI 2 ( WILAYAH AMUNTAI I )": "030", "SDN PALIMBANGAN GUSTI I ( WILAYAH AMUNTAI I )": "030", "SDN PALIWARA 1 ( WILAYAH AMUNTAI I )": "030", "SDN PALIWARA 2 ( WILAYAH AMUNTAI I )": "030", "SDN PALIWARA 3 ( WILAYAH AMUNTAI I )": "030", "SDN PAMINGGIR (DANAU PANGGANG)": "030", "SDN PAMINGGIR SEBERANG (DANAU PANGGANG)": "030", "SDN PANANGIAN ( AMUNTAI II )": "030", "SDN PANANGKALAAN HULU ( WILAYAH AMUNTAI I )": "030", "SDN PANAWAKAN ( WILAYAH AMUNTAI I )": "030", "SDN PANDAMAAN 1 (DANAU PANGGANG)": "030", "SDN PANDAMAAN 2 (DANAU PANGGANG)": "030", "SDN PANDAMAAN 3 (DANAU PANGGANG)": "030", "SDN PANDAWANAN ( AMUNTAI II )": "030", "SDN PANDULANGAN ( AMUNTAI II )": "030", "SDN PANGKALAN SARI (SUNGAI PANDAN)": "030", "SDN PANYIURAN 2 ( WILAYAH AMUNTAI I )": "030", "SDN PARARAIN (DANAU PANGGANG)": "030", "SDN PARUPUKAN (DANAU PANGGANG)": "030", "SDN PASAR SABTU (SUNGAI PANDAN)": "030", "SDN PASAR SENIN 1 ( AMUNTAI II )": "030", "SDN PASAR SENIN 2 ( AMUNTAI II )": "030", "SDN PATARIKAN ( AMUNTAI II )": "030", "SDN PAWALUTAN ( AMUNTAI II )": "030", "SDN PAWALUTAN TRANSMIGRASI ( AMUNTAI II )": "030", "SDN PEKAPURAN 1 (WILAYAH AMUNTAI I )": "030", "SDN PEKAPURAN 2 (WILAYAH AMUNTAI I )": "030", "SDN PELANJUNGAN SARI ( AMUNTAI II )": "030", "SDN PEMATANG BENTENG (SUNGAI PANDAN)": "030", "SDN PINANG KARA ( AMUNTAI II )": "030", "SDN PULAU DAMAR ( AMUNTAI II )": "030", "SDN PULAU DAMAR 2 ( AMUNTAI II )": "030", "SDN PULAU TAMBAK ( WILAYAH AMUNTAI I )": "030", "SDN PUTAT ATAS (SUNGAI PANDAN)": "030", "SDN RANTAU BUJUR TENGAH (SUNGAI PANDAN)": "030", "SDN RANTAU KARAU HILIR (SUNGAI PANDAN)": "030", "SDN RANTAU KARAU HULU (SUNGAI PANDAN)": "030", "SDN RANTAU KARAU TENGAH (SUNGAI PANDAN)": "030", "SDN RANTAWAN ( AMUNTAI II )": "030", "SDN RANTAWAN 2 ( AMUNTAI II )": "030", "SDN RINTISAN (DANAU PANGGANG)": "030", "SDN SAPALA (DANAU PANGGANG)": "030", "SDN SARANG BURUNG (DANAU PANGGANG)": "030", "SDN SUNGAI BAHADANGAN ( AMUNTAI II )": "030", "SDN SUNGAI BARING ( WILAYAH AMUNTAI I )": "030", "SDN SUNGAI DALAM 1 (DANAU PANGGANG)": "030", "SDN SUNGAI DURAIT HILIR (DANAU PANGGANG)": "030", "SDN SUNGAI DURAIT HULU (DANAU PANGGANG)": "030", "SDN SUNGAI DURAIT T (DANAU PANGGANG)": "030", "SDN SUNGAI KARIAS 2 ( AMUNTAI II )": "030", "SDN SUNGAI KARIAS 4 ( AMUNTAI II )": "030", "SDN SUNGAI KARIAS 5 ( AMUNTAI II )": "030", "SDN SUNGAI KUINI 1 (SUNGAI PANDAN)": "030", "SDN SUNGAI KUINI 2 (SUNGAI PANDAN)": "030", "SDN SUNGAI LIMAS ( WILAYAH AMUNTAI I )": "030", "SDN SUNGAI LUANG H (DANAU PANGGANG)": "030", "SDN SUNGAI MALANG 2 ( WILAYAH AMUNTAI I )": "030", "SDN SUNGAI MALANG 3 ( WILAYAH AMUNTAI I )": "030", "SDN SUNGAI MALANG 4 ( WILAYAH AMUNTAI I )": "030", "SDN SUNGAI MALANG 5 ( WILAYAH AMUNTAI I )": "030", "SDN SUNGAI MALANG 6 ( WILAYAH AMUNTAI I )": "030", "SDN SUNGAI MALANG 7 ( WILAYAH AMUNTAI I )": "030", "SDN SUNGAI PANANGAH (DANAU PANGGANG)": "030", "SDN SUNGAI PANDAN HULU (SUNGAI PANDAN)": "030", "SDN SUNGAI PANDAN TENGAH (SUNGAI PANDAN)": "030", "SDN SUNGAI PAPUYU (DANAU PANGGANG)": "030", "SDN SUNGAI PINANG (SUNGAI PANDAN)": "030", "SDN SUNGAI SANDUNG ( SUNGAI PANDAN )": "030", "SDN SUNGAI SANDUNG 2 (SUNGAI PANDAN)": "030", "SDN SUNGAI TABUKAN (SUNGAI PANDAN)": "030", "SDN SUNGAI TURAK (WILAYAH AMUNTAI I )": "030", "SDN SUNGAI TURAK DALAM ( WILAYAH AMUNTAI I )": "030", "SDN TABALONG MATI ( WILAYAH AMUNTAI I )": "030", "SDN TABING LIRING ( AMUNTAI II )": "030", "SDN TAMBAK SARI PANJI ( WILAYAH AMUNTAI I )": "030", "SDN TAMBALANG KECIL (SUNGAI PANDAN)": "030", "SDN TAMBALANGAN ( AMUNTAI II )": "030", "SDN TAMPAKANG (DANAU PANGGANG)": "030", "SDN TANGGA ULIN 1 ( AMUNTAI II )": "030", "SDN TANGGA ULIN 2 ( AMUNTAI II )": "030", "SDN TAPUS DALAM 1 (SUNGAI PANDAN)": "030", "SDN TAPUS DALAM 2 (SUNGAI PANDAN)": "030", "SDN TAYUR ( WILAYAH AMUNTAI I )": "030", "SDN TELAGA HANYAR ( WILAYAH AMUNTAI I )": "030", "SDN TELAGA MAS (DANAU PANGGANG)": "030", "SDN TELAGA SARI ( WILAYAH AMUNTAI I )": "030", "SDN TELAGA SILABA ( WILAYAH AMUNTAI I )": "030", "SDN TELUK BARU ( WILAYAH AMUNTAI I )": "030", "SDN TELUK BULUH ( AMUNTAI II )": "030", "SDN TELUK HAUR (WILAYAH AMUNTAI I )": "030", "SDN TELUK LIMBUNG (DANAU PANGGANG)": "030", "SDN TELUK MESJID (DANAU PANGGANG)": "030", "SDN TELUK MESJID 1 (SUNGAI PANDAN)": "030", "SDN TELUK MESJID 2 (SUNGAI PANDAN)": "030", "SDN TELUK SERIKAT ( AMUNTAI II )": "030", "SDN TUHURAN ( WILAYAH AMUNTAI I )": "030", "SDN UJUNG MURUNG ( WILAYAH AMUNTAI I )": "030", "SDN WARINGIN ( WILAYAH AMUNTAI I )": "030", "SEKRETARIAT": "003", "SEKRETARIAT DPRD": "001", "SMP 4 DANAU PANGGANG": "054", "SMP NEGERI 1 AMUNTAI": "054", "SMP NEGERI 1 AMUNTAI SELATAN": "054", "SMP NEGERI 1 AMUNTAI UTARA": "054", "SMP NEGERI 1 BABIRIK": "054", "SMP NEGERI 1 BANJANG": "054", "SMP NEGERI 1 DANAU PANGGANG": "054", "SMP NEGERI 1 SUNGAI PANDAN": "054", "SMP NEGERI 2 AMUNTAI": "054", "SMP NEGERI 2 AMUNTAI SELATAN": "054", "SMP NEGERI 2 AMUNTAI UTARA": "054", "SMP NEGERI 2 BABIRIK": "054", "SMP NEGERI 2 DANAU PANGGANG": "054", "SMP NEGERI 2 SUNGAI PANDAN": "054", "SMP NEGERI 3 AMUNTAI SELATAN": "054", "SMP NEGERI 3 AMUNTAI UTARA": "054", "SMP NEGERI 3 DANAU PANGGANG": "054", "SMP NEGERI 3 SUNGAI PANDAN": "054", "SMP NEGERI 4 AMUNTAI": "054", "SMP NEGERI 4 AMUNTAI SELATAN": "054", "SMP NEGERI 4 SUNGAI PANDAN": "054", "SMP NEGERI 5 AMUNTAI": "054", "SMP NEGERI 5 DANAU PANGGANG": "054", "SMP NEGERI 6 AMUNTAI": "054", "SMP NEGERI 6 DANAU PANGGANG": "054", "SMP NEGERI 7 AMUNTAI": "054", "SMP NEGERI 8 AMUNTAI": "054", "SMP NEGERI 9": "054", "TAMAN KANAK-KANAK KABUPATEN HSU": "029", "TAMAN KANAK-KANAK MURUNG SARI": "029", "TAMAN KANAK-KANAK PEMBINA": "029", "WAKIL KEPALA DAERAH": "002"};
  function kdSatker(s) {
    s = String(s || '').replace(/\s+/g, ' ').trim().toUpperCase();
    if (KD_SATKER[s]) return KD_SATKER[s];
    if (/^KELURAHAN/.test(s)) return '006'; if (/^PUSKESMAS/.test(s)) return '026'; if (/^SDN?\b/.test(s)) return '030';
    if (/^SMP/.test(s)) return '054'; if (/^TAMAN KANAK|^TK\b/.test(s)) return '029'; if (/^BAGIAN/.test(s)) return '003';
    return '';
  }
  /** Kelompokkan baris rekap server [ASN,SATKER,PEG,KOTOR,POTONGAN,BERSIH,IWP1,IWP8] per KDSKPD SIMGAJI. */
  function grupKd(rows, asnList) {
    var G = {}, tanpa = {};
    rows.forEach(function (r) { if (asnList.indexOf(r[0]) < 0) return;
      var kd = kdSatker(r[1]); if (!kd) { tanpa[String(r[1]).trim()] = true; kd = '???'; }
      var g = G[kd] || (G[kd] = [0, 0, 0, 0, 0, 0]); for (var i = 0; i < 6; i++) g[i] += Number(r[i + 2]) || 0; });
    return { G:G, tanpa:Object.keys(tanpa) };
  }
  function namaKd(k) { return KD_NAMA[k] || (k === '???' ? 'KODE SKPD BELUM DIKENAL' : k); }
  /** Simpan buku ExcelJS; hasil rumus ikut disimpan (rumus.js) supaya angka tampil walau dibuka tanpa Enable Editing. */
  function tulisExcel(wb) { if (window.isiRumus) window.isiRumus(wb); return wb.xlsx.writeBuffer(); }
  /** JSZip untuk membungkus beberapa file jadi satu .zip (dimuat saat dibutuhkan). */
  var URL_JSZIP = 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';
  function muatSkrip(url, nama) {
    if (window[nama]) return Promise.resolve(window[nama]);
    return new Promise(function (ok, gagal) { var sc = document.createElement('script'); sc.src = url;
      sc.onload = function () { ok(window[nama]); }; sc.onerror = function () { gagal(new Error('Gagal memuat komponen unduhan. Periksa internet lalu coba lagi.')); }; document.head.appendChild(sc); });
  }
  function simpanBlob(blob, namaFile) {
    var url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = namaFile; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 3000);
  }
  /** isi: [{nama, data (ArrayBuffer/Uint8Array)}] -> satu file .zip */
  function unduhZip(isi, namaZip) {
    return muatSkrip(URL_JSZIP, 'JSZip').then(function (JSZip) {
      var z = new JSZip(); isi.forEach(function (f) { z.file(f.nama, f.data); });
      return z.generateAsync({ type:'blob', compression:'DEFLATE' }).then(function (b) { simpanBlob(b, namaZip); });
    });
  }

  /** PDF A4 tegak 1 halaman tanpa pustaka tambahan (huruf bawaan PDF Helvetica). Koordinat titik dari kiri ATAS.
      P.kotak(x, y, l, t, isi, garis), P.garis(x1, y, x2, tebal, warna), P.teks(s, x, y, {uk, tebal, miring, warna, rata:'c'|'r'}), P.blob(). Warna 'RRGGBB'. */
  var LEBAR_PDF = [[278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584], [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584]];
  function pdfBaru() {
    var isi = [], T = 841.89, a = function (n) { return String(Math.round(n * 100) / 100); }, w = function (h) { return [0, 2, 4].map(function (i) { return a(parseInt(h.substr(i, 2), 16) / 255); }).join(' '); };
    // huruf di luar WinAnsi diganti; hasilnya deretan byte
    var byte = function (s) { return String(s).split('').map(function (c) { var k = c.charCodeAt(0); return c === '–' || c === '—' ? 150 : k === 215 || k === 183 || (k >= 32 && k < 127) ? k : 63; }); };
    var P = {};
    P.lebar = function (s, uk, tebal) { return byte(s).reduce(function (j, k) { return j + (k === 150 ? 556 : k === 183 ? 278 : k === 215 ? 584 : LEBAR_PDF[tebal ? 1 : 0][k - 32]); }, 0) * uk / 1000; };
    P.kotak = function (x, y, l, t, warna, garis) { isi.push((warna ? w(warna) + ' rg ' : '') + (garis ? w(garis) + ' RG 0.5 w ' : '') + [x, T - y - t, l, t].map(a).join(' ') + ' re ' + (warna && garis ? 'B' : warna ? 'f' : 'S')); };
    P.garis = function (x1, y, x2, tebal, warna) { isi.push(w(warna) + ' RG ' + a(tebal) + ' w ' + a(x1) + ' ' + a(T - y) + ' m ' + a(x2) + ' ' + a(T - y) + ' l S'); };
    P.teks = function (s, x, y, o) { o = o || {}; var uk = o.uk || 10, l = P.lebar(s, uk, o.tebal); x = o.rata === 'c' ? x - l / 2 : o.rata === 'r' ? x - l : x;
      isi.push('BT /F' + (o.tebal ? 2 : o.miring ? 3 : 1) + ' ' + a(uk) + ' Tf ' + w(o.warna || '222222') + ' rg ' + a(x) + ' ' + a(T - y) + ' Td <' + byte(s).map(function (k) { return ('0' + k.toString(16)).slice(-2); }).join('') + '> Tj ET'); };
    P.blob = function (judul) {
      var h = isi.join('\n'), F = function (n) { return '<</Type/Font/Subtype/Type1/BaseFont/' + n + '/Encoding/WinAnsiEncoding>>'; };
      var ob = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[3 0 R]/Count 1>>', '<</Type/Page/Parent 2 0 R/MediaBox[0 0 595.28 841.89]/Contents 4 0 R/Resources<</Font<</F1 5 0 R/F2 6 0 R/F3 7 0 R>>>>>>',
        '<</Length ' + h.length + '>>\nstream\n' + h + '\nendstream', F('Helvetica'), F('Helvetica-Bold'), F('Helvetica-Oblique'), '<</Title(' + judul.replace(/[^\w %.-]/g, '') + ')/Creator(SIPATUH)>>'];
      var o = '%PDF-1.4\n', letak = ob.map(function (b, i) { var n = o.length; o += (i + 1) + ' 0 obj\n' + b + '\nendobj\n'; return n; }), x = o.length;
      o += 'xref\n0 ' + (ob.length + 1) + '\n0000000000 65535 f \n' + letak.map(function (n) { return ('000000000' + n).slice(-10) + ' 00000 n \n'; }).join('') + 'trailer\n<</Size ' + (ob.length + 1) + '/Root 1 0 R/Info 8 0 R>>\nstartxref\n' + x + '\n%%EOF';
      return new Blob([o], { type:'application/pdf' }); };
    return P;
  }

  /** ExcelJS (untuk lampiran rekap yang rapi: garis, warna, total) dimuat hanya saat dibutuhkan. */
  var URL_EXCELJS = 'https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js';
  function muatExcelJS() {
    if (window.ExcelJS) return Promise.resolve(window.ExcelJS);
    return new Promise(function (ok, gagal) { var sc = document.createElement('script'); sc.src = URL_EXCELJS;
      sc.onload = function () { ok(window.ExcelJS); }; sc.onerror = function () { gagal(new Error('Gagal memuat pembuat Excel. Periksa internet lalu coba lagi.')); }; document.head.appendChild(sc); });
  }
  /** Satu sheet lampiran rapi. kol: [{judul, lebar, angka}], baris: array nilai, total: array nilai (baris TOTAL). */
  function sheetRapi(wb, nama, judul, kol, baris, total) {
    var ws = wb.addWorksheet(nama, { pageSetup:{ paperSize:9, orientation:'portrait', fitToPage:true, fitToWidth:1, fitToHeight:0, margins:{ left:0.4, right:0.4, top:0.5, bottom:0.5, header:0.2, footer:0.2 } }, views:[{ state:'frozen', ySplit:5 }] });
    var n = kol.length, hijau = 'FF1C4F43', emas = 'FFE3B52B', garis = { style:'thin', color:{ argb:'FF9AA5A0' } };
    ws.columns = kol.map(function (k) { return { width:k.lebar }; });
    judul.forEach(function (t, i) { ws.mergeCells(i + 1, 1, i + 1, n); var c = ws.getCell(i + 1, 1); c.value = t;
      c.font = { name:'Arial', size:i === 0 ? 13 : 11, bold:i < 2 }; c.alignment = { horizontal:'center', vertical:'middle' }; });
    var h = ws.getRow(5); h.values = kol.map(function (k) { return k.judul; }); h.height = 30;
    h.eachCell(function (c) { c.font = { name:'Arial', size:10, bold:true, color:{ argb:'FFFFFFFF' } }; c.fill = { type:'pattern', pattern:'solid', fgColor:{ argb:hijau } };
      c.alignment = { horizontal:'center', vertical:'middle', wrapText:true }; c.border = { top:garis, left:garis, bottom:{ style:'medium', color:{ argb:emas } }, right:garis }; });
    baris.concat([total]).forEach(function (v, i) {
      var r = ws.addRow(v), akhir = i === baris.length;
      r.eachCell({ includeEmpty:true }, function (c, j) { var k = kol[j - 1];
        c.font = { name:'Arial', size:10, bold:akhir }; c.border = { top:akhir ? { style:'medium', color:{ argb:hijau } } : garis, left:garis, bottom:garis, right:garis };
        c.alignment = { vertical:'middle', wrapText:!!k.bungkus, horizontal:k.angka ? 'right' : (k.tengah ? 'center' : 'left') };
        if (k.angka) c.numFmt = '#,##0';
        if (akhir) c.fill = { type:'pattern', pattern:'solid', fgColor:{ argb:'FFF3F6F4' } };
        else if (i % 2 === 1) c.fill = { type:'pattern', pattern:'solid', fgColor:{ argb:'FFFAFBFA' } }; });
    });
    ws.pageSetup.printTitlesRow = '5:5';
    return ws;
  }
  function rapiNama(t) { return String(t || '').replace(/\s+/g, ' ').trim(); }
  /** Buku lampiran: jenis 'REKAP' (pegawai, kotor, potongan, bersih) atau 'IWP' (IWP 1%, 8%, jumlah). Satu sheet per jenis ASN. */
  function unduhLampiran(jenis, daftarG, bln, jnsTeks, namaFile) {
    return muatExcelJS().then(function (EJ) {
      var wb = new EJ.Workbook(); wb.creator = 'SIPATUH BPKAD HSU';
      daftarG.forEach(function (d) {
        var G = d.G, kodes = Object.keys(G).sort(), t = [0, 0, 0, 0, 0, 0], baris;
        var label = d.asn === 'PEJABAT' ? 'PEJABAT NEGARA (BUPATI/WAKIL BUPATI)' : d.asn === 'PNS' ? 'PNS (TERMASUK PEJABAT NEGARA)' : d.asn;
        var judul = [jenis === 'IWP' ? 'REKAPITULASI POTONGAN IWP' : 'REKAPITULASI GAJI BERSIH', 'PEMERINTAH KABUPATEN HULU SUNGAI UTARA',
          String(jnsTeks).toUpperCase() + ' ' + label, 'BULAN ' + BULAN[bln].toUpperCase() + ' ' + S.tahun];
        kodes.forEach(function (k) { for (var i = 0; i < 6; i++) t[i] += G[k][i]; });
        if (jenis === 'IWP') {
          baris = kodes.map(function (k, i) { var g = G[k]; return [i + 1, k, rapiNama(namaKd(k)), g[0], Math.round(g[4]), Math.round(g[5]), Math.round(g[4] + g[5])]; });
          sheetRapi(wb, d.asn === 'PEJABAT' ? 'PEJABAT NEGARA' : d.asn, judul,
            [{ judul:'NO', lebar:5, tengah:true }, { judul:'KODE', lebar:8, tengah:true }, { judul:'NAMA SKPD', lebar:58, bungkus:true }, { judul:'PEGAWAI', lebar:10, angka:true },
             { judul:'POTONGAN IWP 1%', lebar:17, angka:true }, { judul:'POTONGAN IWP 8%', lebar:17, angka:true }, { judul:'JUMLAH IWP', lebar:17, angka:true }],
            baris, ['', '', 'TOTAL', t[0], Math.round(t[4]), Math.round(t[5]), Math.round(t[4] + t[5])]);
        } else {
          baris = kodes.map(function (k, i) { var g = G[k]; return [i + 1, k, rapiNama(namaKd(k)), g[0], Math.round(g[1]), Math.round(g[2]), Math.round(g[3])]; });
          sheetRapi(wb, d.asn === 'PEJABAT' ? 'PEJABAT NEGARA' : d.asn, judul,
            [{ judul:'NO', lebar:5, tengah:true }, { judul:'KODE', lebar:8, tengah:true }, { judul:'NAMA SKPD', lebar:58, bungkus:true }, { judul:'PEGAWAI', lebar:10, angka:true },
             { judul:'GAJI KOTOR', lebar:19, angka:true }, { judul:'POTONGAN', lebar:17, angka:true }, { judul:'GAJI BERSIH', lebar:19, angka:true }],
            baris, ['', '', 'TOTAL', t[0], Math.round(t[1]), Math.round(t[2]), Math.round(t[3])]);
        }
      });
      return tulisExcel(wb).then(function (buf) { return { nama:namaFile, data:buf }; });
    });
  }

  function lihatPejabat() { return isAdmin() || /^(SETDA|SEKRETARIAT DAERAH)$/i.test(String(S.user.NAMA_SKPD || '').trim()); } // Setda juga menerima rekap Pejabat Negara

  /* ---------- GAJI ---------- */
  function vGaji() {
    var h = '';
    if (isAdmin()) h += '<div class="kartu"><h2>Unggah gaji</h2>' +
      '<div class="baris"><label>Bulan <select id="gBln">' + opsiBulan() + '</select></label><label>Jenis <select id="gJns">' + opsi(JENIS_GAJI) + '</select></label>' +
      '<label>File gaji (Excel SIMGAJI atau PDF, boleh banyak) <input type="file" id="gFile" accept=".xlsx,.xls,.csv,.pdf,application/pdf" multiple></label></div>' +
      '<label class="cek"><input type="checkbox" id="gBeritahu" checked> Kirim pemberitahuan ke SKPD yang ada di file ini (hapus centang kalau hanya membetulkan file)</label>' +
      '<details class="ket"><summary>Cara SIPATUH membaca file</summary><div class="info"><b>SIPATUH membaca otomatis sesuai jenis file:</b><br>• <b>Excel SIMGAJI</b> (gaji induk, gaji 13, THR, dll.): data gaji disimpan; SKPD mengunduh file SIMGAJI miliknya untuk SIPD. Unggah ulang bulan & jenis yang sama <b>mengganti</b> data PNS/P3K/Pejabat yang ada di file.<br>• <b>PDF daftar gaji</b> (terusan, susulan, rapel): PDF disimpan apa adanya untuk diunduh SKPD, SKPD dibaca dari isi PDF, dan <b>angka gajinya dibaca</b> serta dicek lalu ikut dihitung pajaknya (tanpa Excel). PDF rekap/kulit hanya disimpan. <b>Rapel/kekurangan gaji</b> dibaca dari baris JUMLAH SELISIH. SKPD mengunduh PDF persis seperti yang diunggah. Kalau satu pegawai ada di beberapa PDF (susulan/rapel): pilih semua PDF-nya sekaligus supaya dijumlahkan.</div></details>' +
      '<div id="gHasil"></div><div id="dHasil"></div></div>';
    h += '<div class="kartu"><h2>Unduh data gaji ' + (isAdmin() ? '(semua / per SKPD)' : 'SKPD ' + esc(S.user.NAMA_SKPD)) + '</h2><div class="baris">' +
      '<label>Bulan <select id="gdBln">' + opsiBulan() + '</select></label><label>Jenis <select id="gdJns">' + opsi(JENIS_GAJI) + '</select></label>' +
      (isAdmin() ? '<label>SKPD <select id="gdSkpd"><option value="">Semua SKPD</option></select></label>' : '') +
      '</div><div class="baris"><button id="gpBtn">Unduh semua (ZIP)</button><button id="gsBtn" class="ke2">Gaji SIMGAJI saja</button><button class="grB ke2">Rekap bersih saja</button><button class="grB ke2" data-iwp="1">Potongan IWP saja</button></div>' +
      '<div class="info"><b>Unduh semua</b> berisi file gaji SIMGAJI untuk SIPD, rekap bersih, dan potongan IWP. Rekap dan potongan IWP memuat seluruh SKPD untuk lampiran.' + (lihatPejabat() ? ' Seperti di SIMGAJI, rekap PNS sudah termasuk Pejabat Negara (Bupati/Wabup).' : '') + '</div><div id="gsHasil"></div><div id="grPesan"></div></div>';
    h += '<div class="kartu"><h2>Dokumen PDF dari BPKAD (' + S.tahun + ')</h2><div id="dDaftar">Memuat…</div></div>';
    if (isAdmin()) h += '<div class="kartu"><h2>Tandai gaji yang tidak dibayarkan</h2><div class="info">Untuk gaji terusan, susulan, atau rapel yang batal dibayar. Semua yang tidak ditandai dianggap sudah dibayar.</div><div id="tbIsi"><button class="ke2" id="tbMuat">Tampilkan daftar ' + S.tahun + '</button></div></div>';
    if (isAdmin()) h += '<div class="kartu"><h2>Pemberitahuan ke SKPD: cek, kirim ulang, isi email</h2>' +
      '<div class="baris"><label>Bulan <select id="nBln">' + opsiBulan() + '</select></label><label>Jenis <select id="nJns">' + opsi(JENIS_GAJI) + '</select></label><button id="nCek">Lihat SKPD penerima</button></div>' +
      '<details class="ket"><summary>Kapan pemberitahuan terkirim</summary><div class="info">Pemberitahuan <b>terkirim otomatis</b> setiap kali Anda mengunggah gaji (Excel) atau PDF, ke SKPD yang ada di file yang diunggah saja (gaji induk/13/THR biasanya semua SKPD; susulan/rapel/terusan hanya SKPD yang ada). Unggah lagi = pemberitahuan baru lagi. Muncul di SIPATUH saat SKPD membuka aplikasi, dan ke email SKPD kalau alamatnya diisi. Kartu ini hanya untuk melihat siapa yang sudah diberi tahu, mengisi email SKPD, atau mengirim ulang.</div></details><div id="nHasil"></div></div>';
    $('isi').innerHTML = h;
    muatDokumen();
    if (isAdmin()) {
      api('daftarSkpd').then(function (j) { $('gdSkpd').innerHTML = '<option value="">Semua SKPD</option>' + opsi(j.skpd); skpdDok = j.skpd; });
      $('nCek').onclick = cekPemberitahuan;
      $('tbMuat').onclick = function () { daftarTakBayar($('tbIsi'), {}); };
      $('gFile').onchange = function () {
        var semua = Array.prototype.slice.call(this.files); if (!semua.length) return;
        var pdf = semua.filter(function (f) { return /\.pdf$/i.test(f.name); }), files = semua.filter(function (f) { return !/\.pdf$/i.test(f.name); });
        $('gHasil').innerHTML = ''; $('dHasil').innerHTML = '';
        if (pdf.length) pilihDokumen(pdf);
        if (!files.length) return;
        jalan('Membaca file…', Promise.all(files.map(bacaFile))).then(function (wbs) {
          var rows = [], rusak = 0, mentah = { kolom:null, rows:[] }, isiBank = 0;
          var salahFile = [];
          wbs.forEach(function (wb, i) { var x = parseGaji(wb); rows = rows.concat(x.rows); rusak += x.nipAngka;
            var nmF = files[i].name.toUpperCase(), isi = {}; x.rows.forEach(function (r) { isi[r[11]] = true; });
            var harap = /P3K|PPPK/.test(nmF) ? 'P3K' : /PEJABAT/.test(nmF) ? 'PEJABAT' : /PNS/.test(nmF) ? 'PNS' : '';
            if (harap && x.rows.length && !isi[harap]) salahFile.push(esc(files[i].name) + ' berisi ' + Object.keys(isi).join('/') + ', bukan ' + harap);
            var m = mentahGaji(wb); if (!mentah.kolom) mentah.kolom = m.kolom; mentah.rows = mentah.rows.concat(m.rows); isiBank += m.isiBank; });
          var hitNip = {}, ganda = 0; rows.forEach(function (r) { if (hitNip[r[0]]) ganda++; hitNip[r[0]] = 1; });
          var cnt = {}, br = 0, pp = 0; rows.forEach(function (r) { cnt[r[11]] = (cnt[r[11]] || 0) + 1; br += r[7]; pp += r[8]; });
          var el = $('gHasil');
          el.innerHTML = '<div class="ringkas"><div>Pegawai<b>' + rp(rows.length) + '</b></div>' + Object.keys(cnt).map(function (k) { return '<div>' + k + '<b>' + rp(cnt[k]) + '</b></div>'; }).join('') +
            '<div>Total bruto (tanpa tunj. PPh)<b>' + rp(br) + '</b></div><div>Total PPh gaji<b>' + rp(pp) + '</b></div></div>' +
            (isiBank ? '<div class="info">' + rp(isiBank) + ' pegawai dengan Kode/Nama Bank kosong diisi ' + BANK_KODE + ' / ' + BANK_NAMA + ' (untuk file SIMGAJI yang diunduh SKPD).</div>' : '') +
            (rusak ? '<div class="galat">' + rusak + ' NIP terbaca sebagai angka (digit bisa rusak). Simpan ulang file dengan kolom NIP berformat teks.</div>' : '') +
            (rows.length && !ganda && !salahFile.length && $('gJns').value === 'INDUK' && (!cnt.PNS || !cnt.P3K) ? '<div class="peringatan">Di file yang dipilih tidak ada pegawai <b>' + (!cnt.PNS ? 'PNS' : 'P3K') + '</b>. Gaji induk biasanya berisi PNS dan P3K: pastikan file ' + (!cnt.PNS ? 'PNS' : 'P3K') + ' ikut dipilih (atau sudah diunggah sebelumnya).</div>' : '') +
            (!rows.length ? '<div class="galat"><b>File kosong:</b> tidak ada data pegawai di file yang dipilih (hanya judul kolom). Tarik ulang dari SIMGAJI dan pastikan bulan & jenis gajinya benar.</div>' : ganda || salahFile.length ? '<div class="galat"><b>Belum bisa disimpan.</b> ' + (salahFile.length ? 'File tertukar: ' + salahFile.join('; ') + '. ' : '') + (ganda ? rp(ganda) + ' NIP muncul lebih dari sekali (file yang sama terpilih dua kali?). ' : '') + 'Periksa lagi file ekspor SIMGAJI lalu pilih ulang.</div>' :
            '<button id="gKirim">Simpan ke database: ' + BULAN[$('gBln').value] + ' ' + S.tahun + ' – ' + $('gJns').selectedOptions[0].text + '</button>');
          if (!$('gKirim')) return;
          $('gKirim').onclick = function () {
            jalan('Menyimpan ' + rows.length + ' pegawai…', api('uploadGaji', { tahun:S.tahun, bulan:Number($('gBln').value), jenis:$('gJns').value, rows:rows, mentah:mentah, beritahu:$('gBeritahu').checked })).then(function (j) {
              pesan(el, j.satkerTanpaPeta.length ? 'peringatan' : 'info', 'Tersimpan (' + rp(j.jumlah) + ' baris di ' + j.kode + ').' + ((j.satkerOtomatis || []).length ? '<br><b>Satker baru, SKPD-nya diisi otomatis</b> (sudah dicatat di MAP_SATKER, cek bila perlu): ' + j.satkerOtomatis.map(function (x) { return esc(x[0]) + ' → <b>' + esc(x[1]) + '</b>'; }).join('; ') : '') + (j.satkerTanpaPeta.length ? '<br><b>Satker belum punya SKPD</b> (tambahkan di sheet MAP_SATKER lalu unggah ulang): ' + j.satkerTanpaPeta.map(esc).join('; ') : '') + teksOtomatis([j.pemberitahuan]));
            });
          };
        });
      };
    }
    function tglBln(bln) { return BULAN[bln].toUpperCase() + '_' + S.tahun; }
    function teksJns(sel) { return sel.selectedOptions[0].text; }
    /** File SIMGAJI per jenis ASN dari hasil getSimgaji (persis format SIMGAJI, 1 sheet). */
    function siapkanGaji(j, bln, jns, skpd) {
      var kelompok = {};
      j.rows.forEach(function (r) { var a = r[3] || 'PNS'; (kelompok[a] = kelompok[a] || []).push(r[4]); });
      var akhiran = String(skpd || (isAdmin() ? 'SEMUA' : S.user.NAMA_SKPD)).replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '');
      var urut = ['PNS', 'P3K', 'PEJABAT'].filter(function (a) { return kelompok[a]; });
      var isi = urut.map(function (a) {
        var data = [j.kolom]; kelompok[a].forEach(function (d) { data.push(JSON.parse(d).map(function (v) { return typeof v === 'string' ? v.replace(/\r\n?/g, '\n') : v; })); }); // ganti baris di alamat sama seperti file asli
        var lembar = XLSX.utils.aoa_to_sheet(data);
        lembar['!ref'] = XLSX.utils.encode_range({ s:{ r:0, c:0 }, e:{ r:data.length - 1, c:j.kolom.length - 1 } }); // lebar kolom sama dengan file asli
        lembar['!cols'] = j.kolom.map(function (k, c) { // lebar kolom menyesuaikan isi (seperti dirapikan di Excel)
          var m = 4; data.forEach(function (r) { var v = r[c]; if (v !== null && v !== undefined) m = Math.max(m, String(v).replace(/\s+$/, '').length); });
          return { wch:Math.min(m + 2, 60) };
        });
        var wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, lembar, 'Sheet1');
        return { nama:'SIMGAJI_' + S.tahun + '_' + ('0' + bln).slice(-2) + '_' + jns + '_' + a + '_' + akhiran + '.xlsx', data:XLSX.write(wb, { bookType:'xlsx', type:'array', bookSST:true }) }; // teks kosong tetap teks seperti file SIMGAJI
      });
      return { isi:isi, akhiran:akhiran, ringkas:urut.map(function (a) { return '<li><b>Gaji ' + esc(a === 'PEJABAT' ? 'Pejabat Negara' : a) + '</b>: ' + rp(kelompok[a].length) + ' pegawai</li>'; }).join('') };
    }
    /** Lampiran rekap bersih / potongan IWP seluruh SKPD, 1 file per jenis ASN (rapi). */
    function siapkanLampiran(rows, iwp, bln, jnsTeks) {
      var tanpa = {};
      var daftar = ['PNS', 'P3K'].concat(lihatPejabat() ? ['PEJABAT'] : []).map(function (a) {
        var x = grupKd(rows, a === 'PNS' ? ['PNS', 'PEJABAT'] : [a]); x.tanpa.forEach(function (t) { tanpa[t] = true; });
        return Object.keys(x.G).length ? { asn:a, G:x.G } : null; }).filter(Boolean);
      return Promise.all(daftar.map(function (d) {
        var n = (iwp ? 'POTONGAN_IWP_' : 'REKAP_BERSIH_') + (d.asn === 'PEJABAT' ? 'PEJABAT_NEGARA' : d.asn) + '_' + jnsTeks.toUpperCase().replace(/[^A-Z0-9]+/g, '_') + '_' + tglBln(bln) + '.xlsx';
        return unduhLampiran(iwp ? 'IWP' : 'REKAP', [d], bln, jnsTeks, n); }))
        .then(function (isi) { return { isi:isi, tanpa:Object.keys(tanpa) }; });
    }
    function catatanTanpa(t) { return t.length ? '<br>Satker berikut belum punya kode SKPD SIMGAJI (tertulis ??? di rekap), kabari BPKAD: ' + t.map(esc).join('; ') : ''; }
    var BELUM = 'Belum ada data gaji untuk bulan & jenis ini (BPKAD perlu mengunggah gaji dulu).';

    Array.prototype.forEach.call(document.querySelectorAll('.grB'), function (b) { b.onclick = function () {
      var iwp = b.getAttribute('data-iwp') === '1', bln = Number($('gdBln').value), jns = $('gdJns').value, jnsTeks = teksJns($('gdJns')), namaZip, hasil;
      jalan('Menyusun rekap…', api('getRekapGaji', { tahun:S.tahun, bulan:bln, jenis:jns }).then(function (j) {
        if (!j.rows.length) throw new Error(BELUM);
        return siapkanLampiran(j.rows, iwp, bln, jnsTeks);
      }).then(function (r) { hasil = r; namaZip = (iwp ? 'POTONGAN_IWP_' : 'REKAP_BERSIH_') + jnsTeks.toUpperCase().replace(/[^A-Z0-9]+/g, '_') + '_' + tglBln(bln) + '.zip'; return unduhZip(r.isi, namaZip); }))
      .then(function () {
        pesan($('grPesan'), hasil.tanpa.length ? 'peringatan' : 'info', 'Terunduh <b>' + esc(namaZip) + '</b> berisi ' + hasil.isi.length + ' file: ' + hasil.isi.map(function (f) { return esc(f.nama); }).join(', ') + '. Klik kanan file zip, pilih Extract.' + catatanTanpa(hasil.tanpa));
      });
    }; });
    $('gsBtn').onclick = function () {
      var bln = Number($('gdBln').value), jns = $('gdJns').value, skpd = isAdmin() ? $('gdSkpd').value : '', g, namaZip;
      jalan('Membuat file zip…', api('getSimgaji', { tahun:S.tahun, bulan:bln, jenis:jns, skpd:skpd || undefined }).then(function (j) {
        if (!j.rows.length) throw new Error(BELUM);
        g = siapkanGaji(j, bln, jns, skpd); namaZip = 'GAJI_SIMGAJI_' + S.tahun + '_' + ('0' + bln).slice(-2) + '_' + jns + '_' + g.akhiran + '.zip';
        return unduhZip(g.isi, namaZip); // sekali klik: semua file dalam satu zip
      })).then(function () {
        pesan($('gsHasil'), 'info', 'Terunduh <b>' + esc(namaZip) + '</b> berisi ' + g.isi.length + ' file (masing-masing persis format SIMGAJI, siap untuk SIPD):<ul style="margin:6px 0 0 18px">' + g.ringkas + '</ul>Klik kanan file zip, pilih Extract.');
      });
    };
    /** Satu ZIP berisi 3 folder: gaji SIMGAJI (untuk SIPD), rekap bersih, potongan IWP. */
    $('gpBtn').onclick = function () {
      var bln = Number($('gdBln').value), jns = $('gdJns').value, jnsTeks = teksJns($('gdJns')), skpd = isAdmin() ? $('gdSkpd').value : '', g, rk, iw, namaZip;
      jalan('Menyiapkan paket gaji…', Promise.all([api('getSimgaji', { tahun:S.tahun, bulan:bln, jenis:jns, skpd:skpd || undefined }), api('getRekapGaji', { tahun:S.tahun, bulan:bln, jenis:jns })]).then(function (x) {
        if (!x[0].rows.length) throw new Error(BELUM);
        g = siapkanGaji(x[0], bln, jns, skpd);
        return Promise.all([siapkanLampiran(x[1].rows, false, bln, jnsTeks), siapkanLampiran(x[1].rows, true, bln, jnsTeks)]);
      }).then(function (l) {
        rk = l[0]; iw = l[1];
        var isi = [].concat(
          g.isi.map(function (f) { return { nama:'1_GAJI_SIMGAJI_UNTUK_SIPD/' + f.nama, data:f.data }; }),
          rk.isi.map(function (f) { return { nama:'2_REKAP_BERSIH/' + f.nama, data:f.data }; }),
          iw.isi.map(function (f) { return { nama:'3_POTONGAN_IWP/' + f.nama, data:f.data }; }));
        namaZip = 'PAKET_' + jnsTeks.toUpperCase().replace(/[^A-Z0-9]+/g, '_') + '_' + tglBln(bln) + '_' + g.akhiran + '.zip';
        return unduhZip(isi, namaZip);
      })).then(function () {
        pesan($('gsHasil'), rk.tanpa.length ? 'peringatan' : 'info', 'Terunduh <b>' + esc(namaZip) + '</b>. Klik kanan, pilih Extract. Isinya 3 folder:<ul style="margin:6px 0 0 18px">' +
          '<li><b>1_GAJI_SIMGAJI_UNTUK_SIPD</b> (' + g.isi.length + ' file, persis format SIMGAJI):<ul style="margin-left:16px">' + g.ringkas + '</ul></li>' +
          '<li><b>2_REKAP_BERSIH</b> (' + rk.isi.length + ' file, seluruh SKPD)</li><li><b>3_POTONGAN_IWP</b> (' + iw.isi.length + ' file, seluruh SKPD)</li></ul>' + catatanTanpa(rk.tanpa));
      });
    };
  }

  /* ---------- gaji tambahan yang tidak jadi dibayarkan ---------- */
  var KOLOM_TB = { bulan:0, jenis:1, nip:2, nama:3, skpd:4, asn:5, gaji:6, iwp:7, tidak:8, alasan:9, oleh:10 };
  function ambilTakBayar(tahun) {
    return api('listGajiTambahan', { tahun:tahun }).then(function (j) { return (j.rows || []).map(function (r) { var o = {}; Object.keys(KOLOM_TB).forEach(function (k) { o[k] = r[KOLOM_TB[k]]; }); return o; }); });
  }
  function namaJenisGaji(j) { return (JENIS_GAJI.filter(function (x) { return x[0] === j; })[0] || [j, j])[1]; }
  /** Daftar gaji terusan/susulan/rapel per pegawai dengan tombol tanda. saring: { bulan, jenis, skpd, asn, berubah:fungsi } */
  function daftarTakBayar(el, saring) {
    jalan('Mengambil daftar…', ambilTakBayar(S.tahun)).then(function (semua) {
      var jns = saring.jenis || '', bln = saring.bulan || 0, tetap = !!saring.jenis;
      function gambar() {
        var d = semua.filter(function (x) { return (!jns || x.jenis === jns) && (!bln || x.bulan === bln) && (!saring.skpd || x.skpd === saring.skpd) && (!saring.asn || x.asn === saring.asn); });
        d.sort(function (p, q) { return q.bulan - p.bulan || p.jenis.localeCompare(q.jenis) || p.skpd.localeCompare(q.skpd) || p.nama.localeCompare(q.nama); });
        var ada = function (k) { var o = {}; semua.forEach(function (x) { o[x[k]] = 1; }); return Object.keys(o); }, n = semua.filter(function (x) { return x.tidak; }).length;
        el.innerHTML = (tetap ? '' : '<div class="baris"><label>Bulan <select class="tbBln"><option value="0">Semua bulan</option>' + ada('bulan').map(Number).sort(function (p, q) { return p - q; }).map(function (m) { return '<option value="' + m + '"' + (m === bln ? ' selected' : '') + '>' + BULAN[m] + '</option>'; }).join('') + '</select></label><label>Jenis <select class="tbJns"><option value="">Semua jenis</option>' + ada('jenis').sort().map(function (j) { return '<option value="' + esc(j) + '"' + (j === jns ? ' selected' : '') + '>' + esc(namaJenisGaji(j)) + '</option>'; }).join('') + '</select></label></div><div style="margin:4px 0 8px">' + (n ? '<b>' + n + ' ditandai tidak dibayarkan</b> dari ' + semua.length + '.' : 'Belum ada yang ditandai dari ' + semua.length + '.') + '</div>') +
          (d.length ? '<div class="tabel"><table><thead><tr><th>Bulan</th><th>Jenis</th><th>Nama</th><th>SKPD</th><th>Gaji kotor</th><th>Iuran 1%</th><th>Status</th><th></th></tr></thead><tbody>' +
            d.map(function (x) { return '<tr' + (x.tidak ? ' style="background:#fdf3f2"' : '') + '><td>' + BULAN[x.bulan] + '</td><td>' + esc(namaJenisGaji(x.jenis)) + '</td><td><b>' + esc(x.nama) + '</b><br><span class="tidak">' + esc(x.nip) + '</span></td><td>' + esc(x.skpd) + '</td><td class="n">' + rp(x.gaji) + '</td><td class="n">' + rp(x.iwp) + '</td><td style="white-space:normal;min-width:150px">' + (x.tidak ? '<b class="buruk">Tidak dibayarkan</b>' + (x.alasan ? '<br>' + esc(x.alasan) : '') : 'Dibayar') + '</td><td><button class="ke2 kecil tbTombol" data-i="' + semua.indexOf(x) + '">' + (x.tidak ? 'Batalkan tanda' : 'Tandai tidak dibayarkan') + '</button></td></tr>'; }).join('') + '</tbody></table></div>' : '<div class="info">Belum ada gaji terusan, susulan, atau rapel untuk pilihan ini.</div>') +
          (tetap ? '' : '<div class="info">Yang ditandai keluar dari tagihan BPJS 4%, Realisasi Anggaran, Dasbor, dan rampung. File gaji, rekap bersih, dan PDF tidak diubah.</div>');
        if (el.querySelector('.tbBln')) { el.querySelector('.tbBln').onchange = function () { bln = Number(this.value); gambar(); }; el.querySelector('.tbJns').onchange = function () { jns = this.value; gambar(); }; }
        el.querySelectorAll('.tbTombol').forEach(function (b) { b.onclick = function () {
          var x = semua[Number(b.dataset.i)], jadi = !x.tidak, alasan = '';
          if (jadi) { alasan = prompt('Tandai ' + namaJenisGaji(x.jenis) + ' ' + BULAN[x.bulan] + ' atas nama ' + x.nama + ' TIDAK dibayarkan?\n\nAlasan (boleh kosong, hanya terlihat oleh BPKAD):', x.jenis === 'TERUSAN' ? 'Gaji terusan dihentikan' : ''); if (alasan === null) return; }
          else if (!confirm('Batalkan tanda pada ' + x.nama + '? Gajinya dihitung lagi sebagai dibayar.')) return;
          jalan('Menyimpan…', api('setTakBayar', { tahun:S.tahun, bulan:x.bulan, jenis:x.jenis, nip:x.nip, tidak:jadi, alasan:alasan })).then(function () { x.tidak = jadi; x.alasan = alasan; S.dasbor = null; gambar(); if (saring.berubah) saring.berubah(); }, function () {}); }; });
      }
      gambar();
    }, function (e) { pesan(el, 'galat', /AKSI_TIDAK_DIKENAL/.test(String(e && (e.message || e))) ? 'Fitur ini perlu Code.gs 2.9. Pasang Code.gs lalu Deploy versi baru.' : esc(e && e.message || e)); });
  }

  /* ---------- dokumen PDF (diunggah BPKAD apa adanya, diunduh SKPD) ---------- */
  var skpdDok = [];
  var SINGKATAN_SKPD = { SEKWAN:'SEKRETARIAT DPRD', DPRD:'SEKRETARIAT DPRD', AMTENG:'KECAMATAN AMUNTAI TENGAH', AMSEL:'KECAMATAN AMUNTAI SELATAN', AMUT:'KECAMATAN AMUNTAI UTARA',
    DANPANG:'KECAMATAN DANAU PANGGANG', SUNPAN:'KECAMATAN SUNGAI PANDAN', SUNTAB:'KECAMATAN SUNGAI TABUKAN', HAGAD:'KECAMATAN HAUR GADING', RSUD:'RSUD PB',
    SD:'DISDIK', SDN:'DISDIK', SLTP:'DISDIK', SMP:'DISDIK', SMPN:'DISDIK', TK:'DISDIK', PUSKESMAS:'DINKES', SETDA:'SETDA' };
  /** Tebak SKPD dari nama file, mis. "..._-_SEKWAN.pdf" -> SEKRETARIAT DPRD, "BANJANG" -> KECAMATAN BANJANG. Kosong kalau tidak yakin. */
  function tebakSkpdFile(nama, daftar) {
    var t = ' ' + String(nama).toUpperCase().replace(/\.PDF$/, '').replace(/[^A-Z0-9]+/g, ' ') + ' ', hasil = '', skor = 0;
    Object.keys(SINGKATAN_SKPD).forEach(function (k) { if (!hasil && t.indexOf(' ' + k + ' ') >= 0 && daftar.indexOf(SINGKATAN_SKPD[k]) >= 0) hasil = SINGKATAN_SKPD[k]; });
    if (hasil) return hasil;
    var abaikan = { KECAMATAN:1, DINAS:1, DAN:1, BADAN:1, DAERAH:1 };
    daftar.forEach(function (s) {
      var w = String(s).toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim().split(' ').filter(function (x) { return x.length > 1 && !abaikan[x]; });
      if (w.length && w.length > skor && w.every(function (x) { return t.indexOf(' ' + x + ' ') >= 0; })) { hasil = s; skor = w.length; }
    });
    return hasil;
  }
  /** Ambil potongan teks dari PDF (SIMGAJI: teks biasa di dalam stream FlateDecode). Gagal = daftar kosong, tidak mengganggu unggah. */
  function inflate(bytes) {
    if (!window.DecompressionStream) return Promise.resolve('');
    var ds = new DecompressionStream('deflate'), w = ds.writable.getWriter(), r = ds.readable.getReader(), bag = [];
    w.write(bytes).catch(function () {}); w.close().catch(function () {});
    function baca() { return r.read().then(function (x) { if (x.done) return; bag.push(x.value); return baca(); }); }
    return baca().catch(function () {}).then(function () { var t = ''; bag.forEach(function (c) { for (var i = 0; i < c.length; i += 8192) t += String.fromCharCode.apply(null, c.subarray(i, i + 8192)); }); return t; });
  }
  /** Isi PDF per halaman: [[{x,y,s}]] (posisi teks dari perintah Tm sebelum Tj). */
  function halamanPdf(buf) {
    var b = new Uint8Array(buf), s = '', i, jobs = [], re = /stream\r?\n/g, m;
    for (i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192));
    while ((m = re.exec(s)) && jobs.length < 200) { var a = m.index + m[0].length, z = s.indexOf('endstream', a); if (z < 0) break; jobs.push(inflate(b.subarray(a, z))); re.lastIndex = z + 9; }
    return Promise.all(jobs).then(function (isi) {
      return isi.map(function (t) {
        var out = [], r2 = /(?:(-?[\d.]+)\s+(-?[\d.]+)\s+Tm[^()]*?)?\(((?:\\.|[^\\)])*)\)\s*Tj/g, x, px = 0, py = 0;
        while ((x = r2.exec(t))) { if (x[1] !== undefined) { px = Number(x[1]); py = Number(x[2]); } out.push({ x:px, y:py, s:x[3].replace(/\\([()\\])/g, '$1') }); }
        return out;
      }).filter(function (h) { return h.length; });
    }).catch(function () { return []; });
  }
  function teksPdf(hal) { var out = []; (hal || []).forEach(function (h) { h.forEach(function (it) { out.push(it.s); }); }); return out; }

  /* ---------- baca angka gaji dari PDF "DAFTAR PEMBAYARAN GAJI" SIMGAJI (terusan, susulan, dll.) ---------- */
  var LABEL_PDF = { GAJIPOKOK:'gp', TUNJISTRISMI:'istri', TUNJANAK:'anak', JUMLAH:'jumlah', TUNJESELON:'eselon', TUNJFUNGUMUM:'fu', TUNJFUNGSIONAL:'fung', TUNJKHUSUS:'khusus',
    TUNJTERPENCIL:'terpencil', TKD:'tkd', TUNJBERAS:'beras', TUNJPAJAK:'tpph', TUNJBPJSKES:'bpjs', TUNJBPJSKES4:'bpjs', TUNJJKK:'jkk', TUNJJKM:'jkm', TAPERAPK:'tapera',
    PEMBULATAN:'bul', JMLKOTOR:'kotor', POTPAJAK:'pph', POTBPJSKES:'pBpjs', POTIWP1:'iwp1', POTIWP8:'iwp8', POTTAPERUM:'pTaperum', POTJKK:'pJkk', POTJKM:'pJkm',
    HUTANGLAIN2:'pHutang', BULOG:'pBulog', SEWARUMAH:'pSewa', TAPERAPEG:'pTaperaPeg', JMLPOTONGAN:'pot', JUMLAHBERSIH:'bersih' };
  var MASUK_PDF = ['gp','istri','anak','eselon','fu','fung','khusus','terpencil','tkd','beras','tpph','bpjs','jkk','jkm','tapera','bul'];
  var POTONG_PDF = ['pph','pBpjs','iwp1','iwp8','pTaperum','pJkk','pJkm','pHutang','pBulog','pSewa','pTaperaPeg','pTapera'];
  function angkaPdf(t) { return /^-?\d{1,3}(,\d{3})*$/.test(String(t).trim()) ? Number(String(t).replace(/,/g, '')) : null; }
  function tengah(it) { return it.x + String(it.s).length * 1.9; }
  /* ---------- baca "DAFTAR PEMBAYARAN KEKURANGAN GAJI" (rapel) SIMGAJI: tiap pegawai punya blok BARU, LAMA, SELISIH, JUMLAH SELISIH x n BULAN.
     Yang dipakai hanya blok JUMLAH SELISIH (yang dibayarkan). Kolom dibaca menurut letaknya; tiap baris berjarak 9 titik. ---------- */
  var KOLOM_RAPEL = [ { a:200, b:322, f:['gp','istri','anak','tppGaji'] }, { a:322, b:402, f:['eselon','fu','fung','khusus'] }, { a:402, b:487, f:['terpencil','tkd','beras','tpph'] },
    { a:487, b:566, f:['bpjs','jkk','jkm','bul','kotor'] }, { a:566, b:655, f:['pph','pBpjs','iwp8','iwp1','pTaperum','pJkk'] }, { a:655, b:745, f:['pJkm','pHutang','pBulog','pSewa','pot'] } ];
  function bacaRapelPdf(hal, hasil) {
    hasil.daftar = true; hasil.rapel = true;
    hal.forEach(function (items) {
      var judul = items.filter(function (it) { return /DAFTAR PEMBAYARAN KEKURANGAN GAJI/i.test(it.s); })[0], kep = items.filter(function (it) { return /^NAMA PEGAWAI$/i.test(String(it.s).trim()); })[0];
      if (!judul || !kep) return;
      var st = items.filter(function (it) { return it.x < 200 && it.y < judul.y && it.y > kep.y + 4 && String(it.s).trim(); })[0], satker = st ? String(st.s).replace(/\s+/g, ' ').trim() : '';
      if (!hasil.satker) hasil.satker = satker;
      var nips = items.filter(function (it) { return it.x < 170 && it.y < kep.y && /^\d{18}$/.test(String(it.s).trim()); }).filter(function (n) { return items.some(function (it) { return it.x > 700 && /\(BARU\)/.test(it.s) && Math.abs(it.y - n.y - 9) < 6; }); });
      nips.sort(function (a, b) { return b.y - a.y; });
      nips.forEach(function (n, k) {
        var bawah = nips[k + 1] ? nips[k + 1].y + 25 : -999;
        var p = { nip:String(n.s).trim(), nama:'', tgl:'', sts:'', gol:'', mkg:'', npwp:'', rek:'', f:{}, lebih:[], cek:[], satkerPdf:satker, ketRapel:'' };
        items.forEach(function (it) { var t = String(it.s).trim(), dy = it.y - n.y; if (!t) return;
          if (it.x >= 45 && it.x < 170) { if (dy > 13 && dy < 25) p.nama = t.replace(/\s+/g, ' '); else if (Math.abs(dy - 9) < 4 && /^\d{2}-\d{2}-\d{4}$/.test(t)) p.tgl = t; else if (Math.abs(dy + 9) < 4 && /^\d{15,16}$/.test(t)) p.npwp = t; }
          else if (it.x >= 170 && it.x < 200) { if (dy > 13 && dy < 25) p.gol = t; var mk = t.match(/^MK\s*:\s*(\d+)/); if (mk && Math.abs(dy - 9) < 4) p.mkg = mk[1]; }
          else if (it.x > 700 && Math.abs(dy) < 4 && /^\d{8,}$/.test(t)) p.rek = t; });
        var jw = items.filter(function (it) { return it.x >= 170 && it.x < 200 && it.y < n.y && it.y > n.y - 70 && /^1[01]\d{2}$/.test(String(it.s).trim()); })[0];
        if (jw) { var q = String(jw.s).trim(); p.sts = (q.charAt(1) === '1' ? 'K' : 'TK') + '-' + Number(q.slice(2)); }
        var js = items.filter(function (it) { return it.x < 200 && it.y < n.y && it.y > bawah && /^JUMLAH SELISIH/i.test(String(it.s).trim()); })[0];
        if (!js) { p.cek.push('baris JUMLAH SELISIH tidak ditemukan'); hasil.peg.push(p); return; }
        var y0 = js.y + 18, baris = function (it) { return Math.round((y0 - it.y) / 9); };
        items.forEach(function (it) {
          var v = angkaPdf(it.s); if (it.x < 200 || v === null) return;
          if (it.x >= 745) { if (Math.abs(it.y - (y0 - 23)) <= 6 && /,|^0$/.test(it.s)) p.f.bersih = v; return; }
          var i = baris(it); if (i < 0 || i > 5 || Math.abs(y0 - it.y - i * 9) > 3.5) return;
          var kol = KOLOM_RAPEL.filter(function (c) { return it.x >= c.a && it.x < c.b; })[0], f = kol && kol.f[i];
          if (!f) { if (v) p.cek.push('angka ' + rp(v) + ' tidak dikenali letaknya'); return; }
          if (p.f[f] !== undefined) p.cek.push('kolom ' + f + ' terbaca dua kali'); p.f[f] = v;
        });
        if (p.f.tppGaji) p.cek.push('kolom TPP di daftar gaji terisi');
        var F = function (x) { return Number(p.f[x]) || 0; }, jm = 0, jp = 0;
        MASUK_PDF.forEach(function (x) { jm += F(x); }); POTONG_PDF.forEach(function (x) { jp += F(x); });
        if (p.f.kotor === undefined) p.cek.push('jumlah kotor tidak terbaca'); else if (jm !== F('kotor')) p.cek.push('rincian penghasilan ' + rp(jm) + ' ≠ kotor ' + rp(F('kotor')));
        if (p.f.pot === undefined) p.cek.push('jumlah potongan tidak terbaca'); else if (jp !== F('pot')) p.cek.push('rincian potongan ' + rp(jp) + ' ≠ jumlah potongan ' + rp(F('pot')));
        if (p.f.bersih === undefined) p.cek.push('jumlah bersih tidak terbaca'); else if (F('kotor') - F('pot') !== F('bersih')) p.cek.push('kotor − potongan ≠ bersih');
        delete p.f.tppGaji; hasil.peg.push(p);
      });
    });
    return hasil;
  }
  /** Nomor bulan dari tulisan SIMGAJI (NOPEMBER = NOVEMBER, PEBRUARI = FEBRUARI, singkatan); 0 = tidak dikenal. */
  function nomorBulan(t) {
    return { JAN:1, FEB:2, PEB:2, MAR:3, APR:4, MEI:5, JUN:6, JUL:7, AGU:8, AGT:8, AGS:8, SEP:9, OKT:10, NOV:11, NOP:11, DES:12 }[String(t || '').toUpperCase().slice(0, 3)] || 0;
  }
  /** Hasil: { daftar:bool, bulan, tahun, satker, peg:[{nip,nama,tgl,sts,gol,mkg,npwp,rek,f:{...},cek:[...]}] } */
  function bacaGajiPdf(hal) {
    var semua = teksPdf(hal).join('\n'), hasil = { daftar:/DAFTAR PEMBAYARAN GAJI/i.test(semua), bulan:0, tahun:0, satker:'', peg:[] };
    var mb = semua.match(/BULAN\s*:\s*([A-Z]+)\s+(\d{4})/i);
    if (mb) { hasil.bulan = nomorBulan(mb[1]); hasil.tahun = Number(mb[2]); }
    if (/DAFTAR PEMBAYARAN KEKURANGAN GAJI/i.test(semua)) return bacaRapelPdf(hal, hasil);
    if (!hasil.daftar) return hasil;
    var kepala = null;
    hal.forEach(function (items) {
      items.forEach(function (it) { var m = String(it.s).match(/^\s*\[(.*?)\]\s*(.*)$/); if (m && !hasil.satker) hasil.satker = (m[2] || m[1]).replace(/\s+/g, ' ').trim(); });
      if (!hasil.satker) items.forEach(function (it, k) { if (/DAFTAR PEMBAYARAN GAJI/i.test(it.s) && items[k + 1] && !/BULAN/i.test(items[k + 1].s)) hasil.satker = String(items[k + 1].s).replace(/\s+/g, ' ').trim(); });
      // baris judul kolom
      var lab = items.filter(function (it) { return it.x >= 265 && LABEL_PDF[String(it.s).toUpperCase().replace(/[^A-Z0-9]/g, '')]; });
      if (lab.some(function (it) { return LABEL_PDF[String(it.s).toUpperCase().replace(/[^A-Z0-9]/g, '')] === 'gp'; })) {
        lab.sort(function (a, b) { return b.y - a.y; });
        var baris = [];
        lab.forEach(function (it) { var k = String(it.s).toUpperCase().replace(/[^A-Z0-9]/g, ''), f = LABEL_PDF[k];
          if (f === 'tapera' && it.x >= 575) f = 'pTapera';
          var b = baris[baris.length - 1]; if (!b || Math.abs(b.y - it.y) > 1.6) baris.push(b = { y:it.y, l:[] }); b.l.push({ f:f, c:tengah(it) }); });
        var sp = baris.length > 1 ? (baris[0].y - baris[baris.length - 1].y) / (baris.length - 1) : 10;
        kepala = { baris:baris, sp:sp };
      }
      if (!kepala) return;
      items.forEach(function (n) {
        if (!(n.x < 200 && /^\d{18}$/.test(String(n.s).trim()))) return;
        var y0 = n.y, p = { nip:String(n.s).trim(), nama:'', tgl:'', sts:'', gol:'', mkg:'', npwp:'', rek:'', f:{}, lebih:[] }, sp = 10;
        items.forEach(function (it) { if (it.x < 200 && /^\d{2}-\d{2}-\d{4}$/.test(String(it.s).trim()) && it.y > y0 + 5 && it.y < y0 + 15) sp = it.y - y0; });   // jarak baris (baris tanggal lahir di atas NIP)
        var dekat = function (it, i) { return Math.abs(it.y - (y0 + (2 - i) * sp)) <= sp * 0.45; };
        items.forEach(function (it) {
          var t = String(it.s).trim(); if (!t) return;
          if (it.x < 200) {
            if (dekat(it, 0) && !angkaPdf(t) && !p.nama) p.nama = t.replace(/\s+/g, ' ');
            else if (dekat(it, 1) && /^\d{2}-\d{2}-\d{4}$/.test(t)) p.tgl = t;
            else if (dekat(it, 3)) { var g = t.match(/\(\s*\w+\s*-\s*(\w+)\s*\)\s*MKG\s*:\s*(\d+)/i); if (g) { p.gol = g[1]; p.mkg = g[2]; } }
            else if (dekat(it, 4) && /^\d{15,16}$/.test(t)) p.npwp = t;
          } else if (it.x < 265) { if (dekat(it, 0) && /^(TK|K|HB)\s*-\s*\d/.test(t)) p.sts = t.replace(/\s+/g, ''); }
        });
        kepala.baris.forEach(function (b, i) {
          var nilai = items.filter(function (it) { return it.x >= 265 && dekat(it, i) && angkaPdf(it.s) !== null; });
          nilai.forEach(function (v) {
            if (v.x >= 727 && String(v.s).indexOf(',') < 0 && String(v.s).length >= 8) return;   // nomor rekening
            var c = tengah(v), best = null, jarak = 45;
            b.l.forEach(function (l) { var d = Math.abs(l.c - c); if (d < jarak && p.f[l.f] === undefined) { jarak = d; best = l; } });
            if (best) p.f[best.f] = angkaPdf(v.s); else p.lebih.push(angkaPdf(v.s));
          });
        });
        items.forEach(function (it) { var t = String(it.s).trim(); if (it.x >= 727 && /^\d{8,}$/.test(t) && it.y <= y0 + sp && it.y >= y0 - 4 * sp) p.rek = t; });
        if (p.f.bersih === undefined && p.lebih.length) p.f.bersih = p.lebih[p.lebih.length - 1];
        var F = function (k) { return Number(p.f[k]) || 0; }, jm = 0, jp = 0;
        MASUK_PDF.forEach(function (k) { jm += F(k); }); POTONG_PDF.forEach(function (k) { jp += F(k); });
        p.cek = [];
        if (p.f.kotor === undefined) p.cek.push('jumlah kotor tidak terbaca');
        else if (jm !== F('kotor')) p.cek.push('rincian penghasilan ' + rp(jm) + ' ≠ kotor ' + rp(F('kotor')));
        if (p.f.pot !== undefined && jp !== F('pot')) p.cek.push('rincian potongan ' + rp(jp) + ' ≠ jumlah potongan ' + rp(F('pot')));
        if (p.f.bersih === undefined) p.cek.push('jumlah bersih tidak terbaca');
        else if (F('kotor') - F('pot') !== F('bersih')) p.cek.push('kotor − potongan ≠ bersih');
        hasil.peg.push(p);
      });
    });
    return hasil;
  }
  var KOLOM_SIMGAJI = ['NIP Pegawai','Nama Pegawai','NIK Pegawai','NPWP Pegawai','Tanggal Lahir Pegawai','Tipe Jabatan','Nama Jabatan','Eselon','Status ASN','golongan','Masa Kerja Golongan','Alamat','Status Pernikahan','Jumlah Istri_Suami','Jumlah Anak','Jumlah Tanggungan','Pasangan PNS','NIP Pasangan','Kode Bank','Nama Bank','Nomor Rekening Bank Pegawai','Gaji Pokok','Perhitungan Suami_Istri','Perhitungan Anak','Tunjangan Keluarga','Tunjangan Jabatan','Tunjangan Fungsional','Tunjangan Fungsional Umum','Tunjangan Beras','Tunjangan PPh','Pembulatan Gaji','Iuran Jaminan Kesehatan','Iuran Jaminan Kecelakaan Kerja','Iuran Jaminan Kematian','Iuran Simpanan Tapera','Iuran Pensiun','Tunjangan Khusus Papua','Tunjangan Jaminan Hari Tua','Potongan IWP','Potongan PPh 21','Zakat','Bulog','Jumlah Gaji dan Tunjangan','Jumlah Potongan','Jumlah Ditransfer','Nama Satker'];
  /** Satu baris SIMGAJI dari hasil PDF; data pribadi (NIK, alamat, jabatan, rekening, satker) diambil dari gaji induk terakhir bila ada. */
  function barisDariPdf(p, kolom, dasar, satkerPdf) {
    var o = dasar ? dasar.slice() : kolom.map(function () { return null; }), ix = function (n) { return kolom.indexOf(n); };
    var set = function (n, v) { var i = ix(n); if (i >= 0) o[i] = v; };
    for (var i = ix('Gaji Pokok'); i >= 0 && i <= ix('Jumlah Ditransfer'); i++) if (typeof o[i] === 'number' || o[i] === null) o[i] = 0;
    if (!dasar) {
      var stsK = /^K/.test(p.sts), anak = Number((p.sts.match(/(\d)$/) || [])[1] || 0);
      set('NIP Pegawai', p.nip); set('Nama Pegawai', p.nama); set('NPWP Pegawai', p.npwp); set('Tanggal Lahir Pegawai', p.tgl);
      set('Status ASN', H.asnDariNip(p.nip) === 'P3K' ? '2' : '1'); set('golongan', p.gol); set('Masa Kerja Golongan', Number(p.mkg) || 0);
      set('Status Pernikahan', stsK ? '1' : '2'); set('Jumlah Istri_Suami', stsK ? 1 : 0); set('Jumlah Anak', anak); set('Jumlah Tanggungan', anak + (stsK ? 1 : 0));
      set('Nomor Rekening Bank Pegawai', p.rek); set('Nama Satker', satkerPdf);
    }
    var F = function (k) { return Number(p.f[k]) || 0; };
    set('Gaji Pokok', F('gp')); set('Perhitungan Suami_Istri', F('istri')); set('Perhitungan Anak', F('anak')); set('Tunjangan Keluarga', F('istri') + F('anak'));
    set('Tunjangan Jabatan', F('eselon')); set('Tunjangan Fungsional', F('fung')); set('Tunjangan Fungsional Umum', F('fu') + F('khusus') + F('terpencil') + F('tkd'));
    set('Tunjangan Beras', F('beras')); set('Tunjangan PPh', F('tpph')); set('Pembulatan Gaji', F('bul'));
    set('Iuran Jaminan Kesehatan', F('bpjs')); set('Iuran Jaminan Kecelakaan Kerja', F('jkk')); set('Iuran Jaminan Kematian', F('jkm')); set('Iuran Simpanan Tapera', F('tapera'));
    set('Tunjangan Jaminan Hari Tua', F('iwp8')); set('Potongan IWP', F('iwp1')); set('Potongan PPh 21', F('pph')); set('Bulog', F('pBulog'));
    set('Jumlah Gaji dan Tunjangan', F('kotor')); set('Jumlah Potongan', F('pot')); set('Jumlah Ditransfer', F('bersih'));
    return o;
  }
  /** Gabung pegawai yang sama dalam satu kali unggah (mis. susulan Oktober + November) menjadi satu baris. */
  function gabungPeg(list) {
    var o = {}, urut = [];
    list.forEach(function (p) {
      var a = o[p.nip]; if (!a) { o[p.nip] = a = JSON.parse(JSON.stringify(p)); a.sumber = [p.sumber]; a.cek = p.cek.slice(); urut.push(p.nip); return; }
      Object.keys(p.f).forEach(function (k) { a.f[k] = (Number(a.f[k]) || 0) + (Number(p.f[k]) || 0); });
      a.sumber.push(p.sumber); a.cek = a.cek.concat(p.cek);
    });
    return urut.map(function (k) { return o[k]; });
  }
  function kunciSatker(t) { return String(t || '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim(); }
  /** Tebak SKPD dari isi PDF: cari nama satker/unit yang dikenal (peta satker + aturan sekolah, camat, DPRD, puskesmas). */
  function tebakSkpdIsi(potongan, peta, daftar) {
    var calon = [];
    potongan.forEach(function (t) { var m = t.match(/^\s*\[(.*?)\]\s*(.*)$/); if (m) { calon.push(m[1], m[2]); } else calon.push(t); });
    var aturan = [[/\bGURU\b|\bSD NEGERI\b|\bSLTP\b|^SDN?\b|^SMP\b|TAMAN KANAK/, 'DISDIK'], [/SEK[RE]+TARIAT DPRD|^DPRD\b/, 'SEKRETARIAT DPRD'],
      [/^KELURAHAN\b/, 'KECAMATAN AMUNTAI TENGAH'], [/^PUSKESMAS\b/, 'DINKES'], [/^BAGIAN\b/, 'SETDA'], [/^RSUD\b/, 'RSUD PB']];
    for (var i = 0; i < calon.length; i++) {
      var k = kunciSatker(calon[i]); if (k.length < 4) continue;
      if (peta[k] && daftar.indexOf(peta[k]) >= 0) return { skpd:peta[k], dari:calon[i].trim() };
      var cm = k.match(/\bCAMAT (.+)$/); if (cm && daftar.indexOf('KECAMATAN ' + cm[1]) >= 0) return { skpd:'KECAMATAN ' + cm[1], dari:calon[i].trim() };
      for (var j = 0; j < aturan.length; j++) if (aturan[j][0].test(k) && daftar.indexOf(aturan[j][1]) >= 0) return { skpd:aturan[j][1], dari:calon[i].trim() };
    }
    return null;
  }
  function keBase64(buf) { var b = new Uint8Array(buf), s = ''; for (var i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768)); return btoa(s); }
  function dariBase64(t) { var s = atob(t), b = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; }
  function bacaBuffer(f) { return new Promise(function (ok, gagal) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = function () { gagal(new Error('Gagal membaca ' + f.name)); }; r.readAsArrayBuffer(f); }); }
  function pilihDokumen(files) {
    if (!files.length) return;
    var siap = skpdDok.length ? Promise.resolve(skpdDok) : api('daftarSkpd').then(function (j) { return (skpdDok = j.skpd); });
    var petaP = api('getMap').then(function (j) { var o = {}; j.map.forEach(function (r) { o[kunciSatker(r[0])] = String(r[1]); }); return o; }).catch(function () { return {}; });
    var isiP = Promise.all(files.map(bacaBuffer)).then(function (bs) { return Promise.all(bs.map(function (b) { return halamanPdf(b); })).then(function (t) { return [bs, t]; }); });
    var data = { peg:[], kolom:KOLOM_SIMGAJI, dasar:{}, bulanPdf:{} };
    jalan('Membaca file…', Promise.all([siap, isiP, petaP]).then(function (x) {
      var pegAll = [];
      x[1][1].forEach(function (hal, i) { var g = bacaGajiPdf(hal); if (g.bulan) data.bulanPdf[BULAN[g.bulan] + ' ' + g.tahun] = 1;
        g.peg.forEach(function (p) { p.sumber = files[i].name; p.satkerPdf = p.satkerPdf || g.satker; pegAll.push(p); }); });
      data.peg = gabungPeg(pegAll);
      if (!data.peg.length) return x;
      return api('getBarisSimgaji', { tahun:S.tahun, nip:data.peg.map(function (p) { return p.nip; }) }).then(function (j) {
        if (j.kolom && j.kolom.length) data.kolom = j.kolom; data.dasar = j.data || {}; return x; });
    })).then(function (x) {
      var daftar = x[0], isi = x[1][0], teks = x[1][1].map(teksPdf), peta = x[2];
      var F = files.map(function (f, i) { var b = new Uint8Array(isi[i]);
        var salah = !b.length ? 'file kosong' : !(b[0] === 37 && b[1] === 80 && b[2] === 68 && b[3] === 70) ? 'bukan PDF' : b.length > 5 * 1024 * 1024 ? 'lebih dari 5 MB' : '';
        var dariIsi = salah ? null : tebakSkpdIsi(teks[i], peta, daftar), dariNama = dariIsi ? '' : tebakSkpdFile(f.name, daftar);
        return { nama:f.name, buf:isi[i], ukuran:b.length, salah:salah, tebak:dariIsi ? dariIsi.skpd : dariNama,
          ket:dariIsi ? 'dibaca dari isi PDF: ' + dariIsi.dari : dariNama ? 'ditebak dari nama file' : '' }; });
      var bisa = F.filter(function (f) { return !f.salah; });
      $('dHasil').innerHTML = (bisa.length > 1 ? '<div class="baris"><label>Samakan SKPD semua file ke <select id="dSama"><option value="">— pilih —</option>' + opsi(daftar) + '</select></label></div>' : '') +
        '<div class="tabel"><table><tr><th>File</th><th>Ukuran</th><th>Untuk SKPD</th></tr>' + F.map(function (f, i) {
        return '<tr><td>' + esc(f.nama) + '</td><td>' + rp(Math.ceil(f.ukuran / 1024)) + ' KB</td><td>' + (f.salah ? '<b style="color:#b00">Tidak bisa: ' + f.salah + '</b>' :
          '<select class="dSkpd" data-i="' + i + '" style="max-width:340px"><option value="">— pilih SKPD —</option>' + opsi(daftar, f.tebak) + '</select><br>' + (f.tebak ? '<small>(' + esc(f.ket) + ')</small>' : '<small style="color:#b00">belum bisa ditebak, pilih sendiri</small>')) + '</td></tr>';
      }).join('') + '</table></div>' +
        tabelDataPdf(data) +
        (bisa.length ? '<button id="dKirim">Simpan ' + bisa.length + ' file PDF' + (data.peg.length ? ' + data gaji ' + data.peg.filter(function (p) { return !p.cek.length; }).length + ' pegawai' : '') + ': ' + BULAN[$('gBln').value] + ' ' + S.tahun + ' – ' + $('gJns').selectedOptions[0].text + '</button>' : '');
      if (!$('dKirim')) return;
      if ($('dSama')) $('dSama').onchange = function () { var v = this.value; if (v) Array.prototype.forEach.call(document.querySelectorAll('.dSkpd'), function (x) { x.value = v; }); };
      $('dKirim').onclick = function () {
        var pilih = {}, kurang = [];
        Array.prototype.forEach.call(document.querySelectorAll('.dSkpd'), function (sel) { var i = Number(sel.getAttribute('data-i')); pilih[i] = sel.value; if (!sel.value) kurang.push(F[i].nama); });
        if (kurang.length) { alert('SKPD belum dipilih untuk: ' + kurang.join(', ')); return; }
        var bln = Number($('gBln').value), jns = $('gJns').value, selesai = [], ganti = 0, pb = [], hasilData = null, revisi = [];
        var blnPdf = Object.keys(data.bulanPdf), dipilih = BULAN[bln] + ' ' + S.tahun;
        if (blnPdf.length && (blnPdf.length > 1 || blnPdf[0] !== dipilih)) { alert('Bulan di PDF (' + blnPdf.join(', ') + ') berbeda dengan Bulan yang dipilih (' + dipilih + '). Betulkan pilihan Bulan (atau Tahun) dulu, lalu klik Simpan lagi.'); return; }
        if (jns === 'INDUK' && data.peg.length) { alert('PDF berisi daftar gaji per pegawai. Untuk gaji induk pakai file Excel SIMGAJI di kartu atas; untuk PDF pilih jenis Susulan / Terusan / Rapel / Lainnya.'); return; }
        var lanjut = function () {
        var antre = F.map(function (f, i) { return f.salah ? null : function () {
          muat(true, 'Menyimpan ' + (selesai.length + 1) + ' dari ' + bisa.length + ': ' + f.nama);
          return api('uploadDokumen', { tahun:S.tahun, bulan:bln, jenis:jns, skpd:pilih[i], nama:f.nama, data:keBase64(f.buf) }).then(function (j) { if (j.ganti) { ganti++; if (revisi.indexOf(pilih[i]) < 0) revisi.push(pilih[i]); } selesai.push(f.nama + ' → ' + pilih[i]); }); }; }).filter(Boolean);
        var tujuan = []; F.forEach(function (f, i) { if (!f.salah && tujuan.indexOf(pilih[i]) < 0) tujuan.push(pilih[i]); });
        var baik = data.peg.filter(function (p) { return !p.cek.length; });
        if (baik.length) antre.push(function () {
          muat(true, 'Menyimpan data gaji ' + baik.length + ' pegawai dari PDF…');
          var wb = XLSX.utils.book_new(), aoa = [data.kolom].concat(baik.map(function (p) { return barisDariPdf(p, data.kolom, data.dasar[p.nip] ? JSON.parse(data.dasar[p.nip].data) : null, p.satkerPdf); }));
          XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), 'Sheet1');
          var wb2 = XLSX.read(XLSX.write(wb, { bookType:'xlsx', type:'array' }), { type:'array' });   // baca ulang seperti file Excel SIMGAJI
          return api('uploadGaji', { tahun:S.tahun, bulan:bln, jenis:jns, rows:parseGaji(wb2).rows, mentah:mentahGaji(wb2), mode:'NIP', beritahu:false }).then(function (j) { hasilData = j; (j.revisiGrup || []).forEach(function (k) { if (revisi.indexOf(k) < 0) revisi.push(k); }); });
        });
        if ($('gBeritahu').checked) antre.push(function () { muat(true, 'Mengirim pemberitahuan…'); return api('kirimPemberitahuan', { tahun:S.tahun, bulan:bln, jenis:jns, skpd:tujuan, revisi:revisi }).then(function (h) { pb.push(h); }, function (e) { pb.push({ skpd:[], gagal:['Pemberitahuan gagal: ' + (e.message || e)] }); }); });
        jalan('Menyimpan…', antre.reduce(function (p, fn) { return p.then(fn); }, Promise.resolve())).then(function () {
          var gagalData = data.peg.filter(function (p) { return p.cek.length; });
          pesan($('dHasil'), gagalData.length ? 'peringatan' : 'info', 'Tersimpan ' + selesai.length + ' file PDF (' + BULAN[bln] + ' ' + S.tahun + ', ' + esc(jns) + ')' + (ganti ? ', ' + ganti + ' di antaranya mengganti file bernama sama' : '') + ':<ul style="margin:6px 0 0 18px">' + selesai.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>' +
            (hasilData ? '<b>Data gaji dari PDF tersimpan</b>: ' + baik.length + ' pegawai (total ' + rp(hasilData.jumlah) + ' baris di ' + esc(hasilData.kode) + '), ikut dihitung pajaknya dan bisa diunduh SKPD dalam format SIMGAJI.' + ((hasilData.satkerTanpaPeta || []).length ? '<br><b>Satker belum punya SKPD:</b> ' + hasilData.satkerTanpaPeta.map(esc).join('; ') : '') : '') +
            (gagalData.length ? '<br><b style="color:#b00">Data gaji TIDAK disimpan</b> untuk ' + gagalData.map(function (p) { return esc(p.nama) + ' (' + esc(p.cek.join('; ')) + ')'; }).join(', ') + '. Kirim PDF-nya ke admin aplikasi untuk dicek.' : '') +
            (pb.length ? teksOtomatis(pb) : '<br><small>Pemberitahuan tidak dikirim (centang dimatikan).</small>'));
          $('gFile').value = ''; muatDokumen();
        }, function () { pesan($('dHasil'), 'galat', 'Berhenti di tengah. Yang sudah tersimpan: ' + (selesai.length ? selesai.map(esc).join('; ') : 'belum ada') + '. Pilih file lagi untuk melanjutkan.'); muatDokumen(); });
        };
        if (!data.peg.length) return lanjut();
        // Data gaji per NIP di bulan & jenis yang sama DIGANTI saat disimpan: beri tahu dulu bila angkanya berbeda (mis. rapel kedua untuk orang yang sama).
        jalan('Memeriksa data yang sudah tersimpan…', api('getSimgaji', { tahun:S.tahun, bulan:bln, jenis:jns })).then(function (j) {
          var ik = (j.kolom || []).indexOf('Jumlah Gaji dan Tunjangan'), ada = {}; (j.rows || []).forEach(function (r) { var d = JSON.parse(r[4]); ada[r[0]] = ik >= 0 ? Number(d[ik]) || 0 : 0; });
          var beda = data.peg.filter(function (p) { return !p.cek.length && ada[p.nip] !== undefined && ada[p.nip] !== Number(p.f.kotor); });
          if (beda.length && !confirm('Pegawai ini SUDAH punya data ' + jns + ' ' + BULAN[bln] + ' ' + S.tahun + ' dengan angka berbeda:\n' + beda.slice(0, 8).map(function (p) { return '• ' + p.nama + ': tersimpan ' + rp(ada[p.nip]) + ', file ini ' + rp(p.f.kotor); }).join('\n') + '\n\nOK = angka lama DIGANTI angka file ini.\nBatal = tidak disimpan. Kalau file ini tambahan (bukan pengganti), pilih SEMUA PDF pegawai itu sekaligus supaya dijumlahkan.')) return;
          lanjut();
        });
      };
    });
  }
  /** Tabel pegawai yang angkanya terbaca dari PDF (dicek kotor & bersih). */
  function tabelDataPdf(data) {
    if (!data.peg.length) return '';
    var F = function (p, k) { return Number(p.f[k]) || 0; }, ok = data.peg.filter(function (p) { return !p.cek.length; }).length;
    return '<h3 style="margin:16px 0 6px">Data gaji terbaca dari PDF (' + data.peg.length + ' pegawai)</h3>' +
      '<div class="info">Angka dibaca langsung dari PDF dan dicek: rincian penghasilan = jumlah kotor, kotor − potongan = bersih. Data pribadi (NIK, alamat, rekening, satker) diambil dari gaji induk terakhir pegawai itu. Data ini ikut dihitung pajaknya dan bisa diunduh SKPD dalam format SIMGAJI.</div>' +
      '<div class="tabel"><table><tr><th>Nama / NIP</th><th>Gaji induk terakhir</th><th>Kotor</th><th>Potongan</th><th>PPh</th><th>Bersih</th><th>Cek</th></tr>' + data.peg.map(function (p) {
        var d = data.dasar[p.nip];
        return '<tr><td>' + esc(p.nama) + '<br><small>' + esc(p.nip) + (p.sumber.length > 1 ? ' · gabungan ' + p.sumber.length + ' PDF' : '') + '</small></td><td>' + (d ? esc(BULAN[d.bulan] + ' ' + d.tahun) : '<small>tidak ada, data pribadi dari PDF</small>') + '</td>' +
          '<td>' + rp(F(p, 'kotor')) + '</td><td>' + rp(F(p, 'pot')) + '</td><td>' + rp(F(p, 'pph')) + '</td><td>' + rp(F(p, 'bersih')) + '</td><td>' + (p.cek.length ? '<b style="color:#b00">✗ ' + esc(p.cek.join('; ')) + '</b>' : '✓ cocok') + '</td></tr>';
      }).join('') + '</table></div>' + (ok < data.peg.length ? '<div class="peringatan">' + (data.peg.length - ok) + ' pegawai angkanya tidak cocok: PDF-nya tetap disimpan, tapi data gajinya tidak.</div>' : '');
  }
  /** Ringkasan pemberitahuan otomatis setelah unggah. */
  function teksOtomatis(list) {
    var skpd = [], email = 0, tanpa = [], gagal = [], rv = [];
    list.forEach(function (h) { if (!h) return; skpd = skpd.concat(h.skpd || []); email += h.email || 0; tanpa = tanpa.concat(h.tanpaEmail || []); gagal = gagal.concat(h.gagal || []); rv = rv.concat(h.revisi || []); });
    if (!list.length) return '<br><small>Pemberitahuan tidak dikirim (centang dimatikan).</small>';
    if (!skpd.length && !gagal.length) return '<br><small>Pemberitahuan: tidak ada akun SKPD untuk data di file ini.</small>';
    return '<br><b>Pemberitahuan otomatis</b> terkirim ke ' + skpd.length + ' SKPD di aplikasi' + (email ? ', ' + email + ' di antaranya juga lewat email' : '') + ': ' + skpd.map(function (k) { return esc(k) + (rv.indexOf(k) >= 0 ? ' <b>(revisi: diminta unduh ulang)</b>' : ''); }).join(', ') + '.' +
      (tanpa.length ? '<br><small>Belum punya email (hanya di aplikasi): ' + tanpa.map(esc).join(', ') + '. Email bisa diisi di kartu Kirim ulang pemberitahuan.</small>' : '') +
      (gagal.length ? '<br><b style="color:#b00">Email gagal:</b> ' + gagal.map(esc).join('; ') : '');
  }
  function cekPemberitahuan() {
    var bln = Number($('nBln').value), jns = $('nJns').value, teks = BULAN[bln] + ' ' + S.tahun + ' – ' + $('nJns').selectedOptions[0].text;
    jalan('Mencari SKPD penerima…', api('cekPemberitahuan', { tahun:S.tahun, bulan:bln, jenis:jns })).then(function (j) {
      if (!j.rows.length) { pesan($('nHasil'), 'peringatan', 'Belum ada data ' + esc(teks) + ' (gaji maupun PDF), jadi belum ada SKPD yang perlu diberi tahu.'); return; }
      var tanpa = j.rows.filter(function (r) { return !r.email && !r.emailAkun; }).length;
      $('nHasil').innerHTML = '<div class="tabel"><table><tr><th><input type="checkbox" id="nSemua" checked></th><th>SKPD</th><th>Data gaji</th><th>PDF</th><th>Email dari akun SKPD</th><th>Email tambahan (boleh lebih dari satu, pisahkan koma)</th><th>Sudah diberi tahu</th></tr>' + j.rows.map(function (r, i) {
        return '<tr><td><input type="checkbox" class="nPilih" data-i="' + i + '"' + (r.sudah ? '' : ' checked') + '></td><td>' + esc(r.skpd) + '</td><td>' + (r.gaji ? rp(r.gaji) + ' pegawai' : '-') + '</td><td>' + (r.pdf ? r.pdf + ' file' : '-') + '</td>' +
          '<td>' + (r.emailAkun ? esc(r.emailAkun) : '<small>belum diisi</small>') + '</td><td><input class="nEmail" data-i="' + i + '" value="' + esc(r.email) + '" placeholder="boleh kosong" style="min-width:240px"></td><td>' + (r.sudah ? esc(r.sudah) : '-') + '</td></tr>';
      }).join('') + '</table></div>' +
        (tanpa ? '<div class="peringatan">' + tanpa + ' SKPD belum punya email: tetap dapat pemberitahuan di aplikasi, tapi tidak dapat email. Isi kolom email di atas kalau ada (tersimpan untuk berikutnya).</div>' : '') +
        (j.kuota >= 0 ? '<div class="info">Sisa kuota email Google hari ini: <b>' + j.kuota + '</b> alamat.</div>' : '') +
        '<button id="nKirim">Kirim ulang ke SKPD yang dicentang: ' + esc(teks) + '</button><div class="baris"><button id="nSimpanEmail" class="ke2">Simpan email saja (tanpa kirim)</button></div>';
      $('nSemua').onchange = function () { var c = this.checked; Array.prototype.forEach.call(document.querySelectorAll('.nPilih'), function (x) { x.checked = c; }); };
      $('nSimpanEmail').onclick = function () { Array.prototype.forEach.call(document.querySelectorAll('.nPilih'), function (x) { x.checked = false; }); kirim(true); };
      $('nKirim').onclick = function () { kirim(false); };
      function kirim(emailSaja) {
        var skpd = [], email = {};
        Array.prototype.forEach.call(document.querySelectorAll('.nEmail'), function (x) { var r = j.rows[Number(x.getAttribute('data-i'))]; if (x.value.trim() !== r.email) email[r.skpd] = x.value.trim(); });
        Array.prototype.forEach.call(document.querySelectorAll('.nPilih'), function (x) { if (x.checked) skpd.push(j.rows[Number(x.getAttribute('data-i'))].skpd); });
        var salahEmail = Object.keys(email).filter(function (k) { return email[k] && email[k].split(/[,;\s]+/).filter(Boolean).some(function (a) { return !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(a); }); });
        if (salahEmail.length) { alert('Alamat email tidak sah untuk: ' + salahEmail.join(', ')); return; }
        if (!skpd.length && !emailSaja) { alert('Belum ada SKPD yang dicentang.'); return; }
        jalan('Mengirim pemberitahuan ke ' + skpd.length + ' SKPD…', api('kirimPemberitahuan', { tahun:S.tahun, bulan:bln, jenis:jns, skpd:skpd, email:email })).then(function (h) {
          pesan($('nHasil'), h.gagal.length ? 'peringatan' : 'info', 'Pemberitahuan <b>' + esc(teks) + '</b> terkirim ke ' + h.aplikasi + ' SKPD di aplikasi, dan ' + h.email + ' SKPD lewat email.' +
            (h.tanpaEmail.length ? '<br>Tanpa email (hanya di aplikasi): ' + h.tanpaEmail.map(esc).join(', ') : '') +
            (h.gagal.length ? '<br><b>Email gagal:</b> ' + h.gagal.map(esc).join('; ') : '') + (h.kuota >= 0 ? '<br>Sisa kuota email hari ini: ' + h.kuota : ''));
          if (emailSaja) pesan($('nHasil'), 'info', 'Email SKPD tersimpan. Berikutnya pemberitahuan otomatis akan ikut dikirim ke email itu.');
        });
      }
    });
  }
  /** Pemberitahuan di atas halaman untuk SKPD (muncul saat buka aplikasi, bisa ditutup). */
  function tampilPemberitahuan() {
    var kotak = $('pbKotak');
    if (!kotak) { kotak = document.createElement('div'); kotak.id = 'pbKotak'; $('isi').parentNode.insertBefore(kotak, $('panduanHal') || $('isi')); }
    if (isAdmin() || isAnggaran() || isBpjs()) { kotak.innerHTML = ''; return; }
    var tutup = []; try { tutup = JSON.parse(localStorage.getItem('sipatuh_pb_' + S.user.USERNAME) || '[]'); } catch (e) {}
    var gambar = function () {
      var r = (S.pb || []).filter(function (x) { return tutup.indexOf(x[0]) < 0; });
      var satu = function (x) { var rev = /revisi/i.test(x[5]);
        return '<div class="pb' + (rev ? ' pb-rev' : '') + '"><div class="pb-t"><b>' + esc(x[5]) + '</b><small>' + esc(x[1]) + '</small>' + (rev ? '<p>' + esc(x[6]) + '</p>' : '') + '</div>' +
          '<div class="pb-b"><button class="pbGaji kecil" data-b="' + x[3] + '" data-j="' + esc(x[4]) + '" title="' + esc(x[6]) + '">Buka</button><button class="pbTutup ke2 kecil" data-id="' + esc(x[0]) + '">Tutup</button></div></div>'; };
      kotak.innerHTML = r.length ? '<div class="pb-kotak"><div class="pb-j">Pemberitahuan dari BPKAD</div>' + r.slice(0, 2).map(satu).join('') +
        (r.length > 2 ? '<details><summary>' + (r.length - 2) + ' pemberitahuan lain</summary>' + r.slice(2).map(satu).join('') + '</details>' : '') + '</div>' : '';
      Array.prototype.forEach.call(kotak.querySelectorAll('.pbTutup'), function (b) { b.onclick = function () {
        tutup.push(b.getAttribute('data-id')); try { localStorage.setItem('sipatuh_pb_' + S.user.USERNAME, JSON.stringify(tutup.slice(-50))); } catch (e) {} gambar(); }; });
      Array.prototype.forEach.call(kotak.querySelectorAll('.pbGaji'), function (b) { b.onclick = function () {
        var bl = b.getAttribute('data-b'), jn = b.getAttribute('data-j'); S.tab = 'gaji'; tampil();
        ['gdBln'].forEach(function (id) { if ($(id)) $(id).value = bl; }); ['gdJns'].forEach(function (id) { if ($(id)) $(id).value = jn; }); }; });
    };
    if (S.pb && S.pbUser === S.user.USERNAME) return gambar();
    S.pbUser = S.user.USERNAME; S.pb = [];
    api('listPemberitahuan').then(function (j) { S.pb = j.rows; gambar(); }).catch(function () {});
  }
  function muatDokumen() {
    var el = $('dDaftar'); if (!el) return;
    api('listDokumen', { tahun:S.tahun }).then(function (j) {
      if (!$('dDaftar')) return;
      var nmJ = {}; JENIS_GAJI.forEach(function (x) { nmJ[x[0]] = x[1]; });
      var rows = j.rows.slice().sort(function (a, b) { return b[1] - a[1] || String(a[3]).localeCompare(b[3]) || String(a[4]).localeCompare(b[4]); });
      if (!rows.length) { el.innerHTML = '<div class="info">Belum ada dokumen PDF ' + (isAdmin() ? '' : 'untuk SKPD ' + esc(S.user.NAMA_SKPD) + ' ') + 'di tahun ' + S.tahun + '.</div>'; return; }
      el.innerHTML = '<div class="tabel"><table><tr><th>Bulan</th><th>Jenis</th>' + (isAdmin() ? '<th>SKPD</th>' : '') + '<th>Nama file</th><th>Ukuran</th><th>Diunggah</th><th></th></tr>' + rows.map(function (r) {
        return '<tr><td>' + BULAN[r[1]] + '</td><td>' + esc(nmJ[r[2]] || r[2]) + '</td>' + (isAdmin() ? '<td>' + esc(r[3]) + '</td>' : '') + '<td>' + esc(r[4]) + '</td><td>' + rp(Math.ceil(r[5] / 1024)) + ' KB</td><td>' + esc(r[6]) + '</td>' +
          '<td><button class="dUnduh" data-id="' + esc(r[0]) + '">Unduh</button>' + (isAdmin() ? ' <button class="dHapus ke2" data-id="' + esc(r[0]) + '" data-nama="' + esc(r[4]) + '">Hapus</button>' : '') + '</td></tr>';
      }).join('') + '</table></div>';
      Array.prototype.forEach.call(el.querySelectorAll('.dUnduh'), function (b) { b.onclick = function () {
        jalan('Mengunduh…', api('getDokumen', { id:b.getAttribute('data-id') })).then(function (d) { simpanBlob(new Blob([dariBase64(d.data)], { type:'application/pdf' }), d.nama); });
      }; });
      Array.prototype.forEach.call(el.querySelectorAll('.dHapus'), function (b) { b.onclick = function () {
        if (!confirm('Hapus ' + b.getAttribute('data-nama') + '? SKPD tidak bisa mengunduhnya lagi.')) return;
        jalan('Menghapus…', api('hapusDokumen', { id:b.getAttribute('data-id') })).then(muatDokumen);
      }; });
    }).catch(function (e) { if ($('dDaftar')) pesan($('dDaftar'), 'galat', esc(e.message || e)); });
  }

  /* ---------- kumpulkan data setahun per pegawai ---------- */
  function susunPegawai(t) {
    var P = {};
    function peg(nip) { return P[nip] || (P[nip] = { nip:nip, nama:'', skpd:'', skpdGaji:'', asn:H.asnDariNip(nip), kawin:0, anak:0, bulan:{}, adaThr:false, adaG13:false, ptkpKoreksi:'', berhenti:null, _bInduk:0, _bTpp:0 }); }
    function bln(p, m) { return p.bulan[m] || (p.bulan[m] = { brutoGaji:0, pphGaji:0, dasarPensiun:0, dasarThr:0, brutoInduk:0, ekstraGaji:0, adaInduk:false, nilaiTpp:0, pphTpp:0, nilaiTppRutin:0, adaTpp:false, tppPerJenis:{} }); }
    t.gaji.forEach(function (r) { // BULAN,JENIS,NIP,NAMA,SKPD,GOL,KAWIN,ANAK,BRUTO,PPH,DASAR_PENSIUN,DASAR_THR,ASN
      var p = peg(r[2]), m = Number(r[0]), b = bln(p, m);
      p.nama = p.nama || r[3];
      b.brutoGaji += Number(r[8]) || 0; b.pphGaji += Number(r[9]) || 0;
      if (r[1] === 'INDUK') { b.adaInduk = true; b.brutoInduk += Number(r[8]) || 0; b.dasarPensiun = Number(r[10]) || 0; b.dasarThr = Number(r[11]) || 0;
        if (m >= p._bInduk) { p._bInduk = m; p.kawin = r[6]; p.anak = r[7]; p.skpdGaji = r[4]; p.nama = r[3]; p.gol = r[5]; if (r[12]) p.asn = r[12]; } }
      else b.ekstraGaji += Number(r[8]) || 0;
      if (r[1] === 'THR') p.adaThr = true; if (r[1] === 'G13') p.adaG13 = true;
    });
    t.tpp.forEach(function (r) { // BULAN,JENIS,NIP,NAMA,SKPD,NILAI_TPP,BPJS,PPH_TPP,BRUTO_TPP,ASN,METODE
      var p = peg(r[2]), m = Number(r[0]), b = bln(p, m);
      p.nama = p.nama || r[3];
      if (m >= p._bTpp) { p._bTpp = m; p.skpd = r[4]; }
      // TPP cara lama (tarif golongan, PPh final) tidak digabung ke TER bulanan maupun rampung
      if (r[10] === 'GOL' || r[10] === 'FILE') { b.tppFinal = (b.tppFinal || 0) + (Number(r[5]) || 0); b.pphTppFinal = (b.pphTppFinal || 0) + (Number(r[7]) || 0); b.jenisFinal = b.jenisFinal || {}; b.jenisFinal[r[1]] = true; return; }
      b.adaTpp = true; b.nilaiTpp += Number(r[5]) || 0; b.pphTpp += Number(r[7]) || 0;
      b.tppPerJenis[r[1]] = { nilai:Number(r[5]) || 0, pph:Number(r[7]) || 0 };
      if (r[1] === 'TPP') b.nilaiTppRutin += Number(r[5]) || 0;
      if (m >= p._bTpp) { p._bTpp = m; p.skpd = r[4]; }
    });
    (t.status || []).forEach(function (r) { var p = P[String(r[0])]; if (p) p.berhenti = { status:r[2], bulan:Number(r[3]) || 12, disetahunkan:r[4] === 'Y' }; });
    (t.ptkp || []).forEach(function (r) { var p = P[String(r[0])]; if (p) p.ptkpKoreksi = r[1]; });
    var adaG = {}; t.gaji.forEach(function (r) { if (r[1] === 'INDUK') adaG[Number(r[0])] = true; });
    Object.defineProperty(P, '_bulanAdaGaji', { value:adaG, enumerable:false });
    Object.keys(P).forEach(function (k) { var p = P[k]; p.skpd = p.skpd || p.skpdGaji; p.statusOto = H.statusOtomatis(p.nip, p.kawin, p.anak); p.status = p.ptkpKoreksi || p.statusOto; });
    return P;
  }

  /* ---------- HITUNG TPP ---------- */
  function vTpp() {
    $('isi').innerHTML = (isAdmin() ? '<div class="kartu"><h2>Unggah TPP banyak SKPD sekaligus</h2>' +
      '<div class="baris"><label>Bulan <select id="mBln">' + opsiBulan() + '</select></label><label>Jenis <select id="mJns">' + opsi(JENIS_TPP) + '</select></label>' +
      '<label>Cara hitung PPh <select id="mMode"><option value="FILE">Cara lama – pakai PPh dari file SKPD</option><option value="GOL">Cara lama – tarif golongan (final)</option><option value="TER">TER – digabung gaji</option></select></label>' +
      '<label>BPJS <select id="mBpjs"><option value="FILE">Pakai angka BPJS di file SKPD</option><option value="OTO">Hitung otomatis 1%</option></select></label>' +
      '<label>File TPP (Excel atau .zip, boleh banyak) <input type="file" id="mFile" accept=".xlsx,.xls,.zip" multiple></label></div>' +
      '<details class="ket"><summary>Cara SIPATUH memeriksa file</summary><div class="info">Untuk file TPP yang dikirim SKPD (format MASTER: NIP, NAMA, BRUTO, BPJS, PPH 21, DIBAYARKAN). SKPD ditebak dari nama file dan bisa diganti. ' +
      'SIPATUH <b>membetulkan NIP otomatis</b> dari data gaji: NIP rusak jadi angka (berakhiran 000), salah digit akhir, kosong, atau NIP milik orang lain (dicari dari nama, ditandai <b>mohon cek</b>). ' +
      'Total tiap file juga dicek dengan sheet REKAP TOTAL. Unduh daftar kesalahan untuk dikirim ke SKPD. Simpan ulang SKPD yang sama = data SKPD itu diganti.</div></details>' +
      '<div id="mPeta"></div><div id="mHasil"></div></div>' : '') +
      (isAdmin() ?       '<div class="kartu"><h2>Unggah TPP satu file</h2>' +
      '<div class="baris"><label>Bulan <select id="tBln">' + opsiBulan() + '</select></label><label>Jenis <select id="tJns">' + opsi(JENIS_TPP) + '</select></label>' +
      '<label>Cara hitung PPh <select id="tMode"><option value="TER">TER, digabung gaji (+ rampung)</option><option value="GOL">Cara lama: tarif golongan 0/5/15%</option><option value="FILE">Cara lama: PPh dari file</option></select></label>' +
      (isAdmin() ? '<label>SKPD <select id="tSkpd"><option value="__FILE__">Sesuai kolom SKPD di file (banyak SKPD)</option></select></label>' : '') +
      '<label>BPJS (1% pegawai) <select id="tBpjs"><option value="OTO">Hitung otomatis: 1% × TPP</option><option value="FILE">Pakai angka BPJS di file</option></select></label>' +
      '<label>Masa Desember / bulan berhenti <select id="tAkhir"><option value="RAMPUNG">Rampung (hitung setahun)</option><option value="BULANAN">Bulanan (TER biasa)</option></select></label>' +
      '<label>File TPP <input type="file" id="tFile" accept=".xlsx,.xls,.csv"></label><button class="ke2" id="tTemplate">Unduh template TPP</button><button class="ke2" id="tTersimpan">Unduh TPP tersimpan (file lengkap)</button><button class="ke2" id="tTT">Unduh tanda terima TPP</button></div>' +
      '<div id="tKunci"></div><details class="panduan"><summary>Cara mengisi dan keterangan</summary><ol><li>Unduh template TPP. NIP dan nama sudah terisi.</li><li>Isi kolom kuning: TPP Perbup, tambahan, nilai kinerja & absensi (NILAI TPP terhitung sendiri; boleh juga diketik langsung bila rincian kosong).</li><li>Unggah di sini, periksa, lalu Simpan.</li><li>Unduh <b>file lengkap</b> (PPh, BRUTO, DIBAYARKAN terisi) untuk pengajuan SIPD dan <b>tanda terima TPP</b> untuk ditandatangani pegawai.</li></ol><p>File format lama (BRUTO, BPJS, PPH 21, DIBAYARKAN) masih bisa dibaca: nilai TPP = BRUTO − PPH 21.</p><p>' +
      '<b>Cara TER</b>: digabung gaji, bulan <b>Desember</b> (atau bulan pegawai berhenti) otomatis dihitung <b>rampung</b>. <b>Cara lama</b>: PPh final tarif golongan, tidak ikut rampung.</p><p><b>Salah unggah?</b> Perbaiki file lalu unggah & simpan ulang bulan dan jenis yang sama: data SKPD itu bulan itu <b>diganti seluruhnya</b>.</p></details><div id="tHasil"></div></div>'
        + '<div class="kartu"><h2>Cek data gaji yang dipakai menghitung pajak</h2><div class="baris">' +
      '<label>Bulan <select id="cgBln">' + opsiBulan() + '</select></label><label>Jenis gaji <select id="cgJns">' + opsi(JENIS_GAJI) + '</select></label>' +
      (isAdmin() ? '<label>SKPD <select id="cgSkpd"><option value="">Semua SKPD</option></select></label>' : '') +
      '<button id="gdBtn" class="ke2">Unduh data gaji untuk cek pajak</button></div>' +
      '<div class="info">Pajak TPP dihitung bersama gaji, jadi SIPATUH memakai golongan, status keluarga (PTKP), bruto & PPh gaji dari data gaji. Unduh file ini bila ingin mengecek data tersebut (misal status kawin/anak atau golongan salah). File ini bukan untuk SIPD.</div><div id="cgHasil"></div></div>'
      : '<div class="kartu"><h2>TPP Bulanan ' + esc(rapi(S.user.NAMA_SKPD)) + '</h2>' +
        '<div class="langkah"><span class="no">1</span><div class="isi"><b>Pilih bulan & jenis TPP</b><div class="baris"><label>Bulan <select id="tBln">' + opsiBulan() + '</select></label><label>Jenis <select id="tJns">' + opsi(JENIS_TPP) + '</select></label>' +
        '<label class="sembunyi">Cara hitung PPh <select id="tMode"><option value="TER">TER</option><option value="GOL">Cara lama – tarif golongan</option><option value="FILE">Pakai PPh dari file</option></select></label>' +
        '<label class="sembunyi">BPJS <select id="tBpjs"><option value="OTO">Hitung otomatis 1%</option><option value="FILE">Angka file</option></select></label>' +
        '<label class="sembunyi">Masa Desember <select id="tAkhir"><option value="RAMPUNG">Rampung</option><option value="BULANAN">Bulanan</option></select></label></div><div id="tStatus"></div><div id="tBatas"></div><div id="tKunci"></div></div></div>' +
        '<div class="langkah"><span class="no">2</span><div class="isi"><b>Unduh template, isi kolom kuning</b><div class="kecil">NIP, nama, dan jabatan sudah terisi. Isi kolom kuning saja; PPh, BPJS, dan bersih dihitung SIPATUH.</div><details class="ket"><summary>Contoh pengisian</summary><div class="info">Isi <b>TPP Perbup</b> (dan tambahan pelaksanaan tugas, kondisi kerja, atau kelangkaan profesi bila ada), <b>nilai kinerja (%)</b>, dan <b>absensi (%)</b>.<br>NILAI TPP = jumlah TPP × (60% × kinerja + 40% × absensi). Contoh: TPP 7.000.000, kinerja 100%, absensi 96,5% menjadi 6.902.000.<br>Pegawai yang tidak dapat TPP: isi TPP Perbup 0.</div></details>' +
        '<div class="baris"><button id="tTemplate">Unduh template TPP</button></div></div></div>' +
        '<div class="langkah"><span class="no">3</span><div class="isi"><b>Unggah file, periksa hasilnya, lalu klik Simpan</b><div class="kecil">Yang harus Anda betulkan ditandai merah.</div>' +
        '<div class="baris"><label>File TPP (Excel) <input type="file" id="tFile" accept=".xlsx,.xls"></label></div><div id="tHasil"></div></div></div>' +
        '<div class="langkah" id="tLangkah4"><span class="no">4</span><div class="isi"><b>Unduh file lengkap & tanda terima</b><div id="tSelesai"></div><div class="kecil">File lengkap dipakai untuk SIPD. Tanda terima untuk ditandatangani pegawai. Kalau ada yang salah, betulkan file lalu ulangi langkah 3.</div>' +
        '<div class="baris"><button id="tTersimpan">Unduh file lengkap</button><button class="ke2" id="tTT">Unduh tanda terima</button></div></div></div>' +
        '</div>');
    if (isAdmin()) api('daftarSkpd').then(function (j) { $('cgSkpd').innerHTML = '<option value="">Semua SKPD</option>' + opsi(j.skpd); });
    if (isAdmin()) $('mFile').onchange = function () { var fs = Array.prototype.slice.call(this.files); if (fs.length) jalan('Membuka file…', bukaZip(fs)).then(function (h) {
      if (!h.files.length) return pesan($('mPeta'), 'galat', 'Tidak ada file Excel (.xlsx) di file yang dipilih.');
      pilihTppMassal(h.files, h.lewat); }).catch(function (e) { pesan($('mPeta'), 'galat', esc(e.message)); }); };
    if (isAdmin()) api('daftarSkpd').then(function (j) { $('tSkpd').innerHTML = '<option value="__FILE__">Sesuai kolom SKPD di file (banyak SKPD)</option>' + opsi(j.skpd); });
    S.belumSimpan = '';
    $('tFile').onclick = function () { this.value = ''; }; // file bernama sama yang sudah dibetulkan tetap terbaca ulang
    if (!isAdmin()) {
      var mintaBln = S.tppBulan; S.tppBulan = 0; if (mintaBln) $('tBln').value = mintaBln;
      var gambarStatus = function (D) { var el = $('tStatus'); if (!el) return; var b = Number($('tBln').value), n = D.bulan[b].sudah[S.user.NAMA_SKPD];
        el.innerHTML = $('tJns').value !== 'TPP' ? '' : n ? '<div class="sukses">TPP ' + BULAN[b] + ' <b>sudah tersimpan</b>: ' + angka(n) + ' pegawai. Mengunggah lagi akan mengganti data itu.</div>' : '<div class="info">TPP ' + BULAN[b] + ' <b>belum tersimpan</b>.</div>'; };
      S.segarStatusTpp = function (awal) { ambilDasbor(false).then(function (D) { if (!$('tStatus')) return;
        if (awal && !mintaBln && !S.belumSimpan) { var akhirAda = 0, kosong = 0; for (var i = 1; i <= 12; i++) if (D.bulan[i].peg) { akhirAda = i; if (!kosong && !D.bulan[i].sudah[S.user.NAMA_SKPD]) kosong = i; } // langsung ke bulan yang belum diunggah
          var tuju = kosong || akhirAda; if (tuju && tuju !== Number($('tBln').value)) { $('tBln').value = tuju; $('tBln').dispatchEvent(new Event('change')); } }
        gambarStatus(D); }).catch(function () {}); };
      var gantiBln = function () { if (S.pindahTpl) return S.segarStatusTpp(false); $('tHasil').innerHTML = ''; $('tSelesai').innerHTML = ''; S.belumSimpan = ''; $('tFile').value = ''; $('tFile').dispatchEvent(new Event('change')); S.segarStatusTpp(false); };
      $('tBln').addEventListener('change', gantiBln); $('tJns').addEventListener('change', gantiBln);
      S.segarStatusTpp(true);
    }
    var aturAkhir = function () { $('tAkhir').parentNode.style.display = $('tMode').value === 'TER' ? '' : 'none'; };
    $('tMode').onchange = aturAkhir; aturAkhir();
    // Pengaturan tahun ini ditetapkan BPKAD (menu Pengaturan, Code.gs 1.9): SKPD wajib mengikuti, pilihan dikunci.
    $('tMode').parentNode.insertAdjacentHTML('beforebegin', '<div id="tAtur" style="flex-basis:100%;grid-column:1/-1"></div>');
    api('getPengaturan', { tahun:S.tahun }).then(function (j) {
      var a = j.atur || {}, el = $('tAtur'); if (!el) return;
      if ($('tBatas')) { var tb = function () { var x = $('tJns').value === 'TPP' && batasTpp(j.batas, Number($('tBln').value)), q = $('tBatas'); if (q) q.innerHTML = x ? '<div class="' + (x.sisa < 0 ? 'peringatan' : 'info') + '">' + x.teks + '.</div>' : ''; }; tb(); $('tBln').addEventListener('change', tb); $('tJns').addEventListener('change', tb); }
      if (a.caraPph) $('tMode').value = a.caraPph; if (a.caraBpjs) $('tBpjs').value = a.caraBpjs; if (a.akhir) $('tAkhir').value = a.akhir; aturAkhir();
      if (!isAdmin()) {
        ['tMode', 'tBpjs', 'tAkhir'].forEach(function (id) { $(id).disabled = true; });
        el.innerHTML = a.caraPph ? ''
          : '<div class="galat"><b>BPKAD belum menetapkan cara hitung PPh TPP tahun ' + S.tahun + '.</b> TPP belum bisa disimpan. Silakan hubungi BPKAD.</div>';
      } else el.innerHTML = '<div class="info">Pengaturan tahun ' + S.tahun + ' untuk SKPD: ' + (a.caraPph ? '<b>' + NAMA_CARA[a.caraPph] + '</b>' : '<b>belum ditetapkan</b> (SKPD belum bisa menyimpan)') + '. Ubah di menu <b>Pengaturan</b>. Pilihan di bawah untuk BPKAD sendiri.</div>';
    }).catch(function () {}); // Code.gs lama (belum 1.9): fitur belum ada
    // Kunci TPP per bulan & jenis (Code.gs 1.9): setelah laporan dibuat, SKPD tidak bisa mengganti data lagi.
    var cekKunci = function () {
      var bln = Number($('tBln').value), jns = $('tJns').value, el = $('tKunci'); if (!el) return;
      api('statusKunciTpp', { tahun:S.tahun, bulan:bln, jenis:jns }).then(function (j) {
        el.innerHTML = (j.kunci ? '<div class="peringatan"><b>' + esc(namaJenisTpp(jns)) + ' ' + BULAN[bln] + ' ' + S.tahun + '</b> sudah <b>DIKUNCI</b> BPKAD' + (j.waktu ? ' sejak ' + esc(j.waktu) : '') + ' karena laporannya sudah dibuat. ' + (isAdmin() ? 'SKPD tidak bisa menyimpan/mengganti. BPKAD tetap bisa.' : 'Data tidak bisa disimpan/diganti lagi. Bila ada perbaikan, hubungi BPKAD.') + '</div>' : '') +
          (isAdmin() ? '<div class="baris"><button class="ke2" id="tKunciBtn">' + (j.kunci ? 'Buka kunci ' : 'Kunci ') + esc(namaJenisTpp(jns)) + ' ' + BULAN[bln] + '</button></div>' : '');
        if ($('tKunciBtn')) $('tKunciBtn').onclick = function () {
          if (!confirm(j.kunci ? 'Buka kunci TPP ' + BULAN[bln] + '? SKPD bisa menyimpan/mengganti lagi.' : 'Kunci TPP ' + BULAN[bln] + ' (' + jns + ')?\n\nSetelah dikunci SKPD tidak bisa menyimpan/mengganti TPP bulan ini. Lakukan setelah laporan bulan ini selesai. BPKAD tetap bisa menyimpan dan bisa membuka kunci.')) return;
          jalan('Menyimpan…', api('kunciTpp', { tahun:S.tahun, bulan:bln, jenis:jns, kunci:!j.kunci })).then(cekKunci);
        };
      }).catch(function () { el.innerHTML = ''; }); // Code.gs lama (belum 1.9): fitur kunci belum ada
    };
    $('tBln').addEventListener('change', cekKunci); $('tJns').addEventListener('change', cekKunci); cekKunci();
    if ($('gdBtn')) $('gdBtn').onclick = function () {
      var bln = Number($('cgBln').value), jns = $('cgJns').value, skpd = isAdmin() ? $('cgSkpd').value : '';
      jalan('Mengambil data gaji…', api('getGaji', { tahun:S.tahun, bulan:bln, jenis:jns, milikSaja:true, skpd:skpd || undefined })).then(function (j) {
        if (!j.rows.length) return pesan($('cgHasil'), 'peringatan', 'Belum ada data gaji untuk bulan & jenis ini.');
        var data = [['NO','NIP','NAMA','SATKER','SKPD','GOL','KAWIN','JUMLAH ANAK','BRUTO (tanpa tunj. PPh)','PPH GAJI (TUNJ. PPH)','DASAR PENSIUN (GP+TK)','DASAR THR','ASN']];
        j.rows.forEach(function (r, i) { data.push([i + 1].concat(r.slice(1, 13))); });
        var nama = 'Data_gaji_cek_pajak_' + S.tahun + '_' + ('0' + bln).slice(-2) + '_' + jns + '_' + String(skpd || (isAdmin() ? 'SEMUA' : S.user.NAMA_SKPD)).replace(/[^A-Za-z0-9]+/g, '_') + '.xlsx';
        unduhXlsx(nama, [{ nama:'Gaji', data:data, lebar:[5,20,30,34,26,5,6,6,16,14,14,14,8] }]);
        pesan($('cgHasil'), 'info', 'Terunduh <b>' + esc(nama) + '</b> (' + rp(j.rows.length) + ' pegawai). Isinya data gaji yang dipakai SIPATUH menghitung pajak TPP: golongan, status keluarga, bruto & PPh gaji. Bukan untuk SIPD.');
      });
    };
    $('tTemplate').onclick = function () {
      var sk = isAdmin() ? $('tSkpd').value : S.user.NAMA_SKPD;
      if (isAdmin() && sk === '__FILE__' && !confirm('Buat template untuk SEMUA SKPD (satu file .zip)?\n\nUntuk satu SKPD saja, pilih SKPD-nya dulu di pilihan SKPD.')) return;
      unduhTemplateTpp(Number($('tBln').value), sk === '__FILE__' ? null : sk);
    };
    $('tTT').onclick = function () {
      var sk = isAdmin() ? $('tSkpd').value : S.user.NAMA_SKPD, bln = Number($('tBln').value), jns = $('tJns').value;
      if (isAdmin() && sk === '__FILE__' && !confirm('Unduh tanda terima TPP SEMUA SKPD (satu file .zip)?\n\nUntuk satu SKPD saja, pilih SKPD-nya dulu.')) return;
      jalan('Mengambil TPP tersimpan…', api('getTpp', { tahun:S.tahun, bulan:bln, jenis:jns, skpd:isAdmin() && sk !== '__FILE__' ? sk : undefined })).then(function (j) {
        if (!j.rows.length) return pesan($('tHasil'), 'peringatan', 'Belum ada TPP ' + BULAN[bln] + ' (' + esc(jns) + ') yang tersimpan' + (isAdmin() && sk !== '__FILE__' ? ' untuk ' + esc(sk) : '') + '. Tanda terima dibuat dari TPP yang sudah disimpan.');
        unduhTandaTerima(j.rows.map(function (r) { return { nip:String(r[1]), nama:String(r[2] || ''), skpd:String(r[3] || ''), nilai:Number(r[4]) || 0, bpjs:Number(r[5]) || 0, pph:Number(r[6]) || 0, asn:String(r[11] || H.asnDariNip(r[1])), rinci:bacaRinciSimpan(r[14]) }; }), bln, isAdmin() ? sk : S.user.NAMA_SKPD);
      }).catch(function (e) { pesan($('tHasil'), 'galat', esc(e.message)); });
    };
    $('tTersimpan').onclick = function () {
      var sk = isAdmin() ? $('tSkpd').value : S.user.NAMA_SKPD, bln = Number($('tBln').value), jns = $('tJns').value;
      if (isAdmin() && sk === '__FILE__' && !confirm('Unduh TPP tersimpan SEMUA SKPD (satu file .zip)?\n\nUntuk satu SKPD saja, pilih SKPD-nya dulu.')) return;
      jalan('Mengambil TPP tersimpan…', api('getTpp', { tahun:S.tahun, bulan:bln, jenis:jns, skpd:isAdmin() && sk !== '__FILE__' ? sk : undefined })).then(function (j) {
        if (!j.rows.length) return pesan($('tHasil'), 'peringatan', 'Belum ada TPP ' + BULAN[bln] + ' (' + esc(jns) + ') yang tersimpan' + (isAdmin() && sk !== '__FILE__' ? ' untuk ' + esc(sk) : '') + '.');
        // JENIS,NIP,NAMA,SKPD,NILAI,BPJS,PPH,BRUTO,METODE,KAT,STATUS,ASN
        var met = String(j.rows[0][8] || ''), mode = met === 'GOL' ? 'GOL' : met === 'FILE' ? 'FILE' : 'TER';
        unduhLengkapTpp({ bln:bln, mode:mode, skpdPilih:isAdmin() ? sk : S.user.NAMA_SKPD, catatan:'TPP ' + BULAN[bln] + ' ' + S.tahun + ' yang TERSIMPAN di SIPATUH (PPh 21 sudah dihitung). Diunduh ' + new Date().toLocaleString('id-ID') + '.',
          rows:j.rows.map(function (r) { return { nip:String(r[1]), nama:String(r[2] || ''), skpd:String(r[3] || ''), nilai:Number(r[4]) || 0, bpjs:Number(r[5]) || 0, pph:Number(r[6]) || 0, asn:String(r[11] || H.asnDariNip(r[1])), rinci:bacaRinciSimpan(r[14]) }; }) });
      }).catch(function (e) { pesan($('tHasil'), 'galat', esc(e.message)); });
    };
    $('tFile').onchange = function () {
      var f = this.files[0]; if (!f) return;
      var bln = Number($('tBln').value), jns = $('tJns').value, mode = $('tMode').value, akhir = $('tAkhir').value, caraBpjs = $('tBpjs').value;
      var skpdPilih = isAdmin() ? $('tSkpd').value : S.user.NAMA_SKPD;
      var dataFile;
      jalan('Membaca file TPP…', bacaFile(f)).then(function (wb) {
        dataFile = parseTpp(wb, true);
        var bt = dataFile.tpl ? Number(dataFile.tpl.BULAN) || 0 : 0;
        if (!isAdmin() && bt && bt !== bln && confirm('File ini dibuat untuk TPP ' + BULAN[bt] + ', tetapi bulan yang dipilih ' + BULAN[bln] + '.\n\nOK = pindah ke ' + BULAN[bt] + '.\nBatal = tetap ' + BULAN[bln] + '.')) { S.pindahTpl = true; $('tBln').value = bt; $('tBln').dispatchEvent(new Event('change')); S.pindahTpl = false; bln = bt; }
        dataFile.cek = cekTemplate(dataFile, bln, skpdPilih, mode);
        if (dataFile.cek.harus.length && !dataFile.rows.length) { pesan($('tHasil'), 'galat', dataFile.cek.html); throw { diam:true }; }
        if (!dataFile.rows.length) throw new Error('Tidak ada baris TPP yang terbaca. Pastikan ada kolom NIP dan NILAI TPP (atau BRUTO).');
        if (mode === 'FILE' && !dataFile.adaPph) throw new Error('Cara "pakai PPh dari file" butuh kolom PPH 21 di file.');
        dataFile.rows.forEach(function (r) { r.skpd = skpdPilih === '__FILE__' ? (r.skpd || (dataFile.tpl ? String(dataFile.tpl.SKPD) : '')) : skpdPilih; });
        return betulkanNip(dataFile.rows, bln);
      }).then(function (h) {
        var t = h.t;
        h.gagal.filter(function (r) { return !/^\d{18}$/.test(r.nip); }).forEach(function (r) { dataFile.dilewati.push('Baris ' + esc(r.nama) + ' (' + esc(r.sheet || '') + '): NIP "' + esc(r.nipFile || '(kosong)') + '" salah dan pegawainya tidak ditemukan di data gaji'); });
        dataFile.rows = dataFile.rows.filter(function (r) { return /^\d{18}$/.test(r.nip) || /^[A-Z]{2}\d+/.test(r.nip); });
        if (mode === 'TER' && h.bulanGaji !== bln) dataFile.cek.harus.push('Gaji induk <b>' + BULAN[bln] + '</b> belum diunggah BPKAD, jadi PPh TER (digabung gaji) belum bisa dihitung benar. Tunggu BPKAD mengunggah gaji, lalu unggah ulang file ini.');
        if (dataFile.tpl && h.perbaikan.length) dataFile.cek.otomatis.push(h.perbaikan.length + ' NIP salah sudah dibetulkan dari data gaji (lihat tabel di bawah). Betulkan juga di file Anda.');
        dataFile.info = htmlCek(dataFile.cek) + tabelPerbaikan(h.perbaikan, h.bulanGaji);
        S.hasilTpp = hitungTpp(dataFile, t, bln, jns, mode, skpdPilih, akhir, caraBpjs);
        S.hasilTpp.blokir = dataFile.cek.harus;
        tampilHasilTpp(bln, jns);
      }).catch(function (e) { if (e && e.diam) return; pesan($('tHasil'), 'galat', esc(e.message)); });
    };
  }

  /** Cek file yang diunggah SKPD terhadap template SIPATUH.
      harus = SKPD harus membetulkan file lalu unggah ulang (simpan diblokir untuk SKPD);
      otomatis = dibetulkan/ditangani SIPATUH, cukup diberi tahu. */
  function cekTemplate(d, bln, skpdPilih, mode) {
    var c = { harus:[], otomatis:[], tpl:!!d.tpl };
    if (!d.tpl) {
      c.otomatis.push('File ini bukan template SIPATUH (format lama). Tetap dibaca, tetapi mulai 2027 mohon pakai tombol <b>Unduh template TPP</b> agar tidak salah.');
    } else {
      var skF = String(d.tpl.SKPD || '').trim(), blF = Number(d.tpl.BULAN) || 0;
      if (skpdPilih !== '__FILE__' && skF && skF !== skpdPilih)
        c.harus.push('Template ini milik <b>' + esc(skF) + '</b>, bukan ' + esc(skpdPilih) + '. Unduh template SKPD Anda sendiri, isi, lalu unggah ulang.');
      if (Number(d.tpl.TAHUN) && Number(d.tpl.TAHUN) !== Number(S.tahun)) c.harus.push('Template ini untuk tahun <b>' + esc(d.tpl.TAHUN) + '</b>, tetapi tahun yang dipilih <b>' + S.tahun + '</b>. Ganti pilihan Tahun di kanan atas, lalu unggah ulang.');
      if (blF && blF !== bln) c.otomatis.push('Template ini untuk bulan <b>' + BULAN[blF] + '</b>, tetapi Bulan yang dipilih <b>' + BULAN[bln] + '</b>. Data akan disimpan sebagai ' + BULAN[bln] + '. Kalau salah, ganti pilihan Bulan lalu unggah ulang.');
      if (String(d.tpl.VERSI) !== TPL_VERSI) c.otomatis.push('Template versi lama (' + esc(d.tpl.VERSI) + '). Tetap dibaca; bulan depan unduh template baru.');
      if (d.adaPph && mode !== 'FILE') c.otomatis.push('Kolom PPh 21 diisi sendiri di file: <b>diabaikan</b>, PPh dihitung SIPATUH.');
      if (d.nol.length) c.otomatis.push(d.nol.length + ' pegawai bernilai TPP 0 tidak disimpan (tidak dapat TPP bulan ini): ' + d.nol.slice(0, 15).map(esc).join(', ') + (d.nol.length > 15 ? ', …' : ''));
      if (mode === 'FILE') c.harus.push('Template SIPATUH tidak berisi PPh. Pilih Cara hitung PPh "TER" atau "tarif golongan", lalu unggah ulang.');
    }
    d.salahNilai.forEach(function (x) { c.harus.push(esc(x) + '. Betulkan di file lalu unggah ulang.'); });
    if ((d.dilewati || []).length) c.otomatis.push(d.dilewati.length + ' baris tidak dibaca karena NIP kosong/salah (lihat daftar merah di bawah).');
    c.html = htmlCek(c); return c;
  }
  function htmlCek(c) {
    if (!c || (!c.harus.length && !c.otomatis.length)) return c && c.tpl ? '<div class="info"><b>Cek template: sesuai.</b> Tidak ada yang perlu dibetulkan.</div>' : '';
    return (c.harus.length ? '<div class="galat"><b>Harus dibetulkan SKPD, lalu unggah ulang (' + c.harus.length + '):</b><ol style="margin:4px 0 0 18px">' + c.harus.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ol></div>' : '') +
      (c.otomatis.length ? '<div class="peringatan"><b>Diperiksa SIPATUH (sudah ditangani, cukup diketahui):</b><ol style="margin:4px 0 0 18px">' + c.otomatis.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ol></div>' : '');
  }

  /** Betulkan NIP baris TPP dari data SIPATUH: gaji induk bulan itu (mundur bila belum ada) + TPP bulan lalu.
      Baris diubah langsung (r.nip, r.perbaikan). Hasil: {t (data setahun untuk hitung), perbaikan, gagal, indeks, bulanGaji}. */
  function betulkanNip(semua, bln) {
    var H = { perbaikan:[], gagal:[], indeks:null, bulanGaji:0, t:null };
    function ambilGaji(m) {
      if (m < 1) return Promise.resolve(null);
      return api('getGaji', { tahun:S.tahun, bulan:m, jenis:'INDUK' }).then(function (j) {
        if (!j.rows.length) return ambilGaji(m - 1);
        H.bulanGaji = m; return indeksGaji(j.rows.map(function (r) { return { nip:String(r[1]), nama:String(r[2] || ''), skpd:String(r[4] || '') }; }));
      });
    }
    return jalan('Mengambil data gaji & TPP bulan lalu…', Promise.all([ambilGaji(bln), api('getTahunan', { tahun:S.tahun, nips:semua.filter(function (r) { return r.nip; }).map(function (r) { return r.nip; }) }),
      bln > 1 ? api('getTpp', { tahun:S.tahun, bulan:bln - 1, jenis:'TPP' }) : Promise.resolve({ rows:[] })])).then(function (x) {
      var indeks = H.indeks = x[0], P0 = susunPegawai(x[1]);
      if (indeks) x[2].rows.forEach(function (r) { var n = String(r[1]); if (/^\d{18}$/.test(n) && !indeks.nip[n]) { // JENIS,NIP,NAMA,SKPD,...
        var g = { nip:n, nama:String(r[2] || ''), skpd:String(r[3] || ''), dariTpp:true }; indeks.semua.push(g); indeks.nip[n] = g;
        (indeks.p15[n.slice(0, 15)] = indeks.p15[n.slice(0, 15)] || []).push(g); var k = kunciNama(g.nama); (indeks.nama[k] = indeks.nama[k] || []).push(g); } });
      semua.forEach(function (r) {
        var p = P0[r.nip], g = indeks && indeks.nip[r.nip];
        if (g && miripNama(r.nama, g.nama) >= 0.6) return;                       // benar
        if (!g && p && miripNama(r.nama, p.nama) >= 0.6) return;               // ada di gaji bulan lain (pensiun/berhenti): biarkan
        var h = indeks && cariNipBenar(r.nip, r.nama, r.skpd, indeks);
        if (h) { r.perbaikan = { lama:r.nipFile || r.nip, cara:h.cara + (h.g.dariTpp ? ' (dari TPP ' + BULAN[bln - 1] + ')' : ''), cek:h.cek, namaGaji:String(h.g.nama).trim() }; r.nip = h.nip; H.perbaikan.push(r); }
        else if (!r.nip || !/^\d{18}$/.test(r.nip)) H.gagal.push(r);
      });
      var baru = H.perbaikan.map(function (r) { return r.nip; });
      return baru.length ? jalan('Mengambil data gaji NIP yang dibetulkan…', api('getTahunan', { tahun:S.tahun, nips:baru })).then(function (t2) {
        ['gaji', 'tpp', 'status', 'ptkp'].forEach(function (k) { x[1][k] = (x[1][k] || []).concat(t2[k] || []); }); return x[1]; }) : x[1];
    }).then(function (t) { H.t = t; return H; });
  }
  function tabelPerbaikan(perbaikan, bulanGaji) {
    return perbaikan.length ? '<h3>NIP dibetulkan otomatis dari data SIPATUH (gaji ' + (BULAN[bulanGaji] || '') + ' / TPP bulan lalu): ' + perbaikan.length + ' orang</h3><div class="tabel"><table><thead><tr><th>SKPD</th><th>Nama di file</th><th>NIP di file</th><th>NIP benar</th><th>Nama di data gaji</th><th>Keterangan</th></tr></thead><tbody>' +
      perbaikan.map(function (r) { return '<tr' + (r.perbaikan.cek ? ' class="merah"' : '') + '><td>' + esc(r.skpd) + '</td><td>' + esc(r.nama) + '</td><td>' + esc(r.perbaikan.lama || '(kosong)') + '</td><td>' + esc(r.nip) + '</td><td>' + esc(r.perbaikan.namaGaji) + '</td><td>' + esc(r.perbaikan.cara) + (r.perbaikan.cek ? ' — <b>mohon cek</b>' : '') + '</td></tr>'; }).join('') + '</tbody></table></div>' +
      '<div class="info">NIP di atas sudah diganti dengan NIP yang benar dan ikut disimpan. Betulkan juga di file SKPD agar bulan depan tidak salah lagi.</div>' : '';
  }

  /* ---------- TEMPLATE TPP PER SKPD (format 2027): NIP & nama dari data SIPATUH ----------
     Bentuk mengikuti file TPP SKPD: sheet PNS, P3K, REKAP TOTAL (Disdik: sheet per unit DISDIK/TK/SD/SMP; Dinkes: kolom SATKER).
     SKPD hanya mengisi NILAI TPP (setelah potongan absen, sebelum pajak). BPJS, BRUTO, DIBAYARKAN, TOTAL, REKAP TOTAL = rumus.
     PPh 21 dikosongkan: diisi SIPATUH saat file diunggah (unduh "file lengkap" setelah dihitung).
     Sheet INFO (tersembunyi) menyimpan SKPD, bulan, tahun agar SIPATUH bisa membaca file dengan pasti. */
  var TPL_VERSI = 'TPP-2027-4';
  function unitDisdik(satker) {
    var s = String(satker || '').toUpperCase().trim();
    if (/^SD/.test(s)) return 'SD'; if (/^SMP/.test(s)) return 'SMP'; if (/^(TAMAN|TK\b|PAUD|KB\b)/.test(s)) return 'TK'; return 'DISDIK';
  }
  /** Susun sheet untuk satu SKPD. pegawai: [{nip, nama, satker, asn, nilai, pph (null=kosong), batas, ket}] */
  /* Urutan template: jabatan (struktural per eselon -> fungsional tertentu per jenjang -> pelaksana) -> golongan tinggi ke rendah -> nama.
     Data jabatan dari file SIMGAJI tersimpan (kolom Tipe Jabatan, Nama Jabatan, Eselon, golongan). */
  var ROMAWI = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII'];
  function golAngka(g) {
    g = String(g || '').trim().toUpperCase(); var m;
    if ((m = g.match(/^([1-4])\s*\/?\s*([A-E])$/))) return Number(m[1]) * 10 + 'ABCDE'.indexOf(m[2]) + 1;          // SIMGAJI PNS: 3D
    if ((m = g.match(/^(IV|III|II|I)\s*\/\s*([A-E])$/))) return ROMAWI.indexOf(m[1]) * 10 + 'ABCDE'.indexOf(m[2]) + 1; // III/d
    if (/^\d{1,2}$/.test(g)) return Number(g);                                                                     // SIMGAJI P3K: 09
    if (ROMAWI.indexOf(g) > 0) return ROMAWI.indexOf(g);                                                              // IX
    return 0;
  }
  function golTeks(g) {
    g = String(g || '').trim().toUpperCase(); var m;
    if ((m = g.match(/^([1-4])([A-E])$/))) return ROMAWI[Number(m[1])] + '/' + m[2].toLowerCase();
    if (/^\d{1,2}$/.test(g) && ROMAWI[Number(g)]) return ROMAWI[Number(g)];
    return g;
  }
  function jenjangFungsional(nj) {
    if (/KEPALA/.test(nj)) return 0; if (/UTAMA/.test(nj)) return 1; if (/MADYA/.test(nj)) return 2; if (/MUDA/.test(nj)) return 3;
    if (/PERTAMA/.test(nj)) return 4; if (/PENYELIA/.test(nj)) return 5; if (/MAHIR|LANJUTAN/.test(nj)) return 6;
    if (/TERAMPIL|PELAKSANA/.test(nj)) return 7; if (/PEMULA/.test(nj)) return 8; return 5;
  }
  /** Peta NIP -> {grup, rank, gol, label, golLabel} dari SIMGAJI gaji induk bulan bln (mundur bila belum ada). */
  function ambilJabatan(bln, skpd) {
    if (bln < 1) return Promise.resolve({});
    return Promise.resolve().then(function () { return api('getSimgaji', { tahun:S.tahun, bulan:bln, jenis:'INDUK', skpd:isAdmin() ? (skpd || undefined) : undefined }); }).then(function (j) {
      if (!j.rows || !j.rows.length) return ambilJabatan(bln - 1, skpd);
      var k = (j.kolom || []).map(function (x) { return String(x || '').trim().toUpperCase(); }), iT = k.indexOf('TIPE JABATAN'), iN = k.indexOf('NAMA JABATAN'), iE = k.indexOf('ESELON'), iG = k.indexOf('GOLONGAN'), peta = {};
      if (iT < 0 && iE < 0) return peta;
      j.rows.forEach(function (r) {
        var d; try { d = JSON.parse(r[4]); } catch (e) { return; }
        var tipe = String(d[iT] || '').trim(), nj = String(d[iN] || '').replace(/\s+/g, ' ').trim().toUpperCase(), es = String(d[iE] || '').trim().toUpperCase(), gol = d[iG], o;
        var setara = nj.match(/PENYETARAAN\s+ESELON\s*([1-5])\s*\.?\s*([AB])/); // jabatan fungsional hasil penyetaraan (mis. kepala puskesmas): setara eselonnya
        if (setara) o = { grup:0, rank:Number(setara[1]) * 2 + (setara[2] === 'B' ? 1 : 0), label:nj };
        else if (/^[1-5][AB]$/.test(es)) o = { grup:0, rank:Number(es[0]) * 2 + (es[1] === 'B' ? 1 : 0), label:'STRUKTURAL ESELON ' + ROMAWI[Number(es[0])] + '.' + es[1].toLowerCase() };
        else if (tipe === '2') o = { grup:1, rank:jenjangFungsional(nj), label:nj || 'FUNGSIONAL TERTENTU' };
        else o = { grup:2, rank:0, label:nj || 'PELAKSANA' };
        o.gol = golAngka(gol); o.golLabel = golTeks(gol); o.nama = String(d[iN] || '').replace(/\s+/g, ' ').trim();
        peta[String(r[0]).trim()] = o;
      });
      return peta;
    }).catch(function () { return {}; }); // Code.gs lama / belum ada SIMGAJI: urut golongan lalu nama
  }
  function urutJabatan(a, b) {
    var x = a.jab || { grup:3, rank:0, gol:golAngka(a.gol) }, y = b.jab || { grup:3, rank:0, gol:golAngka(b.gol) };
    return (x.grup - y.grup) || (x.rank - y.rank) || (y.gol - x.gol) || String(a.nama || '').localeCompare(String(b.nama || ''));
  }
  function kelompokTpp(sk, pegawai) {
    var urut = urutJabatan;
    pegawai = pegawai.slice().sort(urut);
    if (sk === 'DISDIK') {
      var hasil = [];
      ['PNS', 'P3K'].forEach(function (asn) { ['DISDIK', 'TK', 'SD', 'SMP'].forEach(function (u) {
        var isi = pegawai.filter(function (p) { return p.asn === asn && unitDisdik(p.satker) === u; });
        if (isi.length || (u === 'DISDIK')) hasil.push({ nama:u + ' ' + asn, judul:(u === 'DISDIK' ? 'DINAS' : u) + ' – ' + asn, rows:isi }); }); });
      return hasil;
    }
    var satker = sk === 'DINKES';
    return ['PNS', 'P3K'].map(function (asn) {
      var isi = pegawai.filter(function (p) { return p.asn === asn; });
      if (satker) isi.sort(function (a, b) { return a.satker.localeCompare(b.satker) || urut(a, b); });
      return { nama:asn, judul:asn, rows:isi, satker:satker };
    });
  }
  /** Workbook ExcelJS rapi. pph null = kolom PPh dikosongkan (template), angka = hasil hitung SIPATUH. */
  var GRUP_GAJI_KLIEN = { 'RSUD PB':'DINKES' }; // file gaji sama (lihat GRUP_GAJI di Code.gs)
  var BARIS_TAMBAHAN = 3;
  // Rincian TPP (format tanda terima SKPD): d Perbup, e pelaksanaan tugas, f kondisi kerja, g kelangkaan profesi, j nilai kinerja, l absensi
  var RINCI_KOL = [['d', 'TPP PERBUP (Rp)'], ['e', 'TPP PELAKSANAAN TUGAS (Rp)'], ['f', 'TAMBAHAN KONDISI KERJA (Rp)'], ['g', 'TAMBAHAN KELANGKAAN PROFESI (Rp)'], ['j', 'NILAI KINERJA (%)'], ['l', 'ABSENSI (%)']];
  function bacaRinciSimpan(x) { if (!x) return null; try { var o = JSON.parse(String(x)); return o && typeof o === 'object' ? o : null; } catch (e) { return null; } }
  function persenRi(m) { // 0,965 / 96,5 / "96,5%" -> 0.965
    var t = String(m === undefined || m === null ? '' : m).trim(); if (t === '') return 0;
    var x = typeof m === 'number' ? m : Number(t.replace('%', '').replace(/\s/g, '').replace(',', '.')); if (!isFinite(x)) return 0;
    if (/%/.test(t) || x > 1.5) x = x / 100; return Math.round(x * 100000) / 100000; }
  function nilaiRinci(ri) { if (!ri) return null; var t = ['d', 'e', 'f', 'g'], ada = t.some(function (k) { return ri[k] !== undefined && ri[k] !== null && ri[k] !== ''; }); if (!ada) return null;
    var jml = t.reduce(function (a, k) { return a + (Number(ri[k]) || 0); }, 0); return Math.round(jml * 0.6 * (Number(ri.j) || 0) + jml * 0.4 * (Number(ri.l) || 0)); } // baris kosong di template TPP untuk pegawai baru / pindahan
  function bukuTpp(Ex, sk, bln, tahun, sheets, catatan, kunci) {
    var wb = new Ex.Workbook(); wb.creator = 'SIPATUH BPKAD HSU'; wb.calcProperties.fullCalcOnLoad = true;
    var HIJAU = 'FF1D4D41', KUNING = 'FFFFF7D6', ABU = 'FFF2F4F3', tipis = { style:'thin', color:{ argb:'FFBFC7C4' } }, kotak = { top:tipis, left:tipis, bottom:tipis, right:tipis };
    var judulBln = 'REKAP TPP ' + BULAN[bln].toUpperCase() + ' ' + tahun, totalRef = [], kunciSheet = [];
    sheets.forEach(function (s) {
      var sat = !!s.satker, kol = ['NO', 'NIP', 'NAMA'].concat(sat ? ['SATKER'] : [], ['JABATAN'], RINCI_KOL.map(function (x) { return x[1]; }), ['NILAI TPP (Rp)', 'BPJS (Rp)', 'PPH 21 (Rp)', 'BRUTO (Rp)', 'DIBAYARKAN (Rp)', 'KETERANGAN', 'BATAS DASAR BPJS']);
      var c = function (nama) { return String.fromCharCode(65 + kol.indexOf(nama)); };
      var rc = RINCI_KOL.map(function (x) { return c(x[1]); }), isiInput = function (k) { return k === 'NILAI TPP (Rp)' || k === 'JABATAN' || RINCI_KOL.some(function (x) { return x[1] === k; }); };
      // NILAI TPP = (Perbup + tugas + kondisi + kelangkaan) x (60% x kinerja + 40% x absensi). Rincian kosong semua = angka NILAI TPP bulan lalu.
      var rumusNilai = function (n, cadang) { var jml = rc[0] + n + ':' + rc[3] + n;
        return 'IF(COUNT(' + jml + ')=0,' + (Number(cadang) || 0) + ',ROUND(SUM(' + jml + ')*60%*N(' + rc[4] + n + ')+SUM(' + jml + ')*40%*N(' + rc[5] + n + '),0))'; };
      var cN = c('NILAI TPP (Rp)'), cB = c('BPJS (Rp)'), cP = c('PPH 21 (Rp)'), cR = c('BRUTO (Rp)'), cD = c('DIBAYARKAN (Rp)'), cK = c('KETERANGAN'), cX = c('BATAS DASAR BPJS'), akhirKol = cK;
      var ws = wb.addWorksheet(s.nama, { views:[{ state:'frozen', ySplit:4, xSplit:3 }], pageSetup:{ orientation:'landscape', fitToPage:true, fitToWidth:1, fitToHeight:0, paperSize:9 } });
      ws.mergeCells('A1:' + akhirKol + '1'); ws.mergeCells('A2:' + akhirKol + '2'); ws.mergeCells('A3:' + akhirKol + '3');
      ws.getCell('A1').value = judulBln; ws.getCell('A1').font = { bold:true, size:14, color:{ argb:HIJAU } };
      ws.getCell('A2').value = sk + '  ·  ' + s.judul; ws.getCell('A2').font = { bold:true, size:11 };
      ws.getCell('A3').value = catatan; ws.getCell('A3').font = { size:10, color:{ argb:'FF5A3E00' } }; ws.getCell('A3').fill = { type:'pattern', pattern:'solid', fgColor:{ argb:'FFFFF2CC' } };
      ['A1', 'A2', 'A3'].forEach(function (a) { ws.getCell(a).alignment = { horizontal:'center', vertical:'middle', wrapText:true }; });
      ws.getRow(3).height = 74;
      var h = ws.getRow(4); h.height = 54;
      kol.forEach(function (t, i) { var x = h.getCell(i + 1); x.value = t; x.font = { bold:true, color:{ argb:'FFFFFFFF' } }; x.fill = { type:'pattern', pattern:'solid', fgColor:{ argb:isiInput(t) && t !== 'JABATAN' ? 'FFB7791F' : HIJAU } }; x.alignment = { horizontal:'center', vertical:'middle', wrapText:true }; x.border = kotak; });
      var ekstra = kunci ? BARIS_TAMBAHAN : 0, awal = 5, akhir = awal + Math.max(s.rows.length + ekstra, 1) - 1;
      s.rows.forEach(function (p, i) {
        var n = awal + i, r = ws.getRow(n), v = {};
        v.NO = i + 1; v.NIP = p.nip; v.NAMA = p.nama; if (sat) v.SATKER = p.satker;
        var ri = p.rinci || null; v.JABATAN = (ri && ri.jab) || (p.jab && p.jab.nama) || null;
        RINCI_KOL.forEach(function (x, q) { v[x[1]] = ri && ri[x[0]] !== undefined && ri[x[0]] !== null && ri[x[0]] !== '' ? ri[x[0]] : (q >= 4 && kunci ? 1 : null); });
        if (kunci && ri && (ri.j !== undefined || ri.l !== undefined)) { v[RINCI_KOL[4][1]] = 1; v[RINCI_KOL[5][1]] = 1; } // kinerja & absensi bulan baru mulai 100%
        v['NILAI TPP (Rp)'] = kunci ? { formula:rumusNilai(n, ri ? 0 : p.nilai), result:ri ? (nilaiRinci(kunci ? Object.assign({}, ri, { j:1, l:1 }) : ri) || 0) : p.nilai || 0 } : p.nilai || 0; v['BATAS DASAR BPJS'] = p.batas;
        var bpjs = p.bpjsTetap !== undefined ? p.bpjsTetap : Math.round(Math.min(p.nilai || 0, p.batas) * 0.01);
        v['BPJS (Rp)'] = p.bpjsTetap !== undefined ? p.bpjsTetap : { formula:'ROUND(MIN(N(' + cN + n + '),' + cX + n + ')*1%,0)', result:bpjs };
        v['PPH 21 (Rp)'] = p.pph === null || p.pph === undefined ? null : p.pph;
        v['BRUTO (Rp)'] = { formula:cN + n + '+' + cP + n, result:(p.nilai || 0) + (p.pph || 0) };
        v['DIBAYARKAN (Rp)'] = { formula:cR + n + '-' + cB + n + '-' + cP + n, result:(p.nilai || 0) - bpjs };
        v.KETERANGAN = p.ket || null;
        kol.forEach(function (k, j) { var x = r.getCell(j + 1); x.value = v[k] === undefined ? null : v[k]; x.border = kotak;
          if (/\(Rp\)|BATAS/.test(k)) x.numFmt = '#,##0'; if (/\(%\)/.test(k)) x.numFmt = '0.0%';
          if (isiInput(k) || k === 'KETERANGAN') x.protection = { locked:false };
          if (isiInput(k) && k !== 'JABATAN') x.fill = { type:'pattern', pattern:'solid', fgColor:{ argb:KUNING } };
          else if (k !== 'NIP' && k !== 'NAMA' && k !== 'NO' && k !== 'SATKER' && k !== 'JABATAN' && k !== 'GOL' && k !== 'KETERANGAN') x.fill = { type:'pattern', pattern:'solid', fgColor:{ argb:ABU } }; });
        r.getCell(2).numFmt = '@'; r.getCell(1).alignment = { horizontal:'center' };
        if (p.ket) r.getCell(kol.indexOf('KETERANGAN') + 1).font = { color:{ argb:'FFB00000' }, size:9 };
      });
      // Baris kosong tambahan (template saja): pegawai baru / pindahan yang belum ada di daftar. NIP, nama, (satker), nilai bisa diketik.
      for (var e = 0; e < ekstra; e++) {
        var n = awal + s.rows.length + e, r = ws.getRow(n), v = {};
        v['BATAS DASAR BPJS'] = 12000000; v[RINCI_KOL[4][1]] = 1; v[RINCI_KOL[5][1]] = 1; v['NILAI TPP (Rp)'] = { formula:rumusNilai(n, 0), result:0 };
        v['BPJS (Rp)'] = { formula:'ROUND(MIN(N(' + cN + n + '),' + cX + n + ')*1%,0)', result:0 };
        v['BRUTO (Rp)'] = { formula:cN + n + '+' + cP + n, result:0 };
        v['DIBAYARKAN (Rp)'] = { formula:cR + n + '-' + cB + n + '-' + cP + n, result:0 };
        if (e === 0) v.KETERANGAN = 'BARIS TAMBAHAN untuk pegawai baru / pindahan yang belum ada di daftar: isi nomor pegawai (18 angka), nama' + (sat ? ', satker' : '') + ', nilai TPP. Baris yang tidak dipakai biarkan kosong.';
        kol.forEach(function (k, j) { var x = r.getCell(j + 1); x.value = v[k] === undefined ? null : v[k]; x.border = kotak;
          if (/\(Rp\)|BATAS/.test(k)) x.numFmt = '#,##0';
          if (/\(%\)/.test(k)) x.numFmt = '0.0%';
          if (k === 'NIP' || k === 'NAMA' || k === 'SATKER' || isiInput(k) || k === 'KETERANGAN') x.protection = { locked:false };
          if (isiInput(k) && k !== 'JABATAN') x.fill = { type:'pattern', pattern:'solid', fgColor:{ argb:KUNING } };
          else if (k === 'NIP' || k === 'NAMA' || k === 'SATKER') x.fill = { type:'pattern', pattern:'solid', fgColor:{ argb:'FFE8F1FB' } };
          else if (k !== 'NO' && k !== 'KETERANGAN' && k !== 'JABATAN' && k !== 'GOL') x.fill = { type:'pattern', pattern:'solid', fgColor:{ argb:ABU } }; });
        r.getCell(2).numFmt = '@';
        if (e === 0) r.getCell(kol.indexOf('KETERANGAN') + 1).font = { color:{ argb:'FF1F4E99' }, size:9, italic:true };
      }
      var t = akhir + 1, tr = ws.getRow(t), lebarLabel = kol.indexOf('JABATAN') + 1;
      ws.mergeCells('A' + t + ':' + String.fromCharCode(64 + lebarLabel) + t); tr.getCell(1).value = 'TOTAL'; tr.getCell(1).alignment = { horizontal:'center' };
      [rc[0], rc[1], rc[2], rc[3], cN, cB, cP, cR, cD].forEach(function (k) { tr.getCell(k).value = { formula:'SUM(' + k + awal + ':' + k + akhir + ')' }; tr.getCell(k).numFmt = '#,##0'; });
      for (var j = 1; j <= kol.length - 1; j++) { var x = tr.getCell(j); x.font = { bold:true }; x.fill = { type:'pattern', pattern:'solid', fgColor:{ argb:'FFDDE7E3' } }; x.border = { top:{ style:'medium', color:{ argb:HIJAU } }, bottom:{ style:'medium', color:{ argb:HIJAU } }, left:tipis, right:tipis }; }
      var lebar = { NO:5, NIP:21, NAMA:32, SATKER:30, JABATAN:30, GOL:7, 'TPP PERBUP (Rp)':14, 'TPP PELAKSANAAN TUGAS (Rp)':13, 'TAMBAHAN KONDISI KERJA (Rp)':13, 'TAMBAHAN KELANGKAAN PROFESI (Rp)':13, 'NILAI KINERJA (%)':10, 'ABSENSI (%)':10, 'NILAI TPP (Rp)':15, 'BPJS (Rp)':11, 'PPH 21 (Rp)':12, 'BRUTO (Rp)':15, 'DIBAYARKAN (Rp)':16, KETERANGAN:40, 'BATAS DASAR BPJS':14 };
      kol.forEach(function (k, i) { ws.getColumn(i + 1).width = lebar[k]; });
      ws.getColumn(kol.indexOf('BATAS DASAR BPJS') + 1).hidden = true;
      if (kunci) kunciSheet.push(ws);
      totalRef.push({ nama:s.nama, judul:s.judul, baris:t, awal:awal, akhir:akhir, cN:cN, cB:cB, cP:cP, cR:cR, cD:cD, n:s.rows.length });
    });
    // REKAP TOTAL
    var rk = wb.addWorksheet('REKAP TOTAL', { pageSetup:{ orientation:'landscape', fitToPage:true, fitToWidth:1, fitToHeight:0, paperSize:9 } });
    rk.mergeCells('A1:H1'); rk.mergeCells('A2:H2'); rk.mergeCells('A3:H3');
    rk.getCell('A1').value = 'REKAP TOTAL TPP'; rk.getCell('A1').font = { bold:true, size:14, color:{ argb:HIJAU } };
    rk.getCell('A2').value = sk; rk.getCell('A2').font = { bold:true, size:11 };
    rk.getCell('A3').value = 'BULAN ' + BULAN[bln].toUpperCase() + ' ' + tahun; rk.getCell('A3').font = { size:10 };
    ['A1', 'A2', 'A3'].forEach(function (a) { rk.getCell(a).alignment = { horizontal:'center' }; });
    var hk = ['NO', 'SATUAN KERJA', 'BRUTO', 'BPJS', 'PPH 21', 'DIBAYARKAN', 'JUMLAH ASN', 'NILAI TPP'], hr = rk.getRow(5); hr.height = 24;
    hk.forEach(function (t, i) { var x = hr.getCell(i + 1); x.value = t; x.font = { bold:true, color:{ argb:'FFFFFFFF' } }; x.fill = { type:'pattern', pattern:'solid', fgColor:{ argb:HIJAU } }; x.alignment = { horizontal:'center', vertical:'middle' }; x.border = kotak; });
    totalRef.forEach(function (s, i) {
      var n = 6 + i, r = rk.getRow(n), q = "'" + s.nama + "'!";
      r.getCell(1).value = i + 1; r.getCell(2).value = s.judul;
      r.getCell(3).value = { formula:q + s.cR + s.baris }; r.getCell(4).value = { formula:q + s.cB + s.baris }; r.getCell(5).value = { formula:q + s.cP + s.baris };
      r.getCell(6).value = { formula:q + s.cD + s.baris }; r.getCell(7).value = { formula:'COUNTA(' + q + 'B' + s.awal + ':B' + s.akhir + ')', result:s.n }; r.getCell(8).value = { formula:q + s.cN + s.baris };
      for (var j = 1; j <= 8; j++) { var x = r.getCell(j); x.border = kotak; if (j >= 3) x.numFmt = '#,##0'; } r.getCell(1).alignment = { horizontal:'center' };
    });
    var tb = 6 + totalRef.length, tr2 = rk.getRow(tb);
    rk.mergeCells('A' + tb + ':B' + tb); tr2.getCell(1).value = 'TOTAL'; tr2.getCell(1).alignment = { horizontal:'center' };
    'CDEFGH'.split('').forEach(function (k) { tr2.getCell(k).value = { formula:'SUM(' + k + '6:' + k + (tb - 1) + ')' }; tr2.getCell(k).numFmt = '#,##0'; });
    for (var j = 1; j <= 8; j++) { var x = tr2.getCell(j); x.font = { bold:true }; x.fill = { type:'pattern', pattern:'solid', fgColor:{ argb:'FFDDE7E3' } }; x.border = { top:{ style:'medium', color:{ argb:HIJAU } }, bottom:{ style:'medium', color:{ argb:HIJAU } }, left:tipis, right:tipis }; }
    [5, 30, 16, 13, 14, 17, 12, 16].forEach(function (w, i) { rk.getColumn(i + 1).width = w; });
    var tt = tb + 3;
    rk.getCell('F' + tt).value = 'Amuntai, ............ ' + BULAN[bln] + ' ' + tahun;
    rk.getCell('B' + (tt + 1)).value = 'Kepala ' + sk; rk.getCell('F' + (tt + 1)).value = 'Bendahara Pengeluaran';
    rk.getCell('B' + (tt + 5)).value = '(.................................................)'; rk.getCell('F' + (tt + 5)).value = '(.................................................)';
    rk.getCell('B' + (tt + 6)).value = 'NIP.'; rk.getCell('F' + (tt + 6)).value = 'NIP.';
    // INFO tersembunyi: dibaca SIPATUH saat unggah
    var inf = wb.addWorksheet('INFO', { state:'veryHidden' });
    [['SKPD', sk], ['BULAN', bln], ['TAHUN', tahun], ['VERSI', TPL_VERSI]].forEach(function (x, i) { inf.getRow(i + 1).getCell(1).value = x[0]; inf.getRow(i + 1).getCell(2).value = x[1]; });
    // Kunci (tanpa kata sandi): hanya NILAI TPP & KETERANGAN yang bisa diubah; rumus, NIP, nama aman.
    if (kunci) kunciSheet.push(rk);
    var opsiKunci = { selectLockedCells:true, selectUnlockedCells:true, formatColumns:true, formatRows:true };
    return kunciSheet.reduce(function (pr, w) { return pr.then(function () { return w.protect('', opsiKunci); }); }, Promise.resolve()).then(function () { return wb; });
  }
  function namaBerkasTpp(sk, bln, tahun, akhiran) { return 'TPP_' + sk.replace(/[^A-Za-z0-9&]+/g, '_') + '_' + BULAN[bln] + '_' + tahun + (akhiran || '') + '.xlsx'; }

  function unduhTemplateTpp(bln, skpdSatu) {
    var prev = bln > 1 ? bln - 1 : 0, bulanGaji = 0;
    function ambilGaji(m) {
      if (m < 1) return Promise.resolve([]);
      return api('getGaji', { tahun:S.tahun, bulan:m, jenis:'INDUK', milikSaja:true, skpd:isAdmin() ? (skpdSatu || undefined) : undefined }).then(function (j) { if (!j.rows.length) return ambilGaji(m - 1); bulanGaji = m; return j.rows; });
    }
    var jabatan = {};
    jalan('Menyiapkan template…', Promise.all([muatExcelJS(), ambilGaji(bln).then(function (rows) { return ambilJabatan(bulanGaji || bln, skpdSatu).then(function (pj) { jabatan = pj; return rows; }); }),
      prev ? api('getTpp', { tahun:S.tahun, bulan:prev, jenis:'TPP', skpd:isAdmin() ? (skpdSatu || undefined) : undefined }) : Promise.resolve({ rows:[] }),
      isAdmin() && !skpdSatu ? api('daftarSkpd') : Promise.resolve({ skpd:[skpdSatu || S.user.NAMA_SKPD] })])).then(function (x) {
      var Ex = x[0], gaji = x[1], tpp = x[2].rows, daftar = x[3].skpd, per = {};
      daftar.forEach(function (sk) { per[sk] = { tpp:[], gaji:{}, ada:{} }; });
      // G: JENIS,NIP,NAMA,SATKER,SKPD,GOL,KAWIN,ANAK,BRUTO,PPH,DASAR_PENSIUN,DASAR_THR,ASN
      gaji.forEach(function (r) { var sk = String(r[4]), asn = String(r[12] || H.asnDariNip(r[1])); if (per[sk] && (asn === 'PNS' || asn === 'P3K')) per[sk].gaji[String(r[1])] = { nip:String(r[1]), nama:String(r[2] || '').trim(), satker:String(r[3] || '').trim(), asn:asn, gol:String(r[5] || ''), batas:Math.max(0, 12000000 - (Number(r[11]) || 0)) }; });
      tpp.forEach(function (r) { var sk = String(r[3]); if (per[sk] && !per[sk].ada[String(r[1])]) { per[sk].ada[String(r[1])] = true; per[sk].tpp.push(r); } }); // JENIS,NIP,NAMA,SKPD,NILAI,BPJS,PPH,BRUTO,METODE,KAT,STATUS,ASN
      var berkas = [], catatan = 'CARA MENGISI:  (1) Isi kolom kuning: TPP PERBUP, TPP PELAKSANAAN TUGAS, TAMBAHAN KONDISI KERJA, TAMBAHAN KELANGKAAN PROFESI (sesuai Perbup), NILAI KINERJA (%) dan ABSENSI (%). NILAI TPP terhitung sendiri = jumlah TPP x (60% x nilai kinerja + 40% x absensi), yaitu TPP setelah potongan absensi & kinerja, belum ditambah PPh dan belum dipotong BPJS. Contoh: TPP 7.000.000, kinerja 100%, absensi 96,5% -> 6.902.000. Rincian dikosongkan: NILAI TPP boleh diketik langsung.  (2) Tidak dapat TPP: isi TPP PERBUP 0 (baris jangan dihapus).  (3) Kolom lain terhitung otomatis: BPJS = 1%, PPh 21 diisi SIPATUH saat diunggah, BRUTO = NILAI TPP + PPh 21, DIBAYARKAN = BRUTO - BPJS - PPh 21. Nomor pegawai & nama diambil dari data gaji SIMGAJI.  (4) Pegawai baru / pindahan yang belum ada di daftar: isi di baris biru paling bawah (nomor pegawai 18 angka, nama, nilai TPP). Pegawai yang belum ada di gaji SIMGAJI HSU hanya bisa disimpan BPKAD.';
      // NIP di TPP bulan lalu yang tidak ada di gaji SKPD ini: cari di gaji SKPD lain (pegawai pindahan / Plt)
      var cariLain = {}, diLain = {};
      daftar.forEach(function (sk) { per[sk].tpp.forEach(function (r) { if (!per[sk].gaji[String(r[1])]) cariLain[String(r[1])] = true; }); });
      var nl = Object.keys(cariLain);
      return (nl.length && bulanGaji ? api('getGaji', { tahun:S.tahun, bulan:bulanGaji, jenis:'INDUK', nips:nl }) : Promise.resolve({ rows:[] })).then(function (gl) {
        (gl.rows || []).forEach(function (r) { diLain[String(r[1])] = String(r[4]); });
      }).then(function () { return daftar.reduce(function (pr, sk) { return pr.then(function () {
        var d = per[sk], peg = [];
        d.tpp.forEach(function (r, i) { var nip = String(r[1]), g = d.gaji[nip], asn = String(r[11] || H.asnDariNip(nip)) === 'P3K' ? 'P3K' : 'PNS';
          peg.push({ nip:nip, nama:g && g.nama ? g.nama : String(r[2] || ''), satker:g ? g.satker : '', asn:g ? g.asn : asn, jab:jabatan[nip], gol:g ? g.gol : '', nilai:Number(r[4]) || 0, rinci:bacaRinciSimpan(r[14]), pph:null, batas:g ? g.batas : 12000000, _u:i,
            ket:g || !bulanGaji ? '' : diLain[nip] && diLain[nip] !== sk ? 'Gaji ' + BULAN[bulanGaji] + ' tercatat di ' + diLain[nip] + ' (pindahan/Plt?). Isi 0 bila tidak dapat TPP dari SKPD ini.' : 'Tidak ada di gaji ' + BULAN[bulanGaji] + ' SKPD ini (pensiun/pindah?). Isi 0 bila tidak dapat TPP.' }); });
        Object.keys(d.gaji).sort(function (a, b) { return d.gaji[a].nama.localeCompare(d.gaji[b].nama); }).forEach(function (nip, i) { if (d.ada[nip]) return; var g = d.gaji[nip];
          peg.push({ nip:nip, nama:g.nama, satker:g.satker, asn:g.asn, jab:jabatan[nip], gol:g.gol, nilai:0, pph:null, batas:g.batas, _u:100000 + i, ket:'BARU: ada di gaji ' + BULAN[bulanGaji] + ', belum ada di TPP ' + (BULAN[prev] || '') + '. Isi nilai TPP (0 bila tidak dapat).' }); });
        return bukuTpp(Ex, sk, bln, S.tahun, kelompokTpp(sk, peg), catatan, true).then(function (wb) { return tulisExcel(wb); }).then(function (buf) { berkas.push({ nama:namaBerkasTpp(sk, bln, S.tahun), data:buf, n:peg.length }); });
      }); }, Promise.resolve()); }).then(function () {
        if (berkas.length === 1) simpanBlob(new Blob([berkas[0].data], { type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), berkas[0].nama);
        else return unduhZip(berkas, 'Template_TPP_semua_SKPD_' + BULAN[bln] + '_' + S.tahun + '.zip');
      }).then(function () {
        pesan($('tHasil'), 'info', 'Template TPP ' + BULAN[bln] + ' terunduh (' + berkas.length + ' SKPD, ' + rp(berkas.reduce(function (a, b) { return a + b.n; }, 0)) + ' pegawai). ' +
          'SKPD cukup mengisi kolom <b>NILAI TPP</b> (kuning); BPJS, bruto, dibayarkan dan REKAP TOTAL terhitung sendiri. PPh 21 diisi SIPATUH saat file diunggah. ' +
          'Angka awal = TPP ' + (BULAN[prev] || 'bulan lalu') + '; pegawai baru di gaji ' + (BULAN[bulanGaji] || '') + ' diberi keterangan merah.' +
          (!tpp.length ? ' <b>TPP bulan lalu belum ada di SIPATUH</b>, jadi nilai TPP diisi 0.' : '') + (!bulanGaji ? ' <b>Data gaji belum ada.</b>' : ''));
      });
    }).catch(function (e) { pesan($('tHasil'), 'galat', esc(e.message)); });
  }

  /** Setelah dihitung: file lengkap per SKPD dalam format template (PPh terisi), untuk arsip SKPD / lampiran. */
  function ambilGajiInduk(bln, skpd) {
    if (bln < 1) return Promise.resolve([]);
    return api('getGaji', { tahun:S.tahun, bulan:bln, jenis:'INDUK', milikSaja:true, skpd:isAdmin() ? (skpd || undefined) : undefined }).then(function (j) { return j.rows.length ? j.rows : ambilGajiInduk(bln - 1, skpd); });
  }
  function unduhLengkapTpp(R) {
    var perSk = {}, satu = R.skpdPilih && R.skpdPilih !== '__FILE__' ? R.skpdPilih : (isAdmin() ? '' : S.user.NAMA_SKPD);
    return jalan('Menyiapkan file lengkap…', Promise.all([muatExcelJS(), ambilGajiInduk(R.bln, satu), ambilJabatan(R.bln, satu)]).then(function (x) {
      var Ex = x[0], g = {}, berkas = [], jabatan = x[2];
      x[1].forEach(function (r) { g[String(r[1])] = { gol:String(r[5] || ''), satker:String(r[3] || '').trim(), batas:Math.max(0, 12000000 - (Number(r[11]) || 0)) }; });
      R.rows.forEach(function (r, i) { var q = g[r.nip] || {};
        (perSk[r.skpd] = perSk[r.skpd] || []).push({ nip:r.nip, nama:r.nama, satker:q.satker || '', jab:jabatan[r.nip], gol:q.gol || '', asn:r.asn === 'P3K' ? 'P3K' : 'PNS', nilai:r.nilai, pph:r.pph || 0, rinci:r.rinci || null, batas:q.batas === undefined ? 12000000 : q.batas, bpjsTetap:r.bpjs, _u:i, ket:r.ketFile || '' }); });
      var nama = Object.keys(perSk).filter(Boolean);
      return nama.reduce(function (pr, sk) { return pr.then(function () {
        return bukuTpp(Ex, sk, R.bln, S.tahun, kelompokTpp(sk, perSk[sk]), R.catatan || ('File lengkap dari SIPATUH: PPh 21 sudah dihitung (' + ({ TER:'TER digabung gaji', GOL:'tarif golongan', FILE:'angka file' })[R.mode] + ').'), false).then(function (wb) { return tulisExcel(wb); }).then(function (buf) { berkas.push({ nama:namaBerkasTpp(sk, R.bln, S.tahun, '_lengkap'), data:buf }); });
      }); }, Promise.resolve()).then(function () {
        if (berkas.length === 1) simpanBlob(new Blob([berkas[0].data], { type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), berkas[0].nama);
        else return unduhZip(berkas, 'TPP_lengkap_semua_SKPD_' + BULAN[R.bln] + '_' + S.tahun + '.zip');
      });
    })).catch(function (e) { alert(e.message); });
  }

  /* ---------- TANDA TERIMA TPP (format daftar tanda terima SKPD) ----------
     a NO, b NAMA/NIP, c JABATAN, d TPP Perbup, e pelaksanaan tugas, f kondisi kerja, g kelangkaan profesi, h = (d+e+f+g) x 60%, i = x 40%,
     j nilai kinerja, k = h x j, l absensi, m = i x l, n = k + m (TPP diterima sebelum PPh), o PPh 21 tertunjang, p = n + o,
     q = (d+e+f+g) - n (potongan absensi & kinerja), r BPJS 1%, s PPh 21, t = r + s, u = p - t (bersih), v tanda tangan.
     PPh & BPJS = hasil hitung SIPATUH (BPJS: 1% x TPP diterima, batas Rp12 jt bersama gaji). */
  var TT_DASAR = ['SESUAI PERBUP HULU SUNGAI UTARA NOMOR 1 TAHUN 2024 TENTANG PERUBAHAN ATAS PERATURAN BUPATI HULU SUNGAI UTARA NOMOR 4 TAHUN 2023 TENTANG TAMBAHAN PENGHASILAN PEGAWAI APARATUR SIPIL NEGARA', 'DAN KEPUTUSAN BUPATI HULU SUNGAI UTARA NOMOR 188.45/  172  /KUM/2023'];
  function bukuTandaTerima(Ex, sk, bln, tahun, sheets) {
    var wb = new Ex.Workbook(); wb.creator = 'SIPATUH BPKAD HSU'; wb.calcProperties.fullCalcOnLoad = true;
    var tipis = { style:'thin', color:{ argb:'FF000000' } }, kotak = { top:tipis, left:tipis, bottom:tipis, right:tipis }, L = 'ABCDEFGHIJKLMNOPQRSTUV'.split('');
    var blnTtd = bln === 12 ? 12 : bln + 1, thTtd = tahun;
    sheets.forEach(function (s) {
      var ws = wb.addWorksheet(s.nama, { views:[{ state:'frozen', ySplit:11, xSplit:2 }], pageSetup:{ orientation:'landscape', fitToPage:true, fitToWidth:1, fitToHeight:0, paperSize:5, margins:{ left:0.3, right:0.3, top:0.4, bottom:0.4, header:0.2, footer:0.2 } } });
      var p3k = /P3K/.test(s.nama);
      var judul = ['DAFTAR TANDA TERIMA PEMBAYARAN TAMBAHAN PENGHASILAN PEGAWAI DI LINGKUNGAN PEMERINTAH KABUPATEN HULU SUNGAI UTARA', TT_DASAR[0], TT_DASAR[1],
        'UNTUK ' + (p3k ? 'PEGAWAI PEMERINTAH DENGAN PERJANJIAN KERJA (PPPK) ' : 'PEGAWAI NEGERI SIPIL (PNS) ') + sk + (s.judul && !/^(PNS|P3K)$/.test(s.judul) ? ' - ' + s.judul : ''), 'BULAN ' + BULAN[bln].toUpperCase() + ' ' + tahun];
      judul.forEach(function (t, i) { var n = i + 1; ws.mergeCells('A' + n + ':V' + n); var c = ws.getCell('A' + n); c.value = t; c.font = { bold:true, size:i === 0 ? 12 : 10 }; c.alignment = { horizontal:'center', vertical:'middle', wrapText:true }; });
      ws.getRow(2).height = 28;
      // kepala tabel baris 7-10
      var hd = function (a, t) { var c = ws.getCell(a); c.value = t; };
      [['A7:A9', 'NO.'], ['B7:B9', 'NAMA / NIP'], ['C7:C9', 'JABATAN'], ['D7:D9', 'BESAR TPP SESUAI PERBUP (Rp)'], ['E7:E9', 'BESARAN TPP (Untuk Pelaksanaan Tugas) (Rp)'], ['F7:F9', 'BESARAN TPP Tambahan Berdasarkan Kondisi Kerja (Rp)'], ['G7:G9', 'BESARAN TPP Tambahan Berdasarkan Kelangkaan Profesi (Rp)'],
       ['H7:H9', 'PRESTASI KERJA 60% (Rp)'], ['I7:I9', 'ABSENSI 40% (Rp)'], ['J7:M7', 'PERHITUNGAN TPP'], ['J8:K8', 'PENILAIAN PRESTASI KERJA (60%)'], ['L8:M8', 'ABSENSI (40%)'], ['N7:P8', 'JUMLAH PENGHASILAN TPP'], ['Q7:Q9', 'JUMLAH POTONGAN ABSENSI & KINERJA'],
       ['R7:T8', 'JUMLAH POTONGAN'], ['U7:U9', 'JUMLAH BERSIH (Rp)'], ['V7:V9', 'TANDA TANGAN']].forEach(function (x) { ws.mergeCells(x[0]); hd(x[0].split(':')[0], x[1]); });
      [['J9', 'NILAI PRESTASI KERJA BULANAN'], ['K9', 'TPP UNTUK PRESTASI KERJA (Rp)'], ['L9', 'PERSENTASE ABSENSI (%)'], ['M9', 'TPP UNTUK ABSENSI (Rp)'], ['N9', 'TPP DITERIMA SETELAH POTONGAN ABSENSI & KINERJA (Rp)'], ['O9', 'PAJAK PPh 21 TERTUNJANG'], ['P9', 'JUMLAH TPP YANG DITERIMA'],
       ['R9', 'POTONGAN BPJS (1%)'], ['S9', 'PAJAK PPh 21 (Rp)'], ['T9', 'JUMLAH POTONGAN']].forEach(function (x) { hd(x[0], x[1]); });
      ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h = (d+e+f+g) x 60%', 'i = (d+e+f+g) x 40%', 'j', 'k = h x j', 'l', 'm = i x l', 'n = k + m', 'o', 'p = n + o', 'q = (d+e+f+g) - n', 'r', 's = o', 't = r + s', 'u = p - t', 'v'].forEach(function (t, i) { ws.getRow(10).getCell(i + 1).value = t; });
      for (var R = 7; R <= 10; R++) for (var C = 1; C <= 22; C++) { var c = ws.getRow(R).getCell(C); c.border = kotak; c.font = { bold:R < 10, size:R < 10 ? 9 : 8, italic:R === 10 }; c.alignment = { horizontal:'center', vertical:'middle', wrapText:true }; c.fill = { type:'pattern', pattern:'solid', fgColor:{ argb:'FFE2EFDA' } }; }
      ws.getRow(9).height = 62;
      var awal = 11, n = awal, jum = {};
      s.rows.forEach(function (p, i) {
        var r1 = ws.getRow(n), r2 = ws.getRow(n + 1), ri = p.rinci, f = function (x) { return x + n; }, jml = 'SUM(' + f('D') + ':' + f('G') + ')';
        var tot = ri ? ['d', 'e', 'f', 'g'].reduce(function (a, k) { return a + (Number(ri[k]) || 0); }, 0) : 0;
        var v = { A:i + 1, B:p.nama, C:(ri && ri.jab) || (p.jab && p.jab.nama) || '' };
        if (ri) { v.D = Number(ri.d) || 0; v.E = Number(ri.e) || 0; v.F = Number(ri.f) || 0; v.G = Number(ri.g) || 0;
          v.H = { formula:jml + '*60%', result:tot * 0.6 }; v.I = { formula:jml + '*40%', result:tot * 0.4 }; v.J = Number(ri.j) || 0; v.K = { formula:f('H') + '*' + f('J'), result:tot * 0.6 * (Number(ri.j) || 0) };
          v.L = Number(ri.l) || 0; v.M = { formula:f('I') + '*' + f('L'), result:tot * 0.4 * (Number(ri.l) || 0) }; v.N = { formula:'ROUND(' + f('K') + '+' + f('M') + ',0)', result:p.nilai }; v.Q = { formula:jml + '-' + f('N'), result:tot - p.nilai }; }
        else v.N = p.nilai;
        v.O = p.pph || 0; v.P = { formula:f('N') + '+' + f('O'), result:p.nilai + (p.pph || 0) }; v.R = p.bpjs || 0; v.S = { formula:f('O'), result:p.pph || 0 };
        v.T = { formula:f('R') + '+' + f('S'), result:(p.bpjs || 0) + (p.pph || 0) }; v.U = { formula:f('P') + '-' + f('T'), result:p.nilai - (p.bpjs || 0) }; v.V = (i + 1) + '.';
        L.forEach(function (k, j) { var c1 = r1.getCell(j + 1), c2 = r2.getCell(j + 1); c1.value = v[k] === undefined ? null : v[k];
          c1.border = { top:tipis, left:tipis, right:tipis }; c2.border = { bottom:tipis, left:tipis, right:tipis }; c1.font = { size:9 }; c2.font = { size:9 };
          if ('DEFGHIKMNOPQRSTU'.indexOf(k) >= 0) c1.numFmt = '#,##0'; if (k === 'J' || k === 'L') c1.numFmt = '0.0%';
          if (k === 'A') c1.alignment = { horizontal:'center', vertical:'top' }; else if (k === 'C') c1.alignment = { wrapText:true, vertical:'top' }; else c1.alignment = { vertical:'top', horizontal:k === 'V' ? (i % 2 ? 'right' : 'left') : undefined }; });
        'DEFGHIKMNOPQRSTU'.split('').forEach(function (k) { var x = v[k]; jum[k] = (jum[k] || 0) + (typeof x === 'number' ? x : x && typeof x.result === 'number' ? x.result : 0); });
        r2.getCell(2).value = (p3k ? 'NI PPPK. ' : 'NIP. ') + p.nip; r2.getCell(2).font = { size:9 };
        ws.mergeCells('C' + n + ':C' + (n + 1));
        n += 2;
      });
      var akhir = n - 1, t = n, tr = ws.getRow(t);
      tr.getCell(2).value = 'JUMLAH';
      'DEFGHIKMNOPQRSTU'.split('').forEach(function (k) { tr.getCell(k).value = { formula:'SUM(' + k + awal + ':' + k + Math.max(akhir, awal) + ')', result:Math.round((jum[k] || 0) * 100) / 100 }; tr.getCell(k).numFmt = '#,##0'; });
      for (var C = 1; C <= 22; C++) { var c = tr.getCell(C); c.border = kotak; c.font = { bold:true, size:9 }; }
      var y = t + 2;
      ws.getCell('N' + y).value = 'Amuntai, ............ ' + BULAN[blnTtd] + ' ' + thTtd;
      ws.getCell('A' + (y + 1)).value = 'Mengetahui,'; ws.getCell('H' + (y + 1)).value = 'Bendahara Pengeluaran'; ws.getCell('N' + (y + 1)).value = 'Pembuat Daftar';
      ws.getCell('A' + (y + 2)).value = 'Kepala ' + sk + ','; ws.getCell('H' + (y + 2)).value = sk + ',';
      ['A', 'H', 'N'].forEach(function (k) { ws.getCell(k + (y + 6)).value = '(.................................................)'; ws.getCell(k + (y + 7)).value = 'NIP.'; ws.getCell(k + (y + 6)).font = { bold:true, underline:true }; });
      [5, 30, 26, 13, 11, 11, 11, 12, 12, 9, 12, 9, 12, 13, 11, 13, 11, 10, 11, 11, 13, 9].forEach(function (w, i) { ws.getColumn(i + 1).width = w; });
    });
    return Promise.resolve(wb);
  }
  /** rows: [{nip, nama, skpd, asn, nilai, pph, bpjs, rinci}] -> tanda terima per SKPD (satu file, atau .zip bila banyak SKPD). */
  function unduhTandaTerima(rows, bln, skpdPilih) {
    var perSk = {}, satu = skpdPilih && skpdPilih !== '__FILE__' ? skpdPilih : (isAdmin() ? '' : S.user.NAMA_SKPD);
    return jalan('Menyiapkan tanda terima…', Promise.all([muatExcelJS(), ambilGajiInduk(bln, satu), ambilJabatan(bln, satu)]).then(function (x) {
      var Ex = x[0], g = {}, jabatan = x[2], berkas = [], tanpa = 0;
      x[1].forEach(function (r) { g[String(r[1])] = { gol:String(r[5] || ''), satker:String(r[3] || '').trim() }; });
      rows.forEach(function (r, i) { var q = g[r.nip] || {}; if (!r.rinci) tanpa++;
        (perSk[r.skpd] = perSk[r.skpd] || []).push({ nip:r.nip, nama:r.nama, satker:q.satker || '', jab:jabatan[r.nip], gol:q.gol || '', asn:r.asn === 'P3K' ? 'P3K' : 'PNS', nilai:r.nilai, pph:r.pph || 0, bpjs:r.bpjs || 0, rinci:r.rinci || null, _u:i }); });
      return Object.keys(perSk).filter(Boolean).reduce(function (pr, sk) { return pr.then(function () {
        var gr = kelompokTpp(sk, perSk[sk]).filter(function (s) { return s.rows.length; }); gr.forEach(function (s) { s.satker = false; });
        return bukuTandaTerima(Ex, sk, bln, S.tahun, gr).then(function (wb) { return tulisExcel(wb); }).then(function (buf) { berkas.push({ nama:'Tanda_Terima_TPP_' + sk.replace(/[^A-Za-z0-9&]+/g, '_') + '_' + BULAN[bln] + '_' + S.tahun + '.xlsx', data:buf }); });
      }); }, Promise.resolve()).then(function () {
        if (berkas.length === 1) simpanBlob(new Blob([berkas[0].data], { type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), berkas[0].nama);
        else return unduhZip(berkas, 'Tanda_Terima_TPP_semua_SKPD_' + BULAN[bln] + '_' + S.tahun + '.zip');
      }).then(function () { if (tanpa) alert(tanpa + ' pegawai belum punya rincian (TPP Perbup, kinerja, absensi), jadi di tanda terima hanya terisi TPP diterima, PPh, BPJS dan bersih. Rincian terisi bila TPP diunggah dengan template baru.'); });
    })).catch(function (e) { alert(e.message); });
  }

  /* ---------- UNGGAH TPP BANYAK SKPD (BPKAD) ---------- */
  /** File .zip dibuka di browser: semua Excel di dalamnya (termasuk di subfolder) dipakai, file lain dilewati. */
  function bukaZip(files) {
    var hasil = [], lewat = [];
    return files.reduce(function (pr, f) { return pr.then(function () {
      if (/\.xlsx?$/i.test(f.name)) { hasil.push(f); return; }
      if (!/\.zip$/i.test(f.name)) { lewat.push(f.name); return; }
      return muatSkrip(URL_JSZIP, 'JSZip').then(function (JSZip) { return JSZip.loadAsync(f); }).then(function (z) {
        var isi = Object.keys(z.files).filter(function (n) { return !z.files[n].dir && !/(^|\/)(__MACOSX|\.)/.test(n); });
        return isi.reduce(function (p2, n) { return p2.then(function () {
          var nama = n.split('/').pop();
          if (!/\.xlsx?$/i.test(nama) || /^~\$/.test(nama)) { lewat.push(f.name + ' › ' + nama); return; }
          return z.files[n].async('blob').then(function (b) { hasil.push(new File([b], nama)); });
        }); }, Promise.resolve());
      }, function () { throw new Error('File ' + f.name + ' tidak bisa dibuka sebagai zip. File .rar harus dibuka dulu di komputer.'); });
    }); }, Promise.resolve()).then(function () { return { files:hasil, lewat:lewat }; });
  }
  /** Bulan yang disebut di nama file/folder (JANUARI, JAN, AGT, SEPT, ...), 0 bila tidak ada. */
  function bulanDiNama(nama) {
    var u = ' ' + String(nama || '').toUpperCase().replace(/\.[A-Z]+$/, '').replace(/[^A-Z]+/g, ' ') + ' ';
    var pola = [0, /\b(JANUARI|JAN)\b/, /\b(FEBRUARI|FEB|PEB)\b/, /\b(MARET|MAR)\b/, /\b(APRIL|APR)\b/, /\bMEI\b/, /\b(JUNI|JUN)\b/, /\b(JULI|JUL)\b/, /\b(AGUSTUS|AGT|AGS|AGU|AGST)\b/, /\b(SEPTEMBER|SEPT|SEP)\b/, /\b(OKTOBER|OKT|OCT)\b/, /\b(NOVEMBER|NOV|NOP)\b/, /\b(DESEMBER|DES|DEC)\b/];
    for (var m = 1; m <= 12; m++) if (pola[m].test(u)) return m; return 0;
  }
  function pilihTppMassal(files, lewat) {
    $('mHasil').innerHTML = '';
    jalan('Menyiapkan…', Promise.all([muatSkrip('tpp-core.js?v=2.8', 'TPP'), api('daftarSkpd')])).then(function (x) {
      var daftar = x[1].skpd, T = window.TPP;
      var tebak = files.map(function (f) { var l = T.labelFor(f.name.replace(/\.[^.]+$/, '')); return daftar.indexOf(l) >= 0 ? l : ''; });
      var pakai = {}; tebak.forEach(function (l) { if (l) pakai[l] = (pakai[l] || 0) + 1; });
      var belum = daftar.filter(function (d) { return !pakai[d]; });
      $('mPeta').innerHTML = '<h3>' + files.length + ' file dipilih</h3><div class="tabel"><table><thead><tr><th>File</th><th>SKPD</th></tr></thead><tbody>' +
        files.map(function (f, i) { return '<tr><td>' + esc(f.name) + '</td><td><select class="mSkpd" data-i="' + i + '"><option value="">— pilih SKPD —</option><option value="__LEWAT__">— lewati, jangan disimpan —</option>' + opsi(daftar, tebak[i]) + '</select>' +
          (pakai[tebak[i]] > 1 ? ' <b style="color:#b00">dobel</b>' : '') + '</td></tr>'; }).join('') + '</tbody></table></div>' +
        (lewat && lewat.length ? '<div class="info">Dilewati karena bukan file Excel: ' + lewat.map(esc).join(', ') + '</div>' : '') +
        (belum.length ? '<div class="peringatan"><b>' + belum.length + ' SKPD tidak ada filenya:</b> ' + belum.map(esc).join(', ') + '. Data SKPD ini di SIPATUH (kalau sudah ada) tidak berubah.</div>' : '') +
        '<div class="baris"><button id="mProses">Baca, betulkan NIP & hitung</button></div>';
      $('mProses').onclick = function () {
        var skpd0 = Array.prototype.map.call(document.querySelectorAll('.mSkpd'), function (s) { return s.value; });
        if (skpd0.some(function (v) { return !v; })) return alert('Masih ada file yang belum dipilih SKPD-nya (atau pilih "lewati").');
        var files2 = files.filter(function (f, i) { return skpd0[i] !== '__LEWAT__'; }), skpd = skpd0.filter(function (v) { return v !== '__LEWAT__'; });
        if (!files2.length) return alert('Semua file dilewati.');
        var blnPilih = Number($('mBln').value), hit = {};
        files2.forEach(function (f) { var m = bulanDiNama(f.name); if (m) hit[m] = (hit[m] || 0) + 1; });
        var utama = Object.keys(hit).sort(function (a, b) { return hit[b] - hit[a]; })[0];
        if (utama && Number(utama) !== blnPilih && !hit[blnPilih] && !confirm('PERHATIAN: nama file menyebut bulan ' + BULAN[utama].toUpperCase() + ' (' + hit[utama] + ' file), tapi Bulan yang dipilih ' + BULAN[blnPilih].toUpperCase() + '.\n\nKalau disimpan, data ' + BULAN[blnPilih] + ' akan diganti. Tekan Cancel lalu ganti Bulan, atau OK kalau memang benar.')) return;
        var dob = skpd.filter(function (v, i) { return skpd.indexOf(v) !== i; }).filter(function (v, i, a) { return a.indexOf(v) === i; });
        if (dob.length && !confirm('SKPD ini punya lebih dari satu file: ' + dob.join(', ') + '.\n\nFile yang isinya sama persis akan dilewati. File lain DIJUMLAHKAN per NIP (misalnya TPP bulan lalu yang terlambat dibayar atau kekurangan TPP), jadi tiap NIP tetap satu baris.\n\nLanjut?')) return;
        prosesTppMassal(files2, skpd);
      };
    }).catch(function (e) { pesan($('mHasil'), 'galat', esc(e.message)); });
  }

  function prosesTppMassal(files, skpdFile) {
    var bln = Number($('mBln').value), jns = $('mJns').value, mode = $('mMode').value, caraBpjs = $('mBpjs').value;
    var perFile = [], semua = [], perbaikan = [], gagal = [], indeks = null, bulanGaji = 0;
    var samaPersis = [], digabung = [], sudahTermasuk = [], lembarLewat = [], dibaca = [];
    var bacaSemua = files.reduce(function (pr, f, i) { return pr.then(function () { return bacaFile(f).then(function (wb) {
      dibaca.push({ f:f, d:parseTpp(wb, true), sk:skpdFile[i], rek:bacaRekapSkpd(wb) });
    }); }); }, Promise.resolve()).then(function () {
      var kunciAngka = function (r) { return r.nip + '|' + r.nilai + '|' + r.bpjs + '|' + r.pphFile; };
      var sidik = {};
      dibaca.forEach(function (x) {
        var d = x.d, sk = x.sk, f = x.f;
        (d.sheetLewat || []).forEach(function (t) { lembarLewat.push(f.name + ' › ' + t); });
        var sid = sk + '|' + JSON.stringify(d.rows.map(function (r) { return [r.nip, r.nilai, r.bpjs, r.pphFile, r.sheet]; }));
        if (sidik[sid]) { samaPersis.push(f.name + ' (sama persis dengan ' + sidik[sid] + ')'); return; }
        // file kecil yang isinya sudah ada sebagai sheet rincian (mis. "(J)") di file lain SKPD yang sama: jangan dijumlah dua kali
        var induk = dibaca.filter(function (y) { return y !== x && y.sk === sk && (y.d.komponen || []).length; }).filter(function (y) {
          var ada = {}; y.d.komponen.forEach(function (r) { ada[r.nip] = true; });
          var cocok = d.rows.filter(function (r) { return ada[r.nip]; }).length;
          return d.rows.length && cocok >= Math.max(1, Math.ceil(d.rows.length * 0.9)); })[0]; // >=90% NIP-nya ada di sheet rincian file lain
        if (induk) { sudahTermasuk.push(f.name + ' (sudah termasuk di sheet rincian ' + induk.f.name + ')'); return; }
        sidik[sid] = f.name;
        var t = { file:f.name, skpd:sk, n:d.rows.length, pns:0, p3k:0, bruto:0, bpjs:0, pph:0, bayar:0, rekap:x.rek };
        d.rows.forEach(function (r) { r.skpd = sk; r.file = f.name; var br = r.nilai + r.pphFile; t.bruto += br; t.bpjs += r.bpjs; t.pph += r.pphFile; t.bayar += br - r.bpjs - r.pphFile;
          if (/P3K|PPPK/i.test(r.sheet || '')) t.p3k++; else t.pns++; semua.push(r); });
        var rek = x.rek, sama = function (a) { return Math.abs(rek.bruto - a.bruto) < 1 && Math.abs(rek.bpjs - a.bpjs) < 1 && Math.abs(rek.pph - a.pph) < 1 && Math.abs(rek.bayar - a.bayar) < 1; };
        var perKode = {}; (d.komponen || []).forEach(function (r) { var a = perKode[r.kode] = perKode[r.kode] || { bruto:0, bpjs:0, pph:0, bayar:0 }, br = r.nilai + r.pphFile; a.bruto += br; a.bpjs += r.bpjs; a.pph += r.pphFile; a.bayar += br - r.bpjs - r.pphFile; });
        // REKAP TOTAL SKPD sering hanya bulan ini, belum termasuk tambahan (mis. sheet "(J)" TPP Januari terlambat)
        var tanpa = function (k) { var a = perKode[k]; return { bruto:t.bruto - a.bruto, bpjs:t.bpjs - a.bpjs, pph:t.pph - a.pph, bayar:t.bayar - a.bayar }; };
        var kodeTambah = rek ? Object.keys(perKode).filter(function (k) { return sama(tanpa(k)); })[0] : null;
        t.cek = !rek ? 'TIDAK ADA REKAP' : sama(t) ? 'BENAR' : kodeTambah ? 'BENAR (REKAP TOTAL belum termasuk tambahan sheet (' + kodeTambah + ') ' + rp(perKode[kodeTambah].bruto) + ')' :
          'BEDA: ' + ['bruto', 'bpjs', 'pph', 'bayar'].filter(function (k) { return Math.abs(rek[k] - t[k]) >= 1; }).map(function (k) { return ({ bruto:'Bruto', bpjs:'BPJS', pph:'PPh', bayar:'Dibayarkan' })[k] + ' rekap ' + rp(rek[k]) + ' vs rincian ' + rp(t[k]); }).join('; ');
        perFile.push(t);
      });
    });
    var H0;
    jalan('Membaca ' + files.length + ' file…', bacaSemua).then(function () { return betulkanNip(semua, bln); }).then(function (h) {
      H0 = h; perbaikan = h.perbaikan; gagal = h.gagal; indeks = h.indeks; bulanGaji = h.bulanGaji; var t = h.t;
      var dipakai = [], kunciG = {};
      semua.filter(function (r) { return /^\d{18}$/.test(r.nip); }).forEach(function (r) {
        var k = r.skpd + '|' + r.nip, a = kunciG[k];
        if (a && a.file !== r.file && (a.files || [a.file]).indexOf(r.file) < 0) { // SKPD sama, file lain: jumlahkan
          a.files = (a.files || [a.file]).concat(r.file); a.nilai += r.nilai; a.bpjs += r.bpjs; a.pphFile += r.pphFile; a.bayarFile = (a.bayarFile === null || a.bayarFile === undefined || r.bayarFile === null || r.bayarFile === undefined) ? null : a.bayarFile + r.bayarFile;
          digabung.push(r.skpd + ': ' + (a.nama || r.nama) + ' (' + r.file + ')'); return; }
        if (!a) kunciG[k] = r; dipakai.push(r); });
      var dilewati = gagal.filter(function (r) { return !/^\d{18}$/.test(r.nip); }).map(function (r) { return esc(r.skpd) + ': ' + esc(r.nama) + ' (NIP di file "' + esc(r.nipFile || '') + '") tidak ditemukan di data gaji, tidak ikut disimpan'; });
      var html = '<h3>Cek file per SKPD (' + perFile.length + ' file)</h3><div class="tabel"><table><thead><tr><th>SKPD</th><th>File</th><th>PNS</th><th>P3K</th><th>Bruto</th><th>Dibayarkan</th><th>Cek REKAP TOTAL</th></tr></thead><tbody>' +
        perFile.map(function (f) { return '<tr' + (/^BEDA/.test(f.cek) ? ' class="merah"' : '') + '><td>' + esc(f.skpd) + '</td><td>' + esc(f.file) + '</td><td class="n">' + rp(f.pns) + '</td><td class="n">' + rp(f.p3k) + '</td><td class="n">' + rp(f.bruto) + '</td><td class="n">' + rp(f.bayar) + '</td><td>' + esc(f.cek) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
        (indeks ? '' : '<div class="galat">Data gaji tahun ' + S.tahun + ' belum ada, jadi NIP tidak bisa dibetulkan otomatis. Unggah gaji induk dulu.</div>') +
        (samaPersis.length ? '<div class="info"><b>Dilewati karena isinya sama persis dengan file lain:</b> ' + samaPersis.map(esc).join('; ') + '</div>' : '') +
        (sudahTermasuk.length ? '<div class="info"><b>Dilewati karena sudah termasuk di file SKPD yang sama:</b> ' + sudahTermasuk.map(esc).join('; ') + '</div>' : '') +
        (lembarLewat.length ? '<details class="info"><summary><b>' + lembarLewat.length + ' sheet tidak dihitung</b> (rincian dari sheet gabungan seperti "PNS (F)+(J)", atau lembar kerja)</summary>' + lembarLewat.map(esc).join('<br>') + '</details>' : '') +
        (digabung.length ? '<details class="info"><summary><b>' + digabung.length + ' pegawai dijumlahkan dari file kedua SKPD yang sama</b> (TPP terlambat/kekurangan, tetap satu baris per NIP)</summary>' + digabung.map(esc).join('<br>') + '</details>' : '') +
        tabelPerbaikan(perbaikan, bulanGaji) +
        '<div class="baris"><button class="ke2" id="mLapor">Unduh daftar kesalahan per SKPD (untuk dikirim ke SKPD)</button></div>';
      var lapor = function () {
        var a = [['NO','SKPD','FILE','NAMA DI FILE','NIP DI FILE','NIP BENAR (DATA GAJI)','NAMA DI DATA GAJI','KESALAHAN','YANG PERLU DILAKUKAN SKPD']], no = 0;
        perbaikan.forEach(function (r) { a.push([++no, r.skpd, r.file, r.nama, r.perbaikan.lama || '', r.nip, r.perbaikan.namaGaji, r.perbaikan.cara + (r.perbaikan.cek ? ' (dicocokkan dari nama, mohon cek)' : ''),
          /000/.test(r.perbaikan.cara) ? 'Ketik NIP sebagai teks (jangan angka) agar digit akhir tidak hilang' : 'Pakai NIP yang benar sesuai data gaji']); });
        gagal.forEach(function (r) { a.push([++no, r.skpd, r.file, r.nama, r.nipFile || r.nip || '', '', '', 'NIP tidak ditemukan di data gaji dan nama tidak cocok', 'Periksa NIP dan nama pegawai']); });
        var b = [['NO','SKPD','FILE','PNS','P3K','BRUTO RINCIAN','DIBAYARKAN RINCIAN','BRUTO REKAP','DIBAYARKAN REKAP','CEK']];
        perFile.forEach(function (f, i) { b.push([i + 1, f.skpd, f.file, f.pns, f.p3k, f.bruto, f.bayar, f.rekap ? f.rekap.bruto : '', f.rekap ? f.rekap.bayar : '', f.cek]); });
        var c = [['NO','TANDA','SKPD','NAMA','NIP','ASN','TPP (SEBELUM PPH)','BPJS','PPH DI FILE','MASALAH','YANG PERLU DILAKUKAN SKPD']], nc = 0, info = [];
        ((S.hasilTpp && S.hasilTpp.rows) || []).forEach(function (r) { (r.catatan || []).forEach(function (k) {
          var dasar = [r.skpd, r.nama, r.nip, r.asn, r.nilai, r.bpjs, r.pph];
          if (/lebih potong/.test(k)) info.push(['ORANYE (lebih)'].concat(dasar, [k, 'Info saja, tidak perlu dibetulkan']));
          else if (/KURANG POTONG/.test(k)) c.push([++nc, 'MERAH (kurang)'].concat(dasar, [k, /^BPJS/.test(k) ? 'Potong BPJS 1% dari TPP yang dibayar' : 'Cek golongan & hitungan PPh; kekurangan dipotong di bulan berikutnya']));
          else if (/^DIBAYARKAN di file/.test(k)) c.push([++nc, 'MERAH'].concat(dasar, [k, 'Jelaskan: TPP ditahan/tidak dibayar? Bila tidak dibayar, bruto & PPh harus 0'])); }); });
        info.forEach(function (x) { c.push([++nc].concat(x)); }); // info tarif/golongan di bawah, yang merah di atas
        return [{ nama:'NIP SALAH', data:a, lebar:[5,28,34,28,22,22,28,46,50] }, { nama:'CEK REKAP TOTAL', data:b, lebar:[5,28,34,6,6,16,16,16,16,60] },
          { nama:'PPH BPJS DIBAYARKAN', data:c, lebar:[5,14,26,30,22,6,14,10,12,70,50] }];
      };
      S.hasilTpp = hitungTpp({ rows:dipakai, dilewati:dilewati, el:'mHasil', massal:{ html:html, lapor:lapor, jmlSkpd:perFile.length } }, t, bln, jns, mode, '__FILE__', 'BULANAN', caraBpjs);
      tampilHasilTpp(bln, jns);
    }).catch(function (e) { pesan($('mHasil'), 'galat', esc(e.message)); });
  }

  function hitungTpp(dataFile, t, bln, jns, mode, skpdPilih, akhir, caraBpjs) {
    var P = susunPegawai(t), hitungNip = {};
    var diajukan = {}; // NIP -> SKPD lain yang mengajukan TPP jenis & bulan sama (data tersimpan + file ini)
    (t.tpp || []).forEach(function (x) { if (Number(x[0]) === bln && String(x[1]) === jns) (diajukan[String(x[2])] = diajukan[String(x[2])] || {})[String(x[4])] = true; });
    dataFile.rows.forEach(function (r) { var sk = skpdPilih === '__FILE__' ? r.skpd : skpdPilih; if (sk) (diajukan[r.nip] = diajukan[r.nip] || {})[sk] = true; });
    var kunciGanda = function (r) { return r.nip + '|' + (skpdPilih === '__FILE__' ? r.skpd : ''); }; // double job di SKPD lain boleh
    dataFile.rows.forEach(function (r) { hitungNip[kunciGanda(r)] = (hitungNip[kunciGanda(r)] || 0) + 1; });
    // Double job / Plt: TPP jenis & bulan sama dari SKPD lain (yang sudah tersimpan, atau baris SKPD lain di file ini).
    // BPJS (batas Rp12 jt) dan PPh TER dihitung GABUNGAN per NIP; SKPD yang menyimpan terakhir menanggung sisanya,
    // sehingga jumlah semua SKPD selalu benar walau SKPD lain menyimpan ulang.
    var skpdFile = {}; dataFile.rows.forEach(function (r) { var sk = skpdPilih === '__FILE__' ? r.skpd : skpdPilih; if (sk) skpdFile[sk] = true; });
    var lainSk = {};
    var tambahLain = function (nip, sk, nilai, bpjs, pph, ter) { var a = lainSk[nip] || (lainSk[nip] = { nilai:0, nilaiTer:0, pph:0, bpjs:0, skpd:[] });
      a.nilai += nilai; a.bpjs += bpjs; if (ter) { a.nilaiTer += nilai; a.pph += pph; } if (a.skpd.indexOf(sk) < 0) a.skpd.push(sk); };
    (t.tpp || []).forEach(function (x) { if (Number(x[0]) === bln && String(x[1]) === jns && !skpdFile[String(x[4])])
      tambahLain(String(x[2]), String(x[4]), Number(x[5]) || 0, Number(x[6]) || 0, Number(x[7]) || 0, x[10] !== 'GOL' && x[10] !== 'FILE'); });
    var hasil = dataFile.rows.map(function (r) {
      var p = P[r.nip] || { nip:r.nip, nama:r.nama, asn:H.asnDariNip(r.nip), bulan:{}, status:'TK/0', statusOto:'TK/0', berhenti:null };
      var b = p.bulan[bln] || {};
      var skpd = skpdPilih === '__FILE__' ? r.skpd : skpdPilih;
      var o = { nip:r.nip, nama:r.nama || p.nama, skpd:skpd, asn:p.asn, gol:p.gol || '', nilai:r.nilai, bpjs:r.bpjs, status:p.status, kategori:H.KATEGORI[p.status] || 'A',
        brutoGaji:b.brutoGaji || 0, pphGaji:b.pphGaji || 0, catatan:[], rinci:r.rinci || null };
      if (r.nilaiDiketik !== null && r.nilaiDiketik !== undefined) o.catatan.push('NILAI TPP di file Rp' + rp(r.nilaiDiketik) + ' beda dengan rincian (Perbup × kinerja & absensi); dipakai hasil rincian Rp' + rp(r.nilai));
      var ls = lainSk[r.nip] || { nilai:0, nilaiTer:0, pph:0, bpjs:0, skpd:[] }, adaLain = ls.skpd.length > 0;
      // BPJS 1% seharusnya untuk SKPD ini: 1% × min(TPP semua SKPD, 12 jt − gaji) dikurangi BPJS yang sudah dipotong SKPD lain
      var bpjsHarus = function (sisa) { var tot = Math.round(Math.min(r.nilai + ls.nilai, sisa) * 0.01);
        return adaLain ? Math.max(0, Math.min(Math.round(r.nilai * 0.01), tot - ls.bpjs)) : Math.round(Math.min(r.nilai, sisa) * 0.01); };
      if (adaLain && r.nilai > 0) o.catatan.push('DOUBLE JOB: TPP ' + BULAN[bln] + ' juga dari ' + ls.skpd.join(', ') + ' (Rp' + rp(ls.nilai) + '); batas Rp12 jt BPJS' + (mode === 'TER' ? ' dan PPh TER' : '') + ' dihitung gabungan');
      if (caraBpjs === 'OTO') {
        // BPJS Kesehatan 1% pegawai: dasar upah = gaji pokok + tunj. keluarga/jabatan/fungsional + TPP, paling tinggi Rp12 jt
        var dasarGaji = b.dasarThr || 0, sisaBatas = Math.max(0, 12000000 - dasarGaji);
        o.bpjs = bpjsHarus(sisaBatas); o.bpjsFile = r.bpjs;
        if (!b.adaInduk) o.catatan.push('BPJS dihitung tanpa data gaji HSU: 1% × TPP, batas Rp12 jt belum pasti (periksa lagi setelah gaji pegawai ini masuk)');
        else if (r.nilai + ls.nilai > sisaBatas) o.catatan.push('BPJS kena batas Rp12 jt (dasar gaji ' + rp(dasarGaji) + (adaLain ? ' + TPP SKPD lain ' + rp(ls.nilai) : '') + ')');
        if (r.bpjs && Math.abs(r.bpjs - o.bpjs) > 1) o.catatan.push('BPJS di file ' + rp(r.bpjs) + ', hitungan ' + rp(o.bpjs));
      } else if (b.adaInduk && r.nilai > 0) {
        // BPJS 1% dari TPP yang dibayar (setelah potongan absen), batas Rp12 jt bersama gaji. Lebih potong = oranye, kurang = merah.
        var sisaB = Math.max(0, 12000000 - (b.dasarThr || 0)), harusB = bpjsHarus(sisaB), selB = r.bpjs - harusB;
        if (selB < -1) o.catatan.push('BPJS KURANG POTONG: BPJS di file ' + rp(r.bpjs) + ', seharusnya ' + rp(harusB) + ' (1% × ' + rp(Math.min(r.nilai, sisaB)) + '), kurang ' + rp(-selB) + '. Angka file tetap dipakai, tegur SKPD');
        else if (selB > 1) o.catatan.push('BPJS lebih potong ' + rp(selB) + ' (file ' + rp(r.bpjs) + ', hitungan ' + rp(harusB) + '): info, tidak masalah');
      }
      if (r.bayarFile !== null && r.bayarFile !== undefined && Math.abs(r.nilai - r.bpjs - r.bayarFile) > 1)
        o.catatan.push('DIBAYARKAN di file ' + rp(r.bayarFile) + ', seharusnya ' + rp(r.nilai - r.bpjs) + ' (bruto − BPJS − PPh): cek apakah TPP-nya ditahan/tidak dibayar');
      if (r.perbaikan) o.catatan.push('NIP DIPERBAIKI dari ' + (r.perbaikan.lama || '(kosong)') + ': ' + r.perbaikan.cara + (r.perbaikan.cek ? ' — mohon cek' : ''));
      if (!P[r.nip]) o.catatan.push(/000$/.test(r.nip) ? 'NIP TIDAK DITEMUKAN di data gaji: NIP berakhiran 000, kemungkinan rusak karena tersimpan sebagai angka di Excel (ketik ulang NIP sebagai teks)' : 'NIP TIDAK DITEMUKAN di data gaji tahun ini (cek salah ketik)');
      else if (!b.adaInduk) { var akhirG = 0; Object.keys(p.bulan).forEach(function (m) { if (p.bulan[m].adaInduk && Number(m) > akhirG) akhirG = Number(m); });
        o.catatan.push(!P._bulanAdaGaji[bln] ? 'Gaji ' + BULAN[bln] + ' belum diunggah BPKAD' : 'Gaji bulan ini tidak ditemukan' + (akhirG && akhirG < bln ? ' (gaji terakhir ' + BULAN[akhirG] + ': pensiun/berhenti?)' : '')); }
      if (P[r.nip] && b.adaInduk && p.skpdGaji && skpd && p.skpdGaji !== skpd && !(GRUP_GAJI_KLIEN[skpd] === p.skpdGaji || GRUP_GAJI_KLIEN[p.skpdGaji] === skpd))
        o.catatan.push('Info: gaji ' + BULAN[bln] + ' tercatat di ' + p.skpdGaji + ' (pegawai pindahan / Plt / double job)');
      var lainSkpd = Object.keys(diajukan[r.nip] || {}).filter(function (x) { return x && x !== skpd; });
      if (lainSkpd.length) o.catatan.push('JUGA DIAJUKAN oleh ' + lainSkpd.join(', ') + ' bulan ini: boleh bila Plt/double job atau kurang bayar TPP di SKPD lama; kalau pindah biasa hanya satu SKPD (mohon cek)');
      if (hitungNip[kunciGanda(r)] > 1) o.catatan.push('NIP GANDA di file (' + hitungNip[kunciGanda(r)] + ' baris)');
      if (P[r.nip] && r.nama && p.nama) {
        if (miripNama(r.nama, p.nama) < 0.6) o.catatan.push('NAMA BEDA dengan data gaji: NIP ini milik ' + p.nama);
      }
      var lainNilai = 0, lainPph = 0;
      Object.keys(b.tppPerJenis || {}).forEach(function (j) { if (j !== jns) { lainNilai += b.tppPerJenis[j].nilai; lainPph += b.tppPerJenis[j].pph; } });
      lainNilai += ls.nilaiTer; lainPph += ls.pph; // TPP jenis sama dari SKPD lain (double job)
      var terakhir = akhir !== 'BULANAN' && (bln === 12 || (p.berhenti && p.berhenti.bulan === bln));
      if (p.berhenti && p.berhenti.bulan < bln) o.catatan.push('Pegawai sudah ' + p.berhenti.status + ' (bulan ' + p.berhenti.bulan + ')');
      if (mode === 'FILE') { o.pph = r.pphFile; o.metode = 'FILE'; o.catatan.push('Cara lama (final)');
        // PPh tetap angka file (sudah dipotong & disetor SKPD); hanya ditandai.
        // Aturan Vard: LEBIH potong tidak masalah (info). KURANG potong ditandai merah.
        // Acuan: PNS = tarif golongan di data gaji; P3K/golongan tidak diketahui = tarif 0/5/15% yang paling dekat dengan angka file.
        if (r.nilai > 0) {
          var tgF = (p.asn !== 'P3K' && P[r.nip]) ? H.tarifGolongan(p.gol || '', p.asn) : null, acuanT = tgF, dariGol = tgF !== null;
          if (acuanT === null) acuanT = [0, 0.05, 0.15].reduce(function (x, t) { return Math.abs(r.pphFile - r.nilai * t) < Math.abs(r.pphFile - r.nilai * x) ? t : x; }, 0);
          var seharusnya = Math.round(r.nilai * acuanT), sel = r.pphFile - seharusnya, ketT = (dariGol ? 'gol. ' + p.gol + ' ' : '') + Math.round(acuanT * 100) + '% × TPP ' + rp(r.nilai);
          if (sel < -1) o.catatan.push('PPH KURANG POTONG: PPh di file ' + rp(r.pphFile) + ', seharusnya ' + rp(seharusnya) + ' (' + ketT + '), kurang ' + rp(-sel) + '. Angka file tetap dipakai, tegur SKPD');
          else if (sel > 1) o.catatan.push('PPh lebih potong ' + rp(sel) + ' (file ' + rp(r.pphFile) + ', hitungan ' + rp(seharusnya) + ' = ' + ketT + '): info, tidak masalah');
        }
      }
      else if (mode === 'GOL') {
        var gol = p.gol || '', tg = H.tarifGolongan(gol, p.asn);
        o.metode = 'GOL'; o.tarif = tg;
        if (tg === null) { o.pph = 0; o.catatan.push('Golongan tidak diketahui (' + (gol || 'tidak ada di data gaji') + '): PPh belum dihitung'); }
        else { o.pph = Math.floor(r.nilai * tg); o.catatan.push('Cara lama gol. ' + gol + ' (final)'); }
      }
      else if (terakhir) {
        // rampung: ganti TPP jenis ini di bulan ini dengan isi file
        var pp = JSON.parse(JSON.stringify(p)); var bb = pp.bulan[bln] || (pp.bulan[bln] = { brutoGaji:0, pphGaji:0, dasarPensiun:0, dasarThr:0, brutoInduk:0, ekstraGaji:0, adaInduk:false, tppPerJenis:{} });
        bb.tppPerJenis = bb.tppPerJenis || {}; bb.tppPerJenis[jns] = { nilai:r.nilai + ls.nilaiTer, pph:0 };
        bb.nilaiTpp = 0; bb.pphTpp = ls.pph; bb.nilaiTppRutin = 0;
        Object.keys(bb.tppPerJenis).forEach(function (j) { bb.nilaiTpp += bb.tppPerJenis[j].nilai; if (j !== jns) bb.pphTpp += bb.tppPerJenis[j].pph; if (j === 'TPP') bb.nilaiTppRutin += bb.tppPerJenis[j].nilai; });
        bb.adaTpp = true;
        var R = H.hitungRampung(pp, { estimasi:'terakhir', tambahThrG13:true, adaThr:p.adaThr, adaG13:p.adaG13, bulanAdaGaji:P._bulanAdaGaji });
        if (!R) { o.pph = 0; o.catatan.push('Data setahun tidak ada'); }
        else {
          var gajiAkhir = R.pphGajiAkhir === null ? 0 : R.pphGajiAkhir;
          o.pph = Math.round(R.pphAkhir - gajiAkhir - bb.pphTpp);
          o.catatan.push('RAMPUNG (masa pajak terakhir)');
          if (R.pphGajiAkhir === null) o.catatan.push('Gaji bulan ini belum diunggah: rampung belum final');
          if (R.bulanEstimasi) o.catatan.push(R.bulanEstimasi + ' bulan memakai estimasi');
          if (R.ekstraEstimasi) o.catatan.push('THR/gaji ke-13 belum diunggah: diperkirakan');
          if (o.pph < 0) o.catatan.push('LEBIH POTONG: dikembalikan ke pegawai');
        }
        o.metode = 'RAMPUNG';
      } else {
        var x = H.hitungTppBulan({ status:p.status, brutoGaji:b.brutoGaji || 0, pphGaji:b.pphGaji || 0, nilaiTpp:r.nilai, nilaiTppLain:lainNilai, pphTppLain:lainPph });
        o.pph = x.pphTpp; o.tarif = x.tarif; o.brutoGab = x.brutoGab; o.metode = 'TER';
        if (akhir === 'BULANAN' && (bln === 12 || (p.berhenti && p.berhenti.bulan === bln))) o.catatan.push('Masa terakhir dihitung BULANAN (tanpa rampung)');
        if (x.catatan) o.catatan.push(x.catatan);
      }
      o.brutoTpp = o.nilai + (o.pph || 0); o.dibayar = o.nilai - o.bpjs;
      o.tarifTeks = o.tarif === undefined || o.tarif === null ? '' : (o.tarif * 100).toFixed(2).replace('.', ',') + '%';
      o.ket = o.catatan.join('; '); o._merah = o.catatan.some(function (c) { return /tidak ditemukan|TIDAK DITEMUKAN|GANDA|NAMA BEDA|di luar|LEBIH|sudah|cek|Golongan tidak|DIBAYARKAN di file|KURANG POTONG/.test(c); });
      o._oren = !o._merah && o.catatan.some(function (c) { return /lebih potong|DOUBLE JOB|tanpa data gaji|beda dengan rincian/.test(c); });
      o._fatal = o.catatan.some(function (c) { return /TIDAK DITEMUKAN|GANDA|NAMA BEDA/.test(c); });
      // baris SKPD lain di file yang sama (unggah banyak SKPD) ikut dihitung untuk baris berikutnya dengan NIP sama
      if (skpdPilih === '__FILE__' && hitungNip[kunciGanda(r)] === 1) tambahLain(r.nip, skpd, r.nilai, o.bpjs, o.pph || 0, o.metode === 'TER' || o.metode === 'RAMPUNG');
      return o;
    });
    return { bln:bln, jns:jns, mode:mode, rows:hasil, skpdPilih:skpdPilih, dilewati:dataFile.dilewati || [], el:dataFile.el, massal:dataFile.massal, info:dataFile.info || '' };
  }

  function tampilHasilTpp(bln, jns) {
    var R = S.hasilTpp, rows = R.rows, tot = { nilai:0, pph:0, bruto:0, bpjs:0, bayar:0 }, masalah = 0;
    rows.forEach(function (r) { tot.nilai += r.nilai; tot.pph += r.pph || 0; tot.bruto += r.brutoTpp; tot.bpjs += r.bpjs; tot.bayar += r.dibayar; if (r._merah) masalah++; });
    var el = $(R.el || 'tHasil'); ['tHasil', 'mHasil'].forEach(function (x) { if (x !== (R.el || 'tHasil') && $(x)) $(x).innerHTML = ''; });
    el.innerHTML = (R.massal ? R.massal.html : R.info) + '<div class="ringkas"><div>Pegawai<b>' + rp(rows.length) + '</b></div><div>Nilai TPP<b>' + rp(tot.nilai) + '</b></div><div>PPh TPP (' + ({ TER:'TER', GOL:'tarif golongan', FILE:'dari file' })[R.mode] + ')<b>' + rp(tot.pph) + '</b></div>' +
      '<div>Bruto TPP<b>' + rp(tot.bruto) + '</b></div><div>BPJS<b>' + rp(tot.bpjs) + '</b></div><div>Dibayarkan<b>' + rp(tot.bayar) + '</b></div></div>' +
      (masalah ? '<div class="peringatan">' + masalah + ' baris perlu dicek (warna merah, lihat kolom Keterangan). Ketik <b>TIDAK DITEMUKAN</b>, <b>GANDA</b> atau <b>NAMA BEDA</b> di kotak cari untuk menyaring.</div>' : '') +
      ((rows.some(function (r) { return r._fatal; }) || R.dilewati.length) && !isAdmin() ? '<div class="galat"><b>Data belum bisa disimpan</b> sampai NIP yang bermasalah diperbaiki (lihat baris merah dan daftar di bawah). Nama yang hanya beda ejaan atau gelar tidak menghalangi.</div>' : '') +
      (R.dilewati.length ? '<div class="galat"><b>' + R.dilewati.length + ' baris tidak dibaca</b> karena NIP kosong atau tidak 18 angka:<br>' + R.dilewati.slice(0, 20).join('<br>') + (R.dilewati.length > 20 ? '<br>…' : '') + '</div>' : '') +
      (isAdmin() ? '' : '<div class="simpan-ajak">Periksa angka di atas. Kalau sudah benar, klik <b>Simpan</b>. Tanpa Simpan, data belum masuk ke BPKAD.</div>') +
      '<div class="baris"><button id="tSimpan">' + (isAdmin() ? 'Simpan ke database: ' + BULAN[bln] + ' ' + S.tahun + ' – ' + jns : 'Simpan ' + esc(namaJenisTpp(jns)) + ' ' + BULAN[bln] + ' ' + S.tahun) + '</button><button class="ke2" id="tUnduh">Unduh hasil Excel</button><button class="ke2" id="tLengkap">Unduh file lengkap (format SKPD, PPh terisi)</button><button class="ke2" id="tTT2">Unduh tanda terima</button></div><div id="tTabel"></div>';
    tabel($('tTabel'), !isAdmin() ? [['nip','NIP'],['nama','Nama'],['gol','Gol']].concat(R.mode === 'TER' ? [['status','PTKP'],['brutoGaji','Bruto gaji','n']] : [], [['nilai','Nilai TPP','n'],['tarifTeks','Tarif'],['pph','PPh','n'],['brutoTpp','Bruto','n'],['bpjs','BPJS','n'],['dibayar','Dibayarkan','n'],['ket','Keterangan']]) : [['nip','NIP'],['nama','Nama'],['skpd','SKPD'],['gol','Gol'],['status','PTKP'],['kategori','TER'],['brutoGaji','Bruto gaji','n'],['nilai','Nilai TPP','n'],['tarifTeks','Tarif'],['pphGaji','PPh gaji','n'],['pph','PPh TPP','n'],['brutoTpp','Bruto TPP','n'],['bpjs','BPJS','n'],['dibayar','Dibayarkan','n'],['ket','Keterangan']], rows);
    if (!isAdmin()) { S.belumSimpan = namaJenisTpp(jns) + ' ' + BULAN[bln]; ['tUnduh', 'tLengkap', 'tTT2'].forEach(function (x) { $(x).classList.add('sembunyi'); }); $('tSelesai').innerHTML = ''; }
    $('tSimpan').onclick = function () {
      if (R.skpdPilih === '__FILE__' && rows.some(function (r) { return !r.skpd; })) return alert('Ada baris tanpa SKPD di file. Isi kolom SKPD atau pilih satu SKPD.');
      if ((R.blokir || []).length) { if (!isAdmin()) return alert('Belum bisa disimpan: ada ' + R.blokir.length + ' hal yang harus dibetulkan di file (lihat kotak merah di atas). Betulkan file, lalu unggah ulang.');
        if (!confirm('Ada ' + R.blokir.length + ' hal yang seharusnya dibetulkan SKPD (kotak merah di atas). Tetap simpan?')) return; }
      var fatal = rows.filter(function (r) { return r._fatal; }).length;
      if ((fatal || R.dilewati.length) && !isAdmin()) return alert('Belum bisa disimpan: masih ada ' + fatal + ' baris NIP bermasalah (tidak ditemukan / ganda / nama beda)' + (R.dilewati.length ? ' dan ' + R.dilewati.length + ' baris NIP kosong / tidak 18 angka' : '') + '.\n\nKetik "TIDAK DITEMUKAN", "GANDA" atau "NAMA BEDA" di kotak cari untuk melihat barisnya. Perbaiki NIP di file, lalu unggah ulang.\n\nKalau pegawainya memang baru dan belum ada di data gaji, hubungi BPKAD.');
      if ((fatal || R.dilewati.length) && !confirm('Masih ada ' + fatal + ' baris NIP bermasalah (tidak ditemukan / ganda / nama beda)' + (R.dilewati.length ? ' dan ' + R.dilewati.length + ' baris tidak terbaca' : '') + '.\n\nSebaiknya perbaiki file lalu unggah ulang.\nTetap simpan sekarang?')) return;
      var kirim = rows.map(function (r) { return [r.nip, r.nama, r.skpd, r.nilai, r.bpjs, r.pph || 0, r.brutoTpp, r.metode, r.kategori, r.status, r.asn, '', '', r.rinci ? JSON.stringify(r.rinci) : '']; });
      var data = { tahun:S.tahun, bulan:R.bln, jenis:R.jns, rows:kirim };
      if (isAdmin()) { if (R.skpdPilih === '__FILE__') data.bulk = true; else data.skpd = R.skpdPilih; }
      jalan('Menyimpan…', api('saveTpp', data)).then(function (j) {
        if (!isAdmin()) { S.belumSimpan = ''; $('tHasil').innerHTML = '<div class="sukses"><b>Tersimpan.</b> ' + esc(namaJenisTpp(R.jns)) + ' ' + BULAN[R.bln] + ' ' + S.tahun + ': ' + rp(j.jumlah) + ' pegawai, dibayarkan Rp ' + rp(tot.bayar) + '.</div>';
          $('tSelesai').innerHTML = '<div class="info">Langkah terakhir: unduh dua file di bawah ini.</div>'; S.segarStatusTpp(false); $('tLangkah4').scrollIntoView({ behavior:'smooth', block:'center' }); return; }
        alert('Tersimpan: ' + rp(j.jumlah) + ' pegawai (' + j.kode + ')' + (R.massal ? ' dari ' + R.massal.jmlSkpd + ' SKPD. Data SKPD lain yang tidak ada di unggahan ini tidak berubah.' : '.')); });
    };
    $('tLengkap').onclick = function () { unduhLengkapTpp(R); };
    $('tTT2').onclick = function () { unduhTandaTerima(rows, R.bln, R.skpdPilih); };
    if (R.massal) $('mLapor').onclick = function () { unduhXlsx('Kesalahan_File_TPP_SKPD_' + S.tahun + '_' + ('0' + R.bln).slice(-2) + '.xlsx', R.massal.lapor()); };
    $('tUnduh').onclick = function () {
      var d = [['NO','NIP','NAMA','SKPD','ASN','STATUS PTKP','KATEGORI TER','BRUTO GAJI','NILAI TPP','TARIF','PPH GAJI','PPH TPP','BRUTO TPP','BPJS','DIBAYARKAN','CARA','KETERANGAN']];
      rows.forEach(function (r, i) { d.push([i + 1, r.nip, r.nama, r.skpd, r.asn, r.status, r.kategori, r.brutoGaji, r.nilai, r.tarif === undefined ? '' : r.tarif, r.pphGaji, r.pph, r.brutoTpp, r.bpjs, r.dibayar, r.metode, r.ket]); });
      unduhXlsx('Hitung_TPP_' + S.tahun + '_' + ('0' + R.bln).slice(-2) + '_' + R.jns + '.xlsx', [{ nama:'Hasil', data:d, lebar:[5,20,30,26,6,8,6,14,14,7,12,12,14,10,14,8,40] }]);
    };
  }

  /* ---------- ESTIMASI & RAMPUNG ---------- */
  function vRampung() {
    $('isi').innerHTML = '<div class="kartu"><h2>Estimasi & Rampung PPh ' + S.tahun + '</h2>' +
      '<div class="baris"><label>Bulan yang belum ada datanya diisi dengan <select id="rEst"><option value="terakhir">Sama dengan bulan terakhir</option><option value="rata">Rata-rata bulan yang ada</option><option value="tidak">Tidak diisi (hanya data asli)</option></select></label>' +
      '<label style="flex-direction:row;align-items:center;gap:6px"><input type="checkbox" id="rThr" checked style="min-width:0"> Tambah perkiraan THR & gaji ke-13 bila belum diunggah</label>' +
      '<button id="rBtn">Hitung</button></div>' +
      '<div class="info">Rampung = PPh setahun (gaji + gaji ke-13 + THR + TPP, dikurangi biaya jabatan, iuran pensiun 4,75% (PNS), PTKP, tarif Pasal 17) − PPh yang sudah dipotong. Pegawai pensiun/meninggal/pindah luar dihitung sampai bulan berhentinya. TPP yang dihitung <b>cara lama</b> (final) tidak ikut rampung. Angka dengan bulan estimasi adalah <b>perkiraan</b>.</div><div id="rHasil"></div></div>';
    $('rBtn').onclick = function () {
      var est = $('rEst').value, thr = $('rThr').checked;
      jalan('Mengambil data setahun…', api('getTahunan', { tahun:S.tahun })).then(function (t) {
        var P = susunPegawai(t), rows = [];
        Object.keys(P).forEach(function (k) {
          var p = P[k];
          var r = H.hitungRampung({ nip:p.nip, asn:p.asn, status:p.status, bulan:p.bulan, berhenti:p.berhenti }, { estimasi:est, tambahThrG13:thr, adaThr:p.adaThr, adaG13:p.adaG13, bulanAdaGaji:P._bulanAdaGaji });
          if (!r) return;
          rows.push({ nip:p.nip, nama:p.nama, skpd:p.skpd, asn:p.asn, status:p.status, bulanAkhir:r.bulanAkhir, est:r.bulanEstimasi, bruto:r.bruto, neto:r.neto, pkp:r.pkp, pphSetahun:r.pphSetahun,
            dipotong:r.sudahDipotong, pphAkhir:r.pphAkhir, pphGajiAkhir:r.pphGajiAkhir === null ? '' : r.pphGajiAkhir, pphTppAkhir:r.pphTppAkhir === null ? '' : r.pphTppAkhir,
            ket:(p.berhenti ? p.berhenti.status + ' bulan ' + p.berhenti.bulan + (r.disetahunkan ? ' (disetahunkan)' : '') + '; ' : '') + (r.bulanEstimasi ? r.bulanEstimasi + ' bulan estimasi' : 'data lengkap') + (r.pphAkhir < 0 ? '; LEBIH POTONG' : ''),
            _merah:r.pphAkhir < 0 });
        });
        rows.sort(function (a, b) { return (a.skpd + a.nama).localeCompare(b.skpd + b.nama); });
        S.hasilRampung = rows;
        // pegawai dengan gaji terusan = sudah meninggal; tanpa status, bulan sesudahnya ikut diperkirakan
        var terus = {}; t.gaji.forEach(function (r) { var p = P[r[2]]; if (r[1] === 'TERUSAN' && p && !p.berhenti) terus[r[2]] = p.nama + ' (' + (p.skpd || r[4]) + ')'; }); terus = Object.keys(terus).map(function (k) { return terus[k]; }).sort();
        var rek = {};
        rows.forEach(function (r) { var x = rek[r.skpd] || (rek[r.skpd] = { skpd:r.skpd, n:0, setahun:0, dipotong:0, akhir:0, gaji:0, tpp:0 }); x.n++; x.setahun += r.pphSetahun; x.dipotong += r.dipotong; x.akhir += r.pphAkhir; x.gaji += Number(r.pphGajiAkhir) || 0; x.tpp += Number(r.pphTppAkhir) || 0; });
        var rk = Object.keys(rek).sort().map(function (k) { return rek[k]; });
        var T = rk.reduce(function (a, x) { a.n += x.n; a.akhir += x.akhir; a.tpp += x.tpp; a.gaji += x.gaji; return a; }, { n:0, akhir:0, tpp:0, gaji:0 });
        $('rHasil').innerHTML = (terus.length ? '<div class="peringatan"><b>' + terus.length + ' pegawai menerima gaji terusan tetapi belum ditandai Meninggal.</b> Rampungnya belum benar karena gajinya masih diperkirakan sampai Desember. Tandai di menu Pegawai: ' + terus.slice(0, 15).map(esc).join('; ') + (terus.length > 15 ? '; …' : '') + '.</div>' : '') + '<div class="ringkas"><div>Pegawai<b>' + rp(T.n) + '</b></div><div>PPh masa terakhir (total)<b>' + rp(T.akhir) + '</b></div><div>…dari PPh gaji Des (aplikasi gaji)<b>' + rp(T.gaji) + '</b></div><div>…sisanya PPh TPP Des<b>' + rp(T.tpp) + '</b></div></div>' +
          '<div class="baris"><button class="ke2" id="rUnduh">Unduh Excel (per pegawai + rekap SKPD)</button></div><h3>Rekap per SKPD</h3><div id="rRek"></div><h3>Per pegawai</h3><div id="rTabel"></div>';
        rk.forEach(function (x) { x.nip = ''; x.nama = ''; });
        tabel($('rRek'), [['skpd','SKPD'],['n','Pegawai','n'],['setahun','PPh setahun','n'],['dipotong','Sudah dipotong','n'],['akhir','PPh masa terakhir','n'],['gaji','PPh gaji Des','n'],['tpp','PPh TPP Des','n']], rk, { per:60 });
        tabel($('rTabel'), [['nip','NIP'],['nama','Nama'],['skpd','SKPD'],['status','PTKP'],['est','Bln est.','n'],['bruto','Bruto setahun','n'],['pkp','PKP','n'],['pphSetahun','PPh setahun','n'],['dipotong','Sudah dipotong','n'],['pphAkhir','PPh masa terakhir','n'],['pphGajiAkhir','PPh gaji Des','n'],['pphTppAkhir','PPh TPP Des','n'],['ket','Keterangan']], rows);
        $('rUnduh').onclick = function () {
          var d1 = [['NO','NIP','NAMA','SKPD','ASN','STATUS PTKP','BULAN TERAKHIR','BULAN ESTIMASI','BRUTO SETAHUN','NETO','PKP','PPH SETAHUN','SUDAH DIPOTONG','PPH MASA TERAKHIR','PPH GAJI DES (APLIKASI GAJI)','PPH TPP DES','KETERANGAN']];
          rows.forEach(function (r, i) { d1.push([i + 1, r.nip, r.nama, r.skpd, r.asn, r.status, r.bulanAkhir, r.est, r.bruto, r.neto, r.pkp, r.pphSetahun, r.dipotong, r.pphAkhir, r.pphGajiAkhir, r.pphTppAkhir, r.ket]); });
          var d2 = [['NO','SKPD','PEGAWAI','PPH SETAHUN','SUDAH DIPOTONG','PPH MASA TERAKHIR','PPH GAJI DES','PPH TPP DES']];
          rk.forEach(function (x, i) { d2.push([i + 1, x.skpd, x.n, x.setahun, x.dipotong, x.akhir, x.gaji, x.tpp]); });
          unduhXlsx('Rampung_' + S.tahun + '_' + (est === 'tidak' ? 'AKTUAL' : 'ESTIMASI') + '.xlsx', [{ nama:'Per Pegawai', data:d1, lebar:[5,20,30,26,6,8,8,8,16,16,14,14,14,16,16,14,40] }, { nama:'Rekap SKPD', data:d2, lebar:[5,34,9,16,16,18,16,16] }]);
        };
      }).catch(function (e) { pesan($('rHasil'), 'galat', esc(e.message)); });
    };
  }

  /* ---------- PEGAWAI ---------- */
  function vPegawai() {
    $('isi').innerHTML = '<div class="kartu"><h2>Cari pegawai</h2><div class="baris"><label>NIP atau nama <input id="pNip" placeholder="18 angka NIP, atau sebagian nama" style="min-width:220px"></label><button id="pCari">Cari</button></div><div id="pHasil"></div></div>';
    $('pCari').onclick = function () {
      var isian = $('pNip').value.trim(), nip = isian.replace(/\s/g, '');
      if (/^\d+$/.test(nip)) { if (nip.length !== 18) return alert('NIP harus 18 angka (yang diketik ' + nip.length + ' angka).'); return buka(nip); }
      if (isian.length < 3) return alert('Ketik NIP 18 angka, atau minimal 3 huruf nama.');
      jalan('Mencari…', api('cariPegawai', { tahun:S.tahun, nama:isian })).then(function (j) {
        if (!j.rows.length) return pesan($('pHasil'), 'peringatan', 'Nama "' + esc(isian) + '" tidak ditemukan di data ' + S.tahun + '.');
        $('pHasil').innerHTML = '<div class="info">' + j.jumlah + ' pegawai ditemukan' + (j.jumlah > j.rows.length ? ', ditampilkan ' + j.rows.length + ' pertama. Ketik nama lebih lengkap untuk mempersempit' : '') + '.</div><div class="tabel"><table><thead><tr><th>NIP</th><th>Nama</th><th>SKPD</th><th></th></tr></thead><tbody>' +
          j.rows.map(function (r) { return '<tr><td>' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td><td>' + esc(r[2]) + '</td><td><button class="ke2 kecil pLihat" data-n="' + esc(r[0]) + '">Lihat</button></td></tr>'; }).join('') + '</tbody></table></div>';
        $('pHasil').querySelectorAll('.pLihat').forEach(function (b) { b.onclick = function () { $('pNip').value = b.dataset.n; buka(b.dataset.n); }; });
      }).catch(function () {});
    };
    $('pNip').onkeydown = function (e) { if (e.key === 'Enter') $('pCari').click(); };
    function buka(nip) {
      jalan('Mencari…', api('getTahunan', { tahun:S.tahun, nips:[nip] })).then(function (t) {
        var p = susunPegawai(t)[nip];
        if (!p) return pesan($('pHasil'), 'peringatan', 'NIP tidak ditemukan di data ' + S.tahun + '.');
        var bl = '';
        for (var m = 1; m <= 12; m++) { var b = p.bulan[m]; bl += '<tr><td>' + BULAN[m] + '</td>' + (b ? '<td class="n">' + rp(b.brutoGaji) + '</td><td class="n">' + rp(b.pphGaji) + '</td><td class="n">' + rp(b.nilaiTpp) + '</td><td class="n">' + rp(b.pphTpp) + '</td>' : '<td colspan="4" class="tidak">belum ada data</td>') + '</tr>'; }
        var st = p.berhenti || { status:'AKTIF', bulan:12, disetahunkan:false };
        $('pHasil').innerHTML = '<div class="ringkas"><div>Nama<b>' + esc(p.nama) + '</b></div><div>SKPD<b>' + esc(p.skpd) + '</b></div><div>ASN<b>' + p.asn + '</b></div><div>PTKP dipakai<b>' + p.status + '</b><small>otomatis: ' + p.statusOto + '</small></div></div>' +
          '<div class="tabel"><table><thead><tr><th>Bulan</th><th class="n">Bruto gaji</th><th class="n">PPh gaji</th><th class="n">Nilai TPP</th><th class="n">PPh TPP</th></tr></thead><tbody>' + bl + '</tbody></table></div>' +
          '<label class="cek" style="margin:18px 0 8px"><input type="checkbox" id="pBukaPtkp"' + (p.ptkpKoreksi ? ' checked' : '') + '> Koreksi status PTKP (mis. ada surat ket. kecamatan)</label><div id="pBoxPtkp"' + (p.ptkpKoreksi ? '' : ' style="display:none"') + '><div class="baris"><label>Status PTKP <select id="pPtkp"><option value="">(otomatis: ' + p.statusOto + ')</option>' + opsi(['TK/0','TK/1','TK/2','TK/3','K/0','K/1','K/2','K/3'], p.ptkpKoreksi) + '</select></label>' +
          '<label>Alasan <input id="pAlasan" placeholder="mis. surat ket. kecamatan suami tidak berpenghasilan" style="min-width:320px"></label><button id="pPtkpBtn">Simpan PTKP</button></div></div>' +
          '<label class="cek" style="margin:10px 0 8px"><input type="checkbox" id="pBukaSt"' + ((st.status !== 'AKTIF' || st.bulan < 12 || st.disetahunkan) ? ' checked' : '') + '> Pegawai pensiun, meninggal, atau pindah ke luar kabupaten</label><div id="pBoxSt"' + ((st.status !== 'AKTIF' || st.bulan < 12 || st.disetahunkan) ? '' : ' style="display:none"') + '><div class="baris"><label>Status <select id="pSt">' + opsi([['AKTIF','Aktif'],['PENSIUN','Pensiun'],['MENINGGAL','Meninggal'],['PINDAH_LUAR','Pindah ke luar kabupaten']], st.status) + '</select></label>' +
          '<label>Bulan terakhir dibayar <select id="pBln">' + opsiBulan(st.bulan) + '</select></label>' +
          '<label style="flex-direction:row;align-items:center;gap:6px"><input type="checkbox" id="pSet" ' + (st.disetahunkan ? 'checked' : '') + ' style="min-width:0"> Disetahunkan (konfirmasi KPP, mis. meninggal)</label>' +
          '<label>Catatan <input id="pCat"></label><button id="pStBtn">Simpan status</button></div>' +
          '<div class="info">Pindah antar-SKPD di kabupaten ini <b>tidak</b> perlu ditandai: data dicocokkan lewat NIP, rampung tetap di Desember.</div></div>';
        $('pBukaPtkp').onchange = function () { $('pBoxPtkp').style.display = this.checked ? '' : 'none'; };
        $('pBukaSt').onchange = function () { $('pBoxSt').style.display = this.checked ? '' : 'none'; };
        $('pPtkpBtn').onclick = function () { jalan('Menyimpan…', api('setPtkp', { data:{ NIP:nip, STATUS_PTKP:$('pPtkp').value, ALASAN:$('pAlasan').value } })).then(function () { alert('PTKP tersimpan. Hitung ulang TPP/rampung bila perlu.'); }); };
        $('pStBtn').onclick = function () { jalan('Menyimpan…', api('setStatus', { data:{ NIP:nip, NAMA:p.nama, STATUS:$('pSt').value, BULAN_TERAKHIR:Number($('pBln').value), DISETAHUNKAN:$('pSet').checked, CATATAN:$('pCat').value } })).then(function () { alert('Status tersimpan.'); }); };
      });
    }
  }

  /* ---------- UNDUH ---------- */
  function vUnduh() {
    $('isi').innerHTML = '<div class="kartu"><h2>Unduh data TPP ' + (isAdmin() ? '(semua SKPD)' : esc(S.user.NAMA_SKPD)) + '</h2>' +
      '<div class="baris"><label>Bulan <select id="uBln">' + opsiBulan() + '</select></label><label>Jenis <select id="uJns">' + opsi(JENIS_TPP) + '</select></label></div>' +
      '<div class="baris"><button id="uRinci">TPP rinci (format MASTER PNS / P3K)</button><button id="uRekap">Rekap per SKPD (PNS | P3K | TOTAL)</button>' + (isAdmin() ? '<button class="ke2" id="uStatus">Status unggahan SKPD</button>' : '') + '</div>' +
      '<div class="info">Data gaji bisa diunduh di menu <b>Gaji</b>. ' + (isAdmin() ? 'Semua data juga tersimpan langsung di Google Spreadsheet (lembar T_tahun_bulan_jenis).' : '') + '</div></div>';
    function ambil() { return api('getTpp', { tahun:S.tahun, bulan:Number($('uBln').value), jenis:$('uJns').value }); }
    var akhiran = function () { return S.tahun + '_' + ('0' + $('uBln').value).slice(-2) + '_' + $('uJns').value + (isAdmin() ? '' : '_' + S.user.NAMA_SKPD); };
    $('uRinci').onclick = function () {
      jalan('Mengambil…', ambil()).then(function (j) {
        if (!j.rows.length) return alert('Belum ada data TPP untuk bulan & jenis ini.');
        var sh = { PNS:[['NO','NIK/NIP','NAMA','BRUTO (Rp)','BPJS (Rp)','PPH 21 (Rp)','DIBAYARKAN (Rp)','SKPD']], P3K:[['NO','NIK/NIP','NAMA','BRUTO (Rp)','BPJS (Rp)','PPH 21 (Rp)','DIBAYARKAN (Rp)','SKPD']] };
        j.rows.sort(function (a, b) { return String(a[3]).localeCompare(String(b[3])); }).forEach(function (r) { // JENIS,NIP,NAMA,SKPD,NILAI,BPJS,PPH,BRUTO,METODE,KAT,STATUS,ASN
          var k = r[11] === 'P3K' ? 'P3K' : 'PNS'; var bruto = Number(r[4]) + Number(r[6]);
          sh[k].push([sh[k].length, String(r[1]), r[2], bruto, Number(r[5]), Number(r[6]), bruto - Number(r[5]) - Number(r[6]), r[3]]);
        });
        unduhXlsx('TPP_Rinci_' + akhiran() + '.xlsx', [{ nama:'MASTER PNS', data:sh.PNS, lebar:[6,22,32,14,12,12,16,30] }, { nama:'MASTER P3K', data:sh.P3K, lebar:[6,22,32,14,12,12,16,30] }]);
      });
    };
    $('uRekap').onclick = function () {
      jalan('Mengambil…', ambil()).then(function (j) {
        if (!j.rows.length) return alert('Belum ada data TPP untuk bulan & jenis ini.');
        var R = {};
        j.rows.forEach(function (r) { var s = R[r[3]] || (R[r[3]] = { PNS:[0,0,0,0], P3K:[0,0,0,0] }); var k = r[11] === 'P3K' ? 'P3K' : 'PNS'; var bruto = Number(r[4]) + Number(r[6]);
          s[k][0] += bruto; s[k][1] += Number(r[5]); s[k][2] += Number(r[6]); s[k][3] += bruto - Number(r[5]) - Number(r[6]); });
        var d = [['','PNS','','','','','','P3K','','','','','','TOTAL'], ['NO','SKPD','BRUTO (Rp)','BPJS (Rp)','PPH 21 (Rp)','DIBAYARKAN (Rp)','','NO','SKPD','BRUTO (Rp)','BPJS (Rp)','PPH 21 (Rp)','DIBAYARKAN (Rp)','','NO','SKPD','BRUTO (Rp)','BPJS (Rp)','PPH 21 (Rp)','DIBAYARKAN (Rp)']];
        var tot = { PNS:[0,0,0,0], P3K:[0,0,0,0] };
        Object.keys(R).sort().forEach(function (s, i) {
          var a = R[s].PNS, b = R[s].P3K, t = a.map(function (v, z) { return v + b[z]; });
          d.push([i + 1, s].concat(a, ['', i + 1, s], b, ['', i + 1, s], t));
          a.forEach(function (v, z) { tot.PNS[z] += v; tot.P3K[z] += b[z]; });
        });
        d.push(['TOTAL', ''].concat(tot.PNS, ['', 'TOTAL', ''], tot.P3K, ['', 'TOTAL', ''], tot.PNS.map(function (v, z) { return v + tot.P3K[z]; })));
        unduhXlsx('TPP_Rekap_SKPD_' + akhiran() + '.xlsx', [{ nama:'REKAP', data:d, lebar:[6,34,16,14,14,16,2,6,34,16,14,14,16,2,6,34,16,14,14,16] }]);
      });
    };
    if (isAdmin()) $('uStatus').onclick = function () {
      jalan('Mengambil…', Promise.all([ambil(), api('daftarSkpd')])).then(function (x) {
        var ada = {}; x[0].rows.forEach(function (r) { ada[r[3]] = (ada[r[3]] || 0) + 1; });
        var d = [['NO','SKPD','STATUS','JUMLAH PEGAWAI']];
        x[1].skpd.forEach(function (s, i) { d.push([i + 1, s, ada[s] ? 'SUDAH' : 'BELUM', ada[s] || 0]); });
        Object.keys(ada).filter(function (s) { return x[1].skpd.indexOf(s) < 0; }).forEach(function (s) { d.push([d.length, s, 'SUDAH (nama di luar daftar)', ada[s]]); });
        unduhXlsx('Status_Unggahan_TPP_' + akhiran() + '.xlsx', [{ nama:'SKPD', data:d, lebar:[5,40,26,16] }]);
      });
    };
  }

  /* ---------- ANGGARAN: estimasi kebutuhan gaji & TPP setahun (rumus file Excel bidang anggaran) ---------- */
  var URL_ANGGARAN = 'anggaran.js?v=5.1';
  var ANG = null; // {TA, sk, peg, tppNip, simpan:{asumsi,tambahan,pagu,pegawai,waktu}, H, gajiBln, tppBln}
  var ASUMSI_LABEL = [
    ['KENAIKAN & BULAN PEMBAYARAN'],
    ['acresPns','Kenaikan gaji pokok PNS/CPNS (naik pangkat, berkala)','%'],['acresP3k','Kenaikan gaji pokok PPPK','%'],['acresKdh','Kenaikan gaji Bupati/Wakil Bupati','%'],
    ['naikTpp','Kenaikan TPP (kalau ada Perkada TPP baru)','%'],['blnThr','Bulan pembayaran THR','n'],['blnG13','Bulan pembayaran gaji ke-13','n'],
    ['tppX14','TPP ikut dibayar pada THR & gaji ke-13 (x14)','yn'],
    ['CPNS & PENSIUN'],
    ['blnLantikCpns','Bulan CPNS yang ada dilantik jadi PNS (1 = 100% sejak Januari, cara aman)','n'],['kurangiPensiun','Kurangi gaji pegawai yang pensiun tahun ini (TIDAK = cara aman)','yn'],
    ['rapelCpns','Anggarkan kekurangan gaji Desember CPNS yang SK PNS-nya terlambat (20% gaji pokok & tunj. keluarga, 1 bulan)','yn'],
    ['TARIF'],
    ['berasLama','Tarif tunj. beras di data gaji acuan (per jiwa/bulan)','rp'],['berasBaru','Tarif tunj. beras tahun anggaran (per jiwa/bulan)','rp'],
    ['pphTpp12','PPh atas TPP manual/CPNS baru: golongan I-II (PPPK I-VIII)','%'],['pphTpp3','PPh atas TPP: golongan III (PPPK IX-XII)','%'],['pphTpp4','PPh atas TPP: golongan IV (PPPK XIII-XVII)','%'],
    ['IURAN BAGIAN PEMERINTAH'],
    ['bpjs','Iuran BPJS Kesehatan bagian pemerintah','%'],['batasBpjs','Batas atas dasar iuran BPJS per bulan','rp'],['tppDasarBpjs','TPP ikut jadi dasar iuran BPJS','yn'],
    ['jkk','Iuran JKK x gaji pokok','%'],['jkm','Iuran JKM x gaji pokok','%'],['blnIuran','Jumlah bulan iuran setahun','n'],
    ['PROFIL 1 STAF CADANGAN'],
    ['stafGp','Gaji pokok per bulan','rp'],['stafTkPersen','Tunjangan keluarga (persen gaji pokok)','%'],['stafTfu','Tunjangan fungsional umum per bulan','rp'],
    ['stafJiwa','Jumlah jiwa tunjangan beras','n'],['stafBulat','Pembulatan per bulan','rp'],['stafTpp','TPP per bulan (sebelum PPh)','rp']
  ];
  /* Isian otomatis CPNS baru. Tunjangan umum: CPNS belum bisa jabatan fungsional, jadi pasti dapat sesuai golongan (sama dengan SIMGAJI 2026).
     Gaji pokok: angka awal tiap golongan, PP 5/2024 (2C, 3A, 3B cocok dengan CPNS di SIMGAJI Desember 2026). */
  var TFU_GOL = { 1:175000, 2:180000, 3:185000, 4:190000 },
    GP_CPNS = { '1A':1685700, '1B':1840800, '1C':1918700, '1D':1999900, '2A':2184000, '2B':2385000, '2C':2485900, '2D':2591100, '3A':2785700, '3B':2903600, '3C':3026400, '3D':3154400 };
  /* Bulan TPP CPNS mulai dibayar 100% (pelantikan jadi PNS). 2026: Desember (keterangan BPKAD). Tahun lain belum ada datanya: dianggap masih 80% setahun. */
  function bulanLantik(tahun) { return { 2026:12 }[tahun] || 13; }
  function cpnsAda(p) { return p.asn === 'PNS' && String(p.g['Status ASN'] || '').trim() === '3'; }
  /** TPP sebelum PPh yang paling banyak diterima CPNS segolongan di SKPD itu pada bulan TPP acuan, sebesar 80%: {gol: nilai}. */
  function tppCpnsAcuan(sk) {
    var n = {}, hasil = {};
    ANG.peg.forEach(function (p) {
      if (p.skpd !== sk || !cpnsAda(p)) return;
      var v = Math.round((p.tppList || []).reduce(function (t, x) { return t + x.bruto - x.pph; }, 0) * (ANG.tppBln >= bulanLantik(ANG.TA - 1) ? 0.8 : 1)), g = String(p.g.golongan || '').trim().toUpperCase();
      if (v > 0) { n[g] = n[g] || {}; n[g][v] = (n[g][v] || 0) + 1; }
    });
    Object.keys(n).forEach(function (g) { hasil[g] = Number(Object.keys(n[g]).sort(function (a, b) { return n[g][b] - n[g][a] || b - a; })[0]); });
    return hasil;
  }
  function stafBawaan(sk) { return /^KECAMATAN|^KTR\.? ?CAMAT/i.test(sk) ? 2 : 1; }
  function vAnggaran() {
    var TL = S.tahun, TA = TL + 1, boleh = isAdmin(); // data acuan = tahun yang dipilih di kanan atas, anggaran = tahun berikutnya
    $('isi').innerHTML = '<div class="kartu"><h2>Estimasi kebutuhan gaji & TPP tahun ' + TA + '</h2>' +
      '<details class="ket"><summary>Cara menghitung</summary><div class="info">Dihitung dari data gaji SIMGAJI dan TPP tahun ' + TL + ' (tahun yang dipilih di kanan atas) yang sudah tersimpan di SIPATUH, dengan rumus yang sama dengan file Excel bidang anggaran: gaji x14 (12 + gaji ke-13 + THR) dengan kenaikan, TPP x14, serta iuran BPJS 4%, JKK, dan JKM. Hasilnya dibandingkan dengan pagu RKA per rekening.</div></details>' +
      '<div class="baris"><label>Data gaji acuan (' + TL + ') <select id="anG"></select></label><label>Data TPP acuan (' + TL + ') <select id="anT"></select></label>' +
      (boleh ? '<label>SKPD <select id="anS"><option value="">SEMUA SKPD</option></select></label>' : '<label>SKPD <input value="' + esc(S.user.NAMA_SKPD) + '" disabled></label>') +
      '<button id="anBtn">Hitung</button></div><div id="anDobel"></div><div id="anInfo"></div></div><div id="anHasil"></div>';
    var isiBulan = function (el, list) { el.innerHTML = list.length ? list.map(function (m) { return '<option value="' + m + '">' + BULAN[m] + '</option>'; }).join('') : '<option value="">(belum ada data ' + TL + ')</option>'; };
    Promise.all([api('listPeriode', { tahun:TL }), boleh ? api('daftarSkpd') : Promise.resolve(null)]).then(function (x) {
      var g = [], t = [];
      (x[0].periode || []).forEach(function (p) { var m = Number(p.BULAN); if (p.JENIS_DATA === 'GAJI' && p.JENIS === 'INDUK' && g.indexOf(m) < 0) g.push(m); if (p.JENIS_DATA === 'TPP' && p.JENIS === 'TPP' && t.indexOf(m) < 0) t.push(m); });
      g.sort(function (a, b) { return b - a; }); t.sort(function (a, b) { return b - a; });
      isiBulan($('anG'), g); isiBulan($('anT'), t);
      if (x[1]) $('anS').innerHTML += x[1].skpd.map(function (s) { return '<option>' + esc(s) + '</option>'; }).join('');
      var lama = ANG && ANG.TA === TA;
      if (lama) { if (ANG.gajiBln) $('anG').value = ANG.gajiBln; if (ANG.tppBln) $('anT').value = ANG.tppBln; if (boleh) $('anS').value = ANG.sk || ''; gambarAnggaran(); }
      // Total gaji & TPP tiap bulan per SKPD: bulan terbesar ditandai dan dipilih otomatis (tetap bisa diganti).
      muatTotalBulan(TL, g, t).then(function () { tandaiTerbesar(!lama); if (!boleh && !lama && $('anG').value && $('anT').value) $('anBtn').click(); }).catch(function (e) { console.warn(e); });
      if (boleh) $('anS').addEventListener('change', function () { tandaiTerbesar(true); });
      $('anT').addEventListener('change', infoDobel);
    }).catch(function (e) { pesan($('anInfo'), 'galat', esc(e.message)); });
    var TOTB = null;
    function muatTotalBulan(tahun, g, t) {
      if (TOTB && TOTB.tahun === tahun) return Promise.resolve();
      var hasil = { tahun:tahun, g:{}, t:{} };
      $('anInfo').innerHTML = '<div class="info" style="margin-top:8px">Mencari bulan gaji & TPP terbesar…</div>';
      var selesai = function () { hasil.dobel = cariDobel(hasil.t); TOTB = hasil; $('anInfo').innerHTML = ''; };
      return api('totalBulan', { tahun:tahun }).then(function (j) { // satu panggilan (Code.gs 2.6)
        if (!j.g) return caraLama();
        var pt = {}; (j.map || []).forEach(function (r) { pt[normalTeks(r[0])] = String(r[1]); });
        Object.keys(j.g).forEach(function (m) { var o = hasil.g[m] = {}; Object.keys(j.g[m]).forEach(function (s) { var k = pt[normalTeks(s)] || s; o[k] = (o[k] || 0) + j.g[m][s]; }); });
        hasil.t = j.t; selesai();
      }, function (e) { if (!/AKSI_TIDAK_DIKENAL|hanya untuk|Mode lihat/.test(e.message)) throw e; return caraLama(); });
      function caraLama() {
      // getRekapGaji: [ASN, SATKER, PEGAWAI, KOTOR, …]; satker diterjemahkan ke nama SKPD lewat peta.
      var peta = api('getMap').then(function (j) { var o = {}; (j.map || []).forEach(function (r) { o[normalTeks(r[0])] = String(r[1]); }); return o; });
      return Promise.all(g.map(function (m) {
        return Promise.all([api('getRekapGaji', { tahun:tahun, bulan:m, jenis:'INDUK' }), peta]).then(function (x) {
          if (!(x[0].rows || []).length) return;   // salinan SIMGAJI bulan itu belum ada: tanpa angka, bukan 0
          var o = hasil.g[m] = {}; x[0].rows.forEach(function (r) { var k = x[1][normalTeks(r[1])] || String(r[1]); o[k] = (o[k] || 0) + (Number(r[3]) || 0); });
        }).catch(function () {});
      }).concat(t.map(function (m) {
        return api('getTpp', { tahun:tahun, bulan:m, jenis:'TPP' }).then(function (j) {
          var o = hasil.t[m] = {}; (j.rows || []).forEach(function (r) { var k = String(r[3]), br = Number(r[7]) || ((Number(r[4]) || 0) + (Number(r[6]) || 0)); o[k] = (o[k] || 0) + br; });
        }).catch(function () {});
      }))).then(selesai);
      }
    }
    /* TPP satu bulan yang jauh di atas bulan biasa SKPD itu (>= 1,5 x nilai tengah) berarti berisi lebih dari satu bulan, mis. TPP yang terlambat dibayar. Tidak boleh jadi acuan setahun. */
    function cariDobel(t) {
      var per = {}, out = {};
      Object.keys(t).forEach(function (m) { Object.keys(t[m]).forEach(function (k) { if (t[m][k] > 0) (per[k] = per[k] || []).push([Number(m), t[m][k]]); }); });
      Object.keys(per).forEach(function (k) { var v = per[k].map(function (x) { return x[1]; }).sort(function (a, b) { return a - b; }), n = v.length; if (n < 3) return;
        var tengah = n % 2 ? v[(n - 1) / 2] : (v[n / 2 - 1] + v[n / 2]) / 2;
        per[k].forEach(function (x) { if (x[1] >= 1.5 * tengah) (out[x[0]] = out[x[0]] || []).push({ skpd:k, kali:x[1] / tengah }); }); });
      return out;
    }
    function dobelBulan(m) { var sk = boleh ? $('anS').value : S.user.NAMA_SKPD; return ((TOTB && TOTB.dobel[m]) || []).filter(function (x) { return !sk || x.skpd === sk; }); }
    function infoDobel() {
      if (!TOTB) return;
      var kini = Number($('anT').value), ada = Object.keys(TOTB.dobel).map(Number).filter(function (m) { return dobelBulan(m).length; });
      $('anDobel').innerHTML = ada.map(function (m) {
        var d = dobelBulan(m).map(function (x) { return '<b>' + esc(x.skpd) + '</b> (' + x.kali.toLocaleString('id-ID', { maximumFractionDigits:1 }) + ' kali bulan biasa)'; }).join(', ');
        return m === kini ? '<div class="galat">⚠ <b>Jangan pakai TPP ' + BULAN[m] + ' sebagai acuan.</b> Isinya lebih dari satu bulan TPP: ' + d + ', misalnya karena TPP bulan sebelumnya terlambat dibayar. Anggaran setahun akan terlalu besar. Pilih bulan lain.</div>'
          : '<div class="peringatan">TPP <b>' + BULAN[m] + '</b> dilewati, tidak dipilih otomatis. Isinya lebih dari satu bulan TPP: ' + d + ', misalnya karena TPP bulan sebelumnya terlambat dibayar.</div>'; }).join('');
    }
    function tandaiTerbesar(pilih) {
      if (!TOTB) return;
      var sk = boleh ? $('anS').value : S.user.NAMA_SKPD;
      [['anG', TOTB.g, 'gaji'], ['anT', TOTB.t, 'TPP']].forEach(function (x) {
        var el = $(x[0]), per = x[1], tot = {}, maks = 0, mMaks = 0;
        Object.keys(per).forEach(function (m) { var o = per[m], v = 0; Object.keys(o).forEach(function (k) { if (!sk || k === sk) v += o[k]; }); tot[m] = v; if (v > maks && !(x[0] === 'anT' && dobelBulan(Number(m)).length)) { maks = v; mMaks = Number(m); } });
        Array.prototype.forEach.call(el.options, function (op) { var m = Number(op.value); if (!m) return;
          op.textContent = BULAN[m] + (tot[m] !== undefined ? ' — ' + rp(tot[m]) : '') + (m === mMaks ? '  ★ terbesar' : x[0] === 'anT' && dobelBulan(m).length ? '  ⚠ lebih dari 1 bulan' : ''); });
        if (pilih && mMaks) el.value = mMaks;
      });
      infoDobel();
    }
    $('anBtn').onclick = function () {
      var gb = Number($('anG').value), tb = Number($('anT').value), sk = boleh ? $('anS').value : S.user.NAMA_SKPD;
      if (!gb) return pesan($('anInfo'), 'peringatan', 'Data gaji ' + TL + ' belum ada di SIPATUH.');
      jalan('Mengambil data gaji, TPP, dan pagu…', Promise.all([muatSkrip(URL_ANGGARAN, 'Anggaran'), api('getSimgaji', { tahun:TL, bulan:gb, jenis:'INDUK', skpd:boleh ? (sk || undefined) : undefined }), api('getAnggaran', { tahun:TA })]).then(function (x) {
        var kol = (x[1].kolom || []).map(function (k) { return String(k || '').trim(); });
        if (!x[1].rows.length || !kol.length) throw new Error('Salinan file SIMGAJI ' + BULAN[gb] + ' ' + TL + ' belum tersimpan di SIPATUH. Unggah ulang file gaji induk bulan itu di menu Gaji.');
        var peg = x[1].rows.filter(function (r) { return !sk || r[2] === sk; }).map(function (r) {
          var a = JSON.parse(r[4]), g = {}; kol.forEach(function (k, i) { if (k) g[k] = a[i]; });
          return { nip:String(r[0]), nama:String(g['Nama Pegawai'] || '').trim(), satker:r[1], skpd:r[2] || '(SKPD BELUM DIKENAL)', asn:r[3] === 'P3K' ? 'P3K' : r[3] === 'PEJABAT' ? 'PEJABAT' : 'PNS', g:g, tppList:[] };
        });
        ANG = { TA:TA, sk:sk, peg:peg, simpan:x[2].data, gajiBln:gb, tppBln:tb };
        if (!tb) return null;
        var ambil = function (b) { return api('getTpp', { tahun:TL, bulan:b, jenis:'TPP', nips:boleh ? undefined : peg.map(function (p) { return p.nip; }) }); }, lt = bulanLantik(TL);
        return Promise.all([ambil(tb), tb < lt && lt <= 12 && peg.some(cpnsAda) ? ambil(lt) : null]);
      }).then(function (y) {
        var j = y && y[0], tppDes = {}; ((y && y[1] && y[1].rows) || []).forEach(function (r) { var n = String(r[1]), br = Number(r[7]) || ((Number(r[4]) || 0) + (Number(r[6]) || 0)); tppDes[n] = (tppDes[n] || 0) + br - (Number(r[6]) || 0); });
        var per = {}; ((j && j.rows) || []).forEach(function (r) { var n = String(r[1]), br = Number(r[7]) || ((Number(r[4]) || 0) + (Number(r[6]) || 0)); (per[n] = per[n] || []).push({ skpd:String(r[3]), bruto:br, pph:Number(r[6]) || 0 }); });
        ANG.peg.forEach(function (p) { p.tppList = per[p.nip] || []; });
        /* CPNS dibayar 80% sampai dilantik, lalu 100%. Bila TPP acuan masih 80%, simpan pengali ke 100%.
           TPP Desember (sesudah pelantikan) dipakai sebagai batas, supaya yang sejak awal sudah 100% tidak ikut dinaikkan. */
        ANG.peg.forEach(function (p) {
          var a = p.tppList.reduce(function (t, x) { return t + x.bruto - x.pph; }, 0), d = tppDes[p.nip] || 0;
          p.tppNaik100 = cpnsAda(p) && tb < bulanLantik(TL) && a > 0 ? Math.max(1, d > 0 ? Math.min(1.25, d / a) : 1.25) : 1;
        });
        var ada = {}; ANG.peg.forEach(function (p) { ada[p.nip] = 1; });
var namaTpp = {}; ((j && j.rows) || []).forEach(function (r) { namaTpp[String(r[1])] = String(r[2] || '').trim(); });
        ANG.tppTanpaGaji = Object.keys(per).filter(function (n) { return !ada[n] && (!sk || per[n].some(function (t) { return t.skpd === sk; })); }).map(function (n) {
          return { nip:n, nama:namaTpp[n], skpd:per[n].map(function (t) { return t.skpd; }).join(', '), tpp:Math.round(per[n].reduce(function (t, x) { return t + x.bruto - x.pph; }, 0)) }; }).sort(function (a, b) { return a.skpd < b.skpd ? -1 : a.skpd > b.skpd ? 1 : a.nama < b.nama ? -1 : 1; });
        gambarAnggaran();
      })).catch(function (e) { pesan($('anInfo'), 'galat', esc(e.message)); });
    };
  }
  function hitungAnggaran() {
    var s = ANG.simpan, tambahan = {}, sks = {};
    ANG.peg.forEach(function (p) { sks[p.skpd] = 1; }); if (ANG.sk) sks[ANG.sk] = 1;
    Object.keys(sks).forEach(function (k) { var t = s.tambahan[k]; tambahan[k] = t ? t : { staf:stafBawaan(k), cpns:[], bawaan:true }; });
    ANG.tambahan = tambahan;
    ANG.H = Anggaran.hitungSemua({ tahun:ANG.TA, asumsi:s.asumsi || {}, pegawai:ANG.peg, adj:s.pegawai || {}, tambahan:tambahan, pagu:s.pagu || {} });
    ANG.daftar = ANG.sk ? [ANG.sk] : Object.keys(ANG.H.per).sort();
    ANG.T = Anggaran.tabel(ANG.H, ANG.daftar, s.pagu || {});
  }
  function gambarAnggaran() {
    hitungAnggaran();
    var H = ANG.H, T = ANG.T, sk = ANG.sk, satu = !!sk, admin = isAdmin(), s = ANG.simpan, A = H.asumsi;
    var jml = { PNS:0, CPNS:0, PPPK:0, KDH:0 }, cek = { belum:0, cocok:0, pensiun:0, gaji:0, tpp:0 };
    ANG.daftar.forEach(function (k) { var b = H.per[k]; if (!b) return; ['PNS','CPNS','PPPK','KDH'].forEach(function (x) { jml[x] += b.jml[x]; }); cek.belum += b.belumTpp; cek.cocok += b.tidakCocok; cek.pensiun += b.pensiun; cek.gaji += b.gajiBulan; cek.tpp += b.tppBulan; });
    var warna = function (st) { return st === 'KURANG' ? 'color:#b3261e;font-weight:700' : st === 'LEBIH' ? 'color:#0b7a4b;font-weight:700' : st === 'BELUM DIISI' ? 'color:#a15c00;font-weight:700' : ''; };
    var stk = satu ? (s.status || {})[sk] || {} : {}, terkunci = !!stk.kirim && !admin; // sudah dikirim ke BPKAD: SKPD hanya bisa melihat
    var sel = function (x) { return x.kosong ? '–' : rp(x.h); };
    var ubahPagu = satu && !terkunci && (admin || S.user.ROLE === 'ANGGARAN' && sk === S.user.NAMA_SKPD), pg = (s.pagu || {})[sk] || {};
    // Rekening Bupati/Wakil Bupati hanya tampil untuk SKPD yang punya data KDH/WKDH (SETDA) atau tampilan semua SKPD
    var pej = {}; Anggaran.REKENING.forEach(function (r) { if (r[2] === 'PEJABAT') pej[r[0]] = 1; });
    var tampilKdh = !satu || jml.KDH > 0 || Object.keys(pej).some(function (n) { return pg[n] !== undefined && pg[n] !== ''; });
    var barisTampil = T.rows.filter(function (r) { return tampilKdh || (r.judul ? !/^C\./.test(r.judul) : !pej[r.no]); });
    ANG.barisTampil = barisTampil; // dipakai juga untuk Unduh Excel
    var h = '<div class="kartu"><h2>' + esc(satu ? sk : 'Semua SKPD') + ': kebutuhan ' + ANG.TA + ' dibanding pagu RKA</h2>' +
      '<div class="ringkas"><div>Pegawai dihitung<b>' + rp(jml.PNS + jml.CPNS + jml.PPPK + jml.KDH) + '</b><small>' + jml.PNS + ' PNS, ' + jml.CPNS + ' CPNS, ' + jml.PPPK + ' PPPK' + (jml.KDH ? ', ' + jml.KDH + ' KDH/WKDH' : '') + '</small></div>' +
      '<div>Jumlah kebutuhan<b>' + rp(T.total.g) + '</b></div><div>Pagu RKA<b>' + (satu && T.total.kosong ? '–' : rp(T.total.c)) + '</b></div><div>Selisih (pagu − kebutuhan)<b style="' + warna(T.total.status) + '">' + sel(T.total) + '</b><small>' + (T.total.kosong ? (satu ? 'pagu belum diisi' : T.total.belumPagu + ' dari ' + T.total.jumlahSkpd + ' SKPD belum mengisi pagu') : T.total.status) + '</small></div></div>' +
      (satu ? '<div id="anKirimBox">' + kotakKirim(sk, stk, admin) + '</div>' : '') +
      '<div class="tabel rapat" style="max-height:none"><table id="anRek"><thead><tr><th>No</th><th>Nama rekening</th><th>Pagu RKA<br>(1)</th><th>Pegawai yang ada<br>(2)</th><th>CPNS baru<br>(3)</th><th>Staf cadangan<br>(4)</th><th>Jumlah<br>(5)=(2)+(3)+(4)</th><th>Selisih<br>(6)=(1)−(5)</th><th>Status</th></tr></thead><tbody>' +
      barisTampil.map(function (r) {
        if (r.judul) return '<tr><td></td><td colspan="8"><b>' + esc(r.judul) + '</b></td></tr>';
        var c = ubahPagu ? '<input class="anPagu" data-no="' + r.no + '" value="' + (pg[r.no] !== undefined && pg[r.no] !== '' ? rp(pg[r.no]) : '') + '" style="width:130px;text-align:right" inputmode="numeric">' : rp(r.c);
        return '<tr><td>' + r.no + '</td><td>' + esc(r.nama) + '</td><td class="n">' + c + '</td><td class="n">' + rp(r.d) + '</td><td class="n">' + rp(r.e) + '</td><td class="n">' + rp(r.f) + '</td><td class="n">' + rp(r.g) + '</td><td class="n">' + sel(r) + '</td><td style="' + warna(r.status) + '">' + esc(r.status) + '</td></tr>';
      }).join('') +
      '<tr><td></td><td><b>JUMLAH SEMUA</b></td><td class="n"><b>' + rp(T.total.c) + '</b></td><td class="n"><b>' + rp(T.total.d) + '</b></td><td class="n"><b>' + rp(T.total.e) + '</b></td><td class="n"><b>' + rp(T.total.f) + '</b></td><td class="n"><b>' + rp(T.total.g) + '</b></td><td class="n"><b>' + sel(T.total) + '</b></td><td style="' + warna(T.total.status) + '">' + T.total.status + '</td></tr></tbody></table></div>' +
      '<div class="baris" style="margin-top:12px">' + (ubahPagu ? '<button id="anSimpanPagu">Simpan pagu ' + esc(sk) + '</button>' : '') + '<button class="ke2" id="anUnduh">Unduh Excel</button>' + (satu ? '<button class="ke2" id="anCetak">Cetak / PDF</button>' : '') + '</div><div id="anCetakBox"></div>' +
      (satu ? '' : '<div class="info">Pagu diisi per SKPD: pilih satu SKPD lalu klik Hitung.</div>') +
      '<h3>Pemeriksaan otomatis</h3><ul style="margin:0;padding-left:18px;font-size:14px;line-height:1.7">' +
      '<li>Gaji acuan: <b>' + BULAN[ANG.gajiBln] + ' ' + (ANG.TA - 1) + '</b>, TPP acuan: <b>' + (ANG.tppBln ? BULAN[ANG.tppBln] + ' ' + (ANG.TA - 1) : 'tidak ada') + '</b>. Total gaji sebulan di data acuan: <b>' + rp(cek.gaji) + '</b> (harus sama dengan "Jumlah Gaji dan Tunjangan" SIMGAJI), TPP bruto sebulan: <b>' + rp(cek.tpp) + '</b>.</li>' +
      '<li>Pegawai yang <b>belum ada TPP</b>: <b>' + cek.belum + '</b>' + (cek.belum ? ' (lihat daftar pegawai di bawah, isi TPP manual kalau memang dapat TPP)' : '') + '.</li>' +
      '<li>Baris yang jumlah gajinya tidak cocok dengan SIMGAJI: <b>' + cek.cocok + '</b>.</li>' +
      '<li>Pegawai yang mencapai batas usia pensiun di ' + ANG.TA + ': <b>' + cek.pensiun + '</b> orang ' + (String(A.kurangiPensiun).toUpperCase() === 'YA' ? '(gajinya sudah dikurangi).' : '(tetap dianggarkan penuh, cara aman).') + '</li>' +
      '<li>CPNS yang ada (gaji dan TPP): ' + (A.blnLantikCpns <= 1 ? 'dihitung 100% sejak Januari.' : 'dihitung 80% sampai bulan ' + (A.blnLantikCpns - 1) + ', lalu 100%.') + '</li>' +
      '<li>Data TPP yang NIP-nya tidak ada di data gaji acuan (pensiun/mutasi/salah NIP, tidak dianggarkan): <b>' + ANG.tppTanpaGaji.length + '</b>.' + (ANG.tppTanpaGaji.length ? '<details id="anTanpaGaji"><summary style="cursor:pointer;font-weight:700">Lihat nama pegawainya</summary><div class="tabel"><table><thead><tr><th>NIP</th><th>Nama</th><th>SKPD</th><th>TPP/bln sebelum PPh</th></tr></thead><tbody>' + ANG.tppTanpaGaji.map(function (o) { return '<tr><td>' + esc(o.nip) + '</td><td>' + esc(o.nama) + '</td><td>' + esc(o.skpd) + '</td><td class="n">' + rp(o.tpp) + '</td></tr>'; }).join('') + '</tbody></table></div></details>' : '') + '</li>' +
      (String(A.rapelCpns).toUpperCase() === 'YA' ? '<li>Kekurangan gaji Desember ' + (ANG.TA - 1) + ' CPNS (20%, 1 bulan) <b>sudah dianggarkan</b>: <b>' + rp(H.rinci.reduce(function (t, o) { return t + (!sk || o.skpd === sk ? o.rapel || 0 : 0); }, 0)) + '</b>.</li>' : '') +
      '<li>Kebutuhan tiap pegawai (gaji, TPP dari semua SKPD, iuran) masuk SKPD tempat gajinya, sama dengan file Excel bidang anggaran.</li></ul></div>';
    if (!satu) {
      var rk = ANG.daftar.map(function (k) {
        var t = Anggaran.tabel(H, [k], s.pagu || {}), b = H.per[k], q = (s.status || {})[k] || {}, isi = ['TAMBAHAN', 'PAGU', 'PEGAWAI'].map(function (j) { return (s.waktu || {})[j + '|' + k]; }).filter(Boolean);
        var akhir = isi.map(waktuOleh).sort(function (x, y) { return y.t - x.t; })[0];
        return { sk:k, n:b ? b.jml.PNS + b.jml.CPNS + b.jml.PPPK + b.jml.KDH : 0, c:t.total.c, g:t.total.g, h:t.total.h, kosong:t.total.kosong, st:t.total.status, tahap:q.kirim ? 'SUDAH KIRIM' : isi.length ? 'SEDANG MENGISI' : 'BELUM MENGISI',
          oleh:q.kirim ? q.oleh : akhir ? akhir.oleh : '', pada:q.kirim ? new Date(q.waktu).getTime() : akhir ? akhir.t : 0, acuan:q.kirim && q.gaji ? 'gaji ' + BULAN[q.gaji] + (q.tpp ? ', TPP ' + BULAN[q.tpp] : '') : '', kirim:q };
      });
      ANG.rekap = rk;
      var hit = function (x) { return rk.filter(function (r) { return r.tahap === x; }).length; }, wt = { 'SUDAH KIRIM':'color:#0b7a4b;font-weight:700', 'SEDANG MENGISI':'color:#a15c00;font-weight:700', 'BELUM MENGISI':'color:#b3261e;font-weight:700' };
      h += '<div class="kartu" id="anPantau"><h2>Pantau pengisian SKPD</h2><div class="ringkas"><div>Sudah kirim<b style="color:#0b7a4b">' + hit('SUDAH KIRIM') + '</b></div><div>Sedang mengisi<b style="color:#a15c00">' + hit('SEDANG MENGISI') + '</b></div><div>Belum mengisi<b style="color:#b3261e">' + hit('BELUM MENGISI') + '</b></div></div>' +
        '<div class="tabel"><table><thead><tr><th>SKPD</th><th>Status</th><th>Pegawai</th><th>Pagu RKA</th><th>Kebutuhan</th><th>Selisih</th><th>Terakhir</th><th></th></tr></thead><tbody>' +
        rk.map(function (r) { return '<tr><td>' + esc(r.sk) + '</td><td style="' + wt[r.tahap] + '">' + r.tahap + '</td><td class="n">' + rp(r.n) + '</td><td class="n">' + (r.kosong ? '–' : rp(r.c)) + '</td><td class="n">' + rp(r.g) + '</td><td class="n" style="' + (r.kosong ? '' : warna(r.st)) + '">' + (r.kosong ? '–' : rp(r.h)) + '</td><td style="font-size:12.5px">' + (r.pada ? esc(tglJam(r.pada)) + '<br>' + esc(r.oleh) + (r.acuan ? '<br>' + esc(r.acuan) : '') : '–') + '</td>' +
          '<td style="white-space:nowrap"><button class="ke2 kecil anLihat" data-sk="' + esc(r.sk) + '">Lihat</button>' + (r.kirim.kirim ? '<br><button class="ke2 kecil anBukaK" style="margin-top:5px" data-sk="' + esc(r.sk) + '">Buka kunci</button>' : '') + '</td></tr>'; }).join('') + '</tbody></table></div></div>';
    }
    // pegawai
    var rinci = H.rinci.filter(function (o) { return !sk || o.skpd === sk; }), adj = s.pegawai || {}, ubahPeg = satu && !terkunci && (admin || S.user.ROLE === 'ANGGARAN' && sk === S.user.NAMA_SKPD);
    var perlu = function (o) { return o.cek || o.ketPensiun || adj[o.nip]; };
    h += '<div class="kartu"><h2>Pegawai (' + rp(rinci.length) + ')</h2><div class="info">Centang <b>Ubah?</b> pada pegawai yang perlu dikoreksi, lalu isi kotak kuning yang muncul, kalau ada rencana <b>menikah</b> (tambah pasangan 1) atau <b>tambah anak</b> di ' + ANG.TA + ', <b>TPP manual</b> per bulan sebelum PPh untuk pegawai yang belum ada di data TPP, atau <b>BUP manual</b> kalau batas usia pensiun otomatis salah.' + (ubahPeg ? '' : satu ? '' : ' Untuk mengisi, pilih satu SKPD.') + '</div>' +
      '<div class="baris"><label>Tampilkan <select id="anFil"><option value="perlu">Yang perlu dicek / sudah dikoreksi</option><option value="semua">Semua pegawai</option></select></label><label>Cari <input id="anCari" placeholder="NIP / nama"></label>' + (ubahPeg ? '<button id="anSimpanPeg">Simpan koreksi pegawai</button>' : '') + '</div><div id="anPeg"></div></div>';
    // tambahan
    var tb = satu ? ANG.tambahan[sk] : null, ubahTb = satu && !terkunci && (admin || (S.user.ROLE === 'ANGGARAN' && sk === S.user.NAMA_SKPD)), olehTb = String((s.waktu || {})['TAMBAHAN|' + sk] || '').split(' oleh ')[1] || '';
    if (satu) h += '<div class="kartu"><h2>Staf cadangan & CPNS baru ' + esc(sk) + '</h2>' +
      '<div class="baris"><label>Jumlah staf cadangan <input id="anStaf" type="number" min="0" value="' + (tb.staf || 0) + '"' + (ubahTb ? '' : ' disabled') + ' style="width:90px"></label><span style="font-size:13px;color:#667">' + (tb.bawaan ? 'Bawaan: SKPD 1 orang, kecamatan 2 orang.' : 'Terakhir diisi oleh ' + esc(olehTb || 'BPKAD') + '.') + '<span id="anStafTot"></span></span></div>' + rincianStaf(H.asumsi) +
      (function () { var adaCp = (tb.cpns || []).some(function (c) { return Object.keys(c || {}).length; });
        var PH = { gp:'otomatis', jumlah:'orang', tfu:'otomatis', tpp:'otomatis' }, mati = ubahTb ? '' : ' disabled';
        var pilihan = function (k, nilai, daftar) { return '<td><select data-k="' + k + '"' + mati + ' style="width:100%;min-width:84px">' + daftar.map(function (d) { return '<option value="' + esc(d[0]) + '"' + (String(d[0]) === String(nilai) ? ' selected' : '') + '>' + esc(d[1]) + '</option>'; }).join('') + '</select></td>'; };
        var KEL = [['', '–'], ['0-0', 'Belum kawin'], ['1-0', 'Kawin'], ['1-1', 'Kawin, 1 anak'], ['1-2', 'Kawin, 2 anak'], ['0-1', 'Tanpa pasangan, 1 anak'], ['0-2', 'Tanpa pasangan, 2 anak']];
        return '<label style="display:flex;gap:8px;align-items:center;margin:14px 0 6px;font-weight:700"><input type="checkbox" id="anAdaCpns"' + (adaCp ? ' checked' : '') + (ubahTb ? '' : ' disabled') + '> Ada rencana CPNS baru di ' + ANG.TA + '</label>' +
          '<div id="anCpnsBox"' + (adaCp ? '' : ' style="display:none"') + '><div class="info" style="margin:6px 0">Isi <b>per golongan, bukan per orang</b>: 5 orang golongan 3A yang mulai bulan sama cukup satu baris, jumlah 5. Klik <b>+ Tambah golongan</b> hanya kalau golongan, bulan mulai, atau status keluarganya berbeda.  Gaji dihitung 80% gaji pokok (CPNS). <b>Pilih golongan, maka gaji pokok, status keluarga, tunjangan umum, dan TPP terisi sendiri</b>; semuanya tetap bisa diubah. Status keluarga otomatis “Kawin, 2 anak” untuk tiap orang, sama seperti staf cadangan, supaya anggaran tidak kurang. TPP diambil dari CPNS golongan yang sama di SKPD ini' + (ANG.tppBln ? ' (TPP ' + BULAN[ANG.tppBln] + ' ' + (ANG.TA - 1) + ')' : '') + '; kalau tidak ada, isi sendiri. TPP CPNS baru dihitung 80%. </div>' +
          '<div class="tabel" style="max-height:none"><table><thead><tr><th>Golongan</th><th>Gaji pokok 100%/bln</th><th>Jumlah orang</th><th>Mulai bulan</th><th>Status keluarga</th><th>Tunj. umum/bln</th><th>TPP/bln sebelum PPh</th>' + (ubahTb ? '<th></th>' : '') + '</tr></thead><tbody id="anCpns">' +
          Array.apply(null, { length:Math.max(15, (tb.cpns || []).length) }).map(function (_, i) { var c = (tb.cpns || [])[i] || {}; return '<tr' + (i < Math.max(1, (tb.cpns || []).length) ? '' : ' style="display:none"') + '>' + ['gol','gp','jumlah','mulai','kel','tfu','tpp'].map(function (k) {
            if (k === 'gol') { var gl = String(c.gol || ''), ls = Object.keys(GP_CPNS); if (gl && !GP_CPNS[gl]) ls.unshift(gl); return pilihan(k, gl, [['', '–']].concat(ls.map(function (g) { return [g, g]; }))); }
            if (k === 'mulai') return pilihan(k, c.mulai || '', [['', '–']].concat([1,2,3,4,5,6,7,8,9,10,11,12].map(function (m) { return [m, BULAN[m]]; })));
            if (k === 'kel') return pilihan(k, c.gol ? Math.min(Number(c.pasangan) || 0, 1) + '-' + Math.min(Number(c.anak) || 0, 2) : '', KEL);
            return '<td><input data-k="' + k + '"' + ' placeholder="' + PH[k] + '" value="' + esc(c[k] === undefined ? '' : k === 'gp' || k === 'tfu' || k === 'tpp' ? rp(c[k]) : c[k]) + '"' + mati + ' style="width:100%;min-width:70px"></td>'; }).join('') + (ubahTb ? '<td><button type="button" class="ke2 anCpHapus" title="Hapus baris ini" aria-label="Hapus baris ini" style="padding:8px 12px;min-width:0;width:auto">✕</button></td>' : '') + '</tr>'; }).join('') +
          '</tbody></table></div><div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap;margin-top:8px">' + (ubahTb ? '<button type="button" class="ke2" id="anCpTambah" style="width:auto">+ Tambah golongan</button>' : '') + '<span id="anCpTot" style="font-size:14px"></span></div></div>'; })() +
      (ubahTb ? '<div class="baris" style="margin-top:10px"><button id="anSimpanTb">Simpan staf cadangan & CPNS baru</button></div>' : terkunci ? '' : '<div class="info">Staf cadangan dan CPNS baru diisi lewat akun anggaran SKPD atau BPKAD.</div>') + '</div>';
    // asumsi
    var aSim = s.asumsi || {};
    h += '<details class="kartu"' + (admin ? ' open' : '') + '><summary style="padding:12px 0;cursor:pointer;font-weight:700">Asumsi & pengaturan ' + ANG.TA + (admin ? ' (BPKAD dapat mengubah)' : ' (ditetapkan BPKAD)') + '</summary>' +
      '<div class="tabel" style="max-height:none"><table><tbody>' + ASUMSI_LABEL.map(function (a) {
        if (a.length === 1) return '<tr><td colspan="2"><b>' + a[0] + '</b></td></tr>';
        if (a[0] === 'acresKdh' && !admin && !tampilKdh) return ''; // khusus SETDA (Bupati/Wakil Bupati)
        var v = A[a[0]], tampil = a[2] === '%' ? String(+(v * 100).toFixed(4)).replace('.', ',') : a[2] === 'rp' ? rp(v) : String(v), beda = aSim[a[0]] !== undefined && aSim[a[0]] !== '';
        var inp = a[2] === 'yn' ? '<select data-a="' + a[0] + '"' + (admin ? '' : ' disabled') + '><option' + (String(v).toUpperCase() === 'YA' ? ' selected' : '') + '>YA</option><option' + (String(v).toUpperCase() !== 'YA' ? ' selected' : '') + '>TIDAK</option></select>'
          : '<input data-a="' + a[0] + '" data-t="' + a[2] + '" value="' + esc(tampil) + '"' + (admin ? '' : ' disabled') + ' style="width:140px;text-align:right">' + (a[2] === '%' ? ' %' : '');
        return '<tr><td>' + esc(a[1]) + (beda ? '' : ' <small style="color:#889">(bawaan)</small>') + '</td><td>' + inp + '</td></tr>';
      }).join('') + '</tbody></table></div>' + (admin ? '<div class="baris" style="margin-top:10px"><button id="anSimpanA">Simpan asumsi ' + ANG.TA + '</button><button class="ke2" id="anResetA">Kembalikan ke bawaan</button></div>' : '') + '</details>';
    $('anHasil').innerHTML = h; $('anInfo').innerHTML = '';
    var angka = function (v) { return Number(String(v || '').replace(/[^\d,-]/g, '').replace(',', '.')) || 0; };
    /* Tiap kartu disimpan sendiri dan layar digambar ulang sesudahnya: ingat kartu mana yang sudah diketik tetapi belum disimpan. */
    var BAGIAN = { PAGU:'pagu', PEGAWAI:'koreksi pegawai', TAMBAHAN:'staf cadangan & CPNS baru', ASUMSI:'asumsi' }, kotor = {};
    var tandaiKotor = function (e) { var t = e.target; if (!t || !t.matches) return;
      if (t.matches('.anPagu')) kotor.PAGU = 1; else if (t.matches('.anAdj, .anBuka')) kotor.PEGAWAI = 1; else if (t.matches('#anStaf, #anAdaCpns, #anCpns input, #anCpns select')) kotor.TAMBAHAN = 1; else if (t.matches('[data-a]')) kotor.ASUMSI = 1; };
    $('anHasil').oninput = tandaiKotor; $('anHasil').onchange = tandaiKotor;
    var belumSimpan = function (kecuali) { return Object.keys(kotor).filter(function (k) { return k !== kecuali; }).map(function (k) { return BAGIAN[k]; }); };
    var simpan = function (jenis, skpd, data, teks) {
      var lain = belumSimpan(jenis);
      if (lain.length && !confirm('Isian ' + lain.join(' dan ') + ' belum disimpan dan akan hilang. Tetap lanjut menyimpan ' + teks + '?')) return;
      return jalan('Menyimpan ' + teks + '…', api('setAnggaran', { tahun:ANG.TA, jenis:jenis, skpd:skpd, data:data })).then(function () {
        if (jenis === 'ASUMSI') s.asumsi = data; else if (jenis === 'TAMBAHAN') s.tambahan[skpd] = data; else if (jenis === 'PAGU') s.pagu[skpd] = data;
        else if (jenis === 'STATUS') { data.oleh = S.user.USERNAME; data.waktu = new Date().toISOString(); (s.status = s.status || {})[skpd] = data; }
        else { Object.keys(s.pegawai).forEach(function (n) { if (ANG.peg.some(function (p) { return p.nip === n && p.skpd === skpd; })) delete s.pegawai[n]; }); Object.keys(data).forEach(function (n) { s.pegawai[n] = data[n]; }); }
        if (jenis !== 'STATUS') (s.waktu = s.waktu || {})[jenis + '|' + skpd] = new Date().toISOString() + ' oleh ' + S.user.USERNAME;
        gambarAnggaran(); alert(jenis === 'STATUS' ? (data.kirim ? 'Anggaran ' + skpd + ' sudah dikirim ke BPKAD.' : 'Kunci ' + skpd + ' dibuka. SKPD bisa mengubah isiannya lagi.') : teks.charAt(0).toUpperCase() + teks.slice(1) + ' tersimpan.');
      });
    };
    if ($('anSimpanPagu')) $('anSimpanPagu').onclick = function () { var d = {}; document.querySelectorAll('.anPagu').forEach(function (i) { if (String(i.value).trim() !== '') d[i.dataset.no] = angka(i.value); }); simpan('PAGU', sk, d, 'pagu ' + sk); };
    $('anUnduh').onclick = unduhAnggaran;
    if ($('anCetak')) $('anCetak').onclick = function () { formCetak(sk); };
    var kirimStatus = function (skpd, kirim) { return simpan('STATUS', skpd, { kirim:kirim, kebutuhan:T.total.g, pagu:T.total.c, gaji:ANG.gajiBln, tpp:ANG.tppBln || 0 }, 'status ' + skpd); };
    S.cekAnggaran = belumSimpan;
    if ($('anKirim')) $('anKirim').onclick = function () {
      var lain = belumSimpan(); if (lain.length) { if (confirm('Isian ' + lain.join(' dan ') + ' belum disimpan. Simpan sekarang?\n\nSesudah tersimpan, klik lagi Selesai, kirim ke BPKAD.')) { var tb = /pagu/i.test(lain[0]) ? $('anSimpanPagu') : /koreksi|pegawai/i.test(lain[0]) ? $('anSimpanPeg') : $('anSimpanTb'); if (tb) tb.click(); } return; }
      if (T.total.kosong) return alert('Pagu RKA belum diisi. Isi dan simpan pagu dulu, lalu kirim.');
      var pr = []; T.rows.forEach(function (r) { if (r.status === 'BELUM DIISI') pr.push('Pagu ' + r.nama + ' belum diisi'); }); if (cek.belum) pr.push(cek.belum + ' pegawai belum ada TPP');
      if (confirm('Kirim anggaran ' + ANG.TA + ' ' + sk + ' ke BPKAD?\n\nKebutuhan: Rp' + rp(T.total.g) + '\nPagu RKA: Rp' + rp(T.total.c) + (pr.length ? '\n\nPerhatikan:\n- ' + pr.join('\n- ') : '') + '\n\nSesudah dikirim, isian terkunci sampai BPKAD membukanya.')) kirimStatus(sk, true);
    };
    var bukaKunci = function (k) { if (confirm('Buka kunci anggaran ' + k + '? SKPD bisa mengubah isiannya lagi dan harus mengirim ulang.')) simpan('STATUS', k, { kirim:false }, 'status ' + k); };
    if ($('anBukaKunci')) $('anBukaKunci').onclick = function () { bukaKunci(sk); };
    document.querySelectorAll('.anBukaK').forEach(function (x) { x.onclick = function () { bukaKunci(x.dataset.sk); }; });
    document.querySelectorAll('.anLihat').forEach(function (x) { x.onclick = function () { $('anS').value = x.dataset.sk; $('anS').dispatchEvent(new Event('change')); var q = (s.status || {})[x.dataset.sk] || {}; if (q.kirim) { if (q.gaji) $('anG').value = q.gaji; if (q.tpp) $('anT').value = q.tpp; } $('anBtn').click(); window.scrollTo(0, 0); }; });
    if ($('anStaf')) { var totStaf = function () { var n = Math.max(0, Math.round(Number($('anStaf').value) || 0)); $('anStafTot').innerHTML = n > 1 ? ' Biaya ' + n + ' orang setahun: <b>Rp' + rp(Math.round(totalStaf(H.asumsi) * n)) + '</b>' : ''; }; $('anStaf').oninput = totStaf; totStaf(); }
    var bacaCp = function () {
      var cp = []; document.querySelectorAll('#anCpns tr').forEach(function (tr) { var c = {}, isi = false; tr.querySelectorAll('select, input').forEach(function (i) { var v = String(i.value).trim(); if (v !== '') { if (i.dataset.k === 'kel') { c.pasangan = Number(v.charAt(0)); c.anak = Number(v.charAt(2)); } else c[i.dataset.k] = i.dataset.k === 'gol' ? v : angka(v); isi = true; } }); if (isi) cp.push(c); });
      return cp;
    };
    var barisCp = function () { return Array.prototype.slice.call(document.querySelectorAll('#anCpns tr')); };
    var hitungCp = function () {
      var org = 0, biaya = 0; bacaCp().forEach(function (c) { var x = Anggaran.cpnsBaru(H.asumsi, c); org += c.jumlah || 0; Object.keys(x).forEach(function (k) { biaya += x[k]; }); });
      if ($('anCpTot')) $('anCpTot').innerHTML = org ? 'Jumlah CPNS baru: <b>' + rp(org) + ' orang</b> · biaya ' + ANG.TA + ': <b>Rp' + rp(biaya) + '</b>' : '';
    };
    /** Tampilkan minimal satu baris. */
    var rapikanCp = function () {
      barisCp().forEach(function (tr, i) { var isi = [].some.call(tr.querySelectorAll('select, input'), function (x) { return x.value !== ''; }); tr.style.display = i === 0 || isi ? '' : 'none'; });
      hitungCp();
    };
    if ($('anCpns')) { $('anCpns').addEventListener('input', hitungCp); $('anCpns').addEventListener('change', hitungCp); hitungCp(); }
    if ($('anCpTambah')) $('anCpTambah').onclick = function () { var t = barisCp().filter(function (tr) { return tr.style.display === 'none'; })[0]; if (!t) return alert('Maksimal ' + barisCp().length + ' baris.'); t.parentNode.appendChild(t); var n = barisCp(); n.filter(function (x) { return x.style.display === 'none'; }).forEach(function (x) { t.parentNode.appendChild(x); }); t.style.display = ''; t.querySelector('select').focus(); };
    document.querySelectorAll('.anCpHapus').forEach(function (x) { x.onclick = function () {
      var tr = x.closest('tr'); tr.querySelectorAll('select, input').forEach(function (i) { i.value = ''; });
      if (barisCp().filter(function (t) { return t.style.display !== 'none'; }).length > 1) { tr.style.display = 'none'; tr.parentNode.appendChild(tr); }
      hitungCp();
    }; });
    if ($('anAdaCpns')) $('anAdaCpns').onchange = function () { $('anCpnsBox').style.display = this.checked ? '' : 'none';
      if (!this.checked) document.querySelectorAll('#anCpns input, #anCpns select').forEach(function (i) { i.value = ''; }); rapikanCp(); };
    var tppCp = $('anCpns') ? tppCpnsAcuan(sk) : {};
    document.querySelectorAll('#anCpns tr').forEach(function (tr) {
      var kotak = function (k) { return tr.querySelector('[data-k="' + k + '"]'); };
      kotak('gol').onchange = function () {
        var g = this.value, isi = { gp:GP_CPNS[g], tfu:g && TFU_GOL[g.charAt(0)], tpp:tppCp[g] };
        Object.keys(isi).forEach(function (k) { kotak(k).value = isi[k] ? rp(isi[k]) : ''; });
        if (g && !kotak('kel').value) kotak('kel').value = '1-2'; // bawaan sama dengan staf cadangan: kawin, 2 anak
        kotak('tpp').placeholder = g && !isi.tpp ? 'isi sendiri' : 'otomatis';
      };
    });
    if ($('anSimpanTb')) $('anSimpanTb').onclick = function () {
      var cp = bacaCp();
      var kurang = cp.filter(function (c) { return !c.gol || !(c.gp > 0) || !(c.jumlah > 0) || !(c.mulai >= 1 && c.mulai <= 12) || c.pasangan === undefined; }).length;
      var tanpa = cp.filter(function (c) { return !(c.tfu > 0) || !(c.tpp > 0); }).length;
      if (!kurang && tanpa && !confirm(tanpa + ' baris CPNS baru belum berisi tunjangan umum atau TPP, jadi dihitung Rp0. Tetap simpan?')) return;
      if (kurang) return alert(kurang + ' baris CPNS baru belum lengkap. Isi golongan, gaji pokok, jumlah orang, bulan mulai, dan status keluarga, atau kosongkan barisnya.');
      simpan('TAMBAHAN', sk, { staf:Math.max(0, Math.round(angka($('anStaf').value))), cpns:cp }, 'staf cadangan & CPNS baru ' + sk);
    };
    if ($('anSimpanA')) {
      $('anSimpanA').onclick = function () { var d = {};
        document.querySelectorAll('[data-a]').forEach(function (i) { var k = i.dataset.a, t = i.dataset.t, v = i.value; d[k] = i.tagName === 'SELECT' ? v : t === '%' ? angka(v) / 100 : angka(v); });
        if (!(d.blnThr >= 1 && d.blnThr <= 12 && d.blnG13 >= 1 && d.blnG13 <= 12 && d.blnLantikCpns >= 1 && d.blnLantikCpns <= 12)) return alert('Bulan THR, gaji ke-13 dan pelantikan CPNS harus 1 sampai 12.');
        simpan('ASUMSI', '*', d, 'asumsi ' + ANG.TA); };
      $('anResetA').onclick = function () { if (confirm('Kembalikan semua asumsi ' + ANG.TA + ' ke nilai bawaan format bidang anggaran?')) simpan('ASUMSI', '*', {}, 'asumsi ' + ANG.TA); };
    }
    var gambarPeg = function () {
      var f = $('anFil').value, q = String($('anCari').value || '').toUpperCase(), rows = rinci.filter(function (o) { return (f === 'semua' || perlu(o)) && (!q || (o.nip + ' ' + o.nama).toUpperCase().indexOf(q) >= 0); });
      var potong = rows.slice(0, 400), adaAdj = function (o) { return !!(adj[o.nip] && Object.keys(adj[o.nip]).length); },
        sel = function (o, k, w) { var v = (adj[o.nip] || {})[k]; return ubahPeg ? '<input class="anAdj" data-n="' + o.nip + '" data-k="' + k + '" value="' + esc(v === undefined ? '' : (k === 'tppManual' ? rp(v) : v)) + '" style="width:' + w + 'px;text-align:right;background:#fff8d6' + (adaAdj(o) ? '' : ';display:none') + '">' : esc(v === undefined ? '' : rp(v)); },
        cek = function (o) { return ubahPeg ? '<input type="checkbox" class="anBuka" data-n="' + o.nip + '"' + (adaAdj(o) ? ' checked' : '') + ' title="Centang untuk mengisi koreksi pegawai ini">' : (adaAdj(o) ? '✓' : ''); };
      $('anPeg').innerHTML = '<div style="font-size:13px;color:#667;margin-bottom:6px">' + rp(rows.length) + ' pegawai' + (rows.length > 400 ? ', ditampilkan 400 pertama (pakai Cari)' : '') + '.</div>' +
        '<div class="tabel"><table><thead><tr><th>NIP</th><th>Nama</th>' + (sk ? '' : '<th>SKPD</th>') + '<th>Status</th><th>Gol</th><th>Gaji pokok/bln</th><th>TPP/bln (sebelum PPh)</th><th>Pensiun</th><th>Cek</th><th>Ubah?</th><th>Tambah pasangan</th><th>Tambah anak</th><th>TPP manual/bln</th><th>BUP manual</th><th>Total ' + ANG.TA + '</th></tr></thead><tbody>' +
        potong.map(function (o) { var g = (ANG.peg.filter(function (p) { return p.nip === o.nip; })[0] || { g:{} }).g;
          return '<tr data-nip="' + esc(o.nip) + '"' + (o.cek ? ' class="merah"' : '') + '><td>' + esc(o.nip) + '</td><td>' + esc(o.nama) + '</td>' + (sk ? '' : '<td>' + esc(o.skpd) + '</td>') + '<td>' + esc(o.status) + '</td><td>' + esc(g['golongan'] || '') + '</td><td class="n">' + rp(g['Gaji Pokok']) + '</td><td class="n">' + rp(Math.round(o.tppBulan)) + (o.tppNaik ? ' <small title="TPP acuan saat masih CPNS 80%">(dari ' + rp(Math.round(o.tppAcuan)) + ')</small>' : '') + (o.tppSkpd.length > 1 ? ' <small>(' + o.tppSkpd.length + ' SKPD)</small>' : '') + '</td><td>' + esc(o.ketPensiun) + '</td><td>' + esc(o.cek) + '</td>' +
            '<td style="text-align:center">' + cek(o) + '</td><td>' + sel(o, 'pasangan', 50) + '</td><td>' + sel(o, 'anak', 50) + '</td><td>' + sel(o, 'tppManual', 110) + '</td><td>' + sel(o, 'bup', 50) + '</td><td class="n">' + rp(o.total) + '</td></tr>'; }).join('') + '</tbody></table></div>';
    };
    // Kotak koreksi hanya muncul untuk pegawai yang dicentang "Ubah?"; centang dilepas = koreksi pegawai itu dikosongkan
    $('anPeg').addEventListener('change', function (e) { var c = e.target.closest('.anBuka'); if (!c) return;
      var tr = c.closest('tr'); tr.querySelectorAll('.anAdj').forEach(function (i) { i.style.display = c.checked ? '' : 'none'; if (!c.checked) i.value = ''; });
      if (c.checked) { var f = tr.querySelector('.anAdj'); if (f) f.focus(); } });
    $('anFil').value = rinci.filter(perlu).length || rinci.length > 400 ? 'perlu' : 'semua';
    $('anFil').onchange = gambarPeg; $('anCari').oninput = gambarPeg; gambarPeg();
    if ($('anSimpanPeg')) $('anSimpanPeg').onclick = function () {
      var d = {}; Object.keys(adj).forEach(function (n) { if (rinci.some(function (o) { return o.nip === n; })) d[n] = JSON.parse(JSON.stringify(adj[n])); });
      document.querySelectorAll('.anAdj').forEach(function (i) { var n = i.dataset.n, k = i.dataset.k, v = String(i.value).trim(); d[n] = d[n] || {}; if (v === '') delete d[n][k]; else d[n][k] = angka(v); if (!Object.keys(d[n]).length) delete d[n]; });
      simpan('PEGAWAI', sk, d, 'koreksi pegawai ' + sk);
    };
  }
  function tglJam(t) { var d = new Date(typeof t === 'number' ? t : String(t || '').replace(/\s*\(.*\)$/, '')); return t && isFinite(d) ? d.toLocaleString('id-ID', { day:'numeric', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' }) : '–'; }
  /** "waktu oleh akun" dari server → {t, oleh}. */
  function waktuOleh(x) { var a = String(x).split(' oleh '), t = new Date(a[0].replace(/\s*\(.*\)$/, '')).getTime(); return { t:isFinite(t) ? t : 0, oleh:a[1] || '' }; }
  function kotakKirim(sk, q, admin) {
    if (q.kirim) return '<div class="sukses" style="margin:10px 0;display:flex;gap:12px;align-items:center;flex-wrap:wrap"><span><b>Sudah dikirim ke BPKAD</b> ' + esc(tglJam(q.waktu)) + ' oleh ' + esc(q.oleh) + ', kebutuhan Rp' + rp(q.kebutuhan) + ' (gaji ' + (BULAN[q.gaji] || '-') + (q.tpp ? ', TPP ' + BULAN[q.tpp] : '') + ').' +
      (Math.abs((q.kebutuhan || 0) - ANG.T.total.g) > 1 ? ' <b>Hitungan di layar sekarang berbeda</b> dari saat dikirim (bulan acuan, asumsi, atau isian berubah).' : '') + (admin ? '' : ' Isian terkunci; hubungi BPKAD kalau perlu diperbaiki.') + '</span>' + (admin ? '<button class="ke2 kecil" id="anBukaKunci" style="width:auto">Buka kunci</button>' : '') + '</div>';
    if (S.user.ROLE !== 'ANGGARAN' || sk !== S.user.NAMA_SKPD) return admin ? '<div class="info" style="margin:10px 0">SKPD ini <b>belum mengirim</b> anggarannya ke BPKAD.</div>' : '';
    return '<div class="info" style="margin:10px 0;display:flex;gap:12px;align-items:center;flex-wrap:wrap"><span><b>Urutan mengisi:</b> 1. isi pagu RKA dan simpan, 2. periksa pegawai dan staf cadangan, 3. klik tombol ini.</span><button id="anKirim" style="width:auto">Selesai, kirim ke BPKAD</button></div>';
  }
  /* Lembar cetak satu halaman. Nama kepala SKPD diusulkan dari pejabat eselon tertinggi di data gaji dan bisa diubah (mis. Plt). */
  function formCetak(sk) {
    var kunci = 'sipatuh_ttd_' + sk, x = {}; try { x = JSON.parse(localStorage.getItem(kunci) || '{}'); } catch (e) {}
    if (!x.nama) { var es = ANG.peg.filter(function (p) { return p.skpd === sk && p.asn === 'PNS' && /^[1-4]/.test(String(p.g['Eselon'] || '')) ; }).sort(function (a, b) { return String(a.g['Eselon']) < String(b.g['Eselon']) ? -1 : 1; });
      if (es.length && (es.length === 1 || String(es[0].g['Eselon']) !== String(es[1].g['Eselon']))) x = { nama:es[0].nama, nip:es[0].nip }; }
    var jb = x.jabatan || (/^KECAMATAN/.test(sk) ? 'Camat' : sk === 'SETDA' ? 'Sekretaris Daerah' : /^INSPEKTORAT/.test(sk) ? 'Inspektur' : /^SEKRETARIAT DPRD/.test(sk) ? 'Sekretaris DPRD' : /^RSUD/.test(sk) ? 'Direktur' : 'Kepala ' + sk);
    $('anCetakBox').innerHTML = '<div class="info" style="margin-top:10px"><b>Lembar cetak.</b> Periksa penanda tangan, lalu klik Cetak. Untuk PDF, pilih tujuan <b>Simpan sebagai PDF</b> di jendela cetak.<div class="baris" style="margin-top:8px"><label>Jabatan <input id="ctJ" value="' + esc(jb) + '"></label><label>Nama <input id="ctN" value="' + esc(x.nama || '') + '"></label><label>NIP <input id="ctI" value="' + esc(x.nip || '') + '"></label><button id="ctOk">Cetak</button></div></div>';
    $('ctOk').onclick = function () { var v = { jabatan:$('ctJ').value.trim(), nama:$('ctN').value.trim(), nip:$('ctI').value.trim() }; try { localStorage.setItem(kunci, JSON.stringify(v)); } catch (e) {} cetakAnggaran(sk, v); };
  }
  function htmlCetak(sk, v) {
    var T = ANG.T, tb = ANG.tambahan[sk] || {}, q = (ANG.simpan.status || {})[sk] || {}, sel = function (x) { return x.kosong ? '–' : rp(x.h); }, cp = (tb.cpns || []).reduce(function (t, c) { return t + (Number(c.jumlah) || 0); }, 0);
    var baris = (ANG.barisTampil || T.rows).filter(function (r) { return r.judul || r.g || r.c; }).map(function (r) { return r.judul ? '<tr class="j"><td></td><td colspan="7">' + esc(r.judul) + '</td></tr>' : '<tr><td class="t">' + r.no + '</td><td>' + esc(r.nama) + '</td><td class="n">' + (r.kosong ? '–' : rp(r.c)) + '</td><td class="n">' + rp(r.d) + '</td><td class="n">' + rp(r.e) + '</td><td class="n">' + rp(r.f) + '</td><td class="n">' + rp(r.g) + '</td><td class="n">' + sel(r) + '</td></tr>'; }).join('');
    return '<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Anggaran_Gaji_TPP_' + ANG.TA + '_' + esc(sk.replace(/[^A-Za-z0-9]+/g, '_')) + '</title><style>@page{size:A4 landscape;margin:8mm 11mm}body{font:9.3px/1.2 Arial,sans-serif;color:#000;margin:0}h1{font-size:14px;text-align:center;margin:0}h2{font-size:12px;text-align:center;margin:2px 0 8px;font-weight:600}table{width:100%;border-collapse:collapse;font-size:' + (baris.split('<tr').length > 28 ? '9px;line-height:1.1' : '10.5px;line-height:1.25') + '}th,td{border:1px solid #555;padding:1.5px 5px}td:nth-child(2){white-space:nowrap}th{background:#e6efec;-webkit-print-color-adjust:exact;print-color-adjust:exact}.n{text-align:right;white-space:nowrap}.t{text-align:center}.j td{font-weight:700;background:#f4f7f6;-webkit-print-color-adjust:exact;print-color-adjust:exact}.tot td{font-weight:700}.k{margin:6px 0;font-size:10px}.ttd{width:270px;margin:6px 0 0 auto;font-size:11px;text-align:center;page-break-inside:avoid}.ttd .r{height:40px}</style></head><body>' +
      '<h1>ESTIMASI KEBUTUHAN GAJI DAN TPP TAHUN ANGGARAN ' + ANG.TA + '</h1><h2>' + esc(sk) + ' – KABUPATEN HULU SUNGAI UTARA</h2>' +
      '<table><thead><tr><th>No</th><th>Rekening</th><th>Pagu RKA</th><th>Pegawai yang ada</th><th>CPNS baru</th><th>Staf cadangan</th><th>Jumlah kebutuhan</th><th>Selisih</th></tr></thead><tbody>' + baris +
      '<tr class="tot"><td></td><td>JUMLAH</td><td class="n">' + (T.total.kosong ? '–' : rp(T.total.c)) + '</td><td class="n">' + rp(T.total.d) + '</td><td class="n">' + rp(T.total.e) + '</td><td class="n">' + rp(T.total.f) + '</td><td class="n">' + rp(T.total.g) + '</td><td class="n">' + sel(T.total) + '</td></tr></tbody></table>' +
      '<div class="k">Data acuan: gaji ' + BULAN[ANG.gajiBln] + ' ' + (ANG.TA - 1) + (ANG.tppBln ? ', TPP ' + BULAN[ANG.tppBln] + ' ' + (ANG.TA - 1) : '') + '. Staf cadangan ' + (tb.staf || 0) + ' orang, CPNS baru ' + cp + ' orang. Status: ' + (q.kirim ? 'dikirim ke BPKAD ' + esc(tglJam(q.waktu)) : 'belum dikirim ke BPKAD') + '. Dicetak dari SIPATUH ' + esc(tglJam(Date.now())) + '.</div>' +
      '<div class="ttd">Amuntai, ' + new Date().toLocaleDateString('id-ID', { day:'numeric', month:'long', year:'numeric' }) + '<br>' + esc(v.jabatan) + ',<div class="r"></div><b><u>' + (esc(v.nama) || '........................................') + '</u></b><br>NIP ' + (esc(v.nip) || '........................................') + '</div></body></html>';
  }
  function cetakAnggaran(sk, v) {
    var f = $('anCetakFrame'); if (f) f.remove(); f = document.createElement('iframe'); f.id = 'anCetakFrame'; f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'; document.body.appendChild(f);
    f.contentDocument.open(); f.contentDocument.write(htmlCetak(sk, v)); f.contentDocument.close();
    var j = document.title; document.title = f.contentDocument.title; setTimeout(function () { f.contentWindow.focus(); f.contentWindow.print(); document.title = j; }, 150);
  }
  /** Rincian biaya 1 staf cadangan, dari asumsi yang sedang berlaku. */
  function rincianStaf(A) {
    var x = Anggaran.stafCadangan(A, 1), persen = function (v) { return String(+(v * 100).toFixed(2)).replace('.', ',') + '%'; }, naik = A.acresPns ? ' (+' + persen(A.acresPns) + ' kenaikan)' : '';
    var L = [['Gaji pokok' + naik, A.stafGp, x.gp], ['Tunjangan keluarga ' + persen(A.stafTkPersen) + naik, Math.round(A.stafGp * A.stafTkPersen), x.tk], ['Tunjangan umum', A.stafTfu, x.tfu], ['Tunjangan beras (' + A.stafJiwa + ' jiwa)', A.berasBaru * A.stafJiwa, x.beras], ['Pembulatan', A.stafBulat, x.bulat],
      ['TPP (+PPh ' + persen(A.pphTpp3) + (A.naikTpp ? ', +' + persen(A.naikTpp) + ' kenaikan' : '') + ')', A.stafTpp, x.tpp], ['Iuran BPJS ' + persen(A.bpjs), '', x.iBpjs], ['Iuran JKK dan JKM', '', x.iJkk + x.iJkm]];
    var awal = Anggaran.ASUMSI_AWAL, bawaan = Object.keys(awal).every(function (k) { return k === 'rapelCpns' || String(A[k]) === String(awal[k]); });
    var siapa = A.stafTkPersen === 0.14 && Number(A.stafJiwa) === 4 ? ' Dihitung sebagai 1 PNS golongan III yang kawin dengan 2 anak.' : '';
    return '<div class="info" style="margin:8px 0" id="anStafInfo">Tambah 1 staf cadangan menambah <b>Rp' + rp(totalStaf(A)) + '</b> setahun, dengan asumsi ' + (bawaan ? 'bawaan' : 'yang ditetapkan BPKAD') + '.' + siapa + '</div><details style="margin:8px 0"><summary style="cursor:pointer;font-weight:700">Lihat detail biaya 1 staf cadangan</summary><div class="tabel" style="max-height:none;margin-top:6px"><table id="anStafRinci"><thead><tr><th>Rincian</th><th>Per bulan</th><th>Setahun</th></tr></thead><tbody>' +
      L.map(function (l) { return '<tr><td>' + l[0] + '</td><td class="n">' + (l[1] === '' ? '–' : rp(l[1])) + '</td><td class="n">' + rp(l[2]) + '</td></tr>'; }).join('') + '<tr><td><b>Jumlah</b></td><td></td><td class="n"><b>' + rp(totalStaf(A)) + '</b></td></tr></tbody></table></div>' +
      '<small>Gaji termasuk THR dan gaji ke-13 (14 bulan), TPP ' + (String(A.tppX14).toUpperCase() === 'YA' ? 14 : 12) + ' bulan, iuran ' + A.blnIuran + ' bulan. Angka dasarnya diatur BPKAD di bagian Asumsi.</small></details>';
  }
  function totalStaf(A) { var x = Anggaran.stafCadangan(A, 1); return Object.keys(x).reduce(function (a, k) { return a + x[k]; }, 0); }
  function unduhAnggaran() {
    var H = ANG.H, T = ANG.T, sk = ANG.sk, A = H.asumsi, TA = ANG.TA, nama = sk || 'SEMUA SKPD';
    var hg = [['PERHITUNGAN KEBUTUHAN GAJI & TPP ' + TA + ' - ' + nama], ['Data acuan: gaji ' + BULAN[ANG.gajiBln] + ' ' + (TA - 1) + ', TPP ' + (ANG.tppBln ? BULAN[ANG.tppBln] + ' ' + (TA - 1) : '-') + '. Dibuat SIPATUH ' + new Date().toLocaleString('id-ID')], [],
      ['NO.', 'NAMA REKENING', 'PAGU di RKA ' + TA + ' (1)', 'KEBUTUHAN PEGAWAI YANG ADA (14 bln) (2)', 'TAMBAHAN CPNS BARU (3)', 'TAMBAHAN STAF CADANGAN (4)', 'JUMLAH KEBUTUHAN (5)=(2)+(3)+(4)', 'SELISIH (6)=(1)-(5)', 'STATUS']];
    (ANG.barisTampil || T.rows).forEach(function (r) { hg.push(r.judul ? ['', r.judul] : [r.no, r.nama, r.kosong && !r.c ? '' : r.c, r.d, r.e, r.f, r.g, r.kosong ? '' : r.h, r.status]); });
    hg.push(['', 'JUMLAH SEMUA', T.total.c, T.total.d, T.total.e, T.total.f, T.total.g, T.total.kosong ? '' : T.total.h, T.total.status]);
    var sheets = [{ nama:'HITUNG GAJI', data:hg, lebar:[5, 46, 18, 20, 16, 16, 20, 18, 12] }];
    if (!sk && ANG.rekap) sheets.push({ nama:'REKAP SKPD', data:[['NO', 'SKPD', 'PEGAWAI', 'PAGU RKA', 'KEBUTUHAN', 'SELISIH', 'STATUS PAGU', 'PENGISIAN', 'OLEH', 'WAKTU']].concat(ANG.rekap.map(function (r, i) { return [i + 1, r.sk, r.n, r.kosong ? '' : r.c, r.g, r.kosong ? '' : r.h, r.st, r.tahap, r.oleh, r.pada ? tglJam(r.pada) : '']; })), lebar:[5, 40, 10, 18, 18, 18, 14, 17, 22, 20] });
    var rc = [['NO', 'NIP', 'NAMA', 'SKPD', 'SATKER', 'STATUS', 'BUP', 'TMT PENSIUN', 'KETERANGAN PENSIUN', 'BULAN GAJI', 'GAJI POKOK', 'TUNJ. KELUARGA', 'TUNJ. JABATAN', 'TUNJ. FUNGSIONAL', 'TUNJ. FUNGSIONAL UMUM', 'TUNJ. BERAS', 'TUNJ. PPH', 'PEMBULATAN', 'JUMLAH GAJI', 'BULAN TPP', 'TPP/BLN (SEBELUM PPH)', 'TPP (SEBELUM PPH)', 'PPH ATAS TPP', 'JUMLAH TPP', 'BULAN IURAN', 'IURAN BPJS 4%', 'IURAN JKK', 'IURAN JKM', 'TOTAL ' + TA, 'CEK DATA', 'KOREKSI']];
    H.rinci.filter(function (o) { return !sk || o.skpd === sk; }).forEach(function (o, i) { var a = (ANG.simpan.pegawai || {})[o.nip];
      rc.push([i + 1, o.nip, o.nama, o.skpd, o.satker, o.status, o.bup, o.tmt, o.ketPensiun, o.bln, o.gp, o.tk, o.tj, o.tf, o.tfu, o.beras, o.tpph, o.bulat, o.gaji, o.blnTpp, o.tppBulan, o.tppNet, o.tppPph, o.tpp, o.blnIuran, o.iBpjs, o.iJkk, o.iJkm, o.total, o.cek, a ? JSON.stringify(a) : '']); });
    sheets.push({ nama:'RINCIAN PEGAWAI', data:rc, lebar:[5, 21, 30, 22, 30, 9, 5, 10, 20, 7].concat(new Array(21).fill(14)) });
    var as = [['ASUMSI ' + TA, 'NILAI']]; ASUMSI_LABEL.forEach(function (a) { as.push(a.length === 1 ? [a[0]] : [a[1], a[2] === '%' ? String(+(A[a[0]] * 100).toFixed(4)).replace('.', ',') + '%' : A[a[0]]]); });
    sheets.push({ nama:'ASUMSI', data:as, lebar:[70, 18] });
    var tbd = [['SKPD', 'STAF CADANGAN', 'CPNS BARU: GOL', 'GAJI POKOK 100%', 'JUMLAH', 'BULAN MULAI', 'PASANGAN', 'ANAK', 'TFU', 'TPP']];
    Object.keys(ANG.tambahan).filter(function (k) { return !sk || k === sk; }).sort().forEach(function (k) { var t = ANG.tambahan[k]; tbd.push([k, t.staf || 0]); (t.cpns || []).forEach(function (c) { tbd.push(['', '', c.gol, c.gp, c.jumlah, c.mulai, c.pasangan, c.anak, c.tfu, c.tpp]); }); });
    sheets.push({ nama:'STAF & CPNS BARU', data:tbd, lebar:[40, 14, 14, 16, 10, 12, 10, 8, 12, 14] });
    unduhXlsx('Estimasi_Gaji_TPP_' + TA + '_' + nama.replace(/[^A-Za-z0-9]+/g, '_') + '.xlsx', sheets);
  }

  /** Tinggi halaman di dalam bingkai mengikuti isinya, jadi hanya ada satu gulungan (tidak terpotong di bawah). */
  window.sipatuhPasTinggi = function (f) {
    try { var b = f.contentDocument.body, pas = function () { f.style.height = Math.ceil(b.getBoundingClientRect().height + 24) + 'px'; }; new f.contentWindow.ResizeObserver(pas).observe(b); pas(); } catch (e) {}
  };
  /* ---------- PANDUAN SINGKAT TIAP MENU ---------- */
  function tampilPanduan() {
    var el = $('panduanHal'); if (!el) return;
    var admin = isAdmin(), P = {
      dasbor: admin ? ['Pilih bulan di kanan atas. Klik <b>Segarkan</b> kalau baru ada unggahan.', 'Lihat SKPD yang belum mengunggah TPP. Anda bisa mengunduh daftarnya atau mengirim email pengingat.', 'Kalau ada data yang <b>perlu dicek</b>, klik Unduh daftar untuk melihat nama dan NIP-nya.']
        : ['Pilih bulan di kanan atas untuk melihat ringkasan SKPD Anda.', 'Kotak <b>TPP</b> menunjukkan sudah atau belum diunggah.'].concat(isAnggaran() ? ['Untuk mengisi pagu, buka menu <b>Anggaran Gaji</b>.'] : ['Kalau belum, buka menu <b>TPP Bulanan</b>.']),
      gaji: admin ? ['Pilih bulan dan jenis gaji, lalu pilih file: Excel dari SIMGAJI atau PDF daftar gaji.', 'Periksa ringkasan yang muncul, lalu klik tombol simpannya.', 'SKPD yang ada di file diberi tahu otomatis. Hapus centangnya kalau hanya membetulkan file.', 'Untuk lampiran, pakai tombol Rekap bersih dan Potongan IWP di kartu Unduh data gaji.']
        : ['Pilih bulan dan jenis gaji, lalu klik <b>Unduh semua</b>.', 'File SIMGAJI di dalamnya dipakai untuk SIPD. Jangan diubah isinya.', 'PDF dari BPKAD ada di kartu Dokumen PDF.'],
      tpp: admin ? ['Banyak file sekaligus: pakai kartu pertama, pilih semua file atau satu .zip.', 'Periksa SKPD yang ditebak dan tanda merah, lalu simpan.', 'Satu file saja: pakai kartu kedua.', 'Setelah laporan ke pusat dibuat, <b>kunci</b> TPP bulan itu.']
        : ['Unduh template, lalu isi hanya <b>kolom kuning</b>.', 'Unggah file itu di langkah 3. Yang bertanda merah harus dibetulkan dulu.', 'Klik <b>Simpan</b>. Tanpa Simpan, data belum masuk ke BPKAD.', 'Unduh file lengkap untuk SIPD dan tanda terima untuk ditandatangani.'],
      rampung: ['Pilih cara mengisi bulan yang belum ada datanya.', 'Klik <b>Hitung</b>. Prosesnya bisa agak lama karena membaca data setahun.', 'Unduh Excel untuk rincian per pegawai. Selama ada bulan yang diperkirakan, hasilnya juga perkiraan.'],
      anggaran: ['Pilih bulan gaji dan TPP acuan (yang terbesar sudah dipilih otomatis), lalu klik <b>Hitung</b>.', 'Isi jumlah staf cadangan dan CPNS baru bila ada.', 'Isi <b>pagu RKA</b> tiap rekening, lalu simpan.', admin ? 'Pantau pengisian 39 SKPD di kartu Pantau. SKPD yang sudah mengirim terkunci sampai Anda membukanya.' : 'Kalau sudah benar, klik <b>Selesai, kirim ke BPKAD</b>. Isian lalu terkunci.', 'Cetak lembarnya untuk ditandatangani.'],
      realisasi: ['Pilih <b>Tahun</b> di kanan atas.', 'Bandingkan pagu dengan realisasi dan perkiraan sampai Desember.', 'Kalau pagu berubah karena APBD Perubahan, centang <b>Pagu berubah</b> lalu isi angka barunya.'],
      pegawai: ['Ketik NIP 18 angka atau sebagian nama, lalu Enter.', 'Centang koreksi PTKP hanya kalau ada surat keterangannya.', 'Tandai pegawai yang pensiun, meninggal, atau pindah ke luar kabupaten.'],
      unduh: ['Pilih bulan dan jenis TPP.', '<b>TPP rinci</b> berisi nama pegawai, <b>Rekap</b> berisi jumlah per SKPD.'],
      laporan: ['Pilih bulan TPP, lalu kerjakan tahap 1 sampai 4 berurutan.', 'File bulan lalu terisi sendiri. Anda cukup memilih register SP2D dan dua tarikan gaji SIPD.', 'Yang dikirim ke pusat hanya <b>formattpns</b> dan <b>formattp3k</b> dari tahap 4.'],
      bpjs4: ['<b>Laporan TPP untuk BPJS</b>: klik Olah laporan setelah Laporan TPP bulan itu selesai, periksa, lalu bagikan.', '<b>Tagihan 4%</b>: klik Hitung tagihan, unduh Excel usulan, kirim ke BPJS untuk dicocokkan.', 'Setelah benar-benar dibayar, klik <b>Sudah dibayar</b> pada usulan itu.'],
      atur: ['Tetapkan cara hitung setahun sebelum SKPD mulai mengunggah.', 'Tetapkan batas waktu unggah TPP. Email otomatis mati sampai Anda mencentangnya.', 'Kunci bulan yang laporannya sudah dibuat.', 'Cadangan data dibuat sekali sehari. Anda juga bisa membuatnya sendiri.'],
      admin: ['Buat akun: isi username, pilih SKPD dan peran, isi PIN awal, lalu Simpan.', 'Pengguna wajib mengganti PIN dan mengisi email saat pertama masuk.', 'Lupa PIN: klik <b>Ubah</b>, isi PIN baru, Simpan. Sampaikan PIN langsung ke orangnya.'],
      bagi: ['Pilih bulan, lalu klik <b>Unduh</b> pada file yang diperlukan.', 'File berisi data pribadi pegawai. Simpan di tempat yang aman.'] }[S.tab];
    el.innerHTML = P ? '<details class="panduan"><summary>Panduan menu ini</summary><ol>' + P.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ol></details>' : '';
  }

  /* ---------- REALISASI DIBANDING ANGGARAN ---------- */
  /** Realisasi satu SKPD setahun untuk satu kelompok ('gaji' / 'tpp').
      Bulan yang belum ada datanya diperkirakan sebesar nilai tengah 3 bulan terakhir yang ada, begitu juga THR dan ke-13 yang belum ada.
      TPP satu SKPD yang kosong padahal SKPD lain sudah ada dan bulan sesudahnya terisi dianggap 0 (biasanya sudah digabung ke bulan berikutnya); gaji induk pasti ada tiap bulan. */
  function hitungRealisasi(D, sk, kel) {
    var gaji = kel === 'gaji', J = D[kel] || {}, utama = gaji ? 'INDUK' : 'TPP', ekstra = gaji ? ['THR', 'G13'] : ['THRTPP', 'TPP13'], bln = [], nyata = 0, terisi = [];
    for (var m = 1; m <= 12; m++) { var pokok = ((J[utama] || {})[m] || {})[sk] || 0, lain = 0;
      Object.keys(J).forEach(function (j) { if (j !== utama) lain += (J[j][m] || {})[sk] || 0; });
      bln[m] = { pokok:pokok, lain:lain, nyata:pokok + lain, kira:0 }; nyata += pokok + lain; if (pokok > 0) terisi.push(m); }
    if (!terisi.length) return { ada:false, bln:bln, nyata:nyata, kira:0, total:nyata, ekstra:0, acuan:0, akhir:0 };
    var v = terisi.slice(-3).map(function (x) { return bln[x].pokok; }).sort(function (a, b) { return a - b; }), acuan = v.length === 2 ? (v[0] + v[1]) / 2 : v[Math.floor(v.length / 2)], akhir = terisi[terisi.length - 1], kira = 0;
    for (m = 1; m <= 12; m++) if (!bln[m].pokok && (gaji || m > akhir || !(J[utama] || {})[m])) { bln[m].kira = acuan; kira += acuan; }
    var kosong = ekstra.filter(function (j) { return !Object.keys(J[j] || {}).some(function (b) { return (J[j][b] || {})[sk]; }); }), tambah = kosong.length * acuan;
    return { ada:true, bln:bln, nyata:nyata, kira:kira + tambah, total:nyata + kira + tambah, ekstra:tambah, ekstraJenis:kosong, acuan:acuan, akhir:akhir };
  }
  function vRealisasi() {
    var t = S.tahun, kel = 'semua', D = null;
    $('isi').innerHTML = '<div class="kartu"><h2>Realisasi dibanding anggaran ' + t + '</h2><div id="rlIsi"><div class="memuat"><span class="putar"></span>Memuat…</div></div></div><div id="rlRinci"></div>';
    var muatData = function () { return api('realisasi', { tahun:t }).then(function (j) { D = j; }); };
    muatData().then(function () { if (isAdmin()) semua(); else { $('rlIsi').innerHTML = ket(); rinci(S.user.NAMA_SKPD); } })
      .catch(function (e) { pesan($('rlIsi'), 'galat', /AKSI_TIDAK_DIKENAL/.test(e.message) ? 'Menu ini perlu Code.gs versi 2.7. Deploy versi baru dulu.' : esc(e.message)); });
    function ket() { return '<div class="info">Gaji diambil dari JUMLAH GAJI DAN TUNJANGAN di SIMGAJI, termasuk THR, gaji ke-13, terusan, susulan, dan rapel. TPP diambil dari nilai bruto termasuk PPh, dihitung menurut <b>bulan TPP-nya</b>, bukan bulan dibayar. Iuran yang ditanggung pemerintah (BPJS 4%, JKK, JKM) <b>tidak termasuk</b>, baik di pagu maupun realisasi. Status <b>KURANG</b> muncul kalau salah satu pagu, gaji atau TPP, tidak cukup, walau jumlah keduanya masih bersisa.<br>Bulan yang belum ada datanya <b>diperkirakan</b> dari 3 bulan terakhir, begitu juga THR dan ke-13 yang belum diunggah.</div>'; }
    function pagu(sk) { var p = D.pagu[sk] || {}; return p.ubah ? { gaji:p.ubah.gaji, tpp:p.ubah.tpp, ubah:true } : p.rka ? { gaji:p.rka.gaji, tpp:p.rka.tpp } : null; }
    function baris(sk) {
      var g = hitungRealisasi(D, sk, 'gaji'), p = hitungRealisasi(D, sk, 'tpp'), q = pagu(sk), pk = kel === 'semua' ? [g, p] : [kel === 'gaji' ? g : p], jml = function (k) { return pk.reduce(function (a, x) { return a + x[k]; }, 0); };
      var c = q ? (kel === 'semua' ? q.gaji + q.tpp : q[kel]) : 0, o = { sk:sk, g:g, p:p, q:q, c:c, nyata:jml('nyata'), kira:jml('kira'), total:jml('total') };
      // Gaji dan TPP beda rekening; kelebihan pagu yang satu tidak menutup kekurangan yang lain.
      var kurang = q && (kel === 'semua' ? g.total > q.gaji || p.total > q.tpp : o.total > c), ada = kel === 'semua' ? g.ada && p.ada : pk[0].ada;
      o.sisa = c - o.total; o.st = !q || !c ? 'PAGU BELUM DIISI' : !ada ? 'DATA BELUM LENGKAP' : kurang ? 'KURANG' : 'CUKUP'; o.di = o.st === 'KURANG' && kel === 'semua' ? [g.total > q.gaji ? 'gaji' : '', p.total > q.tpp ? 'TPP' : ''].filter(Boolean).join(' dan ') : ''; return o;
    }
    function warnaSt(s) { return s === 'KURANG' ? 'color:#b3261e;font-weight:700' : s === 'CUKUP' ? 'color:#0b7a4b;font-weight:700' : 'color:#a15c00;font-weight:700'; }
    function semua() {
      var L = D.skpd.map(baris), n = function (s) { return L.filter(function (x) { return x.st === s; }).length; }, T = L.reduce(function (a, x) { a.nyata += x.nyata; a.total += x.total; a.c += x.c; return a; }, { nyata:0, total:0, c:0 });
      $('rlIsi').innerHTML = ket() + '<div class="baris"><label>Tampilkan <select id="rlKel">' + opsi([['semua', 'Gaji + TPP'], ['gaji', 'Gaji saja'], ['tpp', 'TPP saja']], kel) + '</select></label><button class="ke2" id="rlUnduh">Unduh Excel</button></div>' +
        '<div class="ringkas"><div>Cukup<b style="color:#0b7a4b">' + n('CUKUP') + '</b></div><div>Diperkirakan kurang<b style="color:#b3261e">' + n('KURANG') + '</b></div><div>Pagu belum diisi<b style="color:#a15c00">' + n('PAGU BELUM DIISI') + '</b></div><div>Realisasi semua SKPD<b>' + rp(T.nyata) + '</b></div></div>' +
        '<div class="tabel rapat" style="max-height:none"><table id="rlTabel"><thead><tr><th>SKPD</th><th>Pagu</th><th>Realisasi</th><th>%</th><th>Perkiraan<br>setahun</th><th>Sisa pagu<br>akhir tahun</th><th>Status</th><th></th></tr></thead><tbody>' +
        L.map(function (x) { return '<tr><td>' + esc(x.sk) + '</td><td class="n">' + (x.c ? rp(x.c) : '–') + '</td><td class="n">' + rp(x.nyata) + '</td><td class="n">' + (x.c ? Math.round(x.nyata / x.c * 100) + '%' : '–') + '</td><td class="n">' + rp(x.total) + '</td><td class="n">' + (x.c ? rp(x.sisa) : '–') + '</td><td style="' + warnaSt(x.st) + '">' + x.st + (x.di ? '<br><small>pagu ' + x.di + '</small>' : '') + '</td><td><button class="ke2 kecil rlLihat" data-sk="' + esc(x.sk) + '">Lihat</button></td></tr>'; }).join('') +
        '<tr><td><b>JUMLAH</b></td><td class="n"><b>' + (T.c ? rp(T.c) : '–') + '</b></td><td class="n"><b>' + rp(T.nyata) + '</b></td><td></td><td class="n"><b>' + rp(T.total) + '</b></td><td></td><td></td><td></td></tr></tbody></table></div>';
      $('rlKel').onchange = function () { kel = this.value; semua(); };
      $('rlIsi').querySelectorAll('.rlLihat').forEach(function (b) { b.onclick = function () { rinci(b.dataset.sk); $('rlRinci').scrollIntoView({ behavior:'smooth' }); }; });
      $('rlUnduh').onclick = function () { unduhXlsx('Realisasi_Anggaran_' + t + '.xlsx', [{ nama:'REALISASI', data:[['NO', 'SKPD', 'PAGU', 'REALISASI', 'PERKIRAAN SISA BULAN', 'PERKIRAAN SETAHUN', 'SISA PAGU AKHIR TAHUN', 'STATUS']].concat(L.map(function (x, i) { return [i + 1, x.sk, x.c || '', Math.round(x.nyata), Math.round(x.kira), Math.round(x.total), x.c ? Math.round(x.sisa) : '', x.st + (x.di ? ' (' + x.di + ')' : '')]; }), [['', 'JUMLAH', T.c || '', Math.round(T.nyata), Math.round(T.total - T.nyata), Math.round(T.total), '', '']]), lebar:[5, 40, 18, 18, 18, 18, 20, 22] }]); };
    }
    function rinci(sk) {
      var simpan = kel; kel = 'semua'; var x = baris(sk); kel = simpan;
      var kartu = function (nm, r, c) { var h = x.q && c ? c - r.total : null; return '<div>' + nm + '<b style="' + (h !== null && r.ada ? warnaSt(h < 0 ? 'KURANG' : 'CUKUP') : '') + '">' + (!r.ada ? 'Belum ada data' : h === null ? 'Pagu belum diisi' : h < 0 ? 'Kurang ' + rp(-h) : 'Cukup, sisa ' + rp(h)) + '</b><small>Pagu ' + (x.q ? rp(c) : '–') + ' · realisasi ' + rp(r.nyata) + (r.ada ? ' · perkiraan setahun ' + rp(r.total) : '') + '</small></div>'; };
      var sel = function (b) { return b.kira ? '<i style="color:#a15c00">' + rp(b.nyata + b.kira) + '</i>' : b.nyata ? rp(b.nyata) : '–'; }, jln = 0, br = '';
      for (var m = 1; m <= 12; m++) { var a = x.g.bln[m], b = x.p.bln[m], j = a.nyata + a.kira + b.nyata + b.kira; jln += j; br += '<tr><td>' + BULAN[m] + '</td><td class="n">' + sel(a) + '</td><td class="n">' + sel(b) + '</td><td class="n">' + rp(j) + '</td><td class="n">' + rp(jln) + '</td></tr>'; }
      var ek = x.g.ekstra + x.p.ekstra; jln += ek; if (ek) br += '<tr><td>THR dan ke-13 yang belum diunggah</td><td class="n"><i style="color:#a15c00">' + rp(x.g.ekstra) + '</i></td><td class="n"><i style="color:#a15c00">' + rp(x.p.ekstra) + '</i></td><td class="n">' + rp(ek) + '</td><td class="n">' + rp(jln) + '</td></tr>';
      var P = D.pagu[sk] || {}, q = x.q || { gaji:0, tpp:0 }, bisa = !(S.user && S.user.LIHAT);
      $('rlRinci').innerHTML = '<div class="kartu"><h2>' + esc(rapi(sk)) + ' ' + t + '</h2><div class="ringkas">' + kartu('Gaji', x.g, q.gaji) + kartu('TPP', x.p, q.tpp) + '</div>' +
        (x.q ? '' : '<div class="peringatan">Pagu ' + t + ' belum ada. Pagu diambil dari menu Anggaran Gaji, atau isi langsung di bawah.</div>') +
        '<div class="tabel" style="max-height:none"><table id="rlBulan"><thead><tr><th>Bulan</th><th>Gaji</th><th>TPP</th><th>Jumlah</th><th>Jumlah berjalan</th></tr></thead><tbody>' + br + '</tbody></table></div><small>Angka miring berwarna cokelat adalah perkiraan.</small>' +
        '<label class="cek" style="margin:16px 0 8px"><input type="checkbox" id="rlUbah"' + (P.ubah ? ' checked' : '') + (bisa ? '' : ' disabled') + '> Pagu berubah (mis. APBD Perubahan) atau belum diisi di Anggaran Gaji</label>' +
        '<div id="rlBox"' + (P.ubah ? '' : ' style="display:none"') + '><div class="baris"><label>Pagu gaji dan tunjangan <input id="rlPg" inputmode="numeric" value="' + (P.ubah || P.rka ? rp(q.gaji) : '') + '"></label><label>Pagu TPP <input id="rlPt" inputmode="numeric" value="' + (P.ubah || P.rka ? rp(q.tpp) : '') + '"></label><button id="rlSimpan"' + (bisa ? '' : ' disabled') + '>Simpan pagu</button></div><small>Tanpa iuran BPJS, JKK, dan JKM. Pagu di menu Anggaran Gaji tidak ikut berubah.</small></div></div>';
      ['rlPg', 'rlPt'].forEach(function (id) { $(id).oninput = function () { var v = this.value.replace(/\D/g, ''); this.value = v ? rp(Number(v)) : ''; }; });
      var simpanPagu = function (d) { return jalan('Menyimpan…', api('setAnggaran', { tahun:t, jenis:'PAGUUBAH', skpd:sk, data:d }).then(muatData)).then(function () { if (isAdmin()) semua(); rinci(sk); }).catch(function () {}); };
      $('rlUbah').onchange = function () { var ck = this; if (ck.checked) { $('rlBox').style.display = ''; return; }
        if (!P.ubah) { $('rlBox').style.display = 'none'; return; }
        if (!confirm('Hapus pagu perubahan ' + sk + ' dan kembali ke pagu di menu Anggaran Gaji?')) { ck.checked = true; return; } simpanPagu({}); };
      $('rlSimpan').onclick = function () { var g = $('rlPg').value.replace(/\D/g, ''), p = $('rlPt').value.replace(/\D/g, ''); if (!g || !p) return alert('Isi pagu gaji dan pagu TPP.'); simpanPagu({ gaji:Number(g), tpp:Number(p) }); };
    }
  }

  /* ---------- LAPORAN TPP (khusus BPKAD): gabungan, Data TPP, pencocokan gaji SIPD, format upload ---------- */
  function vLaporan() {
    $('aksiHal').innerHTML = '<button class="ke2 kecil" id="lapTab">Buka di tab baru</button>';
    $('lapTab').onclick = function () { window.open('laporan-tpp.html?v=5.1&tahun=' + S.tahun, '_blank'); };
    $('isi').innerHTML = '<iframe id="lapFrame" src="laporan-tpp.html?v=5.1&tahun=' + S.tahun + '" title="Laporan TPP" style="width:100%;height:calc(100vh - 130px);min-height:600px;border:0;background:transparent;display:block" onload="sipatuhPasTinggi(this)"></iframe>';
  }

  /* ---------- BPJS 4% (khusus BPKAD, permintaan Vard 27 Des 2026) ----------
     Tagihan iuran BPJS Kesehatan 4% bagian pemda = 4 x iuran 1% pegawai atas TPP (data TPP SIPATUH) dan gaji terusan/susulan/rapel (IWP 1% SIMGAJI).
     Gaji induk tidak dibayar dari sini. File setoran dari BPJS (pilihan) dipakai untuk cek silang.
     Status disimpan sebagai file JSON di folder laporan Drive (jenis BPJS4, kunci DATA, bulan 1) – tanpa ganti Code.gs. */
  var URL_BPJS4 = 'bpjs4.js?v=5.1';
  function b64Teks(s) { return btoa(unescape(encodeURIComponent(s))); }
  function teksB64(s) { return decodeURIComponent(escape(atob(s))); }
  function muatStatusB4(t) {
    return api('getLaporan', { tahun:t, bulan:1, jenis:'BPJS4', kunci:'DATA' }).then(function (j) { var o = JSON.parse(teksB64(j.data)); o.bulan = o.bulan || {}; o.kunci = o.kunci || {}; o.riwayat = o.riwayat || []; o.usulan = o.usulan || []; o.alasan = o.alasan || {}; o.jawab = o.jawab || {}; o.ntpn = o.ntpn || {}; return o; },
      function (e) { if (/tidak ditemukan/i.test(e.message)) return { bulan:{ PNS:[], PPPK:[] }, kunci:{}, riwayat:[], usulan:[], alasan:{}, jawab:{}, ntpn:{} }; throw e; });
  }
  function simpanStatusB4(t, st) { return api('simpanLaporan', { tahun:t, bulan:1, jenis:'BPJS4', kunci:'DATA', nama:'status_bpjs4_' + t + '.json', data:b64Teks(JSON.stringify(st)) }); }

  /* Menu BPJS: dua bagian (permintaan Vard 27 Des 2026): Laporan TPP untuk BPJS (laporan-tpp.html?bagian=bpjs) dan Tagihan 4%. */
  /* Akun BPJS: daftar file yang dibagikan admin, terbaru di atas. */
  function vBagi() {
    $('isi').innerHTML = '<div class="kartu"><h2>Data dari BPKAD Kabupaten Hulu Sungai Utara</h2><div class="info">Laporan BPJS TPP serta data gaji PNS dan P3K tiap bulan. Klik <b>Unduh</b>. File berisi data pribadi pegawai, mohon dijaga kerahasiaannya.</div><div id="bgIsi">Memuat…</div></div>';
    api('listBagi').then(function (j) {
      if (!j.rows.length) return pesan($('bgIsi'), 'info', 'Belum ada data yang dibagikan BPKAD.');
      $('bgIsi').innerHTML = j.rows.map(function (p, i) {
        return '<h3 style="margin:18px 0 6px">' + esc(p.label) + '</h3><div class="tabel"><table><thead><tr><th>Data</th><th>Nama file</th><th>Dibagikan</th><th></th></tr></thead><tbody>' +
          p.files.map(function (f, k) { return '<tr><td><b>' + esc(f.label) + '</b></td><td>' + esc(f.nama) + '</td><td>' + esc(f.waktu) + '</td><td><button class="kecil bgUnduh" data-i="' + i + '" data-k="' + k + '">Unduh</button></td></tr>'; }).join('') + '</tbody></table></div>'; }).join('');
      $('bgIsi').querySelectorAll('.bgUnduh').forEach(function (b) { b.onclick = function () {
        var p = j.rows[Number(b.dataset.i)], f = p.files[Number(b.dataset.k)];
        jalan('Mengambil ' + f.nama + '…', api('getBagi', { tahun:p.tahun, bulan:p.bulan, jenis:p.jenis, kunci:f.kunci })).then(function (h) {
          simpanBlob(new Blob([dariBase64(h.data)], { type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), h.nama); }); }; });
    }).catch(function (e) { pesan($('bgIsi'), 'galat', esc(e.message)); });
  }
  function vBpjs() {
    var B = [['lap', 'Laporan TPP untuk BPJS', 'Daftar iuran 1% pegawai atas TPP, dikirim ke BPJS'], ['b4', 'Tagihan 4%', 'Iuran bagian pemda yang harus dibayar']];
    $('isi').innerHTML = '<div class="bpjsTab">' + B.map(function (x) { return '<button type="button" data-b="' + x[0] + '"><b>' + x[1] + '</b><span>' + x[2] + '</span></button>'; }).join('') + '</div><div id="bpjsIsi"></div>';
    function buka(k) {
      S.bpjsBagian = k;
      document.querySelectorAll('.bpjsTab button').forEach(function (b) { b.classList.toggle('aktif', b.dataset.b === k); });
      if (k === 'b4') return vBpjs4();
      $('bpjsIsi').innerHTML = '<iframe src="laporan-tpp.html?v=5.1&bagian=bpjs&tahun=' + S.tahun + '" title="Laporan TPP untuk BPJS" style="width:100%;height:calc(100vh - 220px);min-height:600px;border:0;background:transparent;display:block" onload="sipatuhPasTinggi(this)"></iframe>';
    }
    document.querySelectorAll('.bpjsTab button').forEach(function (b) { b.onclick = function () { buka(b.dataset.b); }; });
    buka(S.bpjsBagian || 'lap');
  }

  function vBpjs4() {
    var t = Number(S.tahun), ST = null, HASIL = null, B4 = null, petaSat = {}, kunciBln = true;   // centang manual terkunci supaya tidak terklik tanpa sengaja
    var NB = function (m) { return BULAN[m] ? BULAN[m].charAt(0) + BULAN[m].slice(1).toLowerCase() : ''; };
    $('bpjsIsi').innerHTML =
      '<div class="kartu"><h2>Tagihan iuran BPJS Kesehatan 4% (bagian pemda) ' + t + '</h2>' +
      '<div class="info">Dihitung langsung dari data SIPATUH: <b>iuran 1% atas TPP</b> (data TPP tiap SKPD; TPP bulan N disetor bulan N+1, TPP Desember di Desember) dan <b>IWP 1% gaji terusan, susulan, rapel</b> (file SIMGAJI), lalu dikali 4. Gaji induk tidak termasuk. ' +
      'Bulan yang sudah dibayar tidak dihitung lagi. File setoran dari BPJS <b>boleh kosong</b>. Kalau dipilih (PNS dan PPPK sekaligus), tiap SKPD dicek, dan <b>Excel untuk BPJS</b> lengkap dengan NTPN dan koreksinya bisa langsung diunduh.</div>' +
      '<div class="baris"><label>File setoran 1% dari BPJS (pilihan, Excel) <input type="file" id="b4File" accept=".xlsx,.xls" multiple></label><button id="b4Hitung">Hitung tagihan</button></div>' +
      '<div id="b4Hasil"></div></div>' +
      '<div class="kartu"><h2>Usulan yang pernah dibuat</h2><div id="b4Usulan">Memuat…</div></div>' +
      '<div class="kartu"><h2>Bulan yang 4%-nya sudah dibayar</h2><div class="info">Bulan yang dibayar lewat tombol <b>Sudah dibayar</b> tercentang sendiri di sini. Centangnya dikunci supaya tidak terklik tanpa sengaja.</div><div id="b4Bulan">Memuat…</div></div>' +
      '<div class="kartu"><h2>Riwayat pembayaran 4%</h2><div id="b4Riwayat">Memuat…</div></div>';
    /* Bulan yang dibayar lewat menu ini, diturunkan dari riwayat (bukan disimpan sebagai centang): iuran yang datanya baru masuk belakangan tetap muncul sebagai tagihan. */
    function bulanRiwayat() { var o = {}; (ST.riwayat || []).forEach(function (h) { h.items.forEach(function (x) { var k = x.asn + '|' + x.bulan; if (!o[k]) o[k] = 'sebagian'; }); (h.lunas || []).forEach(function (k) { o[k] = 'lunas'; }); }); return o; }
    function tglKini() { var d = new Date(); return ('0' + d.getDate()).slice(-2) + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + d.getFullYear(); }
    function ringkasB4(x) { return { kunci:x.kunci, asn:x.asn, bulan:x.bulan, jenis:x.jenis, tppBulan:x.tppBulan, skpd:x.skpd, nilai:x.nilai, n:x.n, status:x.status || '', setoran:x.setoran || 0, sebagian:x.sebagian ? 1 : 0 }; }
    /* Iuran yang disetor sebagian punya kunci "<kunci>#<rupiah>". */
    function dasarB4(k) { var i = k.lastIndexOf('#'); return i > 0 ? k.slice(0, i) : k; }
    function pernahSebagian(k) { return Object.keys(ST.kunci).reduce(function (s, z) { return z !== k && dasarB4(z) === k ? s + (parseInt(z.slice(k.length + 1), 10) || 0) : s; }, 0); }
    function sudahB4(k) { return ST.kunci[k] || ST.kunci[dasarB4(k)]; }
    function uraianB4(d) { var bl = {}; d.forEach(function (x) { bl[x.asn + ' ' + NB(x.bulan).slice(0, 3)] = 1; }); return Object.keys(bl).join(', '); }
    /* Kelompok ASN|bulan yang seluruh sisa tagihannya ikut dipilih. */
    function lunasB4(d, semua) { var ada = {}, sisa = {}; d.forEach(function (x) { ada[x.kunci] = 1; }); semua.forEach(function (x) { if (!ada[x.kunci]) sisa[x.asn + '|' + x.bulan] = 1; });
      return Object.keys(d.reduce(function (o, x) { o[x.asn + '|' + x.bulan] = 1; return o; }, {})).filter(function (k) { return !sisa[k]; }); }
    var alasanB4 = {}; // alasan yang sedang tampil di layar (termasuk yang baru diketik)
    function simpanAlasanB4() { var lama = salinST(); ST.alasan = JSON.parse(JSON.stringify(alasanB4)); return simpanB4(lama); }
    function alasanBerubah() { return JSON.stringify(ST.alasan || {}) !== JSON.stringify(alasanB4); }
    function salinST() { return JSON.parse(JSON.stringify(ST)); }
    function simpanB4(lama) { return jalan('Menyimpan…', simpanStatusB4(t, ST).catch(function (e) { ST = lama; gambarStatus(); throw e; })); }
    /* Usulan tercatat otomatis saat Excel-nya diunduh; usulan dengan isi yang sama tidak dicatat dua kali. */
    function catatUsulan(d, semua) {
      var sidik = function (a) { return a.map(function (x) { return x.kunci + '=' + x.nilai; }).sort().join(';'); }, s = sidik(d), lama = salinST();
      ST.usulan = ST.usulan.filter(function (u) { return sidik(u.items) !== s; });
      ST.usulan.push({ tgl:tglKini(), nilai:d.reduce(function (a, x) { return a + x.nilai; }, 0), uraian:uraianB4(d), lunas:lunasB4(d, semua), items:d.map(ringkasB4) });
      return simpanB4(lama).then(function () { gambarStatus(); }, function () { alert('Excel terunduh, tetapi usulannya belum tercatat di daftar. Klik Unduh sekali lagi.'); });
    }
    /* Satu pintu untuk menandai dibayar, dari tabel tagihan maupun dari daftar usulan. */
    function tandaiB4(d, lunas) {
      var baru = d.filter(function (x) { return !sudahB4(x.kunci); }), dobel = d.length - baru.length;
      // usulan lama berisi nilai penuh, padahal sebagian sudah dibayar: yang dicatat hanya sisanya
      baru = baru.map(function (x) { var l = x.sebagian ? 0 : pernahSebagian(x.kunci); if (!l) return x; var y = ringkasB4(x); y.nilai = x.nilai - l; y.sebagian = 1; return y; }).filter(function (x) { return x.nilai > 0; });
      if (!baru.length) return alert('Semua isinya sudah ditandai dibayar sebelumnya.');
      var tot = baru.reduce(function (a, x) { return a + x.nilai; }, 0), lama = salinST();
      var cat = prompt('Tandai sudah dibayar: ' + uraianB4(baru) + '\nIuran 4% = Rp ' + rp(tot * 4) + (dobel ? '\n(' + dobel + ' baris dilewati karena sudah dibayar sebelumnya)' : '') + '\n\nCatatan (mis. nomor SP2D / tanggal bayar), boleh kosong:', '');
      if (cat === null) return;
      var tgl = tglKini(); baru.forEach(function (x) { ST.kunci[x.kunci] = tgl; });
      ST.riwayat.push({ tgl:tgl, catatan:cat, nilai:tot, uraian:uraianB4(baru), lunas:lunas || [], items:baru.map(ringkasB4) });
      simpanB4(lama).then(function () { gambarStatus(); if (HASIL) $('b4Hitung').click(); alert('Tersimpan. Bulannya sudah tercentang sendiri dan tidak akan ditagih lagi. File Excel-nya ada di Riwayat pembayaran.'); }, function () {});
    }
    function gambarUsulan() {
      var U = ST.usulan, kini = null; if (HASIL) { kini = {}; HASIL.items.forEach(function (x) { var k = dasarB4(x.kunci); kini[k] = (kini[k] || 0) + x.nilai; }); }
      $('b4Usulan').innerHTML = !U.length ? '<div class="info">Belum ada. Setiap kali Anda mengunduh Excel tagihan, usulannya tercatat di sini.</div>' :
        '<div class="info">Setelah dibayar, cukup klik <b>Sudah dibayar</b>. Semua bulan di usulan itu tertandai sendiri.</div><div class="tabel"><table><thead><tr><th>Tanggal dibuat</th><th>Isi</th><th>Iuran 1%</th><th>Iuran 4%</th><th>Status</th><th></th></tr></thead><tbody>' +
        U.map(function (u, i) {
          var by = u.items.filter(function (x) { return sudahB4(x.kunci); }), lunas = by.length === u.items.length;
          var ubah = kini ? u.items.filter(function (x) { return !sudahB4(x.kunci) && !x.sebagian && kini[x.kunci] !== x.nilai; }).length : 0;
          var st = lunas ? '<span class="ok">✓ sudah dibayar ' + esc(sudahB4(u.items[0].kunci)) + '</span>' : by.length ? '<span class="waspada">sebagian sudah dibayar</span>' : '<span class="waspada">belum dibayar</span>';
          if (ubah) st += '<br><span class="buruk">⚠ ' + ubah + ' baris berbeda dengan data sekarang, buat usulan baru</span>';
          return '<tr><td>' + esc(u.tgl) + '</td><td>' + esc(u.uraian) + '</td><td class="n">' + rp(u.nilai) + '</td><td class="n"><b>' + rp(u.nilai * 4) + '</b></td><td>' + st + '</td><td style="white-space:nowrap">' +
            (lunas ? '' : '<button class="kecil b4UBayar" data-i="' + i + '">Sudah dibayar</button> ') + '<button class="ke2 kecil b4UUnduh" data-i="' + i + '">Unduh ulang</button> <button class="ke2 kecil b4UHapus" data-i="' + i + '">Hapus</button></td></tr>'; }).reverse().join('') + '</tbody></table></div>';
      document.querySelectorAll('.b4UBayar').forEach(function (b) { b.onclick = function () { var u = U[Number(b.dataset.i)]; tandaiB4(u.items, u.lunas); }; });
      document.querySelectorAll('.b4UUnduh').forEach(function (b) { b.onclick = function () { var u = U[Number(b.dataset.i)]; unduhTagihanB4(u.items, null, 'Usulan ' + u.tgl, null); }; });
      document.querySelectorAll('.b4UHapus').forEach(function (b) { b.onclick = function () { var i = Number(b.dataset.i), lama = salinST();
        if (!confirm('Hapus usulan tanggal ' + U[i].tgl + ' (4% Rp ' + rp(U[i].nilai * 4) + ') dari daftar?\nTagihan dan riwayat pembayaran tidak berubah.')) return;
        U.splice(i, 1); simpanB4(lama).then(gambarStatus, function () {}); }; });
    }
    function gambarStatus() {
      gambarUsulan();
      var auto = bulanRiwayat();
      var baris = ['PNS', 'PPPK'].map(function (a) { var s = ST.bulan[a] || [];
        return '<tr><td><b>' + (a === 'PNS' ? 'PNS & CPNS' : 'PPPK') + '</b></td>' + [1,2,3,4,5,6,7,8,9,10,11,12].map(function (m) {
          var au = s.indexOf(m) < 0 ? auto[a + '|' + m] : '';
          return '<td style="text-align:center"><label' + (au ? ' title="Dari Riwayat pembayaran"' : '') + ' style="display:flex;flex-direction:column;align-items:center;gap:4px;font-size:11px;text-transform:none;letter-spacing:0"><input type="checkbox" class="b4Bln" data-a="' + a + '" data-m="' + m + '"' + (s.indexOf(m) >= 0 ? ' checked' : au ? (au === 'lunas' ? ' checked' : '') : '') + (au || kunciBln ? ' disabled' : '') + '>' + NB(m).slice(0, 3) + (au === 'sebagian' ? '<small>sebagian</small>' : '') + '</label></td>'; }).join('') + '</tr>'; }).join('');
      $('b4Bulan').innerHTML = '<div class="tabel"><table><tbody>' + baris + '</tbody></table></div><div style="margin-top:12px">' + (kunciBln ? '<button id="b4Buka" class="ke2 kecil">Buka kunci centang manual</button>' : '<button id="b4SimpanBln">Simpan bulan yang sudah dibayar</button> <button id="b4Kunci" class="ke2">Batal, kunci lagi</button>') + '</div>';
      if (kunciBln) $('b4Buka').onclick = function () { if (!confirm('Buka kunci centang manual?\n\nHanya untuk bulan yang dibayar di luar menu ini. Bulan yang dicentang manual tidak ditagih lagi. Untuk usulan yang ada di daftar, cukup klik Sudah dibayar.')) return; kunciBln = false; gambarStatus(); };
      else { $('b4Kunci').onclick = function () { kunciBln = true; gambarStatus(); };
      $('b4SimpanBln').onclick = function () {
        var b = { PNS:[], PPPK:[] }; document.querySelectorAll('.b4Bln').forEach(function (c) { if (c.checked && !c.disabled) b[c.dataset.a].push(Number(c.dataset.m)); });
        var lama = salinST(); ST.bulan = b; simpanB4(lama).then(function () { kunciBln = true; gambarStatus(); alert('Tersimpan. Klik Hitung tagihan untuk memperbarui.'); }, function () {});
      }; }
      var R = ST.riwayat || [];
      $('b4Riwayat').innerHTML = !R.length ? '<div class="info">Belum ada pembayaran yang ditandai lewat menu ini.</div>' :
        '<div class="tabel"><table><thead><tr><th>Tanggal tandai</th><th>Catatan</th><th>Isi</th><th>Iuran 1%</th><th>Iuran 4%</th><th></th></tr></thead><tbody>' +
        R.map(function (r, i) { return '<tr><td>' + esc(r.tgl) + '</td><td>' + esc(r.catatan || '') + '</td><td>' + esc(r.uraian || '') + '</td><td class="n">' + rp(r.nilai) + '</td><td class="n"><b>' + rp(r.nilai * 4) + '</b></td>' +
          '<td style="white-space:nowrap"><button class="ke2 kecil b4Ulang" data-i="' + i + '">Unduh ulang</button> <button class="ke2 kecil b4Batal" data-i="' + i + '">Batalkan</button></td></tr>'; }).reverse().join('') + '</tbody></table></div>';
      document.querySelectorAll('.b4Ulang').forEach(function (b) { b.onclick = function () { var r = R[Number(b.dataset.i)]; unduhTagihanB4(r.items, null, 'Pembayaran ' + r.tgl + (r.catatan ? ' – ' + r.catatan : ''), r.tgl); }; });
      document.querySelectorAll('.b4Batal').forEach(function (b) { b.onclick = function () { var i = Number(b.dataset.i), r = R[i];
        if (!confirm('Batalkan tanda "sudah dibayar" tanggal ' + r.tgl + ' (4% Rp ' + rp(r.nilai * 4) + ')?\nBaris-baris itu akan muncul lagi sebagai belum dibayar.')) return;
        r.items.forEach(function (x) { delete ST.kunci[x.kunci]; }); R.splice(i, 1);
        jalan('Menyimpan…', simpanStatusB4(t, ST)).then(function () { gambarStatus(); if (HASIL) $('b4Hitung').click(); }); }; });
    }
    Promise.all([muatSkrip(URL_BPJS4, 'Bpjs4'), muatStatusB4(t), api('getMap').catch(function () { return { map:[] }; })]).then(function (x) {
      B4 = x[0]; ST = x[1]; (x[2].map || []).forEach(function (r) { petaSat[normalTeks(r[0])] = String(r[1]); }); gambarStatus();
    }).catch(function (e) { pesan($('b4Bulan'), 'galat', esc(e.message)); });

    $('b4Hitung').onclick = function () {
      if (!B4 || !ST) return alert('Tunggu sebentar, data belum termuat.');
      var lunasSemua = function (bb) { return (ST.bulan.PNS || []).indexOf(bb) >= 0 && (ST.bulan.PPPK || []).indexOf(bb) >= 0; };
      var blnTpp = [], blnGaji = [];
      for (var b = 1; b <= 12; b++) { if (!lunasSemua(b === 12 ? 12 : b + 1)) blnTpp.push(b); if (!lunasSemua(b)) blnGaji.push(b); }
      var files = Array.from($('b4File').files || []);
      var janji = [];
      blnTpp.forEach(function (b) { janji.push(api('getTpp', { tahun:t, bulan:b, jenis:'TPP' }).then(function (j) { return ['T', b, j.rows || []]; })); });
      blnGaji.forEach(function (m) { ['TERUSAN', 'SUSULAN', 'RAPEL'].forEach(function (jn) { janji.push(api('getRekapGaji', { tahun:t, bulan:m, jenis:jn, dibayar:true }).then(function (j) { return ['G', m, jn, j.rows || []]; })); }); });
      janji.push(ambilTakBayar(t).then(function (l) { return ['B', l]; }, function () { return ['B', []]; }));   // Code.gs lama: belum ada tanda
      files.forEach(function (f) { janji.push(bacaFile(f).then(function (wb) { return ['F', f.name, wb.SheetNames.map(function (n) { return { nama:f.name + ' › ' + n, baris:barisSheet(wb.Sheets[n]) }; })]; })); });
      jalan('Mengambil data TPP & gaji ' + t + '…', Promise.all(janji)).then(function (res) {
        var tpp = {}, gaji = {}, sheets = [], batal = {};
        res.forEach(function (r) { if (r[0] === 'T' && r[2].length) tpp[r[1]] = r[2]; else if (r[0] === 'G' && r[3].length) { gaji[r[1]] = gaji[r[1]] || {}; gaji[r[1]][r[2]] = r[3]; } else if (r[0] === 'F') sheets = sheets.concat(r[2]);
          else if (r[0] === 'B') r[1].forEach(function (x) { if (!x.tidak || !x.iwp || !/^(TERUSAN|SUSULAN|RAPEL)$/.test(x.jenis)) return; var a = x.asn === 'P3K' || x.asn === 'PPPK' ? 'PPPK' : 'PNS'; if (lunasBulan(a, x.bulan)) return;
            var k = [a, x.bulan, x.jenis, 0, x.skpd].join('|'), o = batal[k] = batal[k] || { kunci:'BATAL|' + k, asn:a, bulan:x.bulan, jenis:x.jenis, tppBulan:0, skpd:x.skpd, nilai:0, n:0, status:'BELUM SETOR', batal:true, daftar:[], ntpn:[], alasan:[] }; o.nilai += x.iwp; o.n++; if (x.alasan && o.alasan.indexOf(x.alasan) < 0) o.alasan.push(x.alasan); }); });
        var satkerKe = function (s) { return petaSat[normalTeks(s)] || B4.skpdDari(s, '') || s; };
        var items = B4.tagihan(tpp, gaji, satkerKe), file = null, cs = null;
        if (sheets.length) { file = B4.bacaSetoran(sheets); if (!file.rows.length) return pesan($('b4Hasil'), 'galat', 'File BPJS tidak terbaca: tidak ada judul kolom <b>NTPN</b> dan <b>Nilai</b>. Pilih file setoran 1% dari BPJS (kolom Tanggal Bayar, NTPN, Akun, Nama Penyetor, Nilai, Keterangan).');
          file.rows = file.rows.filter(function (o) { return o.tahun === t; }); cs = B4.cekSilang(items, file.rows, pasanganNtpn()); cs.lebih = cs.lebih.filter(function (o) { return !lunasBulan(o.asn, o.bulan); }); }
        items = B4.pecahSebagian(items, ST.kunci);
        // setoran yang hanya ada di BPJS (bukan gaji induk) ikut bisa dibayar, mis. gaji terusan yang datanya berupa PDF
        var tambahan = cs ? cs.lebih.map(function (o) { return { kunci:'BPJS|' + o.kunci, asn:o.asn, bulan:o.bulan, jenis:o.jenis === 'KEKURANGAN TPP' ? 'KEKURANGAN TPP' : o.jenis, tppBulan:0, skpd:o.skpd || o.penyetor, nilai:o.nilai, setoran:o.nilai, n:0, status:'HANYA DI BPJS', pilah:o.pilah || !file.adaPilah, daftar:[o], ntpn:[o.ntpn || '(tanpa NTPN)'], ket:o.ket }; }) : [];
        var semua = items.concat(tambahan), belum = B4.belumDibayar(semua, ST);
        // Jaga dobel bayar: iuran yang dulu dibayar dari daftar BPJS bisa muncul lagi dari data SIPATUH (atau sebaliknya) dengan kunci berbeda.
        var kel = function (x) { return x.asn + '|' + x.bulan + '|' + x.skpd + '|' + (/TPP/.test(x.jenis) ? 'T' : 'G'); }, dariB = function (x) { return /^BPJS\|/.test(x.kunci); }, sudahKel = {};
        (ST.riwayat || []).forEach(function (h) { h.items.forEach(function (x) { sudahKel[kel(x) + (dariB(x) ? '|B' : '|S')] = h.tgl; }); });
        belum.forEach(function (x) { var tg = sudahKel[kel(x) + (dariB(x) ? '|S' : '|B')]; if (tg) x.mungkinSudah = tg; });
        HASIL = { batal:Object.keys(batal).map(function (k) { return batal[k]; }), items:belum, cs:cs, file:file, adaGaji:Object.keys(gaji).length, bulanTpp:Object.keys(tpp).map(Number) };
        if (!alasanBerubah() || !Object.keys(alasanB4).length) alasanB4 = JSON.parse(JSON.stringify(ST.alasan || {}));
        gambarHasil(); gambarUsulan();
      });
    };

    /* Bulan bayar yang 4%-nya sudah beres, dari centang bulan atau riwayat. */
    function lunasBulan(asn, m) { return (ST.bulan[asn] || []).indexOf(m) >= 0 || bulanRiwayat()[asn + '|' + m] === 'lunas'; }
    function namaTpp(o) { var s = B4.bulanDisebut(o.ket); return (B4.LABEL[o.jenis] || o.jenis) + (/TPP/.test(o.jenis) && s.length ? ' ' + s.filter(function (m, i) { return s.indexOf(m) === i; }).map(NB).join(' & ') : ''); }
    /* Beda antara daftar pilahan BPJS (sheet berkolom NILAI 4%) dan daftar setoran yang ditagih menurut SIPATUH. */
    function koreksiB4(d) {
      var ikut = {}, keluar = [], tambah = []; d.forEach(function (x) { (x.daftar || []).forEach(function (o) { ikut[o.kunci] = 1; if (!o.pilah) tambah.push({ o:o, sebab:namaSetor(x, o) + ', sudah disetor tetapi terlewat dari sheet BPKAD' }); }); });
      HASIL.file.rows.forEach(function (o) { if (!o.pilah || ikut[o.kunci]) return;
        keluar.push({ o:o, sebab:namaTpp(o) + (sudahB4(o.cocokKe || '-') || lunasBulan(o.asn, o.bulan) ? ', iuran 4% sudah dibayar sebelumnya' : o.cocokKe ? ', tidak termasuk tagihan ini' : ', tidak ada di data BPKAD') }); });
      return { keluar:keluar, tambah:tambah };
    }
    /* Setoran tambahan untuk TPP yang kurang disebut menurut bulan di keterangannya. */
    function namaSetor(x, o) { var s = B4.bulanDisebut(o.ket); return x.jenis === 'TPP' && o.nilai !== x.nilai && B4.jenisDari(o.ket) === 'KEKURANGAN TPP' ? 'Kekurangan TPP ' + NB(s[0] || x.tppBulan) : namaItem(x); }
    function namaItem(x) { return (B4.LABEL[x.jenis] || x.jenis) + (x.tppBulan ? ' ' + NB(x.tppBulan) : ''); }
    /* Yang boleh masuk Excel: ada setorannya, atau belum disetor tetapi dicentang (berkas sudah masuk, NTPN menyusul). */
    function siapB4(d) { return d.filter(function (x) { return x.status === 'BELUM SETOR' || (x.status === 'BEDA' && /^[BS]$/.test(jawabB4(x) || '')) || adaSetoran([x]).length; }); }
    function adaSetoran(d) { return d.filter(function (x) { return (x.daftar || []).length && (x.status === 'COCOK' || x.status === 'HANYA DI BPJS'); }); }

    function nSk(g) { var o = {}; g.items.forEach(function (x) { o[x.skpd] = 1; }); return Object.keys(o).length; }
    function bawaan(x) { var j = jawabB4(x); return j === null ? x.status !== 'HANYA DI BPJS' && !(x.status === 'BELUM SETOR' && ST.jawab[idC(x)] === 'T') : j !== '' && j !== 'T'; }
    var TANDA = { COCOK:['ok', '✓ cocok'], BEDA:['buruk', '⚠ beda nilai'], 'BELUM SETOR':['buruk', '⚠ belum setor'], 'HANYA DI BPJS':['waspada', 'hanya di BPJS'], '':['tidak', '–'] };
    function tanda(s) { var x = TANDA[s] || TANDA['']; return '<span class="' + x[0] + '">' + x[1] + '</span>'; }
    function gambarHasil() {
      var H = HASIL, el = $('b4Hasil');
      if (!H.items.length) return pesan(el, 'info', 'Tidak ada tagihan 4% yang belum dibayar untuk tahun ' + t + (H.bulanTpp.length ? '.' : ' (data TPP belum ada).'));
      H.items.forEach(pakaiJawab); var grup = B4.rekap(H.items), pilih = H.pilih = H.pilih || {}; H.items.forEach(function (x) { if (!(x.kunci in pilih)) pilih[x.kunci] = bawaan(x); });
      var tanya = H.cs || H.items.some(function (x) { return x.mungkinSudah; }) ? H.items.map(function (x) { return { x:x, q:tanyaB4(x) }; }).filter(function (y) { return y.q; }) : [], belumJawab = tanya.filter(function (y) { return !ST.jawab[y.q.id]; });
      var hit = function (s) { return H.items.filter(function (x) { return x.status === s; }).length; };
      var ringkas = '<div class="ringkas"><div>Belum dibayar (1%)<b>' + rp(H.items.reduce(function (a, x) { return a + x.nilai; }, 0)) + '</b></div><div>Tagihan 4%<b>' + rp(H.items.reduce(function (a, x) { return a + x.nilai * 4; }, 0)) + '</b></div><div>Dipilih (4%)<b id="b4Pilih">0</b><small id="b4PilihN"></small></div>' +
        (H.cs ? '<div>Cek silang BPJS<b>' + hit('COCOK') + ' cocok</b><small>' + hit('BELUM SETOR') + ' belum setor · ' + hit('BEDA') + ' beda · ' + hit('HANYA DI BPJS') + ' hanya di BPJS</small></div>' : '<div>Cek silang BPJS<b>–</b><small>file BPJS tidak dipilih</small></div>') + '</div>';
      var catatan = (!H.cs ? '<div class="info">Tanpa file BPJS, tagihan dihitung dari data SIPATUH saja. Sebelum membayar, sebaiknya pilih file setoran dari BPJS agar SKPD yang <b>belum setor 1%</b> ketahuan.</div>' : H.file.adaPilah ? '<div id="b4Banding"></div>' : '') +
        (!H.adaGaji ? '<div class="peringatan">Data gaji terusan/susulan/rapel (file SIMGAJI) tidak ditemukan untuk bulan yang belum dibayar' + (H.cs ? '; setoran gaji terusan dll. diambil dari file BPJS (status "hanya di BPJS").' : '. Pilih file setoran BPJS agar setoran gaji terusan dll. ikut terhitung.') + '</div>' : '');
      var tabel = '<div class="tabel" style="max-height:none"><table><thead><tr><th style="width:34px"></th><th>ASN</th><th>Bulan bayar</th><th>Uraian</th><th>SKPD</th><th>Iuran 1%</th><th>Iuran 4%</th>' + (H.cs ? '<th>Cek BPJS</th>' : '') + '</tr></thead><tbody>' +
        grup.map(function (g, gi) {
          var masalah = g.items.filter(function (x) { return x.status === 'BELUM SETOR' || x.status === 'BEDA'; }).length;
          return '<tr class="b4G" data-g="' + gi + '" style="background:#f4f8f6;font-weight:700"><td><input type="checkbox" class="b4CekG" data-g="' + gi + '"></td><td>' + (g.asn === 'PNS' ? 'PNS & CPNS' : 'PPPK') + '</td><td>' + NB(g.bulan) + ' ' + t + '</td><td>' + esc(g.uraian) +
            ' <a href="#" class="b4Rinci" data-g="' + gi + '" style="font-weight:400;font-size:12px">rincian ▾</a></td><td class="n">' + nSk(g) + '</td><td class="n">' + rp(g.nilai) + '</td><td class="n">' + rp(g.empat) + '</td>' +
            (H.cs ? '<td>' + (masalah ? '<span class="buruk">⚠ ' + masalah + ' perlu dicek</span>' : g.items.every(function (x) { return x.status === 'COCOK'; }) ? '<span class="ok">✓ semua cocok</span>' : g.items.every(function (x) { return !x.status; }) ? '<span class="tidak">bulan ini tidak ada di file</span>' : g.items.every(function (x) { return x.status === 'HANYA DI BPJS'; }) ? '<span class="waspada">hanya di BPJS</span>' : '<span class="waspada">lihat rincian</span>') + '</td>' : '') + '</tr>' +
            g.items.map(function (x) { return '<tr class="b4I sembunyi" data-g="' + gi + '"><td style="padding-left:18px"><input type="checkbox" class="b4CekI" data-k="' + esc(x.kunci) + '" data-g="' + gi + '"></td><td colspan="3" style="color:var(--abu);font-size:12.5px">' + esc(B4.LABEL[x.jenis] || x.jenis) + (x.tppBulan ? ' ' + NB(x.tppBulan) : '') + (x.n ? ' · ' + x.n + ' pegawai' : '') + (x.ket ? ' · ' + esc(x.ket.slice(0, 70)) : '') + (x.mungkinSudah ? ' <span class="buruk">⚠ mungkin sudah dibayar ' + esc(x.mungkinSudah) + ', cek riwayat</span>' : '') + '</td>' +
              '<td>' + esc(x.skpd) + '</td><td class="n">' + rp(x.nilai) + (H.cs && x.status === 'BEDA' ? '<br><small>BPJS: ' + rp(x.setoran) + '</small>' : '') + '</td><td class="n">' + rp(x.nilai * 4) + '</td>' + (H.cs ? '<td>' + tanda(x.status) + '</td>' : '') + '</tr>'; }).join('');
        }).join('') + '</tbody></table></div>';
      var cek = '';
      if (H.cs) {
        var bel = H.items.filter(function (x) { return x.status === 'BELUM SETOR'; }), bed = H.items.filter(function (x) { return x.status === 'BEDA'; });
        cek = '<h3 style="margin-top:22px">Perlu dicek</h3>' +
          (bel.length ? '<details open><summary><b>' + bel.length + ' ada di data SIPATUH, tidak ada setorannya di BPJS</b> (SKPD belum setor 1% atau belum tercatat)</summary>' + tabelB4(bel) + '</details>' : '<div class="info">✓ Semua iuran di data SIPATUH ada setorannya di BPJS (untuk bulan yang ada di file).</div>') +
          (bed.length ? '<details open><summary><b>' + bed.length + ' nilai setoran berbeda dengan data SIPATUH</b></summary>' + tabelB4(bed) + '</details>' : '') +
          (H.cs.lebih.length ? '<details><summary><b>' + H.cs.lebih.length + ' setoran ada di BPJS, tidak ada di data SIPATUH</b> (bisa ikut dipilih di tabel atas)</summary>' + tabelSetor(H.cs.lebih) + '</details>' : '') +
          (H.cs.induk.length ? '<details><summary>' + H.cs.induk.length + ' setoran gaji induk (tidak dibayar dari menu ini, hanya info)</summary>' + tabelSetor(H.cs.induk) + '</details>' : '');
      }
      var susul = H.items.filter(function (x) { return x.status === 'BELUM SETOR' && !tanyaB4(x); });
      if ((H.batal || []).length) catatan += '<div class="info"><b>Ditandai tidak dibayarkan, jadi tidak ditagih:</b> ' + H.batal.map(function (x) { return esc(x.skpd) + ' ' + x.asn + ' ' + esc(namaItem(x)) + ' ' + NB(x.bulan) + ' (iuran 1% ' + rp(x.nilai) + ')'; }).join('; ') + '. Tandanya diatur di menu Gaji.</div>';
      if (susul.length) catatan += '<div class="info"><label style="display:block;cursor:pointer"><input type="checkbox" id="b4Susul"> <b>Ikutkan ' + susul.length + ' iuran yang ada di SIPATUH tetapi belum ada di data BPJS</b> (4% Rp ' + rp(susul.reduce(function (s, x) { return s + x.nilai * 4; }, 0)) + '). Selama NTPN-nya belum diisi, di Excel tertulis "menyusul".</label>' +
        '<details' + (susul.length <= 6 ? ' open' : '') + ' style="margin:6px 0 0 24px"><summary>Rincian, hilangkan centang yang tidak jadi dibayar</summary>' + susul.map(function (x) { return '<label style="display:block;cursor:pointer;padding:4px 0"><input type="checkbox" class="b4C" data-k="' + esc(x.kunci) + '"> ' + esc(x.skpd) + ' · ' + x.asn + ' · ' + esc(namaItem(x)) + ' · iuran 1% ' + rp(x.nilai) + '</label>' + isianNtpn(x); }).join('') + '</details></div>';
      var kotakTanya = function (y) { var j = ST.jawab[y.q.id] || ''; return '<div class="b4T" style="padding:12px 0;border-top:1px solid #e3ebe7"><b>' + esc(y.x.skpd) + '</b> · ' + (y.x.asn === 'PNS' ? 'PNS' : 'PPPK') + ' · ' + esc(y.x.status === 'HANYA DI BPJS' ? namaTpp(y.x.daftar[0]) : namaItem(y.x)) + ' · iuran 1% ' + rp(y.x.nilai) + '<div style="margin:4px 0 8px;max-width:92ch">' + esc(y.q.teks) + '</div><div class="baris" style="gap:8px">' +
        y.q.opsi.map(function (o) { return '<button class="' + (j === o[0] ? '' : 'ke2') + ' kecil b4J" aria-pressed="' + (j === o[0]) + '" data-id="' + esc(y.q.id) + '" data-k="' + esc(y.x.kunci) + '" data-j="' + o[0] + '">' + (j === o[0] ? '✓ ' : '') + o[1] + '</button>'; }).join('') + (/^(TERUSAN|SUSULAN|RAPEL)$/.test(y.x.jenis) && y.q.id.charAt(0) === 'C' ? '<button class="ke2 kecil b4Peg" data-k="' + esc(y.x.kunci) + '">Pilih pegawai yang tidak dibayarkan</button>' : '') + '</div><div class="b4PegIsi" style="margin-top:8px"></div>' + (j === 'Y' && y.x.status === 'BELUM SETOR' ? isianNtpn(y.x) : '') + '</div>'; };
      var sudahJawab = tanya.filter(function (y) { return ST.jawab[y.q.id]; }), banyak = belumJawab.filter(function (y) { return y.q.id.charAt(0) === 'E'; });
      var htmlTanya = tanya.length ? '<div id="b4Tanya" style="margin:14px 0;padding:14px 16px;border:1px solid ' + (belumJawab.length ? '#e2c36b' : '#d5dfdb') + ';border-radius:10px;background:' + (belumJawab.length ? '#fffaf0' : '#fff') + '">' + (belumJawab.length ? '<h3 style="margin:0 0 4px">' + belumJawab.length + ' hal perlu jawaban Anda</h3><div style="margin-bottom:10px">Yang lain sudah diatur otomatis. Sebelum dijawab, baris ini tidak ikut dibayar.' + (banyak.length > 2 ? ' <button class="ke2 kecil" id="b4JSemua">Bayar semua ' + banyak.length + ' yang hanya ada di BPJS</button>' : '') + '</div>' + belumJawab.map(kotakTanya).join('') : '<b>✓ Semua pertanyaan sudah dijawab</b>') +
        (sudahJawab.length ? '<details style="margin-top:10px"><summary>' + sudahJawab.length + ' sudah dijawab (klik untuk mengubah)</summary>' + sudahJawab.map(kotakTanya).join('') + '</details>' : '') + '</div>' : '';
      el.innerHTML = ringkas + catatan + htmlTanya + '<h3>Pilih yang akan dibayar</h3>' + tabel + (H.cs ? '<div id="b4Alasan"></div>' : '') +
        '<div class="baris" style="margin-top:14px">' + (H.cs ? '<button id="b4Kirim">Unduh Excel untuk BPJS (ZIP)</button><button id="b4Pdf">Unduh REKAP siap cetak (PDF)</button><button class="ke2" id="b4Unduh">Unduh arsip BPKAD, alasan lengkap (ZIP)</button>' : '<button id="b4Unduh">Unduh tagihan yang dipilih (Excel)</button>') + '<button class="ke2" id="b4Tandai">Tandai yang dipilih sudah dibayar</button></div>' + cek;
      function ikutC(l, c) { var lama = salinST(); l.forEach(function (x) { if (c) delete ST.jawab[idC(x)]; else ST.jawab[idC(x)] = 'T'; pilih[x.kunci] = c; }); segar(); simpanB4(lama).then(null, function () { l.forEach(function (x) { pilih[x.kunci] = bawaan(x); }); segar(); }); }
      if ($('b4Susul')) $('b4Susul').onchange = function () { ikutC(susul, this.checked); };
      el.querySelectorAll('.b4C').forEach(function (c) { c.onchange = function () { ikutC(susul.filter(function (x) { return x.kunci === c.dataset.k; }), c.checked); }; });
      function jawab(l) { var lama = salinST(); l.forEach(function (z) { ST.jawab[z.id] = z.j; pilih[z.k] = z.j !== 'T'; }); return simpanB4(lama).then(function () { gambarHasil(); }, function () { gambarHasil(); }); }
      var itemK = function (k) { return H.items.filter(function (x) { return x.kunci === k; })[0]; };
      el.querySelectorAll('.b4NBuka').forEach(function (c) { c.onchange = function () { c.closest('.b4N').querySelector('.baris').classList.toggle('sembunyi', !c.checked); }; });
      el.querySelectorAll('.b4NSimpan').forEach(function (b) { b.onclick = function () { var k = b.closest('.b4N'), x = itemK(b.dataset.k), n = k.querySelector('.b4NNo').value.replace(/[\s.-]/g, '').toUpperCase(), tg = k.querySelector('.b4NTgl').value, s = salahNtpn(x, n, tg, Number(k.querySelector('.b4NJml').value.replace(/,\d\d$/, '').replace(/\D/g, '')));
        if (s) return alert(s); var lama = salinST(); ST.ntpn[idC(x)] = { n:n, tgl:tg }; if (ST.jawab[idC(x)] === 'T') delete ST.jawab[idC(x)]; pilih[x.kunci] = true; simpanB4(lama).then(gambarHasil, function () { gambarHasil(); }); }; });
      el.querySelectorAll('.b4NHapus').forEach(function (b) { b.onclick = function () { var lama = salinST(); delete ST.ntpn[idC(itemK(b.dataset.k))]; simpanB4(lama).then(gambarHasil, function () { gambarHasil(); }); }; });
      if ($('b4Pdf')) $('b4Pdf').onclick = function () { if (!siapJawab()) return; var d = siapB4(dipilih()); if (!d.length) return alert('Belum ada yang dipilih.'); pdfRekapB4(d); };
      el.querySelectorAll('.b4J').forEach(function (b) { b.onclick = function () { jawab([{ id:b.dataset.id, k:b.dataset.k, j:b.dataset.j }]); }; });
      el.querySelectorAll('.b4Peg').forEach(function (b) { b.onclick = function () { var x = H.items.filter(function (y) { return y.kunci === b.dataset.k; })[0]; daftarTakBayar(b.closest('.b4T').querySelector('.b4PegIsi'), { bulan:x.bulan, jenis:x.jenis, skpd:x.skpd, asn:x.asn === 'PPPK' ? 'P3K' : '', berubah:function () { $('b4Hitung').click(); } }); }; });
      if ($('b4JSemua')) $('b4JSemua').onclick = function () { jawab(banyak.map(function (y) { return { id:y.q.id, k:y.x.kunci, j:'Y' }; })); };
      function siapJawab() { if (!belumJawab.length || confirm(belumJawab.length + ' pertanyaan belum dijawab, jadi baris itu tidak ikut dibayar.\n\nLanjut?')) return true; $('b4Tanya').scrollIntoView({ block:'center' }); return false; }
      function gambarAlasan() {
        var bag = masalahB4(siapB4(dipilih()), H.file).bag.filter(function (g) { return g[1].length; }); if (!bag.length) { $('b4Alasan').innerHTML = ''; return; }
        $('b4Alasan').innerHTML = '<h3 style="margin-top:22px">Alasan baris yang perlu dijelaskan</h3><div class="info">Alasan diisi otomatis dari data setoran. Anda bisa mengubahnya sendiri, misalnya "gangguan bank". Kalau dikosongkan, kembali ke isian otomatis. Alasan muncul di kolom ALASAN, lembar KOREKSI, pada Excel arsip BPKAD. Tidak ikut di Excel untuk BPJS.</div>' +
          bag.map(function (g) { return '<div style="margin:12px 0 4px"><b>' + g[2] + '. ' + esc(g[0]) + '</b></div><div class="tabel" style="max-height:none"><table><thead><tr><th>ASN</th><th>SKPD</th><th>Uraian</th><th>Iuran 1%</th><th>Keterangan SIPATUH</th><th>Alasan</th></tr></thead><tbody>' +
            g[1].map(function (y) { return '<tr><td>' + y.x.asn + '</td><td>' + esc(y.x.skpd) + '</td><td>' + esc(y.x.uraian || namaItem(y.x)) + '</td><td class="n">' + rp(y.bp || y.bj) + '</td><td style="white-space:normal;min-width:200px;font-size:12.5px;color:var(--abu)">' + esc(y.ket) + '</td><td><textarea class="b4Al" rows="2" maxlength="200" aria-label="Alasan" data-id="' + esc(y.id) + '" data-auto="' + esc(y.auto) + '" style="width:280px;max-width:none;resize:vertical;font:inherit;font-size:13px;line-height:1.4;padding:7px 10px;border:1px solid #d5dfdb;border-radius:8px">' + esc(alasanB4[y.id] || y.auto) + '</textarea></td></tr>'; }).join('') + '</tbody></table></div>'; }).join('') +
          '<div class="baris" style="margin-top:10px"><button class="ke2" id="b4AlSimpan">Simpan alasan</button><span id="b4AlTanda" class="tidak"></span></div>';
        var tandai = function () { $('b4AlTanda').textContent = alasanBerubah() ? 'Belum disimpan' : Object.keys(alasanB4).length ? '✓ Perubahan tersimpan' : ''; }; tandai();
        $('b4Alasan').querySelectorAll('.b4Al').forEach(function (c) { c.oninput = function () { var v = c.value.replace(/\s+/g, ' ').trim(); if (v && v !== c.dataset.auto) alasanB4[c.dataset.id] = v; else delete alasanB4[c.dataset.id]; tandai(); }; c.onblur = function () { if (!c.value.trim()) c.value = c.dataset.auto; }; });
        $('b4AlSimpan').onclick = function () { simpanAlasanB4().then(tandai, function () {}); };
      }
      function segar() {
        if ($('b4Alasan')) gambarAlasan();
        if ($('b4Susul')) { var ns = susul.filter(function (x) { return pilih[x.kunci]; }).length; $('b4Susul').checked = ns === susul.length; $('b4Susul').indeterminate = ns > 0 && ns < susul.length; }
        var tot = 0, n = 0; H.items.forEach(function (x) { if (pilih[x.kunci]) { tot += x.nilai * 4; n++; } });
        $('b4Pilih').textContent = rp(tot); $('b4PilihN').textContent = n + ' baris';
        if ($('b4Banding')) { var j0 = function (l) { return l.reduce(function (s, x) { return s + x.nilai; }, 0) * 4; }, P = H.file.rows.filter(function (o) { return o.pilah; }), d = siapB4(dipilih()), ns4 = j0(d.filter(function (x) { return x.status === 'BELUM SETOR'; })), K = d.length ? koreksiB4(d) : { keluar:[], tambah:[] }, j = function (l) { return l.reduce(function (s, x) { return s + (x.o || x).nilai; }, 0) * 4; }, vb = j(P), kt = d.reduce(function (s, x) { return s + x.nilai; }, 0) * 4;
          var daftar = function (l, kt) { return l.length ? '<li>' + l.length + ' setoran ' + kt + ' (4% Rp ' + rp(j(l)) + '): ' + l.slice(0, 8).map(function (x) { return esc((x.o.skpd || x.o.penyetor) + ' ' + x.o.asn + ' ' + rp(x.o.nilai)); }).join('; ') + (l.length > 8 ? '; …' : '') + '</li>' : ''; };
          $('b4Banding').className = vb === kt && !K.keluar.length && !K.tambah.length && !ns4 ? 'info' : 'peringatan';
          if (!d.length) { $('b4Banding').className = 'info'; $('b4Banding').textContent = 'Belum ada setoran yang dipilih untuk ditagih.'; return; }
          $('b4Banding').innerHTML = 'Tagihan 4% versi BPJS <b>Rp ' + rp(vb) + '</b>, menurut SIPATUH <b>Rp ' + rp(kt) + '</b>.' + (K.keluar.length || K.tambah.length || ns4 ? '<ul style="margin:6px 0 0 18px">' + daftar(K.keluar, 'perlu dikeluarkan') + daftar(K.tambah, 'perlu ditambahkan') + (ns4 ? '<li>belum ada di data BPJS tetapi ikut dihitung (4% Rp ' + rp(ns4) + ')</li>' : '') + '</ul>' : ' Keduanya sama.'); }
        document.querySelectorAll('.b4CekI, .b4C').forEach(function (c) { c.checked = !!pilih[c.dataset.k]; });
        document.querySelectorAll('.b4CekG').forEach(function (c) { var it = grup[Number(c.dataset.g)].items, k = it.filter(function (x) { return pilih[x.kunci]; }).length;
          c.checked = k === it.length; c.indeterminate = k > 0 && k < it.length; });
      }
      el.querySelectorAll('.b4CekI').forEach(function (c) { c.onchange = function () { pilih[c.dataset.k] = c.checked; segar(); }; });
      el.querySelectorAll('.b4CekG').forEach(function (c) { c.onchange = function () { grup[Number(c.dataset.g)].items.forEach(function (x) { pilih[x.kunci] = c.checked; }); segar(); }; });
      el.querySelectorAll('.b4Rinci').forEach(function (a) { a.onclick = function (e) { e.preventDefault(); el.querySelectorAll('.b4I[data-g="' + a.dataset.g + '"]').forEach(function (r) { r.classList.toggle('sembunyi'); }); }; });
      var dipilih = function () { return H.items.filter(function (x) { return pilih[x.kunci]; }); };
      if ($('b4Kirim')) $('b4Kirim').onclick = function () { if (!siapJawab()) return;
        var d = dipilih(), k = siapB4(d); if (!k.length) return alert('Belum ada baris yang setorannya ada di file BPJS.');
        if (k.length < d.length && !confirm((d.length - k.length) + ' baris yang Anda centang nilainya beda dengan file BPJS dan pertanyaannya belum dijawab, jadi tidak ikut di Excel ini.\n\nLanjut?')) return;
        unduhUntukBpjs(k, H.file); catatUsulan(k, H.items); };
      $('b4Unduh').onclick = function () { if (!siapJawab()) return; var d = dipilih(); if (!d.length) return alert('Belum ada yang dipilih.'); if (H.cs && siapB4(d).length) { unduhUntukBpjs(siapB4(d), H.file, true); if (alasanBerubah()) simpanAlasanB4().then(gambarAlasan, function () {}); return; } unduhTagihanB4(d, H.cs, 'Tagihan belum dibayar', null); catatUsulan(d, H.items); };
      $('b4Tandai').onclick = function () { if (!siapJawab()) return; var d = dipilih(); if (!d.length) return alert('Belum ada yang dipilih.'); tandaiB4(d, lunasB4(d, H.items)); };
      segar();
    }
    function tabelB4(a) { return '<div class="tabel"><table><thead><tr><th>ASN</th><th>Bulan bayar</th><th>Uraian</th><th>SKPD</th><th>Data SIPATUH</th><th>Setoran BPJS</th></tr></thead><tbody>' +
      a.map(function (x) { return '<tr><td>' + x.asn + '</td><td>' + NB(x.bulan) + '</td><td>' + esc(B4.LABEL[x.jenis] || x.jenis) + (x.tppBulan ? ' ' + NB(x.tppBulan) : '') + '</td><td>' + esc(x.skpd) + '</td><td class="n">' + rp(x.nilai) + '</td><td class="n">' + (x.setoran ? rp(x.setoran) : '-') + '</td></tr>'; }).join('') + '</tbody></table></div>'; }
    function tabelSetor(a) { return '<div class="tabel"><table><thead><tr><th>Tanggal</th><th>NTPN</th><th>ASN</th><th>Penyetor</th><th>Nilai</th><th>Keterangan</th></tr></thead><tbody>' +
      a.map(function (o) { return '<tr><td>' + ('0' + o.tgl.getDate()).slice(-2) + '-' + ('0' + (o.tgl.getMonth() + 1)).slice(-2) + '</td><td>' + esc(o.ntpn) + '</td><td>' + o.asn + '</td><td>' + esc(o.penyetor) + '</td><td class="n">' + rp(o.nilai) + '</td><td>' + esc(o.ket) + '</td></tr>'; }).join('') + '</tbody></table></div>'; }

    /* Excel yang dikirim ke BPJS: REKAP, rincian setoran per NTPN (PNS, PPPK), dan KOREKSI terhadap daftar pilahan BPJS. */
    var NAMA_SKPD = { BAPENDA:'BADAN PENDAPATAN DAERAH', BAPPERIDA:'BADAN PERENCANAAN PEMBANGUNAN, RISET DAN INOVASI DAERAH', BKPSDM:'BADAN KEPEGAWAIAN DAN PENGEMBANGAN SDM', BPBD:'BADAN PENANGGULANGAN BENCANA DAERAH', BPKAD:'BADAN PENGELOLAAN KEUANGAN DAN ASET DAERAH', KESBANGPOL:'BADAN KESATUAN BANGSA DAN POLITIK',
      DINKES:'DINAS KESEHATAN', DINSOS:'DINAS SOSIAL', DISDIK:'DINAS PENDIDIKAN DAN KEBUDAYAAN', DISHUB:'DINAS PERHUBUNGAN', DISKAN:'DINAS PERIKANAN', DISKOMINFOSANDI:'DINAS KOMUNIKASI, INFORMATIKA DAN PERSANDIAN', DISPERKIMLH:'DINAS PERUMAHAN, KAWASAN PERMUKIMAN DAN LINGKUNGAN HIDUP', DISPOPAR:'DINAS KEPEMUDAAN, OLAHRAGA DAN PARIWISATA', DKUPP:'DINAS KOPERASI, UKM, PERINDUSTRIAN DAN PERDAGANGAN', DP3A:'DINAS PEMBERDAYAAN PEREMPUAN DAN PERLINDUNGAN ANAK', DPMD:'DINAS PEMBERDAYAAN MASYARAKAT DAN DESA', DPMPTSP:'DINAS PENANAMAN MODAL DAN PELAYANAN TERPADU SATU PINTU', DPPKB:'DINAS PENGENDALIAN PENDUDUK DAN KELUARGA BERENCANA', DPUPR:'DINAS PEKERJAAN UMUM DAN PENATAAN RUANG', DUKCAPIL:'DINAS KEPENDUDUKAN DAN PENCATATAN SIPIL', 'KETAHANAN PANGAN':'DINAS KETAHANAN PANGAN', 'RSUD PB':'RSUD PAMBALAH BATUNG', 'SATPOLPP&PK':'SATUAN POLISI PAMONG PRAJA DAN PEMADAM KEBAKARAN', SETDA:'SEKRETARIAT DAERAH' };
    function namaSkpd(s) { return NAMA_SKPD[s] || s; }
    /* dalam = true: berkas pencocokan BPKAD, lembar KOREKSI-nya lengkap: juga memuat yang belum ada setorannya, yang nilainya tidak sesuai, yang hanya ada di BPJS, dan ringkasan. */
    /* Bulan bayar yang sudah lunas untuk TPP yang disebut keterangan setoran ('' bila belum / bukan TPP). */
    var lamaLunas = function (jenis, ket, asn) { var s = /TPP/.test(jenis) ? B4.bulanDisebut(ket) : [], b = s.map(function (m) { return m === 12 ? 12 : m + 1; }); return b.length && b.every(function (m) { return lunasBulan(asn, m); }) ? b.filter(function (m, i) { return b.indexOf(m) === i; }).map(NB).join(' & ') : ''; };
    /* Yang meragukan, ditanyakan ke admin. Jawaban disimpan (ST.jawab) supaya tidak ditanyakan lagi; kuncinya memuat nilai, jadi nilai berubah = ditanya lagi. */
    function tanyaB4(x) {
      var O = (x.daftar || [])[0], tg = O ? ('0' + O.tgl.getDate()).slice(-2) + ' ' + NB(O.tgl.getMonth() + 1) + ' ' + O.tgl.getFullYear() : '', asli = x.nilaiAsli || x.nilai;
      if (x.mungkinSudah) return { id:'M|' + x.kunci + '=' + asli, teks:'Iuran SKPD ini untuk bulan yang sama sudah pernah ditandai dibayar ' + x.mungkinSudah + '. Tetap dibayar?', opsi:[['Y', 'Ya, bayar'], ['T', 'Tidak, sudah dibayar']] };
      if (x.status === 'BEDA') return { id:'D|' + x.kunci + '=' + asli + '/' + x.setoran, teks:'Nilai tidak sama. SIPATUH ' + rp(asli) + ', setoran BPJS ' + rp(x.setoran) + '. Pakai yang mana?', opsi:[['B', 'Nilai BPJS'], ['S', 'Nilai SIPATUH'], ['T', 'Jangan dibayar dulu']] };
      if (x.status === 'BELUM SETOR' && x.sebagian) return { id:idC(x), teks:'Baru disetor sebagian. Seharusnya ' + rp(x.nilai + sudahSetorB4(x)) + ', sudah disetor ' + rp(sudahSetorB4(x)) + ', sisa ' + rp(x.nilai) + '. Sisanya masih akan disetor?', opsi:[['Y', 'Ya, akan disetor'], ['T', 'Tidak, dihentikan']] };
      if (x.status === 'HANYA DI BPJS' && O && !lamaLunas(O.jenis, O.ket, O.asn)) return { id:'E|' + O.kunci, teks:'Disetor ' + tg + ' tetapi tidak ada di SIPATUH ("' + String(O.ket || '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim() + '"). Iuran 4%-nya ikut dibayar?', opsi:[['Y', 'Ya, bayar'], ['T', 'Tidak']] };
      return null;
    }
    /* Iuran yang belum disetor: 'T' = tidak jadi dibayar (mis. gaji terusan dihentikan). */
    function idC(x) { return 'C|' + x.kunci + '=' + x.nilai; }
    /* NTPN yang diisi admin untuk setoran yang belum ada di data BPJS: ST.ntpn[idC] = { n, tgl:'yyyy-mm-dd' }. Begitu NTPN itu muncul di data BPJS, data BPJS yang dipakai. */
    function ntpnB4(x) { return x.status === 'BELUM SETOR' && ST.ntpn[idC(x)] || null; }
    function tglNtpn(z) { var p = z.tgl.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
    function tglTulis(z) { return z.tgl.split('-').reverse().join('-'); }
    function pasanganNtpn() { var o = {}; Object.keys(ST.ntpn).forEach(function (k) { o[ST.ntpn[k].n] = k.slice(2, k.lastIndexOf('=')); }); return o; }
    function isianNtpn(x) { var z = ntpnB4(x), k = ' data-k="' + esc(x.kunci) + '"';
      return '<div class="b4N"' + k + ' style="margin:2px 0 8px 24px">' + (z ? '<span class="ok">✓ Sudah disetor ' + tglTulis(z) + ', NTPN ' + esc(z.n) + '</span> <button class="ke2 kecil b4NHapus"' + k + '>Hapus NTPN</button>' :
        '<label style="cursor:pointer"><input type="checkbox" class="b4NBuka"> Sudah disetor, isi NTPN</label><div class="baris sembunyi" style="display:flex;flex-wrap:wrap;gap:10px;margin-top:6px;align-items:flex-end"><label style="flex:0 0 auto;width:auto;margin:0">NTPN<br><input class="b4NNo" maxlength="24" autocomplete="off" placeholder="16 huruf/angka" style="width:190px;text-transform:uppercase"></label><label style="flex:0 0 auto;width:auto;margin:0">Tanggal setor<br><input type="date" class="b4NTgl" style="width:170px"></label><label style="flex:0 0 auto;width:auto;margin:0">Jumlah disetor (Rp)<br><input class="b4NJml" inputmode="numeric" placeholder="lihat bukti setor" style="width:150px"></label><button class="b4NSimpan" style="flex:0 0 auto;width:auto"' + k + '>Simpan</button></div>') + '</div>'; }
    /* Kembalikan teks kesalahan, atau '' bila bukti setor cocok. */
    function salahNtpn(x, n, tgl, jml) {
      if (!/^[A-Z0-9]{16}$/.test(n)) return 'NTPN harus 16 huruf/angka. Yang diisi ' + n.length + '.';
      if (!/^\d{4}-\d\d-\d\d$/.test(tgl)) return 'Isi tanggal setornya.';
      if (Number(tgl.slice(0, 4)) !== t) return 'Tanggal setor harus di tahun ' + t + '.';
      if (tglNtpn({ tgl:tgl }) > new Date()) return 'Tanggal setor belum lewat. Periksa bukti setornya.';
      if (!jml) return 'Isi jumlah yang tertulis di bukti setor.';
      if (jml !== x.nilai) return 'Jumlah di bukti setor ' + rp(jml) + ', seharusnya ' + rp(x.nilai) + ' (' + (jml > x.nilai ? 'lebih ' : 'kurang ') + rp(Math.abs(jml - x.nilai)) + '). Belum disimpan, cek dulu ke SKPD.';
      if (Object.keys(ST.ntpn).some(function (k) { return ST.ntpn[k].n === n && k !== idC(x); })) return 'NTPN ini sudah dipakai untuk iuran lain.';
      var o = HASIL.file && HASIL.file.rows.filter(function (o) { return o.ntpn.toUpperCase() === n; })[0];
      return o ? 'NTPN ini sudah ada di data BPJS: ' + (o.skpd || o.penyetor) + ' ' + o.asn + ' ' + rp(o.nilai) + '.' : ''; }
    function alasanStop(x) { return x.jenis === 'TERUSAN' ? 'Gaji terusan dihentikan, jadi tidak dibayarkan' : namaItem(x) + ' tidak jadi dibayarkan'; }
    /* Bagian yang sudah disetor dari iuran yang dipecah. */
    function sudahSetorB4(x) { return HASIL.items.filter(function (y) { return y.kunci.indexOf(x.kunci + '#') === 0; }).reduce(function (s, y) { return s + y.nilai; }, 0) || pernahSebagian(x.kunci); }
    function jawabB4(x) { var q = tanyaB4(x); return q ? ST.jawab[q.id] || '' : null; }
    /* Nilai yang dipakai mengikuti jawaban: B = nilai setoran BPJS, selain itu nilai SIPATUH. */
    function pakaiJawab(x) { if (x.status !== 'BEDA') return; x.nilaiAsli = x.nilaiAsli || x.nilai; x.nilai = jawabB4(x) === 'B' ? x.setoran : x.nilaiAsli; }
    /* Baris yang perlu dijelaskan, dipakai bersama oleh layar dan Excel pencocokan. asn kosong = PNS dan PPPK. id = kunci tetap untuk menyimpan alasan. */
    function masalahB4(d, file, asn) {
      var S = HASIL.items.concat(HASIL.batal || []).filter(function (x) { return !asn || x.asn === asn; }), ditagih = {}, masukC = {}, jml = function (l, f) { return l.reduce(function (s, x) { return s + f(x); }, 0); }, kata = function (x) { return x.getDate() + ' ' + NB(x.getMonth() + 1) + ' ' + x.getFullYear(); };
      d.forEach(function (x) { if (x.status === 'BELUM SETOR') masukC[x.kunci] = 1; });
      d.forEach(function (x) { ditagih[x.kunci] = 1; });
      var saudara = function (x) { return S.filter(function (y) { return y.kunci.indexOf(x.kunci + '#') === 0; }); }, dg = function (id, x, bp, bj, ntpn, auto, ket) { return { id:id, auto:auto, x:x, bp:bp, bj:bj, ntpn:ntpn, ket:ket }; };
      var tak = [], beda = [], hanya = [];
      // TPP yang disetor terlambat: bulan TPP yang disebut keterangannya jatuh di bulan bayar yang sudah lunas
      var rapi = function (s) { return String(s || '').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim(); };
      S.forEach(function (x) {
        if (x.status === 'BELUM SETOR') { var q = saudara(x), m = jml(q, function (y) { return y.nilai; }) || (x.sebagian ? pernahSebagian(x.kunci) : 0), nt = [].concat.apply([], q.map(function (y) { return y.daftar.map(function (o) { return o.ntpn; }); })).join(', ');
          var z = ntpnB4(x); tak.push(dg(x.kunci, x, x.nilai, 0, z ? z.n : masukC[x.kunci] ? 'menyusul' : '', (x.batal && x.alasan.length ? x.alasan.join('; ') : x.batal || ST.jawab[idC(x)] === 'T' ? alasanStop(x) : z ? 'Baru disetor ' + kata(tglNtpn(z)) + ', belum ada di data BPJS' : m ? 'Seharusnya ' + rp(x.nilai + m) + ', sudah disetor ' + rp(m) + '. Sisa ' + rp(x.nilai) + ' belum disetor' : 'Belum disetor SKPD, belum ada di data BPJS'), (masukC[x.kunci] ? 'Ikut ditagih' + (z ? '' : ', NTPN menyusul') : 'Tidak ikut ditagih') + (nt ? '. NTPN yang sudah disetor: ' + nt : ''))); }
        else if (x.status === 'BEDA') beda.push(dg(x.kunci, x, x.nilaiAsli || x.nilai, x.setoran, (x.ntpn || []).join(', '), 'Setoran ' + (x.setoran > (x.nilaiAsli || x.nilai) ? 'lebih ' : 'kurang ') + rp(Math.abs(x.setoran - (x.nilaiAsli || x.nilai))) + ' dari data BPKAD', ditagih[x.kunci] ? 'Ikut ditagih, memakai nilai ' + (x.nilai === x.setoran ? 'setoran BPJS' : 'data BPKAD') : 'Tidak ikut ditagih, cek ke SKPD'));
        else if (x.status === 'HANYA DI BPJS') { var o = x.daftar[0], ln = lamaLunas(o.jenis, o.ket, o.asn);
          hanya.push(dg(o.kunci, { asn:x.asn, bulan:x.bulan, skpd:x.skpd, kunci:x.kunci, uraian:namaTpp(o) }, 0, x.nilai, x.ntpn.join(', '), ln ? 'Terlambat disetor: ' + namaTpp(o) + ' baru disetor ' + kata(o.tgl) + ', iuran 4% sudah dibayar di tagihan ' + ln : 'Disetor ' + kata(o.tgl) + ', tidak ditemukan di data TPP dan gaji SIPATUH', (ditagih[x.kunci] ? 'Ikut ditagih' : 'Tidak ikut ditagih') + '. ' + rapi(x.ket))); } });
      var lagi = [], luput = [], Q = file.adaPilah ? koreksiB4(d) : { keluar:[], tambah:[] }, dariO = function (o, uraian) { return { asn:o.asn, bulan:o.bulan, skpd:o.skpd || o.penyetor, uraian:uraian }; };
      Q.keluar.forEach(function (k) { if ((!asn || k.o.asn === asn) && /sudah dibayar/.test(k.sebab)) lagi.push(dg(k.o.kunci, dariO(k.o, namaTpp(k.o)), 0, k.o.nilai, k.o.ntpn, (function (ln) { return 'Sudah dibayar' + (ln ? ' di tagihan ' + ln : ' sebelumnya') + ', tertagih lagi oleh BPJS'; })(lamaLunas(k.o.jenis, k.o.ket, k.o.asn)), 'Disetor ' + kata(k.o.tgl) + '. Dikeluarkan dari tagihan')); });
      Q.tambah.forEach(function (k) { if (!asn || k.o.asn === asn) luput.push(dg(k.o.kunci, dariO(k.o, k.sebab.split(',')[0]), k.o.nilai, 0, k.o.ntpn, 'Sudah disetor, terlewat dari sheet BPKAD', 'Disetor ' + kata(k.o.tgl) + '. Ditambahkan ke tagihan')); });
      var bag = [[tak.some(function (y) { return ntpnB4(y.x); }) ? 'Belum ada di data BPJS' : 'Belum disetor', tak, 'C'], ['Ada setorannya, tetapi nilainya tidak sesuai', beda, 'D'], ['Ada di data BPJS, tidak ada di data BPKAD', hanya, 'E']];
      if (file.adaPilah) bag = [['Tertagih lagi (iuran 4% sudah dibayar sebelumnya)', lagi, 'A'], ['Ada di sheet INDUK, belum masuk sheet BPKAD', luput, 'B']].concat(bag);
      // status tiap bagian terhadap rencana bayar, ditulis di judulnya
      var status = function (l, masuk) { var n = l.filter(masuk).length; return !l.length ? '' : n === l.length ? 'MASUK RENCANA BAYAR' : n ? 'SEBAGIAN MASUK RENCANA BAYAR' : 'TIDAK MASUK RENCANA BAYAR'; };
      var st = { A:lagi.length ? 'DIKELUARKAN DARI RENCANA BAYAR' : '', B:status(luput, function () { return true; }), C:status(tak, function (y) { return masukC[y.x.kunci]; }), D:status(beda, function (y) { return ditagih[y.x.kunci]; }), E:status(hanya, function (y) { return ditagih[y.x.kunci]; }) };
      bag.forEach(function (g) { if (st[g[2]]) g[0] += ' → ' + st[g[2]]; });
      return { lagi:lagi, luput:luput, tak:tak, beda:beda, hanya:hanya, bag:bag, ditagih:ditagih };
    }
    /* PNS dan PPPK masing-masing satu Excel, ditambah satu Excel REKAP gabungan; dikirim dalam satu ZIP. */
    function unduhUntukBpjs(d, file, dalam) {
      muatExcelJS().then(function (ExcelJS) {
        var bl = d.map(function (x) { return x.bulan; }).sort(function (p, q) { return p - q; }), akhir = '_' + NB(bl[0]) + (bl[0] !== bl[bl.length - 1] ? '-' + NB(bl[bl.length - 1]) : '') + '_' + t, ekor = dalam ? '_ARSIP_BPKAD' : '_untuk_BPJS', isiZip = [];
        var ada = ['PNS', 'PPPK'].filter(function (a) { return d.some(function (x) { return x.asn === a; }) || (dalam && HASIL.items.some(function (x) { return x.asn === a && x.status; })); });
        return ada.concat('').reduce(function (p, a) { return p.then(function () { return tulisExcel(bukuB4(ExcelJS, a ? d.filter(function (x) { return x.asn === a; }) : d, file, dalam, a)); }).then(function (buf) { isiZip.push({ nama:(dalam ? 'ARSIP_BPKAD_' : '') + (a ? 'Tagihan_4persen_' + a : 'REKAP_Tagihan_4persen') + akhir + '.xlsx', data:buf }); }); }, Promise.resolve())
          .then(function () { return unduhZip(isiZip, 'Tagihan_BPJS_4persen' + akhir + ekor + '.zip'); });
      }).catch(function (e) { alert(e.message || e); });
    }
    /* Isi REKAP: dipakai Excel dan PDF, jadi angkanya pasti sama. */
    function dataRekapB4(d) {
        var kata = function (x) { return x.getDate() + ' ' + NB(x.getMonth() + 1) + ' ' + x.getFullYear(); };
        var susul = d.filter(function (x) { return x.status === 'BELUM SETOR'; }), masukC = {}; susul.forEach(function (x) { masukC[x.kunci] = 1; });
        var baris = []; susul.forEach(function (x) { var z = ntpnB4(x), tg = z && tglNtpn(z), bl = z ? tg.getMonth() + 1 : x.bulan; baris.push({ asn:x.asn, bulan:bl, jenis:namaItem(x), skpd:x.skpd, susul:true, o:{ tgl:tg, ntpn:z ? z.n : 'menyusul', nilai:x.nilai, bulan:bl, akun:x.asn === 'PNS' ? '811113' : '811153', ket:z ? 'Setoran iuran 1% ' + namaItem(x) : 'NTPN menyusul' } }); });
        var ikutS = d.filter(function (x) { return x.status === 'BEDA' && x.nilai !== x.setoran; }); // dibayar menurut nilai SIPATUH, bukan nilai setoran
        ikutS.forEach(function (x) { var o = x.daftar[0]; baris.push({ asn:x.asn, bulan:o.bulan, jenis:namaItem(x), skpd:x.skpd, o:{ tgl:o.tgl, ntpn:x.ntpn.join(', '), nilai:x.nilai, bulan:o.bulan, akun:o.akun, ket:'Dibayar menurut data BPKAD (setoran BPJS ' + rp(x.setoran) + '). ' + o.ket } }); });
        d.forEach(function (x) { if (!masukC[x.kunci] && ikutS.indexOf(x) < 0) x.daftar.forEach(function (o) { baris.push({ asn:x.asn, bulan:o.bulan, jenis:namaSetor(x, o), o:o, skpd:x.skpd }); }); });
        baris.sort(function (p, q) { return (p.o.tgl ? 0 : 1) - (q.o.tgl ? 0 : 1) || p.o.tgl - q.o.tgl || String(p.skpd).localeCompare(q.skpd); });
        var bertgl = baris.filter(function (b) { return b.o.tgl; }), masa = bertgl.length ? kata(bertgl[0].o.tgl) + ' – ' + kata(bertgl[bertgl.length - 1].o.tgl) : '–';
        var grup = {}, urut = []; baris.forEach(function (b) { var k = b.asn + '|' + b.bulan + '|' + b.jenis, x = grup[k]; if (!x) { x = grup[k] = { asn:b.asn, bulan:b.bulan, jenis:b.jenis, v:0, isi:[] }; urut.push(x); } x.v += b.o.nilai; x.isi.push(b); });
        var nomor = function (x) { return (/TPP/.test(x.jenis) ? 0 : 100) + B4.bulanDisebut(x.jenis).concat(0)[0] + (/^Kekurangan/.test(x.jenis) ? 0.5 : 0); };
        urut.sort(function (p, q) { return (p.asn === q.asn ? 0 : p.asn === 'PNS' ? -1 : 1) || p.bulan - q.bulan || nomor(p) - nomor(q) || p.jenis.localeCompare(q.jenis); });
        return { susul:susul, masukC:masukC, ikutS:ikutS, baris:baris, urut:urut, masa:masa };
    }
    /* REKAP gabungan PNS dan PPPK, PDF A4 tegak 1 halaman, siap dicetak dan dilampirkan. */
    function pdfRekapB4(d) {
      var Q = dataRekapB4(d), P = pdfBaru(), HIJAU = '1D4D41', ABU = '8A9691', GRS = 'B7C9C1', X0 = 36, KOL = [28, 88, 157, 58, 92, 100.28], x = KOL.reduce(function (a, l) { a.push(a[a.length - 1] + l); return a; }, [X0]), X1 = x[6], tengah = (X0 + X1) / 2, y = 48;
      var jml = function (l, f) { return l.reduce(function (s, z) { return s + f(z); }, 0); }, v = function (z) { return z.v; }, n = function (z) { return z.isi.length; };
      var U = ['PNS', 'PPPK'].map(function (a) { return { nama:a === 'PNS' ? 'PNS dan CPNS' : 'PPPK', l:Q.urut.filter(function (z) { return z.asn === a; }) }; }).filter(function (g) { return g.l.length; });
      // tinggi baris menyesuaikan supaya selalu cukup satu halaman
      var T = Math.min(20, (841.89 - 36 - 330) / Math.max(1, Q.urut.length + U.length)), uk = Math.min(9.5, T * 0.55);
      [['PEMERINTAH KABUPATEN HULU SUNGAI UTARA', 11, 1, '333333', 15], ['BADAN PENGELOLAAN KEUANGAN DAN ASET DAERAH', 11, 1, '333333', 22], ['TAGIHAN IURAN BPJS KESEHATAN 4%', 14, 1, HIJAU, 15], ['Bidang Perbendaharaan · Tahun ' + t + ' · Dihitung dari setoran iuran 1% tanggal ' + Q.masa, 8.5, 0, '666666', 9]].forEach(function (s) { P.teks(s[0], tengah, y, { uk:s[1], tebal:s[2], warna:s[3], rata:'c' }); y += s[4]; });
      P.garis(X0, y, X1, 1.5, 'D4A72C'); y += 24;
      var kaki = function (teks, a, b, c, tg) { P.kotak(X0, y, X1 - X0, tg, 'EAF2EE', GRS); var d2 = y + tg / 2 + 3.4; P.teks(teks, X0 + 6, d2, { uk:9.5, tebal:1, warna:HIJAU }); P.teks(rp(a), (x[3] + x[4]) / 2, d2, { uk:9.5, tebal:1, warna:HIJAU, rata:'c' }); P.teks(rp(b), x[5] - 6, d2, { uk:9.5, miring:1, warna:'7A8580', rata:'r' }); P.teks(rp(c), X1 - 6, d2, { uk:9.5, tebal:1, warna:HIJAU, rata:'r' }); y += tg; };
      U.forEach(function (g, gi) {
        P.teks((U.length > 1 ? String.fromCharCode(65 + gi) + '. ' : '') + g.nama.toUpperCase(), X0, y, { uk:11, tebal:1, warna:HIJAU }); y += 7;
        [['NO'], ['BULAN SETOR'], ['URAIAN'], ['JUMLAH', 'SETORAN'], ['DASAR HITUNG', 'IURAN 1% (Rp)'], ['YANG DIBAYAR', 'IURAN 4% (Rp)']].forEach(function (k, i) { P.kotak(x[i], y, KOL[i], 28, i === 4 ? ABU : HIJAU, GRS); k.forEach(function (s, j) { P.teks(s, x[i] + KOL[i] / 2, y + (k.length > 1 ? 12 + j * 10.5 : 17), { uk:8.5, tebal:1, warna:'FFFFFF', rata:'c' }); }); }); y += 28;
        g.l.forEach(function (z, i) { KOL.forEach(function (l, j) { P.kotak(x[j], y, l, T, i % 2 ? 'F7FAF8' : 'FFFFFF', GRS); }); var d1 = y + T / 2 + uk * 0.35;
          P.teks(String(i + 1), x[0] + KOL[0] / 2, d1, { uk:uk, rata:'c' }); P.teks(NB(z.bulan) + ' ' + t, x[1] + 6, d1, { uk:uk }); P.teks(z.jenis, x[2] + 6, d1, { uk:uk }); P.teks(rp(z.isi.length), (x[3] + x[4]) / 2, d1, { uk:uk, rata:'c' });
          P.teks(rp(z.v), x[5] - 6, d1, { uk:uk, miring:1, warna:'7A8580', rata:'r' }); P.teks(rp(z.v * 4), X1 - 6, d1, { uk:uk, tebal:1, rata:'r' }); y += T; });
        kaki('Jumlah ' + g.nama, jml(g.l, n), jml(g.l, v), jml(g.l, v) * 4, T + 2); y += 24; });
      y -= 10; var s1 = jml(Q.urut, v); kaki('Jumlah seluruhnya', Q.baris.length, s1, s1 * 4, 22); y += 10;
      P.kotak(X0, y, X1 - X0, 30, HIJAU); P.teks('TOTAL TAGIHAN YANG DIBAYAR (IURAN 4%)', X0 + 8, y + 19, { uk:11, tebal:1, warna:'FFFFFF' }); P.teks('Rp ' + rp(s1 * 4), X1 - 8, y + 19.5, { uk:13, tebal:1, warna:'FFFFFF', rata:'r' }); y += 46;
      ['Yang dibayar hanya iuran 4% yang ditanggung pemerintah daerah (iuran 1% × 4). Iuran 1% dipotong dari pegawai dan disetor', 'terpisah oleh SKPD, dicantumkan hanya sebagai dasar hitung. Gaji induk tidak termasuk.'].forEach(function (s) { P.teks(s, X0, y, { uk:8, miring:1, warna:'777777' }); y += 11; });
      var bl = d.map(function (z) { return z.bulan; }).sort(function (p, q) { return p - q; }), nama = 'REKAP_Tagihan_4persen_' + NB(bl[0]) + (bl[0] !== bl[bl.length - 1] ? '-' + NB(bl[bl.length - 1]) : '') + '_' + t;
      simpanBlob(P.blob(nama), nama + '.pdf');
    }
    /* asn 'PNS' / 'PPPK' = rincian per bulan dan KOREKSI golongan itu; kosong = berkas REKAP saja (keduanya). */
    function bukuB4(ExcelJS, d, file, dalam, asn) {
        file = { adaPilah:file.adaPilah, rows:file.rows.filter(function (o) { return !asn || o.asn === asn; }) };
        var koreksi = function () { var K = koreksiB4(d), saring = function (l) { return l.filter(function (x) { return x.o.asn === asn; }); }; return { keluar:saring(K.keluar), tambah:saring(K.tambah) }; };
        var wb = new ExcelJS.Workbook(); wb.creator = 'BPKAD HSU';
        var HIJAU = 'FF1D4D41', EMAS = 'FFD4A72C', MUDA = 'FFEAF2EE', garis = { style:'thin', color:{ argb:'FFB7C9C1' } }, kotak = { top:garis, left:garis, bottom:garis, right:garis }, isi = function (w) { return { type:'pattern', pattern:'solid', fgColor:{ argb:w } }; };
        var huruf = function (uk, tebal, warna) { return { name:'Calibri', size:uk, bold:!!tebal, color:{ argb:warna || 'FF222222' } }; }, L = function (c) { return String.fromCharCode(64 + c); };
        var tgl = function (x) { return new Date(Date.UTC(x.getFullYear(), x.getMonth(), x.getDate())); }, kata = function (x) { return x.getDate() + ' ' + NB(x.getMonth() + 1) + ' ' + x.getFullYear(); };
        var Q = dataRekapB4(d), susul = Q.susul, masukC = Q.masukC, ikutS = Q.ikutS, baris = Q.baris, urut = Q.urut, masa = Q.masa;

        /* Lembar baru dengan kop yang sama. kol: [judul, lebar, rata, format] */
        function lembar(nama, judul, sub, kol, tegak) {
          var W = wb.addWorksheet(nama, { pageSetup:{ paperSize:9, orientation:tegak ? 'portrait' : 'landscape', fitToPage:true, fitToWidth:1, fitToHeight:0, horizontalCentered:true, margins:{ left:0.4, right:0.4, top:0.5, bottom:0.6, header:0.3, footer:0.3 } }, headerFooter:{ oddFooter:'&L&8' + nama + '&R&8Halaman &P dari &N' }, views:[{ showGridLines:false }] }), n = kol.length;
          kol.forEach(function (k, i) { W.getColumn(i + 1).width = k[1]; });
          [['PEMERINTAH KABUPATEN HULU SUNGAI UTARA', 11, 'FF333333'], ['BADAN PENGELOLAAN KEUANGAN DAN ASET DAERAH', 11, 'FF333333'], [judul, 14, HIJAU], [sub, 10, 'FF666666']].forEach(function (s, i) { W.mergeCells(i + 1, 1, i + 1, n); var c = W.getCell(i + 1, 1); c.value = s[0]; c.font = huruf(s[1], i < 3, s[2]); c.alignment = { horizontal:'center', vertical:'middle' }; });
          W.getRow(3).height = 22; W.getRow(5).height = 6; for (var c = 1; c <= n; c++) W.getCell(5, c).border = { bottom:{ style:'medium', color:{ argb:EMAS } } };
          var X = { W:W, r:7 };
          X.bagian = function (teks) { W.mergeCells(X.r, 1, X.r, n); var c = W.getCell(X.r, 1); c.value = teks; c.font = huruf(11, true, HIJAU); W.getRow(X.r).height = 20; X.r++; };
          X.kepala = function () { kol.forEach(function (k, i) { var c = W.getCell(X.r, i + 1); c.value = k[0]; c.font = huruf(10, true, 'FFFFFFFF'); c.fill = isi(HIJAU); c.border = kotak; c.alignment = { horizontal:'center', vertical:'middle', wrapText:true }; }); W.getRow(X.r).height = 26; X.r++; };
          X.data = function (v, i) { v = v.map(function (z) { return typeof z === 'string' ? namaSkpd(z) : z; }); kol.forEach(function (k, j) { var c = W.getCell(X.r, j + 1), z = v[j]; if (typeof z === 'function') z = z(X.r); c.value = z; c.font = huruf(10); c.border = kotak; if (k[3]) c.numFmt = k[3]; if (i % 2) c.fill = isi('FFF7FAF8');
            c.alignment = k[2] === 'c' ? { horizontal:'center', vertical:'middle' } : k[2] === 'r' ? { horizontal:'right', vertical:'middle', indent:1 } : { horizontal:'left', vertical:'middle', wrapText:true, indent:1 }; });
            var pj = kol.reduce(function (m, k, j) { return k[2] || typeof v[j] !== 'string' ? m : Math.max(m, Math.ceil(v[j].length * 1.08 / (k[1] - 2))); }, 1); W.getRow(X.r).height = 4 + 13.5 * pj; X.r++; };
          /* Kepala tabel ringkasan: uraian selebar kolom 1..sampai, lalu judul angka. */
          X.kepalaRingkas = function (teks, sampai) { for (var c = 1; c < sampai + teks.length; c++) { var s = W.getCell(X.r, c); s.fill = isi(HIJAU); s.border = kotak; s.font = huruf(10, true, 'FFFFFFFF'); s.alignment = { horizontal:'center', vertical:'middle' }; if (c === 1 || c > sampai) s.value = teks[c === 1 ? 0 : c - sampai]; } W.mergeCells(X.r, 1, X.r, sampai); W.getRow(X.r).height = 22; return ++X.r; };
          /* jumlah: { kolom: [rumus, hasil] } */
          X.jumlah = function (teks, sampai, jumlah, kuat) { for (var c = 1; c <= n; c++) { var s = W.getCell(X.r, c); s.fill = isi(kuat ? HIJAU : MUDA); s.border = kotak; s.font = huruf(kuat ? 11 : 10, true, kuat ? 'FFFFFFFF' : HIJAU); s.alignment = { vertical:'middle', horizontal:'right', indent:1 }; }
            W.mergeCells(X.r, 1, X.r, sampai); W.getCell(X.r, 1).value = teks; W.getCell(X.r, 1).alignment = { vertical:'middle', horizontal:'left', indent:1 };
            Object.keys(jumlah).forEach(function (c) { var s = W.getCell(X.r, Number(c)); s.value = { formula:jumlah[c][0], result:jumlah[c][1] }; s.numFmt = '#,##0'; }); W.getRow(X.r).height = kuat ? 24 : 20; return X.r++; };
          return X;
        }
        var plus = function (r, c) { return r.map(function (x) { return L(c) + x; }).join('+'); }, jml = function (l, f) { return l.reduce(function (s, x) { return s + f(x); }, 0); }, v = function (x) { return x.v; }, vo = function (x) { return x.o.nilai; };
        var kali4 = function (kolom, nilai) { return function (r) { return { formula:L(kolom) + r + '*4', result:nilai * 4 }; }; }, sebutan = { PNS:'PNS DAN CPNS', PPPK:'PPPK' };

        // Lembar REKAP: di berkas PNS / PPPK hanya golongan itu, di berkas REKAP keduanya
        var R = lembar('REKAP', 'TAGIHAN IURAN BPJS KESEHATAN 4%' + (asn ? ' ' + sebutan[asn] : ''), 'Bidang Perbendaharaan · Tahun ' + t + ' · Dihitung dari setoran iuran 1% tanggal ' + masa, [['NO', 6, 'c'], ['BULAN SETOR', 18], ['URAIAN', 32], ['JUMLAH SETORAN', 12, 'c'], ['DASAR HITUNG\nIURAN 1% (Rp)', 19, 'r', '#,##0'], ['YANG DIBAYAR\nIURAN 4% (Rp)', 21, 'r', '#,##0']], true), tot = [];
        // yang dibayar hanya 4%: kolom 1% dibuat abu-abu, kolom 4% tebal, dan baris total hanya memuat 4%
        var ABU = 'FF8A9691', redup = function (dari, sampai, kepala) { for (var i = dari; i < sampai; i++) { var c5 = R.W.getCell(i, 5), c6 = R.W.getCell(i, 6); if (kepala) c5.fill = isi(ABU); else { c5.font = { name:'Calibri', size:10, italic:true, color:{ argb:'FF7A8580' } }; c6.font = huruf(10, true); } } };
        ['PNS', 'PPPK'].forEach(function (a) { var U = urut.filter(function (x) { return x.asn === a; }); if (!U.length) return;
          if (!asn) R.bagian((tot.length ? 'B. ' : 'A. ') + sebutan[a]); R.kepala(); redup(R.r - 1, R.r, true); R.W.getRow(R.r - 1).height = 30; var awal = R.r;
          U.forEach(function (x, i) { R.data([i + 1, NB(x.bulan) + ' ' + t, x.jenis, x.isi.length, x.v, kali4(5, x.v)], i); });
          var s = function (c) { return 'SUM(' + L(c) + awal + ':' + L(c) + (R.r - 1) + ')'; };
          tot.push(R.jumlah('Jumlah ' + (a === 'PNS' ? 'PNS dan CPNS' : 'PPPK'), 3, { 4:[s(4), jml(U, function (x) { return x.isi.length; })], 5:[s(5), jml(U, v)], 6:[s(6), jml(U, v) * 4] })); redup(awal, R.r); R.W.getCell(R.r - 1, 4).alignment = { horizontal:'center', vertical:'middle' }; R.r++; });
        if (!asn) { R.jumlah('Jumlah seluruhnya', 3, { 4:[plus(tot, 4), baris.length], 5:[plus(tot, 5), jml(baris, vo)], 6:[plus(tot, 6), jml(baris, vo) * 4] }); redup(R.r - 1, R.r); R.W.getCell(R.r - 1, 4).alignment = { horizontal:'center', vertical:'middle' }; tot = [R.r - 1]; R.r++; }
        R.jumlah('TOTAL TAGIHAN YANG DIBAYAR (IURAN 4%)', 5, { 6:[plus(tot, 6), jml(baris, vo) * 4] }, true); R.W.getCell(R.r - 1, 6).font = huruf(13, true, 'FFFFFFFF'); R.W.getRow(R.r - 1).height = 28;
        R.W.mergeCells(R.r + 1, 1, R.r + 1, 6); R.W.getCell(R.r + 1, 1).value = 'Yang dibayar hanya iuran 4% yang ditanggung pemerintah daerah (iuran 1% x 4). Iuran 1% dipotong dari pegawai dan disetor terpisah oleh SKPD, dicantumkan hanya sebagai dasar hitung. Gaji induk tidak termasuk.' + (asn ? ' Rincian per NTPN ada di lembar berikutnya.' : ''); R.W.getCell(R.r + 1, 1).alignment = { wrapText:true, vertical:'top' }; R.W.getRow(R.r + 1).height = 28; R.W.getCell(R.r + 1, 1).font = { name:'Calibri', italic:true, size:9, color:{ argb:'FF777777' } };
        if (!asn) return wb;

        // Satu lembar per bulan setor: TPP per bulan, lalu terusan/susulan/rapel/kekurangan, tiap bagian ada jumlahnya
        ['PNS', 'PPPK'].forEach(function (a) { for (var m = 1; m <= 12; m++) { (function (m) {
          var U = urut.filter(function (x) { return x.asn === a && x.bulan === m; }); if (!U.length) return;
          var bagian = U.filter(function (x) { return /^TPP/.test(x.jenis); }).map(function (x) { return { judul:x.jenis, isi:x.isi }; });
          var lain = U.filter(function (x) { return !/^TPP/.test(x.jenis); }); if (lain.length) bagian.push({ judul:'Gaji terusan, susulan, rapel, dan kekurangan', isi:[].concat.apply([], lain.map(function (x) { return x.isi; })) });
          var W = lembar(NB(m).toUpperCase(), 'SETORAN IURAN 1% ' + sebutan[a], 'Bulan setor ' + NB(m) + ' ' + t + ' · Akun ' + U[0].isi[0].o.akun, [['NO', 6, 'c'], ['TANGGAL SETOR', 15, 'c', 'dd/mm/yyyy'], ['NTPN', 22, 'c'], ['SKPD', 44], ['JENIS', 25], ['IURAN 1% (Rp)', 16, 'r', '#,##0'], ['IURAN 4% (Rp)', 16, 'r', '#,##0'], ['KETERANGAN SETORAN', 66]]), tot = [], semua = jml(U, v);
          bagian.forEach(function (g, gi) { W.bagian(L(gi + 1) + '. ' + g.judul); W.kepala(); var awal = W.r, j = jml(g.isi, vo);
            g.isi.forEach(function (x, i) { W.data([i + 1, x.o.tgl ? tgl(x.o.tgl) : 'menyusul', x.o.ntpn, x.skpd, x.jenis, x.o.nilai, kali4(6, x.o.nilai), x.o.ket.replace(/&amp;/g, '&').replace(/\s+/g, ' ')], i); });
            tot.push(W.jumlah('Jumlah ' + g.judul, 5, { 6:['SUM(F' + awal + ':F' + (W.r - 1) + ')', j], 7:['SUM(G' + awal + ':G' + (W.r - 1) + ')', j * 4] })); W.r++; });
          W.jumlah('TOTAL ' + NB(m).toUpperCase(), 5, { 6:[plus(tot, 6), semua], 7:[plus(tot, 7), semua * 4] }, true);
        })(m); } });

        if (file.adaPilah && !dalam) { var K = koreksi();
          // yang dinyatakan tidak jadi dibayar: hanya keterangan, tidak ikut dijumlah; tanpa nama dan alasan pribadi
          var stop = (HASIL.batal || []).concat(HASIL.items).filter(function (x) { return x.asn === asn && x.batal || x.asn === asn && x.status === 'BELUM SETOR' && ST.jawab[idC(x)] === 'T' && d.indexOf(x) < 0; });
          if (K.keluar.length || K.tambah.length || susul.length || ikutS.length || stop.length) {
            var Z = lembar('KOREKSI', 'KOREKSI DATA KIRIMAN BPJS ' + sebutan[asn], 'Perbedaan daftar pilahan BPJS dengan tagihan BPKAD', [['NO', 6, 'c'], ['TANGGAL SETOR', 15, 'c', 'dd/mm/yyyy'], ['NTPN', 22, 'c'], ['ASN', 8, 'c'], ['SKPD', 44], ['IURAN 1% (Rp)', 16, 'r', '#,##0'], ['IURAN 4% (Rp)', 16, 'r', '#,##0'], ['ALASAN', 58]]), P = file.rows.filter(function (o) { return o.pilah; }), np = P.reduce(function (s, o) { return s + o.nilai; }, 0), tk = [];
            var susulan = function (sudah) { return baris.filter(function (b) { return b.susul && !!b.o.tgl === sudah; }).map(function (b) { return { o:{ tgl:b.o.tgl, ntpn:b.o.ntpn, asn:b.asn, skpd:b.skpd, nilai:b.o.nilai }, sebab:b.jenis + (sudah ? ', baru disetor ' + kata(b.o.tgl) : ', NTPN menyusul') }; }); };
            [['Dikeluarkan: tertagih lagi, iuran 4% sudah dibayar', K.keluar, -1], ['Ditambahkan: ada di sheet INDUK, belum masuk sheet BPKAD', K.tambah, 1], ['Menyusul: setoran yang NTPN-nya menyusul', susulan(false), 1], ['Baru disetor: belum ada di data kiriman BPJS', susulan(true), 1], ['Disesuaikan: dibayar menurut nilai data BPKAD', ikutS.map(function (x) { return { o:{ tgl:x.daftar[0].tgl, ntpn:x.ntpn.join(', '), asn:x.asn, skpd:x.skpd, nilai:x.nilai - x.setoran }, sebab:namaItem(x) + ', data BPKAD ' + rp(x.nilai) + ', setoran ' + rp(x.setoran) }; }), 1]].forEach(function (g) { if (!g[1].length) return; Z.bagian(g[2] < 0 && !g[1].every(function (x) { return /sudah dibayar/.test(x.sebab); }) ? 'Dikeluarkan dari tagihan' : g[0]); Z.kepala(); var awal = Z.r, j = jml(g[1], vo) * g[2];
              g[1].forEach(function (x, i) { var o = x.o; Z.data([i + 1, o.tgl ? tgl(o.tgl) : 'menyusul', o.ntpn, o.asn, o.skpd || o.penyetor, g[2] * o.nilai, kali4(6, g[2] * o.nilai), x.sebab], i); });
              tk.push({ kata:g[0].split(':')[0], g:g, j:j, r:Z.jumlah('Jumlah ' + g[0].split(':')[0].toLowerCase(), 5, { 6:['SUM(F' + awal + ':F' + (Z.r - 1) + ')', j], 7:['SUM(G' + awal + ':G' + (Z.r - 1) + ')', j * 4] }) }); Z.r++; });
            if (stop.length) { Z.bagian('Keterangan: tidak dibayarkan (tidak termasuk tagihan)'); Z.kepala();
              stop.forEach(function (x, i) { Z.data([i + 1, '-', '-', x.asn, x.skpd, x.nilai, kali4(6, x.nilai), alasanStop(x)], i); }); Z.r++; }
            // ringkasan pengurangan dan penambahan: dari tagihan versi BPJS ke tagihan BPKAD
            Z.bagian('RINGKASAN PENGURANGAN DAN PENAMBAHAN'); var NAMA = { Dikeluarkan:'Dikurangi: ' + (tk.length && /sudah dibayar/.test(JSON.stringify(K.keluar.map(function (x) { return x.sebab; }))) ? 'tertagih lagi, iuran 4% sudah dibayar' : 'dikeluarkan dari tagihan'), Ditambahkan:'Ditambah: ada di sheet INDUK, belum masuk sheet BPKAD', Menyusul:'Ditambah: setoran yang NTPN-nya menyusul', 'Baru disetor':'Ditambah: baru disetor, belum ada di data kiriman BPJS', Disesuaikan:'Disesuaikan: dibayar menurut nilai data BPKAD' };
            var b0 = Z.kepalaRingkas(['URAIAN', 'IURAN 1% (Rp)', 'IURAN 4% (Rp)'], 5); Z.jumlah('Tagihan menurut BPJS', 5, { 6:[String(np), np], 7:['F' + b0 + '*4', np * 4] });
            tk.forEach(function (k) { Z.jumlah(NAMA[k.kata], 5, { 6:['F' + k.r, k.j], 7:['G' + k.r, k.j * 4] }); });
            Z.jumlah('TAGIHAN MENURUT BPKAD (sama dengan REKAP)', 5, { 6:['SUM(F' + b0 + ':F' + (Z.r - 1) + ')', jml(baris, vo)], 7:['SUM(G' + b0 + ':G' + (Z.r - 1) + ')', jml(baris, vo) * 4] }, true);
            for (var br = b0; br < Z.r; br++) Z.W.getCell(br, 8).style = {};
          } }
        if (dalam) {
          var T = lembar('KOREKSI', 'KOREKSI DATA SETORAN BPJS ' + sebutan[asn], 'Perbandingan data BPKAD (SIPATUH) dengan data setoran BPJS', [['NO', 6, 'c'], ['ASN', 8, 'c'], ['BULAN SETOR', 17], ['SKPD', 40], ['URAIAN', 26], ['1% MENURUT BPKAD (Rp)', 18, 'r', '#,##0'], ['1% MENURUT BPJS (Rp)', 18, 'r', '#,##0'], ['SELISIH 1% (Rp)', 16, 'r', '#,##0'], ['SELISIH 4% (Rp)', 16, 'r', '#,##0'], ['NTPN', 22, 'c'], ['ALASAN', 48], ['KETERANGAN', 56]]);
          var M = masalahB4(d, file, asn), lagi = M.lagi, luput = M.luput, tak = M.tak, beda = M.beda, hanya = M.hanya, bag = M.bag, baj = {};
          bag.forEach(function (g, gi) { T.bagian(L(gi + 1) + '. ' + g[0]);
            if (!g[1].length) { T.W.mergeCells(T.r, 1, T.r, 12); T.W.getCell(T.r, 1).value = 'Tidak ada.'; T.W.getCell(T.r, 1).font = { name:'Calibri', italic:true, size:10, color:{ argb:'FF777777' } }; T.r += 2; return; }
            T.kepala(); var awal = T.r; g[1].forEach(function (y, i) { T.data([i + 1, y.x.asn, NB(y.x.bulan) + ' ' + t, y.x.skpd, y.x.uraian || namaItem(y.x), y.bp, y.bj, function (r) { return { formula:'G' + r + '-F' + r, result:y.bj - y.bp }; }, kali4(8, y.bj - y.bp), y.ntpn, alasanB4[y.id] || y.auto, y.ket], i); });
            var jm = {}; [[6, jml(g[1], function (y) { return y.bp; })], [7, jml(g[1], function (y) { return y.bj; })], [8, jml(g[1], function (y) { return y.bj - y.bp; })], [9, jml(g[1], function (y) { return y.bj - y.bp; }) * 4]].forEach(function (c) { jm[c[0]] = ['SUM(' + L(c[0]) + awal + ':' + L(c[0]) + (T.r - 1) + ')', c[1]]; });
            baj[g[2]] = T.jumlah('Jumlah', 5, jm); T.r++; });
          if (file.adaPilah) { // ringkasan: dari tagihan versi BPJS ke tagihan versi BPKAD, lalu ke yang bisa dibayar sekarang
            var n1 = function (l, k) { return jml(l, function (y) { return y[k]; }); }, bpjs1 = jml(file.rows.filter(function (o) { return o.pilah; }), function (o) { return o.nilai; }), siap = jml(baris, vo), takB = tak.filter(function (y) { return !masukC[y.x.kunci]; }), bedaB = beda.filter(function (y) { return !M.ditagih[y.x.kunci]; }), bedaS = beda.filter(function (y) { return !(M.ditagih[y.x.kunci] && y.x.nilai === y.x.setoran); }), belum = n1(takB, 'bp') + n1(bedaB, 'bp'), bpkad1 = siap + belum;
            var W = T.W, rs = [], garisR = function (teks, rumus, nilai, kuat) { W.mergeCells(T.r, 1, T.r, 5); [teks, null, null, null, null, rumus ? { formula:rumus, result:nilai } : nilai, { formula:'F' + T.r + '*4', result:nilai * 4 }].forEach(function (z, k) { var c = W.getCell(T.r, k + 1); if (z !== null) c.value = z; c.border = kotak; c.font = huruf(kuat ? 11 : 10, kuat, kuat ? 'FFFFFFFF' : null); if (kuat) c.fill = isi(HIJAU); c.alignment = { horizontal:k < 5 ? 'left' : 'right', vertical:'middle', indent:1 }; if (k > 4) c.numFmt = '#,##0'; }); W.getRow(T.r).height = kuat ? 22 : 18; rs.push(T.r); return T.r++; };
            T.bagian('RINGKASAN'); W.mergeCells(T.r, 1, T.r, 5); ['URAIAN', '', '', '', '', 'IURAN 1% (Rp)', 'IURAN 4% (Rp)'].forEach(function (z, k) { var c = W.getCell(T.r, k + 1); if (z) c.value = z; c.font = huruf(10, true, 'FFFFFFFF'); c.fill = isi(HIJAU); c.border = kotak; c.alignment = { horizontal:'center', vertical:'middle' }; }); W.getRow(T.r).height = 22; T.r++;
            var a0 = garisR('Tagihan menurut BPJS', '', bpjs1);
            if (lagi.length) garisR('Dikurangi A: tertagih lagi', '-H' + baj.A, -n1(lagi, 'bj'));
            if (luput.length) garisR('Ditambah B: ada di INDUK, belum masuk sheet BPKAD', '-H' + baj.B, n1(luput, 'bp'));
            if (tak.length) garisR((tak.some(function (y) { return ntpnB4(y.x); }) ? 'Ditambah C: belum ada di data BPJS' : 'Ditambah C: belum disetor'), '-H' + baj.C, n1(tak, 'bp'));
            if (bedaS.length) garisR('Penyesuaian D: nilainya tidak sesuai', bedaS.length === beda.length ? '-H' + baj.D : '', n1(bedaS, 'bp') - n1(bedaS, 'bj'));
            var sisa = bpkad1 - (bpjs1 - n1(lagi, 'bj') + n1(luput, 'bp') + n1(tak, 'bp') + n1(bedaS, 'bp') - n1(bedaS, 'bj')); if (sisa) garisR('Setoran lain yang tidak dipilih untuk ditagih', '', sisa);
            var a1 = garisR('TAGIHAN MENURUT BPKAD' + (belum ? '' : ' (sama dengan file REKAP)'), 'SUM(F' + a0 + ':F' + (T.r - 1) + ')', bpkad1, true);
            if (belum) { garisR('Dikurangi yang tidak ikut ditagih (' + [takB.length ? 'C' : '', bedaB.length ? 'D' : ''].filter(Boolean).join(' dan ') + ')', (takB.length && takB.length < tak.length) || (bedaB.length && bedaB.length < beda.length) ? '' : [takB.length ? '-F' + baj.C : '', bedaB.length ? '-F' + baj.D : ''].join(''), -belum); garisR('BISA DIBAYAR SEKARANG (sama dengan file REKAP)', 'F' + a1 + '+F' + (T.r - 1), siap, true); }
          }
        }
        return wb;
    }

    /* Excel rapi: REKAP (format resmi), RINCIAN per SKPD, PERLU DICEK (bila ada file BPJS). */
    function unduhTagihanB4(items, cs, judulKecil, tglBayar) {
      muatExcelJS().then(function (ExcelJS) {
        var wb = new ExcelJS.Workbook(); wb.creator = 'SIPATUH BPKAD HSU';
        var HIJAU = 'FF1D4D41', EMAS = 'FFD4A72C', MUDA = 'FFEAF2EE', garis = { style:'thin', color:{ argb:'FFB7C9C1' } }, kotak = { top:garis, left:garis, bottom:garis, right:garis };
        var grup = B4.rekap(items);
        var R = wb.addWorksheet('REKAP', { pageSetup:{ paperSize:9, orientation:'portrait', fitToPage:true, fitToWidth:1, fitToHeight:0, horizontalCentered:true, margins:{ left:0.5, right:0.5, top:0.6, bottom:0.6, header:0.3, footer:0.3 } }, views:[{ showGridLines:false }] });
        R.columns = [{ width:6 }, { width:16 }, { width:40 }, { width:10 }, { width:18 }, { width:20 }];
        var judul = function (r, teks, uk, warna) { R.mergeCells(r, 1, r, 6); var c = R.getCell(r, 1); c.value = teks; c.font = { bold:true, size:uk, color:{ argb:warna || HIJAU } }; c.alignment = { horizontal:'center' }; };
        judul(1, 'PEMERINTAH KABUPATEN HULU SUNGAI UTARA', 11, 'FF333333'); judul(2, 'BADAN PENGELOLAAN KEUANGAN DAN ASET DAERAH', 11, 'FF333333');
        judul(3, (tglBayar ? 'REKAPITULASI PEMBAYARAN' : 'USULAN TAGIHAN') + ' IURAN BPJS KESEHATAN 4% (BAGIAN PEMERINTAH DAERAH)', 13); judul(4, 'TAHUN ANGGARAN ' + t + ' · ' + judulKecil, 10, 'FF666666');
        R.getRow(5).height = 6; for (var c = 1; c <= 6; c++) R.getCell(5, c).border = { bottom:{ style:'medium', color:{ argb:EMAS } } };
        var r = 7, subtot = [], jml = function (l, k) { return l.reduce(function (s, x) { return s + (Number(x[k]) || 0); }, 0); }; // hasil rumus ikut disimpan supaya total tampil walau Excel dibuka tanpa Enable Editing
        ['PNS', 'PPPK'].forEach(function (asn) {
          var gs = grup.filter(function (g) { return g.asn === asn; }); if (!gs.length) return;
          R.mergeCells(r, 1, r, 6); var h = R.getCell(r, 1); h.value = asn === 'PNS' ? 'A. PNS DAN CPNS' : 'B. PPPK'; h.font = { bold:true, size:11, color:{ argb:HIJAU } }; r++;
          R.getRow(r).values = ['NO', 'BULAN BAYAR', 'URAIAN', 'SKPD', 'IURAN 1% (Rp)', 'IURAN 4% (Rp)'];
          R.getRow(r).eachCell(function (c) { c.font = { bold:true, color:{ argb:'FFFFFFFF' }, size:10 }; c.fill = { type:'pattern', pattern:'solid', fgColor:{ argb:HIJAU } }; c.alignment = { horizontal:'center', vertical:'middle', wrapText:true }; c.border = kotak; }); R.getRow(r).height = 22; r++;
          var a = r;
          gs.forEach(function (g, i) { R.getRow(r).values = [i + 1, NB(g.bulan) + ' ' + t, g.uraian, nSk(g), g.nilai, { formula:'E' + r + '*4', result:g.empat }];
            R.getRow(r).eachCell({ includeEmpty:true }, function (c, k) { c.border = kotak; c.font = { size:10 }; if (k >= 5) c.numFmt = '#,##0'; if (k === 1 || k === 4) c.alignment = { horizontal:'center' }; if (i % 2) c.fill = { type:'pattern', pattern:'solid', fgColor:{ argb:'FFF7FAF8' } }; }); r++; });
          R.getRow(r).values = ['', 'JUMLAH ' + (asn === 'PNS' ? 'PNS & CPNS' : 'PPPK'), '', '', { formula:'SUM(E' + a + ':E' + (r - 1) + ')', result:jml(gs, 'nilai') }, { formula:'SUM(F' + a + ':F' + (r - 1) + ')', result:jml(gs, 'empat') }];
          R.mergeCells(r, 2, r, 4); R.getRow(r).eachCell({ includeEmpty:true }, function (c, k) { c.border = kotak; c.font = { bold:true, size:10 }; c.fill = { type:'pattern', pattern:'solid', fgColor:{ argb:MUDA } }; if (k >= 5) c.numFmt = '#,##0'; });
          subtot.push(r); r += 2;
        });
        R.mergeCells(r, 1, r, 4); R.getCell(r, 1).value = 'TOTAL IURAN 4% YANG ' + (tglBayar ? 'DIBAYAR' : 'DIUSULKAN'); R.getCell(r, 5).value = { formula:subtot.map(function (x) { return 'E' + x; }).join('+'), result:jml(grup, 'nilai') }; R.getCell(r, 6).value = { formula:subtot.map(function (x) { return 'F' + x; }).join('+'), result:jml(grup, 'empat') };
        for (c = 1; c <= 6; c++) { var z = R.getCell(r, c); z.font = { bold:true, size:11, color:{ argb:'FFFFFFFF' } }; z.fill = { type:'pattern', pattern:'solid', fgColor:{ argb:HIJAU } }; z.border = kotak; if (c >= 5) z.numFmt = '#,##0'; }
        R.getRow(r).height = 22; r += 2;
        R.mergeCells(r, 1, r, 6); R.getCell(r, 1).value = 'Iuran 4% = iuran 1% x 4. Sumber: data TPP & gaji SIPATUH' + (cs ? ', dicek silang dengan data setoran BPJS' : '') + '. Gaji induk tidak termasuk. Dibuat ' + new Date().toLocaleString('id-ID') + (tglBayar ? ' · ditandai dibayar ' + tglBayar : '') + '.';
        R.getCell(r, 1).font = { italic:true, size:8.5, color:{ argb:'FF777777' } }; R.getCell(r, 1).alignment = { wrapText:true }; R.getRow(r).height = 26;
        // RINCIAN
        var D = wb.addWorksheet('RINCIAN PER SKPD', { views:[{ state:'frozen', ySplit:1 }] });
        var kol = ['NO', 'ASN', 'BULAN BAYAR', 'URAIAN', 'SKPD', 'PEGAWAI', 'IURAN 1% (Rp)', 'IURAN 4% (Rp)'].concat(cs ? ['SETORAN BPJS (Rp)', 'CEK BPJS'] : []);
        D.getRow(1).values = kol; D.getRow(1).eachCell(function (c) { c.font = { bold:true, color:{ argb:'FFFFFFFF' }, size:10 }; c.fill = { type:'pattern', pattern:'solid', fgColor:{ argb:HIJAU } }; c.alignment = { horizontal:'center', vertical:'middle', wrapText:true }; c.border = kotak; }); D.getRow(1).height = 28;
        items.slice().sort(function (a, b) { return (a.asn === b.asn ? 0 : a.asn === 'PNS' ? -1 : 1) || a.bulan - b.bulan || String(a.jenis).localeCompare(b.jenis) || String(a.skpd).localeCompare(b.skpd); }).forEach(function (x, i) {
          var n = i + 2; D.getRow(n).values = [i + 1, x.asn === 'PNS' ? 'PNS & CPNS' : 'PPPK', NB(x.bulan) + ' ' + t, (B4.LABEL[x.jenis] || x.jenis) + (x.tppBulan ? ' ' + NB(x.tppBulan) : ''), x.skpd, x.n || '', x.nilai, { formula:'G' + n + '*4', result:x.nilai * 4 }]
            .concat(cs ? [x.setoran || 0, (TANDA[x.status] || TANDA[''])[1]] : []);
          D.getRow(n).eachCell({ includeEmpty:true }, function (c, k) { c.border = kotak; c.font = { size:10 }; if (k >= 7 && k <= 9) c.numFmt = '#,##0'; if (k === 1 || k === 6) c.alignment = { horizontal:'center' };
            if (cs && (x.status === 'BELUM SETOR' || x.status === 'BEDA')) c.fill = { type:'pattern', pattern:'solid', fgColor:{ argb:'FFFDECEA' } }; });
        });
        var akhir = items.length + 1, tr = akhir + 1;
        D.getRow(tr).values = ['TOTAL', '', '', '', '', '', { formula:'SUM(G2:G' + akhir + ')', result:jml(items, 'nilai') }, { formula:'SUM(H2:H' + akhir + ')', result:jml(items, 'nilai') * 4 }].concat(cs ? [{ formula:'SUM(I2:I' + akhir + ')', result:jml(items, 'setoran') }, ''] : []);
        D.mergeCells(tr, 1, tr, 6); D.getRow(tr).eachCell({ includeEmpty:true }, function (c, k) { c.border = kotak; c.font = { bold:true }; c.fill = { type:'pattern', pattern:'solid', fgColor:{ argb:MUDA } }; if (k >= 7) c.numFmt = '#,##0'; });
        D.autoFilter = { from:'A1', to:{ row:akhir, column:kol.length } };
        [6, 13, 16, 26, 36, 10, 16, 16, 17, 16].slice(0, kol.length).forEach(function (w, i) { D.getColumn(i + 1).width = w; });
        // PERLU DICEK
        if (cs) {
          var P = wb.addWorksheet('PERLU DICEK', { views:[{ state:'frozen', ySplit:1 }] }); P.properties.tabColor = { argb:'FFC00000' };
          P.getRow(1).values = ['NO', 'MASALAH', 'ASN', 'BULAN', 'SKPD / PENYETOR', 'DATA SIPATUH (Rp)', 'SETORAN BPJS (Rp)', 'NTPN', 'KETERANGAN'];
          P.getRow(1).eachCell(function (c) { c.font = { bold:true, color:{ argb:'FFFFFFFF' }, size:10 }; c.fill = { type:'pattern', pattern:'solid', fgColor:{ argb:'FF9C2A1E' } }; c.alignment = { horizontal:'center', vertical:'middle', wrapText:true }; c.border = kotak; }); P.getRow(1).height = 28;
          var L = [];
          HASIL.items.forEach(function (x) { if (x.status === 'BELUM SETOR') L.push(['Ada di data, belum ada setoran BPJS', x.asn, NB(x.bulan), x.skpd, x.nilai, '', '', (B4.LABEL[x.jenis] || x.jenis) + (x.tppBulan ? ' ' + NB(x.tppBulan) : '')]);
            else if (x.status === 'BEDA') L.push(['Nilai setoran beda', x.asn, NB(x.bulan), x.skpd, x.nilai, x.setoran, (x.ntpn || []).join(', '), (B4.LABEL[x.jenis] || x.jenis) + (x.tppBulan ? ' ' + NB(x.tppBulan) : '')]); });
          cs.lebih.forEach(function (o) { L.push(['Ada di BPJS, tidak ada di data', o.asn, NB(o.bulan), o.penyetor, '', o.nilai, o.ntpn, o.ket]); });
          if (!L.length) L.push(['Tidak ada yang perlu dicek', '', '', '', '', '', '', '']);
          L.forEach(function (v, i) { var n = i + 2; P.getRow(n).values = [i + 1].concat(v); P.getRow(n).eachCell({ includeEmpty:true }, function (c, k) { c.border = kotak; c.font = { size:10 }; if (k === 6 || k === 7) c.numFmt = '#,##0'; }); });
          [6, 34, 8, 12, 34, 17, 17, 20, 60].forEach(function (w, i) { P.getColumn(i + 1).width = w; });
        }
        var bl = {}; items.forEach(function (x) { bl[x.bulan] = 1; }); var bs = Object.keys(bl).map(Number).sort(function (a, b) { return a - b; });
        var nama = 'Tagihan_BPJS_4persen_' + t + '_' + NB(bs[0]) + (bs.length > 1 ? '-' + NB(bs[bs.length - 1]) : '') + (tglBayar ? '_dibayar_' + tglBayar : '') + '.xlsx';
        return tulisExcel(wb).then(function (buf) { simpanBlob(new Blob([buf], { type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), nama); });
      }).catch(function (e) { alert(e.message || e); });
    }
  }

  /* ---------- ADMIN ---------- */
  var NAMA_CARA = { TER:'TER digabung gaji (+ rampung)', GOL:'Cara lama: tarif golongan 0/5/15% (final)', FILE:'Cara lama: pakai PPh dari file SKPD' };
  /* ---------- PENGATURAN (khusus BPKAD): aturan per tahun yang wajib diikuti SKPD + kunci TPP per bulan ---------- */
  function vAtur() {
    var t = S.tahun, cad = '<div class="kartu"><h2>Cadangan database</h2><div class="info">Seluruh data SIPATUH disalin otomatis <b>satu kali sehari</b>, saat SIPATUH pertama dibuka hari itu. Yang disimpan 14 salinan otomatis dan 5 salinan manual terakhir, di Google Drive BPKAD dan tidak dibagikan ke siapa pun.</div><div class="baris"><button id="aCadBuat">Buat cadangan sekarang</button></div><div id="aCad">Memuat…</div></div>';
    $('isi').innerHTML = '<div class="kartu"><h2>Aturan hitung TPP tahun ' + t + ' (wajib diikuti semua SKPD)</h2>' +
      '<div class="baris"><label>Cara hitung PPh TPP <select id="aPph"><option value="">— belum ditetapkan —</option><option value="TER">' + NAMA_CARA.TER + '</option><option value="GOL">' + NAMA_CARA.GOL + '</option><option value="FILE">' + NAMA_CARA.FILE + '</option></select></label>' +
      '<label>BPJS 1% pegawai <select id="aBpjs"><option value="OTO">Dihitung SIPATUH: 1% × TPP</option><option value="FILE">Pakai angka BPJS di file SKPD</option></select></label>' +
      '<label>Masa Desember / bulan berhenti <select id="aAkhir"><option value="RAMPUNG">Rampung (hitung setahun)</option><option value="BULANAN">Bulanan (TER biasa)</option></select></label>' +
      '<button id="aSimpan">Simpan aturan ' + t + '</button></div>' +
      '<details class="ket"><summary>Keterangan aturan ini</summary><div class="info">Pilihan ini muncul terkunci di layar SKPD (menu Hitung TPP). Selama cara hitung PPh <b>belum ditetapkan</b>, SKPD tidak bisa menyimpan TPP. Untuk tahun lain, ganti Tahun di kanan atas. TER berlaku bila aturannya sudah jalan; kalau belum, pilih cara lama. BPJS dihitung 1% × nilai TPP dengan batas upah Rp12 juta per bulan, sudah termasuk gaji.</div></details><div id="aInfo"></div></div>' +
      '<div class="kartu"><h2>Batas waktu unggah TPP ' + t + '</h2><div class="baris"><label>TPP Januari–November: paling lambat tanggal <select id="aBtHari"><option value="">belum ditetapkan</option>' + opsi(Array.apply(null, Array(28)).map(function (x, i) { return [i + 1, (i + 1) + ' bulan berikutnya']; })) + '</select></label>' +
      '<label>TPP Desember: paling lambat <input type="date" id="aBtDes" min="' + t + '-12-01" max="' + t + '-12-31"></label><button id="aBtSimpan">Simpan batas waktu</button></div>' +
      '<label class="cek" style="margin:4px 0 12px"><input type="checkbox" id="aBtIngat"> Kirim email pengingat otomatis ke SKPD yang belum mengunggah</label>' +
      '<div class="info">Batas waktu tampil di Beranda SKPD dan di Dasbor, lengkap dengan sisa harinya. SKPD tetap bisa mengunggah sesudah batas, kecuali bulannya dikunci. TPP Desember punya tanggal sendiri karena dibayar sebelum tutup tahun.<br>Email otomatis dikirim 3 hari sebelum, 1 hari sebelum, dan 1 hari sesudah batas, saat SIPATUH pertama kali dibuka pada hari itu.</div><div id="aBtInfo"></div></div>' +
      '<div class="kartu"><h2>Kunci TPP per bulan ' + t + '</h2><div class="info">Setelah laporan bulan itu dibuat, kunci TPP bulan tersebut: SKPD tidak bisa menyimpan/mengganti lagi. BPKAD tetap bisa, dan bisa membuka kunci.</div><div id="aKunci">Memuat…</div></div>' + cad;
    kartuCadangan(); $('aCadBuat').onclick = function () { jalan('Menyalin database…', api('cadangan', { manual:true })).then(kartuCadangan).catch(function (e) { pesan($('aCad'), 'galat', 'Cadangan gagal: ' + esc(e.message)); }); };
    api('getPengaturan', { tahun:t }).then(function (j) { var a = j.atur || {}, B = j.batas;
      if (B) { $('aBtHari').value = B.hari; $('aBtDes').value = B.des; $('aBtIngat').checked = B.ingat; $('aBtInfo').innerHTML = '<div class="' + (B.hari || B.des ? 'info' : 'peringatan') + '">' + (B.hari ? 'Berlaku: tanggal <b>' + B.hari + '</b> bulan berikutnya. ' : 'Batas Januari–November belum ditetapkan. ') + (B.des ? 'TPP Desember: <b>' + tglPanjang(B.des) + '</b>. ' : 'TPP Desember belum ditetapkan. ') + 'Email otomatis: <b>' + (B.ingat ? 'menyala' : 'mati') + '</b>.</div>'; }
      else $('aBtInfo').innerHTML = '<div class="peringatan">Batas waktu perlu Code.gs versi 2.7. Deploy versi baru dulu.</div>';
      $('aPph').value = a.caraPph || ''; $('aBpjs').value = a.caraBpjs || 'OTO'; $('aAkhir').value = a.akhir || 'RAMPUNG';
      $('aInfo').innerHTML = a.caraPph ? '<div class="info">Berlaku: <b>' + NAMA_CARA[a.caraPph] + '</b>' + (a.waktu ? ', ditetapkan ' + esc(a.waktu) + ' oleh ' + esc(a.oleh) : '') + '.</div>' : '<div class="peringatan">Tahun ' + t + ' <b>belum ditetapkan</b>: SKPD belum bisa menyimpan TPP.</div>';
    }).catch(function (e) { pesan($('aInfo'), 'galat', 'Pengaturan belum bisa dibaca: ' + esc(e.message) + '. Pastikan Code.gs terbaru sudah di-Deploy.'); });
    $('aBtSimpan').onclick = function () {
      var x = { tahun:t, hari:$('aBtHari').value, des:$('aBtDes').value, ingat:$('aBtIngat').checked };
      if (x.ingat && !confirm('Nyalakan email pengingat otomatis tahun ' + t + '?\n\nSKPD yang belum mengunggah TPP akan dikirimi email 3 hari sebelum, 1 hari sebelum, dan 1 hari sesudah batas.')) return;
      jalan('Menyimpan…', api('setBatas', x)).then(function () { S.dasbor = null; vAtur(); }).catch(function () {});
    };
    $('aSimpan').onclick = function () {
      var x = { tahun:t, caraPph:$('aPph').value, caraBpjs:$('aBpjs').value, akhir:$('aAkhir').value };
      if (!confirm(x.caraPph ? 'Tetapkan untuk SEMUA SKPD tahun ' + t + ':\n- PPh: ' + NAMA_CARA[x.caraPph] + '\n- BPJS: ' + (x.caraBpjs === 'OTO' ? 'dihitung SIPATUH 1%' : 'angka file') + '\n- Desember: ' + (x.akhir === 'RAMPUNG' ? 'rampung' : 'bulanan') : 'Cara hitung PPh dikosongkan: SKPD tidak bisa menyimpan TPP tahun ' + t + '. Lanjut?')) return;
      jalan('Menyimpan…', api('setPengaturan', x)).then(function () { vAtur(); });
    };
    api('statusKunciTpp', { tahun:t, bulan:1, jenis:'TPP', setahun:true }).then(function (j) { if (j.setahun) return j.setahun;
      return Promise.all([1,2,3,4,5,6,7,8,9,10,11,12].map(function (m) { return api('statusKunciTpp', { tahun:t, bulan:m, jenis:'TPP' }).catch(function () { return { kunci:false, galat:true }; }); })); }).then(function (h) {
      $('aKunci').innerHTML = '<div class="tabel" style="max-height:none"><table><thead><tr><th>Bulan</th><th>TPP bulanan</th><th></th></tr></thead><tbody>' + h.map(function (k, i) {
        return '<tr><td>' + BULAN[i + 1] + '</td><td>' + (k.kunci ? 'Dikunci' + (k.waktu ? ' sejak ' + esc(k.waktu) : '') : 'Terbuka') + '</td><td><button class="ke2 aK" data-m="' + (i + 1) + '" data-k="' + (k.kunci ? 1 : 0) + '">' + (k.kunci ? 'Buka kunci' : 'Kunci') + '</button></td></tr>'; }).join('') + '</tbody></table></div>';
      Array.prototype.forEach.call(document.querySelectorAll('.aK'), function (b) { b.onclick = function () {
        var m = Number(b.dataset.m), kunci = b.dataset.k !== '1';
        if (!confirm((kunci ? 'Kunci' : 'Buka kunci') + ' TPP ' + BULAN[m] + ' ' + t + '?')) return;
        jalan('Menyimpan…', api('kunciTpp', { tahun:t, bulan:m, jenis:'TPP', kunci:kunci })).then(function () { vAtur(); });
      }; });
    });
  }

  function vAdmin() {
    $('isi').innerHTML = '<div class="kartu"><h2>Lihat sebagai</h2><div class="info">Melihat SIPATUH persis seperti yang dilihat akun lain, tanpa perlu akun percobaan. Hanya untuk melihat: tidak ada data yang bisa berubah.</div><div class="baris">' +
      '<label>Peran <select id="lsRole"><option value="SKPD">Operator SKPD</option><option value="ANGGARAN">Anggaran Gaji</option><option value="BPJS">BPJS Kesehatan</option></select></label><label>SKPD <select id="lsSkpd"></select></label><button id="lsBuka">Lihat</button></div></div>' +
      '<div class="kartu"><h2>Tambah / ubah pengguna</h2><div class="baris">' +
      '<label>Username <input id="aUser" placeholder="mis. disdik"></label><label>Nama SKPD (sama persis dengan peta) <select id="aSkpd"></select></label>' +
      '<label>Peran <select id="aRole"><option value="SKPD">SKPD (operator gaji/TPP)</option><option value="ANGGARAN">Anggaran Gaji saja</option><option value="BPJS">BPJS Kesehatan (hanya unduh)</option><option value="ADMIN">Admin BPKAD</option></select></label>' +
      '<label>Email <input id="aEmail" placeholder="boleh kosong, nanti diisi sendiri"></label>' +
      '<label>PIN awal / reset PIN <input id="aPin" placeholder="kosongkan bila tidak diubah"></label>' +
      '<label>Aktif <select id="aAktif"><option value="1">Ya</option><option value="0">Tidak</option></select></label><button id="aSimpan">Simpan</button></div>' +
      '<details class="ket"><summary>Keterangan hak akses dan PIN</summary><div class="info">Mengganti hak akses: klik <b>Ubah</b> di daftar pengguna, pilih Peran, lalu Simpan. Pengguna itu otomatis harus login lagi dengan hak akses baru; PIN-nya tetap. Pengguna baru & PIN yang di-reset <b>wajib ganti PIN</b> saat login berikutnya. Tiap akun juga wajib mengisi email; PIN dan email bisa diubah sendiri lewat tombol <b>Akun Saya</b>. Nama SKPD diambil dari sheet MAP_SATKER (kolom SKPD) di spreadsheet.<br><b>Akun untuk BPJS:</b> isi Username (mis. bpjs), pilih Peran <b>BPJS Kesehatan</b>, isi PIN awal, Simpan. Akun ini hanya bisa mengunduh file yang Anda bagikan di menu BPJS.</div></details></div>' +
      '<div class="kartu"><h2>Akun Anggaran Gaji</h2><div class="info">Satu akun tambahan per SKPD, nama akun = akun SKPD + <b>_anggaran</b> (mis. disdik_anggaran). Akun ini hanya bisa membuka Beranda dan Anggaran Gaji SKPD-nya, sedangkan akun operator SKPD hanya Beranda, Gaji, dan TPP Bulanan. SKPD yang sudah punya dilewati.</div><div class="baris"><button id="kBuat">Buat akun anggaran untuk semua SKPD</button></div><div id="kHasil"></div></div>' +
      '<div class="kartu"><h2>Impor banyak pengguna dari Excel</h2><div class="baris"><label>File Excel pengguna <input type="file" id="iFile" accept=".xlsx,.xls,.csv"></label><button class="ke2" id="iContoh">Unduh contoh format</button></div>' +
      '<details class="ket"><summary>Kolom yang dibaca</summary><div class="info">Kolom yang dibaca: <b>USERNAME</b>, <b>SKPD</b> (atau NAMA SKPD), <b>PIN</b>, dan boleh ada <b>PERAN</b> (SKPD, ANGGARAN, BPJS, atau ADMIN). File dibaca di komputer ini; PIN langsung dikirim ke database dan disimpan teracak, tidak ditampilkan. Username yang sudah ada akan diperbarui (PIN di-reset bila diisi).</div></details><div id="iHasil"></div></div>' +
      '<div class="kartu"><h2>Daftar pengguna</h2><div id="aDaftar">Memuat…</div></div>' +
      '<div class="kartu"><h2>Peta Satker → SKPD</h2><p>Setiap satker di file gaji (mis. SD, Puskesmas, Bagian) dipetakan ke SKPD pemilik anggaran. Ubah langsung di sheet <b>MAP_SATKER</b> pada spreadsheet bila ada satker baru.</p><button class="ke2" id="aPeta">Unduh peta satker</button></div>';
    $('isi').insertBefore($('aDaftar').parentNode, $('isi').children[1]);
    var muatDaftar = function () {
      api('adminUsers').then(function (j) {
        $('aDaftar').innerHTML = '<div class="tabel"><table><thead><tr><th>Username</th><th>SKPD</th><th>Peran</th><th>Email</th><th>Aktif</th><th>Wajib ganti PIN</th><th>Login terakhir</th><th></th></tr></thead><tbody>' +
          j.users.map(function (u) { return '<tr><td>' + esc(u.USERNAME) + '</td><td>' + esc(u.NAMA_SKPD) + '</td><td>' + esc(({ ADMIN:'Admin', SKPD:'Operator SKPD', ANGGARAN:'Anggaran Gaji', BPJS:'BPJS Kesehatan' })[u.ROLE] || u.ROLE) + '</td><td>' + (u.EMAIL ? esc(u.EMAIL) : '<small>belum diisi</small>') + '</td><td>' + (u.AKTIF ? 'Ya' : 'Tidak') + '</td><td>' + (u.WAJIB_GANTI ? 'Ya' : '') + '</td><td>' + tglJam(u.TERAKHIR_LOGIN) + '</td><td><button class="ke2 kecil aUbah" data-u="' + esc(u.USERNAME) + '">Ubah</button></td></tr>'; }).join('') + '</tbody></table></div>';
        $('aDaftar').insertAdjacentHTML('afterbegin', '<div class="info">' + ['ADMIN','SKPD','ANGGARAN','BPJS'].map(function (r) { return ({ ADMIN:'Admin', SKPD:'Operator SKPD', ANGGARAN:'Anggaran Gaji', BPJS:'BPJS Kesehatan' })[r] + ' aktif: <b>' + j.users.filter(function (u) { return u.ROLE === r && u.AKTIF; }).length + '</b>'; }).join(' · ') + '</div>');
        $('aDaftar').querySelectorAll('.aUbah').forEach(function (b) { b.onclick = function () { bukaKartu($('aUser').closest('.kartu'), true);
          var u = j.users.filter(function (x) { return String(x.USERNAME) === b.dataset.u; })[0]; if (!u) return;
          $('aUser').value = u.USERNAME; $('aRole').value = u.ROLE; $('aAktif').value = u.AKTIF ? '1' : '0'; $('aPin').value = ''; $('aEmail').value = u.EMAIL || ''; $('aEmail').dataset.asal = u.USERNAME;
          if (!Array.from($('aSkpd').options).some(function (o) { return o.value === u.NAMA_SKPD; })) $('aSkpd').add(new Option(u.NAMA_SKPD, u.NAMA_SKPD));
          $('aSkpd').value = u.NAMA_SKPD; $('aRole').onchange(); $('aRole').focus(); window.scrollTo(0, 0); }; });
      }).catch(function (e) { pesan($('aDaftar'), 'galat', esc(e.message)); });
    };
    $('lsRole').onchange = function () { $('lsSkpd').disabled = this.value === 'BPJS'; };
    $('lsBuka').onclick = function () { mulaiLihat($('lsRole').value, $('lsSkpd').value); };
    api('daftarSkpd').then(function (j) { $('lsSkpd').innerHTML = opsi(j.skpd); $('aSkpd').innerHTML = opsi(['BPKAD'].concat(j.skpd.filter(function (s) { return s !== 'BPKAD'; }))); });
    muatDaftar();
    $('aRole').onchange = function () { $('aSkpd').disabled = this.value === 'BPJS'; }; // akun BPJS bukan milik SKPD
    $('aSimpan').onclick = function () {
      var d = { USERNAME:$('aUser').value.trim().toLowerCase(), NAMA_SKPD:$('aRole').value === 'BPJS' ? 'BPJS KESEHATAN' : $('aSkpd').value, ROLE:$('aRole').value, PIN:$('aPin').value.trim(), AKTIF:$('aAktif').value === '1' };
      var em = $('aEmail').value.trim(); if (em || $('aEmail').dataset.asal === d.USERNAME) d.EMAIL = em; // dikosongkan hanya bila akun itu sedang diubah lewat tombol Ubah
      jalan('Menyimpan…', api('adminSaveUser', { data:d })).then(function () { alert('Tersimpan.'); $('aPin').value = ''; $('aEmail').value = ''; $('aEmail').dataset.asal = ''; muatDaftar(); });
    };
    $('kBuat').onclick = function () {
      if (!confirm('Buat akun Anggaran Gaji untuk semua SKPD yang belum punya?\n\nFile Excel berisi username dan PIN awal langsung terunduh. PIN hanya bisa dilihat di file itu, jadi simpan baik-baik.')) return;
      jalan('Membuat akun…', api('buatAkunAnggaran')).then(function (j) {
        if (!j.baru.length) return pesan($('kHasil'), 'info', 'Semua SKPD sudah punya akun anggaran (' + j.sudah + ' akun).');
        unduhXlsx('Akun_Anggaran_Gaji_SKPD.xlsx', [{ nama:'AKUN', data:[['NO', 'SKPD', 'USERNAME', 'PIN AWAL (wajib diganti saat login pertama)']].concat(j.baru.map(function (x, i) { return [i + 1, x[1], x[0], x[2]]; })), lebar:[5, 44, 34, 44] }]);
        pesan($('kHasil'), 'info', '<b>' + j.baru.length + ' akun dibuat</b>' + (j.sudah ? ', ' + j.sudah + ' SKPD sudah punya' : '') + '. File Excel berisi username dan PIN awal sudah diunduh. Bagikan ke tiap SKPD masing-masing barisnya saja. Kalau PIN hilang, reset lewat kartu Tambah / ubah pengguna.');
        muatDaftar();
      }).catch(function (e) { pesan($('kHasil'), 'galat', /AKSI_TIDAK_DIKENAL/.test(e.message) ? 'Code.gs belum versi 2.2. Deploy versi baru dulu, lalu klik lagi.' : esc(e.message)); });
    };
    var skpdResmi = [];
    var petaSatker = {};
    api('daftarSkpd').then(function (j) { skpdResmi = ['BPKAD'].concat(j.skpd); });
    api('getMap').then(function (j) { (j.map || []).forEach(function (r) { petaSatker[normalTeks(r[0])] = String(r[1]); }); }).catch(function () {});
    $('iContoh').onclick = function () { unduhXlsx('Contoh_Impor_Pengguna.xlsx', [{ nama:'PENGGUNA', data:[['USERNAME','SKPD','PIN','PERAN'],['disdik','DISDIK','(isi PIN awal)','SKPD'],['amsel','KECAMATAN AMUNTAI SELATAN','(isi PIN awal)','SKPD']], lebar:[16,40,16,10] }]); };
    $('iFile').onchange = function () {
      var f = this.files[0]; if (!f) return;
      bacaFile(f).then(function (wb) {
        var rows = [], cocok = {}; skpdResmi.forEach(function (x) { cocok[normalTeks(x)] = x; });
        wb.SheetNames.forEach(function (nm) {
          var r = barisSheet(wb.Sheets[nm]); var k = cariKepala(r, function (c) { return /^USER( ?NAME)?$/.test(c); }); if (k < 0) return;
          var h = r[k].map(function (c) { return String(c).replace(/\s+/g, ' ').trim().toUpperCase(); });
          var ci = function (re) { for (var i = 0; i < h.length; i++) if (re.test(h[i])) return i; return -1; };
          var I = { u:ci(/^USER( ?NAME)?$/), s:ci(/SKPD|INSTANSI|OPD/), p:ci(/^PIN|PASSWORD|SANDI/), r:ci(/PERAN|ROLE/) };
          for (var i = k + 1; i < r.length; i++) {
            var u = String(r[i][I.u] || '').trim().toLowerCase(); if (!u) continue;
            var sk = I.s >= 0 ? String(r[i][I.s] || '').trim() : '', pin = I.p >= 0 ? String(r[i][I.p] === undefined ? '' : r[i][I.p]).trim() : '';
            var peran = I.r >= 0 && /ADMIN/i.test(String(r[i][I.r])) ? 'ADMIN' : I.r >= 0 && /ANGGARAN|KASUBAG/i.test(String(r[i][I.r])) ? 'ANGGARAN' : 'SKPD';
            var resmi = cocok[normalTeks(sk)] || petaSatker[normalTeks(sk)] || '', masalah = []; // nama lengkap (mis. DINAS PENDIDIKAN DAN KEBUDAYAAN) dicocokkan lewat peta satker
            if (!/^[a-z0-9_.]{3,30}$/.test(u)) masalah.push('username tidak sah');
            if (!resmi) masalah.push('SKPD tidak ada di peta');
            if (pin && pin.length < 6) masalah.push('PIN < 6 karakter');
            rows.push({ u:u, skpd:resmi || sk, pin:pin, peran:peran, masalah:masalah });
          }
        });
        if (!rows.length) return pesan($('iHasil'), 'galat', 'Tidak ada baris terbaca. Pastikan ada kolom USERNAME, SKPD, PIN.');
        var bagus = rows.filter(function (x) { return !x.masalah.length; });
        $('iHasil').innerHTML = '<div class="tabel" style="margin-top:12px"><table><thead><tr><th>No</th><th>Username</th><th>SKPD</th><th>Peran</th><th>PIN</th><th>Status</th></tr></thead><tbody>' +
          rows.map(function (x, i) { return '<tr' + (x.masalah.length ? ' class="merah"' : '') + '><td>' + (i + 1) + '</td><td>' + esc(x.u) + '</td><td>' + esc(x.skpd) + '</td><td>' + x.peran + '</td><td>' + (x.pin ? '••••••' : '(tidak diisi)') + '</td><td>' + (x.masalah.length ? esc(x.masalah.join(', ')) : 'Siap') + '</td></tr>'; }).join('') +
          '</tbody></table></div><div class="baris" style="margin-top:14px"><button id="iSimpan"' + (bagus.length ? '' : ' disabled') + '>Simpan ' + bagus.length + ' pengguna</button></div>' +
          (rows.length - bagus.length ? '<div class="peringatan">' + (rows.length - bagus.length) + ' baris merah tidak akan disimpan. Perbaiki di Excel lalu pilih file lagi.</div>' : '');
        $('iSimpan').onclick = function () {
          if (!confirm('Simpan ' + bagus.length + ' pengguna? Pengguna baru & yang PIN-nya diisi wajib ganti PIN saat login.')) return;
          var gagal = [], n = 0;
          var jalanSatu = function (i) {
            if (i >= bagus.length) { muat(false); $('iFile').value = ''; pesan($('iHasil'), gagal.length ? 'peringatan' : 'info', (bagus.length - gagal.length) + ' pengguna tersimpan.' + (gagal.length ? '<br>Gagal: ' + gagal.map(esc).join('<br>') : '')); muatDaftar(); return; }
            var x = bagus[i]; muat(true, 'Menyimpan ' + (i + 1) + ' dari ' + bagus.length + '…');
            api('adminSaveUser', { data:{ USERNAME:x.u, NAMA_SKPD:x.skpd, ROLE:x.peran, PIN:x.pin, AKTIF:true } }).catch(function (e) { gagal.push(x.u + ': ' + e.message); }).then(function () { jalanSatu(i + 1); });
          };
          jalanSatu(0);
        };
      }).catch(function (e) { pesan($('iHasil'), 'galat', esc(e.message)); });
    };
    $('aPeta').onclick = function () {
      jalan('Mengambil…', api('getMap')).then(function (j) { unduhXlsx('Peta_Satker_SKPD.xlsx', [{ nama:'MAP', data:[['SATKER','SKPD']].concat(j.map), lebar:[60,34] }]); });
    };
  }

  /* ---------- mulai ---------- */
  function init() {
    var ins = typeof NAMA_INSTANSI === 'string' ? NAMA_INSTANSI : '';
    $('namaInstansi').textContent = ins; $('namaInstansi2').textContent = ins;
    document.querySelectorAll('.thn').forEach(function (e) { e.textContent = new Date().getFullYear(); });
    if (typeof LOGO_URL === 'string' && LOGO_URL) ['lambangLogin','lambangAtas'].forEach(function (id) { $(id).classList.add('gambar'); $(id).innerHTML = '<img src="' + esc(LOGO_URL) + '" alt="Lambang Kabupaten Hulu Sungai Utara">'; });
    var th = new Date().getFullYear(), opsiTh = []; for (var y = th - 2; y <= th + 1; y++) opsiTh.push(y);
    $('tahun').innerHTML = opsi(opsiTh, th);
    $('tahun').onchange = function () { S.tahun = Number(this.value); S.bulanDasbor = null; tampil(); };
    $('bMenu').onclick = function () { document.body.classList.toggle('menu-buka'); };
    $('latarGelap').onclick = function () { document.body.classList.remove('menu-buka'); };
    $('fLogin').onsubmit = function (e) {
      e.preventDefault();
      jalan('Masuk…', api('login', { username:$('lUser').value, pin:$('lPin').value })).then(function (j) { S.token = j.token; S.user = j.user; simpanSesi(); $('lPin').value = ''; tampil(); })
        .catch(function (e) { pesan($('lPesan'), 'galat', esc(e.message)); });
    };
    var bukaLupa = function (on) { $('fLupa').classList.toggle('sembunyi', !on); $('fLogin').classList.toggle('sembunyi', on); $('bLupa').classList.toggle('sembunyi', on); $('kIsi').classList.add('sembunyi'); $('kKirim').textContent = 'Kirim kode';
      $('kPesan').innerHTML = ''; $('lPesan').innerHTML = ''; ['kKode','kBaru','kUlang'].forEach(function (i) { $(i).value = ''; }); if (on) { $('kUser').value = $('lUser').value; $('kUser').focus(); } };
    $('bLupa').onclick = function () { bukaLupa(true); }; $('kBatal').onclick = function () { bukaLupa(false); };
    $('kKirim').onclick = function () {
      if (!$('kUser').value.trim()) return pesan($('kPesan'), 'galat', 'Tulis username dulu.');
      jalan('Mengirim kode…', api('lupaPin', { username:$('kUser').value })).then(function (j) { $('kIsi').classList.remove('sembunyi'); $('kKirim').textContent = 'Kirim ulang kode'; pesan($('kPesan'), 'info', esc(j.pesan)); $('kKode').focus(); }).catch(function (e) {
        pesan($('kPesan'), 'galat', /SESI_HABIS|Sesi habis/.test(e.message) ? 'Fitur ini belum aktif. Hubungi admin BPKAD.' : esc(e.message)); });
    };
    $('fLupa').onsubmit = function (e) {
      e.preventDefault(); if ($('kIsi').classList.contains('sembunyi')) return $('kKirim').onclick();
      if (!/^\d{6}$/.test($('kKode').value.trim())) return pesan($('kPesan'), 'galat', 'Kode berisi 6 angka.');
      if ($('kBaru').value !== $('kUlang').value) return pesan($('kPesan'), 'galat', 'PIN baru dan ulangan tidak sama.');
      jalan('Menyimpan…', api('pinDariKode', { username:$('kUser').value, kode:$('kKode').value.trim(), newPin:$('kBaru').value })).then(function () { $('lUser').value = $('kUser').value; bukaLupa(false); $('lPin').value = ''; pesan($('lPesan'), 'info', 'PIN baru tersimpan. Silakan masuk dengan PIN baru.'); $('lPin').focus(); })
        .catch(function (e) { pesan($('kPesan'), 'galat', esc(e.message)); });
    };
    $('fGanti').onsubmit = function (e) {
      e.preventDefault();
      var pin = !!S.user.WAJIB_GANTI, adaEmail = S.user.EMAIL !== undefined, email = $('gEmail').value.trim(), emSaja = !pin && S.user.EMAIL === '', isiPin = !emSaja && ($('gBaru').value || $('gUlang').value); // PIN lama saja diabaikan: bisa terisi sendiri oleh browser
      if (adaEmail) {
        var bagian = email.split(/[,;\s]+/).filter(String);
        if (!bagian.length) return pesan($('gPesan'), 'galat', 'Email wajib diisi.');
        if (bagian.some(function (a) { return !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(a); })) return pesan($('gPesan'), 'galat', 'Alamat email tidak sah. Contoh: dinas@gmail.com');
      }
      var selesai = function (teks) { return function (j) { S.user = j.user; S.akunSaya = false; simpanSesi(); alert(teks); tampil(); }; }, gagal = function (e) { pesan($('gPesan'), 'galat', esc(e.message)); };
      if (!pin && !isiPin) { if (adaEmail) jalan('Menyimpan…', api('setEmail', { email:email })).then(selesai('Email tersimpan.')).catch(gagal); return; }
      if (!$('gLama').value || !$('gBaru').value) return pesan($('gPesan'), 'galat', 'Isi PIN lama dan PIN baru.');
      if ($('gBaru').value !== $('gUlang').value) return pesan($('gPesan'), 'galat', 'PIN baru dan ulangan tidak sama.');
      jalan('Menyimpan…', api('changePin', Object.assign({ oldPin:$('gLama').value, newPin:$('gBaru').value }, adaEmail ? { email:email } : {}))).then(selesai(adaEmail ? 'PIN dan email tersimpan.' : 'PIN berhasil diganti.')).catch(gagal);
    };
    $('gBatal').onclick = function () { if (S.user && !S.user.WAJIB_GANTI && S.user.EMAIL !== '') { S.akunSaya = false; tampil(); } else $('bKeluar').onclick(); };
    $('bKeluar').onclick = function () { if (!bolehPindah()) return; if (S.user && S.user.LIHAT) return selesaiLihat(); S.akunSaya = false; hapusSesi(); S.dasbor = null; tampil(); };
    $('bGantiPin').onclick = function () { S.akunSaya = true; tampil(); };
    bacaSesi(); tampil();
  }
  init();
})();
