'use strict';

/**
 * Monthly Executive · yang dilaporkan mengikuti CUT-OFF masing-masing bulan (1 Des 2026).
 *
 * Tambahan 4 Des 2026: monthHasCutoff_ juga false untuk bulan sebelum bulan laporan pertama (projectReportStartKey_).
 *
 * Aturan (sama dengan monthHasCutoff_ yang sudah ada di Code.gs; tanggal cut-off = MONTH_CUTOFF_DAY 25):
 *   proyek p dilaporkan pada bulan m bila tanggal cut-off bulan m minimal satu minggu setelah proyek mulai
 *   (cutoffWeek_ >= 1). Contoh Oktober 2026:
 *     - Pabrik Pupuk Fosfat (W1 25 Okt)    → belum dilaporkan; minggu 25–31 Okt digabung ke cut-off November 2026
 *     - Owner Scope Proyek NPK (W1 10 Nov) → belum dilaporkan; cut-off pertama November 2026
 *     - Pabrik Soda Ash (W1 21 Des)        → belum dilaporkan; cut-off pertama Januari 2027
 *   Proyek tanpa tanggal mulai jadwal mingguan tetap dilaporkan (perilaku lama).
 *
 * Proyek yang belum dilaporkan pada bulan terpilih:
 *   - execProgress_ kosong (notStarted) → tidak ikut progres terbobot, tren bulanan, SPI, CPI
 *     (juga dipakai bagian Keuangan & pencapaian di Weekly);
 *   - bobot investasi dihitung ulang hanya dari proyek yang dilaporkan (kolom Bobot = 100 %);
 *   - tidak muncul di daftar proyek (kartu, tabel Pencapaian progress, Download laporan, presentasi),
 *     tabel Realisasi keuangan per proyek, dan 3 Month Look Ahead;
 *   - dikirim terpisah sebagai notReported [{projectId, name, start, firstCutoff}] untuk satu kalimat di narasi.
 */

const NS_GS = String.raw`
function execFirstCutoff_(db, p, m) {
  const info = weeklyInfo_(db, p);
  if (!info.startDate) return '';
  for (let k = 1; k <= 24; k++) {
    const mm = { year: m.year + Math.floor((m.month + k) / 12), month: (m.month + k) % 12 };
    if (monthHasCutoff_(db, p, mm)) return MONTHS_ID_[mm.month] + ' ' + mm.year;
  }
  return '';
}
function execNotReported_(db, projects, rows, m) {
  return rows.filter(function(r) { return r.stage === 'BELUM_MULAI'; }).map(function(r) {
    const p = projects[r.projectIndex], s = weeklyInfo_(db, p).startDate;
    return { projectId: p.id, name: p.name,
      start: s ? s.getDate() + ' ' + MONTHS_ID_[s.getMonth()] + ' ' + s.getFullYear() : '',
      firstCutoff: execFirstCutoff_(db, p, m) };
  });
}
`;

