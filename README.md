# SIPATUH – Sistem Informasi Pajak ASN Terintegrasi, Unggul, dan Handal

PPh 21 TER atas TPP (digabung gaji) & Rampung Desember – BPKAD Kabupaten Hulu Sungai Utara

Aplikasi web untuk BPKAD dan SKPD:
- **BPKAD** mengunggah gaji se-kabupaten (ekspor SIMGAJI) setiap bulan.
- **SKPD** mengunggah TPP pegawainya. PPh TPP per orang langsung dihitung dengan **TER, digabung dengan gaji** di bulan yang sama.
- **Estimasi rampung** bisa dilihat kapan saja. Di bulan **Desember** (atau bulan pegawai berhenti), hitungannya **rampung pasti**.
- Setiap SKPD bisa mengunduh gaji dan TPP SKPD-nya. BPKAD bisa mengunduh semuanya (rinci, rekap per SKPD, status unggahan).

Aplikasi terdiri dari:
- **Halaman web** (GitHub Pages): `index.html`, `app.js`, `hitung.js`, `config.js`
- **Database** (Google Spreadsheet + Apps Script): `Code.gs`

---

## A. Pasang database (sekali saja, pakai akun Google resmi BPKAD)

1. Buka **sheets.google.com**, lalu buat spreadsheet kosong. Beri nama **Database Pajak ASN**.
2. Klik menu **Ekstensi → Apps Script**.
3. Hapus semua isi kode yang ada, lalu **tempel seluruh isi file `Code.gs`**. Klik ikon **Simpan** (disket).
4. Di bagian atas, pilih fungsi **`setup`**, lalu klik **Jalankan**.
   - Akan muncul permintaan izin: klik **Tinjau izin**, pilih akun BPKAD, lalu **Lanjutan → Buka (tidak aman)** → **Izinkan**. Ini normal untuk skrip buatan sendiri.
   - Setelah selesai, spreadsheet berisi lembar USERS, MAP_SATKER, PERIODE, dan lain-lain.
5. Klik **Terapkan → Deployment baru**. Klik ikon roda gigi lalu pilih **Aplikasi web**.
   - **Jalankan sebagai:** Saya (akun BPKAD)
   - **Yang memiliki akses:** Siapa saja
   - Klik **Terapkan**, lalu **salin URL aplikasi web** (yang berakhiran `/exec`).

> "Siapa saja" hanya berarti halaman web bisa menghubungi database. Setiap orang tetap **wajib login** dengan username + PIN. Spreadsheet-nya sendiri **tidak dibagikan** ke siapa pun.

## B. Pasang halaman web di GitHub Pages

1. Masuk ke **github.com** (buat akun dulu kalau belum punya).
2. Klik **New repository**, beri nama **`sipatuh`**, pilih **Public**, lalu klik **Create repository**.
3. Klik **uploading an existing file**, lalu unggah **index.html, app.js, hitung.js, config.js, README.md**. Klik **Commit changes**.
   - `Code.gs` boleh ikut diunggah sebagai arsip, karena tidak berisi data atau kata sandi.
4. Buka file **config.js** di GitHub, klik ikon pensil (edit), lalu ganti `TEMPEL_URL_WEB_APP_DI_SINI` dengan URL dari langkah A.5. Klik **Commit changes**.
5. Buka **Settings → Pages**. Pada **Source**, pilih **Deploy from a branch**, branch **main**, folder **/(root)**, lalu klik **Save**.
6. Tunggu 1–2 menit. Halaman aktif di: **https://NAMA-AKUN-GITHUB.github.io/sipatuh/**

## C. Mulai pakai

