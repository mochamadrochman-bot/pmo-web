-- Proyek tahap Persiapan · Tahap 2 Kesiapan Effective Date (9 Des 2026).
-- Tabel sendiri per kode proyek: tidak mengubah status proyek atau data Google Sheets.

create table if not exists prep_projects (
  project_id    text primary key,
  active        boolean not null default true,
  info          text not null default '',      -- mis. "Kontrak EPCC, PKG dan Rekind"
  tgl_pemenang  date,                          -- pemenang tender ditetapkan
  tgl_kontrak   date,                          -- tanda tangan kontrak
  rencana_ed    date,                          -- rencana awal ED (jadwal ajuan kontraktor), tidak diubah
  target_ed     date not null,                 -- tanggal yang dikejar; perubahan lewat prep_ed_history
  ed_aktual     date,
  created_by    text,
  created_at    timestamptz not null default now(),
  updated_by    text,
  updated_at    timestamptz not null default now()
);

-- Syarat ED (parent_id kosong) dan sub-syarat (parent_id = syarat). kind disiapkan untuk tahap berikutnya.
create table if not exists prep_steps (
  id           bigserial primary key,
  project_id   text not null,
  parent_id    bigint references prep_steps(id) on delete cascade,
  kind         text not null default 'SYARAT' check (kind in ('SYARAT', 'KONTRAK', 'EARLY')),
  name         text not null,
  urut         integer not null default 0,
  plan_start   date,                -- rencana awal: dikunci setelah terisi
  plan_end     date,
  upd_end      date,                -- update / perkiraan selesai terbaru
  upd_unsure   boolean not null default false,  -- "Belum pasti"
  act_start    date,
  act_end      date,
  status       text not null default 'Belum' check (status in ('Belum', 'Proses', 'Selesai', 'Terhambat')),
  pic          text not null default '',
  after_id     bigint references prep_steps(id) on delete set null,  -- harus selesai sesudah sub-syarat ini
  bukti        text not null default '',
  created_by   text,
  created_at   timestamptz not null default now(),
  updated_by   text,
  updated_at   timestamptz not null default now()
);
create index if not exists prep_steps_project_idx on prep_steps (project_id, parent_id, urut, id);

-- Riwayat perubahan tanggal / status sub-syarat (rencana awal tetap, perubahan dicatat di sini).
create table if not exists prep_step_history (
  id         bigserial primary key,
  step_id    bigint not null references prep_steps(id) on delete cascade,
  field      text not null,
  old_value  text not null default '',
  new_value  text not null default '',
  alasan     text not null default '',
  by_user    text,
  at         timestamptz not null default now()
);
create index if not exists prep_step_history_idx on prep_step_history (step_id, at);

-- Target ED: Admin mengubah langsung, PIC mengusulkan (disetujui / ditolak Admin).
create table if not exists prep_ed_history (
  id          bigserial primary key,
  project_id  text not null,
  old_target  date,
  new_target  date not null,
  alasan      text not null default '',
  status      text not null default 'DISETUJUI' check (status in ('DIUSULKAN', 'DISETUJUI', 'DITOLAK')),
  by_user     text,
  at          timestamptz not null default now(),
  decided_by  text,
  decided_at  timestamptz
);
create index if not exists prep_ed_history_idx on prep_ed_history (project_id, at);

-- Isu bidang Syarat ED dapat dikaitkan ke syarat yang tertahan.
alter table pres_issues add column if not exists prep_step_id bigint;
