-- Proyek Persiapan · Tahap 4 Fondasi status Persiapan (9 Des 2026).
-- Pengajuan dan konfirmasi Effective Date aktual. Status proyek sendiri ada di DATA BULANAN (STATUS_PROYEK);
-- tabel ini hanya mencatat pengajuan PIC dan siapa yang mengonfirmasi.

alter table prep_projects add column if not exists ed_usul         date;        -- ED aktual yang diajukan (belum dikonfirmasi)
alter table prep_projects add column if not exists ed_bukti        text not null default '';
alter table prep_projects add column if not exists ed_catatan      text not null default '';
alter table prep_projects add column if not exists ed_alasan       text not null default '';  -- alasan Admin bila syarat belum lengkap
alter table prep_projects add column if not exists ed_usul_by      text;
alter table prep_projects add column if not exists ed_usul_at      timestamptz;
alter table prep_projects add column if not exists ed_confirmed_by text;
alter table prep_projects add column if not exists ed_confirmed_at timestamptz;
