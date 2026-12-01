# Konsep Menu Project Execution Plan (PEP) · R8

Status: **KONSEP FINAL — Disetujui Pemilik (29 Nov 2026, diselaraskan Claude + Antigravity), siap masuk Tahap 1.**
Dokumen ini pasangan `docs/HANDOVER.md`; aturan arsitektur di HANDOVER §3–§4 tetap berlaku dan menang bila bertentangan.
Salinan acuan awal Claude juga ada di Project claude.ai "PMO Dashboard" → `claude/konsep-pep.md`.

---

## 1. Ide dasar

- PEP adalah **dokumen hidup per proyek** dengan **15 bab**, mengikuti 15 komponen wajib PEP.
- Setiap bab punya tiga lapis:

| Lapis | Isi | Sumber |
|---|---|---|
| **Ketentuan** | Teks prosedur/aturan | Lampiran kontrak proyek (hasil OCR, lewat `doc_text`) + teks yang dirapikan PIC |
| **Data rencana** | Angka & daftar rencana | Dashboard (baseline, kontrak, jadwal), **dibekukan** saat PEP disahkan |
| **Pemantauan** | Rencana vs posisi minggu terakhir + peringatan | Dashboard (data hidup), dihitung saat dibuka |

- Setiap revisi menyimpan "foto" (snapshot) datanya: Rev 0, lalu Rev berikutnya saat ada Change Order, addendum, atau rebaseline.
- Keluaran: halaman PEP, **mode presentasi khusus PEP** (§7), dan PDF 15 bab.

---

## 2. Aturan arsitektur yang dipatuhi (selaras HANDOVER)

1. **Data baru hanya di tabel Postgres terpisah berprefiks `pep_`** (migrasi `db/migrations/018-pep.sql`).
   - Tidak ada sheet baru di `gas_sheets`, dan tidak ada kolom baru di sheet lama.
   - Alasan: sinkron/impor adalah penggantian total data spreadsheet (HANDOVER §4 no. 8, sinkron 15 menit di mode Baca/Uji). Data PEP harus aman walau mode berubah atau impor ulang. Pola yang sama sudah dipakai `project_groups`, `contract_fx`, `doc_meta`, `ktr_weekly`.
2. **Data dashboard hanya dibaca, tidak ditulis.** Baseline EPCC, DATA BULANAN, Master Schedule, dan input mingguan dibaca dari store/runtime yang ada, lewat fungsi baca yang sudah dipakai Weekly/Executive. PEP tidak memanggil fungsi simpan legacy.
3. **Pakai tabel yang sudah ada, jangan duplikasi:**
   - nilai kontrak & mata uang → `contract_fx` (+ `fx_rates`);
   - FS/biaya → `fs_fx`, `cost_fx`;
   - kelompok proyek → `project_groups`;
   - lampiran kontrak → Document Control kategori **KONTRAK** ("Kontrak & lampiran") + teks OCR di `doc_text`;
   - MoM & tindak lanjut → `doc_meta`, `doc_actions`;
   - susunan presentasi → `pres_sets` (key baru `pep:<PROJECT_ID>`);
   - K3 mingguan → `ktr_weekly.hse` / data HSE yang ada.
4. **CSS: semua class baru berprefiks `pep-`** (sudah dicek: belum dipakai di `src/`, `legacy/`, `views/`). Jangan pakai class pendek seperti `.dev`, `.st`, `.ok` (HANDOVER §4 no. 2). Warna lewat variabel tema yang sudah ada (`nav-theme.js`), supaya tema terang/gelap ikut.
5. **Tanpa mengedit `legacy/`.** Halaman baru mengikuti pola `visual3d`:
   - templat virtual `src/gas/pep.html`;
   - `src/gas/pep.js` dengan `GS_PATCHES` untuk `?page=pep` dan `HTML_PATCHES` untuk tombol/menu, dengan `find` unik (cek `gas_patch_miss` setelah deploy);
   - API di `src/routes/pep.js`, logika di `src/lib/pep.js`.
6. **OCR gratis yang sudah ada dipakai ulang.**
   - Lampiran kontrak diunggah ke Document Control kategori KONTRAK.
   - `src/lib/doctext.js` mengindeksnya ke `doc_text` dengan `src/lib/ocr.js` (Tesseract native ind+eng + pdftoppm).
   - PEP membaca `doc_text.content`, tidak menjalankan OCR sendiri dan tidak memakai API berbayar.
   - Ekstraksi parameter (batas hari, %, nilai) memakai pola teks (regex) gratis. Sena hanya opsional ("Usulkan dari kontrak"), dan hasilnya selalu dikonfirmasi PIC.
7. **Presentasi memakai engine yang ada:** `pmoPresent.open({page, sub, build})` (AccountMenu), `pres-prep.js` (layar Siapkan presentasi), `pres-motion.js` (animasi), `pres-extra.js` (sampul/penutup, pustaka PDF). Lihat §7.
8. **Akses lewat `src/lib/access.js`**, sesuai keputusan pemilik (§10). Bila kontraktor boleh membaca, tambahkan `'pep'` ke `KONTRAKTOR_PAGES` di `src/routes/gas.js` dan batasi ke proyeknya (pola `ktr-access.js`).
9. Format angka Indonesia; keuangan dalam **juta rupiah** (HANDOVER §4 no. 10). Nama proyek lewat `pmoProjName()`.
10. Setiap file JS baru: `node --check`. Setiap perubahan dicatat di tabel **Riwayat perubahan** HANDOVER.

---

## 3. Sumber: lampiran kontrak Proyek Pupuk Fosfat

Kontrak PT Petrokimia Gresik – PT Nindya Karya, Job No. 109-Non RKAP-2025, dokumen tertanggal 23/10/2026. Berkas PDF hasil scan ada di laptop pemilik: `Downloads\OneDrive_3_28-11-2026`.

