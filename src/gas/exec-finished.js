'use strict';

/**
 * Monthly Executive · proyek yang SELESAI sebelum week cut-off tidak lagi "Menunggu cut-off" (4 Des 2026).
 *
 * Contoh: Dermaga A selesai di November 2026 pada W104, sedangkan week cut-off November = W105. Input mingguan
 * memang berhenti di week selesai, sehingga weeklyReadyFor_ (latestWeek >= cut-off week) tidak pernah terpenuhi:
 * proyek tampil di "Menunggu cut-off mingguan", progres fisik dihitung 4/5, dan progresnya kosong (pending).
 *
 * Aturan baru: bila proyek berstatus SELESAI/DITUTUP dan tanggal selesai (atau tutup) jatuh paling lambat di akhir
 * bulan m, input mingguan dianggap lengkap untuk bulan m begitu sudah mencapai week selesai (finishWeek; tanpa
 * finishWeek cukup ada input). Progres bulan itu lalu diambil dari week terakhir (monthlyProgress_ sudah memakai
 * week aktual terakhir bila cut-off week melewati input, maksimal 4 week).
 * Proyek berjalan dan proyek yang selesai SETELAH bulan m tetap memakai aturan lama.
 */

const GS_PATCHES = [
  {
    file: 'Code',
    find: '  const cw = cutWeekOf_(db, p, m), need = info.maxWeek ? Math.min(cw, info.maxWeek) : cw;\n  return need >= 1 && info.latestWeek >= need;\n',
    replace: '  const cw = cutWeekOf_(db, p, m), need = info.maxWeek ? Math.min(cw, info.maxWeek) : cw;\n' +
      '  if (need >= 1 && info.latestWeek >= need) return true;\n' +
      '  db._life = db._life || {};\n' +
      '  const life = db._life[p.id] || (db._life[p.id] = projectLifecycle_(db, p));\n' +
      '  const end = life.finishDate || life.closeDate;\n' +
      '  if (life.stage !== \'BERJALAN\' && end && end <= monthEnd_(m)) return info.latestWeek >= Math.max(1, Math.min(need, life.finishWeek || need));\n' +
      '  return false;\n',
  },
];

module.exports = { GS_PATCHES };
