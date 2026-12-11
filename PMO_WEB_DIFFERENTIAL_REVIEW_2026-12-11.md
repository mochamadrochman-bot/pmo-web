# Differential Security Review — `pmo-web`

**Tanggal Review:** 11 Desember 2026  
**Repositori:** `pmo-web` (branch `main`, HEAD `bcebbc1`)  
**Rentang Commit:** `6947c4c..bcebbc1` (4 commit terbaru pada fitur Presentasi & Proyek Persiapan)  
**Strategi Analisis:** FOCUSED (177 file sumber/migrasi/skrip — kategori codebase MEDIUM)

---

## 1. Executive Summary

| Severity | Count |
|----------|-------|
| 🔴 CRITICAL | 0 |
| 🟠 HIGH | 2 |
| 🟡 MEDIUM | 2 |
| 🟢 LOW | 2 |

**Overall Risk:** 🟠 HIGH  
**Recommendation:** ⚠️ CONDITIONAL (perbaiki 2 temuan HIGH pada endpoint PDF Presentasi sebelum dipakai luas di produksi)

**Key Metrics:**
- Files analyzed: 10/10 file berubah (100% dari diff `6947c4c..bcebbc1`) + 4 file konteks baseline (`src/middleware/auth.js`, `src/server.js`, `db/migrations/023-persiapan.sql`, `src/routes/pres.js` utuh)
- Test coverage gaps: 7 fungsi/endpoint baru atau berubah dengan **0% automated test coverage** (`scripts/verify.js` hanya mengecek sintaks, patch, perakitan HTML, CPM, dan `DESIGN.md`)
- High blast radius changes: 1 fungsi (`resolveProjectId` — 25 callers)
- Security / integrity control weakenings detected: 2 (pelemahan kontrol akses di `GET /api/pres/decks/:id/pdf` dan pelonggaran kunci rencana awal / hapus realisasi di `src/routes/persiapan.js` tanpa menutup semua celah alasan & audit atomik)

---

## 2. What Changed

**Commit Range:** `6947c4c..bcebbc1`  
**Commits:** 4  
**Timeline:** 11 Desember 2026

| Commit | Ringkasan |
|--------|-----------|
| `3947d10` | Proyek Persiapan: koreksi status/realisasi, hapus beralasan, hak ubah Input/PIC, status tahap; slide Pencapaian progress pilih proyek |
| `6225cc8` | Presentasi: pilih isu manajemen yang ditampilkan |
| `e220079` | Presentasi Proyek Persiapan: simpan susunan & judul sampul untuk semua kode proyek, tambah Isu manajemen |
| `bcebbc1` | Presentasi: unduh PDF materi (file asli disimpan saat unggah, materi lama disusun dari gambar halaman) |

| File | +Lines | -Lines | Risk | Blast Radius |
|------|--------|--------|------|--------------|
| `src/routes/pres.js` | +111 | -6 | 🟠 HIGH | HIGH (`resolveProjectId`: 25 callers; `canManageDeckRow`: 11 callers) |
| `src/routes/persiapan.js` | +18 | -8 | 🟠 HIGH | MEDIUM (seluruh proyek tahap Persiapan) |
| `db/migrations/027-pres-deck-pdf.sql` | +5 | -0 | 🟡 MEDIUM | LOW (3 kolom baru pada `pres_decks`) |
| `src/gas/persiapan.html` | +59 | -18 | 🟡 MEDIUM | LOW (UI halaman Proyek Persiapan) |
| `src/gas/pres-extra.js` | +9 | -4 | 🟡 MEDIUM | MEDIUM (modal Pustaka Presentasi lintas halaman) |
| `src/gas/pres-proj.js` | +31 | -8 | 🟢 LOW | MEDIUM (filter slide lokal di browser) |
| `src/gas/pres-prep.js` | +17 | -1 | 🟢 LOW | LOW (sinkronisasi slide isu lokal) |
| `src/gas/runtime.js` | +1 | -1 | 🟢 LOW | MEDIUM (atribut `data-fpid`/`data-fname` di Executive Dashboard) |
| `src/gas/gloss.js` | +1 | -1 | 🟢 LOW | LOW (selector skip kamus) |
| `docs/HANDOVER.md` | +4 | -0 | 🟢 LOW | LOW (dokumentasi) |

**Total:** +258, -45 lines across 10 files.

---

## 3. Critical & High Findings

