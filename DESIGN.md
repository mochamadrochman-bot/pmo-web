# DESIGN.md — Sistem Desain PMO Web (PT Petrokimia Gresik)

> **Kontrak visual tunggal** untuk seluruh halaman **WEB DASHBOARD PMO — MULTI PROYEK** (`https://pmopetrokimia.tech`).
> Disusun mengikuti struktur 9 bagian `VoltAgent/awesome-design-md` agar **Claude** dan **Antigravity** menghasilkan antarmuka yang konsisten di seluruh modul lama (`legacy/*` via `HTML_PATCHES`), modul baru (`src/gas/*.html`), halaman Admin (`views/layout.ejs`), maupun mode Presentasi.
>
> **Prinsip utama:** `GEMINI.md` dan `docs/HANDOVER.md` mengatur *cara kerja & arsitektur kode*; **`DESIGN.md` mengatur bagaimana setiap halaman harus terlihat, terasa, dan berperilaku secara visual.**

---

## 1. Visual Theme & Atmosphere

- **Identitas & Suasana:** Dashboard eksekutif rekayasa & infrastruktur korporat (*data-dense enterprise*), tenang, bersih, dan terpercaya. Dirancang untuk dibaca cepat dalam rapat Direksi (proyektor 16:9), kerja harian PIC proyek (desktop), dan pemantauan cepat di lapangan (ponsel).
- **Kepadatan Visual:** Informatif tetapi terstruktur — tidak kosong seperti *landing page* pemasaran, namun tidak sesak seperti *spreadsheet* mentah. Setiap angka penting punya ruang bernapas yang konsisten.
- **4 Tema Resmi (Wajib didukung seluruh komponen baru & hasil patch):**
  1. **Biru (`data-accent="blue"`, bawaan):** Korporat tenang, kanvas abu-biru lembut (`#f2f5f9`), sidebar biru tua (`#0B3A66`).
  2. **Sage (`data-accent="sage"`):** Hijau botanikal kalem, kanvas hijau-krem tipis (`#F3F7EC`), sidebar hijau hutan (`#0F2A1D`).
  3. **Mocha (`data-accent="mocha"`):** Hangat editorial, kanvas krem-kertas (`#FFF9F0`), sidebar coklat espresso (`#3B2A1F`).
  4. **Gelap (`data-theme="dark"`):** Kontras nyaman untuk ruangan redup/presentasi, kanvas biru-kelam (`#0e1a27`), permukaan kartu `#152435`.
- **Sumber Teknis Token:**
  - Token dasar & skala ukuran: `legacy/PmoCore.html` (dimuat via `<?!= include('PmoCore') ?>`).
  - Override 3 tema terang, sidebar berwarna, hero, dan presentasi: `src/gas/nav-theme.js`.
  - Halaman Admin Center (`/admin/*`, `/arsip`, `/akun/*`): `views/layout.ejs`.

---

## 2. Color Palette & Roles

Seluruh komponen **wajib memakai variabel CSS** (token semantik), bukan kode hex mentah.

### 2.1 Permukaan, Teks & Aksen per Tema

