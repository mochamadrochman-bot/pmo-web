# Handover — Migrasi WEB DASHBOARD PMO ke VPS

> Dokumen serah-terima untuk melanjutkan proyek di editor/agent lain (Claude / Antigravity).
> Diperbarui 2 Desember 2026. Bahasa kerja: Bahasa Indonesia. Pemilik: SPM Proyek Infrastruktur, PMO Infrastruktur & Process Plant — PT Petrokimia Gresik.
> **Jangan pernah menempel password, isi `.env`, kunci SSH, atau API key ke chat/AI.** Rahasia disimpan di Environment Variables Coolify atau password manager.
> **Sebelum mengubah apa pun, baca §4A "Cara kerja wajib" dan jalankan `npm run verify` sebelum menyerahkan hasil.** Berlaku sama untuk Claude dan Antigravity.

---

## 0. Ringkasan sesi 1 Des 2026 (untuk chat baru)

Baca ringkasan ini dulu bila mulai sesi baru di topik Weekly/Monthly/Input. Rincian per perubahan tetap di tabel Riwayat §6.

### Yang sudah di-commit ke `origin/main` dan sudah di laptop (siap push + redeploy)
Pemilik perlu **Commit → Push origin → Redeploy** untuk gelombang 1 Des (7 commit teratas `git log`):

1. `d4e91de` **Weekly · bagian "Keuangan & pencapaian proyek"** (`src/gas/weekly-fin.js`). Kartu finBox kecil diganti 3 blok: **A** realisasi keuangan cut-off BULANAN (= Monthly Executive; `financialRow_`/`weeklyFinance_`), **B** pencapaian minggu terpilih (aktual/plan/deviasi/SPI), **C** progres vs keuangan di week cut-off bulan keuangan (`cutWeekOf_`, CPI = `estimateCpi_`, termin = Plant Cost kumulatif). Proyek induk otomatis menampilkan tabel sub-proyek (grup SUB) + total. Angka Tangki SA diverifikasi identik Monthly Oktober.
2. `19dcb0b` **Weekly · kartu Keuangan & pencapaian jadi section sendiri** (`src/gas/weekly-fin.js`, `src/gas/nav-theme.js`). Kartunya tidak lagi menempel di panel Progres per bidang; menjadi `#sec-keu` lebar penuh di bawah Progres & Kurva S (sebelum Highlight; menyisip di anchor `<section id="sec-hl">` hasil pres-proj). Dua kolom (A+bar / B+C), tabel sub-proyek lebar penuh. Panel Progres per bidang direnggangkan (flex) supaya tinggi sejajar panel Kurva S. Tombol nav "Keuangan dan pencapaian" + titik samping ditambah; slide presentasi memakai `#sec-keu .ph`.
3. `825cdea` **Weekly · warna Selisih fisik − termin & Deviasi ikut kaidah dashboard** (`src/gas/weekly-fin.js`). Tone: `v ≥ 0` hijau, `0 s.d. −2` oranye, `< −2` merah (sama dengan legenda deviasi mingguan / `CRITICAL_DEVIATION −2 %`). Label: "Termin di bawah progres fisik" / "Termin mendahului progres fisik".
4. `5205e0c` → **digantikan** `960edbd` **Monthly · yang dilaporkan mengikuti cut-off tiap bulan** (`src/gas/exec-notstarted.js`, `runtime.js`). Memakai `monthHasCutoff_` yang sudah ada (tanggal cut-off = `MONTH_CUTOFF_DAY 25`, minimal satu minggu setelah mulai). Okt 2026: Fosfat (W1 25 Okt → digabung ke cut-off Nov), Owner Scope NPK (cut-off pertama Nov), Soda Ash (cut-off pertama **Jan 2027**) tidak dilaporkan. Yang belum dilaporkan: `execProgress_` kosong (notStarted → juga memengaruhi Weekly bag. Keuangan & pencapaian); bobot investasi dihitung ulang hanya dari proyek yang dilaporkan (kolom Bobot = 100 %); dikeluarkan dari `projects` (kartu, tabel Pencapaian progress, Download laporan, presentasi), `financial.rows` (nomor diurutkan ulang), dan 3 Month Look Ahead; dikirim sebagai `notReported` [{projectId,name,start,firstCutoff}] untuk satu kalimat narasi ringkasan ("… belum masuk cut-off periode ini sehingga belum dilaporkan"). Perkiraan dampak Okt 2026: proyek dilaporkan 7 → 4, progres portofolio terbobot 16,92 % → ±83,0 %.
5. `6968693` **Input Progress Mingguan · proyek SELESAI bisa direvisi** (`src/gas/input-revisi.js`, `weekly-upload.js`, `runtime.js`). Dermaga A hilang dari daftar karena filter `stage === 'BERJALAN'`. Sekarang SELESAI tampil "· selesai (revisi)"; pilihan week dibatasi s.d. week terakhir (tanpa week baru); simpan PIC/Admin dan kiriman kontraktor menolak week > week terakhir untuk SELESAI. DITUTUP tetap terkunci penuh. Hak akses tidak berubah.
6. `3ab1c66` **Input Progress Bulanan · deviasi "−0,00%" merah** (`src/gas/input-revisi.js`, HTML patch MonthlyReport). Dermaga A Nov 2026 plan `100,00000000000004` vs aktual `100,00000000000003` → selisih −1e-14 terbaca negatif. Deviasi kini dibulatkan 2 desimal sebelum tanda & warna; 0 tampil 0,00 % hijau.

### Yang perlu dicek pemilik setelah redeploy
- Weekly Tangki SA & Pabrik Soda Ash: section Keuangan & pencapaian tampil, dua kolom sejajar, warna sesuai.
- Monthly Oktober 2026: 4 proyek berjalan, Soda Ash/Owner Scope/Fosfat tidak muncul; Look Ahead & Realisasi keuangan hanya 4 baris; Bobot = 100 %; narasi menyebut mereka "belum masuk cut-off".
- Monthly November 2026: Fosfat dan Owner Scope sudah muncul; Soda Ash belum (baru Januari 2027).
- Input Progress Mingguan: Dermaga A tampil "selesai (revisi)"; pilih week terakhir & simpan sukses.
- Input Progress Bulanan Dermaga A Nov 2026: kartu Deviasi 0,00 % hijau.

### Keputusan pemilik yang disimpan sebagai aturan
- **Status proyek 3 tahap** (`LifecycleApi.gs`) — tidak ada batas waktu otomatis dari Selesai → Ditutup:
  - BERJALAN: input mingguan & bulanan terbuka.
  - SELESAI: input mingguan hanya **revisi week yang sudah ada**; input bulanan (biaya) **tetap terbuka** sampai Admin menutup. Pemilik bilang realisasi bisa masuk 2–3 bulan setelah fisik 100 %.
  - DITUTUP: terkunci penuh. Hanya Admin yang bisa menutup (menu Status Proyek di Tambah/Edit Proyek), tanggal penutupan wajib ≥ tanggal selesai.
- **Monthly menghitung mengikuti cut-off tanggal 25** (`monthHasCutoff_`), berlaku untuk daftar proyek, bobot, Look Ahead, Realisasi keuangan, Download laporan, dan ringkasan.
- **Weekly section Keuangan & pencapaian** memakai fungsi server yang sama dengan Monthly (`financialRow_`, `execProgress_`, `estimateCpi_`, `cutWeekOf_`), jadi angkanya pasti identik.
- **Warna deviasi** di seluruh dashboard: ≥ 0 hijau, 0 s.d. −2 oranye, < −2 merah (ambang `DB_CONFIG.CRITICAL_DEVIATION`).

### Yang masih terbuka (perlu tindakan pemilik / PIC)
- **Conveyor UBB · cut-off Oktober W44, seharusnya W45** jika mengikuti aturan tanggal 25. Tautan rumus di sheet bulanan Oktober diatur PIC; mohon dicek, apakah memang disengaja atau salah tautan. Weekly otomatis ikut Monthly.
- **PIC Tangki SA** sebaiknya **re-impor XML** Master Schedule agar float 2-desimal aktif (perubahan CPM gelombang 28–29 Nov).
- Pertimbangan tambahan (belum dikerjakan, menunggu arahan):
  - Keterangan "Fisik selesai · biaya masih bisa dilaporkan" bisa diperjelas → "biaya bisa dilaporkan sampai proyek ditutup Admin".
  - Pengingat di Monthly untuk proyek berstatus Selesai > 3 bulan tapi belum Ditutup.

### Sesi 2 Des 2026 · Ringkasan lintasan kritis (Master Schedule + PEP)
Dikerjakan sesuai `docs/MS-CPM-KONSEP.md` §5 (rincian di Riwayat 2 Des). Setelah redeploy, cek: Master Schedule → Jadwal CPM Tangki SA → panel **Ringkasan lintasan kritis** (jumlah segmen 5–15, rantai berakhir di selesai 18 Mei 2027, tombol Cetak), pilihan **Lintasan → Jalur penentu saja** di Gantt, dan PEP Bab 2 + Cetak PDF (Lampiran E). Lintasan **baseline** baru tersimpan bila revisi aktif = revisi baseline; untuk proyek lama otomatis memakai jadwal saat ini (keterangan tampil di panel).

### Yang ditunda (jangan dimulai tanpa diminta)
- `docs/PRES-KONSEP.md` — susunan presentasi per akun/per tim (Admin/viewer; Weekly tetap per proyek; sampul per halaman; "Jadikan bawaan untuk semua"; cadangan `pres_sets`). Keputusan 1 Des pagi: ditunda, ada presentasi hari itu.
- `docs/MS-CPM-KONSEP.md` §4 — mode CPM "hitung ulang" penuh ala MS Project (recalc menurunkan jumlah kritis 1.049 → 116 vs angka file; menunggu konsensus).
- PEP Tahap 2/3 (perluasan WBS & lintasan kritis per bab lain).

### Alur kerja wajib (singkat; lengkap di §4A)
`npm run verify` → uji di browser pakai data real → periksa file di laptop sama dengan di container → commit dengan atribusi → push → redeploy. **Jangan edit `legacy/`.** Perubahan jalan lewat `HTML_PATCHES`/`GS_PATCHES` di `src/gas/*.js`, didaftarkan di `src/gas/runtime.js`.

---

## 1. Ringkasan singkat

Aplikasi **"WEB DASHBOARD PMO - MULTI PROYEK"** semula berjalan di **Google Apps Script** (data di Google Sheets, lampiran di Google Drive). Aplikasi ini sedang dipindahkan ke:

| Komponen | Isi |
|---|---|
| Kode | GitHub `mochamadrochman-bot/pmo-web` (branch `main`), salinan lokal di laptop: `C:\Users\mocha\Documents\GitHub\pmo-web` (GitHub Desktop) |
| Server | VPS Hostinger, Ubuntu 24.04, IP `189.31.32.97`, dikelola **Coolify v4.7.5** |
| Domain | `https://pmopetrokimia.tech` (registrar Hostinger, DNS Cloudflare) |
| Database | PostgreSQL 18 (resource Coolify `pmo-db`) |
| Lampiran | Tetap di Google Drive (akun Gmail pribadi pemilik), diakses lewat OAuth |

**Pendekatan yang dipilih: "lapisan kompatibilitas" (bukan menulis ulang).** Kode asli Apps Script (`.gs` dan `.html`) disalin apa adanya ke folder `legacy/` dan **dijalankan di Node.js** dengan tiruan API Google (SpreadsheetApp, DriveApp, HtmlService, dll.). Tujuannya: tampilan dan perilaku **sama persis** dengan versi Apps Script, sambil pelan-pelan memindahkan data ke server sendiri.

Status per 15 Nov 2026: server sudah live dan dipakai uji; Apps Script lama **masih menjadi sumber input utama**. Server mengikuti data Google Sheets lewat sinkron otomatis tiap 15 menit (mode **Baca**), dan sudah bisa diuji input di mode **Uji coba**.

---

## 2. Infrastruktur & cara deploy

### 2.1 Alur kerja harian (pemilik bukan programmer — tulis instruksi selangkah demi selangkah)
1. Perubahan kode ditulis ke folder laptop `C:\Users\mocha\Documents\GitHub\pmo-web`.
2. Pemilik membuka **GitHub Desktop** → isi *Summary* → **Commit to main** → **Push origin**.
3. Di **Coolify** (resource `pmo-web`) → **Redeploy**. Coolify membangun ulang image dari `Dockerfile`.
4. Saat redeploy, halaman bisa sebentar menampilkan **"Bad Gateway"** (container baru belum siap). Normal; refresh. Disarankan aktifkan Healthcheck Coolify: path `/health`, port `3000`, start period `30`.

### 2.2 Akses server
- Panel Coolify lewat tunnel SSH: `ssh -L 8000:localhost:8000 deploy@189.31.32.97` lalu buka `http://localhost:8000`. User `deploy` perlu `sudo -i` untuk tugas root.
- **`PermitRootLogin` harus tetap `prohibit-password`** (Coolify login sebagai root dengan kuncinya sendiri; mengubahnya ke `no` membuat backup/deploy Coolify gagal "Permission denied (publickey)").
- Firewall `ufw` aktif. Jangan ubah konfigurasi Traefik (sertifikat SSL sudah benar; peringatan "Not secure" dulu hanya cache Chrome).
- Backup database: Coolify scheduled backup ke **Cloudflare R2**, retensi 14 hari (sudah berhasil). **Belum pernah diuji restore** — lihat Rencana.

### 2.3 Resource Coolify
`My first project` → `production` → `pmo-web` (aplikasi, Dockerfile) dan `pmo-db` (Postgres). Perintah SQL di container DB memakai user `$POSTGRES_USER` (= `postgres`), bukan `pmo`. Saat mencari container DB, kecualikan `coolify-db` (`docker ps | grep pmo | grep -v coolify`).

### 2.4 Environment variables (nama saja — nilainya di Coolify)
| Variabel | Fungsi |
|---|---|
| `DATABASE_URL` | Koneksi Postgres |
| `APP_BASE_URL` | `https://pmopetrokimia.tech` |
| `TZ` | `Asia/Bangkok` (sama dengan zona Apps Script / WIB) |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | OAuth web client (Google Cloud, gratis; app sudah di-*publish*) |
| `GAS_SPREADSHEET_ID` | ID spreadsheet utama (default `1OVqQZQ9MfBVQl1O2d6VpxQ385wNaGzfJOC-8LduHvcE`) |
| `GAS_SYNC_MINUTES` | Interval sinkron otomatis (default 15) |
| `GAS_READONLY`, `GAS_READONLY_WRITABLE` | Default mode dan sheet yang tetap boleh ditulis di mode Baca (default `AI_LOG`) |
| `GAS_OWNER_EMAIL` | Email yang dianggap pemilik skrip (Session.getEffectiveUser) |
| `LIBRARY_FOLDER_ID`, `PORTAL_HERO_FOLDER`, `ANTHROPIC_API_KEY`, `CLAUDE_MODEL`, `AI_DAILY_LIMIT` | Script Properties lama, dibaca langsung dari env (juga bisa `GAS_PROP_<NAMA>`) |
| `SENA_DAILY_LIMIT`, `SENA_MONTHLY_BUDGET_USD`, `CLAUDE_MODEL_FAST`, `SENA_DOC_INDEX`, `SENA_OCR_MAX_PAGES` | Sena v2 (24 Nov): batas pertanyaan/hari per akun (default 5), anggaran bulanan USD (default 10), model cepat (default `claude-haiku-5-5`; `CLAUDE_MODEL` default `claude-sonnet-5-5`), `0` = matikan indeks teks dokumen, maks halaman OCR/dokumen (default 80 sejak 29 Nov; sebelumnya 40). `AI_DAILY_LIMIT` tidak dipakai lagi. |
| `LEGACY_LOGIN` | `0` = kembali ke halaman login sederhana (darurat) |
| `LOGIN_MAX_FAILED`, `LOGIN_LOCK_MINUTES`, `LOGIN_MAX_PER_IP`, `SESSION_TTL_HOURS`, `TRUST_PROXY_HOPS`, `PG_POOL_MAX`, `AUTO_MIGRATE` | Keamanan login & teknis |
| `GOOGLE_DRIVE_API`, `GOOGLE_DRIVE_UPLOAD`, `GOOGLE_TOKEN_URL` | Hanya untuk pengujian (mengarahkan ke server tiruan) |

---

## 3. Arsitektur aplikasi

### 3.1 Stack
Node 22 · Express · EJS · PostgreSQL (`pg`) · `@node-rs/argon2` (hash password) · `helmet` · `xlsx` 0.18.5 (impor spreadsheet) · `pdfjs-dist` 4.10 (render PDF di browser, disajikan di `/vendor/pdfjs`). Dockerfile memasang `tzdata`, `TZ=Asia/Bangkok`, `tesseract-ocr`, `tesseract-ocr-data-eng`, `tesseract-ocr-data-ind`, `poppler-utils` (`pdftoppm`), dan menyalin folder `legacy/`.

### 3.2 Struktur folder penting
```
legacy/                 Kode Apps Script asli (*.gs, *.html, appsscript.json) + order.json (urutan file .gs)
src/server.js           Titik masuk; muat google auth, kelompok proyek, store, runtime, sinkron; daftar route
src/gas/runtime.js      Inti lapisan kompatibilitas: gabung semua .gs → factory new Function(...),
                        BRIDGE_CODE (override fungsi lama), HTML_PATCHES (tambalan teks pada .html lama),
                        juga skrip sisipan: PORTAL_GROUPS_JS, EXEC_GROUPS_JS, PROJECT_GROUP_JS
src/gas/pres-extra.js   Skrip mode presentasi tambahan (sampul, terima kasih, pustaka PDF, susunan slide)
src/gas/services.js     Tiruan SpreadsheetApp, HtmlService, Utilities, ScriptApp, Session, Logger,
                        CacheService (memori), PropertiesService (persisten), LockService
src/gas/sheets.js       Model Sheet/Range (getValues, setValues, insert/delete rows, hooks)
src/gas/store.js        Penyimpanan spreadsheet di Postgres (gas_sheets jsonb, gas_props, gas_imports),
                        mode data (baca/uji/produksi), integrasi mesin rumus
src/gas/formula.js      Mesin rumus spreadsheet (parser + evaluator + shiftRefs)
src/gas/xlsx-import.js  Membaca .xlsx (tanggal lokal, display, rumus, format, hyperlink)
src/gas/sync.js         Sinkron otomatis dari Google Sheets (cek modifiedTime → export xlsx → ganti data)
src/gas/drive.js        Tiruan DriveApp & UrlFetchApp di atas Drive v3 REST
src/gas/template.js     Kompiler template HtmlService (<? ?>, <?= ?>, <?!= ?>)
src/google/auth.js      OAuth Google (refresh token di tabel google_auth), accessTokenSync()
src/google/sync-http.js HTTP sinkron untuk API lama yang sinkron (worker_thread + Atomics.wait)
src/lib/groups.js       Kelompok proyek (Pengembangan/Rutin/Sub) — tabel project_groups + cache memori
src/lib/access.js       Aturan akses modul/proyek per role
src/lib/ocr.js          Engine OCR gratis (Tesseract C++ native ind+eng + pdftoppm, fallback tesseract.js, cleanup & ekstraksi bab/TOC)
src/lib/doctext.js      Indeks dokumen latar untuk Sena (`doc_text`), memakai pdftoppm + ocr.js
src/routes/gas.js       GET /app (doGet lama), POST /app/rpc/:fn (pengganti google.script.run)
src/routes/admin.js     Kelola Akun, Impor Data, Mode data, Koneksi Google, Kelompok Proyek
src/routes/auth.js      Login/logout/ganti password, lockout
src/routes/login-page.js Halaman login bergaya Apps Script (legacy/Login.html + tambalan)
src/routes/library.js   OCR halaman PDF & rapikan bab Library & Knowledge (mode Gratis Tesseract + opsional Claude AI)
src/routes/hero-portal.js API & cache proxy `/media/hero/:id` untuk kelola Hero Banner Portal di Admin Center
src/routes/pres.js      API pustaka slide presentasi
db/schema.sql, db/migrations/*.sql   Skema; migrasi dijalankan otomatis saat start (src/migrate.js)
views/                  Halaman EJS milik server baru (admin, login sederhana, privasi, dll.)
deploy/DEPLOY.md        Catatan deploy awal
```

### 3.3 Cara kerja lapisan kompatibilitas
- **Server:** semua file `.gs` digabung sesuai `legacy/order.json` menjadi satu fungsi factory. Factory dipanggil **per request**, jadi variabel global lama selalu baru. Objek tiruan Google disuntikkan sebagai parameter.
- **Data spreadsheet:** dimuat seluruhnya ke memori saat start dari tabel `gas_sheets`. Setelah tiap request, perubahan di-*flush* ke Postgres.
- **Klien:** `google.script.run.fnName(args)` di HTML lama diganti shim yang memanggil `POST /app/rpc/fnName`.
- **Template:** HTML dikompilasi dengan `new Function` + `with` (bukan `vm`, untuk menghindari masalah realm).
- **Mesin rumus:** dihitung ulang sebelum pembacaan berikutnya setelah ada penulisan, meniru Google. Sudah divalidasi: **12.726/12.726 rumus sama** dengan nilai Google, dalam 0,14 detik. Contoh nyata: Input Progress CONVEYOR_UBB minggu 47 menaikkan kumulatif 40,339 → 41,749 (+1,41), sesuai bobot.
- **Mengubah perilaku lama tanpa mengedit `legacy/`:**
  - `BRIDGE_CODE` (di `runtime.js`) mengganti fungsi lama, misalnya `getPortalData`, `getExecutiveDashboardData`, `saveProjectSetup`, `getProjectSetupContext`. Akses ke Node lewat objek `__bridge`, yang menyediakan `user()`, `groups()`, `groupCheck()`, `groupSet()`, `logout()`, dan sebagainya.
  - `HTML_PATCHES` berisi daftar `{file, find, replace}`. Pencocokannya **teks persis**. Kalau `find` tidak ditemukan, server mencatat `gas_patch_miss` di log. **Setelah mengganti file `legacy/` dengan versi Apps Script baru, selalu cek log untuk `gas_patch_miss`.**
  - Isi `BRIDGE_CODE` adalah *template literal*. Garis miring terbalik di regex harus digandakan.

### 3.4 Mode data (halaman Admin → Impor Data → "Mode data")
| Mode | Perilaku |
|---|---|
| **Baca** (default) | Input tetap di Apps Script. Server sinkron otomatis dari Google Sheets tiap 15 menit. Penulisan di server ditolak, kecuali sheet di `GAS_READONLY_WRITABLE`. |
| **Uji coba** | Input di server aktif dan pita oranye "MODE UJI COBA" tampil. Sinkron otomatis berhenti. Kembali ke Baca berarti data uji dibuang dan diganti data Google terbaru (sinkron paksa). |
| **Produksi** | Server menjadi sumber data utama. Sinkron dan impor mati. Untuk pindah ke mode ini harus mengetik `PINDAH`. |

Disimpan di `gas_props` key `SYS:MODE`. Penulisan Drive (`DriveApp`) juga diblok di mode Baca.

### 3.5 Login & akun
- Akun disimpan di tabel `users` (argon2). Role: `admin`, `input`, `kontraktor`, `viewer`, `reviewer`. Ada `project_ids[]`, lockout setelah 5 kali gagal selama 15 menit, dan `must_change_password` untuk password sementara.
- Halaman `/login` memakai tampilan asli `legacy/Login.html`. Perilakunya ditambal di `src/routes/login-page.js`:
  - Submit diarahkan ke `POST /api/auth/login`.
  - "Buat akun" disembunyikan.
  - "Lupa password?" menampilkan pesan untuk menghubungi Admin.
  - `google.script.run` diganti *stub* supaya tidak terjadi loop.
- Fungsi autentikasi lama di Apps Script (`authLogin`, permintaan akun, OTP) **dimatikan** di server. Panel "Permintaan Akun" di Portal dan Executive juga dinonaktifkan.
- Tidak ada OTP untuk admin (keputusan pemilik).

