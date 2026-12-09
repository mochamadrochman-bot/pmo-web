-- Proyek Persiapan · Tahap 3 Agenda (9 Des 2026).
-- Agenda otomatis dibaca dari sub-syarat & tahap (tidak disimpan); tabel ini hanya untuk kegiatan manual.

create table if not exists prep_agenda (
  id          bigserial primary key,
  project_id  text not null,
  title       text not null,
  kategori    text not null default 'tim' check (kategori in ('lap', 'syarat', 'tim', 'ed')),
  tgl_mulai   date,
  tgl_selesai date,
  unsure      boolean not null default false,   -- "Belum ada tanggal pasti": tampil di bawah kalender
  pic         text not null default '',
  note        text not null default '',
  created_by  text,
  created_at  timestamptz not null default now(),
  updated_by  text,
  updated_at  timestamptz not null default now()
);
create index if not exists prep_agenda_project_idx on prep_agenda (project_id, tgl_mulai);

-- Nama empat kategori agenda per proyek: [{key, name}] (key tetap: lap, syarat, tim, ed).
alter table prep_projects add column if not exists agenda_cats jsonb;