### 🟠 HIGH-1: Broken Access Control (IDOR) pada Endpoint Unduh PDF Presentasi

**File:** `src/routes/pres.js:366-397` (khususnya `L372`)  
**Commit:** `bcebbc1`  
**Blast Radius:** Seluruh dokumen PDF asli dan hasil rekonstruksi pada tabel `pres_decks` (baik di PostgreSQL maupun Google Drive)  
**Test Coverage:** NO (0%)

**Description:**  
Endpoint baru `GET /api/pres/decks/:id/pdf` hanya menolak akses jika `req.user.role === 'kontraktor'` dan tidak termasuk pengelola deck (`L372`):

```javascript
// src/routes/pres.js:372
if (req.user.role === 'kontraktor' && !canManageDeckRow(req.user, row))
  return res.status(403).json({ ok: false, error: 'Materi ini tidak dapat diunduh dari akun Anda.' });
```

Pola ini melanggar batas kepercayaan (trust boundary) baseline yang diterapkan secara konsisten di seluruh endpoint deck lain pada file yang sama:
- `GET /api/pres/library` (`L219`): `.filter((d) => isAdmin(req.user) || canManageDeckRow(req.user, d))`
- `GET /api/pres/decks/:id` (`L336`): `if (!isAdmin(req.user) && !canManageDeckRow(req.user, d.rows[0])) return res.status(403)...`

Akibatnya:
1. Akun ber-role `input` (PIC Proyek A) **dapat mengunduh file PDF asli milik Proyek B atau milik Admin** hanya dengan mengganti angka `:id`.
2. Akun ber-role `viewer` **dapat mengunduh semua file PDF asli** dari seluruh proyek meskipun daftar pustaka (`/api/pres/library`) dan detail deck (`/api/pres/decks/:id`) memblokirnya.

**Attacker Model:**
- **WHO:** Pengguna terautentikasi dengan role `input` (PIC proyek lain) atau `viewer`.
- **ACCESS:** Cookie sesi valid (`requireUser`).
- **INTERFACE:** `GET /api/pres/decks/:id/pdf`.

**Exploitability:** EASY — Satu permintaan HTTP `GET` dengan enumerasi ID integer berurutan (`1, 2, 3, ...`), tanpa kondisi khusus.

**Attack Scenario:**
1. PIC Proyek A login ke `pmo-web` (hanya berhak atas Proyek A).
2. Di UI Pustaka Presentasi (`GET /api/pres/library`), ia hanya melihat materi Proyek A (mis. `id=14`).
3. Ia membuka langsung `/api/pres/decks/13/pdf` atau menjalankan loop untuk `id = 1..50`.
4. Server tidak memeriksa `canManageDeckRow` karena `req.user.role === 'input'` (bukan `'kontraktor'`), lalu mengirim file PDF asli milik Proyek B / eksekutif Admin.

**Proof of Concept:**
```http
GET /api/pres/decks/13/pdf HTTP/1.1
Host: pmo.example.com
Cookie: pmo_sid=<session_milik_input_proyek_A>
```
Respon: `200 OK`, `Content-Type: application/pdf` berisi dokumen milik proyek lain.

**Recommendation:**  
Samakan kontrol akses dengan `GET /api/pres/decks/:id` dan validasi parameter `id`:
```javascript
router.get('/api/pres/decks/:id/pdf', requireUser, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) return bad(res, 'ID materi tidak valid.');
    const d = await db.query('select id, title, file_name, project_id, created_by, ready, pdf, pdf_drive_id from pres_decks where id = $1', [id]);
    const row = d.rows[0];
    if (!row || !row.ready) return res.status(404).json({ ok: false, error: 'Materi tidak ditemukan.' });
    if (!isAdmin(req.user) && !canManageDeckRow(req.user, row)) {
      return res.status(403).json({ ok: false, error: 'Materi ini tidak dapat diunduh dari akun Anda.' });
    }
    // ...
```
*(Catatan: jika secara bisnis role `viewer` memang diizinkan mengunduh materi yang sudah masuk susunan slide Executive/Weekly, izinkan secara eksplisit hanya untuk deck yang aktif di `pres_sets`, dan tetap blokir `input` lintas proyek serta `kontraktor`.)*

---

### 🟠 HIGH-2: Content Substitution (Bait-and-Switch) & Orphaned Drive Storage pada `POST /api/pres/decks/:id/file`