| Lampiran | Isi | Dipakai di bab |
|---|---|---|
| B | Bagan organisasi proyek (korporat kontraktor) | 5 |
| C | Bagan organisasi lokasi: SVP → Manajer Proyek → HSSE, QA/QC, Engineering, Project Control, Konstruksi, Procurement, Keuangan + supervisor | 5 |
| E | Personil start-up (kontraktor ↔ pemilik) | 5, 15 |
| G | Asuransi | 3, 15 |
| J | Barang/jasa yang dipasok: kode item, volume, pemasok/negara asal, % TKDN | 1, 8, 14 |
| K | Jadwal pembayaran & milestone 24 bulan | 2, 3 |
| L | Pengujian & commissioning: MC → Pre-Com → Com → Start-up → Performance Test, kriteria penerimaan, punch list | 2, 9, 15 |
| M | Jaminan kinerja: performance test | 2, 15 |
| N | Jaminan uang muka, pelaksanaan, TKDN, pemeliharaan | 3, 8, 15 |
| O | Persyaratan lingkungan & K3 | 5, 10 |
| P | Lingkup penyedia & jasa oleh pemilik | 11 |
| Q | Prosedur Manajemen Proyek: penomoran dokumen, koordinasi & pelaporan, korespondensi, perhitungan progres, review & approval, invoicing, change order | 1, 4, 6, 12, 13, 14 |

Belum ada di folder: **A, D, F, H, I**. Lampiran H dirujuk sebagai dasar tarif perubahan.

---

## 4. Lima belas bab: isi, sumber, dan pemeriksaan otomatis

| No | Bab | Ketentuan (lampiran) | Data dari dashboard | Pemeriksaan otomatis |
|---|---|---|---|---|
| 1 | WBS | Q-Perhitungan Progres: disiplin → fasilitas → kategori → jenis pekerjaan; kode lokasi 0200 Raw Material, 0300 Granulasi & Bagging. J: kode item CIV-/PIPE-/ELEC-/INST-/MECH- | Baseline EPCC (level 1–4), `MS_WBS` | Item baseline tanpa kode WBS/area |
| 2 | Jadwal proyek | K: milestone bulanan Nov 2026–Okt 2028 + rencana kumulatif %. L: urutan uji. M: prosedur PT diajukan H-6 bulan, disetujui H-30 hari | Jadwal CPM (kritis, float), kurva S, forecast | Kurva baseline dashboard vs kurva K; milestone bulan berjalan belum tercapai |
| 3 | Biaya & anggaran | K: nilai Rp 161,6 M; UM 20% (Rp 32,32 M) diamortisasi proporsional; PPh 2,65%; bersih Rp 125,0 M. Q-Invoicing: tagihan progres bulanan; kelengkapan SPB, invoice, kwitansi bermeterai, BAHPB, BAPP, SKF; bayar ≤ 30 hari setelah lengkap. N: jaminan. G: asuransi | `contract_fx`, DATA BULANAN, `cost_fx`, BA termin, Jaminan/Asuransi di Document Control | Bayar vs rencana K; tagihan > 30 hari; jaminan/polis habis ≤ 30 hari |
| 4 | Pengukuran progres | Q: **E 10 · P 43 · C 40 · Com 7**; bobot disiplin (tabel di §5); tahapan Eng IFR 40 / IFA 40 / IFC 20, requisition 100; Proc impor Manufacturing 20 / FAT 20 / FOB 30 / On site & sertifikat 30, lokal Manufacturing 20 / On site 80; Cons 95 + 5 dokumentasi; Com 95 + 5 dokumentasi akhir; perhitungan progres paling lambat Jumat minggu terakhir | Bobot bidang, profil tahap per disiplin, input mingguan | **Bobot dashboard vs bobot kontrak** (per bidang, disiplin, tahap) |
| 5 | Tim pelaksana | B, C, E; O: minimal 2 Safety Officer, 2 Safety Man, 1 Ahli K3 Konstruksi, 1 Teknisi K3 Spesialis, tim medis | Akun PIC/kontraktor | Posisi TBA; personel K3 di bawah minimal |
| 6 | Review & approval dokumen | Q: kategori A/R/I + daftar item; komentar ≤ 7 hari kalender; bila lewat, notifikasi 3 hari lalu dianggap disetujui; status Approved / Approved as noted / Rejected / Further clarification; IFC/IFP | Tahap dokumen Engineering (IFR/IFA/IFC) + tanggal | Hitung mundur 7 + 3 hari per dokumen; dokumen A dikerjakan sebelum approved |
| 7 | Manajemen risiko | Tidak ada di lampiran. Sumber risiko kontrak: jaminan TKDN, tie-in pabrik eksisting (P), PT 1.000 ton/hari selama 3 hari, pembayaran terikat milestone | Isu manajemen, concern mingguan | Usulan risiko dari peringatan bab lain (PIC menerima/menolak) |
| 8 | Pengadaan & vendor | J: daftar barang (mayoritas lokal, TKDN 100%); N: jaminan TKDN 5% | Item Procurement, long-lead, pengiriman | Capaian TKDN vs komitmen; item impor di tahap FAT/FOB |
| 9 | Manajemen mutu | Q-Koordinasi: hasil inspeksi berlaku setelah disetujui pemilik. L: kriteria penerimaan, punch list kategori A ditutup sebelum MC, test record | Document Control (QP/ITP) | Punch A terbuka menjelang MC |
| 10 | K3 & lingkungan | O: SHE Plan, JSA/HIRADC, HAZOP/HAZID, PSSR, P2K3 disahkan Disnaker, RAB K3, medis + Daily Check Up, APD, batas usia 18–56/65, sertifikasi pekerjaan risiko tinggi, BPJS, toolbox harian, laporan lingkungan ≥ 1×/semester. **Acuan HSE Plan** (rencana Antigravity) dipakai bila sudah ada | Data K3 mingguan (`ktr_weekly.hse`) | Checklist kepatuhan; laporan lingkungan semester |
| 11 | Interface & koordinasi | P: pemilik menyediakan lokasi kantor/laydown (as is), bahan baku SP-36, listrik, air, natural gas, steam, instrument/plant air untuk uji; kontraktor wajib memberi tahu agar operasi pabrik eksisting tidak terganggu. Q: kick-off meeting, garis komunikasi | – | Interface register diisi awal dari daftar P |
| 12 | Pelaporan | Q: laporan mingguan & bulanan (1 asli + 3 salinan); bulanan paling lambat tanggal 5; isi baku (umum, status E/P/C/Com/PM, milestone, aktivitas bulan depan, invoice, analisa & tindakan, foto, kurva S per bidang, safety record, change log). Rapat harian/mingguan/manajemen ± 3 bulanan; MoM ≤ 3 hari kerja | Modul 5 laporan, MoM (`doc_meta`, `doc_actions`) | Laporan lewat tanggal 5; MoM > 3 hari kerja; action item terbuka |
| 13 | Dokumentasi & data | Q: format nomor dokumen G-87-44-…, kode pabrik/lokasi, nomor equipment & pipa; korespondensi L/X/T/M + kode pengirim/penerima + seri; nomor risalah RR | Document Control, Library | Validasi format nomor saat unggah |
| 14 | Change management | Q: dari pemilik CN → CP ≤ 14 hk → evaluasi → CO ≤ 7 hk; dari kontraktor CN disetujui ≤ 7 hk → CP ≤ 7 hk → evaluasi ≤ 7 hk → CO ≤ 7 hk; otorisasi ≤ 7 hk; tidak boleh dikerjakan sebelum CO sah; dibayar terpisah tanpa UM; harga satuan J/H; Change Log + Change Summary bulanan | Riwayat addendum, rebaseline, revisi jadwal | Batas waktu tiap tahap; CO disetujui → buka draf Rev PEP berikutnya |
| 15 | Handover & close-out | L, M: PT ≥ 1.000 ton/hari selama 3 hari berturut-turut, kualitas SP-36; biaya uji kontraktor, operator pemilik. N: PHO → jaminan pemeliharaan ≤ 14 hari → masa pemeliharaan → FHO. BAHPB/BAPP | Penutupan proyek 3 tahap, baseline commissioning | PHO/FHO vs masa berlaku jaminan; prosedur PT sudah diajukan H-6 bulan |

