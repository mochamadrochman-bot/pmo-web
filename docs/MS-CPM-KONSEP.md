# Master Schedule · CPM — catatan teknis & konsep mode hitung ulang

> Dokumen ini menjelaskan cara kerja CPM di halaman **Master Schedule → Jadwal CPM** (dan PEP Bab 2, yang memakai kode yang sama lewat `src/lib/cpm.js`), hasil uji dengan XML asli, perbaikan 30 Nov 2026, dan **konsep (belum dikerjakan)** agar mode *hitung ulang* mengikuti aturan MS Project.

## 1. Cara kerja saat ini (ringkas)
1. **Baca XML** P6 / MS Project (pembaca di modul `window.MSC`, `legacy/MasterSchedule.html`): aktivitas, WBS, durasi, tanggal rencana/aktual, % progres, constraint, relasi FS/SS/FF/SF + lag, kalender, float file. Summary task tidak dihitung.
2. **Kalender:** satu kalender (yang paling banyak dipakai aktivitas); peringatan bila file punya beberapa kalender aktivitas.
3. **Hitung maju:** aktivitas yang sudah mulai/selesai dikunci ke tanggal aktual; yang belum mulai ≥ data date; relasi + lag; constraint SNET/FNET/MSO/MFO.
4. **Hitung mundur:** dari selesai hasil hitung maju; relasi ke aktivitas yang sudah berjalan/selesai diabaikan (cegah float negatif semu); SNLT/FNLT/MSO/MFO.
5. **Float & kritis:** bila file punya float → **pakai float file** (angka resmi MS Project/P6). Bila tidak (atau revisi MANUAL / mode simulasi) → hitung sendiri. Kritis = float ≤ 0, kecuali aktivitas selesai & siklus.
6. **KPI:** Aktivitas, Hubungan, Mulai–selesai (jadwal file), Status menurut file, Lintasan kritis, Hitung ulang CPM (perkiraan selesai dari data date).

## 2. Uji dengan XML asli Tangki SA (30 Nov 2026)
File `Ms. Project_Divisi EPC_Tangki Asam Sulfat_22 - 30 November 2026.xml` (102 MB): 5.317 aktivitas, 1.732 WBS, 7.221 relasi, 1 kalender proyek 7 hari kerja, `MultipleCriticalPaths=1`, `HonorConstraints=0`, `SplitsInProgressTasks=1`.

| | MS Project (di file) | Sebelum perbaikan | Sesudah perbaikan |
|---|---|---|---|
| Aktivitas kritis | 1.049 | 1.050 (1 salah karena float 0,26 hari dibulatkan 0) | **1.049, cocok 1:1** |
| Selesai jadwal | 18 Mei 2027 | 18 Mei 2027 | 18 Mei 2027 |
| Data date | Status Date file = 19 Mei 2027 (salah isi), Current Date 25 Nov 2026, periode laporan 22–30 Nov 2026 | 19 Mei 2027 | **30 Nov 2026** (ditandai "tidak wajar") |
| Hitung ulang CPM | — | 25 Okt 2027 | **17 Mei 2027** |
| Kritis menurut hitung ulang | — | 116 | 116 (lihat §4) |

Angka lama PEP "4.478 kritis" = 3.428 aktivitas **selesai** (float 0) + 1.050 — sudah diganti.

## 3. Perbaikan 30 Nov 2026 (`src/gas/ms-cpm-fix.js`, berlaku untuk Master Schedule **dan** PEP)
1. **Pengaman data date** — `MSC.fixStatus`: data date dianggap tidak wajar bila setelah hari ini atau > 31 hari setelah data aktual terakhir / tanggal status → dipakai tanggal status; disimpan di `rev.dataDateRaw` dan ditampilkan di KPI.
2. **Float 2 desimal** — saat impor (P6/MSP) dan saat dimuat; kritis = float asli ≤ 0. *Berlaku untuk impor berikutnya — PIC perlu mengimpor ulang XML agar float lama (sudah tersimpan bulat) ikut 2 desimal.*
3. **Label sumber** — "Lintasan kritis · float dari MS Project/P6" atau "· hitung ulang"; "Hitung ulang CPM · perkiraan dari data date …".
4. **Satu kode** — `fixStatus` pindah ke modul `MSC`; `src/lib/cpm.js` mengambil `MSC` dari halaman **hasil patch** (`runtime.htmlPages()`), bukan file mentah. `npm run verify` memeriksa hal ini.

