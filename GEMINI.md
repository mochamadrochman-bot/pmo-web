# Pedoman Kerja Antigravity · `pmo-web`

Aturan wajib untuk setiap sesi pengembangan di repositori `pmo-web` (diselaraskan dengan [HANDOVER.md](docs/HANDOVER.md) §3.3, §4, §4A, dan §7).

---

## 1. Sebelum Mulai Mengedit (Tahap Persiapan)
1. **Sinkronkan dengan `origin/main` dulu.** Claude dan Antigravity sama-sama mengubah repo ini. Sebelum menyentuh file apa pun, jalankan:
   - `git fetch origin` dan cek `git status -sb` / `git log HEAD..origin/main --oneline` (pull/samakan jika tertinggal).
2. **Baca konteks wajib:** baca bagian terkait di [HANDOVER.md](docs/HANDOVER.md) (§3.3, §4, §4A, §7, dan tabel Riwayat perubahan terbaru), kontrak tampilan di [DESIGN.md](DESIGN.md) (saat menyentuh UI/CSS/HTML), serta dokumen konsep modul terkait (mis. [PEP-KONSEP.md](docs/PEP-KONSEP.md), [MS-CPM-KONSEP.md](docs/MS-CPM-KONSEP.md)). Cek `db/migrations/` agar nomor migrasi berikutnya tidak bentrok.
3. **Perubahan besar → konsep dulu.** Paparkan konsep ringkas + pertanyaan konfirmasi (atau pratinjau HTML bila perlu) dan tunggu keputusan pemilik. Begitu pemilik memutuskan, **langsung kerjakan**. Untuk bug/perbaikan kecil, langsung kerjakan.
4. **Cari akar masalah, bukan gejala.** Buktikan penyebab asli pada data realistis / kode sumber yang sedang aktif sebelum mengubah logika.

---

## 2. Aturan Arsitektur & Pencegahan Error Dasar
1. **DILARANG mengedit folder `legacy/` secara langsung.** Semua perubahan HTML/GS legacy wajib dilakukan lewat `HTML_PATCHES` / `GS_PATCHES` di `src/gas/*.js` dan didaftarkan di `src/gas/runtime.js` (perhatikan urutan patch). String `find` harus persis dan unik.
2. **DILARANG menulis tag penutup HTML utuh di dalam string JS** (`</body>`, `</head>`, `</html>`, `</style>`, `</script>`) pada template/patch HTML (`src/gas/*.html`, `src/gas/*.js`, `legacy/*`). Selalu pecah menjadi `'<' + '/body>'` (mis. helper `pepEnd()` di `src/gas/pep.html`). Jika dilanggar, patch yang menyasar tag penutup akan menyisip di tengah string JS dan membuat halaman macet.
3. **Data baru wajib di tabel Postgres terpisah** (prefiks fitur, mis. `pep_`, `doc_meta`, `pres_issues`), **BUKAN** ke `gas_sheets` (karena sinkronisasi Google Sheets 15 menit menimpa total). Saat memperbarui kolom `jsonb` gabungan (seperti `pep_kontrak.data`), lakukan merge agar bagian lain (`org` vs parameter kontrak) tidak tertimpa.
4. **Satu sumber angka (jangan salin ulang rumus).** Bila dua fitur/halaman memakai perhitungan yang sama (mis. CPM `window.MSC` di `MasterSchedule.html` vs PEP Bab 2 via `src/lib/cpm.js`), pakai kode sumber tunggal. **Jangan** mengubah penanda batas `window.MSC=(function(){ ... \n})();` di `legacy/MasterSchedule.html`.
5. **Pembacaan sheet berstruktur panjang** (`DATA BULANAN`, `DATA MINGGUAN PROYEK`, dll.): header tidak selalu di baris ke-0 — selalu scan baris `0..29` mencari `normKey_(cell0) === 'PROYEK_ID'` dan pakai aturan normalisasi `normKey_` + `sh.values`/`sh.display` yang identik dengan `legacy/Code.gs`.
6. **Prefiks CSS, Tema & Kontrak Visual (`DESIGN.md`):** ikuti seluruh aturan token, tipografi, komponen, spasi, dan checklist visual di [DESIGN.md](DESIGN.md). Gunakan prefiks CSS khusus per modul (`pep-`, `wkdv-`, `pjx-`, dll.) dan hindari warna *hardcoded* biru (`#0f5fa8`, `#073b63`, `#7dd3fc`) — gunakan token CSS (`--pri`, `--navy`, `--c1`, `--bg`, dll.) agar ke-4 tema (`Biru`, `Sage`, `Mocha`, `Gelap`) tetap seragam di semua halaman (`/app?page=*` maupun `views/layout.ejs`).
7. **Pembatasan akses di server:** data yang tidak boleh dilihat/diubah role tertentu (mis. data aktual di PEP saat `DRAF`/`DIAJUKAN`, EPCC untuk `viewer`, register selain MoM untuk `kontraktor`) wajib disaring dari respons server, bukan sekadar disembunyikan di browser.