---

## 5. Data kontrak Fosfat yang sudah diverifikasi

**Bobot progres** (Lampiran Q, Appendix 1–4; dibaca langsung dari gambar halaman):

| Disiplin | Engineering | Procurement | Construction |
|---|---|---|---|
| Mechanical | 5,204% | 24,591% | 22,875% |
| Civil | 2,580% | 11,093% | 10,319% |
| Electrical | 1,069% | 4,596% | 4,275% |
| Instrument | 0,633% | 2,721% | 2,531% |
| Process | 0,515% | 0,000% | 0,000% |
| **Total** | **10%** | **43%** | **40%** |

Commissioning 7% (95 + 5 dokumentasi akhir). Totalnya 100%.

**Lampiran K**:
- 24 baris bulanan;
- total kenaikan = 100%;
- nilai tiap bulan = % × Rp 161,6 M;
- total PPh = Rp 4,2824 M;
- total bersih = Rp 124,9976 M.

Semua sudah dihitung ulang dan konsisten.

**Jaminan** (Lampiran N). Nilai jaminan naik bila biaya pekerjaan bertambah, dan masa berlakunya ikut diperpanjang bila waktu kontrak diperpanjang.

| Jaminan | Nilai | Berlaku |
|---|---|---|
| Pelaksanaan | 5% biaya pekerjaan | Effective Date s.d. 50 hari setelah PHO |
| TKDN | 5% | s.d. 50 hari setelah PHO; diperpanjang bila verifikasi TKDN belum selesai |
| Uang Muka | = nilai UM | s.d. 50 hari setelah PHO; berkurang lewat amortisasi |
| Pemeliharaan | = nilai Jaminan Pelaksanaan | Diserahkan ≤ 14 hari setelah PHO, s.d. 14 hari setelah masa pemeliharaan; perpanjangan ≤ 30 hari sebelum habis bila perbaikan belum selesai |

**Asuransi** (Lampiran G). Semua polis menyebut pemilik sebagai tertanggung tanpa hak subrogasi.
- CAR/EAR: nilai penuh s.d. PHO;
- TPL: s.d. masa garansi;
- Cargo all risk ICC A: s.d. FHO;
- Peralatan kontraktor: s.d. FHO.

---

## 6. Rancangan teknis

### 6.1 Berkas baru
| Berkas | Isi |
|---|---|
| `db/migrations/018-pep.sql` | Tabel `pep_*` (§6.2) |
| `src/lib/pep.js` | Rakit bab dari data dashboard + tabel `pep_*`, pemeriksaan otomatis, snapshot revisi, ekstraksi parameter dari `doc_text` (regex) |
| `src/routes/pep.js` | API (§6.3) |
| `src/gas/pep.html` | Templat halaman `?page=pep` (berkas virtual, pola `visual3d.html`) |
| `src/gas/pep.js` | `GS_PATCHES` (routing `?page=pep`) + `HTML_PATCHES` (menu/tombol) + `PEP_PRES_JS` (slide presentasi) |
| `src/server.js`, `src/gas/runtime.js`, `src/lib/access.js`, `src/routes/pres.js` | Daftarkan route & patch; aturan akses; `canManageSet` menerima key `pep:<PID>` |

### 6.2 Tabel baru (`018-pep.sql`)
| Tabel | Kolom utama |
|---|---|
| `pep_docs` | `project_id`, `rev` (0,1,2…), `status` (DRAF/DIAJUKAN/DISAHKAN/DIGANTI), `alasan` (awal/CO/addendum/rebaseline), `snapshot jsonb` (data rencana beku 15 bab), `submitted_by/at`, `approved_by/at`, `signed_file_id` (opsional, PDF bertanda tangan) |
| `pep_bab` | `project_id`, `rev`, `bab` (1–15), `ketentuan text` (teks rapi), `sumber jsonb` (doc_id lampiran + halaman), `catatan`, `lengkap boolean`, `updated_by/at` |
| `pep_kontrak` | `project_id` PK, `data jsonb`. Isinya: % UM, PPh %, metode bayar (bulanan progres / termin), % jaminan per jenis, hari review (7) + notifikasi (3), batas CN/CP/CO (hari kerja), tanggal batas laporan bulanan (5), hari cut-off progres, MoM (3 hk), kriteria PT, masa pemeliharaan, `source` per field (lampiran/halaman) |
| `pep_termin` | `project_id`, `no` (bulan ke-), `bulan` (YYYY-MM), `pct_cum`, `pct`, `nilai`, `um_potong`, `pph`, `bersih`, `milestone text`, `catatan` |
| `pep_bobot` | `project_id`, `bidang` (E/P/C/COM), `disiplin`, `tahap`, `bobot numeric`, `sumber` |
| `pep_register` | `id`, `project_id`, `jenis` (RISIKO/INTERFACE/CHANGE/PUNCH/K3), `no`, `judul`, `data jsonb` (field per jenis, misal CHANGE: asal, CN/CP/CO tanggal, dampak biaya/hari, status), `status`, `pic`, `due`, `created_by/at`, `updated_by/at` |

Nilai kontrak **tidak** disimpan ulang; dibaca dari `contract_fx`.