1. Buka link halaman, lalu login sebagai **admin**: username `bpkad`, PIN `123456`. Anda **wajib ganti PIN** saat pertama login.
2. Buka menu **Pengguna & SKPD**, lalu buat user untuk setiap SKPD:
   - Username singkat, misalnya `disdik`, `dinkes`, `kec.banjang`.
   - Nama SKPD dipilih dari daftar. Daftar ini diambil dari lembar **MAP_SATKER**, dengan nama yang sama seperti di file TPP: DISDIK, DINKES, RSUD PB, SETDA, KECAMATAN ...
   - Isi PIN awal (minimal 6 karakter), lalu bagikan username + PIN awal ke SKPD. Mereka **wajib ganti PIN** saat login pertama.
   - Kalau ada yang lupa PIN, isi PIN baru di form yang sama (reset). PIN akan diminta diganti lagi saat login.
3. Kalau 5 kali salah PIN, akun dikunci 15 menit.

## D. Alur setiap bulan

| Siapa | Menu | Langkah |
|---|---|---|
| BPKAD | **Gaji** | Pilih bulan & jenis (Gaji Induk / ke-13 / THR / Rapel). Unggah file ekspor SIMGAJI; PNS, P3K, dan Pejabat boleh sekaligus. Lalu klik **Simpan ke database**. |
| SKPD | **Hitung TPP** | Pilih bulan & jenis TPP. Unggah file TPP (template aplikasi **atau** format lama MASTER PNS/P3K). Periksa hasilnya, lalu klik **Simpan ke database**. |
| SKPD / BPKAD | **Estimasi & Rampung** | Klik **Hitung** untuk melihat perkiraan PPh Desember per pegawai dan per SKPD, lalu unduh Excel-nya. |
| SKPD / BPKAD | **Pegawai** | Cari NIP untuk koreksi status PTKP, atau tandai pegawai pensiun / meninggal / pindah ke luar kabupaten. |
| SKPD / BPKAD | **Unduh** | TPP rinci (format MASTER), rekap per SKPD (PNS / P3K / TOTAL), status unggahan (khusus BPKAD). |

**Isi file TPP** cukup: **NIP, NAMA, NILAI TPP (sebelum pajak), BPJS**. Template bisa diunduh di menu Hitung TPP.
- Format lama (BRUTO, BPJS, PPH 21, DIBAYARKAN, SKPD) juga diterima: nilai TPP = BRUTO − PPH 21.
- **Data bulan-bulan lalu** yang sudah dibayar dengan cara lama: pilih cara **"Data lama – pakai PPh dari file"**, supaya rampung Desember memakai PPh yang memang sudah dipotong.
- BPKAD bisa mengunggah TPP semua SKPD sekaligus dari satu file yang punya kolom SKPD: pilih SKPD **"Sesuai kolom SKPD di file"**.

**NIP harus berformat teks (18 angka).** Kalau di Excel NIP tersimpan sebagai angka, digit terakhirnya bisa rusak. Aplikasi akan memberi peringatan kalau ini terjadi.

## E. Pilihan cara hitung PPh TPP (menu Hitung TPP)

| Pilihan | Kapan dipakai |
|---|---|
| **TER – digabung gaji** | Cara baru (rencana mulai 2027). Di bawahnya ada pilihan **Masa Desember: Rampung** (hitung setahun) atau **Bulanan** (TER biasa, tanpa rampung). |
| **Cara lama – tarif golongan 0% / 5% / 15%** | PPh final dihitung aplikasi dari golongan di data gaji bulan itu (PNS: I–II 0%, III 5%, IV 15%; P3K: I–VIII 0%, IX–XII 5%, XIII–XVII 15%). Tidak ikut rampung. |
| **Cara lama – pakai PPh dari file** | PPh sudah dihitung/dibayar di luar aplikasi; angka di kolom PPH 21 file dipakai apa adanya. Tidak ikut rampung. |

## E2. Cara hitung yang dipakai