## 4. Konsep: mode hitung ulang mengikuti aturan MS Project (BELUM dikerjakan)
**Masalah:** untuk Tangki SA, hitung ulang memberi tanggal selesai yang hampir sama (17 vs 18 Mei 2027) tetapi hanya **116** aktivitas kritis vs **1.049** di MS Project (933 beda; 722 di antaranya punya constraint SNET). Angka resmi tidak terpengaruh (memakai float file), tetapi mode hitung ulang dipakai untuk tanggal "Hitung ulang CPM" dan **mode simulasi**, sehingga simulasi bisa menyesatkan.

**Pengaturan proyek yang perlu dibaca dari XML** (bagian `<Project>`) dan diterapkan:
| Pengaturan MS Project | Arti | Rencana perilaku |
|---|---|---|
| `MultipleCriticalPaths` | Akhir setiap rantai (tanpa successor) dihitung kritis terhadap EF-nya sendiri | LF aktivitas tanpa successor = EF-nya bila =1 (uji awal: +7 kritis saja → bukan penyebab utama) |
| `HonorConstraints` | 0 = relasi mengalahkan constraint MSO/MFO | MSO/MFO tidak memaksa ES/EF bila relasi menuntut lebih lambat |
| `SplitsInProgressTasks` | Sisa pekerjaan aktivitas berjalan boleh dipindah ke setelah data date | Sisa durasi aktivitas berjalan mulai ≥ data date (remaining duration), bukan selesai terjadwal file |
| `CriticalSlackLimit` | Batas float kritis (hari) | Kritis = float ≤ batas ini (bukan selalu 0) |
| `MoveCompletedEndsBack` / `MoveRemainingStartsForward` dll. | Aturan status terhadap data date | Ikuti saat menempatkan sisa pekerjaan |
| Relasi ke aktivitas yang sudah berjalan | MS Project tetap memakai relasi (*retained logic*) | Opsi "retained logic" vs "progress override" (saat ini ≈ progress override) — **kandidat utama penyebab 933 beda** |

**Pengaturan P6** padanannya (bila XML P6): *Scheduling options* → Retained Logic / Progress Override, *Make open-ended activities critical*, *Total float = Finish float / Start float / Smallest*, *Critical = Total float ≤ x* atau *Longest path*.

**Langkah kerja yang diusulkan:**
1. Parser menyimpan pengaturan penjadwalan file ke `KALENDER_JSON` (atau kolom baru di `MS_REVISI`) — tidak mengubah data lama.
2. `MSC.cpm(model)` membaca `model.opts` (retained logic, honor constraints, multiple critical paths, critical slack limit, remaining duration) — default = perilaku sekarang, sehingga file lama tidak berubah.
3. **Uji kesetaraan dengan file asli**: target hitung ulang Tangki SA ≥ 98% aktivitas kritis cocok dengan flag `Critical` MS Project dan float ±1 hari; ulangi untuk minimal satu XML P6 proyek lain.
4. Tampilkan di Jadwal CPM: "Aturan penjadwalan: mengikuti file (MS Project · retained logic · multiple critical paths)".
5. Setelah lolos, mode simulasi memakai aturan yang sama.

**Bukan sasaran:** kalender per aktivitas (Tangki SA hanya 1 kalender); leveling sumber daya; durasi berbasis jam.

## 5. Ringkasan lintasan kritis dari baseline (2 Des 2026 — DIKERJAKAN, lihat §5.8)

**Masalah:** filter "Hanya lintasan kritis" di Jadwal CPM menampilkan **semua** aktivitas float ≤ 0 di seluruh pohon WBS (Tangki SA: 1.049 aktivitas). Penyebabnya `MultipleCriticalPaths=1`: setiap ujung rantai tanpa successor ikut kritis, sehingga yang tampil adalah banyak rantai paralel, bukan satu "jalan" yang menentukan tanggal selesai proyek. Sulit dibaca di rapat.

**Ide:** tampilkan **satu lintasan penentu (driving path)** dari **baseline**, diringkas menjadi **8–15 segmen** berurutan per WBS, lalu bandingkan setiap segmen dengan jadwal sekarang. Daftar lengkap 1.049 tetap tersedia sebagai pilihan terpisah.