### 6.3 API (`src/routes/pep.js`, pola `wrap` + `requireUser` + `legacyUser` seperti `weekly-upload.js`)
| Endpoint | Fungsi |
|---|---|
| `GET /api/pep?projectId=&rev=` | Seluruh bab: ketentuan + data rencana (snapshot bila DISAHKAN) + pemantauan & peringatan |
| `PUT /api/pep/bab` | Simpan ketentuan/catatan bab (Admin, PIC proyeknya) |
| `GET/PUT /api/pep/kontrak` | Parameter kontrak |
| `POST /api/pep/kontrak/usul` | Usulan parameter dari `doc_text` lampiran KONTRAK (regex gratis; `engine:'ai'` opsional lewat Sena) |
| `POST /api/pep/termin/impor` | Impor jadwal bayar (tempel tabel / unggah .xlsx, `xlsx` sudah ada) |
| `POST /api/pep/bobot/impor` | Impor bobot kontrak |
| `GET/POST/PUT /api/pep/register` | Register risiko/interface/change/punch/K3 |
| `POST /api/pep/ajukan`, `POST /api/pep/sahkan`, `POST /api/pep/revisi` | Alur revisi & pengesahan; `sahkan` membekukan snapshot |

### 6.4 Halaman `?page=pep`
- **Unified Hero Banner** (`.ex-hero-hdr`, mengikuti halaman PMO terbaru agar konsisten di 4 tema: Biru, Sage, Mocha, Gelap) berisi:
  - pemilih proyek + status revisi (`Rev 0 DRAF` / `DISAHKAN`);
  - indikator kelengkapan (mis. `"13 dari 15 bab"`) & jumlah peringatan otomatis;
  - tombol **Presentasi**, **Unduh PDF**, dan **Ajukan / Sahkan**.
- **Tampilan pembuka (`Ringkasan & Kesiapan`):** grid **Control Tower 15 kartu** (`01`–`15`) dengan status kelengkapan, ringkasan angka kunci, PIC, dan badge sumber data (`Dashboard` / `Lampiran` / `HSE Plan`). Klik kartu langsung membuka bab terkait.
- **Daftar isi 15 bab di kiri** dikelompokkan menjadi **5 klaster logis** (*Baseline 1–4*, *Organisasi & Dokumen 5–6, 13*, *Risiko/Vendor/Mutu/HSE 7–10*, *Interface & Pelaporan 11–12*, *Perubahan & Close-Out 14–15*). Panel ciut di HP mengikuti layout satu tangan.
- Isi tiap bab (3 lapis):
  - kotak **Ketentuan**, dengan tautan *"lihat di lampiran"* yang membuka halaman PDF di Document Control;
  - **Data rencana** berupa tabel/kurva (termasuk slot acuan **HSE Plan awal proyek** + checklist Lampiran O di Bab 10 pada `pep_register` jenis `K3`, dan matriks risiko **5×5** di Bab 7);
  - **Pemantauan**, dengan chip status `pep-ok`, `pep-warn`, `pep-bad` (di Bab 4 menampilkan perbandingan bobot kontrak vs dashboard berdampingan + peringatan selisih).
- PDF dibuat dari print CSS `@media print` berprefiks `pep-`, A4, urutan bab 1–15. Tanpa pustaka baru.

> **Catatan teknis unggah PDF scan (`OneDrive_3_28-11-2026`):** `Lampiran Q` (76,6 MB, 73 hal), `Lampiran O` (32,8 MB), dan `Lampiran J` (26,9 MB) melebihi batas unggah `DOC.FILE_MAX` (`25 MB`) dan batas indeks `doctext.js` (`20 MB`, maks `45 MB`). Saat mengunggah ke Document Control kategori `KONTRAK`, pecah per prosedur atau kompres menjadi `< 20 MB` agar seluruh halaman terindeks ke `doc_text`.

---

## 7. Mode presentasi khusus PEP

- **Engine:** `pmoPresent.open({ page:'pep', sub:<nama proyek>, build })`. Setiap bab dirender menjadi satu atau beberapa slide `{title, node}`, sama seperti Executive/Weekly.
- **Siapkan presentasi:** `pres-prep.js` dipakai apa adanya, ditambah **3 Preset Pilihan Cepat**:
  1. **Executive Summary** (±7–8 slide kunci untuk Direksi/Komite);
  2. **Kick-Off / Alignment** (12 slide bawaan di bawah);
  3. **Full 15 Komponen** (1 slide per bab `01`–`15` untuk audit / *gate review*).
  Susunan disimpan di `pres_sets` dengan key **`pep:<PROJECT_ID>`** (memperluas `KEY_RE`, `normKey`, `keyProjectId`, `canManageSet`, dan `b.layout` di `src/routes/pres.js`, pola key `weekly:`).
- **Sampul & penutup:** dari `pres-extra.js`, latar foto Galeri proyek.
- **Animasi & navigasi:** `pres-motion.js` otomatis untuk angka, kurva, dan bar, ditambah **bar lompat cepat bab `01–15`** saat mode fullscreen untuk sesi tanya-jawab.
- **Slide bawaan PEP** (bisa disembunyikan atau diurutkan):
  1. Ringkasan proyek & status PEP (revisi, kelengkapan, peringatan).
  2. Organisasi (bab 5).
  3. WBS & bobot kontrak vs dashboard (bab 1, 4).
  4. Jadwal: kurva K vs baseline vs aktual + milestone (bab 2).
  5. Pembayaran: tabel termin & realisasi (bab 3).
  6. Jaminan & asuransi: garis waktu masa berlaku (bab 3, 15).
  7. Pengadaan & TKDN (bab 8).
  8. Review dokumen & change (bab 6, 14): hitung mundur.
  9. Risiko & interface (bab 7, 11).
  10. K3 & mutu (bab 9, 10).
  11. Pelaporan & dokumentasi (bab 12, 13).
  12. Handover & close-out (bab 15).
- Slide PDF lampiran kontrak bisa ditambahkan lewat **Pustaka PDF** yang sudah ada. Contohnya halaman Lampiran K yang ditandatangani.
- Slide yang dirakit dari data selalu dibaca saat ditampilkan, seperti `pres-proj.js`. Untuk PEP yang DISAHKAN, data rencana diambil dari snapshot.

---

## 8. Alur kerja pengguna