const GS_PATCHES = [
  {
    // 4 Des 2026: bulan sebelum bulan laporan pertama proyek (projectReportStartKey_: EFEKTIF_DATE_START / tanggal
    // mulai > tgl cut-off / setelan periode laporan admin PMO_REPORT_PERIOD) juga belum dilaporkan, walaupun jadwal
    // mingguannya sudah melewati satu cut-off. Contoh: Owner Scope Proyek NPK, laporan pertama Desember 2026 →
    // tidak tampil di Monthly Executive November (peta deviasi, keuangan, look ahead, KPI).
    file: 'Code',
    find: "function monthHasCutoff_(db, p, m) {\n  const info = weeklyInfo_(db, p);\n",
    replace: "function monthHasCutoff_(db, p, m) {\n  let rsk = null; try { rsk = projectReportStartKey_(db, p); } catch (e) { rsk = null; }\n  if (rsk !== null && m.year * 12 + m.month < rsk) return false;\n  const info = weeklyInfo_(db, p);\n",
  },
  {
    file: 'Code',
    find: 'function execProgress_(db, p, m) {\n  const info = weeklyInfo_(db, p);\n',
    replace: 'function execProgress_(db, p, m) {\n  const info = weeklyInfo_(db, p);\n' +
      '  if (info.startDate && !monthHasCutoff_(db, p, m)) return { plan: null, actual: null, pending: false, notStarted: true };\n',
  },
  {
    // Bobot portofolio hanya dari proyek yang dilaporkan pada bulan terpilih.
    file: 'Code',
    find: "    invest[p.id] = v === null ? 0 : v;\n    investSum += invest[p.id];\n",
    replace: "    invest[p.id] = v === null ? 0 : v;\n    if (monthHasCutoff_(db, p, selected)) investSum += invest[p.id];\n",
  },
  {
    file: 'Code',
    find: "    const done = life.stage !== 'BERJALAN';\n",
    replace: "    const done = life.stage !== 'BERJALAN';\n    const notStarted = !done && !!prog.notStarted;\n",
  },
  {
    file: 'Code',
    find: "      stage: life.stage,\n      stageLabel: life.stageLabel,\n",
    replace: "      stage: notStarted ? 'BELUM_MULAI' : life.stage,\n      stageLabel: notStarted ? 'Belum masuk cut-off' : life.stageLabel,\n",
  },
  {
    file: 'Code',
    find: '      status: done ? life.stageLabel : prog.pending',
    replace: "      status: done ? life.stageLabel : notStarted ? 'Belum masuk cut-off' : prog.pending",
  },
  {
    file: 'Code',
    find: '    const finRows = rows.map(function(r) { return r._fin; });\n',
    replace: "    const finRows = rows.filter(function(r) { return r.stage !== 'BELUM_MULAI'; }).map(function(r, i) { r._fin.no = i + 1; return r._fin; });\n",
  },
  {
    file: 'Code',
    find: '    projects: rows,\n    financial: financial,\n',
    replace: "    projects: rows.filter(function(r) { return r.stage !== 'BELUM_MULAI'; }),\n    notReported: execNotReported_(db, projects, rows, selected),\n    financial: financial,\n",
  },
  {
    // 5 Des 2026: jumlah "Semua"/"x proyek · y selesai" hanya menghitung proyek yang dilaporkan pada bulan terpilih
    // (proyek BELUM_MULAI tidak tampil di daftar, jadi tidak ikut dihitung; disebut terpisah di catatan kartu).
    file: 'Code',
    find: '    allProjects: rows.length,\n',
    replace: "    allProjects: rows.filter(function(r) { return r.stage !== 'BELUM_MULAI'; }).length,\n",
  },
  {
    // 3 Month Look Ahead: hanya proyek yang sudah masuk cut-off periode terpilih.
    file: 'Code',
    find: 'if(!userCanAccess_(user,p)||!projectReady_(db,p).ready)return false;const current=projectLifecycle_(db,p)',
    replace: 'if(!userCanAccess_(user,p)||!projectReady_(db,p).ready)return false;if(!monthHasCutoff_(db,p,selected))return false;const current=projectLifecycle_(db,p)',
  },
];

const HTML_PATCHES = [
  {
    // Kartu Proyek berjalan: "5 proyek · 1 selesai · 2 belum masuk cut-off" (bukan 7 proyek yang mencampur proyek belum dilaporkan).
    file: 'ExecutiveDashboard',
    find: "document.getElementById('totalNote').textContent=(s.completed||s.closed)?(s.allProjects||0)+' proyek · '+((s.completed||0)+(s.closed||0))+' selesai':'Dalam cakupan akses';",
    replace: "document.getElementById('totalNote').textContent=(function(){var nr=Array.isArray(data.notReported)?data.notReported.length:0,t=[];if(s.completed||s.closed)t.push((s.allProjects||0)+' proyek',((s.completed||0)+(s.closed||0))+' selesai');if(nr)t.push(nr+' belum masuk cut-off');return t.length?t.join(' · '):'Dalam cakupan akses'})();",
  },
  {
    // Story Lapangan: simpan daftar proyek yang belum dilaporkan sebelum Story dirender (dipakai exec-story-brief.js).
    file: 'ExecutiveDashboard',
    find: 'renderBrief(data);renderExecStories(data.period);',
    replace: 'renderBrief(data);window.__execNR=Array.isArray(data.notReported)?data.notReported:[];renderExecStories(data.period);',
  },
];

module.exports = { NS_GS, GS_PATCHES, HTML_PATCHES };