### 3.6 Fitur baru yang dibuat di server (tidak ada di Apps Script)
1. **Admin pages** (`views/pages/*`): Kelola Akun (responsif), Impor Data (unggah .xlsx manual + sinkron + mode data), Koneksi Google (OAuth connect/test/disconnect), **Kelompok Proyek**.
2. **Portal:** kartu proyek memakai **week terakhir yang sudah diisi** (bukan week cut-off bulanan). Baris "Naik … poin" dihapus. Ringkasan atas tetap cut-off bulanan.
3. **Kelompok proyek** (keputusan final pemilik):
   - Tipe: **Pengembangan**, **Rutin**, dan **Sub-proyek**. Sub-proyek adalah investasi rutin di bawah satu proyek Pengembangan induk.
   - **Tidak ada bobot terhadap induk.** Progres, nilai kontrak, dan realisasi keuangan dihitung **sendiri-sendiri**. Pengelompokan hanya untuk tampilan dan laporan.
   - Disimpan di tabel `project_groups`, bukan di spreadsheet, supaya tidak tertimpa saat sinkron. Proyek baru otomatis dianggap Pengembangan.
   - Diatur dari **Tambah / Edit Proyek**, isian "Kelompok proyek" dan "Proyek induk". Yang bisa mengatur adalah siapa saja yang bisa mengedit proyek itu. Halaman **Admin → Kelompok Proyek** berfungsi sebagai rekap.
   - Pengembangan: Plant cost FS **wajib**, IDC dan PM cost FS boleh menyusul.
   - Rutin dan Sub-proyek: cukup nilai kontrak. Plant cost FS diisi otomatis sama dengan nilai kontrak, IDC dan PM cost = 0.
   - Validasi: induk harus Pengembangan, proyek tidak bisa menjadi induk dirinya sendiri, dan proyek yang masih menjadi induk tidak bisa diubah tipenya.
   - Data saat ini: CONVEYOR_UBB adalah sub dari SODA_ASH. CSU_3 adalah Rutin. Sisanya Pengembangan. **Atur ulang di server produksi kalau belum.**
   - Portal: kartu dibagi bagian "Proyek Pengembangan" (label biru) dan "Proyek Investasi Rutin" (label hijau). Sub-proyek diletakkan setelah induknya. Induk yang belum punya data tampil sebagai kartu "Belum ada data".
   - Executive:
     - dua **kartu ringkasan per kelompok** berisi jumlah dan status, realisasi s.d. bulan ini, dan **daftar proyek** (nama, aktual %, status);
     - tabel progres dan tabel **Realisasi keuangan** dikelompokkan, dengan baris **Subtotal** per kelompok dan TOTAL keseluruhan;
     - sub-proyek diberi label "Sub-proyek · [induk]".
4. **Mode presentasi** (Executive & Weekly; tombol layar / tombol **P**):
   - **Sampul** di awal dan **Terima Kasih** di akhir, selalu tetap. Latarnya **foto dari Galeri Foto**: Executive mengambil dari semua proyek, Weekly dari proyek itu saja. Fallback ke foto banner.
   - Tombol **Materi tambahan** (hanya admin/input) berisi tiga tab:
     - **Susunan slide:** tampilkan/sembunyikan dan urutkan slide dashboard bawaan, serta atur posisi slide PDF.
     - **Pustaka PDF:** pustaka bersama. PDF dirender di browser menjadi JPEG 1920 px dan disimpan di DB (tabel `pres_decks`, `pres_pages`). Maksimal 120 halaman.
     - **Sampul & penutup:** teks judul sampul dan kontak penutup.
   - Susunan disimpan per kunci: `executive` atau `weekly:<NAMA PROYEK>`. Layout slide disimpan di `layout:<kunci>`, teks di `_settings`. Semuanya di tabel `pres_sets`.
5. **Banner "MODE UJI COBA"** dan pengalihan `/admin` → `/admin/data`.

### 3.7 Tabel database tambahan
`users`, `sessions`, `audit_log` (dan tabel inti lain di `db/schema.sql`), `google_auth`, `gas_sheets`, `gas_props`, `gas_imports`, `project_groups` (002), `pres_decks`, `pres_pages`, `pres_sets` (003).

---

## 4. Jebakan yang sudah ditemukan (WAJIB dibaca)

1. **Cache SWR browser:**
   - Executive (dan halaman lain yang memakai `pmoSwr`) langsung menggambar data dari cache browser **sebelum** skrip di akhir halaman (Gallery, skrip sisipan) termuat.
   - Kalau data segar dari server sama dengan cache, halaman **tidak digambar ulang**.
   - Akibatnya, apa pun yang bergantung pada skrip belakangan tidak jalan. Contohnya pengelompokan tabel keuangan dan Story Lapangan yang kosong.
   - Solusi yang dipakai: skrip sisipan di akhir halaman memanggil ulang render bila DOM belum diproses. Contoh: `pmoExecGroups(currentReportData)` dan `renderExecStories(...)` jika belum ada `.gl-st`. Placeholder awal `#exStories` berisi teks "Memuat foto lapangan…", jadi jangan cek "children kosong".
2. **Bentrok nama class CSS:** class `.dev` (dan mungkin class pendek lain) sudah dipakai halaman lama untuk pil deviasi (`display:inline-block`). Akibatnya baris tabel rusak. Selalu pakai prefiks unik untuk class baru, misalnya `xg-`, `pg-`, `px-`.
3. **`HTML_PATCHES` mencocokkan teks persis.** Contoh: `ExecutiveDashboard.html` punya dua `</body>`, yang pertama ada di dalam string JS. Selalu pilih `find` yang unik dan cek `gas_patch_miss`.
4. **Template literal di `BRIDGE_CODE`:** `\n` atau `\s` di regex harus ditulis `\\n` / `\\s`.
5. **Mode Baca:** penyimpanan dari Tambah/Edit Proyek, Input Progress, dan lain-lain ditolak. Untuk uji input, pakai mode Uji coba.
6. **Kelompok proyek** ditulis ke DB setelah RPC sukses: `groups.setSync`, lalu `settle()` di `routes/gas.js`. Kalau RPC gagal, `discard()`.
7. **Login legacy:** submit form ditangkap di fase *capture* oleh skrip tambalan. Logika sukses milik Login.html lama **tidak pernah dijalankan**. Relevan untuk animasi stop motion, lihat Rencana R2.
8. **Sinkron data adalah penggantian total** data spreadsheet dari Google. Data uji di server hilang saat kembali ke Baca, dan itu memang disengaja.
9. **Antarmuka file (khusus alur lama dengan Claude):** menyalin ulang file dengan nama/path sumber yang sama kadang terkirim versi lama. Selalu verifikasi isi file di laptop setelah ditulis.
10. Format angka Indonesia (koma desimal). Nama proyek ditampilkan lewat `pmoProjName()`. Nilai keuangan dalam **juta rupiah**.

---

## 4A. Cara kerja wajib & checklist sebelum menyerahkan perubahan (Claude & Antigravity)

Ditetapkan pemilik 30 Nov 2026 setelah kejadian halaman PEP macet di "Memuat data…" karena perubahan diserahkan tanpa uji halaman lengkap. **Semua agent wajib mengikuti urutan ini.** Pemilik bukan programmer, jadi hasil yang diserahkan harus sudah teruji, bukan "coba dulu".

### 4A.1 Sebelum mulai
1. **Ambil versi terbaru.** Claude dan Antigravity sama-sama mengubah repo. Selalu `git fetch` / pull `origin/main`, lalu bandingkan file di laptop dengan `origin/main` sebelum mengedit. Jangan bekerja dari salinan lama atau cache.
2. **Baca konteks:** HANDOVER (bagian ini, §3.3, §4) dan dokumen konsep terkait (mis. `docs/PEP-KONSEP.md`).
3. **Perubahan besar: konsep dulu.** Jelaskan konsep ke pemilik, tunggu keputusan. Setelah pemilik memutuskan, **langsung kerjakan** — jangan berhenti di konsep. Perubahan kecil/perbaikan bug langsung dikerjakan.
4. **Cari akar masalah, bukan gejalanya.** Contoh: "Forecast Agu 2040" ternyata dari ekstrapolasi laju awal kurva S; buktikan dengan menjalankan rumus aslinya pada data yang mirip sebelum memperbaiki.

### 4A.2 Aturan arsitektur (ringkas — detail di §3.3 dan §4)
- **Jangan edit `legacy/`.** Ubah lewat `HTML_PATCHES` / `GS_PATCHES` di `src/gas/*.js` (daftarkan di `runtime.js`). `find` harus unik dan persis.
- **Data baru di tabel Postgres terpisah** (prefiks per fitur, mis. `pep_`), **bukan** `gas_sheets` — sinkron 15 menit adalah penggantian total.
- **Prefiks CSS unik** untuk class baru (`pep-`, `wkdv-`, …).
- **Jangan menulis tag penutup `</body>`, `</head>`, `</html>`, `</style>`, `</script>` utuh di dalam string JS.** Patch yang menyasar tag penutup akan menyisip di tengah string dan merusak seluruh skrip halaman. Pecah: `'<' + '/body>'` (contoh helper `pepEnd()` di `pep.html`).
- **Satu sumber angka.** Bila dua halaman menampilkan angka yang sama (mis. lintasan kritis PEP vs Master Schedule), pakai kode yang sama — jangan menyalin ulang rumus. Contoh: `src/lib/cpm.js` menjalankan `window.MSC` dari halaman Master Schedule **hasil patch** (`runtime.htmlPages()`); penanda `window.MSC=(function(){ … \n})();` jangan diubah. Perubahan CPM dibuat lewat patch (`src/gas/ms-cpm-fix.js`) agar halaman dan PEP ikut sekaligus. Detail & konsep: `docs/MS-CPM-KONSEP.md`.
- **Dokumen rencana tanpa data aktual.** PEP saat DRAF/DIAJUKAN hanya menampilkan rencana; aktual hanya di Lapis 3 setelah DISAHKAN, tidak pernah tercetak (lihat `docs/PEP-KONSEP.md` §13).
- **Server tidak mengirim data yang tidak boleh tampil** (bukan sekadar disembunyikan di layar).

### 4A.3 Checklist verifikasi (semua WAJIB sebelum melapor "selesai")
| # | Cek | Cara |
|---|---|---|
| 1 | Sintaks | `npm run verify` (mencakup `node --check` semua `src/**/*.js` dan `scripts/`) |
| 2 | Patch tidak ada yang hilang | `npm run verify` → tidak ada `gas_patch_miss` |
| 3 | **Halaman lengkap**, bukan file sumber saja | `npm run verify` merakit setiap halaman seperti di server (patch + include) dan mengecek **setiap blok `<script>`**. Kesalahan halaman PEP 30 Nov lolos karena hanya file `pep.html` yang dicek |
| 4 | Jalan di browser | Buka halaman yang diubah (lokal/Playwright) sampai selesai memuat: **tidak ada error skrip**, fitur yang diubah benar-benar diklik/dijalankan; cek tema gelap & terang dan lebar sempit bila menyentuh tampilan |
| 5 | Data realistis | Uji logika baru dengan data yang mirip proyek nyata (mis. baseline Tangki SA, kontrak Fosfat Rp 161,6 M). Untuk angka, cocokkan dengan sumber resmi (mis. total termin = Lampiran K; CPM = halaman Master Schedule) |
| 6 | Hasil ekspor dibuka | File Excel/PDF yang dihasilkan dibuka dan diperiksa per halaman (ukuran halaman, kolom terpotong, label bertumpuk) |
| 7 | Uji yang membuktikan | Bila memperbaiki bug, pastikan uji **gagal** pada kode lama dan **lolos** pada kode baru |
| 8 | Tidak ada sisa uji | Jangan ikut commit baris/berkas khusus uji (mis. export debug, file harness). Periksa `git diff` sebelum menyerahkan |
| 9 | File di laptop benar | Setelah menulis ke laptop, cocokkan ukuran/isi dengan hasil kerja (pernah terjadi file tertulis versi lama) |
| 10 | Catat | Tambah satu baris di "Riwayat perubahan" (§ log) dan perbarui dokumen konsep bila ada keputusan baru |

`npm run verify` tidak butuh database dan selesai dalam beberapa detik. Keluar dengan kode 1 bila ada yang gagal. Peringatan "tag penutup ganda" untuk ExecutiveDashboard sudah diketahui (template cetak di string JS) — peringatan baru di halaman lain harus diperiksa.

### 4A.4 Melapor ke pemilik
- **Bahasa Indonesia**, jangan memanggil pemilik "Bapak", ringkas dan jelas.
- Sebutkan: apa yang dikerjakan, **apa yang sudah diuji dan hasilnya**, dan **apa yang belum bisa diuji** (mis. butuh login/database server) secara terang.
- Daftar file yang berubah, pesan commit yang disarankan, langkah **Commit (GitHub Desktop) → Push origin → Redeploy di Coolify** (dokumen saja tidak perlu redeploy), lalu apa yang perlu dicek di browser.
- Akui kesalahan secara langsung, perbaiki, dan tambahkan pengaman agar tidak terulang (contoh: skrip `scripts/verify.js` dibuat setelah kejadian PEP macet).
- Jangan pernah meminta atau menempel password, isi `.env`, kunci SSH, atau API key.

---

## 5. Cara menguji lokal

```bash
# Postgres lokal (contoh)
pg_ctl -D /tmp/pgt/data -o '-p 5499 -k /tmp/pgt' start
export DATABASE_URL='postgres://postgres@localhost:5499/pmo?host=/tmp/pgt' TZ=Asia/Bangkok PORT=3000 SESSION_SECRET=<acak-32-char>
node src/create-user.js           # buat akun admin uji (lihat isi skrip)
node src/server.js                # migrasi otomatis saat start
# Impor data: login admin → /admin/data → unggah .xlsx ekspor "PMO DASHBOARD" dari Google Sheets
```
- Uji UI dengan Playwright. Contoh skenario yang sudah dipakai:
  - login → `/app?page=portal` dan `/app?page=executive`;
  - `pmoPresentStart()` untuk membuka mode presentasi;
  - halaman Weekly: `/app?page=weekly&project=Dermaga%20A`;
  - Tambah/Edit Proyek: `/app?page=project`.
- Untuk Google Drive, ada server tiruan opsional lewat `GOOGLE_DRIVE_API`, `GOOGLE_TOKEN_URL`, `GOOGLE_CLIENT_ID=x`, `GOOGLE_CLIENT_SECRET=y`.
- Selalu jalankan `npm run verify` (lihat §4A.3) sebelum menyerahkan perubahan.

---

## 6. Rencana ke depan (urut prioritas)

### R1 — Sinkronkan pembaca XML Master Schedule (versi Apps Script v243) · **SELESAI (14 Nov 2026, commit `762c563`)**
- `legacy/Code.gs`, `legacy/MasterSchedule.html`, dan `legacy/Login.html` telah disinkronkan dari `docs/apps-script-v243/`.

### R2 — Animasi pembuka "stop motion" Login → Portal · **SELESAI (14 Nov 2026, commit `9aea29a`)**
- Diimplementasikan lewat `src/gas/portal-intro.js`, `src/routes/login-page.js`, `src/routes/gas.js`, `src/gas/store.js`, `src/routes/admin.js`, dan `views/pages/admin-data.ejs` (durasi ~5 detik setelah login sebelum masuk Portal, dapat diaktifkan/nonaktifkan di `/admin/data`).

### Tambahan Selesai 14 Nov 2026 (`bbc0945` .. `ec41c4e`)
- **Pengelompokan & Tampilan Executive/Weekly:** Peta deviasi bulanan, 3-month look ahead, target/milestone, dan kartu realisasi keuangan dikelompokkan per Pengembangan & Rutin; perbaikan tampilan mobile (Weekly `.pmo-cards`, `#pmoGroupSummary` di tab `Ringkasan`, Weekly `#sec-msc` di tab `Kurva S`).
- **Backup & Pemantauan Admin (`/admin/data`):** Ekspor & pulihkan backup `.json` (`src/lib/groups.js`, `src/routes/admin.js`, `views/pages/admin-data.ejs`) dan panel **Kapasitas database** (`pg_database_size` & 8 tabel terbesar).
- **Portal & Narasi Eksekutif Direksi:** Kartu progres Portal memakai data cut-off bulanan dengan judul `Progres Proyek Cut off Bulan <Periode>`; Ringkasan Eksekutif di Portal & Executive menampilkan narasi Direksi (SPI `actual/plan`, CPI, serapan RKAP per kategori, status Proyek Selesai, Fokus Tindak Lanjut Direksi) tanpa kartu KPI atas, tanpa Mode Ringkas, dan tanpa badge `PERLU PERHATIAN`.
- **Presentasi PDF & Kunci Slide Weekly:** Migrasi `db/migrations/004-pres-drive.sql`, `src/google/auth.js`, `src/routes/pres.js` menyimpan slide PDF baru ke Google Drive (`PMO Presentation Slides`), serta `src/gas/pres-extra.js` & `src/gas/runtime.js` memakai kunci `weekly:<PROJECT_ID>` dengan fallback nama lama.

### Perbaikan audit 15 Nov 2026 (Claude)
- Narasi Ringkasan Eksekutif di Executive kini memakai data yang sedang dirender (`window.__pmoBriefData`), sehingga kelompok Pengembangan/Rutin benar (sebelumnya CSU-3 ikut terhitung Pengembangan karena `renderBrief` dipanggil sebelum `currentReportData` diisi).
- Kartu narasi Executive diberi padding (`#xbExec`); kalimat Fokus Tindak Lanjut tidak lagi berakhir "…." atau terpotong di tengah kata.
- Portal: kartu cut-off bulanan **tanpa** baris "Naik … poin" (desktop & HP) — keputusan pemilik.
- Kartu realisasi keuangan per kelompok: nominal ringkas (Rp x,xx T / Rp x,x M; nilai penuh di tooltip).
- Peta deviasi: indentasi sub-proyek dihemat.
- Admin → Kapasitas database: kolom "Jumlah baris" memakai hitungan pasti (`count(*)`).
- **Animasi pembuka diganti video motion graphics** (Remotion) landscape 1920×1080, 10 detik: `public/media/pmo-intro.mp4` (+ poster). Sumber: `OneDrive\Documents\REMOTION PROJECT\vid-remotion`, komposisi `PmoIntroLandscape` (`src/PmoIntroLandscape.tsx`; timeline asli 15 dtk dimampatkan lewat `src/timing.ts`, `TIME_SCALE = 10/15`). Render ulang: `npx remotion render src/index.ts PmoIntroLandscape output/pmo-intro-landscape-10s.mp4 --crf=24`, lalu salin ke `public/media/pmo-intro.mp4`. Diputar tanpa suara (aturan autoplay browser) dengan tombol **Suara** dan **Lewati**; Esc juga menutup; pengaman maksimal 13 detik; `prefers-reduced-motion` → gambar penutup 1,5 detik. Disajikan via `app.use('/media', express.static(public/media))`; Dockerfile menyalin folder `public`.

### R3 — Kelompok proyek tahap 3 · **SELESAI (15 Nov 2026, Claude — lihat bagian di bawah)**
- Laporan Bulanan dan Pelaporan Manajemen dikelompokkan Pengembangan/Rutin. Sub-proyek ditaruh di bawah induk sebagai lampiran, tetap dihitung sendiri-sendiri.
- PIC proyek induk otomatis bisa melihat sub-proyeknya (`src/lib/access.js` dan `userCanAccess_`/`userCanOperateProject_` di bridge).
- Executive versi HP (mode ponsel `mRender`) ikut dikelompokkan.
- Ringkasan hero Portal per kelompok, bila diminta.

### R4 — Uji coba menyeluruh di mode Uji coba
- Pindahkan server ke **Uji coba**. Coba semua modul tulis:
  - Input Progress, EPCC, Dokumen, Engineering, Library, Galeri (unggah foto), Pelaporan Manajemen, Laporan Bulanan, Tambah/Edit Proyek, dan AI (Sena);
  - unggah XML Master Schedule.
- Bandingkan hasil dengan Apps Script. Kembalikan ke Baca bila ada masalah.

### R5 — Cutover ke Produksi
1. Umumkan *freeze* input di Apps Script, misalnya Jumat sore.
2. Admin → Impor Data → **Sinkron sekarang**, lalu verifikasi angka Portal dan Executive sama dengan Apps Script.
3. Pindah mode ke **Produksi** (ketik `PINDAH`).
4. Apps Script lama: tampilkan pesan "Aplikasi pindah ke pmopetrokimia.tech" atau batasi akses (deployment read-only).
5. Pantau log dan backup harian di minggu pertama.

### R6 — Operasional & keamanan
- **Uji restore backup R2 (selesai 14 Nov 2026):** Diuji ke database sementara `pmo_restore_test` pada container `ffqpcdob9wkuacesuueycolv` (`postgres:18-alpine`) dari file `.dmp` terbaru di `/data/coolify/backups/databases/root-team-0/pmo-db-ffqpcdob9wkuacesuueycolv/`. Hasil bersih tanpa error (`users=27`, `sheets=43`, `groups=7`), lalu `pmo_restore_test` dihapus kembali:
  ```bash
  DB=ffqpcdob9wkuacesuueycolv
  BK=$(ls -t /data/coolify/backups/databases/root-team-0/pmo-db-$DB/*.dmp | head -n 1)
  docker exec -i $DB psql -U postgres -c "DROP DATABASE IF EXISTS pmo_restore_test;"
  docker exec -i $DB psql -U postgres -c "CREATE DATABASE pmo_restore_test;"
  docker exec -i $DB pg_restore -U postgres -d pmo_restore_test --no-owner --no-acl < "$BK"
  docker exec -i $DB psql -U postgres -d pmo_restore_test -c "SELECT (SELECT count(*) FROM users) AS users, (SELECT count(*) FROM gas_sheets) AS sheets, (SELECT count(*) FROM project_groups) AS groups;"
  docker exec -i $DB psql -U postgres -c "DROP DATABASE pmo_restore_test;"
  ```
- **Healthcheck Coolify (selesai 14 Nov 2026):** Diaktifkan di `pmo-web` → Healthcheck (`GET http://localhost:3000/health`, expected `200`, start period `30s`).
- Opsional: proxy Cloudflare (oranye) di depan VPS. Uji dulu karena SSL dan Traefik sudah benar.
- Domain profesional lewat tim IT. Cukup ganti DNS, `APP_BASE_URL`, dan redirect URI OAuth di Google Cloud.
- Akun Google untuk Drive saat ini Gmail pribadi. Bisa diganti nanti lewat Admin → Koneksi Google, dan folder Drive harus dibagikan ke akun baru.

### R7 — Hal kecil yang tercatat · **SELESAI (14 Nov 2026, commit `d0f026e` .. `ec41c4e`)**
- Slide PDF presentasi baru dipindahkan ke Google Drive (`PMO Presentation Slides`) via `db/migrations/004-pres-drive.sql` & `src/routes/pres.js` (slide lama di DB tetap dilayani).
- Kunci susunan slide Weekly menggunakan `weekly:<PROJECT_ID>` dengan fallback `weekly:<NAMA_PROYEK>` di `src/gas/pres-extra.js`, `src/gas/runtime.js`, dan `src/routes/pres.js`.
- Kartu Portal memakai data cut-off bulanan dengan judul `Progres Proyek Cut off Bulan <Periode>`.
- Ringkasan Eksekutif (Portal & Executive) memakai narasi Direksi dengan SPI (`actual/plan`), CPI, dan serapan RKAP per kategori Pengembangan & Rutin.
- Pemantauan kapasitas database (`pg_database_size` & 8 tabel terbesar) tersedia di `/admin/data`.

### R8 — Menu Project Execution Plan (PEP) & Mode Presentasi PEP · **TAHAP 1 SELESAI (29 Nov 2026)**
- Rancangan lengkap ada di `docs/PEP-KONSEP.md` (diselaraskan Claude + Antigravity dan disetujui pemilik).
- **Tahap 1 selesai:** migrasi `db/migrations/018-pep.sql` (6 tabel `pep_docs`, `pep_bab`, `pep_kontrak`, `pep_termin`, `pep_bobot`, `pep_register` — tanpa menyentuh `gas_sheets`), `src/lib/pep.js` (perakitan 15 bab 3 lapis read-only dari dashboard, pemeriksaan bobot kontrak vs dashboard, usulan regex gratis dari `doc_text`, impor termin K & bobot Q via Excel/tabel, alur revisi & snapshot), `src/routes/pep.js`, halaman virtual `src/gas/pep.html` + `src/gas/pep.js` (Unified Hero Banner `public/media/pep-banner.jpg`, Control Tower 15 kartu + 5 klaster, Workspace 3 lapis, modal Data Kontrak/Impor/Register K3 & Risiko 5×5, cetak PDF 15 bab), menu M1 setelah Master Schedule + Ctrl K + `KONTRAKTOR_PAGES`.
- **Tahap 2 berikutnya:** penyempurnaan register khusus (Change Order SLA countdown, Interface Lampiran P), hitung mundur review dokumen 7+3 hari per dokumen, Bab 5 bagan organisasi, dan **Mode Presentasi PEP** (`pep:<PROJECT_ID>` di `pres_sets`, 3 preset cepat, lompat bab `01–15`).


