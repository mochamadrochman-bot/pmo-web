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
  /* Modul 5 · daftar bulan laporan (getMgmtReportList, dipakai Buat Laporan Bulanan & presentasi bulanan).
   * - Bulan terakhir proyek selesai = bulan yang cut-off-nya mencakup week selesai (bukan otomatis bulan sesudah
   *   tanggal selesai): Dermaga A selesai W104 di November → daftar berhenti di November, tanpa "Desember · berjalan".
   *   Bila week selesai jatuh setelah cut-off bulan itu (mis. selesai 28 Nov), bulan berikutnya tetap ikut.
   * - Bulan sejak week selesai dianggap siap bila input mingguan sudah sampai week selesai
   *   (tidak lagi "input mingguan belum lengkap"). */
  {
    file: 'ReportApi',
    find: "    let fk = tk; try { const L = projectLifecycle_(db, p); const f = L.finishDate || L.closeDate; if (f) fk = Math.min(tk, f.getFullYear() * 12 + f.getMonth() + 1); } catch (e) {}\n",
    replace: "    let fk = tk, finW = 0, finK = null; const CL0 = mrCutLinks_(db, p); try { const L = projectLifecycle_(db, p); const f = L.finishDate || L.closeDate; if (f && L.stage !== 'BERJALAN') { let k = f.getFullYear() * 12 + f.getMonth(); finW = L.finishWeek || weekForDate_(info.startDate, f); const fm = db.monthly.months.find(function(m) { return m.year * 12 + m.month === k; }); if (fm && finW > mrCutWeek_(db, p, fm, CL0)) k += 1; finK = k; fk = Math.min(tk, k); } else if (f) fk = Math.min(tk, f.getFullYear() * 12 + f.getMonth() + 1); } catch (e) {}\n",
  },
  {
    file: 'ReportApi',
    find: "return { key: monthKey_(m), label: m.label, done: monthEnd_(m) <= today, ready: lw >= need, needWeek: need }; });",
    replace: "const fin = finK !== null && m.year * 12 + m.month >= finK && finW > 0 && lw >= Math.min(need, finW); return { key: monthKey_(m), label: m.label, done: monthEnd_(m) <= today, ready: lw >= need || fin, needWeek: fin ? Math.min(need, finW) : need }; });",
  },
];

module.exports = { GS_PATCHES };
