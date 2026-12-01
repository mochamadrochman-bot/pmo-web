-- Master Schedule · lintasan kritis baseline yang dibekukan (2 Des 2026, docs/MS-CPM-KONSEP.md §5).
-- MS_BASELINE hanya menyimpan kode + tanggal; jaringan revisi baseline terhapus setelah dua impor
-- berikutnya. Karena itu jalur penentu dihitung server (kode MSC yang sama dengan halaman) saat
-- revisi aktif = revisi baseline, lalu disimpan di sini. Tabel terpisah dari gas_sheets agar tidak
-- tertimpa sinkron Google Sheets.
create table if not exists ms_cp_baseline (
  project_id  text not null,
  base_rev    integer not null,
  data        jsonb not null,
  created_at  timestamptz not null default now(),
  primary key (project_id, base_rev)
);