### Tema warna + navigasi Tipe A · 15 Nov 2026 (Claude)
- **Tema mode terang:** Biru (bawaan), Sage (hijau), dan Mocha (coklat). Semuanya ada di `src/gas/nav-theme.js`.
  - `<html data-accent>` diisi server di `<head>`, sehingga tidak ada kedipan warna. Variabel `--bg/--card/--ink/--pri/...` ditimpa dengan selektor `html[data-accent=..]:not([data-theme=dark])`. Mode gelap tidak berubah.
  - Sidebar berwarna gelap di mode terang untuk ketiga tema: biru `#0B3A66`, sage `#0F2A1D`, mocha `#3B2A1F`. Variabelnya di-scope ke `aside.side`.
  - Hero/banner ikut tema hanya di halaman `portal, executive, weekly, input, project, monthly` (lewat atribut `data-page`). Master Schedule memakai class `.hero` untuk banner terang, jadi jangan disamakan.
  - Pilihan per akun ada di menu akun → "Warna tema". Nilainya tersimpan di kolom `users.ui_accent` (`db/migrations/005-ui-accent.sql`) melalui `POST /api/prefs/accent`.
  - Tema bawaan untuk akun yang belum memilih diatur Admin di `/admin/data` (`gas_props 'SYS:ACCENT'`, `POST /api/admin/accent`).
- **Navigasi Tipe A:**
  - **Sidebar akordeon** (patch ke `setupModularSidebar` di AccountMenu, `NAV_PATCHES`): grup halaman aktif terbuka, sedangkan membuka satu grup menutup grup lain. M1 tetap selalu terbuka. Judul grup ditulis utuh.
  - **Grup "Isi halaman"** disembunyikan dari sidebar dengan CSS, tetapi tetap ada di DOM karena dipakai menu HP (`isiItems()`). Gantinya adalah baris `#pmoPbar` yang menempel di bawah header: breadcrumb, tab EPCC (Engineering/Procurement/Construction/Commissioning), dan chip isi halaman yang memanggil `.click()` tombol aslinya.
  - **Tab EPCC:** di halaman `epcc`, berpindah bidang memakai tombol `data-field` bawaan halaman (tanpa reload) dan URL `field=` ikut diperbarui. Dari Engineering, tab berpindah halaman lewat `pmoGoWithProject`.
  - **HP (≤760px):** baris ini hanya tampil di halaman EPCC (tab saja). Isi halaman tetap ada di dok bawah.
- **Menu melayang saat sidebar diciutkan** (`.app.collapsed`):
  - Arahkan kursor atau fokus ke grup, lalu panel `.pmo-fly` muncul di kanan sidebar berisi daftar halaman grup itu. Klik pada panel menjalankan `.click()` tombol aslinya.
  - Panel memakai `position:fixed`, karena sidebar memakai `overflow:hidden`.
  - Tombol panah kanan masuk ke panel, Esc menutupnya. Panel tidak dipakai di HP.
- **Ctrl K:**
  - Pencarian (AccountMenu & PmoUi, patch `collect()`) sekarang memuat daftar halaman lengkap sesuai hak akses akun (`pmoNavExtra` di nav-theme.js), ditambah "Isi halaman ini" dari halaman aktif.
  - Kata kunci Indonesia ikut dicari, misalnya "pengadaan" menemukan Procurement dan "cctv" menemukan Live View.


### Peningkatan Sena · 15 Nov 2026 (Claude)
Semua perubahan ada di `src/gas/sena-extra.js`: `SENA_BRIDGE` dijalankan setelah `BRIDGE_CODE`, dan `SENA_PATCHES` dimasukkan ke HTML_PATCHES.
- **Klarifikasi:**
  - Alat baru `tanya_balik`. `aiCall_` dibungkus: bila Claude memanggil alat ini, `askAssistant` mengembalikan `{clarify:{question, options}}`.
  - Widget menampilkan tombol pilihan. Status di log `KLARIFIKASI`, sehingga tidak dihitung kuota.
- **Tautan "Buka di halaman":**
  - Claude menulis `[[teks|KODE|BIDANG|PROYEK_ID]]`, dengan BIDANG = ENG/PROC/CONS/COM/DOC/WEEKLY.
  - Server hanya menerima KODE yang muncul di hasil alat. Pemeriksaannya lewat `aiRunTool_` yang dibungkus untuk mencatat nilai `id/kode/no/nomor`. Kode karangan berubah jadi teks biasa.
  - Respons berisi `answer` (teks polos untuk riwayat dan suara), `answerLinked` (berpenanda ⟦Ln⟧), dan `links[]`.
- **Sorot item:** URL `?sena=<kode>` ditangani di nav-theme.js (`senaFocus`): cari baris berisi kode → buka tab "Item…/Dokumen" → isi kotak cari halaman → sorot. Bila tetap tidak ketemu setelah 14 detik, muncul toast.
- **Draf:**
  - Tombol "Buat draf" di atas kotak tanya mengirim `req.draft` = `ringkasan | concern | highlight | email`. Prompt mode draf mengatur format.
  - Jawaban tampil di textarea yang bisa diedit, dengan tombol Salin. Draf memakai kuota.
- **Peringatan dini** (`getNotifications` dibungkus, kind `alert`, hanya ADMIN/INPUT/PIC, cache `perfCached_('senaAl|…')`):
  - deviasi memburuk 3 minggu berturut-turut (dan sudah negatif);
  - grup "lintasan kritis" CPM dengan item tertinggal (perlu sheet LOGIKA terisi);
  - dokumen engineering menunggu review > 14 hari;
  - jaminan berakhir ≤ 30 hari (digabung per proyek).

  Setiap peringatan punya `action` (+ `sena` untuk sorot) dan `ask` untuk tombol "Tanya Sena" (tombol hanya muncul bila akun punya akses Sena).
- **Akses Sena:**
  - Kolom `users.sena_access` (`db/migrations/006-sena-access.sql`) dicentang di Kelola Akun ("Akses Sena"), misalnya untuk direktur.
  - `aiIsAdmin_` diganti: ADMIN atau `senaAccess`. Data tetap dibatasi `userCanAccess_` akun tersebut.
- **Perbaikan kuota:** sebelumnya kuota harian tidak pernah bertambah, karena status log `OK · n putaran` ≠ `OK`. Sekarang dihitung lewat `aiLog_` yang dibungkus.
- **Uji lokal tanpa kunci asli:**
  - set `ANTHROPIC_API_KEY=apa-saja` dan `SENA_TEST_API_URL=http://127.0.0.1:4555/v1/messages` (hanya alamat localhost yang diterima), lalu jalankan server Claude tiruan;
  - JANGAN isi `SENA_TEST_API_URL` di Coolify.


### Sena v2 · 24 Nov 2026 (Claude)
- **Jalur baru, async:** `POST /api/sena/ask` (ADMIN atau `sena_access`) → `{jobId}`, lalu widget polling `GET /api/sena/job/:id` tiap 1,5 dtk (`src/routes/sena.js`, `src/lib/sena.js`). Panggilan Claude memakai `fetch` Node, jadi server tidak lagi terblokir oleh `UrlFetchApp` sinkron. `askAssistant` lama sengaja dimatikan (pesan "muat ulang halaman").
- **Mode & model** (`pickMode`): `cepat` → Haiku 5.5, effort low, max 3000; `analisis` → Sonnet 5.5, medium, 10000; `rapat` → Sonnet 5.5, high, 16000. Tombol "Bahan rapat" di widget memaksa mode rapat.
- **Anti jawaban kosong:** bila putaran terakhir terpotong/kosong, satu panggilan tambahan tanpa tool ("Data sudah cukup. Tulis jawaban akhir…").
- **Tool baru:** `paket_rapat` (ringkasan + K3, slide progres & 3MLA, item terlambat/kritis, dokumen engineering menunggu lama, jaminan/asuransi, isu, tindak lanjut MoM, surat terbaru) dan `cari_dokumen` (indeks teks dokumen).
- **Tombol "Jadikan isu manajemen"** di jawaban mode rapat → `POST /api/pres/issues`.
- **Kuota & biaya:** tabel `ai_usage` (`db/migrations/016-sena.sql`) mencatat token & USD tiap pertanyaan; yang dihitung kuota hanya status OK. Batas 5/hari per akun dan anggaran 10 USD/bulan (WIB) diperiksa sebelum bertanya.
- **Indeks dokumen** (`src/lib/doctext.js`, tabel `doc_text`): Kontrak, Addendum, OK, MoM, Surat masuk/keluar, Asuransi (PDF Drive). Teks pdf.js; halaman hasil scan di-OCR Tesseract (±6 dtk/halaman, maks 40 halaman OCR). Jalan otomatis 3 menit setelah start lalu tiap 10 menit, 3 dokumen per putaran. Status: `GET /api/sena/status` (admin), paksa: `POST /api/sena/index`.

### Input Progress Mingguan · unggah video/materi + input kontraktor · 25 Nov 2026 (Claude)
- **Unggah file** (tombol di samping "Cek link"): video MP4/MOV/M4V/WEBM maks 2 GB, materi PDF/PPT/XLS/DOC maks 200 MB.
  - Browser mengirim file **langsung ke Google Drive akun tim proyek** (sambungan menu Arsip, tabel `google_project_auth` + folder tujuan), per potongan 16 MB. Isi file tidak lewat VPS.
  - Jeda / Lanjut / Batal; koneksi putus → menunggu lalu bertanya ke Google sudah sampai byte berapa dan melanjutkan. Peringatan bila tab ditutup saat unggah.
  - Sisa ruang Drive akun tim dicek sebelum mulai. File disimpan di `<folder tujuan>/W<n>/W<n> - Video - <nama>.mp4`, akses "siapa saja yang memiliki link", link terisi otomatis.
  - Server: `src/lib/weekly-upload.js`, `src/routes/weekly-upload.js` (`GET /api/weekly-upload/status`, `POST /api/weekly-upload/session`, `POST /api/weekly-upload/done`). Memakai helper `src/arsip/service.js` (token, gapi, subFolder, shareAnyone).
  - Tabel `weekly_uploads` (`db/migrations/017-weekly-upload.sql`): BARU → AKTIF / DIBUANG. Setelah `submitWeeklyInput` berhasil (`routes/gas.js`), file minggu itu yang tidak dipakai di sel mana pun dan tidak dipakai kiriman kontraktor yang menunggu **dipindah ke sampah Drive**.
  - Hak unggah: ADMIN, PIC/INPUT proyeknya (PROYEK_ID akun), KONTRAKTOR proyeknya.
- **Kontraktor** boleh membuka Input Progress Mingguan untuk proyeknya (`KONTRAKTOR_PAGES` + gerbang `ktr-access.js` + menu "Input HSE & Video Mingguan"):
  - hanya bagian HSE dan video/materi; progres, concern, highlight disembunyikan. Tombol "Kirim ke PIC / Admin" → `submitKtrWeekly` → tabel `ktr_weekly` (status BARU).
  - Form PIC/Admin untuk minggu itu otomatis memuat kiriman (banner "Kiriman kontraktor…"); setelah PIC/Admin menyimpan, kiriman ditandai DIPAKAI (`payload.ktrDraftAt`).
  - Kontraktor tetap tidak bisa memanggil `submitWeeklyInput` maupun API Input Progress Bulanan.
  - Berkas: `src/gas/weekly-upload.js` (GS + patch InputApi/InputProgress/AccountMenu), `src/gas/ktr-access.js`, `src/gas/nav-theme.js`.
- Uji lokal: `GOOGLE_DRIVE_API`, `GOOGLE_DRIVE_UPLOAD`, `GOOGLE_TOKEN_URL` diarahkan ke server Drive tiruan.

### R3 + presentasi bertema + slide video · 15 Nov 2026 (Claude)
- **R3** (`src/gas/groups-r3.js`):
  - **Hak ubah PIC/INPUT** (bridge `userCanOperateProject_`):
    - semua proyek di `project_ids`; sebelumnya hanya proyek pertama, karena `legacyUser` hanya mengirim satu `projectId`. Sekarang `projectIds` ikut dikirim;
    - sub-proyek dari induk yang dipegang.
  - **Pilihan proyek dikelompokkan:** optgroup "Proyek Pengembangan" / "Proyek Investasi Rutin", sub-proyek dengan tanda "↳" di bawah induknya, atau "(sub-proyek INDUK)" bila induk tidak ada di daftar. Berlaku di halaman `monthly`, `report`, `monthlydoc`, `weeklyprint`, dan `input`. Snippet disisipkan oleh `wrapPage` lewat `opts.page`.
  - **Kartu `#pmoSubx`** di Laporan Bulanan, Pelaporan Manajemen, dan Buat Laporan Bulanan:
    - induk → "Lampiran sub-proyek" dengan tombol "Buka laporannya";
    - sub → "Sub-proyek dari …" dengan tombol "Buka laporan induk".
  - **Executive versi HP:** `mRender` dibungkus. Kartu proyek dikelompokkan dan sub-proyek diberi label (memakai `pmoExecOrder`).
  - Ringkasan hero Portal per kelompok belum dibuat (opsional, bila diminta).
- **Mode presentasi ikut tema** (`presCss()` di nav-theme.js): lapisan `.pp`, layar pembuka `.pp-boot`, sampul/penutup `.px-*`, panel Materi tambahan, dan teks sorotan banner (`.hero h1 span`) memakai warna Sage/Mocha. Tema Biru dan mode gelap tidak berubah.
- **Slide video proyek di presentasi Executive** (`src/gas/pres-video.js`, `pres-extra.js`, `routes/pres.js`):
  - Fungsi Apps Script baru `getPresVideoOptions` (ditambahkan ke kode saat runtime dimuat) membaca `LINK_VIDEO` DATA MINGGUAN per proyek per minggu.
  - Di Materi tambahan → Susunan slide → "Slide video proyek": pilih proyek dan minggu. Item disimpan di `pres_sets` sebagai `{type:'video', project, week, pos, title}`.
  - Slide memakai iframe Drive preview, YouTube (nocookie), OneDrive embed, atau `<video>` mp4. Iframe hanya dipasang saat slide aktif, sehingga video berhenti saat slide berpindah.


### Video pembuka & CCTV jaringan internal · 15 Nov 2026 (Claude)
- **Video pembuka** (`portal-intro.js`, `login-page.js`):
  - Video diunduh lebih awal di halaman Login, sehingga cache sudah terisi sebelum Portal dibuka.
  - Selama video belum siap, tampil penanda "Memuat…" di atas poster.
  - Intro dilewati bila video belum mulai dalam 4 detik, tersendat lebih dari 3 detik, galat, atau browser melarang putar otomatis. Batas keras 14 detik.
  - Sumber video dipasang lewat `v.src` (bukan `<source>`), supaya event `error` terdeteksi.
- **CCTV pilihan A** (`src/gas/live-lan.js`):
  - Jenis **Tautan** boleh memakai `http://` khusus alamat LAN (10.x, 172.16–31.x, 192.168.x). Patch ini diterapkan ke `LiveApi.gs` lewat mekanisme baru **GS_PATCHES** di runtime.js.
  - Halaman Live View menampilkan pesan "jaringan internal perusahaan" dengan tombol "Buka NVR di tab baru".
  - Pada mode **Baca**, kamera ditambahkan sebagai baris baru di sheet `CCTV` di Google Sheets. Validasi `http` di Apps Script lama tidak ikut berubah, jadi jangan menambah lewat aplikasi lama.
  - Pilihan B (jembatan RTSP→HLS + Cloudflare Tunnel) menunggu data dari tim CCTV/IT: merek/model NVR, port RTSP, akun lihat-saja, daftar channel, dan izin IT.


### Sidebar ciut rapi + video pembuka versi HP · 16 Nov 2026 (Claude)
- **Sidebar diciutkan** (`.app.collapsed`, nav-theme.js):
  - Hanya tampil satu tombol ikon per grup (M1/M3/M2·M4/M5/INPUT), item halaman disembunyikan. Grup aktif disorot `.pmo-act`.
  - Klik, Enter, atau arahkan kursor ke ikon grup membuka menu melayang `.pmo-fly` berisi halaman grup itu. Scrollbar disembunyikan.
- **Video pembuka versi tegak:**
  - File `public/media/pmo-intro-portrait.mp4` (1080×1920, 10 detik, ±2 MB), dengan poster dan gambar akhir `pmo-intro-portrait-*.jpg`.
  - Dipakai bila layar portrait dan lebar < 900px. Ditampilkan dengan `object-fit:contain` di atas latar gradasi yang senada.
  - Sumbernya komposisi Remotion `PmoDashboardMotion`, sekarang 10 detik dengan musik fade-out 1 detik. Render ulang dengan perintah:
    `npx remotion render src/index.ts PmoDashboardMotion output/pmo-intro-portrait-10s.mp4 --crf=26`.


### Arsip Materi Weekly · 16 Nov 2026 (Claude)
Tujuan: video dan materi weekly yang tautannya mengarah ke Drive kontraktor atau perorangan disalin ke Drive tim proyek, supaya tautan tidak putus kalau kontraktor menghapus atau memindah file.

**Lokasi dan hak akses**
- Halaman `/arsip`, ada di menu akun dan header admin.
- Hanya Admin, atau PIC proyek itu. PIC dari proyek induk juga boleh untuk sub-proyeknya.
- File terkait: `src/arsip/service.js`, `src/routes/arsip.js`, `views/pages/arsip.ejs`, `db/migrations/007-arsip.sql`.

**Alur**
1. PIC menghubungkan akun Google **tim proyek** per proyek (tabel `google_project_auth`). Callback OAuth: `/arsip/google/callback`, wajib ditambahkan ke Authorized redirect URIs di OAuth client Google Cloud.
2. PIC memilih folder tujuan. Sistem memeriksa bahwa akun tim boleh menambah file ke folder itu.
3. Inventaris dibaca dari LINK_VIDEO dan LINK_MATERI di DATA MINGGUAN PROYEK. Status tiap tautan:
   - `tim`: pemiliknya akun tim, dilewati;
   - `salin`;
   - `onedrive` / `akses` / `folder` / `lain`: unggah manual.
   Sisa kuota Drive dicek dan proses ditolak kalau ruangnya kurang.
4. Proses latar belakang menjalankan langkah berikut per file:
   - `files.copy` di dalam Google (tidak lewat VPS) ke subfolder per minggu, misalnya `W103/`;
   - izin "anyone with link: reader";
   - verifikasi salinan;
   - ganti tautan sel.
   File yang sama di beberapa sel disalin sekali saja.
5. Ganti tautan:
   - selalu ditulis ke data server (store + flush);
   - kalau mode bukan `produksi` dan Koneksi Google utama aktif, juga ditulis ke Google Sheets induk (`spreadsheets.batchUpdate` updateCells, link sel), supaya sinkron 15 menit tidak mengembalikan tautan lama.
6. Riwayat disimpan di `arsip_items`, yang berisi tautan lama dan baru. Tombol "Pulihkan tautan lama" mengembalikan sel yang tautannya masih menunjuk ke salinan. Salinan di Drive tidak dihapus.
7. Unggah manual: server membuat sesi *resumable upload* (header Origin), lalu browser mengunggah langsung ke Google, bukan lewat VPS. Setelah itu `upload-done` mengganti tautan.

**Uji lokal:** env `GOOGLE_DRIVE_API`, `GOOGLE_DRIVE_UPLOAD`, `GOOGLE_SHEETS_API`, `GOOGLE_TOKEN_URL` dan `GOOGLE_USERINFO_URL` bisa diarahkan ke server tiruan.


### Presentasi Bergerak · 16 Nov 2026 (Claude)
- **File:** `src/gas/pres-motion.js` (`PRES_MOTION_JS`), disisipkan setelah `PRES_EXTRA_JS` di AccountMenu.
- **Kaitan:** patch pada `go(n)` di `pmoPresent` memanggil `pmoMotion.enter(card)` setiap kali slide tampil. Animasi menunggu sampai overlay presentasi tampil penuh (`.pp.on`).
- **Cara kerja:** Web Animations API langsung pada card yang dikloning ke slide, tanpa pustaka tambahan.
  - Blok dan kartu muncul bertahap.
  - Angka ≥17px naik dari 0 dengan format Indonesia tetap. Teks asli dikembalikan setelah selesai (atribut `data-pm-txt`).
  - Garis SVG tergambar lewat stroke-dashoffset, area SVG memudar masuk, dan rect SVG tumbuh (scaleY dari bawah, atau scaleX untuk batang horizontal).
  - Lingkaran ber-dasharray mengisi.
  - Bilah HTML dengan `width:%` tumbuh (scaleX).
  - Label status meletup.
- **Dilewati:** slide PDF, video, dan sampul (`.px-pdf`, `.px-video`, `.px-hero`).
- **Kontrol:**
  - Tombol "Animasi" di toolbar presentasi, tersimpan di `localStorage` dengan key `pmoMotion` (0 = mati).
  - Tombol **R** memutar ulang animasi slide.
  - Animasi otomatis mati bila perangkat memakai `prefers-reduced-motion`.
- **Pengaman isi slide tertahan:**
  - Setiap pindah slide, semua animasi gerak di overlay presentasi dibersihkan (`sweep`, ditandai `a.__pm`).
  - Animasi dipaksa selesai paling lambat pada akhir durasi + 0,5 detik (maks 4,5 detik).
  - Kalau animasi tidak sempat diputar, isi slide dimunculkan setelah 3,5 detik.
  - Animasi juga dibersihkan saat tab kembali aktif.
  - Overlay `.pp` lama dihapus sebelum overlay baru dibuat.
- **Slide proyek Executive:** chip `.pp-per` "Cut-off W<n> · <tanggal awal> – <tanggal akhir minggu itu>" di samping judul. Rentang tanggal dari field `cutRange` (GS_PATCHES di `live-lan.js`, dihitung dari tanggal mulai proyek).
- **Lisensi:** sengaja tidak memakai Remotion Player, karena untuk perusahaan 4+ orang wajib Company License dengan minimum $100/bulan.


### Siapkan presentasi · 16 Nov 2026 (Claude)
- **File:** `src/gas/pres-prep.js` (`PRES_PREP_JS`), disisipkan setelah PRES_EXTRA_JS dan PRES_MOTION_JS.
- **Tombol Presentasi** membuka layar persiapan dulu. Caranya lewat patch di `open(cfg)` AccountMenu: kalau `!cfg.direct` dan `pmoPresPrep.want()`, yang dipanggil `pmoPresPrep.show(cfg)`.
- **Tombol P** langsung memulai presentasi (`window.__ppDirect`). Pilihan "Lain kali langsung mulai" disimpan di `localStorage` dengan key `pmoPresSkip`.
- **Isi layar persiapan:**
  - satu daftar terpadu: sampul, slide dashboard, halaman PDF, video, dan terima kasih;
  - urutan diubah dengan seret atau ↑↓;
  - slide dashboard bisa disembunyikan lewat centang, slide tambahan dihapus dengan ×;
  - pratinjau di kanan, termasuk isian teks sampul dan penutup.
- **Menyimpan susunan:** posisi slide tambahan diturunkan dari urutan daftar menjadi `pos` (`start` / `after:<judul slide dashboard>`), lalu dikirim lewat `PUT /api/pres/set`. Format datanya tidak berubah.
- **Saat mulai:** daftar final dikirim sebagai `cfg.__final`. Patch `decorate` di `open()` memakai daftar ini langsung, tanpa membangun ulang.
- **Ubah susunan:** tombol toolbar `data-a="extra"` menutup presentasi lalu membuka layar persiapan pada slide yang sedang tampil (`pmoPresPrep.reopen`).
- **Tambah PDF** memakai panel pustaka lama dalam mode pilih: `pmoPresExtra.manage(cfg,{onAdd})`, dengan tab dan tombol simpan disembunyikan.
- **Hak akses:**
  - Admin dan PIC bisa menyimpan susunan. `canManage` di `routes/pres.js` sekarang mensyaratkan `role admin`, atau `role input` dengan `legacy_role PIC`.
  - Akun lain tetap bisa mengatur susunan, tapi hanya untuk sesi itu (tidak disimpan).


### Portal = posisi paling update; Executive menjadi "Monthly Executive Review" · 16 Nov 2026 (Claude)
Masukan Direktur Pengembangan: saat portal dibuka, progres aktual vs plan dan resume pekerjaan tiap proyek di minggu terakhir yang diinput harus langsung terlihat.