| Token CSS | Peran UI | Biru (Default) | Sage | Mocha | Gelap (`dark`) |
|---|---|---|---|---|---|
| `--bg` | Latar kanvas halaman | `#f2f5f9` | `#F3F7EC` | `#FFF9F0` | `#0e1a27` |
| `--card` | Permukaan panel & kartu utama | `#ffffff` | `#ffffff` | `#ffffff` | `#152435` *(Admin: `#172a3b`)* |
| `--tint` | Permukaan sekunder (baris zebra, kotak info) | `#f4f8fc` | `#F7FAF2` | `#FFFCF7` | `#1a2c3f` |
| `--soft` | Aksen latar lembut (hover nav, ikon badge) | `#e8f3fb` | `#E3EED4` | `#EDE3D4` | `#1b3550` |
| `--line` | Garis tepi (border 1px) & pemisah tabel | `#e0e8f0` | `#D3DFCC` | `#EDE3D4` | `#263b4f` |
| `--ink` | Teks isi utama | `#132b43` | `#0F2A1D` | `#3B2A1F` | `#e3ecf4` |
| `--navy` | Judul halaman, angka KPI, teks penekanan | `#073b63` | `#0F2A1D` | `#3B2A1F` | `#d9ecfa` |
| `--muted` | Label sekunder, keterangan, timestamp | `#5b7085` | `#4F6B52` | `#7A5C46` | `#9bb0c3` |
| `--pri` | Aksi utama (tombol primer, nav aktif, garis aktual) | `#0f5fa8` | `#375534` | `#6F4E37` | `#1f6db3` |
| `--pri-ink` | Teks tautan & teks beraksen tema | `#0f5fa8` | `#375534` | `#6F4E37` | `#8fcaf6` |
| `--pmo-side` | Latar sidebar (mode terang) | `#0B3A66` | `#0F2A1D` | `#3B2A1F` | *(ikut `--card`)* |
| `--c1` / `--pri2` | Seri grafik sekunder (garis Plan / Rencana) | `#087fc1` | `#6B9071` | `#B08968` | `#4aa3dd` |

### 2.2 Warna Semantik Status PMO (Terkunci — Tidak Ikut Aksen Tema)

Warna status memiliki arti bisnis tetap di seluruh dashboard:

| Status / Kondisi | Token Teks | Token Latar | Token Garis | Aturan Bisnis PMO |
|---|---|---|---|---|
| **Baik / On Track / Aman** | `--ok` (`#14724f` / dark `#4fd1a0`) | `--ok-bg` (`#dcf5e9` / dark `#12372b`) | `--ok-line` (`#a9e2c7` / dark `#1f5c47`) | Deviasi `≥ 0%`; Cadangan ED `≥ 5 hari`; Geser CPM `≤ 0 hari`; Termin di bawah/seimbang fisik. |
| **Waspada / At Risk** | `--warn` (`#8f6100` / dark `#f0c35a`) | `--warn-bg` (`#fff0bd` / dark `#3a2f12`) | `--warn-line` (`#f0d577` / dark `#5c4a1b`) | Deviasi `0% s.d. −2%`; Cadangan ED `0–4 hari`; Geser CPM `1–7 hari`; Pita "MODE UJI COBA". |
| **Kritis / Critical / Gagal** | `--bad` (`#c0302f` / dark `#ff8c86`) | `--bad-bg` (`#ffe3df` / dark `#3d1d20`) | `--bad-line` (`#f5b4ad` / dark `#6a2f33`) | Deviasi `< −2%` (`CRITICAL_DEVIATION`); Cadangan ED `< 0 hari`; Geser CPM `> 7 hari`; Jalur kritis terlambat. |

- **Kategori kelompok proyek:** Pengembangan (aksen biru/tema `--pri`), Investasi Rutin (hijau `--ok`), Sub-proyek (label turunan `Sub-proyek · [induk]` memakai `--muted`/`--tint`).
- **Pembulatan sebelum pewarnaan:** Nilai deviasi wajib dibulatkan **2 desimal** sebelum menentukan tanda `+/−` dan warna (mencegah `−0,00%` tampil merah).

---

## 3. Typography Rules

- **Font Keluarga Utama:** `Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif` (`var(--font-ui)`).
- **Font Angka (Wajib pada semua KPI, tabel, persentase, mata uang, tanggal):** `font-variant-numeric: tabular-nums` (`var(--font-num)`), rata kanan (`text-align: right`) di dalam tabel agar koma desimal sejajar vertikal.
- **Batas Ketebalan (Maksimal 3 bobot aktif per halaman):**
  - `400` (Regular) — teks narasi, sel tabel isi, keterangan.
  - `600` (Semibold) — tombol, label input, nama proyek, tab, header tabel.
  - `700` (Bold) — judul halaman, judul panel, nilai KPI. *(Hindari `800`/`900` pada komponen baru; cukup bedakan dengan ukuran dan warna `--navy`.)*
- **Skala Ukuran Resmi (`PmoCore.html`):**

