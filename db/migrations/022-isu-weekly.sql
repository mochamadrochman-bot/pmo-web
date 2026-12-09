-- Isu Manajemen tahap 2 (9 Des 2026): progres tindak lanjut, perubahan progres di log harian,
-- dan sambungan ke Weekly Progress (centang per Week + salinan Week yang sudah lewat).

-- Progres (0–100 %) tiap rencana tindak lanjut. Progres isu = rata-rata progres tindak lanjutnya.
alter table pres_issue_actions add column if not exists progress smallint not null default 0;
update pres_issue_actions set progress = 100 where status = 'Selesai' and progress < 100;

-- Perubahan progres tindak lanjut yang dicatat bersama update harian: [{id, title, from, to}].
alter table pres_issue_updates add column if not exists act_changes jsonb not null default '[]'::jsonb;

-- Centang "ikut Weekly" per proyek & Week (diisi dari Input Progress Mingguan). Tanpa baris = ikut.
-- Tanpa foreign key: catatan tetap ada walau isu dihapus.
create table if not exists pres_issue_weekly (
  project_id text not null,
  week       integer not null,
  issue_id   bigint not null,
  included   boolean not null default true,
  set_by     text,
  set_at     timestamptz not null default now(),
  primary key (project_id, week, issue_id)
);

-- Salinan Concern isu & rekap per Week. Dibuat otomatis 7 hari setelah Week berakhir, supaya Weekly lama
-- tidak berubah bila isu diubah kemudian. Mengubah centang Week itu di Input menghapus salinan (dibuat ulang).
create table if not exists pres_issue_weekly_snap (
  project_id text not null,
  week       integer not null,
  data       jsonb not null,
  locked_at  timestamptz not null default now(),
  primary key (project_id, week)
);