**Pembagian peran halaman**
- **Portal:** tiap proyek memakai minggu terakhir yang sudah diinput (bisa berbeda antar proyek). Tidak ada rata-rata portofolio.
- **Monthly Executive Review** (`?page=executive`, alamat tidak berubah): cut-off bulanan, SPI/CPI rata-rata, serapan RKAP.

**Portal** (`src/gas/portal-latest.js`, disisipkan lewat `PORTAL_GROUPS_JS`; patch `PORTAL_LATEST_PATCHES`)
- Server: `getPortalData` (BRIDGE di runtime.js) mengirim `lw` per proyek: `week, from, to, actual, plan, deviation, status, highlight, lines[], prev{week,actual}, cause{field,concern,mitigation}, stale`.
  - `stale` = jumlah minggu sejak akhir minggu terakhir yang diinput, diisi bila ≥ 2.
- Urutan halaman: Story Lapangan → Ringkasan → Kartu proyek (revisi 17 Nov).
- Kartu (`pmoPortalLatest`, `pmoPortalAfter`): bentuk kartu seperti semula (highlight 3 baris, tanpa "Selengkapnya"), urutan sesuai kelompok Pengembangan lalu Rutin. Tambahannya hanya: angka dan status dari `lw`, label "W104 · 4–10 Nov", baris "+x poin dari W<n-1>", dan tanda "Input terakhir n minggu lalu".
- Ringkasan (`pmoPortalBrief`), revisi 17 Nov: narasi per proyek dalam `<details>` yang bisa dilipat (proyek at risk / critical terbuka otomatis).
  - Kalimat kepala: "sampai dengan minggu ke-n <bulan> (W..): progres fisik x% dari rencana y% (deviasi, status)". Minggu ke-n = ceil(tanggal akhir minggu / 7).
  - Isi: aktivitas utama (3 butir highlight pertama), kendala + tindak lanjut (hanya bila deviasi < 0), target milestone bulan berikutnya + statusnya (`brief.msMap`, dari `PROGRESS_MILESTONE_MONTHLY`), keuangan s.d. akhir bulan cut-off = realisasi dan % terhadap RKAP tahunan (`brief.finRows`).
  - Per kelompok: total serapan RKAP tahunan. SPI/CPI tidak ditampilkan di portal; ada tautan ke Monthly Executive Review.
  - Nilai progres dan % RKAP dicetak tebal berwarna (`.xpl-v`).
- **Narasi Ringkasan Eksekutif di Monthly Executive Review** (revisi 17 Nov, `grpMemo` di `EXEC_BRIEF_NARR_JS`, runtime.js): blok bernomor per kelompok ("1. Proyek Pengembangan", "2. Proyek Investasi Rutin").
  - Paragraf: cut-off bulan, jumlah dan nama proyek berjalan, yang at risk / critical, SPI dan CPI rata-rata (kepanjangan hanya di blok pertama), total serapan RKAP tahunan "(nilai yang dikelola Dashboard)", lalu tautan gulir ke `#sec-progress` dan `#financeDetailSection`.
  - "Yang perlu diperhatikan": satu butir per proyek dengan deviasi negatif (minggu cut-off + rentang tanggal dari `cutRange`, deviasi poin, perkiraan minggu, plan vs aktual, kendala, tindak lanjut) dan satu butir serapan RKAP di bawah rencana.
  - Nilai dicetak tebal berwarna lewat kelas `.xv` (ada varian tema gelap).
- Hero di bagian paling atas portal belum diubah (masih angka cut-off bulanan).

**Ganti nama**
- Di `runtime.js`, setelah semua patch HTML: semua teks "Executive Dashboard" di file HTML dan .gs diganti "Monthly Executive Review". File `legacy/` tidak diubah.
- `nav-theme.js` (Ctrl K) ikut diganti.
- Menu "Buat Laporan Bulanan" menjadi "Buat Laporan Bulanan (dokumen)".


### Tindak lanjut audit SEO/keamanan (paket 1) · 17 Nov 2026 (Claude)
Keputusan pemilik: dashboard internal **tidak diindeks** mesin pencari; alamat utama **tanpa www**; pratinjau tautan (Open Graph) dipasang.
- `server.js`:
  - header `X-Robots-Tag: noindex, nofollow` dan `Permissions-Policy` (mikrofon tetap `self` karena dipakai input suara Sena);
  - `/robots.txt` berisi `Disallow: /`;
  - host `www.` dialihkan 301 ke origin `APP_BASE_URL` (GET/HEAD);
  - galat di `/app/rpc/*` dibalas JSON seperti `/api/*`;
  - `POST /login` (form tanpa JavaScript) dialihkan 303 ke `/login`.
- `routes/brand.js` (baru): `/media/brand/{logo.png,login-bg.jpg,icon.png,petro.png}`. Server mengambil gambar dari thumbnail Drive sekali, menyimpannya di disk (`BRAND_CACHE_DIR`, bawaan folder tmp) dan memori, lalu menyajikannya dengan cache 7 hari. Kalau gagal, browser dialihkan 302 ke sumber Drive dan server mencoba lagi setelah 5 menit. `/favicon.ico` mengarah ke `icon.png`.
- `routes/login-page.js`:
  - judul, deskripsi, `noindex`, canonical, ikon tab, preconnect font, Open Graph dan Twitter Card (gambar `/media/pmo-intro-poster.jpg`);
  - logo dan latar login dari `/media/brand/`;
  - `method="post"` pada form;
  - karakter nyasar setelah `</html>` dibuang;
  - CSS: kartu muat di layar pendek (≤800px) tanpa dua scrollbar, tombol tema mengecil dan tidak menimpa logo di HP;
  - video pembuka diunduh sekali lewat `<link rel="prefetch">`.
- Paket 2 (17 Nov): logo PMO, logo Petrokimia, ikon tab, dan gambar latar yang ditulis tetap di halaman dashboard juga disajikan dari `/media/brand/`. Caranya: `brand.rewrite()` mengganti tautan thumbnail Drive untuk ID yang dikenal saat halaman lama dimuat (runtime.js), dan ikon tab diganti di `routes/gas.js`. Foto lapangan dan banner proyek (isi dinamis) tetap dari Drive.
- Judul utama halaman login diberi teks lengkap untuk pembaca layar (`.pmo-sr`), tampilan tidak berubah.
- **CSP mode lapor saja** (17 Nov), file `src/routes/csp.js`:
  - Header `Content-Security-Policy-Report-Only` di semua respons, dengan daftar sumber yang dipakai dashboard: Drive/Docs, YouTube, Office viewer, OneDrive/SharePoint, cdnjs/jsdelivr, Google Fonts, googleapis untuk unggah arsip, vesselfinder/flightradar24.
  - Hanya `report-uri /api/csp-report`. `report-to` sengaja tidak dipakai, karena membuat Chrome mengabaikan report-uri dan mengirim laporan tertunda.
  - Laporan diringkas per (directive, origin sumber, halaman) di tabel `csp_reports` (migrasi 008, maks 500 baris; batas 120 laporan/menit per IP; laporan dari ekstensi browser diabaikan).
  - Admin melihat dan mengosongkan catatan di `/admin/csp` (menu header "Laporan CSP").
  - Env: `CSP_MODE=report|enforce|off`, `CSP_EXTRA_FRAME` (sumber frame tambahan, mis. alamat NVR CCTV).
  - Uji lokal: Portal, Monthly, Weekly, Input, Live, dan presentasi tidak menghasilkan laporan.
- ~~Belum dikerjakan: penegakan CSP; logo login terpotong.~~ Logo login sudah disesuaikan pemilik (pertahankan versi sekarang). Daftar sumber CSP dilengkapi 22 Nov (lihat Riwayat perubahan); penegakan menunggu laporan sepi.
- **Kontraktor · dokumen EPCC** (18 Nov), `src/gas/ktr-docs.js` (patch .gs + HTML). Kontraktor dengan bidang **ENG**: Engineering › Dokumen boleh *Tambah lampiran* (link / unggah) dan *Link massal* (template Excel); pindai folder Drive tetap ADMIN/tim proyek; hapus hanya lampiran miliknya (`byU`). Kontraktor bidang **PROC**: Long lead & impor boleh *Isi jadwal / Ubah* (PO, FAT, FOB, ETA, MOS, vendor/negara, tanggal aktual) dan Pengiriman boleh *Tambah dari dokumen FOB* / *Perbarui status / ETA* (termasuk baca otomatis B/L / AWB); hapus pengiriman tetap ADMIN/tim proyek. Isian langsung tersimpan (bukan pengajuan), tercatat atas nama akun kontraktor. Flag tampilan: `canEngDocs`, `canProcDocs`.
- **Kontraktor · akses halaman** (18 Nov), `src/gas/ktr-access.js` + `routes/gas.js` (KONTRAKTOR_PAGES) + `routes/model3d.js`. Kontraktor kini boleh membuka (khusus proyeknya): Portal, **Weekly Progress**, EPCC, **Live View CCTV**, **Spotlight Lobby**, **Visual 3D** (lihat + unggah; ganti/ubah/hapus/unduh hanya model unggahannya sendiri; judul yang sama dengan model tim PMO ditolak). Tetap tertutup (403) dan **tidak tampil di menu**: Monthly Executive Review, Master Schedule, Galeri, Document Control, Library, Pelaporan Manajemen, Input. Data dibatasi di server: Weekly dipaksa ke PROYEK_ID akun, Spotlight memakai data Executive yang sudah disaring `userCanAccess_` (ktrBlock_ di `getExecutiveDashboardData` dan `getSpotlightIntro` dibuang; halaman Executive tetap 403), Live View menyaring proyek & kamera. Menu yang disaring: header Portal v2 (`KTR_OK` di portal-v2.js, tombol Monthly Executive Review disembunyikan), sidebar (`HIDE` di gerbang AccountMenu), menu akun/ponsel, Ctrl K (nav-theme.js).
- **`pmoUser` di sessionStorage** (18 Nov): `clientShim(user)` di `routes/gas.js` kini mengisi `pmoUser` {username, name, role, project, projectId} di setiap halaman. Sebelumnya hanya Login Apps Script yang mengisinya, sehingga menu berbasis peran (Ctrl K, menu akun, gerbang kontraktor) di server baru selalu menganggap peran kosong.
- **Perbaikan Tambah Proyek / copyTo** (18 Nov): `Range.copyTo(..., PASTE_FORMAT)` di `src/gas/sheets.js` dulu menyalin **nilai**, bukan hanya format. Akibatnya blok proyek baru dari Tambah Proyek tertimpa isi baris contoh (DERMAGA_A) sehingga proyek baru tidak tersimpan dan muncul blok DERMAGA_A ganda di ekor DATA MINGGUAN PROYEK / DATA BULANAN; Input Progress mode BATCH juga menyalin nilai minggu sebelumnya ke sel kosong di kolom minggu baru. Sekarang PASTE_FORMAT = format saja, PASTE_VALUES = nilai, PASTE_NORMAL = nilai + format (pola sumber diulang bila tujuan lebih besar).
  - `src/gas/repair-dup-blocks.js` berjalan saat server start: menghapus blok ganda di ekor kedua sheet (hanya bila semua baris dari duplikat pertama s.d. akhir adalah duplikat). Log `gas_repair_dup_blocks`. Pembaca data memakai baris pertama, jadi angka dashboard tidak berubah.
  - Proyek baru tampil di Portal/Weekly/Executive setelah ada realisasi mingguan pertama (atau realisasi biaya > 0) — sama dengan Apps Script (`isProjectActive_`, `SHOW_EMPTY_PROJECTS=false`). Sebelum itu proyek ada di Tambah/Edit Proyek dan Input Progress.
- **Portal Proyek gaya "Vision 2030"** (18 Nov), acuan `docs/vision2030-portal-preview.html`. File `src/gas/portal-v2.js` (CSS + skrip di bawah `html.pv2`, hanya halaman Portal); didaftarkan paling akhir di loop patch `runtime.js`.
  - Elemen lama **tidak dibuang**, hanya ditata ulang: header jadi bilah melayang; hero (carousel `heroPhotos`, cadangan `/media/brand/login-bg.jpg?v=2`, `bg-1.jpg`, `bg-2.jpg`) jadi layar penuh; KPI hero pindah ke baris kartu di kanvas; Ringkasan (`pmoPortalBrief`, portal-latest.js) di atas grid; Story Lapangan di bawah grid.
  - Menu modul = dropdown di header (HP: tombol Menu → panel samping). Isinya **diambil dari tombol kartu Modul lama** (kartu disembunyikan, tidak dihapus), jadi hak akses per peran dan semua `go(...)` tetap sama. Menambah tombol di kartu Modul otomatis ikut muncul di dropdown.
  - Grid "PROYEK - PROYEK PENGEMBANGAN": kartu portrait bertingkat dari `i.lw` (week terakhir yang diinput), filter Semua / Pengembangan / Investasi Rutin / Selesai (aktual ≥ 100%). Klik kartu → `goWeek`. Kartu `#pulse` lama tetap dirender tapi disembunyikan.
  - Tab "TANYA SENA" di tepi kanan membuka widget Sena (`.aic-fab` disembunyikan secara visual, di-klik lewat skrip).
  - Tema: Terang/Gelap dan Biru/Sage/Mocha tetap dari menu akun (`data-theme`, `data-accent`); variabel warna `--v-*` mengikuti keduanya.
- **Visual 3D Proyek** (17 Nov), halaman `?page=visual3d`:
  - Letak menu: sidebar kelompok Dokumen & Lapangan (setelah Live View CCTV), menu HP, dan Ctrl K. Akun kontraktor melihatnya hanya untuk proyeknya sendiri (sejak 18 Nov, lihat *Kontraktor · akses halaman*).
  - Berkas: `src/gas/visual3d.html` (templat virtual "Visual3D"), `src/gas/visual3d.js` (rute Code.gs, patch sidebar, tombol Weekly), `src/routes/model3d.js` (API), migrasi `009-model3d.sql`.
  - Tim mengunggah **satu berkas .html mandiri** per model (mis. three.js), maks 15 MB, disimpan di Postgres (tabel `model3d`). Hanya versi terbaru: judul sama di proyek yang sama, atau pilihan "Ganti: …", menimpa berkas lama.
  - Yang boleh unggah, ganti, ubah judul, unduh asli, dan hapus: **Admin**, dan **PIC** untuk proyeknya sendiri serta sub-proyeknya (aturan sama dengan Arsip). Semua akun lain (kecuali kontraktor) hanya melihat.
  - Keamanan: `/model3d/:id/view` selalu disajikan dengan header `Content-Security-Policy: sandbox allow-scripts …` (tanpa allow-same-origin), dan iframe juga diberi `sandbox`. Skrip model tidak bisa membaca cookie sesi, memanggil API, atau menyentuh halaman induk (sudah diuji). Skrip hanya dari cdnjs, jsdelivr, unpkg; font dari Google Fonts.
  - Tema terang/gelap dashboard diteruskan ke model (`?theme=` dan postMessage `pmoTheme`).
  - Weekly Progress: tombol **Lihat model 3D** muncul di kartu judul bila proyek itu punya model.
  - Presentasi: tombol **Tambah 3D** di layar Siapkan presentasi (Executive & Weekly). Jenis item `{type:'model3d', model, pos}` di `pres_sets`. Model dimuat hanya saat slidenya tampil.

### Riwayat perubahan (log) · mulai 18 Nov 2026

Aturan: **setiap pembaruan dicatat di sini**, baik yang dikerjakan pemilik lewat Antigravity maupun oleh Claude. Satu baris per commit/kelompok commit, terbaru di bawah. Rinciannya (bila perlu) ditulis di bagian fitur masing-masing di atas.