| Peran | Token / Ukuran | Line-Height | Bobot | Penggunaan |
|---|---|---|---|---|
| Nilai KPI / Angka Hero | `--t-2xl` (`26px`) / `--t-xl` (`20px`) | `1.15–1.2` | `700` | Angka utama kartu KPI & ringkasan eksekutif |
| Judul Halaman (`h1` / `.crumbs h2`) | `19px–22px` | `1.25` | `700` | Judul topbar & hero banner |
| Judul Panel (`.ph h3` / `h2`) | `--t-md` (`15px–16px`) | `1.3` | `700` | Kepala kartu/seksi |
| Isi Utama & Tabel | `--t-sm` (`13.5px–14px`) | `1.5` | `400–500` | Paragraf, baris daftar, sel tabel, input |
| Meta, Kicker, Header Tabel | `--t-xs` (`12px`) | `1.4` | `600` | Timestamp, unit, header kolom, catatan kaki |

- **Batas Bawah Ukuran:** Jangan membuat teks isi di bawah **`12px`** (label mikro lama `11px` hanya ditoleransi pada badge/kicker uppercase pendek, jangan ditambah pada komponen baru).
- **Format Lokal Indonesia:**
  - Angka: pemisah ribuan titik (`.`), desimal koma (`,`) — contoh `83,05%`, `Rp 161,6 M`, `627.328,6` (juta rupiah).
  - Nama proyek: selalu lewat `pmoProjName()`.
  - **Pengecualian Dokumen Cetak Formal (PDF PEP):** Menggunakan `Arial`, teks & garis hitam `#000`, judul bab tengah kapital (diatur terpisah di `src/gas/pep-pdf.js`).

---

## 4. Component Stylings

### 4.1 Panel & Kartu (`.panel`, `.kpi`)
- Latar `var(--card)`, garis tepi `1px solid var(--line)`, sudut membulat `var(--r)` = **`14px`** (seragam lintas halaman via `PmoCore.html`), bayangan halus `var(--shadow)`.
- Kepala panel (`.ph`): padding `14px 18px`, garis bawah `1px solid var(--line)`, ikon `30×30px` berlatar `var(--soft)` dengan `border-radius: 9px`, judul `15px` warna `var(--navy)`, keterangan kanan `.hint` warna `var(--muted)`.
- Isi panel (`.pb`): padding `16px 18px`.
- **Kartu KPI:** Label singkat di atas (`12px`, `--muted`), angka besar di tengah (`20–26px`, `--navy`, `tabular-nums`), baris konteks/badge status di bawah.

### 4.2 Hero Banner (`.hero`, `.pep-hero`)
- Memakai foto latar proyek/modul dengan lapisan gradien gelap yang **otomatis berganti mengikuti tema** (`blue`, `sage`, `mocha`, `dark`).
- Sudut `16px`, teks putih `#fff`, subteks memakai warna aksen terang tema (`--pmo-side-mut` / setara), tidak menaruh terlalu banyak chip status yang sudah tampil di kartu KPI di bawahnya.

### 4.3 Tombol (`.btn`)
- Ukuran standar (`PmoCore.html`): `min-height: 40px` (`44px` pada layar sentuh `@media (pointer: coarse)`), `padding: 0 16px`, `border-radius: 10px`, `font-size: 13px`, `font-weight: 600`.
- Ukuran kecil (`.btn.sm`): `min-height: 32px` (`36px` layar sentuh), `padding: 0 10px`, `font-size: 12.5px`.
- **Varian:**
  - *Primer* (`.btn.primary` / `.btn.pri`): latar `var(--pri)`, teks `#fff`, border `var(--pri)`. Maksimal **1 tombol primer** per konteks/dialog.
  - *Sekunder* (`.btn`): latar `var(--card)`, border `1px solid var(--line)`, teks `var(--ink)`; hover ke `var(--soft)` + border `var(--pri)`.
  - *Bahaya / Hapus* (`.btn.danger`): teks `var(--bad)`, border transparan merah; aksi hapus wajib disertai konfirmasi eksplisit.
- **Label tombol:** Mulai dengan kata kerja spesifik (*Simpan laporan*, *Unggah file*, *Kelola proyek*, *Cetak PDF*) — hindari label generik (*OK*, *Submit*, *Proses*).

