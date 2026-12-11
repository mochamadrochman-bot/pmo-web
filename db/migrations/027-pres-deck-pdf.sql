-- 11 Des 2026: simpan file PDF asli materi presentasi supaya bisa diunduh kembali.
-- Materi lama (sebelum migrasi ini) tidak punya file asli; unduhannya disusun ulang dari gambar halaman.
alter table pres_decks add column if not exists pdf bytea;
alter table pres_decks add column if not exists pdf_drive_id text;
alter table pres_decks add column if not exists pdf_size integer;
