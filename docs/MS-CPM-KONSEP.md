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
