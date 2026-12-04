'use strict';

/**
 * Modul 5 · Laporan Bulanan & presentasi: realisasi keuangan bernilai 0 tetap dihitung sebagai laporan bulan itu (4 Des 2026).
 *
 * Masalah: Conveyor Unloading Bahan Baku November 2026 sudah diisi di Input Progress Bulanan, tetapi realisasi
 * termin, IDC dan PM cost bulan itu memang 0. mrFinance_ hanya menganggap bulan "ada laporan" bila salah satu
 * nilai ≠ 0, sehingga laporan jatuh ke Oktober dengan catatan "data November 2026 belum tersedia".
 * Perbaikan: bulan laporan juga dianggap tersedia bila Input Progress Bulanan bulan itu sudah disimpan
 * (monthHasReport_: sel biaya terisi, termasuk 0 — aturan yang sama dengan kelengkapan Monthly Executive Review).
 * Bulan yang benar-benar belum diisi tetap memakai bulan terakhir yang ada laporannya.
 */

const GS_PATCHES = [
  {
    file: 'ReportApi',
    find: '  if (!has(m)) for (let i = i0 - 1; i >= 0 && i >= i0 - 12; i--) if (has(M.months[i])) { mf = M.months[i]; break; }\n',
    replace: '  const filled = function(mm) { try { return monthHasReport_(db, p, mm); } catch (e) { return false; } };\n' +
      '  if (!has(m) && !filled(m)) for (let i = i0 - 1; i >= 0 && i >= i0 - 12; i--) if (has(M.months[i])) { mf = M.months[i]; break; }\n',
  },
  {
    file: 'ReportApi',
    find: '  out.noData = !has(mf);\n',
    replace: '  out.noData = !has(mf) && !filled(mf);\n',
  },
];

module.exports = { GS_PATCHES };
