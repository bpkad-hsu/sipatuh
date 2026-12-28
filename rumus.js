/* SIPATUH - mengisi hasil rumus ke file Excel yang dibuat (ExcelJS), supaya angka langsung tampil
   walau file dibuka di Protected View, HP, atau pratinjau email. Rumusnya tetap ada dan tetap dihitung ulang oleh Excel.
   Rumus yang tidak dikenali dibiarkan apa adanya. Pakai: isiRumus(workbook) tepat sebelum writeBuffer. */
(function (root) {
  'use strict';
  function kolom(s) { var n = 0; for (var i = 0; i < s.length; i++) n = n * 26 + s.charCodeAt(i) - 64; return n; }
  function token(f) {
    var re = /\s*(?:('(?:[^']|'')+'|[A-Za-z_][A-Za-z0-9_.]*)!|(\$?[A-Z]{1,3}\$?\d+)(?![A-Za-z0-9_(])|([A-Z][A-Z0-9.]*)(?=\()|(\d+(?:\.\d+)?)|"((?:[^"]|"")*)"|(<>|<=|>=|[-+*\/%=<>(),:&]))/gy, out = [], m, p = 0;
    f = String(f).trim();
    while (p < f.length) { re.lastIndex = p; m = re.exec(f); if (!m) throw new Error('rumus'); p = re.lastIndex;
      if (m[1] !== undefined) out.push({ t:'S', v:m[1].charAt(0) === "'" ? m[1].slice(1, -1).replace(/''/g, "'") : m[1] });
      else if (m[2] !== undefined) { var q = /([A-Z]+)(\d+)/.exec(m[2].replace(/\$/g, '')); out.push({ t:'C', c:kolom(q[1]), r:Number(q[2]) }); }
      else if (m[3] !== undefined) out.push({ t:'F', v:m[3] }); else if (m[4] !== undefined) out.push({ t:'N', v:Number(m[4]) });
      else if (m[5] !== undefined) out.push({ t:'T', v:m[5].replace(/""/g, '"') }); else out.push({ t:'O', v:m[6] }); }
    return out;
  }
  function isiRumus(wb) {
    var rumus = new Map(), jadi = new Map(), jalan = new Set(), indeks = new Map(), n = 0, lewat = 0;
    var kunci = function (ws, r, c) { return ws.id + '|' + r + '|' + c; };
    wb.worksheets.forEach(function (ws) { ws.eachRow({ includeEmpty:false }, function (row, r) { row.eachCell({ includeEmpty:false }, function (cell, c) {
      if (cell.isMerged && cell.master !== cell) return; var v = cell.value; if (!v || typeof v !== 'object' || !('formula' in v || 'sharedFormula' in v)) return;
      rumus.set(kunci(ws, r, c), { ws:ws, cell:cell, f:cell.formula, v:v }); }); }); });
    function biasa(v) { if (v === undefined || v === null) return null; if (typeof v !== 'object') return v; if (v instanceof Date) return v;
      if (v.richText) return v.richText.map(function (x) { return x.text; }).join(''); if ('text' in v) return v.text; throw new Error('isi sel'); }
    function sel(ws, r, c) { var k = kunci(ws, r, c); if (rumus.has(k)) return hitung(k); var row = ws.findRow(r), x = row && row.findCell(c); return x ? biasa(x.value) : null; }
    function hitung(k) { if (jadi.has(k)) { var j = jadi.get(k); if (j instanceof Error) throw j; return j; } if (jalan.has(k)) throw new Error('melingkar'); jalan.add(k);
      var o = rumus.get(k), h; try { try { h = nilai(o.f, o.ws); } catch (e0) { if (!('result' in o.v) || o.v.result === undefined || o.v.result === null) throw e0; h = biasa(o.v.result); } } catch (e) { jalan.delete(k); jadi.set(k, e instanceof Error ? e : new Error('rumus')); throw e; }
      jalan.delete(k); jadi.set(k, h); return h; }
    var angka = function (v) { if (v === null || v === '') { if (v === '') throw new Error('teks'); return 0; } if (v === true) return 1; if (v === false) return 0; if (typeof v !== 'number' || !isFinite(v)) throw new Error('bukan angka'); return v; };
    var sama = function (a, b) { if (a === null && b === null) return true; if (a === null) a = typeof b === 'number' ? 0 : ''; if (b === null) b = typeof a === 'number' ? 0 : ''; return typeof a === typeof b && (typeof a === 'string' ? a.toLowerCase() === b.toLowerCase() : a === b); };
    var isi = function (g) { var out = [], akhir = Math.min(g.r2, g.ws.rowCount); for (var r = g.r1; r <= akhir; r++) for (var c = g.c1; c <= g.c2; c++) out.push(sel(g.ws, r, c)); return out; };
    var idx = function (g, s) { var kk = [g.ws.id, g.r1, g.c1, g.r2, g.c2, s ? [s.ws.id, s.r1, s.c1].join() : ''].join('|'); if (indeks.has(kk)) return indeks.get(kk); if (g.c1 !== g.c2) throw new Error('rentang');
      var m = new Map(), akhir = Math.min(g.r2, g.ws.rowCount); for (var r = g.r1; r <= akhir; r++) { var a = sel(g.ws, r, g.c1); if (a === null) continue; var q = typeof a + '|' + String(a).toLowerCase(), z = s ? sel(s.ws, s.r1 + r - g.r1, s.c1) : 1; m.set(q, (m.get(q) || 0) + (typeof z === 'number' ? z : 0)); }
      indeks.set(kk, m); return m; };
    var syarat = function (v) { if (typeof v === 'string' && v !== '' && !/^[<>=]|[*?~]/.test(v) && isNaN(Number(v))) return 'string|' + v.toLowerCase(); throw new Error('syarat'); };
    function nilai(f, ws0) {
      var T = token(f), i = 0, lihat = function (v) { return T[i] && T[i].t === 'O' && T[i].v === v; }, harus = function (v) { if (!lihat(v)) throw new Error('rumus'); i++; };
      var tunggal = function (v) { if (v && v.rentang) { if (v.r1 !== v.r2 || v.c1 !== v.c2) throw new Error('rentang'); return sel(v.ws, v.r1, v.c1); } return v; };
      function banding() { var a = tambah(), op; while (T[i] && T[i].t === 'O' && ['=', '<>', '<', '>', '<=', '>='].indexOf(T[i].v) >= 0) { op = T[i++].v; var x = tunggal(a), y = tunggal(tambah());
        a = op === '=' ? sama(x, y) : op === '<>' ? !sama(x, y) : op === '<' ? angka(x) < angka(y) : op === '>' ? angka(x) > angka(y) : op === '<=' ? angka(x) <= angka(y) : angka(x) >= angka(y); } return a; }
      function tambah() { var a = kali(); while (lihat('+') || lihat('-')) { var op = T[i++].v, x = angka(tunggal(a)), y = angka(tunggal(kali())); a = op === '+' ? x + y : x - y; } return a; }
      function kali() { var a = satu(); while (lihat('*') || lihat('/')) { var op = T[i++].v, x = angka(tunggal(a)), y = angka(tunggal(satu())); if (op === '/' && !y) throw new Error('bagi nol'); a = op === '*' ? x * y : x / y; } return a; }
      function satu() { if (lihat('-')) { i++; return -angka(tunggal(satu())); } if (lihat('+')) { i++; return satu(); } var a = dasar(); while (lihat('%')) { i++; a = angka(tunggal(a)) / 100; } return a; }
      function dasar() { var t = T[i++]; if (!t) throw new Error('rumus');
        if (t.t === 'N' || t.t === 'T') return t.v;
        if (t.t === 'O' && t.v === '(') { var a = banding(); harus(')'); return a; }
        if (t.t === 'S' || t.t === 'C') { var ws = ws0; if (t.t === 'S') { ws = wb.getWorksheet(t.v); if (!ws) throw new Error('sheet'); t = T[i++]; if (!t || t.t !== 'C') throw new Error('rumus'); }
          var g = { rentang:true, ws:ws, r1:t.r, c1:t.c, r2:t.r, c2:t.c }; if (lihat(':')) { i++; var u = T[i++]; if (!u || u.t !== 'C') throw new Error('rumus'); g.r2 = u.r; g.c2 = u.c; } return g; }
        if (t.t === 'F') { harus('('); var A = []; if (!lihat(')')) { A.push(banding()); while (lihat(',')) { i++; A.push(banding()); } } harus(')'); return fungsi(t.v, A); }
        throw new Error('rumus'); }
      function deret(A) { var o = []; A.forEach(function (v) { if (v && v.rentang) isi(v).forEach(function (x) { if (typeof x === 'number') o.push(x); }); else o.push(angka(v)); }); return o; }
      function fungsi(nm, A) {
        if (nm === 'SUM') return deret(A).reduce(function (s, x) { return s + x; }, 0);
        if (nm === 'MIN' || nm === 'MAX') { var d = deret(A); return d.length ? d.reduce(function (s, x) { return nm === 'MIN' ? Math.min(s, x) : Math.max(s, x); }) : 0; }
        if (nm === 'COUNT') return A.reduce(function (s, v) { return s + (v && v.rentang ? isi(v).filter(function (x) { return typeof x === 'number' || x instanceof Date; }).length : typeof v === 'number' ? 1 : 0); }, 0);
        if (nm === 'COUNTA') return A.reduce(function (s, v) { return s + (v && v.rentang ? isi(v).filter(function (x) { return x !== null; }).length : 1); }, 0);
        if (nm === 'N') { var x = tunggal(A[0]); return typeof x === 'number' ? x : x === true ? 1 : 0; }
        if (nm === 'ROUND') { var y = angka(tunggal(A[0])), p = Math.pow(10, angka(tunggal(A[1]))); return (y < 0 ? -1 : 1) * Math.round(Number((Math.abs(y) * p).toPrecision(15))) / p; }
        if (nm === 'IF') { var b = tunggal(A[0]); if (typeof b !== 'boolean') b = angka(b) !== 0; return A.length < 3 && !b ? false : tunggal(b ? A[1] : A[2]); }
        if (nm === 'COUNTIF' && A[0] && A[0].rentang) return idx(A[0]).get(syarat(tunggal(A[1]))) || 0;
        if (nm === 'SUMIF' && A[0] && A[0].rentang && A[2] && A[2].rentang) return idx(A[0], A[2]).get(syarat(tunggal(A[1]))) || 0;
        throw new Error('fungsi ' + nm); }
      var h = tunggal(banding()); if (i !== T.length) throw new Error('rumus'); return h === null ? 0 : h;
    }
    var hasil = []; rumus.forEach(function (o, k) { try { var h = hitung(k); if (typeof h === 'number' && !isFinite(h)) throw new Error('angka'); hasil.push([o, h]); } catch (e) { lewat++; hasil.push([o, undefined]); } });
    hasil.forEach(function (x) { var o = x[0]; if (x[1] === undefined) { if (o.f) o.cell.value = 'result' in o.v ? { formula:o.f, result:o.v.result } : { formula:o.f }; return; } o.cell.value = { formula:o.f, result:x[1] }; n++; });
    return { diisi:n, dilewati:lewat };
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = isiRumus; else root.isiRumus = isiRumus;
})(typeof window !== 'undefined' ? window : globalThis);

/* Tombol pilih file berbahasa Indonesia di semua halaman (bawaan browser bisa "Choose File / No file chosen").
   Input aslinya tetap dipakai (transparan di atas tombol), jadi klik, seret file, dan pembacaan file tidak berubah. */
(function () {
  if (typeof document === 'undefined') return;
  function pasang(el) {
    if (el.dataset.berkas) return; el.dataset.berkas = '1';
    var w = document.createElement('span'), b = document.createElement('b'), t = document.createElement('span'); w.className = 'berkas'; b.textContent = 'Pilih file';
    el.parentNode.insertBefore(w, el); w.appendChild(b); w.appendChild(t); w.appendChild(el);
    var tulis = function () { var n = el.files ? el.files.length : 0; t.textContent = !n ? 'Belum ada file dipilih' : n === 1 ? el.files[0].name : n + ' file dipilih'; w.classList.toggle('ada', !!n); };
    var asli = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
    Object.defineProperty(el, 'value', { configurable:true, get:function () { return asli.get.call(el); }, set:function (v) { asli.set.call(el, v); tulis(); } });
    el.addEventListener('change', tulis); tulis();
  }
  /* Judul kolom angka ikut rata kanan seperti angkanya. */
  function rata(t) {
    var h = t.tHead && t.tHead.rows.length === 1 && t.tHead.rows[0]; if (!h || !t.tBodies[0]) return;
    for (var i = 0; i < Math.min(t.tBodies[0].rows.length, 6); i++) { var b = t.tBodies[0].rows[i]; if (b.cells.length !== h.cells.length) continue;
      for (var k = 0; k < h.cells.length; k++) if (b.cells[k].classList.contains('n')) h.cells[k].classList.add('n'); }
  }
  function semua() { document.querySelectorAll('input[type=file]').forEach(pasang); document.querySelectorAll('.tabel table').forEach(rata); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', semua); else semua();
  new MutationObserver(semua).observe(document.documentElement, { childList:true, subtree:true });
})();