**File:** `src/routes/pres.js:346-363`  
**Commit:** `bcebbc1`  
**Blast Radius:** Semua deck presentasi yang diunggah; setiap pengguna yang mengunduh PDF materi  
**Test Coverage:** NO (0%)

**Description:**  
Endpoint baru `POST /api/pres/decks/:id/file` memiliki 4 celah dibandingkan pola baseline unggah halaman (`POST /api/pres/decks/:id/pages/:n`, `L282-315`):
1. **Tidak mengecek status `ready`:** Berbeda dengan `L288` (`if (d.rows[0].ready) return bad(res, 'Materi sudah selesai diunggah.');`), `L349` tidak menyeleksi atau memeriksa kolom `ready`. File PDF asli dapat ditimpa kapan saja setelah deck dipublikasikan.
2. **Tidak menghapus `pdf_drive_id` lama:** Jika Google Drive terhubung, pemanggilan ulang selalu membuat file baru hingga 60 MB di Google Drive dan menimpa kolom `pdf_drive_id` di DB, meninggalkan file lama sebagai *orphan* yang tidak ikut terhapus saat deck dihapus (`DELETE /api/pres/decks/:id`).
3. **Tidak ada `audit()` log:** Berbeda dengan `/done` (`L326`) dan `DELETE` (`L431`), penggantian file PDF tidak tercatat di `audit_log`.
4. **Tidak memvalidasi `Number.isInteger(id)`:** Nilai non-numerik menyebabkan error 500 dari PostgreSQL (`invalid input syntax for type integer: "NaN"`).

**Attacker Model:**
- **WHO:** Pengguna role `input` (PIC proyek) atau akun yang terkompromi dengan akses `canManageDeckRow`.
- **ACCESS:** Cookie sesi valid (`requireUser` + `onlyManager`).
- **INTERFACE:** `POST /api/pres/decks/:id/file`.

**Exploitability:** EASY — Satu permintaan `POST` dengan `Content-Type: application/pdf` ke deck yang sudah `ready = true`.

**Attack Scenario:**
1. Penyerang (atau akun PIC yang terkompromi) mengunggah materi presentasi sah (`id=25`), semua gambar JPEG halaman terlihat wajar dan disetujui masuk presentasi.
2. Setelah `ready = true`, penyerang mengirim `POST /api/pres/decks/25/file` berisi PDF yang berbeda (mis. angka laporan yang dimanipulasi atau PDF dengan tautan phishing).
3. Slide presentasi di layar tetap menampilkan gambar JPEG lama yang sah, tetapi siapa pun yang mengklik **Unduh PDF** akan mendapatkan file PDF yang telah diganti — tanpa jejak di `audit_log`.
4. Jika diulang 20 kali dengan file 50 MB, ~1 GB file yatim (*orphaned*) menumpuk di Google Drive proyek.

**Recommendation:**
```javascript
router.post('/api/pres/decks/:id/file', requireUser, onlyManager, express.raw({ type: 'application/pdf', limit: MAX_PDF }), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) return bad(res, 'ID materi tidak valid.');
    const d = await db.query('select ready, project_id, created_by, pdf_drive_id from pres_decks where id = $1', [id]);
    if (!d.rows[0]) return bad(res, 'Materi tidak ditemukan.');
    if (!canManageDeckRow(req.user, d.rows[0])) return res.status(403).json({ ok: false, error: 'Materi PDF ini milik proyek lain.' });
    if (d.rows[0].ready) return bad(res, 'Materi sudah selesai diunggah.');
    const buf = req.body;
    if (!Buffer.isBuffer(buf) || buf.length < 100 || buf.slice(0, 5).toString('latin1') !== '%PDF-') return bad(res, 'File PDF tidak terbaca.');
    let driveId = null, dbPdf = buf;
    if (gauth.status().connected) {
      const token = await gauth.accessToken();
      if (d.rows[0].pdf_drive_id) await deleteDriveFile(token, d.rows[0].pdf_drive_id);
      driveId = await uploadFileToDrive(token, await ensurePresFolder(token), `deck-${id}.pdf`, buf, 'application/pdf');
      dbPdf = null;
    }
    await db.query('update pres_decks set pdf = $2, pdf_drive_id = $3, pdf_size = $4 where id = $1', [id, dbPdf, driveId, buf.length]);
    await audit(req.user, 'pres_upload_pdf', 'pres_deck', id, { size: buf.length, drive: !!driveId });
    res.json({ ok: true });
  } catch (err) { next(err); }
});
```