- **Bulan biasa (Jan–Nov):** PPh total = (bruto gaji + seluruh TPP bulan itu) × tarif TER (PP 58/2023, kategori A/B/C sesuai PTKP). **PPh TPP = PPh total − PPh gaji** yang sudah dipotong di daftar gaji.
- **Masa pajak terakhir** (Desember, atau bulan pensiun / meninggal / pindah luar): PPh setahun = (bruto setahun − biaya jabatan 5% maks Rp500 rb/bulan − iuran pensiun 4,75% (PNS) − PTKP) × tarif Pasal 17, lalu dikurangi semua PPh gaji + TPP yang sudah dipotong. Tunjangan PPh ikut dihitung (gross-up). Hasil minus = **lebih potong**, dikembalikan ke pegawai.
- **Status PTKP otomatis** diambil dari data keluarga SIMGAJI. **ASN wanita kawin dihitung TK/0** (PMK 168/2023 Pasal 9). Kalau ada surat keterangan kecamatan bahwa suami tidak berpenghasilan, koreksi PTKP-nya di menu **Pegawai**.
- **Pindah antar-SKPD:** gaji dan TPP dicocokkan lewat **NIP**, jadi gaji di SKPD lama dan TPP di SKPD baru tetap tergabung. Tidak ada rampung di tengah tahun.
- **Estimasi:** bulan yang belum ada datanya diisi "sama dengan bulan terakhir" atau "rata-rata". THR dan gaji ke-13 yang belum diunggah ditambahkan sebagai perkiraan (potongan PPh-nya dianggap 0, supaya hasil estimasi tidak terlalu kecil).

Uji dengan data gaji November 2026:
- Rumus TER cocok **100%** dengan PPh gaji asli (2.880 PNS).
- Untuk rampung gaji Desember, **97,7%** pegawai sama statusnya (kena / tidak kena PPh), dan 63% selisihnya ≤ Rp20 rb.
- Secara total, estimasi sedikit lebih tinggi (±16%) karena isi gaji ke-13 dan THR tidak diketahui persis. Setelah THR dan gaji ke-13 asli diunggah, hasilnya mengikuti data asli.

## F. Perlu dikonfirmasi ke KPP

1. TPP digabung dengan gaji untuk TER (saran DJP: TPP adalah penghasilan teratur, dihitung bersama gaji).
2. Pegawai **meninggal**: rampung disetahunkan atau tidak (ada pilihan centang di menu Pegawai).
3. Pegawai **pindah antar-SKPD**: siapa yang membuat bukti potong A1 kalau setiap bendahara punya ID pemotong sendiri.

## G. Merawat aplikasi

- **Satker baru** di file gaji (misalnya sekolah baru): tambahkan barisnya di lembar **MAP_SATKER** (kolom SATKER dan SKPD), lalu unggah ulang gaji bulan itu. Setelah unggah gaji, aplikasi memberi tahu satker mana yang belum terpetakan.
- **Kalau `Code.gs` diubah (mis. versi 1.1):** tempel ulang seluruh isinya di Apps Script (jangan lupa isi lagi `SPREADSHEET_ID` bila sebelumnya diisi), lalu di Apps Script pilih **Terapkan → Kelola deployment → ikon pensil → Versi: Versi baru → Terapkan**. URL-nya tetap sama.
- **Kalau `app.js`, `hitung.js`, atau `index.html` diubah:** unggah ulang ke GitHub. Halaman ikut berubah dalam 1–2 menit.
- **Cadangan:** di spreadsheet, rutin klik **File → Buat salinan** (misalnya setiap akhir bulan).
- **Tabel TER** ada di `hitung.js`. Kalau tarif berubah, cukup ubah di file itu.

## H. Keamanan

- Yang disimpan hanya kolom yang diperlukan: NIP, nama, satker, golongan, status keluarga, bruto, PPh, dan dasar pensiun/THR. **NIK, NPWP, rekening, dan alamat tidak dikirim.**
- PIN disimpan dalam bentuk acak (hash), tidak bisa dibaca siapa pun. Sesi login berlaku 6 jam.
- SKPD hanya bisa mengunduh gaji dan TPP SKPD-nya sendiri. Untuk menghitung pegawai pindahan, SKPD bisa mengambil bruto dan PPh gaji pegawai yang **NIP-nya ada di file TPP mereka**.
- Semua aktivitas tercatat di lembar **LOG**.