### 5.1 Cara menyusun ringkasan
1. **Lintasan penentu**: mulai dari aktivitas kritis dengan selesai paling akhir (selesai proyek), telusuri mundur ke predecessor yang **mengendalikan** (relasi dengan sela 0: ES penerus = EF pendahulu + lag menurut tipe FS/SS/FF/SF). Bila ada beberapa, ambil yang selesai paling akhir; seri → kode terkecil. Hasilnya satu rantai (perkiraan puluhan sampai ±150 aktivitas), bukan 1.049.
2. **Segmen**: aktivitas berurutan di rantai yang berada di bawah WBS yang sama pada level terpilih (default **level 2**) digabung menjadi satu segmen: nama WBS, jumlah aktivitas, mulai–selesai, durasi. Bila rantai kembali ke WBS yang sama setelah pindah, dibuat segmen baru (urutan waktu dijaga). Milestone di rantai tetap baris sendiri (belah ketupat).
3. **Batas keterbacaan**: bila segmen > 15, level dinaikkan otomatis satu tingkat (2 → 1); bila < 5, diturunkan (2 → 3). Pengguna tetap bisa memilih: Level 1 / 2 / 3 / Per aktivitas.
4. Algoritma ditambahkan ke modul `window.MSC` lewat patch (mis. `MSC.drivingPath(model, cpm)` dan `MSC.cpSummary(chain, wbs, level)`) supaya **PEP Bab 2 dan Master Schedule memakai kode yang sama** (`src/lib/cpm.js` otomatis ikut, sesuai aturan "satu sumber angka").

### 5.2 Kenapa harus dibekukan saat baseline ditetapkan
`MS_BASELINE` hanya menyimpan KODE + MULAI + SELESAI. Jaringan revisi baseline (relasi, float) terhapus setelah dua impor berikutnya (`mscActivate_` → `DIBUANG`). Jadi lintasan kritis baseline **tidak bisa dihitung belakangan**.
- Saat `mscSetBaseline_` dijalankan (impor pertama atau impor dengan centang "jadikan baseline"), hitung lintasan penentu pada revisi itu dan simpan sebagai ringkasan `JENIS = 'KRITIS_BL'` di `MS_RINGKASAN` (pola yang sama dengan UMUM/LA/OPSI, lewat `mscSumPut_`). Isi JSON: `{baseRev, dibuat, selesai, rantai:[kode…], segmen:[{wbsId, nama, level, kode:[…], mulai, selesai, durasi}], kritisTotal}`.
- Proyek yang baselinenya sudah ditetapkan sebelum fitur ini: bila revisi baseline masih ada (AKTIF/ARSIP) → dihitung sekali saat halaman dibuka Admin/PIC lalu disimpan; bila sudah terhapus → tampil "Lintasan baseline belum tersedia" dengan dua pilihan: (a) pakai lintasan jadwal saat ini (diberi label jelas), atau (b) PIC menetapkan ulang baseline.

### 5.3 Pembanding dengan jadwal sekarang (dicocokkan per KODE aktivitas)
Setiap segmen menampilkan:
- jalur atas **baseline** (abu-abu), jalur bawah **jadwal sekarang** (merah muda) + porsi selesai (hijau) — sama dengan Gantt dual-track 28 Nov;
- **Geser** = selisih selesai segmen sekarang vs baseline (hari kalender). Warna: ≤ 0 hijau, 1–7 oranye, > 7 merah (*ambang usulan, perlu keputusan*);
- status: Selesai / Berjalan x% / Belum; dan "masih kritis sekarang: n dari m aktivitas";
- aktivitas baseline yang tidak ada lagi di jadwal sekarang dihitung dan ditandai "hilang dari jadwal".

KPI di atas panel: Selesai baseline → selesai sekarang, Geser selesai proyek, Lintasan baseline (segmen · aktivitas), Segmen selesai / terlambat. Catatan kecil: "n aktivitas kritis lain (rantai paralel/ujung terbuka) → Semua aktivitas kritis".

