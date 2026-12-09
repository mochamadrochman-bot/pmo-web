-- Proyek Persiapan · Tahap 5 Early work mode Mandiri (9 Des 2026).
-- Paket pekerjaan lingkup EPCC yang dijalankan sebelum Effective Date (soil investigation, site preparation, …).
-- Mode Mandiri: tahap dan bobot sendiri, tanpa baseline EPCC; tidak menulis ke EPCC Control maupun Week 1.

create table if not exists early_packages (
  id              bigserial primary key,
  project_id      text not null,
  name            text not null,
  mode            text not null default 'MANDIRI' check (mode in ('MANDIRI', 'TERHUBUNG')),
  status          text not null default 'PENGADAAN' check (status in ('PENGADAAN', 'MENUNGGU_IZIN', 'BERJALAN', 'SELESAI', 'DITAHAN')),
  status_note     text not null default '',   -- alasan Ditahan / catatan perubahan status
  pelaksana       text not null default '',   -- subkontraktor / pelaksana
  pic             text not null default '',
  plan_start      date,                       -- EW-1 = minggu (Senin) yang memuat tanggal ini
  plan_end        date,
  act_start       date,
  act_end         date,
  permit_override text not null default '',   -- pengecualian izin mulai oleh Admin (alasan)
  permit_override_by text,
  urut            integer not null default 0,
  note            text not null default '',
  created_by      text,
  created_at      timestamptz not null default now(),
  updated_by      text,
  updated_at      timestamptz not null default now()
);
create index if not exists early_packages_project on early_packages (project_id);

-- Tahap progres dan bobotnya (total 100).
create table if not exists early_stages (
  id          bigserial primary key,
  package_id  bigint not null references early_packages(id) on delete cascade,
  name        text not null,
  bobot       numeric not null default 0,
  urut        integer not null default 0
);
create index if not exists early_stages_pkg on early_stages (package_id);

-- Rencana kumulatif paket per EW (persen 0–100).
create table if not exists early_plan (
  package_id  bigint not null references early_packages(id) on delete cascade,
  ew          integer not null,
  plan_pct    numeric not null,
  primary key (package_id, ew)
);

-- Izin mulai: empat pemeriksaan dengan bukti.
create table if not exists early_permits (
  package_id  bigint not null references early_packages(id) on delete cascade,
  check_key   text not null check (check_key in ('k3', 'akses', 'alat', 'titik')),
  done        boolean not null default false,
  bukti       text not null default '',
  tanggal     date,
  catatan     text not null default '',
  by_user     text,
  at          timestamptz not null default now(),
  primary key (package_id, check_key)
);

-- Isian mingguan EW: progres kumulatif per tahap, K3, kendala, foto.
create table if not exists early_weekly (
  id            bigserial primary key,
  package_id    bigint not null references early_packages(id) on delete cascade,
  ew            integer not null,
  progress      jsonb not null default '{}'::jsonb,   -- { stage_id: persen kumulatif }
  tenaga_kerja  integer,
  jam_kerja     numeric,
  kecelakaan    integer,
  safety_talk   integer,
  kendala       text not null default '',
  tindak_lanjut text not null default '',
  foto          jsonb not null default '[]'::jsonb,   -- [{ url, cap }]
  created_by    text,
  created_at    timestamptz not null default now(),
  updated_by    text,
  updated_at    timestamptz not null default now(),
  unique (package_id, ew)
);