---

## 4. Medium & Low Findings

### 🟡 MEDIUM-1: Bypass Alasan Pengosongan Realisasi & Penghapusan Tanpa Transaksi / `await audit` di Proyek Persiapan

**File:** `src/routes/persiapan.js:536` dan `src/routes/persiapan.js:608-628`  
**Commit:** `3947d10`  
**Test Coverage:** NO (0%)

**Historical Context:**  
Pada commit `b48d21a` (Tahap 2 Proyek Persiapan), terdapat dua kontrol integritas data: (1) rencana awal terkunci untuk non-Admin, dan (2) syarat yang sudah memiliki realisasi dilarang dihapus. Commit `3947d10` membuka kedua pembatasan tersebut agar Input/PIC dapat mengoreksi kesalahan input dengan syarat **wajib alasan** dan **tercatat di riwayat / log audit**.

**Celah yang ditemukan:**
1. **Pengosongan `actEnd` tanpa alasan (`L536`):**  
   `if (b0.status !== undefined && ST.includes(b0.status) && b0.status !== 'Selesai') d.actEnd = null;`  
   Mengubah status dari `Selesai` ke `Proses`/`Belum` langsung menghapus `actEnd` tanpa mewajibkan `alasan` (tidak konsisten dengan koreksi rencana awal yang wajib `alasan >= 3` dan penghapusan realisasi yang wajib `alasan >= 5`).
2. **Penghapusan tidak atomik & `audit()` tidak di-`await` (`L620-625`):**  
   Di `db/migrations/023-persiapan.sql:23,47`, tabel `prep_steps` dan `prep_step_history` menggunakan `ON DELETE CASCADE`. Saat `delete from prep_steps where id = $1` dijalankan, seluruh sub-syarat dan riwayat perubahannya ikut terhapus permanen. Karena `audit(...)` di `L620` dipanggil tanpa `await` (dan `audit()` menelan error di `src/middleware/auth.js:144`), kegagalan penulisan `audit_log` tetap membiarkan data terhapus tanpa jejak. Selain itu, `update pres_issues` (`L624`) dan `delete from prep_steps` (`L625`) tidak dibungkus transaksi `BEGIN`/`COMMIT`.
3. **Tidak memeriksa `p.active` pada endpoint delete (`L610-611`):**  
   Berbeda dengan `POST /steps` (`L511`) dan `prepForWrite` (`L634`), syarat pada proyek yang pemantauannya sudah dihentikan (`active = false`) masih bisa dihapus lewat `POST /api/persiapan/:pid/steps/:sid/delete`.

**Recommendation:**
- Wajibkan `alasan.length >= 3` apabila `cur && cur.actEnd && !d.actEnd` (koreksi penghapusan realisasi selesai).
- Pada `/steps/:sid/delete`, gunakan `prepForWrite(req, res)` (untuk memastikan `p.active === true`), jalankan `insert into audit_log`, `update pres_issues`, dan `delete from prep_steps` dalam **satu transaksi PostgreSQL** (`BEGIN` ... `COMMIT`), sehingga jika pencatatan audit gagal, penghapusan dibatalkan (*rollback*).

---

### 🟡 MEDIUM-2: Resource Exhaustion (Memory/Latency DoS) & Parsing Rapuh pada Rekonstruksi PDF (`pdfFromJpegs` / `jpegSize`)

**File:** `src/routes/pres.js:87-110`, `L376-390`, `L400-409`  
**Commit:** `bcebbc1`  
**Test Coverage:** NO (0%)

**Description:**
1. **DoS Memori & Latensi (`L376-390`):** Untuk materi lama (`pdf IS NULL`), setiap panggilan `GET /api/pres/decks/:id/pdf` mengambil hingga `MAX_PAGES = 120` file JPEG dari Google Drive secara **sekuensial** tanpa timeout, lalu menggabungkan semuanya di memori dalam satu `Buffer.concat` tanpa cache atau rate-limit. Beberapa permintaan paralel ke deck besar dapat memicu OOM (Out of Memory) pada container Node.js.
2. **Parser JPEG minimal (`L400-409`):** `jpegSize(b)` tidak melewati padding byte `0xFF 0xFF` dan marker standalone tanpa panjang (`0xD0–0xD9`, `0x01`), serta tidak memvalidasi batas buffer sebelum `readUInt16BE(i + 5)` / `readUInt16BE(i + 7)` (berisiko `RangeError` pada file korup atau dimensi `0` bila `L < 2`).

