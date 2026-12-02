-- Tambah kolom terjemahan bahasa Inggris opsional untuk Lapis 1 Ketentuan Bab PEP (Opsi A)
alter table pep_bab add column if not exists ketentuan_en text;
