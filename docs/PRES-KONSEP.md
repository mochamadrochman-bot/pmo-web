# Presentasi (Siapkan presentasi) · konsep susunan per akun / per tim — DITUNDA

> Status: **konsep disetujui pemilik 1 Des 2026, ditunda** (ada presentasi pagi itu; jangan mengubah perilaku sebelum pemilik minta dikerjakan). Belum ada perubahan kode.

## 1. Kondisi sekarang (dari `src/routes/pres.js`, `src/gas/pres-prep.js`)
- Tabel `pres_sets` (kunci → JSON). Susunan disimpan **per halaman**, bukan per akun:
  - `executive` + `layout:executive` → satu susunan Monthly Executive Review untuk semua akun.
  - `weekly:<PROYEK>` + `layout:weekly:<PROYEK>` → satu susunan per proyek.
  - `_settings` → judul & subjudul sampul, teks penutup: **satu untuk semua halaman** (sebab subjudul "Weekly Executive Review" ikut tampil di Monthly).
  - `updated_by` hanya mencatat penyimpan terakhir, tanpa riwayat.
- Hak: Admin semua; PIC/Input hanya item proyeknya (item proyek lain dipertahankan); urutan/sembunyi slide bawaan Monthly hanya Admin; sampul hanya Admin; viewer tidak bisa menyimpan.
- Per browser (localStorage): centang "Animasi slide" dan "Lain kali langsung mulai".

## 2. Keputusan pemilik (1 Des 2026)
| Halaman | Pemilik susunan |
|---|---|
| **Monthly Executive Review** | **Admin: per akun · Viewer: per akun · PIC/Input: per tim proyek** (semua PIC/Input satu proyek berbagi satu susunan; sub-proyek ikut induk) |
| **Weekly Progress** | **Per proyek** (seperti sekarang); sampul Weekly per proyek, boleh diubah **Admin dan PIC proyeknya** |
| **Susunan bawaan** | Satu, dikelola Admin lewat tombol **"Jadikan bawaan untuk semua"** (disetujui); dipakai akun/tim yang belum menyimpan + tombol "Kembali ke bawaan" |

- PIC dengan beberapa proyek memilih **"Susunan tim: …"** di layar Siapkan presentasi (pilihan terakhir diingat) — disetujui.
- **Viewer boleh menyimpan susunan pribadi** (urut, sembunyikan, buang, ubah sampul miliknya; tidak bisa mengunggah/menambah item) — disetujui.

### Hak ubah
| | Admin | PIC/Input (tim) | Viewer |
|---|---|---|---|
| Urut / sembunyikan / buang slide | ya | ya | ya (pribadi) |
| Tambah PDF, video, 3D, slide proyek | semua proyek | proyek timnya | tidak |
| Sampul & penutup | ya | sampul timnya | pribadi |
| Jadikan bawaan untuk semua | ya | tidak | tidak |

### Konsekuensi (sudah dijelaskan ke pemilik)
- Tambahan PIC hanya muncul di susunan timnya; yang lain menambah lewat penanda "slide baru tersedia" (satu klik) atau Admin memasukkan ke bawaan.
- Saat rapat, yang tampil = susunan akun/tim yang login di laptop presentasi (termasuk tombol P).
- Perilaku "Simpan susunan" berubah: PIC tidak lagi mengubah susunan bersama, melainkan susunan timnya; Admin menyimpan ke susunan pribadinya.

## 3. Data yang sudah tersimpan (tidak boleh hilang)
- `executive` + `layout:executive` (yang disimpan Admin) → menjadi **susunan bawaan**, isi persis sama. Setelah deploy semua orang tetap melihat Monthly yang sama sampai ada yang menyimpan.
- `weekly:*` → tetap.
- `_settings` → **sampul bawaan Weekly** untuk semua proyek; Monthly memakai judul "RAPAT DIREKSI" + teks penutup yang sama, **subjudul otomatis** ("Monthly Executive Review · <periode>").
- Pengaman: saat versi baru pertama kali berjalan, semua baris `pres_sets` yang ada **disalin sekali sebagai cadangan bertanggal** (mis. `backup:2026-12-xx:<kunci>`), tidak tampil di layar.
- Tanpa migrasi skema; susunan akun/tim = baris baru di `pres_sets`; rollback = kembalikan kode.

## 4. Rencana teknis (saat dikerjakan)
- Kunci baru: `executive:u:<username>`, `executive:t:<PROYEK_INDUK>`, beserta `layout:` dan `settings:` per kunci; `settings:weekly:<PROYEK>`; `settings:executive` (bawaan Monthly). Perluas `KEY_RE`.
- `GET /api/pres/set?key=executive` → server memilih kunci efektif (akun/tim → bawaan) dan mengembalikan `scope` (pribadi/tim/bawaan) + daftar tim PIC.
- `PUT /api/pres/set` → simpan ke kunci efektif; `POST /api/pres/set/default` (Admin) menyalin ke `executive`; `DELETE` susunan pribadi/tim (Kembali ke bawaan).
- `src/gas/pres-prep.js` (via patch): label "Susunan: Pribadi / Tim Tangki SA / Bawaan", pilihan tim, tombol Kembali ke bawaan & Jadikan bawaan, viewer dapat menyimpan (tanpa tombol tambah), penanda slide baru tersedia.
- Uji wajib (§4A HANDOVER): `npm run verify`; uji server dengan data tiruan berisi `executive`, `layout:executive`, `_settings`, beberapa `weekly:*` → pastikan tampilan setelah deploy identik untuk semua peran sebelum ada yang menyimpan; uji hak per peran; cadangan dibuat sekali.
