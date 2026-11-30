'use strict';

/**
 * Presentasi Bulanan (ManagementReport): forecast selesai per fase DIHAPUS (30 Nov 2026).
 *
 * Alasan: forecast per fase dihitung aiForecast_() dari laju realisasi 6 minggu terakhir.
 * Pada awal kurva S (progres fase < 1%), laju sangat kecil sehingga ekstrapolasi linier
 * menghasilkan tanggal tidak masuk akal (contoh Fosfat: Procurement "Forecast Agu 2040",
 * Construction "Forecast Okt 2046"). Kolom/bar forecast diganti status aktual saja:
 * "Selesai <bulan>" / "Berjalan sejak <bulan>" / "Belum mulai".
 *
 * Kurva S keseluruhan (out.scurve.forecast) tidak diubah di sini.
 */

const GS_PATCHES = [
  {
    file: 'ReportApi',
    find: "        let fc = null; try { fc = aiForecast_(plan, act, start); } catch (e) { fc = null; }\n        const fw = fc && fc.mid ? Math.max(fc.mid, w + 1) : pf;\n        row.forecast = [row.actual[1], wEndIso(Math.max(fw, w + 1))]; row.finish = row.forecast[1];",
    replace: "        // forecast per fase dihapus (report-noforecast.js): fase berjalan hanya menampilkan aktual s.d. periode laporan\n        row.ongoing = true; row.finish = row.actual[1];",
  },
];

const HTML_PATCHES = [
  // Tabel timeline di editor Presentasi Bulanan
  {
    file: 'ManagementReport',
    find: "<th>Aktual / forecast</th>",
    replace: "<th>Aktual</th>",
  },
  {
    file: 'ManagementReport',
    find: "t.done?'Selesai '+fdm(t.finish):t.notStarted?'Belum mulai':'Forecast '+fdm(t.finish)",
    replace: "t.done?'Selesai '+fdm(t.finish):t.notStarted?'Belum mulai':'Berjalan sejak '+fdm(t.actual?t.actual[0]:t.plan[0])",
  },
  // Slide timeline (Gantt) PowerPoint: tanpa legenda & bar forecast
  {
    file: 'ManagementReport',
    find: "[[GREY,'Plan'],[ACT,'Actual'],[FC,'Forecast']].forEach(",
    replace: "[[GREY,'Plan'],[ACT,'Actual']].forEach(",
  },
  {
    file: 'ManagementReport',
    find: "['P','A/F'].forEach(",
    replace: "['P','A'].forEach(",
  },
  {
    file: 'ManagementReport',
    find: "let e2=bar(t.actual,yy,ACT);const e3=bar(t.forecast,yy,FC);const e=e3||e2;\n      if(e&&!t.notStarted)lab(fm(t.finish),e,yy);",
    replace: "const e=bar(t.actual,yy,ACT);\n      if(e&&t.done)lab(fm(t.finish),e,yy);",
  },
];

module.exports = { GS_PATCHES, HTML_PATCHES };