| Tanggal | Oleh | Commit | Perubahan |
|---|---|---|---|
| 18 Nov | Claude | `a19bbbd` | Kontraktor: buka Weekly, Live View, Spotlight, Visual 3D untuk proyeknya sendiri; menu tanpa halaman yang tidak berhak (`ktr-access.js`, `pmoUser` di `clientShim`). |
| 18 Nov | Antigravity | `09b920d` `ec3a080` `2085a17` `104e962` | Resume Weekly menjadi tabel 4 Bidang × 4 Disiplin, dibaca dari kolom DISIPLIN baseline; pemetaan khusus Dermaga A, Conveyor, Fosfat; perbaikan bentrok `type` vs `epcType`. |
| 18 Nov | Antigravity | `3c5fe32` `d9e8ade` | Buat Laporan Bulanan: tabel kontribusi per disiplin (bobot & kontribusi, tanpa kolom kendala/action); susunan scope pekerjaan. |
| 18 Nov | Antigravity | `53ef651` `149dd18` `ffc924a` | Spotlight Lobby tampilan baru (`src/gas/spotlight-v2.js`, acuan `docs/spotlight-adobe-preview.html`), transisi 2,5 detik. |
| 19 Nov | Antigravity | `f7a4f4b` `406eb79` `2af7b48` `19ac1d5` `bd5fb6f` `2b032eb` | Portal: Ringkasan Konsep B (badge inline), scroll rail + section dots + "↑ Ke atas", Daftar Proyek gaya showcase Vision 2030, klik logo Petrokimia/PMO kembali ke Portal, halaman penuh, perbaikan versi HP. Acuan `docs/portal-*-preview.html`. |
| 19 Nov | Antigravity | `19ca9c5` | Bug hapus foto galeri (`legacy/Gallery.html`). |
| 19 Nov | Antigravity | `be61d80` `baaedbb` | Library & Knowledge tampilan modern (`src/gas/library-v2.js`, `src/routes/library.js`), parser lebih akurat, unggah ke Drive Library. |
| 19 Nov | Antigravity | `77cf392` | Tampilan halaman admin (`views/layout.ejs`, `views/pages/admin-*.ejs`, `arsip.ejs`). |
| 20 Nov | Antigravity | `c1d797e` | Pratinjau dokumen Drive dengan tombol muat ulang (`src/gas/drive-preview.js`, `src/routes/drive-preview.js`). |
| 20 Nov | Antigravity | `59eef0c` `d340339` `affa72f` `54f67a2` `5f2942e` `6d0d6e6` `c2a3f32` `86bf2fd` `d336d26` | Monthly Executive Review: tata letak baru, header menyatu dengan banner, kartu isi halaman frosted glass (breadcrumb dihapus), menu isi halaman dinamis, header sticky, perbaikan race condition galeri story; presentasi tampilan gelap (`src/gas/exec-story-brief.js`). |
| 20 Nov | Antigravity | `9855295` | Menu melayang sidebar diperiksa di semua halaman (`nav-theme.js`). |
| 20 Nov | Antigravity | `1804fb0` | Presentasi: Input/PIC bisa menambah PDF; migrasi `010-pres-project-scope.sql`. |
| 20 Nov | Antigravity | `dbe7018` | Kelola Akun `/admin/akun` + pelacakan aktivitas online; migrasi `011-user-last-seen.sql`, `src/session.js`. |
| 20 Nov | Antigravity | `6d43bc4` | Perbaikan `live-lan.js` (CCTV jaringan internal). |
| 21 Nov | Antigravity | `65df265` `2ba1967` `a727403` `ad94d0a` `cda61bf` `100f3d4` `ec81a2c` | Weekly Progress: Unified Hero Banner (`src/gas/weekly-hero.js`), scroll HUD, dropdown proyek dengan hover, perbaikan daftar proyek. |
| 21 Nov | Antigravity | `c1c9a3d` `61e7a6e` `a1a195f` `13dc20f` `167acff` | Master Schedule: header Alternatif B (`src/gas/master-hero.js`), banner otomatis dari foto banner tiap proyek, progres tingkat proyek (`legacy/Code.gs`, `legacy/MasterSchedule.html`, `Gallery.html`). |
| 21 Nov | Antigravity | `bae9480` `d7f067a` | Pembaruan `nav-theme.js` dan `portal-v2.js`. |
| 21 Nov | Pemilik | – | Halaman "sudah pindah" di Apps Script disesuaikan pemilik (di proyek Apps Script, bukan repo ini). Logo login disesuaikan pemilik; pertahankan. |
| 22 Nov | Claude | `4ce7e08` | Uji asap versi `d7f067a`: semua halaman admin & kontraktor terbuka tanpa error JS, tidak ada `gas_patch_miss`. Catatan tab Pengiriman (EPCC › Procurement) kini menyebut ADMIN, tim proyek, atau kontraktor bidang Procurement sebagai pengunggah dokumen FOB (patch di `ktr-docs.js`). CSP (`src/routes/csp.js`): `'wasm-unsafe-eval'` di script-src; `data:` + OneDrive di media-src; `cdn.jsdelivr.net`, `cdnjs`, `api-badgerp.svc.ms`, `*.microsoftpersonalcontent.com`, `*.1drv.com` di connect-src; OneDrive di img-src. Riwayat ini dimulai. |
| 22 Nov | Claude | `75f9d49` | **Slide proyek + Prognosa akhir tahun** (`src/gas/pres-proj.js`, baru). Di layar Siapkan presentasi (Monthly Executive Review & Weekly) ada tombol **Tambah slide proyek**: pilih proyek + jenis slide *Ringkasan minggu terakhir*, *Realisasi keuangan cut-off bulanan* (tabel & catatan seperti Laporan Bulanan Bab 6), *3 Month Look Ahead*, *Prognosa akhir tahun*. Admin: semua proyek; PIC/Input: proyek & sub-proyeknya (dicek di `routes/pres.js`, item `{type:'proj', project, kind}`). Data diambil saat slide tampil lewat RPC `getPresProjSlide` (selalu minggu / bulan cut-off terakhir). Weekly: card **Prognosa akhir tahun** di bawah Realisasi keuangan (`prognosis` di data Weekly, fungsi `presPrognosis_`), plus slide bawaan *Prognosa akhir tahun*, *Realisasi keuangan (cut-off bulanan)*, *3 Month Look Ahead* yang bisa disembunyikan. Rumus prognosa: biaya = realisasi tahun berjalan s.d. cut-off + RKAP bulanan bulan berikutnya s.d. Desember (cadangan: sisa RKAP tahunan); fisik = aktual minggu terakhir + kenaikan rencana s.d. 31 Desember (deviasi tetap), maks 100%. Kelas CSS memakai awalan `pjx-` (awalan `.pj` sudah dipakai halaman lama). |
| 22 Nov | Claude | `3574063` | Revisi atas masukan pemilik (`src/gas/pres-proj.js`): (1) Prognosa **fisik** tidak lagi diforecast; card menampilkan target rencana baseline s.d. 31 Desember vs aktual minggu terakhir, sisa yang harus dicapai, sisa minggu, **kenaikan yang dibutuhkan per minggu**, pembanding kenaikan rencana baseline & rata-rata aktual 4 minggu terakhir, plus tabel **pekerjaan berbobot besar** yang menunjang kenaikan s.d. akhir tahun (dari 3 Month Look Ahead, bulan di tahun berjalan, urut kontribusi, maks 6; fungsi `presProgItems_`). Prognosa biaya tetap. (2) Slide Ringkasan eksekutif: tautan "Pencapaian Progress Proyek" / "Realisasi Keuangan Proyek" diganti teks *slide “judul slide”*; tombol Salin narasi/Dengarkan tidak ikut di slide. (3) Slide Realisasi keuangan proyek: hanya tabel per proyek (kartu pencapaian dihapus dari slide) + catatan narasi gaya Laporan Bulanan per kelompok (Pengembangan / Investasi Rutin) dan per proyek. |
| 22 Nov | Claude | `288133f` | **Isu manajemen** di mode presentasi Monthly & Weekly (satu sumber). Tabel baru `pres_issues` (migrasi `db/migrations/012-pres-issues.sql`), API `GET/POST /api/pres/issues`, `POST /api/pres/issues/:id/delete` di `routes/pres.js`. Isian: proyek, kategori (Biaya/Jadwal/Teknis/Perizinan/Kontrak/K3/SDM/Lainnya), judul, uraian & dampak, dukungan yang diminta, tingkat (Tinggi/Sedang/Rendah), status (Baru/Proses/Selesai), PIC tindak lanjut, target. Admin semua proyek; PIC/Input proyek & sub-proyeknya; akun lain hanya melihat; kontraktor tidak. Isu terbuka terbawa terus; isu Selesai tampil 7 hari (Weekly) / 31 hari (Monthly) setelah ditutup. Tombol **Isu manajemen** di layar Siapkan presentasi membuka panel kelola. Slide **Isu manajemen** (3 isu per slide, lanjutan "(2/n)"): Monthly setelah Ringkasan eksekutif (semua proyek, Pengembangan dulu lalu Rutin), Weekly setelah Mitigasi risiko (proyek itu + sub-proyek). Urutan: tingkat → butuh keputusan → proyek. Kode klien di `src/gas/pres-proj.js` (`issueSlides`, `manageIssues`, `prefetch`). |
| 22 Nov | Claude | `020a8a9` | Weekly: **Prognosa akhir tahun** dipindah menjadi bagian tersendiri lebar penuh `#sec-prog` / `#progPanel` (di bawah Progres & Kurva S, tidak lagi menempel di panel Progres per bidang sehingga sejajar dengan Kurva S). Ditambahkan ke menu Isi halaman (sidebar & `nav-theme.js`, batas daftar dinaikkan ke 8), tab HP *Ringkasan*, dan slide presentasi memakai panel ini. Tampilan HP: tabel pekerjaan berbobot besar berubah menjadi kartu per pekerjaan (`data-l`), tidak ada geser horizontal. |
| 22 Nov | Claude | `1332a51` | Card/slide **Prognosa akhir tahun** diganti nama **Target akhir tahun**. Kotak Biaya kini berbasis target RKAP tahun berjalan saja: angka besar = RKAP, bar realisasi (penanda = rencana RKAP s.d. cut-off), baris *Realisasi s.d. cut-off* (Rp & % RKAP), *Rencana RKAP s.d. cut-off* (bila RKAP bulanan diisi, dengan % serapan), *Sisa yang harus diserap* (atau "Sudah tercapai"). Prognosa, posisi vs nilai investasi, kebutuhan per bulan, dan rata-rata realisasi tidak ditampilkan (keputusan pemilik). Id/kunci teknis tetap (`#sec-prog`, kind `prog`, `presPrognosis_`); judul slide Weekly kini "Target akhir tahun". |
| 22 Nov | Claude | `1a48e46` | Target akhir tahun · tabel **Pekerjaan berbobot besar** kini selalu dari **baseline EPCC Control** (item baseline + grup WBS), seragam untuk semua proyek; proyek dengan Jadwal XML memakai hasil EPCC (`pr.alt` dari 3 Month Look Ahead). Bila proyek belum punya baseline EPCC tampil "Baseline EPCC Control proyek ini belum tersedia". 3 Month Look Ahead di Monthly tetap mengikuti sumber yang diatur di Master Schedule. Daftar tetap dari pilihan Look Ahead (maks 6), tidak dihitung ulang dari semua item (keputusan pemilik). |
| 22 Nov | Claude | `bef3754` | Weekly · tata letak baru (opsi A): Ringkasan → **Profil proyek horizontal** (`#sec-profil.prof-h`, 6 kotak; Tujuan dipotong 3 baris + tooltip; nilai investasi/kontrak diringkas Rp x,xx M dengan tooltip angka penuh) → Progres & Kurva S → **Highlight aktivitas lebar penuh 2 kolom** (`#sec-hl`, jumlah kegiatan di header) → Target akhir tahun → Concern & Mitigasi. Blok `sec-profil` lama dipecah saat runtime dimuat (`pres-proj.js`, dibaca dari `legacy/Dashboard.html`). Sidebar Isi halaman & menu ISI HALAMAN (`nav-theme.js`, batas 10) diperbarui; HP: Profil di tab Ringkasan, Highlight di tab Isu, 1 kolom. Slide Highlight 2 kolom. CSS di blok style `pres-proj.js` (patch `</style></head><body>` Dashboard tidak bisa dipakai lagi karena modul lain sudah mengubahnya). |
| 22 Nov | Claude | `5319e6c` | **Nilai kontrak campuran mata uang** (IDR + USD + CNY + CNH). Migrasi `013-contract-fx.sql` (tabel `fx_rates` per bulan, `contract_fx` riwayat komponen BASE/ADD). `src/lib/fx.js`: kurs otomatis dari api.frankfurter.dev (urutan: penyedia Bank Indonesia → kurs gabungan → v1/ECB; CNH memakai CNY bila tidak tersedia), bulan berjalan diperbarui tiap 6 jam, 24 bulan terakhir dilengkapi; data di memori + bridge `fx` ke kode lama. API `src/routes/fx.js`: `GET /api/fx/rates`, `POST /api/fx/refresh` (Admin), `GET/POST /api/contract-fx` (Admin; PIC/Input proyek & sub). `src/gas/contract-fx.js`: `contractIdr_(db,pid,'YYYY-MM')` menggantikan pembacaan `NILAI_KONTRAK` (Weekly = kurs terbaru; tabel keuangan Monthly & Laporan Bulanan = kurs bulan cut-off; termin, lifecycle/addendum = kurs terbaru); proyek tanpa valas tetap memakai nilai Rupiah di DATA BULANAN. Tambah/Edit Proyek & Addendum: isian per mata uang, nilai kontrak Rupiah dihitung otomatis (tetap disimpan ke `NILAI_KONTRAK` pada kurs saat simpan). Weekly profil: rincian "USD … + CNY … + Rp … · kurs …". Perubahan komponen/kurs memanggil `dataChanged_` agar cache hitungan diperbarui. |
| 22 Nov | Claude | `e903a6e` | **Nilai FS & realisasi biaya per mata uang + pos Biaya lain.** Migrasi `014-cost-fx.sql` (tabel `fs_fx` satu baris per proyek: kurs FS tetap + komponen Plant/IDC/PM/Biaya lain; `cost_fx` realisasi per proyek-bulan-pos dengan kurs yang dipakai). `src/lib/fx.js` (+`rateOn` kurs per tanggal, `saveFs`, `saveCost`), `src/routes/fx.js` (+`GET /api/fx/rate-on`, `GET/POST /api/fs-fx`, `POST /api/cost-fx`; Admin atau Input sesuai lingkup, kontraktor ditolak). Modul baru `src/gas/cost-fx.js`: (1) Tambah/Edit Proyek blok **Nilai FS per mata uang** (Rp/USD/CNY/CNH × Plant/IDC/PM + 1 baris Biaya lain bernama bebas; tanggal kurs FS → kurs BI otomatis, boleh manual; baris yang diisi mengunci & menghitung Plant/IDC/PM FS; info nilai FS pada kurs terbaru; disembunyikan untuk proyek Rutin/Sub). (2) Laporan Bulanan blok **Realisasi per mata uang** (kolom = Rp + valas yang dipakai kontrak/FS; kurs BI bulan itu, boleh disesuaikan; baris Biaya lain bila ada di FS). Nilai Rupiah Plant/IDC/PM tetap ditulis ke DATA BULANAN; Biaya lain hanya di `cost_fx`/`fs_fx`. (3) `cellNumber_` dibungkus (`cellNumberRaw_` = pembaca asli): NILAI_INVESTASI_FS, TOTAL_INVESTASI_AKTUAL, INVESTASI_AKTUAL_KOMULATIF_MONTHLY ditambah Biaya lain; baris virtual OTHER_COST_FS/OTHER_COST_ACTUAL. Tabel keuangan (`mrFinanceAt_`: Executive, slide, Laporan Bulanan Word) dapat baris Biaya lain; kartu Realisasi Keuangan Weekly ikut; profil Weekly menampilkan rincian investasi valas + tanggal kurs FS. Realisasi sebelum periode dashboard tetap Rupiah. |
| 22 Nov | Claude | `9a9ca88` | **Ganti nama menu:** *Input Progress* → **Input Progress Mingguan**, *Laporan Bulanan* → **Input Progress Bulanan** (sidebar semua halaman, menu Portal, menu ponsel, Ctrl K, judul halaman/tab, AI widget, notifikasi "Input progress bulanan … belum diisi", teks penunjuk "di Laporan Bulanan"). Dikerjakan sebagai penggantian teks global di `src/gas/runtime.js` (`MENU_RENAMES`) + `src/gas/nav-theme.js` (Ctrl K, kata kunci lama tetap bisa dicari). *Buat Laporan Bulanan (dokumen)* tidak berubah; alamat `?page=input` / `?page=monthly` tetap. **Tema gelap** untuk blok Nilai kontrak/FS per mata uang (Tambah/Edit Proyek) dan Realisasi per mata uang (Input Progress Bulanan) di `src/gas/cost-fx.js`. |
| 22 Nov | Claude | `9a9ca88` | **Document Control · MoM, Surat masuk, Surat keluar.** Kategori baru di register (tahap Pelaksanaan): `MOM` (MoM / risalah rapat, jenis Internal/Eksternal), `SURAT_MASUK`, `SURAT_KELUAR`; Perihal = judul, Pihak = pengirim / kepada / pimpinan rapat. Isian khusus (kepada, penandatangan + jabatan, tembusan, tanggal diterima, waktu, tempat, peserta, notulis) di tabel baru `doc_meta`; **tindak lanjut MoM opsional** di `doc_actions` (uraian, PIC, pihak PKG/Kontraktor/Lain, batas waktu, status, catatan, link bukti) — migrasi `015-doc-meta.sql`, rute `src/routes/docmeta.js` (`GET/POST /api/doc-meta`, `POST /api/doc-actions/:id`). Tab/menu **Tindak lanjut MoM** (rekap, lewat batas merah, filter status/pihak). **Baca otomatis tanpa AI**: pdf.js membaca teks PDF di browser; PDF scan/gambar dibaca **OCR Tesseract** (tesseract.js + data `ind`/`eng` disajikan dari server: `/vendor/tesseract`, `/vendor/tesseract-core`, `/vendor/tessdata`; dependensi baru di `package.json`). Pola baca di `src/gas/doc-parse.js` (nomor, tanggal, perihal, kepada, dari/kop, penandatangan, tembusan, tempat, waktu, pimpinan, peserta, notulis), diuji dengan contoh surat & risalah asli; hasil mengisi kotak sebagai usulan (kuning) — wajib dicek. Bisa dipicu saat memilih berkas atau tombol *Baca otomatis* (juga untuk berkas Drive yang sudah terdaftar, lewat `/api/drive/preview-pdf`). **Kontraktor**: boleh membuka Document Control (`KONTRAKTOR_PAGES` + `ktr-access.js` + Ctrl K), hanya melihat MoM proyeknya dan memperbarui status/catatan/bukti butir berpihak *Kontraktor*; register lain, pratinjau dokumen lain, paket arsip ditolak di server (patch `DocApi` di `src/gas/doc-mom.js`). Impor folder: nama berkas *risalah/notulen/MoM*, *surat masuk*, *surat keluar* ditebak ke kategori baru. |
| 23 Nov | Claude | `c61e14c` | **Document Control · Asuransi.** Kategori baru `ASURANSI` (tahap Awal proyek) dengan jenis CAR, EAR, TPL, marine cargo, alat berat, BPJS Ketenagakerjaan, lainnya; memakai kolom register yang sama dengan Jaminan (nomor polis, mulai berlaku = TANGGAL, berakhir polis = BERLAKU_SAMPAI wajib, nilai pertanggungan = NILAI, perusahaan asuransi = BANK, tertanggung = PIHAK) dengan status sendiri `INS_STATUS` AKTIF / DIPERPANJANG / BERAKHIR / KLAIM. Tab & menu samping **Asuransi** (ringkasan polis aktif, ≤ 30 hari, lewat, berakhir; tabel polis), kartu KPI *Jaminan aktif* ikut menampilkan ringkasan asuransi, register menampilkan nilai · asuransi · s.d. tanggal + penanda jatuh tempo. Kelengkapan: *Polis asuransi proyek* (tidak wajib). Impor folder: nama berkas asuransi/polis/CAR/EAR/TPL/BPJS ditebak ke Asuransi (setelah aturan jaminan, sehingga surety bond tetap Jaminan). Asisten AI: kategori ASURANSI/MOM/SURAT_MASUK/SURAT_KELUAR bisa disaring, sisa hari polis dihitung. Modul `src/gas/doc-ins.js`. |
| 24 Nov | Antigravity | – | **Document Control · Unified Hero Banner & UI Polish** (`src/gas/doc-hero.js`, `public/media/doc-control-banner.jpg`, `src/gas/nav-theme.js`, `src/gas/runtime.js`). Menyamakan tampilan dengan Weekly / Monthly / Master Schedule memakai 1 banner khusus bertema Document Control yang konsisten di semua proyek (mendukung Biru, Sage, Mocha, Gelap), pemilih proyek Modern HUD, tautan Folder Drive Tim di topbar banner, dropdown frosted-glass *Isi halaman* (termasuk filter mode Kontraktor), sticky scroll bar `#exStuckHost`, kartu KPI interaktif, dan penyempurnaan panel/tabel register dokumen. |
| 24 Nov | Antigravity | – | **Library & Knowledge · Unified Hero Banner & Reader Polish** (`src/gas/library-hero.js`, `public/media/library-banner.jpg`, `src/gas/library-v2.js`, `src/gas/nav-theme.js`, `src/gas/runtime.js`). Mengganti dua bar atas lama dengan 1 Hero Banner ringkas lintas proyek bertema Library & Knowledge (Biru, Sage, Mocha, Gelap) berisi pill cakupan Semua Proyek, tombol CTA `+ Unggah dokumen`, badge status indeks/OCR, dan dropdown frosted-glass *Isi halaman*. Mode `Fokus` ikut menciutkan hero menjadi strip tipis untuk memaksimalkan ruang baca PDF; toolbar navigasi PDF otomatis tersembunyi di mode `Ringkasan`; ringkasan dilengkapi 4 kartu metrik halaman, legenda dot warna `Peta Keterbacaan` yang bisa diklik per halaman, dan perapian kartu daftar dokumen. |
| 24 Nov | Antigravity | – | **Visual 3D Proyek & Live View (CCTV) · Unified Hero Banner & Workspace Polish** (`src/gas/visual3d-hero.js`, `src/gas/liveview-hero.js`, `public/media/visual3d-banner.jpg`, `public/media/liveview-banner.jpg`, `src/gas/runtime.js`, `src/gas/visual3d.html`, `src/routes/model3d.js`). Menyamakan kedua halaman dengan tema Unified Hero Banner (Biru, Sage, Mocha, Gelap): masing-masing memakai 1 banner khusus, pemilih proyek Modern HUD di dalam banner (menggantikan baris pill lama di atas kanvas/video), tombol CTA putih `+ Unggah model` / `Kelola kamera`, shortcut `Layar penuh`, sticky scroll host `#exStuckHost`, kartu stage & metadata yang lebih rapi, kartu panduan NVR jaringan internal LAN yang lebih jelas pada Live View, serta penyelarasan tema aksen & mode gelap ke dalam iframe Visual 3D (`THEME_JS`). |
| 24 Nov | Antigravity | – | **EPCC Control (4 Bidang) · Unified Hero Banner Tematik** (`src/gas/epcc-hero.js`, `public/media/epcc-eng-banner.jpg`, `public/media/epcc-proc-banner.jpg`, `public/media/epcc-cons-banner.jpg`, `public/media/epcc-com-banner.jpg`, `src/gas/runtime.js`). Menerapkan Unified Hero Banner foto resolusi tinggi di `Engineering.html` dan `Epcc.html` sesuai tema masing-masing bidang (`Engineering` stasiun kerja CAD 3D & cetak biru, `Procurement` dermaga logistik & gantry crane kapal kargo, `Construction` struktur baja malam & tangki proses kilang, `Commissioning` galeri observasi & manifold uji), Pemilih Proyek Modern HUD, switcher 4 bidang di Row 1 HUD yang tetap sejajar 1 baris, dropdown frosted-glass *Isi halaman* dinamis, sticky bar `#exStuckHost`, serta sinkronisasi warna batang progres (`--c2`, `--s1`) pada 4 tema dashboard (Biru, Sage, Mocha, Gelap). |
| 24 Nov | Antigravity | – | **Input Progress Mingguan, Input Progress Bulanan & Tambah / Edit Proyek · Unified Hero Banner Tematik** (`src/gas/input-hero.js`, `public/media/input-weekly-banner.jpg`, `public/media/input-monthly-banner.jpg`, `public/media/project-setup-banner.jpg`, `src/gas/nav-theme.js`, `src/gas/runtime.js`). Melebur topbar putih, strip `#pmoPbar`, dan hero gradien menjadi 1 Unified Hero Banner tematik per halaman, memindahkan Pemilih Proyek Modern HUD + pengontrol kontekstual (Week / Bulan / Mode Proyek) sejajar 1 baris dengan Cari/Bell/Akun di Row 1, mengganti bar `.steps` menjadi dropdown frosted-glass *Isi form* + sticky bar `#exStuckHost`, mengecualikan `.ex-hero-hdr` dari aturan gradien lama di `nav-theme.js` agar banner tampil utuh di tema Sage & Mocha, serta menyinkronkan warna tombol hover, focus ring, readonly input, kartu, dan batang progres di 4 tema (Biru, Sage, Mocha, Gelap). |
| 24 Nov | Claude | `cadff60` | **Sena v2.** Jalur async job + polling, routing Haiku 5.5 (cepat) / Sonnet 5.5 (analisis & bahan rapat), effort & max_tokens per mode, fallback jawaban kosong, mode "Bahan rapat" (`paket_rapat`), indeks teks dokumen + OCR (`cari_dokumen`), tombol "Jadikan isu manajemen", batas 5 pertanyaan/hari dan anggaran 10 USD/bulan (`ai_usage`). Berkas: `db/migrations/016-sena.sql`, `src/lib/sena.js`, `src/lib/doctext.js`, `src/routes/sena.js`, `src/gas/sena-v2.js`, `src/gas/sena-extra.js`, `src/gas/runtime.js`, `src/server.js`. |
| 25 Nov | Claude | `46cebbc` | **Tambah/Edit Proyek · tombol "Cek link" Folder Drive tim proyek** (`src/gas/project-drive.js`, dipasang di `runtime.js`). Fungsi server `checkProjectDrive(token, projectId, url)` memeriksa tanpa menyimpan: harus link folder (bukan file/dokumen), folder bisa dibuka akun web app, akun web app bisa menulis (file uji dibuat lalu dibuang), dan peringatan bila folder sudah dipakai proyek lain. Otomatis dicek saat isian berubah; daftar kelengkapan merah bila link baru belum dicek atau gagal, sehingga belum bisa disimpan. |
| 25 Nov | Claude | `46cebbc` | **Input Progress Mingguan · unggah video/materi + input kontraktor.** Unggah langsung ke Drive akun tim proyek (video 2 GB, materi 200 MB, resumable 16 MB, jeda/lanjut), file lama dipindah ke sampah saat disimpan; kontraktor mengisi HSE + video/materi dan mengirim ke PIC/Admin (`ktr_weekly`). Berkas: `db/migrations/017-weekly-upload.sql`, `src/lib/weekly-upload.js`, `src/routes/weekly-upload.js`, `src/gas/weekly-upload.js`, `src/arsip/service.js`, `src/gas/ktr-access.js`, `src/gas/nav-theme.js`, `src/gas/runtime.js`, `src/routes/gas.js`, `src/server.js`. |
| 25 Nov | Claude | `db9d4d1` | **Akun USER / VIEWER tanpa EPCC Control** (`src/gas/viewer-access.js`). Menu EPCC disembunyikan (menu atas Portal, tile Modul 3, menu samping grup M3, Ctrl K, menu ponsel); halaman engineering/epcc/procurement/construction/commissioning ditolak server dan fungsi data EPCC (`getEpccData`, `getEpccWeekPack`, `readEpcFobDoc`, `getEngineeringData`, `getEngArchive`, `getEngFileBytes`) ditolak di `/app/rpc` untuk akun role `viewer`. ADMIN, PIC/INPUT, dan KONTRAKTOR tetap seperti sebelumnya. Berkas: `src/gas/viewer-access.js`, `src/gas/runtime.js`, `src/gas/nav-theme.js`, `src/routes/gas.js`. |
| 26 Nov | Claude | `150bf4b` | **Sena: progres dari week terbaru, keuangan dari bulanan terakhir + perbaikan tautan.** Alat `daftar_proyek` & `ringkasan_proyek` dibungkus di `src/gas/sena-v2.js`: aktual/rencana/deviasi/SPI/status/isu dari input mingguan terbaru tiap proyek (`weekProgres`), CPI & termin dari cut-off bulanan terakhir (`keuanganBulanan`); jumlah On track/At risk/Critical dihitung ulang dari data mingguan. Aturan 16 di `PROMPT_V2` (`src/lib/sena.js`). Perbaikan: `var senaBegin_ = null, senaFinish_ = null, …` dalam satu baris membuat runtime hanya mengekspor nama pertama, sehingga tautan `[[…]]` tampil mentah; kini satu deklarasi per baris. Tautan proyek (`WEEKLY`) tidak lagi ditolak bila kodenya diisi ID proyek (`src/gas/sena-extra.js`). |
| 27 Nov | Antigravity | `cf49402` | Portal: teks "· Input terakhir …" dihapus dari baris atas hero (`#heroEye` kini hanya "PMO Infrastruktur & Process Plant") (`src/gas/portal-v2.js`). |
| 28 Nov | Antigravity | `843d4af` | Input Progress Mingguan/Bulanan · pemeriksaan visual tema terang (`src/gas/input-hero.js`): tombol header di atas banner diberi latar gelap transparan agar terbaca di tema terang; warna legenda/garis kurva mengikuti warna tema; menu "Isi halaman" kini menandai bagian yang sedang dilihat dan menyembunyikan bagian yang tidak tampil (untuk kontraktor: Progres & Concern disembunyikan). |
| 28 Nov | Antigravity | `e008b6f` | **Navigasi kontraktor di Portal** (`src/gas/portal-v2.js`, `src/gas/nav-theme.js`, `src/gas/input-hero.js`): menu Portal kontraktor ditambah *MoM / Risalah Rapat* (grup Dokumen & 3D) dan grup *Input Mingguan → Input HSE & Video Mingguan*, serta tombol pintas ke Input di bar atas Portal. Dialog Simpan/Kirim di halaman Input dibuat membungkus teks/link panjang tanpa scroll horizontal; tombol "Ke atas", section dots dan tombol Sena digeser di atas action bar dan disembunyikan saat dialog terbuka. Ikut ter-commit: 2 berkas `Laporan Weekly Kontraktor/*Week 49*CONVEYOR*.xlsx` (±24 MB). |
| 28 Nov | Antigravity | `fa9e46a` | Card **Target akhir tahun** (`src/gas/pres-proj.js`): kontraktor kini bisa memuat card ini untuk proyeknya sendiri (hanya jenis `prog`, jenis slide lain tetap diblokir); pencarian proyek cocok lewat ID atau nama; hasil pekerjaan berbobot besar untuk kontraktor di-cache; card memuat datanya sendiri bila dibuka tanpa data awal ("Memuat target akhir tahun…"). |
| 28 Nov | Antigravity | `d02fd8b` | **Stabilitas server ("Bad Sector" / 502)** — `src/server.js`: `keepAliveTimeout` 65 dtk & `headersTimeout` 66 dtk (cegah 502 dari idle keep-alive di belakang proxy Traefik), `requestTimeout` 5 menit, cek `/health` database dibatasi 3 dtk, shutdown rapi. `Dockerfile`: healthcheck tiap 15 dtk, timeout 8 dtk, start period 45 dtk. Panggilan Google Drive diberi batas waktu (`src/gas/sync.js`, `src/google/sync-http.js` — worker macet dihentikan, `src/routes/drive-preview.js`, `src/routes/admin.js`). Indeks dokumen Sena (`src/lib/doctext.js`): 1 dokumen per putaran (sebelumnya 3), batas ukuran default 20 MB (env `SENA_DOC_MAX_MB`, 5–45), OCR dilewati bila `@napi-rs/canvas` tak tersedia, jeda tiap 10 halaman agar `/health` tetap dilayani. Juga `src/routes/gas.js`, `src/routes/model3d.js`. |
| 28 Nov | Antigravity | `c012699` `3fe3f15` | **Aturan rilis periode Monthly Executive Review & 3 Month Look Ahead** (`src/gas/exec-period.js` baru, dipasang di `runtime.js`): laporan bulan *m* tampil otomatis mulai **tanggal 7 bulan berikutnya** (mis. November 2026 mulai 7 Des 2026), atau lebih cepat bila semua proyek wajib lapor sudah melengkapi Input Progress Bulanan. Portal tetap memakai aturan lama. Keterangan kelengkapan (`#periodNote`) diringkas 1 baris + tombol "Lihat rincian". `3fe3f15`: perbaikan patch agar tetap terpasang (berkas legacy dibaca dengan akhir baris LF). |
| 28 Nov | Antigravity | `3a01509` | **Admin Center · Hero Portal** (`/admin/hero-portal`; `src/routes/hero-portal.js`, `views/pages/admin-hero-portal.ejs`, menu di `views/layout.ejs`, `src/gas/portal-hero-admin.js`, `src/server.js`): Admin bisa mengunggah, memberi caption/ganti nama, mengurutkan (`PORTAL_HERO_ORDER`), menghapus (ke Trash Drive) foto hero Portal, mengganti folder Drive (`PORTAL_HERO_FOLDER`), dan membersihkan cache. Foto hero kini disajikan lewat `/media/hero/:id` dengan cache memori + disk server, sehingga Portal lebih cepat. |
| 28 Nov | Claude | – | HANDOVER: riwayat perubahan 27–28 Nov dilengkapi; hash commit baris Sena 26 Nov diisi (`150bf4b`). |
| 28 Nov | Claude | `8a0d5d1` | Folder `Laporan Weekly Kontraktor/` dikeluarkan dari repo (`git rm -r --cached`, file di laptop tetap ada) dan ditambahkan ke `.gitignore`. Laporan kontraktor disimpan di Drive, bukan di GitHub. Catatan: kedua file Excel Week 49 masih ada di riwayat commit lama (`e008b6f`, `3a01509`). |
| 28 Nov | Antigravity | `4959a91` `9da0780` | **Master Schedule · Perbaikan Float CPM & Impor `<TotalSlack>`/`<TotalFloat>`**: menambah kolom ke-20 `FLOAT_FILE` di `MS_AKTIVITAS` (`legacy/Code.gs`, plus pengaman `mscSheet_()` untuk sheet 19 kolom lama) dan impor `<TotalSlack>` (MS Project) / `<TotalFloat>` (Primavera P6) di `legacy/MasterSchedule.html`; `cpm()`/`back()` kini menghitung terhadap `ES/EF` (bukan `FS/FE`), menerapkan *progress override* untuk link ke aktivitas yang sudah mulai/selesai, mengabaikan constraint mulai lama (`MSO`/`SNLT`), dan mengisolasi *dependency cycle* agar tidak menarik float ke `-495`. |
| 28 Nov | Antigravity | `d8c96f7` | **Master Schedule · Gantt Dual-Track Baseline vs Jadwal/Realisasi** (`legacy/MasterSchedule.html`): tinggi baris `36px` (`H=36`), warna WBS (`--g-wbs`) dipisah dari Baseline (`--g-bl-bg`/`--g-bl-bd`), jalur atas khusus Baseline (berlaku untuk WBS agregasi min-max `w.bs`-`w.bf` dan Aktivitas/Milestone, otomatis aktif bila `hasBl`), jalur bawah khusus Jadwal + Realisasi hijau + link SVG (`yOff=24`), dan ekspor PDF/PNG A3 disesuaikan (`rh=40`, `54` baris/halaman). |
| 29 Nov | Antigravity | `a9a569f` | **OCR Server Gratis Presisi 24/7 (`Rp0`)** (`Dockerfile`, `src/lib/ocr.js`, `src/lib/doctext.js`, `src/routes/library.js`, `src/gas/library-v2.js`): memasang `tesseract-ocr`, `tesseract-ocr-data-eng`, `tesseract-ocr-data-ind`, dan `poppler-utils` (`pdftoppm`) di Alpine; Library & Knowledge merender scan `2200px` + `preprocessScanCanvas()` (normalisasi pencahayaan lokal & kontras) ke PNG lossless dengan tombol **OCR Gratis (Rp0)** (`1.500` hal/hari) serta **Rapikan Bab** lokal (tetap mendukung OCR AI Claude opsional jika `ANTHROPIC_API_KEY` diisi); `doctext.js` memakai `pdftoppm` (`250 DPI`) + `ocr.js` dengan batas default `SENA_OCR_MAX_PAGES=80`. |
| 29 Nov | Antigravity | – | HANDOVER: memulihkan catatan 28–29 Nov (`4f21969`) yang sempat tertimpa pada commit `133d956`, dengan mempertahankan status selesai nilai Fosfat Rp 161,6 M. |
| 29 Nov | Claude & Antigravity | – | **Konsep Final PEP (`R8`)**: menyelaraskan `docs/PEP-KONSEP.md` (15 bab 3 lapis, Control Tower + 5 klaster, `018-pep.sql`, acuan HSE Plan `K3`, matriks risiko 5×5, perbandingan bobot, 3 preset presentasi `pep:<PID>`, catatan ukuran PDF scan `>20–25 MB`) dan mencatat `R8` di `docs/HANDOVER.md` setelah 7 keputusan §10 disetujui pemilik. |
| 29 Nov | Antigravity | – | **PEP Tahap 1 (`R8`)**: migrasi `db/migrations/018-pep.sql` (6 tabel `pep_*`), backend read-only `src/lib/pep.js` (sinkronisasi penuh `readLongSheet` headerRow + `normKey_` + `contract_fx`/`fs_fx` + Master Schedule CPM `MS_*` + EPCC/Engineering/Document Control/Addendum/Issues + bobot kontrak otomatis selaras dengan bobot dashboard pada Bab 04 + input manual struktur organisasi Bab 05 Pemilik & Kontraktor) & API `src/routes/pep.js`, halaman `?page=pep` (`src/gas/pep.html`, `src/gas/pep.js`, `src/gas/pep-hero.js`) dengan Unified Hero Banner `public/media/pep-banner.jpg` (topbar + `#pmoPbar` menyatu di hero + sticky `#exStuckHost` + HUD pemilih proyek), sidebar standar + floating flyout `.pmo-fly`, Control Tower 15 kartu + 5 klaster, cetak PDF 15 bab, menu M1 (`runtime.js`, `nav-theme.js`, `routes/gas.js`, `server.js`), serta pratinjau `docs/pep-preview.html` & `docs/pep-hero-preview.html`. |
| 29 Nov | Antigravity | – | **Penyelarasan Tema Terang (Biru / Sage / Mocha) Lintas Halaman**: menyamakan penerapan `data-accent` dari Portal ke seluruh halaman (`/app?page=*`, `views/layout.ejs` + `src/render.js` untuk `/admin/*`, `/arsip`, `/proyek`), melengkapi alias `data-page="dashboard"`, warna `h1 span` di `master-hero.js`, popover dropdown `.dc-pop`/`.ms-pop`/`.epc-pop`/`.pep-pop`/`.v3d-pop`/`.lv-pop`/`.v-dd-pop`/`.pmo-fly2`, grafik kurva S SVG (`ExecutiveDashboard`, `Dashboard`, `Epcc`, `ProjectSetup`), tombol primer `pep.html`/`visual3d.html`, serta sinkronisasi `pmoAccent` lintas tab dan navigasi *Back/Forward* (`nav-theme.js`). |
| 29 Nov | Antigravity | – | **Portal KPI Card Status Progres (`src/gas/portal-latest.js`)**: mengganti kartu KPI `Status jadwal` (`menunggu cut-off` bulanan) menjadi **`Status progres`** berdasarkan `i.lw` (week input terakhir masing-masing proyek: `On track`, `At risk`, `Critical`). |
| 29 Nov | Claude | – | **PEP Tahap 1 · perbaikan hasil uji** (`src/lib/pep.js`): (1) `numVal` membaca angka bertitik ribuan format Indonesia (`5.139.742.053`), plus `numIdr` untuk rupiah/ton (`1.000` → 1000); (2) impor termin/bobot mengenali judul kolom asli Lampiran K/Q dari tempelan **dan** Excel (`normHead`: "Potongan DP 20%" → `potongan_dp`, "PPh 2,65%" → `pph`, "Mile Stone" → `mile_stone`), baris Total/Jumlah dilewati; (3) "Usulkan dari lampiran" mengenali angka tertulis ("7 (tujuh) Hari kalender … pemberitahuan 3 (tiga) Hari", "empat belas (14) hari kerja", "maksimal tiga hari kerja"), batas laporan bulanan dari "Laporan Progres bulanan … maksimum tanggal 5" (tidak lagi dari laporan K3 Lampiran O), CO hanya di konteks Pemberitahuan/Usulan Perubahan; (4) **Sahkan** hanya untuk revisi yang ada dan berstatus DIAJUKAN. Diuji offline dengan teks OCR 12 lampiran Fosfat: 14 parameter terbaca benar beserta sumbernya; termin Lampiran K lengkap (nilai, potongan UM, PPh, bersih). |
| 29 Nov | Claude | – | **PEP · jadwal bayar & milestone otomatis dari Tambah/Edit Proyek** (`src/lib/pep.js`, `src/gas/pep.html`): `readMonthlyProfile` kini membaca `PLAN_MONTHLY_PROGRESS` (kumulatif, pecahan → %), `AKTUAL_MONTHLY_PROGRESS`, dan `MILESTONE_FISIK_MONTHLY` per kolom bulan (`parseMonthHead`, sama dengan `parseMonthHeader_` legacy). `buildTerminFromDashboard` menyusun jadwal bayar: % bulanan × nilai kontrak, potongan UM & PPh dari Data Kontrak (`um_pct`, `pph_pct`). Bila `pep_termin` kosong, jadwal ini yang dipakai (`terminSource: DASHBOARD`); impor Lampiran K/Q menjadi **opsional** sebagai versi kontrak (`terminSource: IMPOR`) + peringatan selisih per bulan (`compareTermin`, > 0,1 poin). Bab 2: label sumber + pesan bila rencana bulanan belum diisi / kumulatif akhir ≠ 100%. Bab 3: tabel jadwal bayar bulanan (juta rupiah) + total; peringatan bila % UM/PPh belum diisi. Snapshot pengesahan menyimpan `terminSource`. Bobot bidang tetap otomatis dari `BOBOT_*` dashboard (sudah ada). Uji dengan rencana Fosfat 24 bulan: total nilai/UM/PPh/bersih sama persis dengan Lampiran K (Rp 161,6 M / 32,32 M / 4,2824 M / 124,9976 M). |
| 29 Nov | Claude | – | **PEP · lebar halaman tidak seragam antar-bab** (`src/gas/pep.html`): `main.pep-wrap` adalah anak flex kolom (`.main`) dengan `margin:0 auto`, sehingga tidak di-stretch dan lebarnya mengikuti isi bab terpanjang (dibatasi `max-width` 1540px dari `pep-hero.js`). Ditambah `width:100%`. Diuji di Chrome headless: sebelum 226 px (teks pendek) vs 1.377 px (teks panjang), sesudah sama 1.377 px. |
| 29 Nov | Claude | – | **Weekly · kartu deviasi mingguan pengganti strip batang "tiap 4 minggu"** (`src/gas/weekly-devcards.js` baru, didaftarkan di `runtime.js` setelah `WEEKLY_HERO_PATCHES`): patch `Dashboard` membuang strip batang di SVG `#curve` (blok dibungkus `if(false)`, `H` 380→300 & `B` 134→54 sehingga tinggi area kurva tetap 220, `viewBox` 0 0 520 300), menghapus legenda "Deviasi positif/negatif", lalu `window.pmoWkDevCards(pointAt, selectedWeek)` merender 8 kartu W(n−7)…Wn di `.wkdv` **di dalam `.curve-wrap`** (ikut tersalin ke mode presentasi). Kartu: nomor week, deviasi (poin), plan & aktual kumulatif, panah perubahan dari minggu sebelumnya (▲ membaik / ▼ memburuk); warna sama dengan Peta deviasi Monthly (hijau > 0, kuning 0 s.d. −2, merah < −2); hanya visual (tanpa klik); 8 → 4 → 2 kolom lewat container query; prefix CSS `wkdv-`, tema gelap didukung. Diuji: pipeline patch `runtime.load()` 0 `gas_patch_miss`, 8 blok script Dashboard lolos `node --check`, tampilan dicek di Chrome headless (640/420/260 px, terang & gelap). |
| 29 Nov | Claude | – | **Jarak vertikal antar card diseragamkan** (`src/gas/spacing-fix.js` baru, didaftarkan di `runtime.js` setelah `WEEKLY_DEVCARDS_PATCHES`). Kaidah: jarak vertikal = jarak horizontal (gap) card di halaman yang sama. Diukur di halaman hasil patch lengkap (Chrome headless): **Weekly** `#sec-profil.prof-h`, `#sec-hl`, `#sec-prog` 0 px → 16 px (pres-proj.js memberi margin-bottom, bukan margin-top; mode HP 12 px); **Monthly** `#content` di bawah banner periode 0 → 16 px dan `#exTopSplit` → KPI 28 → 16 px (CSS disisipkan di `</head>` karena `ExecutiveDashboard` punya 2 `</body>`, yang pertama di string template cetak); **Engineering / Epcc / DocControl** baris `.kpis` → panel, `.grid` → panel, panel → panel 0 → 12 px (`html:not(.m-mode)`, hanya card tingkat atas — item di dalam `.grid` tetap sejajar). Master Schedule sudah benar. 0 `gas_patch_miss`. |
| 30 Nov | Claude | – | **PEP Bab 1 · WBS 7 level dari baseline EPCC** (konsep `docs/PEP-KONSEP.md` §12). File: `src/lib/pep-wbs.js` (baru), `src/lib/pep.js` (`getWbs`, `getWbsXlsx`, `snapshot.wbs` saat Sahkan), `src/routes/pep.js` (`GET /api/pep/wbs`, `GET /api/pep/wbs.xlsx`), `src/gas/pep.html` (tampilan pohon + Unduh Excel + Cetak PDF A3, CSS `pep-wbs-`). Kode numerik baseline, bobot absolut saja, L4 Engineering otomatis "General", langkah L7 dari parameter baseline aktif, nama grup dari `EPC_REVISI.PARAMETER_JSON.groups` (tanpa migrasi). Pemeriksaan: total 100%, bobot fase vs kontrak, grup = jumlah anak, langkah = 100%, kode ganda, pola P1 Engineering ≠ 40/30/30. |
| 30 Nov | Claude | – | **Fix halaman PEP macet di "Memuat data…"**: teks `</body>`/`</head>` di dalam JS tombol Cetak PDF WBS (`src/gas/pep.html`) tertangkap patch `pep-hero.js` sehingga skrip terpotong. Tag di string JS kini dipecah (`'<' + '/body>'`). Aturan: jangan menulis `</body>`, `</head>`, `</html>` utuh di dalam string JS halaman legacy/virtual. Konsep **Mode Rencana vs Pemantauan** disimpan di `docs/PEP-KONSEP.md` §13 (belum dikerjakan). |
| 30 Nov | Claude | – | **PEP Mode Rencana vs Pemantauan** (`docs/PEP-KONSEP.md` §13): saat DRAF/DIAJUKAN semua bab hanya menampilkan rencana; data aktual tidak dikirim server. Setelah DISAHKAN aktual tampil di Lapis 3 (layar saja), cetak PDF tetap bersih. Bab 2 baru: kurva S rencana + rencana tagihan per cut-off bulanan + milestone. Jadwal bayar otomatis dari rencana bulanan (`buildTerminFromDashboard`) kini benar-benar ada di server (sebelumnya hanya label di halaman). File: `src/lib/pep.js`, `src/gas/pep.html`. |
| 30 Nov | Claude | – | **PEP: header ringkas, Kebutuhan Data per bab, Cetak PDF lengkap** (`docs/PEP-KONSEP.md` §14). Header hanya Ajukan/Sahkan/Buat Revisi + Pratinjau Draf/Cetak PDF; Data Kontrak & Impor K/Q pindah ke kartu "Kebutuhan Data Bab Ini" (formulir per bab / tautan modul / impor opsional) + lencana "Butuh N input". Ajukan dikunci sampai 15/15 Lengkap & tanpa pemeriksaan merah (server + layar). "Edit Bab" → "Edit Ketentuan Bab". PDF: sampul, pengesahan (Disusun PIC/Input · Disetujui PM Proyek), riwayat revisi, daftar isi, ringkasan, 15 bab, lampiran A WBS L1–L7 A3, B jadwal bayar, C register, D dokumen kontrak; draf ber-watermark DRAF. File: `src/lib/pep.js`, `src/gas/pep.html`. |
| 30 Nov | Claude | – | **Presentasi Bulanan: forecast selesai per fase dihapus** (`src/gas/report-noforecast.js`, didaftarkan di `runtime.js`). Penyebab angka tak wajar (Fosfat: Procurement "Forecast Agu 2040", Construction "Okt 2046"): `aiForecast_` merata-rata ekstrapolasi laju 6 minggu terakhir (awal kurva S sangat landai, mis. 0,06%/mgg → minggu ke-1.619) dengan earned schedule. Kolom kini "Aktual": Selesai / Berjalan sejak / Belum mulai; slide Gantt tanpa legenda & bar Forecast. Kurva S keseluruhan & widget AI masih memakai `aiForecast_` (belum diubah). Konsep lintasan kritis XML di `docs/PEP-KONSEP.md` §15. |
| 30 Nov | Claude | – | **PEP Bab 2 · Lintasan kritis dari XML Master Schedule, angka = halaman Master Schedule** (`docs/PEP-KONSEP.md` §15). `src/lib/cpm.js` (baru) menjalankan modul CPM `window.MSC` langsung dari `legacy/MasterSchedule.html` di sandbox `vm` + menyusun model seperti `getMsCpm`/`accept()` → tidak ada salinan algoritma. Diuji 9 jadwal sintetis: KPI identik dengan halaman asli. `src/lib/pep.js`: hitungan kritis lama `FLOAT_FILE ≤ 0` (contoh Tangki SA 4.478/5.317) diganti; rantai kritis, near-critical, pemeriksaan & pemantauan. `src/gas/pep.html`: bagian Lintasan Kritis di Bab 2, Status Jadwal CPM di Lapis 3, ikut cetak PDF. Aturan: **jangan ubah nama/batas `window.MSC=(function(){ … \n})();` di MasterSchedule.html** — `cpm.js` mencarinya. |
| 30 Nov | Claude | – | **Cara kerja wajib + `npm run verify`** (§4A). Checklist verifikasi untuk Claude & Antigravity; skrip baru `scripts/verify.js` (sintaks semua JS, `gas_patch_miss`, rakit setiap halaman seperti server lalu cek setiap blok `<script>`, tag penutup ganda, modul CPM). Terbukti menangkap kesalahan PEP macet 30 Nov dan patch yang kehilangan sasaran. `runtime.js` menambah ekspor `htmlPages()` (hanya untuk verify). `package.json`: script `verify`. |
| 30 Nov | Claude | – | **Master Schedule CPM diperbaiki (berlaku juga untuk PEP)**, diuji dengan XML asli Tangki SA (5.317 aktivitas): kritis kini **1.049 = MS Project, cocok 1:1** (sebelumnya 1.050 karena float dibulatkan); data date file yang salah isi (Status Date 19 Mei 2027) otomatis diganti tanggal status 30 Nov 2026 → "Hitung ulang CPM" 17 Mei 2027 (sebelumnya 25 Okt 2027); KPI menyebut sumber angka. File: `src/gas/ms-cpm-fix.js` (baru, HTML_PATCHES MasterSchedule: `MSC.fixStatus` bersama, float 2 desimal, label KPI), `src/lib/cpm.js` (ambil `MSC` dari halaman hasil patch + `MSC.fixStatus`), `src/lib/pep.js`, `src/gas/pep.html` (label sumber di Bab 2), `scripts/verify.js` (cek cpm.js memakai halaman hasil patch). PIC perlu impor ulang XML agar float tersimpan 2 desimal. Konsep mode hitung ulang mengikuti aturan MS Project/P6: `docs/MS-CPM-KONSEP.md` (belum dikerjakan). |
| 30 Nov | Antigravity | – | **Aturan Permanen Workspace (`GEMINI.md`)**: menyimpan tata cara kerja langkah demi langkah dari `HANDOVER.md` (§3.3, §4, §4A, §7) ke `GEMINI.md` di root proyek agar otomatis dimuat di setiap sesi Antigravity berikutnya tanpa perlu diingatkan ulang. |
| 30 Nov | Antigravity | – | **Modul 5 · Unified Hero Banner (`Presentasi Bulanan`, `Buat Laporan Weekly`, `Buat Laporan Bulanan`)** (`src/gas/m5-hero.js`, `public/media/m5-report-banner.jpg`, `src/gas/nav-theme.js`, `src/gas/runtime.js`). Menyeragamkan ke-3 halaman Pelaporan Manajemen (`ManagementReport.html`, `WeeklyPrint.html`, `MonthlyDoc.html`) dengan pola Unified Hero Banner (`ex-hero-hdr`) yang dipakai modul lain: melebur topbar putih, strip `#pmoPbar`, dan panel/toolbar proyek + periode menjadi 1 Hero Banner tematik (mendukung 4 tema: Biru, Sage, Mocha, Gelap), dilengkapi pemilih Proyek (dengan pencarian) & Bulan/Week Modern HUD, dropdown frosted-glass *Isi halaman*, tombol aksi di kanan bawah hero, serta sticky bar `#exStuckHost` saat scroll (layout mobile `<= 900px` dan `@media print` tetap utuh). Diuji dengan `scripts/verify.js`: 100 file `.js` lolos sintaks, 0 `gas_patch_miss`, 19 halaman · 436 blok skrip hasil rakitan lolos sintaks. |
| 1 Des | Claude | – | **Konsep susunan presentasi per akun/per tim disimpan (DITUNDA)** di `docs/PRES-KONSEP.md`: kondisi sekarang (`pres_sets` per halaman; sampul `_settings` satu untuk semua halaman), keputusan pemilik (Monthly: Admin & viewer per akun, PIC per tim proyek; Weekly per proyek; sampul per halaman; Jadikan bawaan; pilihan tim), nasib data lama (Monthly sekarang → bawaan, tanpa hapus, cadangan otomatis). Belum ada perubahan kode. |
| 1 Des | Claude | – | **Weekly Progress · bagian "Keuangan & pencapaian proyek"** (`src/gas/weekly-fin.js`, didaftarkan di `runtime.js`): kartu "Realisasi keuangan" diganti 3 blok + garis periode. **A** realisasi keuangan cut-off BULANAN (bulan keuangan = `weeklyFinance_`): investasi/kontrak, realisasi bulan vs RKAP bulan, s.d. bulan vs RKAP tahun, total s.d. bulan + % investasi; bar Plant/PM/IDC vs FS tetap dari `renderFin`. **B** progres minggu terpilih (aktual, rencana, deviasi, SPI). **C** progres vs keuangan pada week cut-off bulan keuangan (`cutWeekOf_`, sama dengan Monthly): fisik, termin terbayar vs kontrak, selisih, CPI. Proyek induk: tabel sub-proyek (kelompok SUB) + total (% investasi = total / jumlah investasi induk+sub, sama cara jumlah Monthly). Server `weeklyFinExt_` memakai `financialRow_`/`execProgress_`/`estimateCpi_`/`cutWeekOf_` supaya angka identik Monthly; termin = Plant Cost kumulatif s.d. bulan keuangan (bulan terbaru = `termPaid_`). Data baru di `getWeeklyProjectData` → `financeExt` (patch pada baris `addenda:`; baris `finance:` milik pres-proj tidak disentuh). Judul slide presentasi ikut berganti. Uji: `npm run verify` lolos; glue server diuji dengan nilai real (Tangki Okt: CPI 1,42, termin 54,9%, cut-off W49 = Monthly); render diuji di halaman production (DOM saja) dengan data real Tangki W52 & Soda Ash+Conveyor. Catatan: Conveyor UBB cut-off Okt di Monthly = W44 (tautan rumus sheet bulanan oleh PIC), sedangkan aturan tgl 25 = W45 — perlu dicek PIC. |
| 1 Des | Claude | – | **Weekly · kartu Keuangan & pencapaian jadi section sendiri** (`src/gas/weekly-fin.js`, `src/gas/nav-theme.js`): permintaan user — kartu dipisah dari panel Progres per bidang, menjadi `#sec-keu` lebar penuh di bawah Progres & Kurva S (sebelum Highlight; anchor `<section id="sec-hl">` hasil pres-proj). Isi dua kolom: kiri A + bar Plant/PM/IDC, kanan B + C; sub-proyek lebar penuh. Panel kiri Progres per bidang direnggangkan (flex) agar sejajar tinggi panel Kurva S (uji 1700px: 746 = 746). Tombol navigasi "Keuangan dan pencapaian" + titik navigasi samping ditambah; slide presentasi memakai `#sec-keu .ph`. Diuji di production (DOM saja) dengan data server asli: `financeExt` Tangki = Monthly (CPI 1,4208, W49, termin 54,9%), Soda Ash → sub Conveyor terbaca. |
| 1 Des | Claude | – | **Weekly · warna Selisih fisik − termin & Deviasi ikut kaidah dashboard** (`src/gas/weekly-fin.js`): ≥ 0 hijau, 0 s.d. −2 oranye, < −2 merah (sama dengan legenda deviasi mingguan / CRITICAL_DEVIATION −2%). Teks: "Termin di bawah progres fisik" / "Termin mendahului progres fisik". |
| 1 Des | Claude | – | **Monthly · proyek belum mulai tidak lagi dihitung berjalan** (`src/gas/exec-notstarted.js`, `runtime.js`): temuan user — Okt 2026 Pabrik Soda Ash (W1 = 21 Des 2026) & Owner Scope Proyek NPK (W1 = 10 Nov 2026) terhitung berjalan, At risk, cut-off W-7/W-1, plan 0 %. Plan 0 (bukan kosong) membuat bobot investasi Soda Ash (±75 %) menarik progres portofolio terbobot Okt ke 16,9 %. Aturan: proyek belum mulai di bulan m bila W1 jatuh setelah akhir bulan m (`weekForDate_(start, monthEnd_(m)) < 1`) → `execProgress_` kosong (notStarted; tidak masuk progres terbobot, tren bulanan, SPI/CPI), baris stage `BELUM_MULAI` + status/label "Belum mulai" + keterangan "mulai <tgl>" → tidak masuk proyek berjalan, kartu, narasi, presentasi. Narasi ringkasan menambah kalimat "... belum dimulai pada periode ini sehingga belum dihitung". Tabel keuangan tidak diubah. Perkiraan dampak Okt 2026: progres portofolio terbobot 16,92 % → 72,35 % (plan 16,91 → 72,31), proyek berjalan 7 → 5. Catatan: saat Soda Ash mulai (Des 2026) bobotnya masuk lagi sehingga angka portofolio akan turun tajam — sifat pembobotan nilai investasi. |
| 1 Des | Claude | – | **Monthly · yang dilaporkan mengikuti cut-off masing-masing bulan** (menggantikan aturan "W1 setelah akhir bulan" di baris sebelumnya; `src/gas/exec-notstarted.js`, `runtime.js`). Aturan memakai `monthHasCutoff_` yang sudah ada: proyek dilaporkan di bulan m bila tanggal cut-off (tgl 25) minimal satu minggu setelah mulai. Okt 2026: Fosfat (mulai 25 Okt → digabung ke cut-off Nov), Owner Scope NPK (cut-off pertama Nov), Soda Ash (cut-off pertama Jan 2027) tidak dilaporkan. Yang belum dilaporkan: `execProgress_` kosong; bobot investasi dihitung ulang hanya dari proyek yang dilaporkan; dikeluarkan dari `projects` (kartu, tabel progres, Download laporan, presentasi), `financial.rows` (nomor diurutkan ulang), dan 3 Month Look Ahead; dikirim sebagai `notReported` [{projectId,name,start,firstCutoff}] untuk satu kalimat di narasi ringkasan ("... belum masuk cut-off periode ini sehingga belum dilaporkan"). Uji stub kode hasil patch: Fosfat/Owner Scope mulai Nov, Soda Ash mulai Jan 2027, Tangki tetap. Perkiraan Okt 2026: proyek dilaporkan 7 → 4, progres portofolio terbobot 16,92 % → ±83,0 %. Realisasi Okt Fosfat (Rp 489 jt) baru tampil di laporan November (kumulatif). |
| 1 Des | Claude | – | **Input Progress Mingguan · proyek Selesai bisa direvisi** (`src/gas/input-revisi.js`, `weekly-upload.js`, `runtime.js`): Dermaga A (stage SELESAI) hilang dari daftar Input karena filter `stage === 'BERJALAN'` dan `inputProject_` menolak semua simpan. Sekarang SELESAI tampil "· selesai (revisi)"; pilihan week dibatasi s.d. week terakhir (tanpa week baru); simpan PIC/Admin dan kiriman kontraktor menolak week setelah week terakhir. DITUTUP tetap terkunci penuh. Hak akses tidak berubah. |
| 1 Des | Claude | – | **Input Progress Bulanan · deviasi "-0,00%" merah** (`src/gas/input-revisi.js`, HTML patch MonthlyReport): Dermaga A Nov 2026 plan 100,00000000000004 vs aktual 100,00000000000003 (sisa pembulatan desimal) → selisih −1e-14 dibaca negatif. Deviasi kini dibulatkan 2 desimal sebelum tanda & warna; 0 tampil 0,00% hijau. |
| 2 Des | Claude | – | **Master Schedule · Ringkasan lintasan kritis dari baseline + PEP Bab 2/PDF** (konsep & keputusan: `docs/MS-CPM-KONSEP.md` §5). Masalah: "Hanya lintasan kritis" menampilkan semua float ≤ 0 (Tangki SA 1.049, karena `MultipleCriticalPaths`). Sekarang: (1) `src/gas/ms-cp-summary.js` menambah ke modul `window.MSC` fungsi bersama `cpChain` (jalur penentu: dari aktivitas kritis yang selesai paling akhir, mundur lewat predecessor penggerak; aktivitas selesai ikut ditelusuri), `cpSegs` (segmen per WBS level, otomatis level 2 → 1 bila > 15, → 3 bila < 5; milestone baris sendiri), `cpCompare` (vs jadwal sekarang per KODE); (2) Jadwal CPM: panel **Ringkasan lintasan kritis** di atas Gantt (Sumber Baseline/Jadwal saat ini, Ringkas otomatis/level/per aktivitas, KPI selesai & geser, klik segmen → daftar aktivitas → "Tampilkan di Gantt", tombol **Cetak** = PDF A4 lanskap), checkbox lama diganti pilihan **Lintasan** (Tidak disaring / Jalur penentu saja / Semua aktivitas kritis), Ekspor Gantt punya isi "jalur penentu"; warna geser ≤ 0 hijau, 1–7 oranye, > 7 merah; (3) lintasan baseline **dibekukan server**: `src/lib/cp-baseline.js` + tabel `ms_cp_baseline` (migrasi 019) dihitung saat revisi aktif = `MS_BASELINE.REVISI_ASAL` (setelah sinkron & saat diminta), `GET /api/ms/cp-baseline` (`src/routes/ms-cp.js`); bila belum ada snapshot → jalur jadwal saat ini (keputusan pemilik); (4) PEP Bab 2: Gantt ringkas SVG + tabel segmen (rencana, tanpa aktual) menggantikan tabel rantai 400 baris (daftar lengkap dilipat di layar, dicetak sebagai **Lampiran E**); Lapis 3: tabel segmen vs jadwal terbaru (`src/lib/cpm.js` `summarize(...,{cpBase})`, `src/lib/pep.js`, `src/gas/pep.html`). Uji: jadwal sintetis 402 aktivitas (135 kritis, 113 ujung terbuka) → jalur 22 aktivitas/7 segmen; server Postgres lokal: snapshot Rev 2 tersimpan lalu tetap dipakai setelah Rev 3 aktif; halaman Master Schedule hasil patch di Chrome (terang/gelap, 1024/1440 px, simulasi, cetak) dan PEP asli (layar + PDF 27 hal., Bab 2 hal. 5, Lampiran E) tanpa error skrip. **Belum diuji dengan XML asli Tangki SA.** |
| 2 Des | Antigravity | – | **PEP PDF · Narasi mengalir + cetak dwibahasa ID/EN + tata letak formal EPC** (`src/gas/pep-pdf.js`, `src/gas/pep.js`, `src/gas/pep.html`, `src/lib/pep.js`, `db/migrations/020-pep-ketentuan-en.sql`): disusun mengikuti pola dokumen EPC (`PEP Rekin TK 20000 NH3.pdf`) tanpa mengubah bahasa Indonesia di dashboard. (1) **Sampul + Lembar Pengesahan + Riwayat Revisi** digabung dalam 1 halaman pertama; **Daftar Isi** memakai format garis titik-titik + nomor halaman dinamis (`fillTocPages`); **Pendahuluan Umum & Ringkasan Proyek** digabung menjadi satu bagian; (2) **Tampilan PDF bersih**: kotak pengantar klaster (`pr-cl-box`), label `Sumber:` per bab, keterangan `diimpor ... / Angka sama dengan halaman Master Schedule` pada CPM, kartu **RKAP Tahun Berjalan** pada Bab 03, dan kotak `4. Keterkaitan Antar Bab` dihilangkan — diganti paragraf penutup polos yang mengalir natural; (3) pilihan bahasa cetak **`PDF: ID` / `PDF: EN`** di sebelah tombol Cetak PDF; (4) nominal uang pada PDF ditulis penuh (`Rp 241.800.000.000` untuk `ID`, `IDR 241,800,000,000` untuk `EN`, termasuk tabel tagihan Bab 02 & Lampiran B dalam Rupiah penuh) dan seluruh tanggal ditulis lengkap (`23 November 2025` untuk `ID`, `November 23, 2025` untuk `EN`); (5) **Opsi A**: kolom opsional `pep_bab.ketentuan_en` di modal *Edit Ketentuan Bab*. Uji: `scripts/verify.js` (mock offline `pg`/`xlsx`/`express`) lolos 4/4 (107 file JS, 0 `gas_patch_miss`, 19 halaman · 437 blok skrip) dan uji `vm` generator `buildPrintHtml` (`id` & `en`, 8/8 cek tata letak & kebersihan PDF Tangki SA lolos). |
| 3 Des | Antigravity | – | **PEP UI & PDF · Hapus keterangan sumber lampiran & rapikan format cetak formal** (`src/gas/pep.html`, `src/gas/pep-pdf.js`): (1) menghapus teks sumber `b.src` (mis. `Lampiran Q, J · EPCC · Master Schedule`) pada setiap kartu Ringkasan 15 Bab (`renderGrid`) maupun header Detail 15 Bab (`renderDetail`); (2) PDF PEP kini memakai font **Arial** menyeluruh, seluruh teks dan garis tabel berwarna **hitam** (`#000`, termasuk header WBS L1 berlatar abu-abu `#d1d5db`), margin A4 `22mm 20mm 20mm 22mm` (A3 WBS `15mm`) dengan paragraf rata kiri-kanan (`justify`), label `BAB` (`16px`) & judul bab (`18px`) diratakan tengah (`center`) dan kapital semua (`uppercase`) beserta sub-bab proporsional (`12.5px`/`11.5px`), serta Lembar Pengesahan + Riwayat Revisi (`.pr-cover-foot`) didorong ke bagian bawah halaman sampul yang sama (`flex` + `margin-top:auto`). Uji: `scripts/verify.js` (mock offline) lolos 4/4 (107 file JS, 0 `gas_patch_miss`, 19 halaman · 437 blok skrip). |
| 4 Des | Claude | – | **Monthly Executive Review · Peta deviasi bulanan kehilangan proyek yang baru masuk cut-off** (`src/gas/runtime.js`). Gejala: November 2026 dibuka, Pabrik Pupuk Fosfat & Owner Scope Proyek NPK tidak muncul di Peta deviasi (Pengembangan "2 proyek") padahal ikut dihitung di kartu KPI. Akar masalah: `renderExecutive` memanggil `renderMonthlyDeviation` **sebelum** `currentReportData=data`, sehingga pembungkus `pmoExecGroupMd` mengelompokkan baris memakai daftar proyek periode sebelumnya (Oktober, saat kedua proyek masih `BELUM_MULAI`); baris yang tidak ada di daftar itu dibuang, dan pengelompokan ulang di akhir `renderExecutive` dilewati karena header `tr.xg-h` sudah ada. Perbaikan: pengelompokan dari pembungkus ditunda `setTimeout(0)` (berjalan setelah `currentReportData` terisi), dan `pmoExecGroupMd`/`pmoExecGroupLa` tidak pernah lagi membuang baris yang tidak ada di daftar kelompok (ditaruh di akhir). Diuji: halaman Executive hasil rakitan di Chrome headless dengan data tiruan Oktober (3 proyek) → `renderExecutive(November, 5 proyek)`: kode lama 3 baris (bug tereproduksi), kode baru 5 baris (Fosfat + sub NPK di Pengembangan, CSU-3 di Rutin). |
| 4 Des | Claude | – | **Input Progress Bulanan · tombol "Unggah file" laporan bulanan** (`src/gas/monthly-upload.js` baru, didaftarkan di `runtime.js`; `src/lib/monthly-upload.js` + `src/routes/monthly-upload.js` baru, didaftarkan di `server.js`). Di kartu "Dokumen laporan bulanan", selain tempel link, PIC/Admin bisa mengunggah PDF/PowerPoint/Excel/Word maks 200 MB langsung dari browser ke Drive akun tim proyek (sambungan menu Arsip, sama dengan unggah materi mingguan) di folder `Laporan Bulanan/YYYY-MM`, nama `Laporan Bulanan YYYY-MM - <nama asli>`, resumable 16 MB (jeda/lanjut/batal), akses "siapa saja yang memiliki link". Link terisi otomatis ke `#reportUrl` lalu ikut tersimpan lewat Simpan laporan (alur simpan & sinkron Document Control tidak berubah); simpan diblok selama unggahan berjalan. Endpoint: `GET /api/monthly-upload/status`, `POST /api/monthly-upload/session`, `POST /api/monthly-upload/done` (ADMIN, PIC/INPUT proyeknya; kontraktor ditolak; audit `monthly_upload`). Tanpa tabel baru; file yang diganti tidak dibuang otomatis. Prefiks CSS `mu-`. Diuji: verify lolos; alur UI di Chrome headless dengan endpoint & Google tiruan (session → PUT → done → link terisi, `dirty=true`), tema terang & gelap; validasi peran/bulan/jenis/ukuran di server. Belum diuji: unggah sungguhan ke Drive (butuh login & akun tim). |
| 4 Des | Claude | – | **Monthly Executive · proyek yang SELESAI sebelum week cut-off tidak lagi "Menunggu cut-off"** (`src/gas/exec-finished.js` baru, `GS_PATCHES` didaftarkan di `runtime.js` setelah `input-revisi`). Gejala: November 2026, Dermaga A (selesai di W104) tampil "Menunggu cut-off mingguan (1): Dermaga A W104/W105" dan Progres fisik 4/5, karena input mingguan berhenti di week selesai sedangkan cut-off November = W105. Patch `weeklyReadyFor_`: bila tahap SELESAI/DITUTUP dan tanggal selesai/tutup ≤ akhir bulan m, cukup input sampai `finishWeek` (tanpa finishWeek: ada input). Progres bulan itu diambil dari week terakhir oleh `monthlyProgress_` (sudah ada). Proyek berjalan & proyek yang selesai setelah bulan m tetap aturan lama. Diuji: verify lolos; fungsi hasil patch diuji 5 kasus (Dermaga Nov → siap; berjalan W104/W105 → menunggu; selesai Des dilihat Nov → menunggu; selesai Nov tapi input baru W102 → menunggu; Oktober normal → siap). Patch kedua di file yang sama untuk `getMgmtReportList` (ReportApi, dipakai **Buat Laporan Bulanan** Word & presentasi bulanan): daftar bulan proyek selesai berhenti di bulan yang cut-off-nya mencakup week selesai (Dermaga A: November, tanpa "Desember · berjalan"; selesai setelah cut-off, mis. 28 Nov W106, tetap ikut Desember), dan bulan sejak week selesai tidak lagi berlabel "input mingguan belum lengkap" bila input sudah sampai week selesai. Isi laporan sudah memakai week terakhir (`min(latestWeek, cut-off)`), tidak diubah. Diuji dengan fungsi hasil patch: Dermaga (Nov siap, daftar s.d. Nov), selesai 28 Nov W106 (Des ikut), proyek berjalan (tetap "belum lengkap"). |
| 4 Des | Claude | – | **Laporan Bulanan / presentasi · realisasi keuangan 0 tetap dianggap laporan bulan itu** (`src/gas/report-fin-zero.js` baru, `GS_PATCHES` didaftarkan di `runtime.js`). Gejala: Conveyor Unloading Bahan Baku November 2026 sudah diisi di Input Bulanan dengan termin, IDC & PM cost = 0, tetapi Bab 6 laporan memakai Oktober dengan catatan merah "data November 2026 belum tersedia", karena `mrFinance_` hanya menganggap bulan terisi bila ada nilai ≠ 0. Patch: bulan laporan juga dianggap tersedia bila `monthHasReport_` (sel biaya terisi, termasuk 0 — aturan yang sama dengan kelengkapan Monthly Executive Review); bulan yang benar-benar kosong tetap jatuh ke bulan terakhir yang ada laporannya. Diuji pada fungsi hasil patch: Nov diisi 0 → basis November; Nov kosong → Oktober; Nov ada nilai → November. |
| 4 Des | Claude | – | **Buat Laporan Bulanan · bulan cover template mengikuti bulan laporan + status milestone dari Input Bulanan** (`src/gas/monthly-doc-fix.js` baru; `HTML_PATCHES` & `GS_PATCHES` didaftarkan di `runtime.js`). (1) Template Word diunggah dengan cover "Oktober / 2026"; saat Word dibuat, bagian sebelum Bab 1 (cover + daftar isi; `lbAnalyze` kini mengembalikan `ch0s`) diproses `lbPeriodFix(…,'cover')`: nama bulan ID/EN → bulan laporan (huruf besar/kecil diikuti), "Bulan TTTT" → bulan & tahun laporan, potongan teks yang isinya hanya tahun → tahun laporan. Header/footer (`lbPeriodHF`) hanya pola "Bulan TTTT". Bab 1 tidak disentuh (tanggal kontrak tetap). (2) Tabel Project Milestone (`MonthlyDocApi`): bulan s.d. bulan laporan dengan status Input Bulanan `Selesai`/`Proyek Sudah Selesai` = "Tercapai" walaupun progres kumulatif sedikit di bawah plan; tanpa status tetap aturan aktual ≥ plan. Berlaku semua proyek. Diuji: verify lolos; docx contoh (python-docx) dibangun dengan `lbAnalyze`+`lbBuildDocx` hasil rakitan di Chrome headless → cover "Oktober"/"OKTOBER 2026" jadi November, footer "Oktober 2026" jadi November, Bab 1 "12 Oktober 2025" & "Mei 2027" tetap; ganti tahun (Jan 2027) diuji pada `lbPeriodFix`. |
| 4 Des | Claude | – | **Monthly Executive · proyek yang laporan pertamanya bulan depan tidak tampil di bulan ini (semua kartu)** (`src/gas/exec-notstarted.js`, `src/gas/exec-story-brief.js`). Gejala: Owner Scope Proyek NPK (laporan pertama Desember 2026) muncul di November: Peta deviasi ("Belum ada data"), tabel Realisasi keuangan, 3 Month Look Ahead, Story Lapangan. Akar: aturan "belum dilaporkan" (`monthHasCutoff_`) hanya melihat cut-off jadwal mingguan, tidak bulan laporan pertama `projectReportStartKey_` (EFEKTIF_DATE_START / mulai setelah tgl 25 / setelan PMO_REPORT_PERIOD). Patch: `monthHasCutoff_` = false untuk bulan sebelum `projectReportStartKey_`; karena dipakai `execProgress_` (stage `BELUM_MULAI`), bobot investasi, look ahead, SPI/CPI, semua kartu ikut: KPI, Ringkasan (kalimat "belum dilaporkan" + bulan cut-off pertama via `execFirstCutoff_` kini memakai `monthHasCutoff_`), Peta deviasi, Realisasi keuangan & tabel RKAP, Look Ahead, Pencapaian progress, Milestone (filter stage BERJALAN). Story Lapangan: `renderExecutive` menyimpan `window.__execNR=data.notReported` sebelum `renderExecStories`, dan `buildPhotoList` melewati proyek tersebut. Diuji: verify lolos; `monthHasCutoff_` hasil patch (NPK Nov=false, Des=true; proyek tanpa EFEKTIF_DATE_START tetap aturan lama). |
| 4 Des | Claude | – | **Portal · hero banner tidak lagi hilang setelah redeploy** (`src/gas/portal-hero-admin.js`). Gejala: setelah Redeploy hero Portal kosong/hilang sementara. Akar: `portalHeroPhotos_` menyimpan daftar KOSONG ke cache 30 menit bila folder Drive gagal dibaca (mis. tepat saat server baru menyala). Perbaikan: daftar terakhir yang berhasil disimpan di Script Property `PORTAL_HERO_LAST` (ditulis hanya bila berubah); bila Drive gagal, pakai daftar itu dan coba lagi 1 menit kemudian; daftar kosong hanya di-cache 60 detik. Diuji: verify lolos; Portal produksi dicek di browser (1440 px & ponsel) setelah server pulih — hero tampil. |
| 5 Des | Claude | – | **Portal · semua proyek berjalan yang sudah input mingguan ikut tampil; kartu KPI mengikuti week input terakhir** (`src/gas/runtime.js`, `src/gas/portal-latest.js`). Gejala: Portal (cut-off November) hanya 4 proyek; Owner Scope Proyek NPK (W3, 24–30 Nov, 4,35% vs 3,02%) tidak muncul di hero carousel, kartu KPI, maupun Ringkasan karena laporan bulanan pertamanya Desember 2026 (`notReported`). SPI rata-rata juga masih dari cut-off bulanan (Conveyor W49, bukan W50). Perbaikan: (1) `getPortalData` (bridge) menambah proyek tahap BERJALAN yang bisa diakses akun, punya realisasi di week terakhir, dan week itu sudah dimulai (Pabrik Soda Ash W1 21 Des belum tampil sampai minggunya mulai); item ditandai `latestOnly`; (2) `summary.totalProjects/onTrack/atRisk/critical` dan `brief.counted` Portal dihitung dari `lw`; (3) SPI rata-rata = rata-rata aktual/rencana week input terakhir semua proyek (`pmoPortalSpi`, label "· week input terakhir"); (4) Ringkasan: proyek `latestOnly` menampilkan "Keuangan: belum masuk laporan bulanan; laporan bulanan pertama …" (`brief.firstReport` dari `notReported` Executive). Keuangan (Serapan RKAP, Termin terbayar, baris keuangan per proyek) tetap cut-off bulanan. Monthly Executive Review tidak berubah. Diuji: verify lolos; data produksi diambil dari Portal (Chrome) lalu fungsi baru dijalankan dengan item NPK tambahan → SPI 1,08 (5 proyek), Status progres 3/5 on track · 1 at risk · 1 critical, NPK masuk Proyek Pengembangan (4 proyek). |
| 5 Des | Claude | – | **Monthly Executive Review · kartu "Proyek berjalan" tidak lagi "7 proyek · 1 selesai"** (`src/gas/exec-notstarted.js`). Gejala: November 2026 kartu menulis 7 proyek dan tab "Semua (7)", padahal yang dilaporkan hanya 5 (4 berjalan + Dermaga A selesai); Owner Scope Proyek NPK (laporan pertama Desember 2026) dan Pabrik Soda Ash (Januari 2027) ikut terhitung karena `summary.allProjects = rows.length` masih memuat baris `BELUM_MULAI`. Perbaikan: GS patch `allProjects` hanya menghitung proyek yang dilaporkan bulan itu; catatan kartu jadi "5 proyek · 1 selesai · 2 belum masuk cut-off" (jumlah dari `data.notReported`), tab "Semua (5)". Diuji: verify lolos; teks rakitan halaman Executive dicek berisi patch baru. |
| 6 Des | Claude | – | **Notifikasi lonceng · kiriman kontraktor (HSE + video/materi) kini muncul untuk ADMIN/INPUT/PIC** (`src/gas/weekly-upload.js`, `src/lib/weekly-upload.js`). Gejala: kontraktor Fosfat (Nindya Karya) mengirim HSE + video W5 dan W6 (6 Des ±16.28 WIB, tabel `ktr_weekly` status BARU), tetapi lonceng PIC/Admin kosong. Penyebab: `getNotifications` hanya memuat pengajuan EPCC (`ktrNotifications_`), kiriman `submitKtrWeekly` tidak pernah dijadikan notifikasi; PIC/Admin baru melihatnya kalau kebetulan membuka Input Progress pada week itu. Perbaikan: (1) bridge `weeklyUp().pending()` daftar kiriman BARU; (2) pembungkus `getNotifications` menambah item `review` "Persetujuan kiriman kontraktor W<n>" untuk proyek yang boleh dioperasikan akun (isi: HSE/K3, video, materi; jam kirim), diletakkan setelah notifikasi akun; hilang otomatis setelah week itu disimpan (status DIPAKAI); (3) klik notifikasi membuka `?page=input&project=..&week=n`, dan Input Progress kini membaca `week` dari URL pada pembukaan pertama sehingga form langsung memuat kiriman week itu. Alur tetap: kontraktor → Kirim ke PIC/Admin → PIC/Admin buka Input Progress week itu → periksa → Simpan ke database. Dokumen kontraktor (Engineering/Procurement) memang langsung tersimpan tanpa persetujuan, jadi tidak masuk lonceng. Diuji: verify lolos; logika notifikasi dijalankan dengan data kiriman Fosfat W5/W6 (2 item, urutan terbaru dulu, proyek lain tidak tampil untuk PIC Fosfat); halaman Input hasil rakitan memuat patch week. |
| 7 Des | Claude | – | **Weekly · kartu Deviasi mingguan di bawah Kurva S jadi 2 desimal** (`src/gas/weekly-devcards.js`). Deviasi, plan, aktual, dan panah perubahan kini 2 angka di belakang koma sehingga seragam dengan kartu KPI Deviasi di atasnya (Fosfat W6: kartu +0,02, sebelumnya tampil 0,0 kuning padahal KPI +0,02%). Klasifikasi warna ikut nilai 2 desimal (W6 Fosfat jadi hijau). Kata "poin" dipindah ke judul ("Deviasi mingguan (aktual − plan, poin)") supaya angka seperti −12,34 tetap muat di 8 kartu pada layar sempit. Diuji: verify lolos; fungsi baru dijalankan di halaman Weekly Fosfat produksi (W1–W6 cocok dengan KPI) dan simulasi 8 kartu angka dua digit pada jendela 1464 px tanpa teks terpotong. |
| 7 Des | Claude | – | **Presentasi Monthly Executive Review · slide Realisasi keuangan proyek bisa memilih proyek yang ditampilkan** (`src/gas/pres-proj.js`, `src/gas/runtime.js`). Tombol "Proyek: n dari m ▾" di kepala tabel membuka daftar centang (label Pengembangan/Rutin, tombol Semua). Proyek yang tidak dicentang disembunyikan; nomor urut, jumlah "x proyek" di header kelompok, baris Total Pengembangan/Total Investasi Rutin (dihitung ulang dari `financial.rows`), dan catatan narasi (`finNarr(d, keep)`) ikut pilihan; kelompok tanpa proyek terpilih ikut tersembunyi; minimal 1 proyek tetap tampil. Pilihan disimpan di localStorage `pmoPresFinHide` (per browser, tidak mengubah data/halaman biasa). `pmoExecGroups` kini memberi `data-fpid`/`data-xg` pada baris tabel keuangan. CSS presentasi mematikan klik di dalam slide (`.pp-card button{pointer-events:none}`), jadi kontrol ini dibuka khusus; input di-blur setelah dicentang supaya panah ←/→ tetap pindah slide. Diuji: verify lolos; kode dijalankan di presentasi produksi November 2026 — Dermaga A dimatikan → 3 proyek, Total Pengembangan 627.328,6 dan catatan Rp 180.879.668.646 (41,74% RKAP) cocok dengan jumlah baris; panah tetap pindah slide. |
| 7 Des | Claude | – | **Presentasi Monthly Executive Review · pemilih proyek juga di slide 3 Month Look Ahead dan Next target progress dan milestone** (`src/gas/pres-proj.js`, `src/gas/runtime.js`). Pemilih dijadikan generik (`projPick`): slide keuangan (`finPick`), look ahead (`laPick`), milestone (`msPick`); tiap slide punya pilihan sendiri di localStorage (`pmoPresFinHide`, `pmoPresLaHide`, `pmoPresMsHide`). `pmoExecGroups`/`pmoExecGroupLa` memberi `data-fpid`, `data-xg`, `data-fname` pada baris milestone, kartu proyek look ahead, header kelompok, dan baris keuangan. Header kelompok menghitung ulang "x proyek" dan tersembunyi bila kosong; nomor milestone diurut ulang; setelah perubahan memicu `resize` agar slide menyesuaikan skala. Diuji di presentasi produksi November 2026: milestone tanpa Conveyor → 3 proyek bernomor 1–3, "Proyek Pengembangan 2 proyek"; look ahead tanpa Dermaga A & CSU-3 → kelompok Rutin hilang, "3 proyek"; pilihan uji dihapus lagi; verify lolos. |
| 7 Des | Claude | – | **Pemilihan proyek slide (keuangan, 3 Month Look Ahead, milestone) dipindah ke layar "Siapkan presentasi"** (`src/gas/pres-prep.js`, `src/gas/pres-proj.js`). Menggantikan tombol di dalam slide dari dua entri sebelumnya. Saat baris salah satu slide itu dipilih, di bawah pratinjau muncul kotak "Proyek yang ditampilkan (n dari m)" berisi centang per proyek (label Pengembangan/Rutin) + "Tampilkan semua"; pratinjau langsung diperbarui; baris slide di daftar diberi label "n/m proyek" bila ada yang disembunyikan (dihitung saat layar dibuka lewat `primePick`). Saat presentasi, slide memakai pilihan itu tanpa kontrol apa pun di slide. `projPick` kini hanya menerapkan filter dan menyimpan daftar proyek di `el.__pick` (+ `data-pick`); API `pmoPresProj.pickKey/pickGet/pickSet`. Pilihan tetap per browser (localStorage `pmoPresFinHide`/`pmoPresLaHide`/`pmoPresMsHide`), tidak ikut "Simpan susunan". Catatan: tombol "Mulai presentasi" menyimpan susunan otomatis bila ada perubahan (perilaku lama). Diuji di produksi (kode disuntik ke halaman): label 4/5 & 3/4 proyek, pratinjau dan slide presentasi memakai pilihan (keuangan 3 proyek Pengembangan + total 627.328,6; milestone 3 proyek bernomor ulang), tidak ada tombol di slide; verify lolos. |
| 7 Des | Claude | – | **Weekly · kartu Galeri foto proyek** (`src/gas/weekly-gallery.js` baru, dipasang di `runtime.js`). Baris bawah halaman Weekly kini: Video minggu ini | Galeri foto, lalu HSE performance di bawahnya (urutan DOM tetap HSE, Video, Galeri; susunan visual lewat CSS `order` agar indeks slide presentasi tidak bergeser). Foto = 8 terbaru proyek terpilih dari `getGalleryIndex` + `getGalleryThumbs` (data-URI), klik membuka lightbox (‹ › Esc). Menu presentasi Weekly: slide baru "Galeri foto proyek" setelah slide Video. |
| 7 Des | Claude | – | **Highlight activities kategori EPCC dan Umum** (`src/gas/hl-category.js` baru). Input Progress: kotak Highlight jadi dua kotak (EPCC, Umum); tersimpan tetap di satu sel HIGHLIGHT_ACTIVITY, baris Umum diawali `[Umum] `, baris tanpa tag = EPCC (data lama aman, tanpa migrasi). `#highlight` disembunyikan dengan properti value yang membaca/menulis dua kotak, jadi draf, salin minggu lalu, dan validasi tetap jalan. Weekly: daftar diurutkan EPCC lalu Umum, berlabel bila ada item Umum. Executive, Portal, Sena, dan slide isu memakai teks tanpa tag (`hlPlain_`). **Galeri foto diurutkan terbaru dulu** (`GALLERY_GS_PATCHES` di `weekly-gallery.js`): foto dalam tiap bulan diurut tanggal dibuat menurun; cuplikan 40 foto/bulan kini mengambil yang terbaru. |
| 8 Des | Claude | – | **Galeri Weekly dipercepat.** (1) Perbaikan: kartu tidak mulai memuat bila `render()` halaman sudah jalan sebelum skrip galeri dimuat; kini skrip memulai sendiri dan mengambil index lebih awal. (2) Rute baru `GET /media/gal/:id?w=480|1280` (`src/routes/drive-preview.js`): thumbnail Drive dengan cache memori + disk (`GAL_CACHE_DIR`, default tmp) dan cache browser 7 hari; akun KONTRAKTOR ditolak. Kartu memakai `<img src>` ke rute itu sehingga foto dimuat paralel dan tampil satu per satu (skeleton), tidak antre di runtime kode lama. Cadangan: bila rute gagal, foto diambil lewat `getGalleryThumbs` seperti sebelumnya. |
| 8 Des | Claude | – | **Sampul & penutup presentasi Weekly per proyek** (`src/routes/pres.js`, `pres-prep.js`, `pres-extra.js`). Sebelumnya teks sampul/terima kasih satu untuk semua (`_settings`, admin saja), jadi ubahan untuk Soda Ash ikut tampil di Fosfat. Kini Weekly menyimpan di `pres_sets` kunci `settings:weekly:<proyek>` dan bisa diubah admin atau tim proyek itu (`canManageSet`); GET mengirim `canSettings`. Executive tetap memakai `_settings` (admin). Weekly tidak lagi membaca `_settings`: proyek yang belum mengisi memakai teks bawaan. |
| 8 Des | Claude | – | Perbaikan: kolom judul sampul tidak muncul untuk tim proyek karena `canSettings` dari `/api/pres/set` tidak disalin ke `cache` di `pres-extra.js` (layar Siapkan presentasi lalu jatuh ke `isAdmin`). |
| 8 Des | Claude | – | **Presentasi · Esc dari layar penuh Visual 3D tidak menutup presentasi** (patch `AccountMenu` di `visual3d.js`). Layar penuh iframe 3D bertingkat di atas layar penuh presentasi; Esc di Chrome keluar dari semua tingkat lalu `fullscreenchange` menutup presentasi. Kini bila tingkat terakhir bukan `<html>`, presentasi tetap terbuka (jendela biasa, F = layar penuh lagi). |
| 8 Des | Claude | – | **Input Progress Bulanan · tombol Hapus laporan + pengaman bulan berjalan** (`src/gas/monthly-delete.js` baru, didaftarkan di `runtime.js`; `src/lib/fx.js` `deleteCost`; `src/routes/gas.js`). Gejala: laporan November Pabrik Pupuk Fosfat tersimpan di Desember 2026 dan tidak bisa dihapus; bulan berjalan sudah terbuka sejak tanggal 1 bulan itu sendiri. (1) **Pengaman:** laporan bulan m baru dibuka tanggal 1 bulan berikutnya (Desember 2026 → 1 Januari 2027), diperiksa di server untuk semua akun termasuk Admin. Bulan terkunci yang terlanjur terisi tetap tampil (label "terkunci"), hanya bisa dilihat/dihapus. Lonceng tidak menagih bulan yang belum dibuka. `reportMonths_` tidak diubah (dipakai Document Control). (2) **Hapus laporan** (`deleteMonthlyReport`; hak akses = hak simpan): mengosongkan Plant/IDC/PM cost, link laporan + entri LAPORAN di Document Control, status/keterangan milestone, dan baris `cost_fx` (valas & Biaya lain). Status milestone bulan m dipertahankan bila laporan bulan sebelumnya ada (dipakai sebagai target), bulan m+1 bila laporannya sendiri ada. RKAP, rencana milestone, progres mingguan, dan file Drive tetap. Isi lama disimpan di `audit_log` (`monthly_delete`), penghapusan dicatat di LOG INPUT WEEKLY. (3) Ponsel: bilah Simpan/Hapus halaman ini dinaikkan di atas menu bawah (sebelumnya tertutup). (4) Proyek yang laporannya belum dibuka menampilkan tanggal bukanya dan pilihan proyek tetap bisa diganti. Diuji: verify lolos; server + PostgreSQL lokal dengan data tiruan (kesalahan dibuat ulang dengan kode lama, lalu dihapus dengan kode baru; PIC proyek lain & kontraktor ditolak; proyek lain tidak berubah; jam disimulasikan 31 Des 23.50 terkunci, 1 Jan 00.01 terbuka) dan Chromium desktop, ponsel, mode gelap. |
| 8 Des | Claude | – | **Weekly · slide & kartu "Keuangan & pencapaian proyek" tidak lagi bertumpuk** (`src/gas/weekly-fin.js`, CSS saja). Gejala: di mode presentasi kolom FS dan persen baris Plant/PM/IDC menimpa blok C. Akar: baris `.fin-row` butuh ±510px, sedangkan sejak bagian ini dua kolom, aturan responsifnya masih mengukur lebar panel, bukan kolom; halaman biasa pada lebar layar ±900–1440px ikut kena. Perbaikan: `.wfx-col` menjadi container `wfxcol`; kolom di bawah 540px menaruh bar di baris kedua; nama pos panjang (Biaya lain) dibungkus, tidak menindih bar. Aturan ponsel tidak berubah. Diuji: verify lolos; Chromium dengan data tiruan, 11 lebar halaman (360–1920px), 3 ukuran layar presentasi, dan lebar desain slide 740, 980, 1120, 1280, 1440px, dicek otomatis tidak ada teks bertumpuk atau keluar kolom (kode lama gagal pada pemeriksaan yang sama). |
| 9 Des | Claude | – | **Isu Manajemen (Tahap 1 dari konsep Proyek Persiapan, `claude/konsep-proyek-persiapan.md` §5B)** · halaman baru `?page=isu` (`src/gas/isu.html`, `isu.js`, `isu-hero.js`; banner `public/media/isu-banner.jpg`), API `src/routes/isu.js` (GET `/api/isu`, `/api/isu/:id`; POST `/:id/update`, `/:id/actions`, `/actions/:aid/delete`), migrasi `db/migrations/021-isu-harian.sql` (kolom `pres_issues.bidang`, tabel `pres_issue_updates` & `pres_issue_actions`). Isu tetap satu sumber dengan mode presentasi: `/api/pres/issues` menerima `bidang` (tidak mengubah bidang bila tidak dikirim, jadi editor presentasi lama aman). Bidang: Engineering, Procurement, Construction, Commissioning, K3, Syarat ED, Umum. Jadwal update: Tinggi tiap hari kerja, Sedang 3 hari kerja, Rendah 5 hari kerja (Asia/Jakarta, Sen–Jum). Log hanya ditambah (update / tidak ada perkembangan / koreksi); diberi nomor Week dari `EFEKTIF_DATE_START` bila proyek bukan PERSIAPAN, selain itu dikelompokkan per minggu kalender. Menu: sidebar M1 setelah Weekly Progress, menu ponsel, tile Portal Modul 1, Ctrl K. Kontraktor ditolak (halaman & API), viewer baca saja, PIC/Input hanya proyeknya. `src/lib/pep.js` mengekspor `readMonthlyProfile`. Belum: tarik ke Concern item Weekly + centang di Input + rekap per Week (tabel `pres_issue_weekly`, migrasi 022), pengingat lonceng. |
| 9 Des | Claude | – | **Isu Manajemen tahap 2** · migrasi `022-isu-weekly.sql` (`pres_issue_actions.progress`, `pres_issue_updates.act_changes`, tabel `pres_issue_weekly` & `pres_issue_weekly_snap`). (1) Rencana tindak lanjut + progres 0–100 % bisa diisi langsung di dialog Isu baru/Ubah isu; progres isu = rata-rata; 100 % = Selesai; progres tindak lanjut ikut diisi di Update harian dan tercatat di log. (2) Weekly Progress (`src/gas/isu-weekly.js`): Concern item per bidang EPCC menampilkan isu terbuka bidang itu (label Isu Manajemen) di samping concern input weekly; Mitigasi risiko menampilkan tindak lanjutnya; kotak Issue K3 menampilkan isu bidang K3; bagian baru "Rekap isu minggu ini" (#sec-isu: terbuka awal/akhir Week, baru, selesai, update vs jadwal, tabel per isu, grafik kumulatif per Week). API `GET /api/isu/weekly?project=&week=`; Week yang lewat >7 hari disalin ke `pres_issue_weekly_snap` sehingga tidak berubah. (3) Input Progress Mingguan: tiap bidang (+K3) menampilkan isu terbuka dengan centang (default tercentang), tersimpan langsung lewat `POST /api/isu/weekly/include`; mengubah centang Week yang sudah disalin membuat salinan ulang. (4) Lonceng: isu yang lewat jadwal update tampil untuk Admin/PIC proyeknya (`src/lib/isu-cache.js`, dimuat ulang tiap 10 menit & setelah simpan; bridge `__bridge.isu()`), klik membuka Isu Manajemen (`&issue=` bila satu isu). Rute `/api/isu/:id` kini hanya angka. Belum: laporan weekly PDF/Excel (weeklyprint) belum memuat isu. |
| 9 Des | Claude | – | **Proyek Persiapan · Tahap 2 Kesiapan ED** (rencana: `claude/tahapan-proyek-persiapan.md`). Halaman baru `?page=persiapan` (`src/gas/persiapan.html`, `persiapan.js`, `prep-hero.js`; banner `public/media/prep-banner.jpg`), API `src/routes/persiapan.js`, migrasi `023-persiapan.sql` (`prep_projects`, `prep_steps`, `prep_step_history`, `prep_ed_history`, kolom `pres_issues.prep_step_id`). Tidak mengubah status proyek / Google Sheets (Fondasi status Persiapan = Tahap 4). Isi: aktivasi pemantauan per proyek (Admin/PIC, template syarat: Performance Bond, APB, Asuransi + 4 sub-syarat; uang muka opsional karena hanya syarat ED di Soda Ash), syarat & sub-syarat ditambah/diubah langsung di tempat, rencana awal dikunci (Admin boleh koreksi), update mundur wajib alasan, "Belum pasti", urutan "Sesudah" (jeda rencana dipertahankan), kartu target/perkiraan ED (sementara)/cadangan (Aman ≥5, Waspada 0–4, Berisiko <0)/rencana awal/syarat terpenuhi, jalur kritis otomatis, 4 tahap proyek, batas waktu 21 hari, isu Syarat ED (dari Isu Manajemen, bisa dikaitkan ke syarat; syarat Terhambat tanpa isu diberi tanda + tautan buat isu), target ED: Admin ubah langsung, PIC usul → Admin setujui/tolak, riwayat. Isu Manajemen: isian "Syarat ED yang tertahan" + `?new=1&bidang=&step=` membuka isian isu baru. Menu M1 setelah Isu Manajemen, menu ponsel, tile Portal, Ctrl K. Kontraktor ditolak. |
| 9 Des | Claude | – | **Proyek Persiapan · Tahap 3 Pantau & Presentasi** · modul tampilan bersama `src/gas/prep-view.js` (`window.pmoPrepView`, disuntik ke AccountMenu agar tersedia juga di mode presentasi; kelas CSS berawalan `ppv-`). (A) Tab **Timeline**: Gantt rencana vs realisasi per syarat & sub-syarat, garis Hari ini, jalur kritis ditandai. (B) Tab **Agenda**: kalender bulanan (≤760px jadi daftar), kategori warna bisa diubah per proyek (`prep_projects.agenda_cats`), kegiatan manual tabel `prep_agenda` (migrasi `024-persiapan-agenda.sql`; API POST `/api/persiapan/:pid/agenda`, `/agenda/:aid/delete`, `/cats`), opsi tampilkan target tindak lanjut isu Syarat ED; kegiatan akhir pekan satu hari tampil di Jumat pada mode kalender. (C) Tombol **Perbarui posisi** (hero, hanya yang boleh ubah): lembar bawah di ponsel berisi sub-syarat terbuka dikelompokkan Lewat batas / 7 hari / Berikutnya / Belum pasti, aksi Selesai hari ini, Mulai hari ini, Ubah tanggal (alasan wajib bila mundur), Belum pasti. (D) Slide presentasi baru di *Tambah slide proyek*: `pms` Milestone, `ped` Kesiapan ED, `ptl` Timeline, `pag` Agenda 3 minggu (`pres-proj.js` memuat dari `/api/persiapan/:pid`; `PROJ_KINDS` di `routes/pres.js`); kotak centang jenis persiapan bawaan tidak tercentang. Proyek yang belum dipantau menampilkan pesan, bukan galat. Diuji: verify, API (validasi & akses), Playwright terang/gelap/sage/390px, mode presentasi, regresi halaman lain. |

**Ditunda (disimpan dulu atas keputusan pemilik, 22 Nov):** label Rev-n, CCTV opsi B, Dashboard HSE, halaman pengenalan untuk kontraktor.
**Ditunda (keputusan pemilik 1 Des 2026, ada presentasi pagi itu):** susunan presentasi Monthly per akun (Admin/viewer) & per tim proyek (PIC), Weekly tetap per proyek, sampul per halaman, "Jadikan bawaan untuk semua", cadangan otomatis `pres_sets` — konsep lengkap & keputusan di `docs/PRES-KONSEP.md`. Jangan dikerjakan sebelum pemilik meminta.
**Masih terbuka:** penegakan CSP (`CSP_MODE=enforce` di Coolify) setelah /admin/csp sepi beberapa hari.
**Selesai (dicek pemilik 28 Nov):** nilai Fosfat yang sempat tampil "Rp 0,0 M" saat uji asap 22 Nov; kini semua halaman menampilkan Rp 161,6 M (sesuai Lampiran K kontrak).

### Rincian Pembaruan Teknis 28–29 Nov 2026 (Catatan untuk Claude / Sesi Berikutnya)
1. **Master Schedule · Jadwal CPM (`legacy/Code.gs`, `legacy/MasterSchedule.html`):**
   - `MSCPM.ACT` kini 20 kolom (indeks akhir `FLOAT_FILE`, indeks array klien `a[17]`). Baris hasil impor lama hanya punya 19 kolom (`a[17]` kosong), sehingga otomatis memakai `cpm()` hasil perbaikan; revisi `MANUAL` atau mode Simulasi (`model.recalc = true`) selalu menghitung ulang `LF - EF` secara langsung. Untuk mengisi `FLOAT_FILE` dari XML pada proyek yang sudah pernah diimpor, cukup **Import XML** ulang (tidak perlu menghapus jadwal lama; pastikan "Jadikan baseline baru" tidak dicentang jika ingin menjaga baseline lama).
   - `mscSheet_()` di `legacy/Code.gs` sudah diperbaiki agar memanggil `insertColumnsAfter` *sebelum* membaca kolom ke-20 saat menambah kolom baru ke sheet lama.
   - Tampilan Gantt (`#cpStage.cp-dual`) otomatis memisahkan jalur atas (Baseline/Sebelum simulasi, `--g-bl-bg` + border `--g-bl-bd`) dan jalur bawah (Jadwal + Realisasi hijau, `--g-wbs` untuk WBS / `--g-eng` / `--g-late`). Saat mengubah tinggi baris `H` atau jalur, selalu sinkronkan `paintLinks()` (`yOff`) dan `drawPage()` / `exportDlg()` (`rh`, `PER`).
2. **OCR Server Gratis (`Dockerfile`, `src/lib/ocr.js`, `src/lib/doctext.js`, `src/routes/library.js`, `src/gas/library-v2.js`):**
   - Sebelumnya `@napi-rs/canvas` tidak tercantum di `package.json`, sehingga OCR latar di `doctext.js` selalu terlewati, dan Library & Knowledge memblokir OCR bila `ANTHROPIC_API_KEY` kosong.
   - Sekarang server memakai native C++ `tesseract-ocr` (`--oem 1 --psm 3`, fallback `--psm 11` untuk halaman minim teks/diagram) + `pdftoppm` (`poppler-utils`) dengan zero biaya API; di lingkungan dev Windows tanpa biner `tesseract`, `ocr.js` otomatis fallback ke `tesseract.js` jika modul terpasang.
   - Di browser (`src/gas/library-v2.js`), `preprocessScanCanvas()` melakukan pemerataan bayangan per blok sebelum unggah PNG ke `/api/library/ocr-page`. Endpoint `POST /api/library/ocr-page` dan `/api/library/toc-ai` menerima `engine: 'free' | 'ai'`.
   - **Catatan lingkungan uji lokal Windows:** biner `tesseract`/`pdftoppm` dan `node_modules` penuh (`pg`, `@tesseract.js-data`) hanya aktif di container Docker Coolify; validasi lokal memakai `node --check` dan unit test JS di atas skrip klien/helper. Pastikan setiap perubahan pada `Dockerfile` diikuti rebuild penuh di Coolify.

---

## 7. Preferensi kerja pemilik
- Balas dalam **Bahasa Indonesia**. Jangan memanggil "Bapak".
- Pemilik **awam pemrograman**. Beri langkah klik demi klik (GitHub Desktop, Coolify), singkat dan jelas.
- **Tunjukkan konsep dulu** sebelum perubahan besar, lalu kerjakan bertahap. Sertakan screenshot atau pratinjau bila memungkinkan.
- Setelah perubahan selalu sebutkan:
  - file apa yang berubah;
  - Summary commit yang disarankan;
  - langkah **Commit → Push origin → Redeploy**;
  - apa yang perlu dicek di browser.
- Setiap pembaruan (termasuk yang dikerjakan pemilik lewat Antigravity) **dicatat di tabel Riwayat perubahan** di akhir bagian 6.
- Tampilan harus tetap **sama dengan versi Apps Script** kecuali diminta berbeda.