1. PIC mengunggah lampiran kontrak ke **Document Control → Kontrak & lampiran**. OCR berjalan otomatis ke `doc_text`.
2. Buka **PEP** proyek. Sistem menampilkan Rev 0 draf: bab otomatis sudah terisi dari dashboard.
3. **Data Kontrak** diisi:
   - klik "Usulkan dari lampiran";
   - periksa nilai yang diusulkan;
   - simpan.
   - Termin (Lampiran K) dan bobot (Lampiran Q) diimpor.
4. Lengkapi bab manual dan register (risiko, interface).
5. **Ajukan**, lalu Admin **Sahkan**. Data rencana dibekukan menjadi Rev 0.
6. Saat ada CO, addendum, atau rebaseline, sistem membuka draf Rev berikutnya. Rev lama tetap bisa dilihat dan dibandingkan.

---

## 9. Tahapan pengerjaan

1. **Tahap 1:**
   - migrasi `018-pep.sql`;
   - halaman `?page=pep` dengan 15 bab;
   - Data Kontrak + usulan dari `doc_text`;
   - impor termin K & bobot Q;
   - bab 1–4, 8, 10, 12, 13;
   - pemeriksaan bobot & kurva;
   - PDF.
2. **Tahap 2:**
   - register CHANGE (CN/CP/CO + batas waktu), INTERFACE (awal dari P), RISIKO;
   - hitung mundur review dokumen 7 + 3 hari;
   - bab 5 organisasi;
   - **mode presentasi PEP**.
3. **Tahap 3:**
   - pengajuan & pengesahan + snapshot revisi;
   - PUNCH (kategori A–C);
   - checklist handover PHO/FHO & jaminan;
   - checklist K3 Lampiran O / acuan HSE Plan;
   - narasi bab oleh Sena (opsional).

---

## 10. Keputusan final pemilik (disetujui 29 Nov 2026)

1. **Letak menu:** di **M1 — Dashboard Proyek** (setelah `Master Schedule`) + badge status PEP di kartu proyek `Portal`, supaya `Viewer`/Direksi tetap dapat mengakses PEP (karena `Viewer` tidak punya akses ke M3 `EPCC Control`).
2. **Akses per role:** **Admin dan PIC proyek** dapat mengedit dan mengajukan; **Admin** mengesahkan (`DISAHKAN`); **Input**, **Viewer/Direksi**, dan **Kontraktor** hanya membaca versi yang sudah `DISAHKAN` (Kontraktor dibatasi hanya untuk proyeknya sendiri).
3. **Pengesahan:** **keduanya didukung** — disahkan langsung di dashboard (membekukan `snapshot jsonb` Rev-n), sekaligus menyediakan kolom opsional unggah PDF bertanda tangan (`signed_file_id`).
4. **Skala risiko (Bab 7):** menggunakan **Matriks 5×5** (*Likelihood 1–5 × Impact 1–5* → Rendah / Sedang / Tinggi / Ekstrem) sesuai standar ERM korporat.
5. **Selisih bobot dashboard vs Lampiran Q (Bab 4):** tampilkan **perbandingan berdampingan + peringatan selisih** di Bab 4 PEP tanpa memaksa perubahan rumus sheet lama yang sedang berjalan.
6. **Lampiran A, D, F, H, I:** disediakan slot opsional di daftar lampiran PEP (Lampiran H dicatat sebagai rujukan tarif Change Order bila tersedia).
7. **Acuan HSE Plan (Bab 10):** disimpan di `pep_register` jenis `K3` + slot tautan dokumen **HSE Plan awal proyek** di Document Control (selaras dengan status Dashboard HSE yang ditunda).

---

## 11. Catatan untuk sesi berikutnya (Claude / Antigravity)

- Migrasi berikutnya `018`. Cek dulu folder `db/migrations` di laptop supaya nomor tidak bentrok dengan pekerjaan Antigravity.
- Prefiks CSS `pep-` dan nama global `window.pmoPep` dicadangkan untuk modul ini.
- Jangan menulis apa pun ke `gas_sheets` dari modul PEP.
- Sebelum Tahap 1, cocokkan nama sheet/kolom yang dibaca (DATA BULANAN, baseline EPCC/ENG/PROC/CONS/COM, Master Schedule `MS_*`, Document Control `DOC_REGISTER`) dengan kode saat itu.
- Lampiran kontrak adalah PDF hasil scan. Uji ekstraksi parameter dengan Fosfat (Lampiran K, Q) setelah lampiran diunggah ke Document Control dan `doc_text` berstatus selesai.

## 12. Bab 1 · WBS lengkap dari baseline EPCC (konsep, 30 Nov 2026)

Bab 1 menampilkan WBS 7 level seperti WBS kontraktor Tangki Asam Sulfat (Nindya Karya, A3), tetapi **dirakit otomatis dari baseline EPCC yang sudah diinput**, tanpa input ulang. Referensi format: PDF WBS Tangki SA, baseline Tangki SA (ENG/PROC/CONS/COM xlsx), dan sheet "Rekap WBS" Fosfat.

### 12.1 Keputusan pemilik (30 Nov 2026)