**Recommendation:**
- Simpan hasil `pdfFromJpegs` sementara (atau simpan balik ke kolom `pdf`/`pdf_drive_id` sekali saja saat pertama kali disusun) dan batasi rekonstruksi simultan per deck (in-flight deduplication Map).
- Perbaiki loop `jpegSize(b)` untuk melewati `0xFF` berulang, menangani marker standalone (`0xD0–0xD9`, `0x01`), memeriksa `L >= 2`, dan memastikan `i + 9 <= b.length` sebelum `readUInt16BE`.

---

### 🟢 LOW-1: Urutan Pencocokan `resolveProjectId` Berpotensi Salah Pilih Proyek (Blast Radius Tinggi)

**File:** `src/routes/pres.js:152-160`  
**Commit:** `e220079`  
**Blast Radius:** 25 callers (HIGH) di `pres.js`, `persiapan.js`, `isu.js`, dll.

**Description:**  
Baris 158 menggabungkan 4 kriteria dalam satu `list.find(...)`:
```javascript
const found = list.find((p) => String(p.id) === s || String(p.id).toUpperCase() === up || normProj(p.id) === nm || normProj(p.name) === nm);
```
Jika elemen awal pada `list` cocok melalui `normProj(p.id) === nm` (mis. beda tanda baca atau awalan `PROYEK `), proyek itu akan dipilih mendahului proyek di urutan berikutnya yang memiliki exact match `String(p.id) === s`.

**Recommendation:**  
Gunakan pencarian bertingkat:
```javascript
const found =
  list.find((p) => String(p.id) === s) ||
  list.find((p) => String(p.id).toUpperCase() === up) ||
  list.find((p) => normProj(p.id) === nm || normProj(p.name) === nm);
```

---

### 🟢 LOW-2: Inkonsistensi Validasi Karakter Kode Proyek di `PUT /api/pres/set`

**File:** `src/routes/pres.js:208` vs `L519, L525`  
**Commit:** `e220079`

**Description:**  
`KEY_RE` (`L208`) sudah dilonggarkan agar kode proyek berkarakter khusus (seperti `×` atau huruf beraksen) dapat menyimpan susunan presentasi. Namun validasi item bertipe `video` (`L519`) dan `proj` (`L525`) masih memakai `/^[A-Za-z0-9_\- .]+$/`, sehingga item slide proyek/video untuk proyek berkode khusus akan diam-diam dibuang (`return null`) saat `PUT /api/pres/set`.

**Recommendation:**  
Samakan validasi karakter proyek pada `video` dan `proj` dengan `KEY_RE` (tolak karakter kontrol `[\u0000-\u001f\u007f]`, atau validasi langsung terhadap `resolveProjectId(project)`).

---

## 5. Test Coverage Analysis

**Coverage:** 0% unit/integration test untuk logika bisnis & keamanan yang berubah.  
Repo hanya memiliki `scripts/verify.js` (pengecekan sintaks JS, `gas_patch_miss`, perakitan HTML, CPM, dan `DESIGN.md`).

| Fungsi / Endpoint | Risk | Status Tes |
|-------------------|------|------------|
| `GET /api/pres/decks/:id/pdf` | 🟠 HIGH | Tidak ada tes otorisasi (`admin`, `input` proyek sendiri/lain, `viewer`, `kontraktor`) |
| `POST /api/pres/decks/:id/file` | 🟠 HIGH | Tidak ada tes status `ready`, overwrite, validasi PDF, atau pembersihan Drive |
| `pdfFromJpegs()` & `jpegSize()` | 🟡 MEDIUM | Tidak ada tes malformed JPEG atau multi-page buffer |
| `POST /api/persiapan/:pid/steps` | 🟡 MEDIUM | Tidak ada tes koreksi rencana awal & pengosongan `actEnd` |
| `POST /api/persiapan/:pid/steps/:sid/delete` | 🟡 MEDIUM | Tidak ada tes rollback transaksi & pencatatan `audit_log` |
| `resolveProjectId()` | 🟢 LOW (25 callers) | Tidak ada tes prioritas exact match vs `normProj` |

---

## 6. Blast Radius Analysis