---

## 3. Checklist Verifikasi Wajib Sebelum Melapor "Selesai"
1. **Jalankan verifikasi penuh (`scripts/verify.js`) setelah edit terakhir:**
   - Di PowerShell Windows, jangan panggil `npm` langsung jika `npm.ps1` diblokir policy; gunakan `node scripts/verify.js` atau `npm.cmd run verify`.
   - Jika `node_modules` (`pg`, `xlsx`, `express`) belum terpasang lokal di Windows, jalankan `scripts/verify.js` dengan mock offline (`Module._load`) untuk memastikan seluruh 4 pemeriksaan tetap dijalankan:
     1) **Sintaks JS** semua file di `src/` & `scripts/`;
     2) **0 `gas_patch_miss`** pada semua `HTML_PATCHES` & `GS_PATCHES`;
     3) **Halaman lengkap hasil rakitan server** (patch + `include`), semua blok `<script>` valid, dan tidak ada tag penutup ganda baru;
     4) **Modul CPM (`src/lib/cpm.js`)** memuat `window.MSC` + `fixStatus` dari `MasterSchedule.html` hasil patch (`__via === 'patched'`).
2. **Uji logika dengan data realistis:** verifikasi edge case dan hitungannya dengan data mirip proyek nyata (mis. format tanggal/angka Indonesia, kontrak Rp 161,6 M, XML Tangki SA). Untuk perbaikan bug, pastikan uji gagal pada kode lama dan lolos pada kode baru.
3. **Pastikan kebersihan & pencatatan:**
   - Cek `git diff` / `git status` agar tidak ada berkas atau baris uji sementara ikut tersisa.
   - Catat ringkasan perubahan di tabel **Riwayat perubahan** pada [HANDOVER.md](docs/HANDOVER.md) (serta perbarui dokumen konsep jika ada keputusan baru).

---

## 4. Aturan Bahasa & Format Laporan ke Pemilik
- Selalu jawab dalam **Bahasa Indonesia**, ringkas dan jelas. **Jangan memanggil pemilik "Bapak"**.
- Pemilik awam pemrograman. Jangan pernah meminta/menempel password, isi `.env`, kunci SSH, atau API key.
- Setiap selesai mengubah kode/fitur, wajib sertakan secara jujur dan eksak:
  1. **Apa yang dikerjakan**;
  2. **Apa yang sudah diuji beserta hasil nyatanya**, dan **apa yang belum bisa diuji** (mis. butuh login/DB server);
  3. **Daftar file yang berubah** (tautan klik `file://`);
  4. **Pesan commit yang disarankan**;
  5. **Langkah klik demi klik:** GitHub Desktop (**Commit to main** → **Push origin**) → Coolify (**Redeploy**);
  6. **Daftar cek di browser** setelah redeploy.