1. Langkah Engineering **IFR 40 / Client Approval 30 / IFC 30**, mengikuti PDF. Pola P1 di baseline Engineering Tangki SA (IFR30/IFA40/IFC30) salah input dan perlu direvisi lewat revisi baseline (Rev 2, sheet PARAMETER), karena pola ini juga dipakai menghitung progres Engineering.
2. Level 4 (Area) Engineering **diisi otomatis "General"**, seperti PDF Tangki (A'.1.1.1).
3. Kode **numerik** (mis. `3.1.2.1`), memakai kode baseline apa adanya.
4. **Bobot saja**: kolom Weight Factor per level (bobot absolut), tanpa kolom nilai Rp.

### 12.2 Struktur level

| Level | Isi | Sumber |
|---|---|---|
| L1 | Proyek | master proyek |
| L2 | Fase: 1 Engineering, 2 Procurement, 3 Construction, 4 Commissioning | bobot fase kontrak (`pep_bobot`) |
| L3 | Disiplin | grup level 2 baseline P/C/Com; Engineering dari `PAKET_WBS` |
| L4 | Area / fasilitas | grup level 3 baseline; Engineering otomatis "General" (`x.y.1`) |
| L5 | Kategori pekerjaan | grup level 4 baseline; Engineering dari `PAKET_WBS` (mis. "Drawing") |
| L6 | Item pekerjaan | baris ITEM (`EPC_ITEM`); Engineering = dokumen `ENG_BASELINE` |
| L7 | Langkah kerja (%) | Eng 40/30/30; Proc sesuai profil (On Site 100 bila tunggal); Cons Persiapan 10 / Fabrikasi 40 / Instalasi 40 / Finishing 10; Com Pre-Com/Com/PT |

- **Level fleksibel:** level yang tidak ada dilewati dan item menempel ke induk terdekat (di Tangki SA: 204 item Proc, 398 Cons, 22 Com langsung di bawah area tanpa L5).
- **Bobot Engineering:** bobot dokumen relatif (total 100) × bobot fase Engineering kontrak.
- **Bobot P/C/Com:** sudah absolut di baseline (total = bobot fase); bobot grup = jumlah anaknya.

### 12.3 Sumber nama grup (diperbarui saat implementasi)

`EPC_ITEM` hanya menyimpan grup induk langsung, tetapi daftar grup lengkap (kode, nama, level, bobot, posisi) **sudah tersimpan** di `EPC_REVISI.PARAMETER_JSON.groups` setiap kali baseline diunggah. WBS memakai data itu, jadi **tidak perlu tabel baru**. Baseline lama yang tidak menyimpan daftar grup disusun dari DISIPLIN + GRUP item, dengan pesan agar baseline diunggah ulang dari template.

### 12.4 Pemeriksaan otomatis

- Total semua fase = 100%; bobot fase = bobot kontrak (`pep_bobot`).
- Setiap grup = jumlah anaknya (toleransi 0,001).
- Langkah L7 tiap item = 100%.
- Pola langkah baseline dibandingkan dengan WBS; peringatan bila beda (contoh: Engineering P1 30/40/30 ≠ 40/30/30).
- Item tanpa induk atau kode ganda.

### 12.5 Tampilan dan ekspor

- **Tampilan:** pohon yang bisa dilipat L2–L7 (default terbuka sampai L5), kolom Kode · Uraian · Weight Factor L1–L7 · %Langkah, pencarian, filter fase.
- **Excel:** tata letak kontraktor/Fosfat (No, Uraian, Bobot, Weight Factor 1–7, Code/Description L1–L7, %langkah), grup ditebalkan per level, satu sheet per fase + sheet Rekap.
- **PDF:** A3 landscape, header proyek + nomor revisi PEP, memakai engine cetak PEP yang ada.
- Saat PEP disahkan, WBS dibekukan di snapshot revisi PEP (perubahan baseline berikutnya tidak mengubah PEP yang sudah sah).

### 12.6 Implementasi (30 Nov 2026)

- `src/lib/pep-wbs.js`: `buildWbs(book, pid, {name, phaseW})` merakit pohon dari revisi baseline aktif (`ENG_PENGATURAN`/`EPC_PENGATURAN`), `toXlsx()` untuk ekspor.
- Langkah L7 mengikuti parameter baseline aktif: pola Engineering (`ENG_REVISI.PARAMETER_JSON.pola`), milestone Procurement LN/LK (skema 3+1 atau 4+2), profil tahap Construction (seragam atau per disiplin), tahap Commissioning UJI/DOK. Pola P1 Engineering yang tidak 40/30/30 diberi peringatan.
- Bobot fase: `pep_bobot` (Lampiran Q), cadangan bobot weekly.
- `src/lib/pep.js`: `getWbs`, `getWbsXlsx`; `sahkan` menyimpan `snapshot.wbs`, sehingga PEP yang sudah sah menampilkan WBS beku.
- API: `GET /api/pep/wbs?projectId=&rev=`, `GET /api/pep/wbs.xlsx?projectId=&rev=`.
- UI `src/gas/pep.html` Bab 1 (prefiks CSS `pep-wbs-`): pohon L2–L7 bisa dilipat, cari, filter fase, kedalaman, tombol Unduh Excel dan Cetak PDF (A3 landscape, jendela cetak terpisah).
- Tanpa migrasi baru.

## 13. Mode Rencana vs Mode Pemantauan (konsep, 30 Nov 2026)

PEP adalah dokumen **rencana**. Selama status **DRAF/DIAJUKAN**, semua bab tampil dalam **Mode Rencana**: hanya baseline, kontrak, dan rencana, tanpa realisasi, deviasi, atau status. Data aktual baru muncul setelah **DISAHKAN**, sebagai pembanding terhadap rencana beku.

| Status PEP | Lapis 2 (Data Rencana) | Lapis 3 |
|---|---|---|
| DRAF / DIAJUKAN | Rencana saja (live dari baseline & kontrak) | **Pemeriksaan Kelengkapan Draf**: data kosong/tidak konsisten (bobot ≠ 100%, milestone belum ada, termin belum lengkap) |
| DISAHKAN | Rencana beku (snapshot) | **Pemantauan**: aktual vs rencana beku (deviasi, realisasi, status milestone) |

Cetak PDF dan presentasi PEP selalu memakai Mode Rencana (yang ditandatangani adalah rencananya). **Keputusan pemilik (30 Nov 2026):** setelah disahkan, data aktual hanya tampil di layar pada Lapis 3; dokumen cetak tetap bersih.

### 13.1 Bab 2 · Jadwal Proyek (Mode Rencana)

- KPI: tanggal mulai, target selesai, durasi (bulan/minggu), jumlah cut-off bulanan, total rencana tagihan, aktivitas jalur kritis (CPM). Hapus "Rencana vs Aktual", "Deviasi", "Week terakhir".
- Grafik gabungan per cut-off bulanan: garis kurva S rencana kumulatif (PLAN_MONTHLY_PROGRESS) + batang rencana tagihan per bulan (Rp = % progres bulan × nilai kontrak) + penanda milestone. Tanpa garis aktual.
- Tabel: Bulan cut-off · Progres rencana bulan ini · Kumulatif · Rencana tagihan (Rp juta) · Milestone fisik. Kolom status dihapus.
- Kurva S dan jadwal bayar dari sumber yang sama (data bulanan Tambah/Edit Proyek), jadi tagihan selalu sejalan dengan progres rencana. Bab 3 tetap memuat rincian keuangan (potongan UM, PPh, bersih, jaminan).

### 13.2 Bab lain saat draf

| Bab | Disembunyikan saat draf | Tetap tampil |
|---|---|---|
| 3 Biaya | Realisasi investasi, sisa hari jaminan | Nilai kontrak, FS, RKAP, UM/PPh, jadwal bayar, masa berlaku jaminan |
| 4 Bobot | Kolom Plan W.. dan Aktual W.. | Bobot kontrak vs bobot baseline |
| 6 Engineering | Dokumen menunggu review | Alur review & SLA, jumlah dokumen |
| 7 Risiko | Concern mingguan, isu terbuka | Risk register 5×5 |
| 8 Procurement | Pengiriman tercatat | Item, vendor, TKDN |
| 9 Mutu | Jumlah punch, punch A terbuka | Dokumen mutu (ITP/PHDS) |
| 10 K3 | Manhour, fatality, safety talk | HSE Plan & checklist |
| 11–12 Komunikasi | MoM terbuka, week terakhir, highlight | Batas laporan bulanan & MoM |
| 13 Dokumen | Status as-built | Jumlah register & dokumen kontrak |

Bab 1, 5, 14, 15 tidak berubah.

### 13.3 Teknis

- Server: `planOnly` = status bukan DISAHKAN; data aktual tidak dikirim (bukan hanya disembunyikan). Tiap pemeriksaan otomatis diberi jenis `rencana` / `pantau` dan disaring sesuai status.
- Bab 2 memakai `monthlyPlan` + termin dashboard yang sudah ada; grafik gabungan baru. Tanpa tabel/migrasi baru.
- Setelah disahkan: Lapis 3 menampilkan kurva aktual vs rencana beku, deviasi, status milestone.

### 13.4 Implementasi (30 Nov 2026)

- `src/lib/pep.js`:
  - `readMonthlyProfile` menambah `monthly` (rencana kumulatif per cut-off dari PLAN_MONTHLY_PROGRESS + milestone) dan `monthlyActual`; `parseMonthHead()`.
  - `buildTerminFromDashboard()`: jadwal bayar = % progres rencana bulan × nilai kontrak, potongan UM/PPh dari Data Kontrak. Dipakai bila Lampiran K tidak diimpor (`terminSource` IMPOR / DASHBOARD / KOSONG). Catatan: logika ini sebelumnya hanya ada di `pep.html` (label), bagian servernya belum pernah masuk repo; sekarang lengkap.
  - `splitLive()`: `live` yang dikirim ke halaman hanya berisi rencana; data aktual dipindah ke `monitor`, yang hanya dikirim bila status DISAHKAN.
  - `buildChecks()` memberi `kind: 'rencana' | 'pantau'`; cek pantau hanya dibuat bila ada `monitor`.
  - Snapshot Sahkan menyimpan `plan` (rencana beku) dan `terminSource`.
- `src/gas/pep.html`:
  - Lapis 2 semua bab tanpa data aktual; Bab 2 baru (KPI rencana, grafik kurva S + batang tagihan + penanda milestone, tabel cut-off bulanan).
  - Lapis 3: draf = "Pemeriksaan Kelengkapan Draf"; disahkan = "Pemantauan" (`renderPantauHtml`) + cek pantau + cek kelengkapan. Lapis 3 `pep-noprint`.
  - Cetak PDF hanya memakai Lapis 1–2.

## 14. Header ringkas, Kebutuhan Data per bab, dan Cetak PDF lengkap (30 Nov 2026)

Keputusan pemilik: (1) Ajukan dikunci sampai 15/15 bab Lengkap dan tidak ada pemeriksaan merah; (2) saat draf tersedia Pratinjau PDF ber-watermark DRAF; (3) lembar pengesahan hanya **Disusun oleh PIC/Input** dan **Disetujui oleh PM Proyek** masing-masing.

### 14.1 Header
Satu tombol utama sesuai status: DRAF → Ajukan (tampil nonaktif + alasan bila belum siap), DIAJUKAN → Sahkan (Admin), DISAHKAN → Buat Revisi. Ditambah "Pratinjau Draf (PDF)" / "Cetak PDF". Tombol Data Kontrak dan Impor K/Q dihapus dari header.

### 14.2 Kartu "Kebutuhan Data Bab Ini" (Lapis 1 dan 2, hanya saat belum disahkan, tidak ikut cetak)
Setiap butir: ✓ tersedia (dengan sumbernya), ! perlu dilengkapi, ○ opsional. Aksi: formulir kecil berisi isian bab itu saja (memakai modal Data Kontrak yang disaring), impor Lampiran K/Q (opsional, Bab 3/4), Atur Struktur Tim (Bab 5), atau tautan ke modul sumber (Tambah/Edit Proyek, Engineering, EPCC, Master Schedule, Document Control). Kartu bab di Ringkasan 15 Bab memberi lencana "Butuh N input".

| Bab | Isian di PEP | Dari modul |
|---|---|---|
| 1 | — | Baseline Engineering, EPCC |
| 2 | — | Tambah/Edit Proyek (tanggal, rencana bulanan, milestone), Master Schedule |
| 3 | UM & PPh, jaminan pelaksanaan · opsional Lampiran K | Tambah/Edit Proyek (nilai kontrak), Document Control (jaminan) |
| 4 | opsional Lampiran Q | bobot dashboard |
| 5 | Struktur tim | — |
| 6 | Batas review + notifikasi | — |
| 8 | Jaminan TKDN | — |
| 10 | HSE Plan | — |
| 12 | Batas laporan bulanan + MoM | — |
| 13 | — | Document Control (OCR lampiran kontrak) |
| 14 | SLA CO + evaluasi | — |
| 15 | Target performance test | — |

### 14.3 Tombol "Edit Ketentuan Bab" (sebelumnya "Edit Bab")
Mengubah teks Ketentuan & Prosedur (Lapis 1, ikut tercetak), Catatan PIC, dan centang Lengkap (penghitung 15/15 dan syarat Ajukan).

### 14.4 Dokumen cetak (jendela cetak terpisah, Chrome)
Sampul → Lembar Pengesahan + riwayat revisi → Daftar Isi + Ringkasan Proyek → Bab 1–15 (ketentuan, catatan PIC, data rencana; Bab 1 + ringkasan WBS L1–L3) → Lampiran A WBS L1–L7 (A3 landscape, `@page wbs`) → B jadwal bayar → C register → D dokumen kontrak acuan. Header/footer halaman lewat `@page` margin box. Data aktual, kartu Kebutuhan Data, dan tombol tidak pernah tercetak. Sumber data: snapshot beku bila DISAHKAN; draf diberi watermark DRAF.

### 14.5 Teknis
- `src/lib/pep.js`: `pepReadiness(babs)`; `ajukan` menolak bila belum siap atau status bukan DRAF; `summary.ready/readyReason`; `doc.submittedByName`; daftar revisi membawa tanggal diajukan/disahkan.
- `src/gas/pep.html`: `pepNeeds/renderNeedHtml/pepNeedAct`, `openKontrakModal(fields, title)`, `openImporModal(kind)`, `printPep/pepPrintDoc/wbsPrintRows`. Tag penutup di string JS dibuat lewat `pepEnd()`.

## 15. Bab 2 · Lintasan kritis dari file XML tim proyek (dikerjakan 30 Nov 2026)

Setiap tim proyek mengunggah file XML jadwalnya sendiri (Primavera P6 / MS Project) di modul **Master Schedule** (Admin/PIC). Modul itu sudah menyimpan jaringan aktivitas per revisi impor: `MS_REVISI`, `MS_WBS`, `MS_AKTIVITAS`, `MS_LINK` (predecessor), dan menghitung float/lintasan kritis di halamannya. PEP Bab 2 memakai data yang sama, tanpa unggah ulang.

### 15.1 Temuan
PEP saat ini menghitung "kritis" dari kolom `FLOAT_FILE ≤ 0` (contoh Tangki SA: 5.317 aktivitas, 4.478 kritis = 84%, tidak wajar; kolom float file sering kosong/0 untuk ringkasan atau aktivitas tanpa jadwal). Harus memakai perhitungan CPM yang sama dengan halaman Master Schedule (forward/backward pass dari `MS_LINK`), `FLOAT_FILE` hanya cadangan.

### 15.2 Isi Bab 2 (Mode Rencana)
- Kartu sumber jadwal: nama file XML, revisi Master Schedule, data date, jumlah aktivitas/link, tanggal selesai hasil CPM vs target selesai kontrak (selisih hari).
- **Lintasan kritis**: rantai aktivitas float ≤ 0 berurutan dari mulai sampai selesai proyek (kode, nama, durasi, mulai–selesai rencana), dikelompokkan per WBS level 1–2.
- **Gantt ringkas lintasan kritis** per bulan cut-off, sejajar dengan kurva S rencana dan milestone yang sudah ada.
- Aktivitas near-critical (float 1–10 hari kerja) sebagai daftar pantau.
- Pemeriksaan: XML belum diimpor; selesai CPM melewati target kontrak; ada siklus/link rusak; persentase aktivitas kritis > 30% (indikasi file tanpa relasi lengkap).
- Kartu Kebutuhan Data Bab 2: "Master Schedule (XML)" → Buka modul Master Schedule.

### 15.3 Setelah disahkan
- Revisi Master Schedule yang dipakai dicatat dan lintasan kritis dibekukan di snapshot PEP.
- Lapis 3 (layar saja): aktivitas kritis yang terlambat mulai/selesai menurut data aktual XML terbaru; peringatan bila tim mengimpor revisi XML baru yang menggeser tanggal selesai (indikasi perlu revisi PEP).
- Cetak PDF: Bab 2 memuat tabel lintasan kritis; Lampiran E opsional daftar lengkap aktivitas kritis.

### 15.4 Teknis
- Pindahkan inti CPM (forward/backward pass, kalender kerja dari `KALENDER_JSON`) ke modul server bersama, misalnya `src/lib/cpm.js`, agar PEP dan Master Schedule memberi angka yang sama.
- `getPepData`: `live.ms.critical` (rantai), `live.ms.finishCpm`, `live.ms.revisi`; snapshot menyimpan `msRev` + rantai kritis.

### 15.5 Implementasi (30 Nov 2026)
- `src/lib/cpm.js` (baru): **tidak menyalin algoritma**. Modul `window.MSC` (kalender kerja + forward/backward pass CPM) dibaca langsung dari `legacy/MasterSchedule.html` dan dijalankan di sandbox `vm` (cache per mtime file). Model disusun persis seperti `getMsCpm` (Code.gs) + `fixStatus()`/`accept()` di halaman: revisi AKTIF terbaru, link NONAKTIF dibuang, float file dipakai kecuali revisi MANUAL. KPI dihitung seperti `build()`: Aktivitas, Hubungan, Mulai–selesai (jadwal file), Status menurut file, Lintasan kritis + float negatif, Hitung ulang CPM. Bila CPM di halaman Master Schedule diubah, PEP otomatis ikut.
- Uji kesetaraan: 9 jadwal sintetis (800 aktivitas, FS/SS/FF/SF + lag, SNET/FNLT, aktivitas selesai/berjalan, kalender Sen–Jum + libur, link rusak & nonaktif; float file sebagian/kosong/semua) → angka KPI server identik dengan halaman Master Schedule asli yang dijalankan di browser headless.
- `src/lib/pep.js`: `live.ms.cpm` (rencana: rantai kritis dengan tanggal rencana, near-critical float 1–10 hk, ringkasan per WBS level 1) — status aktual per aktivitas hanya di `monitor.ms` (selesai/berjalan, aktivitas kritis terlambat, hitung ulang kini). `criticalCount` lama (`FLOAT_FILE ≤ 0`) diganti hasil CPM ini. Pemeriksaan Bab 2: XML belum ada; selesai jadwal file > target kontrak (merah, mengunci Ajukan); siklus/link rusak; kritis > 30%. Pantau: XML revisi baru setelah disahkan + pergeseran hari; hitung ulang CPM > target kontrak; kritis terlambat.
- `src/gas/pep.html`: Bab 2 bagian "Lintasan Kritis · Master Schedule Rev n" (sumber file, KPI, tabel per WBS, rantai kritis, near-critical); Lapis 3 "Status Jadwal CPM"; ikut tercetak penuh di PDF (tanpa batas scroll).

### 15.6 Ringkasan lintasan kritis (2 Des 2026)
Bab 2 kini menampilkan **ringkasan jalur penentu** (Gantt ringkas SVG + tabel segmen per WBS, rencana saja) dari lintasan **baseline** Master Schedule yang dibekukan server (`ms_cp_baseline`), atau jalur jadwal saat ini bila baseline belum tersimpan. Tabel rantai kritis lengkap dilipat di layar dan dicetak sebagai **Lampiran E**. Lapis 3 (setelah disahkan) menampilkan segmen jalur penentu vs jadwal terbaru (geser hari). Detail: `docs/MS-CPM-KONSEP.md` §5.