| Fungsi / Simbol | Callers | Risk | Priority |
|-----------------|---------|------|----------|
| `resolveProjectId()` (`src/routes/pres.js`) | 25 | 🟢 LOW (perubahan) × HIGH (blast radius) | P2 |
| `canManageDeckRow()` (`src/routes/pres.js`) | 11 | 🟠 HIGH (tidak dipanggil di `/pdf` untuk `input`/`viewer`) | P1 |
| `POST /api/pres/decks/:id/file` | 1 (UI `pres-extra.js`) + API langsung | 🟠 HIGH | P1 |
| `POST /api/persiapan/:pid/steps` & `/delete` | 1 (UI `persiapan.html`) + API langsung | 🟡 MEDIUM | P2 |
| `KEY_RE` (`src/routes/pres.js`) | 4 | 🟢 LOW | P3 |

---

## 7. Historical Context

**Perubahan pada Kontrol Keamanan / Integritas yang Sebelumnya Ada:**
1. `src/routes/persiapan.js:555-558` — Kunci rencana awal hanya untuk Admin (ditambahkan di `b48d21a`, dilonggarkan di `3947d10` untuk Input/PIC dengan kompensasi wajib alasan & riwayat).
2. `src/routes/persiapan.js:613` — Larangan menghapus syarat yang sudah ada realisasi (ditambahkan di `b48d21a`, dilonggarkan di `3947d10` dengan kompensasi wajib alasan ≥ 5 huruf & log audit).
3. `src/routes/pres.js:208` — Regex `KEY_RE` diperluas di `e220079` untuk mendukung karakter non-ASCII pada kode proyek (aman terhadap SQL injection karena parameterized query).

Tidak ditemukan regresi CVE atau pembukaan kembali kerentanan lama pada 4 commit ini.

---

## 8. Recommendations

### Immediate (Sebelum Dipakai Luas di Produksi)
- [ ] **Perbaiki HIGH-1 (`src/routes/pres.js:372`):** Terapkan pengecekan `!isAdmin(req.user) && !canManageDeckRow(req.user, row)` pada `GET /api/pres/decks/:id/pdf` dan validasi `Number.isInteger(id)`.
- [ ] **Perbaiki HIGH-2 (`src/routes/pres.js:346-363`):** Tolak unggahan ulang jika `ready === true`, hapus `pdf_drive_id` lama sebelum menimpa, validasi `id`, dan catat `audit()`.

### Before Next Release
- [ ] **Perbaiki MEDIUM-1 (`src/routes/persiapan.js:536, 608-628`):** Wajibkan alasan saat mengosongkan `actEnd`; gunakan `prepForWrite()` dan bungkus `audit_log` + `update pres_issues` + `delete from prep_steps` dalam satu transaksi DB.
- [ ] **Perbaiki MEDIUM-2 (`src/routes/pres.js:376-409`):** Tambahkan caching/deduplikasi saat menyusun ulang PDF dari JPEG dan perketat parsing marker di `jpegSize()`.

### Technical Debt
- [ ] **Perbaiki LOW-1 & LOW-2 (`src/routes/pres.js:158, 519, 525`):** Pisahkan pencarian bertingkat pada `resolveProjectId()` dan selaraskan validasi karakter kode proyek di `PUT /api/pres/set`.
- [ ] Tambahkan skrip uji otomatis (minimal smoke test otorisasi role `admin`/`input`/`viewer`/`kontraktor`) untuk rute `/api/pres/*` dan `/api/persiapan/*`.

---

## 9. Analysis Methodology

- **Strategy:** FOCUSED (177 file codebase → analisis penuh 100% file berubah + 1-hop dependencies: `src/middleware/auth.js`, `src/server.js`, `db/migrations/023-persiapan.sql`).
- **Techniques Applied:** Diff review baris-per-baris, `git log` / histori perubahan kontrol integritas, perhitungan blast radius (jumlah callers), pemeriksaan cakupan tes, dan pemodelan adversarial untuk endpoint HIGH RISK.
- **Limitations:**
  - Tidak dilakukan pengujian runtime terhadap database PostgreSQL aktif atau Google Drive API (review statis).
  - `git fetch origin` tidak dapat dijalankan dari sandbox tanpa akses jaringan; review didasarkan pada state lokal `main` (`bcebbc1`, sudah sinkron dengan `origin/main` terakhir).
- **Confidence:** **HIGH** untuk 4 commit dalam cakupan (`6947c4c..bcebbc1`), **MEDIUM** untuk interaksi runtime dengan Google Drive dan middleware reverse proxy di Coolify.
