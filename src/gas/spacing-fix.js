'use strict';

/**
 * Jarak vertikal antar card (29 Nov 2026).
 *
 * Kaidah: jarak vertikal antar card = jarak horizontal (gap) antar card di halaman yang sama.
 *   Weekly & Monthly Executive Review: 16px (sama dengan .grid gap/margin-top halaman itu; mode HP 12px).
 *   EPCC (Engineering, Procurement, Construction, Commissioning) & Document Control: 12px (= .grid gap/margin-top 12px).
 *
 * Titik yang sebelumnya menempel (diukur di halaman hasil patch lengkap, Chrome headless):
 *   - Weekly: #sec-profil (dibuat .prof-h oleh pres-proj.js, kehilangan .grid margin-top), #sec-hl, #sec-prog
 *     → pres-proj.js memberi margin-bottom, sehingga sisi atasnya 0 terhadap KPI / Kurva S.
 *   - Monthly: #content (Story Lapangan + Ringkasan) langsung di bawah banner periode/notice (0px).
 *   - EPCC/DocControl: baris .kpis langsung disusul panel/blok non-.grid (0px), mis. "Ringkasan status dokumen".
 * CSS disisipkan sebelum </body> (setelah CSS include AccountMenu/pres-proj) dan !important hanya pada properti margin.
 */

const css = (rules) => `<style id="pmo-spacing-fix">\n${rules}\n</style>\n`;

const WEEKLY = css([
  '#sec-profil.prof-h,#sec-hl,#sec-prog{margin-top:16px!important;margin-bottom:0!important}',
  'html.m-mode #sec-profil.prof-h,html.m-mode #sec-hl,html.m-mode #sec-prog{margin-top:12px!important}',
].join('\n'));

const MONTHLY = css([
  '#content{margin-top:16px}',
  '#exTopSplit{margin-bottom:16px}',
  'html.m-mode #content{margin-top:12px}',
].join('\n'));

const EPCC = css([
  // Baris KPI → blok berikutnya yang bukan .grid (yang .grid sudah punya margin-top 12px sendiri).
  'html:not(.m-mode) .kpis+:not(.grid):not(script):not(style){margin-top:12px!important}',
  // Panel tingkat atas setelah .grid/.panel/.kpis (bukan item di dalam .grid/.kpis, agar baris grid tidak bergeser).
  'html:not(.m-mode) :not(.grid):not(.kpis)>:is(.grid,.panel,.kpis)+.panel{margin-top:12px}',
].join('\n'));

const SPACING_PATCHES = [
  { file: 'Dashboard', find: '</body>', replace: WEEKLY + '</body>' },
  // ExecutiveDashboard punya 2 '</body>' (yang pertama di dalam string template cetak); '</head>' pertama = head asli.
  { file: 'ExecutiveDashboard', find: '</head>', replace: MONTHLY + '</head>' },
  { file: 'Engineering', find: '</body>', replace: EPCC + '</body>' },
  { file: 'Epcc', find: '</body>', replace: EPCC + '</body>' },
  { file: 'DocControl', find: '</body>', replace: EPCC + '</body>' },
];

module.exports = { SPACING_PATCHES };
