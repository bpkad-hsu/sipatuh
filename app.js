/* app.js - tampilan & alur aplikasi Pajak ASN */
(function () {
  'use strict';
  var H = window.Hitung;
  var S = { token:null, user:null, tahun:new Date().getFullYear(), tab:'beranda', hasilTpp:null, hasilRampung:null };
  var BULAN = ['','Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
  var JENIS_GAJI = [['INDUK','Gaji Induk'],['G13','Gaji ke-13'],['THR','THR'],['RAPEL','Rapel / Kekurangan'],['LAIN','Lainnya']];
  var JENIS_TPP = [['TPP','TPP Bulanan'],['TPP13','TPP ke-13'],['THRTPP','THR TPP'],['RAPELTPP','Rapel TPP']];
  var $ = function (id) { return document.getElementById(id); };
  var isAdmin = function () { return S.user && S.user.ROLE === 'ADMIN'; };

  /* ---------- alat bantu ---------- */
  function rp(x) { if (x === null || x === undefined || x === '') return ''; var n = Number(x); return isFinite(n) ? Math.round(n).toLocaleString('id-ID') : String(x); }
  function esc(s) { return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function num(x) { if (typeof x === 'number') return x; var s = String(x || '').replace(/[^\d,.\-]/g, ''); if (/,\d{1,2}$/.test(s) && s.indexOf('.') >= 0) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/[.,](?=\d{3}(\D|$))/g, '').replace(',', '.'); var n = Number(s); return isFinite(n) ? n : 0; }
  function muat(on, teks) { $('muat').classList.toggle('sembunyi', !on); if (teks) $('muatTeks').textContent = teks; }
  function simpanSesi() { try { sessionStorage.setItem('sipatuh', JSON.stringify({ token:S.token, user:S.user })); } catch (e) {} }
  function bacaSesi() { try { var o = JSON.parse(sessionStorage.getItem('sipatuh') || 'null'); if (o) { S.token = o.token; S.user = o.user; } } catch (e) {} }
  function hapusSesi() { S.token = null; S.user = null; try { sessionStorage.removeItem('sipatuh'); } catch (e) {} }
  function pesan(el, jenis, teks) { el.innerHTML = '<div class="' + jenis + '">' + teks + '</div>'; }
  function opsi(arr, pilih) { return arr.map(function (a) { var v = Array.isArray(a) ? a[0] : a, t = Array.isArray(a) ? a[1] : a; return '<option value="' + esc(v) + '"' + (String(v) === String(pilih) ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join(''); }
  function opsiBulan(pilih) { var a = []; for (var i = 1; i <= 12; i++) a.push([i, BULAN[i]]); return opsi(a, pilih || (new Date().getMonth() + 1)); }

  function api(action, data) {
    if (!/^https:\/\/script\.google\.com\//.test(API_URL)) return Promise.reject(new Error('Alamat API belum diisi di config.js.'));
    var body = Object.assign({ action:action, token:S.token }, data || {});
    return fetch(API_URL, { method:'POST', body:JSON.stringify(body) })
      .then(function (r) { return r.json(); })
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
  function nipTeks(v) {
    if (typeof v === 'number') { var s = v.toLocaleString('fullwide', { useGrouping:false }); return { nip:s, rusak:s.length === 18 }; }
    return { nip:String(v || '').replace(/\s/g, ''), rusak:false };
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
  function parseTpp(wb) {
    var hasil = [], rusak = 0, adaPph = false, dilewati = [];
    wb.SheetNames.forEach(function (nm) {
      var rows = barisSheet(wb.Sheets[nm]);
      var k = cariKepala(rows, function (c) { return /NIP/.test(c); }); if (k < 0) return;
      var h = rows[k].map(function (c) { return String(c).replace(/\s+/g, ' ').trim().toUpperCase(); });
      var cari = function (re, kecuali) { for (var i = 0; i < h.length; i++) if (re.test(h[i]) && !(kecuali && kecuali.test(h[i]))) return i; return -1; };
      var I = { nip:cari(/NIP/), nama:cari(/NAMA/), nilai:cari(/NILAI TPP|TPP SEBELUM/), bruto:cari(/^BRUTO/, /BPJS/), bpjs:cari(/BPJS/, /BRUTO/), pph:cari(/PPH/), skpd:cari(/SKPD/) };
      if (I.nilai < 0 && I.bruto < 0) return;
      for (var i = k + 1; i < rows.length; i++) {
        var r = rows[i], n = nipTeks(r[I.nip]);
        if (!/^\d{18}$/.test(n.nip) && !/^[A-Z]{2}\d+/.test(n.nip)) {
          if (n.nip || String(r[I.nama] || '').trim()) dilewati.push('Baris ' + (i + 1) + ' (' + nm + '): NIP "' + esc(n.nip || '(kosong)') + '" ' + esc(String(r[I.nama] || '')));
          continue;
        }
        if (n.rusak) rusak++;
        var pph = I.pph >= 0 ? num(r[I.pph]) : 0; if (I.pph >= 0 && String(r[I.pph]) !== '') adaPph = true;
        var nilai = I.nilai >= 0 ? num(r[I.nilai]) : num(r[I.bruto]) - pph;
        hasil.push({ nip:n.nip, nama:String(r[I.nama] || '').replace(/\s+/g, ' ').trim(), nilai:nilai, bpjs:I.bpjs >= 0 ? num(r[I.bpjs]) : 0, pphFile:pph, skpd:I.skpd >= 0 ? String(r[I.skpd]).trim() : '' });
      }
    });
    return { rows:hasil, nipAngka:rusak, adaPph:adaPph, dilewati:dilewati };
  }

  function unduhXlsx(namaFile, sheets) {
    var wb = XLSX.utils.book_new();
    sheets.forEach(function (s) {
      var ws = XLSX.utils.aoa_to_sheet(s.data);
      ws['!cols'] = (s.lebar || []).map(function (w) { return { wch:w }; });
      XLSX.utils.book_append_sheet(wb, ws, s.nama.slice(0, 31));
    });
    XLSX.writeFile(wb, namaFile);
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
        pot.map(function (r) { return '<tr' + (r._merah ? ' class="merah"' : '') + '>' + kolom.map(function (k) { var v = r[k[0]]; return k[2] === 'n' ? '<td class="n">' + rp(v) + '</td>' : '<td>' + esc(v) + '</td>'; }).join('') + '</tr>'; }).join('') +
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
  function tampil() {
    ['vLogin','vGanti','vUtama'].forEach(function (v) { $(v).classList.add('sembunyi'); });
    if (!S.token) { $('vLogin').classList.remove('sembunyi'); return; }
    if (S.user.WAJIB_GANTI) { $('vGanti').classList.remove('sembunyi'); return; }
    $('vUtama').classList.remove('sembunyi');
    $('hUser').textContent = S.user.NAMA_SKPD;
    $('hPeran').textContent = (isAdmin() ? 'Administrator' : 'Operator SKPD') + ' · ' + S.user.USERNAME;
    var tabs = [['beranda','Beranda'],['gaji','Gaji'],['tpp','Hitung TPP'],['rampung','Estimasi & Rampung'],['pegawai','Pegawai'],['unduh','Unduh']];
    if (isAdmin()) tabs.push(['admin','Pengguna & SKPD']);
    $('tab').innerHTML = tabs.map(function (t) { return '<button data-t="' + t[0] + '" class="' + (S.tab === t[0] ? 'aktif' : '') + '">' + t[1] + '</button>'; }).join('');
    $('tab').querySelectorAll('button').forEach(function (b) { b.onclick = function () { S.tab = b.dataset.t; tampil(); }; });
    ({ beranda:vBeranda, gaji:vGaji, tpp:vTpp, rampung:vRampung, pegawai:vPegawai, unduh:vUnduh, admin:vAdmin })[S.tab]();
  }

  /* ---------- BERANDA ---------- */
  function vBeranda() {
    $('isi').innerHTML = '<div class="kartu"><h2>Data yang sudah masuk tahun ' + S.tahun + '</h2><div id="bGrid">Memuat…</div></div>' +
      '<div class="kartu"><h2>Alur setiap bulan</h2><ol style="margin:0;padding-left:18px;line-height:1.7">' +
      '<li><b>BPKAD</b> mengunggah file gaji se-kabupaten (ekspor SIMGAJI) di menu <b>Gaji</b>.</li>' +
      '<li><b>SKPD</b> mengunggah TPP di menu <b>Hitung TPP</b> → PPh TER per pegawai langsung dihitung → klik <b>Simpan</b>.</li>' +
      '<li>Kapan saja: menu <b>Estimasi & Rampung</b> untuk perkiraan PPh Desember. Bulan Desember: hitungan rampung pasti.</li>' +
      '<li>Pegawai pensiun / meninggal / pindah ke luar kabupaten: tandai di menu <b>Pegawai</b>.</li></ol></div>';
    api('listPeriode', { tahun:S.tahun }).then(function (j) {
      var p = j.periode, sel = function (jd, b, js) { var x = p.filter(function (q) { return q.JENIS_DATA === jd && Number(q.BULAN) === b && q.JENIS === js; })[0]; return x ? '<span class="ok">' + rp(x.JUMLAH_BARIS) + '</span>' : '<span class="tidak">–</span>'; };
      var baris = [['GAJI','INDUK','Gaji Induk'],['GAJI','G13','Gaji ke-13'],['GAJI','THR','THR'],['TPP','TPP','TPP (semua SKPD)'],['TPP','TPP13','TPP ke-13'],['TPP','THRTPP','THR TPP']];
      var h = '<div class="tabel"><table class="grid12"><thead><tr><th style="text-align:left">Data</th>';
      for (var b = 1; b <= 12; b++) h += '<th>' + BULAN[b].slice(0, 3) + '</th>';
      h += '</tr></thead><tbody>' + baris.map(function (x) { var t = '<tr><td style="text-align:left">' + x[2] + '</td>'; for (var b = 1; b <= 12; b++) t += '<td>' + sel(x[0], b, x[1]) + '</td>'; return t + '</tr>'; }).join('') + '</tbody></table></div>';
      $('bGrid').innerHTML = h + '<p style="font-size:12px;color:#667">Angka = jumlah baris pegawai yang tersimpan.</p>';
    }).catch(function (e) { pesan($('bGrid'), 'galat', esc(e.message)); });
  }

  /* ---------- GAJI ---------- */
  function vGaji() {
    var h = '';
    if (isAdmin()) h += '<div class="kartu"><h2>Unggah gaji se-kabupaten (khusus BPKAD)</h2>' +
      '<div class="baris"><label>Bulan <select id="gBln">' + opsiBulan() + '</select></label><label>Jenis <select id="gJns">' + opsi(JENIS_GAJI) + '</select></label>' +
      '<label>File ekspor SIMGAJI (boleh beberapa: PNS, P3K, Pejabat) <input type="file" id="gFile" accept=".xlsx,.xls,.csv" multiple></label></div>' +
      '<div class="info">File dibaca di komputer ini. Yang dikirim ke database hanya kolom yang perlu (NIP, nama, satker, golongan, status keluarga, bruto, PPh gaji, dasar pensiun & THR). NIK, NPWP, rekening, alamat <b>tidak</b> dikirim. Mengunggah ulang bulan & jenis yang sama akan <b>mengganti</b> data PNS/P3K/Pejabat yang ada di file.</div>' +
      '<div id="gHasil"></div></div>';
    h += '<div class="kartu"><h2>Unduh data gaji ' + (isAdmin() ? '(semua / per SKPD)' : 'SKPD ' + esc(S.user.NAMA_SKPD)) + '</h2><div class="baris">' +
      '<label>Bulan <select id="gdBln">' + opsiBulan() + '</select></label><label>Jenis <select id="gdJns">' + opsi(JENIS_GAJI) + '</select></label>' +
      (isAdmin() ? '<label>SKPD <select id="gdSkpd"><option value="">Semua SKPD</option></select></label>' : '') +
      '<button id="gdBtn">Unduh Excel</button></div></div>';
    $('isi').innerHTML = h;
    if (isAdmin()) {
      api('daftarSkpd').then(function (j) { $('gdSkpd').innerHTML = '<option value="">Semua SKPD</option>' + opsi(j.skpd); });
      $('gFile').onchange = function () {
        var files = Array.prototype.slice.call(this.files); if (!files.length) return;
        jalan('Membaca file…', Promise.all(files.map(bacaFile))).then(function (wbs) {
          var rows = [], rusak = 0;
          wbs.forEach(function (wb) { var x = parseGaji(wb); rows = rows.concat(x.rows); rusak += x.nipAngka; });
          var cnt = {}, br = 0, pp = 0; rows.forEach(function (r) { cnt[r[11]] = (cnt[r[11]] || 0) + 1; br += r[7]; pp += r[8]; });
          var el = $('gHasil');
          el.innerHTML = '<div class="ringkas"><div>Pegawai<b>' + rp(rows.length) + '</b></div>' + Object.keys(cnt).map(function (k) { return '<div>' + k + '<b>' + rp(cnt[k]) + '</b></div>'; }).join('') +
            '<div>Total bruto (tanpa tunj. PPh)<b>' + rp(br) + '</b></div><div>Total PPh gaji<b>' + rp(pp) + '</b></div></div>' +
            (rusak ? '<div class="galat">' + rusak + ' NIP terbaca sebagai angka (digit bisa rusak). Simpan ulang file dengan kolom NIP berformat teks.</div>' : '') +
            '<button id="gKirim">Simpan ke database: ' + BULAN[$('gBln').value] + ' ' + S.tahun + ' – ' + $('gJns').selectedOptions[0].text + '</button>';
          $('gKirim').onclick = function () {
            jalan('Menyimpan ' + rows.length + ' pegawai…', api('uploadGaji', { tahun:S.tahun, bulan:Number($('gBln').value), jenis:$('gJns').value, rows:rows })).then(function (j) {
              pesan(el, j.satkerTanpaPeta.length ? 'peringatan' : 'info', 'Tersimpan (' + rp(j.jumlah) + ' baris di ' + j.kode + ').' + (j.satkerTanpaPeta.length ? '<br><b>Satker belum punya SKPD</b> (tambahkan di sheet MAP_SATKER lalu unggah ulang): ' + j.satkerTanpaPeta.map(esc).join('; ') : ''));
            });
          };
        });
      };
    }
    $('gdBtn').onclick = function () {
      var bln = Number($('gdBln').value), jns = $('gdJns').value, skpd = isAdmin() ? $('gdSkpd').value : '';
      jalan('Mengambil data gaji…', api('getGaji', { tahun:S.tahun, bulan:bln, jenis:jns, milikSaja:true, skpd:skpd || undefined })).then(function (j) {
        if (!j.rows.length) return alert('Belum ada data gaji untuk bulan & jenis ini.');
        var data = [['NO','NIP','NAMA','SATKER','SKPD','GOL','KAWIN','JUMLAH ANAK','BRUTO (tanpa tunj. PPh)','PPH GAJI (TUNJ. PPH)','DASAR PENSIUN (GP+TK)','DASAR THR','ASN']];
        j.rows.forEach(function (r, i) { data.push([i + 1].concat(r.slice(1, 13))); });
        unduhXlsx('Gaji_' + S.tahun + '_' + ('0' + bln).slice(-2) + '_' + jns + (skpd || (isAdmin() ? '_SEMUA' : '_' + S.user.NAMA_SKPD)) + '.xlsx', [{ nama:'Gaji', data:data, lebar:[5,20,30,34,26,5,6,6,16,14,14,14,8] }]);
      });
    };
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
    $('isi').innerHTML = '<div class="kartu"><h2>Hitung PPh TPP (TER digabung gaji)</h2>' +
      '<div class="baris"><label>Bulan <select id="tBln">' + opsiBulan() + '</select></label><label>Jenis <select id="tJns">' + opsi(JENIS_TPP) + '</select></label>' +
      '<label>Cara hitung PPh <select id="tMode"><option value="TER">TER – digabung gaji (+ rampung Desember)</option><option value="GOL">Cara lama – tarif golongan 0% / 5% / 15% (final)</option><option value="FILE">Cara lama – pakai PPh dari file (sudah dibayar)</option></select></label>' +
      (isAdmin() ? '<label>SKPD <select id="tSkpd"><option value="__FILE__">Sesuai kolom SKPD di file (banyak SKPD)</option></select></label>' : '') +
      '<label>Masa Desember / bulan berhenti <select id="tAkhir"><option value="RAMPUNG">Rampung (hitung setahun)</option><option value="BULANAN">Bulanan (TER biasa)</option></select></label>' +
      '<label>File TPP <input type="file" id="tFile" accept=".xlsx,.xls,.csv"></label><button class="ke2" id="tTemplate">Unduh template TPP</button></div>' +
      '<div class="info">Isi cukup <b>NIP, Nama, Nilai TPP (sebelum pajak), BPJS</b>. Format lama (BRUTO, BPJS, PPH 21, DIBAYARKAN) juga bisa: nilai TPP = BRUTO − PPH 21. ' +
      '<b>Cara TER</b>: digabung gaji, bulan <b>Desember</b> (atau bulan pegawai berhenti) otomatis dihitung <b>rampung</b>. <b>Cara lama</b>: PPh final tarif golongan, tidak ikut rampung. <b>Salah unggah?</b> Perbaiki file lalu unggah & simpan ulang bulan dan jenis yang sama: data SKPD Anda bulan itu <b>diganti seluruhnya</b>.</div><div id="tHasil"></div></div>';
    if (isAdmin()) api('daftarSkpd').then(function (j) { $('tSkpd').innerHTML = '<option value="__FILE__">Sesuai kolom SKPD di file (banyak SKPD)</option>' + opsi(j.skpd); });
    var aturAkhir = function () { $('tAkhir').parentNode.style.display = $('tMode').value === 'TER' ? '' : 'none'; };
    $('tMode').onchange = aturAkhir; aturAkhir();
    $('tTemplate').onclick = function () {
      unduhXlsx('Template_TPP.xlsx', [{ nama:'TPP', data:[['NO','NIP','NAMA','NILAI TPP (sebelum pajak)','BPJS','PPH 21 (isi hanya untuk data lama)'], [1,'197708221997032004','CONTOH NAMA PEGAWAI',3200000,32000,'']], lebar:[5,22,32,22,12,28] }]);
    };
    $('tFile').onchange = function () {
      var f = this.files[0]; if (!f) return;
      var bln = Number($('tBln').value), jns = $('tJns').value, mode = $('tMode').value, akhir = $('tAkhir').value;
      var skpdPilih = isAdmin() ? $('tSkpd').value : S.user.NAMA_SKPD;
      var dataFile;
      jalan('Membaca file TPP…', bacaFile(f)).then(function (wb) {
        dataFile = parseTpp(wb);
        if (!dataFile.rows.length) throw new Error('Tidak ada baris TPP yang terbaca. Pastikan ada kolom NIP dan NILAI TPP (atau BRUTO).');
        if (mode === 'FILE' && !dataFile.adaPph) throw new Error('Cara "pakai PPh dari file" butuh kolom PPH 21 di file.');
        return jalan('Mengambil data gaji & status pegawai…', api('getTahunan', { tahun:S.tahun, nips:dataFile.rows.map(function (r) { return r.nip; }) }));
      }).then(function (t) {
        S.hasilTpp = hitungTpp(dataFile, t, bln, jns, mode, skpdPilih, akhir);
        tampilHasilTpp(bln, jns);
      }).catch(function (e) { pesan($('tHasil'), 'galat', esc(e.message)); });
    };
  }

  function hitungTpp(dataFile, t, bln, jns, mode, skpdPilih, akhir) {
    var P = susunPegawai(t), hitungNip = {};
    dataFile.rows.forEach(function (r) { hitungNip[r.nip] = (hitungNip[r.nip] || 0) + 1; });
    function kunciNama(s) { return String(s || '').toUpperCase().replace(/,.*$/, '').replace(/\b(H|HJ|DR|DRS|IR|S|M|A|ST|SE|SH|SPD|SKM|SKEP|AMD|AM|SKOM|SIP|SSOS|MM|MPD|MSI|MH|NS)\b\.?/g, '').replace(/[^A-Z]/g, ''); }
    var hasil = dataFile.rows.map(function (r) {
      var p = P[r.nip] || { nip:r.nip, nama:r.nama, asn:H.asnDariNip(r.nip), bulan:{}, status:'TK/0', statusOto:'TK/0', berhenti:null };
      var b = p.bulan[bln] || {};
      var skpd = skpdPilih === '__FILE__' ? r.skpd : skpdPilih;
      var o = { nip:r.nip, nama:r.nama || p.nama, skpd:skpd, asn:p.asn, gol:p.gol || '', nilai:r.nilai, bpjs:r.bpjs, status:p.status, kategori:H.KATEGORI[p.status] || 'A',
        brutoGaji:b.brutoGaji || 0, pphGaji:b.pphGaji || 0, catatan:[] };
      if (!P[r.nip]) o.catatan.push('NIP TIDAK DITEMUKAN di data gaji tahun ini (cek salah ketik)');
      else if (!b.adaInduk) o.catatan.push('Gaji bulan ini tidak ditemukan');
      if (hitungNip[r.nip] > 1) o.catatan.push('NIP GANDA di file (' + hitungNip[r.nip] + ' baris)');
      if (P[r.nip] && r.nama && p.nama) {
        var a1 = kunciNama(r.nama), a2 = kunciNama(p.nama);
        if (a1 && a2 && a1.indexOf(a2.slice(0, 5)) < 0 && a2.indexOf(a1.slice(0, 5)) < 0) o.catatan.push('NAMA BEDA dengan data gaji: ' + p.nama);
      }
      var lainNilai = 0, lainPph = 0;
      Object.keys(b.tppPerJenis || {}).forEach(function (j) { if (j !== jns) { lainNilai += b.tppPerJenis[j].nilai; lainPph += b.tppPerJenis[j].pph; } });
      var terakhir = akhir !== 'BULANAN' && (bln === 12 || (p.berhenti && p.berhenti.bulan === bln));
      if (p.berhenti && p.berhenti.bulan < bln) o.catatan.push('Pegawai sudah ' + p.berhenti.status + ' (bulan ' + p.berhenti.bulan + ')');
      if (mode === 'FILE') { o.pph = r.pphFile; o.metode = 'FILE'; o.catatan.push('Cara lama (final)'); }
      else if (mode === 'GOL') {
        var gol = p.gol || '', tg = H.tarifGolongan(gol, p.asn);
        o.metode = 'GOL'; o.tarif = tg;
        if (tg === null) { o.pph = 0; o.catatan.push('Golongan tidak diketahui (' + (gol || 'tidak ada di data gaji') + '): PPh belum dihitung'); }
        else { o.pph = Math.floor(r.nilai * tg); o.catatan.push('Cara lama gol. ' + gol + ' (final)'); }
      }
      else if (terakhir) {
        // rampung: ganti TPP jenis ini di bulan ini dengan isi file
        var pp = JSON.parse(JSON.stringify(p)); var bb = pp.bulan[bln] || (pp.bulan[bln] = { brutoGaji:0, pphGaji:0, dasarPensiun:0, dasarThr:0, brutoInduk:0, ekstraGaji:0, adaInduk:false, tppPerJenis:{} });
        bb.tppPerJenis = bb.tppPerJenis || {}; bb.tppPerJenis[jns] = { nilai:r.nilai, pph:0 };
        bb.nilaiTpp = 0; bb.pphTpp = 0; bb.nilaiTppRutin = 0;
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
      o.ket = o.catatan.join('; '); o._merah = o.catatan.some(function (c) { return /tidak ditemukan|TIDAK DITEMUKAN|GANDA|NAMA BEDA|di luar|LEBIH|sudah|cek|Golongan tidak/.test(c); });
      o._fatal = o.catatan.some(function (c) { return /TIDAK DITEMUKAN|GANDA|NAMA BEDA/.test(c); });
      return o;
    });
    return { bln:bln, jns:jns, mode:mode, rows:hasil, skpdPilih:skpdPilih, dilewati:dataFile.dilewati || [] };
  }

  function tampilHasilTpp(bln, jns) {
    var R = S.hasilTpp, rows = R.rows, tot = { nilai:0, pph:0, bruto:0, bpjs:0, bayar:0 }, masalah = 0;
    rows.forEach(function (r) { tot.nilai += r.nilai; tot.pph += r.pph || 0; tot.bruto += r.brutoTpp; tot.bpjs += r.bpjs; tot.bayar += r.dibayar; if (r._merah) masalah++; });
    var el = $('tHasil');
    el.innerHTML = '<div class="ringkas"><div>Pegawai<b>' + rp(rows.length) + '</b></div><div>Nilai TPP<b>' + rp(tot.nilai) + '</b></div><div>PPh TPP (' + ({ TER:'TER', GOL:'tarif golongan', FILE:'dari file' })[R.mode] + ')<b>' + rp(tot.pph) + '</b></div>' +
      '<div>Bruto TPP<b>' + rp(tot.bruto) + '</b></div><div>BPJS<b>' + rp(tot.bpjs) + '</b></div><div>Dibayarkan<b>' + rp(tot.bayar) + '</b></div></div>' +
      (masalah ? '<div class="peringatan">' + masalah + ' baris perlu dicek (warna merah, lihat kolom Keterangan). Ketik <b>TIDAK DITEMUKAN</b>, <b>GANDA</b> atau <b>NAMA BEDA</b> di kotak cari untuk menyaring.</div>' : '') +
      (R.dilewati.length ? '<div class="galat"><b>' + R.dilewati.length + ' baris tidak dibaca</b> karena NIP tidak 18 angka:<br>' + R.dilewati.slice(0, 20).join('<br>') + (R.dilewati.length > 20 ? '<br>…' : '') + '</div>' : '') +
      '<div class="baris"><button id="tSimpan">Simpan ke database: ' + BULAN[bln] + ' ' + S.tahun + ' – ' + jns + '</button><button class="ke2" id="tUnduh">Unduh hasil Excel</button></div><div id="tTabel"></div>';
    tabel($('tTabel'), [['nip','NIP'],['nama','Nama'],['skpd','SKPD'],['gol','Gol'],['status','PTKP'],['kategori','TER'],['brutoGaji','Bruto gaji','n'],['nilai','Nilai TPP','n'],['tarifTeks','Tarif'],['pphGaji','PPh gaji','n'],['pph','PPh TPP','n'],['brutoTpp','Bruto TPP','n'],['bpjs','BPJS','n'],['dibayar','Dibayarkan','n'],['ket','Keterangan']], rows);
    $('tSimpan').onclick = function () {
      if (R.skpdPilih === '__FILE__' && rows.some(function (r) { return !r.skpd; })) return alert('Ada baris tanpa SKPD di file. Isi kolom SKPD atau pilih satu SKPD.');
      var fatal = rows.filter(function (r) { return r._fatal; }).length;
      if ((fatal || R.dilewati.length) && !confirm('Masih ada ' + fatal + ' baris NIP bermasalah (tidak ditemukan / ganda / nama beda)' + (R.dilewati.length ? ' dan ' + R.dilewati.length + ' baris tidak terbaca' : '') + '.\n\nSebaiknya perbaiki file lalu unggah ulang.\nTetap simpan sekarang?')) return;
      var kirim = rows.map(function (r) { return [r.nip, r.nama, r.skpd, r.nilai, r.bpjs, r.pph || 0, r.brutoTpp, r.metode, r.kategori, r.status, r.asn]; });
      var data = { tahun:S.tahun, bulan:R.bln, jenis:R.jns, rows:kirim };
      if (isAdmin()) { if (R.skpdPilih === '__FILE__') data.bulk = true; else data.skpd = R.skpdPilih; }
      jalan('Menyimpan…', api('saveTpp', data)).then(function (j) { alert('Tersimpan: ' + rp(j.jumlah) + ' pegawai (' + j.kode + ').'); });
    };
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
        var rek = {};
        rows.forEach(function (r) { var x = rek[r.skpd] || (rek[r.skpd] = { skpd:r.skpd, n:0, setahun:0, dipotong:0, akhir:0, gaji:0, tpp:0 }); x.n++; x.setahun += r.pphSetahun; x.dipotong += r.dipotong; x.akhir += r.pphAkhir; x.gaji += Number(r.pphGajiAkhir) || 0; x.tpp += Number(r.pphTppAkhir) || 0; });
        var rk = Object.keys(rek).sort().map(function (k) { return rek[k]; });
        var T = rk.reduce(function (a, x) { a.n += x.n; a.akhir += x.akhir; a.tpp += x.tpp; a.gaji += x.gaji; return a; }, { n:0, akhir:0, tpp:0, gaji:0 });
        $('rHasil').innerHTML = '<div class="ringkas"><div>Pegawai<b>' + rp(T.n) + '</b></div><div>PPh masa terakhir (total)<b>' + rp(T.akhir) + '</b></div><div>…dari PPh gaji Des (aplikasi gaji)<b>' + rp(T.gaji) + '</b></div><div>…sisanya PPh TPP Des<b>' + rp(T.tpp) + '</b></div></div>' +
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
    $('isi').innerHTML = '<div class="kartu"><h2>Cari pegawai</h2><div class="baris"><label>NIP <input id="pNip" maxlength="18" style="min-width:220px"></label><button id="pCari">Cari</button></div><div id="pHasil"></div></div>';
    $('pCari').onclick = function () {
      var nip = $('pNip').value.replace(/\s/g, '');
      if (!/^\d{18}$/.test(nip)) return alert('NIP harus 18 angka.');
      jalan('Mencari…', api('getTahunan', { tahun:S.tahun, nips:[nip] })).then(function (t) {
        var p = susunPegawai(t)[nip];
        if (!p) return pesan($('pHasil'), 'peringatan', 'NIP tidak ditemukan di data ' + S.tahun + '.');
        var bl = '';
        for (var m = 1; m <= 12; m++) { var b = p.bulan[m]; bl += '<tr><td>' + BULAN[m] + '</td>' + (b ? '<td class="n">' + rp(b.brutoGaji) + '</td><td class="n">' + rp(b.pphGaji) + '</td><td class="n">' + rp(b.nilaiTpp) + '</td><td class="n">' + rp(b.pphTpp) + '</td>' : '<td colspan="4" class="tidak">belum ada data</td>') + '</tr>'; }
        var st = p.berhenti || { status:'AKTIF', bulan:12, disetahunkan:false };
        $('pHasil').innerHTML = '<div class="ringkas"><div>Nama<b>' + esc(p.nama) + '</b></div><div>SKPD<b>' + esc(p.skpd) + '</b></div><div>ASN<b>' + p.asn + '</b></div><div>PTKP dipakai<b>' + p.status + '</b><small>otomatis: ' + p.statusOto + '</small></div></div>' +
          '<div class="tabel"><table><thead><tr><th>Bulan</th><th>Bruto gaji</th><th>PPh gaji</th><th>Nilai TPP</th><th>PPh TPP</th></tr></thead><tbody>' + bl + '</tbody></table></div>' +
          '<h3>Koreksi status PTKP</h3><div class="baris"><label>Status PTKP <select id="pPtkp"><option value="">(otomatis: ' + p.statusOto + ')</option>' + opsi(['TK/0','TK/1','TK/2','TK/3','K/0','K/1','K/2','K/3'], p.ptkpKoreksi) + '</select></label>' +
          '<label>Alasan <input id="pAlasan" placeholder="mis. surat ket. kecamatan suami tidak berpenghasilan" style="min-width:320px"></label><button id="pPtkpBtn">Simpan PTKP</button></div>' +
          '<h3>Status kepegawaian</h3><div class="baris"><label>Status <select id="pSt">' + opsi([['AKTIF','Aktif'],['PENSIUN','Pensiun'],['MENINGGAL','Meninggal'],['PINDAH_LUAR','Pindah ke luar kabupaten']], st.status) + '</select></label>' +
          '<label>Bulan terakhir dibayar <select id="pBln">' + opsiBulan(st.bulan) + '</select></label>' +
          '<label style="flex-direction:row;align-items:center;gap:6px"><input type="checkbox" id="pSet" ' + (st.disetahunkan ? 'checked' : '') + ' style="min-width:0"> Disetahunkan (konfirmasi KPP, mis. meninggal)</label>' +
          '<label>Catatan <input id="pCat"></label><button id="pStBtn">Simpan status</button></div>' +
          '<div class="info">Pindah antar-SKPD di kabupaten ini <b>tidak</b> perlu ditandai: data dicocokkan lewat NIP, rampung tetap di Desember.</div>';
        $('pPtkpBtn').onclick = function () { jalan('Menyimpan…', api('setPtkp', { data:{ NIP:nip, STATUS_PTKP:$('pPtkp').value, ALASAN:$('pAlasan').value } })).then(function () { alert('PTKP tersimpan. Hitung ulang TPP/rampung bila perlu.'); }); };
        $('pStBtn').onclick = function () { jalan('Menyimpan…', api('setStatus', { data:{ NIP:nip, NAMA:p.nama, STATUS:$('pSt').value, BULAN_TERAKHIR:Number($('pBln').value), DISETAHUNKAN:$('pSet').checked, CATATAN:$('pCat').value } })).then(function () { alert('Status tersimpan.'); }); };
      });
    };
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

  /* ---------- ADMIN ---------- */
  function vAdmin() {
    $('isi').innerHTML = '<div class="kartu"><h2>Tambah / ubah pengguna</h2><div class="baris">' +
      '<label>Username <input id="aUser" placeholder="mis. disdik"></label><label>Nama SKPD (sama persis dengan peta) <select id="aSkpd"></select></label>' +
      '<label>Peran <select id="aRole"><option value="SKPD">SKPD</option><option value="ADMIN">Admin BPKAD</option></select></label>' +
      '<label>PIN awal / reset PIN <input id="aPin" placeholder="kosongkan bila tidak diubah"></label>' +
      '<label>Aktif <select id="aAktif"><option value="1">Ya</option><option value="0">Tidak</option></select></label><button id="aSimpan">Simpan</button></div>' +
      '<div class="info">Pengguna baru & PIN yang di-reset <b>wajib ganti PIN</b> saat login berikutnya. Nama SKPD diambil dari sheet MAP_SATKER (kolom SKPD) di spreadsheet.</div></div>' +
      '<div class="kartu"><h2>Daftar pengguna</h2><div id="aDaftar">Memuat…</div></div>' +
      '<div class="kartu"><h2>Peta Satker → SKPD</h2><p>Setiap satker di file gaji (mis. SD, Puskesmas, Bagian) dipetakan ke SKPD pemilik anggaran. Ubah langsung di sheet <b>MAP_SATKER</b> pada spreadsheet bila ada satker baru.</p><button class="ke2" id="aPeta">Unduh peta satker</button></div>';
    var muatDaftar = function () {
      api('adminUsers').then(function (j) {
        $('aDaftar').innerHTML = '<div class="tabel"><table><thead><tr><th>Username</th><th>SKPD</th><th>Peran</th><th>Aktif</th><th>Wajib ganti PIN</th><th>Login terakhir</th></tr></thead><tbody>' +
          j.users.map(function (u) { return '<tr><td>' + esc(u.USERNAME) + '</td><td>' + esc(u.NAMA_SKPD) + '</td><td>' + u.ROLE + '</td><td>' + (u.AKTIF ? 'Ya' : 'Tidak') + '</td><td>' + (u.WAJIB_GANTI ? 'Ya' : '') + '</td><td>' + esc(u.TERAKHIR_LOGIN) + '</td></tr>'; }).join('') + '</tbody></table></div>';
      }).catch(function (e) { pesan($('aDaftar'), 'galat', esc(e.message)); });
    };
    api('daftarSkpd').then(function (j) { $('aSkpd').innerHTML = opsi(['BPKAD'].concat(j.skpd.filter(function (s) { return s !== 'BPKAD'; }))); });
    muatDaftar();
    $('aSimpan').onclick = function () {
      var d = { USERNAME:$('aUser').value.trim().toLowerCase(), NAMA_SKPD:$('aSkpd').value, ROLE:$('aRole').value, PIN:$('aPin').value.trim(), AKTIF:$('aAktif').value === '1' };
      jalan('Menyimpan…', api('adminSaveUser', { data:d })).then(function () { alert('Tersimpan.'); $('aPin').value = ''; muatDaftar(); });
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
    $('tahun').onchange = function () { S.tahun = Number(this.value); tampil(); };
    $('fLogin').onsubmit = function (e) {
      e.preventDefault();
      jalan('Masuk…', api('login', { username:$('lUser').value, pin:$('lPin').value })).then(function (j) { S.token = j.token; S.user = j.user; simpanSesi(); $('lPin').value = ''; tampil(); })
        .catch(function (e) { pesan($('lPesan'), 'galat', esc(e.message)); });
    };
    $('fGanti').onsubmit = function (e) {
      e.preventDefault();
      if ($('gBaru').value !== $('gUlang').value) return pesan($('gPesan'), 'galat', 'PIN baru dan ulangan tidak sama.');
      jalan('Menyimpan…', api('changePin', { oldPin:$('gLama').value, newPin:$('gBaru').value })).then(function (j) { S.user = j.user; simpanSesi(); ['gLama','gBaru','gUlang'].forEach(function (i) { $(i).value = ''; }); alert('PIN berhasil diganti.'); tampil(); })
        .catch(function (e) { pesan($('gPesan'), 'galat', esc(e.message)); });
    };
    $('bKeluar').onclick = function () { hapusSesi(); tampil(); };
    $('bGantiPin').onclick = function () { S.user.WAJIB_GANTI = true; tampil(); };
    bacaSesi(); tampil();
  }
  init();
})();
