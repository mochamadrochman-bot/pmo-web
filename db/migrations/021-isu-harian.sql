-- Isu Manajemen (9 Des 2026): bidang EPCC, log update harian, dan tindak lanjut per isu.
-- Data isu tetap satu sumber di pres_issues (dipakai juga oleh mode presentasi).

alter table pres_issues add column if not exists bidang text not null default 'Umum';
create index if not exists pres_issues_bidang_idx on pres_issues (project_id, bidang);

-- Log harian. Hanya ditambah, tidak diubah: log hari yang sudah lewat menjadi dasar rekap per Week.
create table if not exists pres_issue_updates (
  id            bigserial primary key,
  issue_id      bigint not null references pres_issues(id) on delete cascade,
  tgl           date not null,
  week          integer,
  jenis         text not null default 'update' check (jenis in ('update', 'nihil', 'koreksi')),
  progress      text not null default '',
  status_before text not null default '',
  status_after  text not null default '',
  next_step     text not null default '',
  target_before date,
  target_after  date,
  alasan        text not null default '',
  created_by    text,
  created_at    timestamptz not null default now()
);
create index if not exists pres_issue_updates_issue_idx on pres_issue_updates (issue_id, tgl, id);

-- Tindak lanjut: progres isu = jumlah tindak lanjut selesai dari total.
create table if not exists pres_issue_actions (
  id         bigserial primary key,
  issue_id   bigint not null references pres_issues(id) on delete cascade,
  title      text not null,
  pic        text not null default '',
  target     date,
  status     text not null default 'Belum' check (status in ('Belum', 'Proses', 'Selesai')),
  bukti      text not null default '',
  done_at    timestamptz,
  created_by text,
  created_at timestamptz not null default now(),
  updated_by text,
  updated_at timestamptz not null default now()
);
create index if not exists pres_issue_actions_issue_idx on pres_issue_actions (issue_id, id);