### 4.4 Badge & Pil Status (`.st`, `.badge`, `.dev-pill`)
- Bentuk seragam (`PmoCore.html`): `padding: 2px 9px`, `border-radius: 99px`, `font-weight: 700`, `line-height: 1.5`, `white-space: nowrap`.
- Warna memakai pasangan semantik (`--ok-bg`/`--ok`, `--warn-bg`/`--warn`, `--bad-bg`/`--bad`, atau `--tint`/`--muted` untuk netral).

### 4.5 Input, Select & Toolbar Filter
- Tinggi `38px–40px`, sudut `9px–10px`, border `1px solid var(--line)`, latar `var(--bg)` atau `var(--card)`, teks `var(--ink)`.
- Fokus wajib jelas: `outline: 2px solid var(--pri); outline-offset: -1px` atau `2px`.
- Setiap input wajib memiliki `<label>` terlihat (placeholder hanya contoh format, bukan pengganti label).

### 4.6 Tabel Data
- Pembungkus `.tbl-card` / `.tscroll` (`overflow-x: auto` di dalam wadah, bukan overflow halaman).
- Header `<th>`: latar `var(--th)` atau `var(--tint)`, teks `12px`, `font-weight: 700`, `color: var(--muted)`, `white-space: nowrap`.
- Baris isi `<td>`: padding `10px 13px`, garis bawah `1px solid var(--line)`, hover latar `var(--tint)`.
- Kolom angka & persentase: rata kanan + `tabular-nums`. Baris Subtotal/Total memakai latar `var(--soft)` atau `var(--tint)` dengan `font-weight: 700`.
- Tabel yang ramah ponsel diberi class `table.pmo-cards` + `data-label` agar otomatis berubah menjadi kartu di `≤ 760px`.

### 4.7 Navigasi, Dialog & Kamus Istilah
- **Sidebar (`aside.side`):** Lebar desktop `268px` (ciut `76px`), akordeon per grup modul, latar `var(--pmo-side)` di mode terang. Di `≤ 900px` berubah menjadi *slide-over drawer* dengan `.scrim`.
- **Modal / Dialog:** Maksimal satu jendela bertab bila ada beberapa aksi pengelolaan (pola `#mKelola` di Proyek Persiapan), bukan deretan banyak tombol/modal terpisah. Di ponsel berubah menjadi *bottom sheet*.
- **Kamus Istilah (`gloss.js`):** Ikon `(i)` hanya muncul di label pendek (≤ 48 huruf), **tidak** di narasi, tombol, menu, sidebar, atau slide presentasi, dan disembunyikan saat cetak (`@media print`).

---

## 5. Layout Principles

- **Skala Spasi (kelipatan 4px, `PmoCore.html`):**
  - `--sp-1: 4px` (jarak ikon–teks / mikro)
  - `--sp-2: 8px` (jarak antar tombol/chip)
  - `--sp-3: 12px` (jarak kartu EPCC/DocControl & mode HP)
  - `--sp-4: 16px` (jarak kartu Executive/Weekly & padding standar)
  - `--sp-5: 20px` / `--sp-6: 24px` (padding konten halaman desktop)
  - `--sp-8: 32px` (jarak antar bagian besar)
- **Kaidah Kesimetrian Jarak (`spacing-fix.js`):**
  - **Jarak vertikal antar-kartu = jarak horizontal (`gap`) antar-kartu pada halaman yang sama.**
  - Executive & Weekly: **`16px`** (desktop), **`12px`** (HP).
  - EPCC & Document Control: **`12px`**.
- **Lebar Maksimum Konten:**
  - Dashboard utama (`.content`): `max-width: 1680px` (PEP: `1380px`, Admin `main`: `1280px`), `width: 100%; margin: 0 auto`.
  - Shell luar (`html`, `body`, `.app`, `aside.side`, `header.topbar`) **tidak dibatasi `max-width`**.