### 5.4 Tampilan di Jadwal CPM
- Checkbox "Hanya lintasan kritis" diganti pilihan **Lintasan**: *Ringkasan baseline* (bawaan bila ada) · *Ringkasan jadwal saat ini* (algoritma sama pada revisi aktif — untuk melihat apakah jalur kritis sudah pindah) · *Semua aktivitas kritis* (perilaku lama).
- Mode ringkasan: Gantt hanya berisi baris segmen; klik segmen → terbuka daftar aktivitasnya (ikut fitur pilih/garis hubungan yang sudah ada).
- Ekspor Gantt: tambah pilihan isi "Ringkasan lintasan kritis" (1 halaman A3).
- Mode simulasi: ringkasan jadwal saat ini dihitung ulang dari hasil simulasi; ringkasan baseline tetap (pembanding).

### 5.5 Pemakaian di halaman lain (tahap berikutnya)
- **PEP Bab 2**: tabel rantai kritis 400 baris diganti tabel segmen; snapshot saat Sahkan menyimpan ringkasan ini. Lampiran E tetap daftar lengkap.
- Weekly / Monthly / Sena: satu baris "Lintasan kritis: segmen berjalan = …, geser +n hari" (opsional).

### 5.6 Pengujian sebelum diserahkan
- XML asli Tangki SA: rantai penentu harus berakhir di aktivitas dengan selesai 18 Mei 2027; semua aktivitas di rantai bertanda `Critical` di MS Project; jumlah segmen level 2 berada di 5–15.
- Jadwal sintetis (FS/SS/FF/SF + lag, constraint, aktivitas selesai/berjalan): rantai sama dengan penelusuran manual.
- `npm run verify`, uji di browser (tema terang/gelap, lebar sempit), ekspor PDF dibuka.

### 5.7 Yang perlu diputuskan pemilik
1. Level ringkasan bawaan: WBS level 2 (usulan) atau level lain.
2. Ambang warna Geser (usulan ≤ 0 / 1–7 / > 7 hari).
3. Proyek yang revisi baselinenya sudah terhapus: pakai lintasan jadwal saat ini dengan label, atau wajib tetapkan ulang baseline.
4. Apakah PEP Bab 2 langsung ikut diganti pada tahap yang sama.

### 5.8 Keputusan pemilik (2 Des 2026) & implementasi
Keputusan: (1) level bawaan WBS level 2 (otomatis); (2) geser ≤ 0 hijau · 1–7 oranye · > 7 merah; (3) bila revisi baseline sudah terhapus → pakai lintasan jadwal saat ini; (4) PEP Bab 2 ikut diganti, termasuk di PDF.

Perbedaan dari rencana §5.2: snapshot **tidak** disimpan di `MS_RINGKASAN` karena dalam mode Baca penulisan sheet `MS_*` ditolak dan impor masih di Apps Script. Gantinya tabel Postgres `ms_cp_baseline` (migrasi `019-ms-cp-baseline.sql`), dihitung **server** (`src/lib/cp-baseline.js`) dengan modul MSC yang sama: setelah setiap sinkron Google Sheets (`ensureAll`) dan saat halaman/PEP meminta (`ensure`). Syarat: revisi AKTIF = `MS_BASELINE.REVISI_ASAL`. Isi: `{v, baseRev, at, rev, acts, critical, finish, chain:[{k,n,t,s,f,d,p:[[kode,nama]…]}]}`.

Berkas: `src/gas/ms-cp-summary.js` (MSC.cpChain/cpSegs/cpCompare + tampilan Jadwal CPM), `src/lib/cp-baseline.js`, `src/routes/ms-cp.js` (`GET /api/ms/cp-baseline?projectId=`), `src/lib/cpm.js` (`summarize(book,pid,{cpBase})` → `cp`), `src/lib/pep.js`, `src/gas/pep.html` (Bab 2 + Lampiran E + Lapis 3), `src/gas/sync.js`, `src/server.js`, `src/gas/runtime.js`.

Catatan: jalur penentu memilih predecessor kritis dengan tanggal penggerak terbesar (FS/FF: selesai + 1 + lag; SS/SF: mulai + lag, dalam hari kerja kalender proyek); bila tidak ada predecessor kritis, ditelusuri lewat predecessor yang sudah selesai (agar bagian yang sudah dikerjakan tetap tampil). Uji dengan XML asli Tangki SA masih perlu dilakukan setelah deploy (§5.6).
