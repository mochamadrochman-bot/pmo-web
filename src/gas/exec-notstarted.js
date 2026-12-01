'use strict';

/**
 * Monthly Executive · proyek yang BELUM MULAI pada periode terpilih (1 Des 2026).
 *
 * Masalah: proyek yang week 1-nya jatuh SETELAH akhir bulan periode (mis. Pabrik Soda Ash W1 = 21 Des 2026,
 * Owner Scope Proyek NPK W1 = 10 Nov 2026) tetap dihitung "berjalan" di Oktober 2026 — status At risk,
 * cut-off W-7 / W-1, plan 0 %. Karena plan 0 (bukan kosong), bobot investasinya (Soda Ash ±75 %) ikut menarik
 * progres portofolio terbobot dan tren bulanan ke bawah.
 *
 * Aturan baru: proyek dianggap belum mulai pada bulan m bila tanggal mulai jadwal mingguannya (W1) jatuh setelah
 * akhir bulan m (week cut-off < 1). Untuk bulan tsb:
 *   - execProgress_ mengembalikan plan/actual kosong (notStarted) → tidak ikut progres terbobot, tren, SPI, CPI
 *     (juga berlaku untuk bagian Keuangan & pencapaian di Weekly yang memakai execProgress_);
 *   - baris proyek: stage 'BELUM_MULAI', status 'Belum mulai', keterangan "mulai <tanggal W1>"; karena stage
 *     bukan 'BERJALAN', proyek tidak masuk hitungan proyek berjalan, kartu, narasi ringkasan, dan slide presentasi.
 * Tabel realisasi keuangan tidak diubah (memakai stage dari lifecycle; realisasinya memang 0).
 */

const GS_PATCHES = [
  {
    file: 'Code',
    find: 'function execProgress_(db, p, m) {\n  const info = weeklyInfo_(db, p);\n',
    replace: 'function execProgress_(db, p, m) {\n  const info = weeklyInfo_(db, p);\n' +
      '  if (info.startDate && weekForDate_(info.startDate, monthEnd_(m)) < 1) return { plan: null, actual: null, pending: false, notStarted: true, startDate: info.startDate };\n',
  },
  {
    file: 'Code',
    find: "    const done = life.stage !== 'BERJALAN';\n",
    replace: "    const done = life.stage !== 'BERJALAN';\n" +
      "    const notStarted = !done && !!prog.notStarted;\n" +
      "    const startText = notStarted && prog.startDate ? 'mulai ' + prog.startDate.getDate() + ' ' + MONTHS_ID_[prog.startDate.getMonth()] + ' ' + prog.startDate.getFullYear() : '';\n",
  },
  {
    file: 'Code',
    find: "      stage: life.stage,\n      stageLabel: life.stageLabel,\n      finishText: life.finishText,\n      timing: life.timingCurrent ? life.timingCurrent.label : '',\n",
    replace: "      stage: notStarted ? 'BELUM_MULAI' : life.stage,\n      stageLabel: notStarted ? 'Belum mulai' : life.stageLabel,\n" +
      "      finishText: notStarted ? '' : life.finishText,\n      timing: notStarted ? startText : (life.timingCurrent ? life.timingCurrent.label : ''),\n",
  },
  {
    file: 'Code',
    find: '      status: done ? life.stageLabel : prog.pending',
    replace: "      status: done ? life.stageLabel : notStarted ? 'Belum mulai' : prog.pending",
  },
];

const HTML_PATCHES = [
  {
    // Tabel Pencapaian progress: stage selain BERJALAN dulu selalu dibaca "Selesai".
    file: 'ExecutiveDashboard',
    find: "if(stage!=='BERJALAN')meta.push('<span class=\"ok\">'+(stage==='DITUTUP'?'Ditutup':'Selesai')",
    replace: "if(stage!=='BERJALAN')meta.push('<span class=\"'+(stage==='BELUM_MULAI'?'cw':'ok')+'\">'+(stage==='DITUTUP'?'Ditutup':stage==='BELUM_MULAI'?'Belum mulai':'Selesai')",
  },
];

module.exports = { GS_PATCHES, HTML_PATCHES };