- **Container Queries untuk Blok Dua Kolom:**
  - Blok padat yang bisa tampil di kolom sempit atau mode presentasi (contoh `.wfx-col` di `weekly-fin.js`) wajib menggunakan CSS `container-type: inline-size` agar tata letak menyesuaikan lebar kolomnya sendiri, bukan lebar layar.

---

## 6. Depth & Elevation

Filosofi elevasi PMO Web adalah **Border-First, Shadow-Light**:

1. **Lapisan 0 — Kanvas (`--bg`):** Latar belakang halaman.
2. **Lapisan 1 — Permukaan Datar (`--card` + `1px solid var(--line)`):** Panel, kartu KPI, tabel, toolbar. Pemisahan utama berasal dari garis tepi 1px dan kontras `--card` terhadap `--bg`, didukung bayangan sangat lembut (`--shadow`).
3. **Lapisan 2 — Permukaan Bersarang (`--tint` / `--soft`):** Kotak info di dalam panel, header tabel, baris subtotal — **tanpa bayangan tambahan**.
4. **Lapisan 3 — Mengambang (Sticky Topbar, Dropdown, Modal, Lightbox, Presentasi):** Topbar memakai `backdrop-filter: blur(8px)` + `var(--topbar)` + border bawah 1px; modal/drawer/popup memakai bayangan elevasi tegas untuk memisahkan dari latar.

---

## 7. Do's and Don'ts

### Yang WAJIB Dilakukan (Do's)
- **Pakai prefiks CSS unik per modul** untuk semua class baru (`pep-`, `wkdv-`, `wfx-`, `ppv-`, `ppx-`, `mu-`, `xg-`) agar tidak bentrok dengan class pendek lama seperti `.dev`, `.bar`, `.st`.
- **Pakai token CSS** (`var(--pri)`, `var(--navy)`, `var(--card)`, `var(--line)`, `var(--ok)`, `var(--warn)`, `var(--bad)`) dan uji tampilannya di **minimal 3 mode: Biru (terang), Sage/Mocha, dan Gelap**.
- **Pecah tag penutup HTML** (`'<' + '/body>'`, `'<' + '/style>'`, `'<' + '/script>'`) jika berada di dalam string JS pada template/patch.
- **Sediakan `tabular-nums`** pada seluruh angka KPI, tabel keuangan, dan progres.
- **Hormati `@media (prefers-reduced-motion: reduce)`** dengan menonaktifkan transisi/animasi non-esensial.

### Yang DILARANG (Don'ts)
- **JANGAN mengedit folder `legacy/` secara langsung.** Semua perubahan tampilan halaman lama wajib lewat `HTML_PATCHES` di `src/gas/*.js` yang didaftarkan di `src/gas/runtime.js`.
- **JANGAN menulis warna biru *hardcoded*** (`#0f5fa8`, `#073b63`, `#087fc1`, `#38bdf8`, `#7dd3fc`) di komponen atau grafik SVG baru — ini merusak tema `Sage`, `Mocha`, dan `Gelap`.
- **JANGAN menambahkan `!important` sembarangan** kecuali pada override tema/spasi yang sudah terdokumentasi alasannya.
- **JANGAN memakai dekorasi "AI slop":** gradien pelangi pada tombol, *glassmorphism* buram pada kartu data, bayangan tebal bertumpuk, atau ilustrasi kartun pada *empty state*.
- **JANGAN membuat *horizontal overflow* di tingkat halaman (`375px`–`1280px`).** Tabel lebar harus digulir di dalam wadahnya (`.tscroll`) atau menjadi `table.pmo-cards`.
- **JANGAN menaruh tombol aksi interaktif mengambang di dalam slide presentasi** — pengaturan filter/susunan slide diletakkan di layar *"Siapkan presentasi"*.

---

## 8. Responsive Behavior & Presentation Mode

