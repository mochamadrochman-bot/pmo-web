-- Project Execution Plan (PEP) · R8 (29 Nov 2026)
-- Seluruh data PEP disimpan di tabel Postgres berprefiks pep_ (terpisah dari gas_sheets)
-- agar aman dari sinkronisasi/impor Google Sheets 15 menit.

create table if not exists pep_docs (
  project_id     text not null,
  rev            integer not null default 0,
  status         text not null default 'DRAF'
                 check (status in ('DRAF', 'DIAJUKAN', 'DISAHKAN', 'DIGANTI')),
  alasan         text not null default 'awal',
  snapshot       jsonb,
  submitted_by   text,
  submitted_at   timestamptz,
  approved_by    text,
  approved_at    timestamptz,
  signed_file_id text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  primary key (project_id, rev)
);

create index if not exists pep_docs_project_idx on pep_docs (project_id, rev desc);

create table if not exists pep_bab (
  project_id  text not null,
  rev         integer not null default 0,
  bab         smallint not null check (bab between 1 and 15),
  ketentuan   text not null default '',
  sumber      jsonb not null default '[]'::jsonb,
  catatan     text not null default '',
  lengkap     boolean not null default false,
  updated_by  text,
  updated_at  timestamptz not null default now(),
  primary key (project_id, rev, bab)
);

create index if not exists pep_bab_project_idx on pep_bab (project_id, rev);

create table if not exists pep_kontrak (
  project_id  text primary key,
  data        jsonb not null default '{}'::jsonb,
  updated_by  text,
  updated_at  timestamptz not null default now()
);

create table if not exists pep_termin (
  id          bigserial primary key,
  project_id  text not null,
  no          integer not null,
  bulan       text not null default '',
  pct_cum     numeric(8,4),
  pct         numeric(8,4),
  nilai       numeric(18,2),
  um_potong   numeric(18,2),
  pph         numeric(18,2),
  bersih      numeric(18,2),
  milestone   text not null default '',
  catatan     text not null default '',
  updated_at  timestamptz not null default now(),
  unique (project_id, no)
);

create index if not exists pep_termin_project_idx on pep_termin (project_id, no);

create table if not exists pep_bobot (
  id          bigserial primary key,
  project_id  text not null,
  bidang      text not null check (bidang in ('E', 'P', 'C', 'COM')),
  disiplin    text not null default '',
  tahap       text not null default '',
  bobot       numeric(8,4) not null default 0,
  sumber      text not null default '',
  updated_at  timestamptz not null default now()
);

create index if not exists pep_bobot_project_idx on pep_bobot (project_id, bidang);

create table if not exists pep_register (
  id          bigserial primary key,
  project_id  text not null,
  jenis       text not null check (jenis in ('RISIKO', 'INTERFACE', 'CHANGE', 'PUNCH', 'K3')),
  no          text not null default '',
  judul       text not null default '',
  data        jsonb not null default '{}'::jsonb,
  status      text not null default 'TERBUKA',
  pic         text not null default '',
  due         date,
  created_by  text,
  created_at  timestamptz not null default now(),
  updated_by  text,
  updated_at  timestamptz not null default now()
);

create index if not exists pep_register_project_idx on pep_register (project_id, jenis, id);