### 8.1 Breakpoint Resmi
| Mode | Ukuran Layar | Perilaku Tata Letak |
|---|---|---|
| **Ponsel (Narrow)** | `≤ 760px` (dan `html.m-mode`) | 1 kolom; sidebar tersembunyi (drawer + `.scrim`); `table.pmo-cards` berubah jadi kartu; modal menjadi *bottom sheet*; tombol min `44px`; bilah aksi bawah berada di atas menu bawah HP. |
| **Tablet (Medium)** | `761px – 900px` | Sidebar jadi *drawer* geser; grid 2 kolom meluruh ke 1 kolom bila sempit; topbar menyembunyikan nama panjang akun. |
| **Desktop (Wide)** | `≥ 901px` / `1280px+` | Sidebar tetap `268px` (bisa diciutkan ke `76px`); grid multi-kolom aktif; lebar konten maksimal `1280px–1680px`. |

### 8.2 Mode Presentasi (Rapat Direksi)
- Target kanvas slide: lebar desain **`1280px`** (rasio 16:9). Slide baru (seperti seri `ppx-` di `prep-view.js`) harus muat 1 layar tanpa *scroll* internal; bila dibuka di ponsel, bungkus dengan `.tscroll` (`min-width: 1180px`) agar slide tetap utuh diperkecil.
- Latar sampul & penutup mengikuti tema aktif (`presCss()` di `src/gas/nav-theme.js`).
- Ikon kamus `(i)` dan tombol pengeditan disembunyikan otomatis saat presentasi aktif.

---

## 9. Agent Prompt Guide

### 9.1 Referensi Cepat Saat Membuat / Mengubah UI
Sebelum menulis CSS atau HTML baru untuk `pmo-web`, gunakan kontrak berikut:

```text
Patuhi DESIGN.md di root proyek:
- Gunakan token CSS dari legacy/PmoCore.html & src/gas/nav-theme.js (--bg, --card, --tint, --soft, --line, --ink, --navy, --muted, --pri, --pri-ink, --ok, --warn, --bad).
- Jangan hardcode warna biru; pastikan lolos 4 tema (blue, sage, mocha, dark).
- Pakai prefiks CSS unik untuk modul ini; jangan edit legacy/ langsung.
- Pakai Inter, maks 3 bobot (400/600/700), ukuran >= 12px, tabular-nums untuk angka.
- Gaya border-first (1px solid var(--line), radius 14px untuk panel, 10px untuk tombol, 99px untuk badge).
- Jarak vertikal = jarak horizontal (16px Executive/Weekly, 12px EPCC/HP).
- Tidak ada horizontal overflow di 375px maupun 1280px; tombol sentuh >= 44px.
```

### 9.2 Peta File Desain Utama di Repositori
| Keperluan | Lokasi File |
|---|---|
| Token warna dasar, skala huruf/spasi/radius, `.btn`, `.st`, `pmo-cards` | `legacy/PmoCore.html` *(baca saja, jangan edit langsung)* |
| 4 tema (`blue`, `sage`, `mocha`, `dark`), sidebar berwarna, presentasi | `src/gas/nav-theme.js` |
| Kaidah jarak vertikal antar-kartu | `src/gas/spacing-fix.js` |
| Tema & komponen halaman Admin Center | `views/layout.ejs` |
| Contoh modul baru sesuai standar shell & hero | `src/gas/pep.html`, `src/gas/isu.html`, `src/gas/persiapan.html` |
| Contoh slide presentasi modern (`ppx-`) | `src/gas/prep-view.js` |
| Verifikasi sintaks, patch, halaman rakitan & CPM | `scripts/verify.js` |

### 9.3 Checklist Visual Sebelum Melapor Selesai
1. Tidak ada warna biru *hardcoded* yang bocor di tema `Sage`, `Mocha`, atau `Gelap`.
2. Seluruh angka/persen/rupiah memakai `tabular-nums` dan format Indonesia (koma desimal).
3. Warna deviasi mengikuti aturan `≥ 0` hijau, `0 s.d. −2` oranye, `< −2` merah (dibulatkan 2 desimal).
4. Jarak vertikal antar-kartu sejajar dengan `gap` horizontal halaman tersebut.
5. Tidak ada teks bertumpuk atau *horizontal overflow* di `375px` (HP), `1280px` (laptop), dan mode Presentasi.
6. `node scripts/verify.js` lolos 100% (0 `gas_patch_miss`).
