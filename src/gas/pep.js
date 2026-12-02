'use strict';

/**
 * Project Execution Plan (PEP) · R8 (29 Nov 2026)
 * Halaman ?page=pep di kerangka halaman lama (pola visual3d.js), menu di grup M1 setelah Master Schedule.
 * Templat virtual: pep.html ("Pep"). Data & API: src/routes/pep.js & src/lib/pep.js.
 */

const fs = require('node:fs');
const path = require('node:path');
const { PEP_PDF_JS } = require('./pep-pdf');

const PEP_HTML = fs.readFileSync(path.join(__dirname, 'pep.html'), 'utf8')
  .replace('<!-- PEP_PDF_JS -->', '<script>\n' + PEP_PDF_JS + '\n</' + 'script>');
const PEP_ICON = '<path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2"/><rect x="9" y="3" width="6" height="4" rx="1"/><path d="M9 12h6M9 16h4"/>';
const PEP_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + PEP_ICON + '</svg>';

const GS_PATCHES = [
  {
    file: 'Code',
    find: "  if (page === 'live') {",
    replace: "  if (page === 'pep') {\n" +
      "    const template = HtmlService.createTemplateFromFile('Pep');\n" +
      "    template.appUrl = ScriptApp.getService().getUrl();\n" +
      "    template.initialProjectName = e && e.parameter ? (e.parameter.project || '') : '';\n" +
      "    return withFavicon_(template.evaluate())\n" +
      "      .setTitle(APP_TITLE + ' — Project Execution Plan (PEP)')\n" +
      "      .addMetaTag('viewport', 'width=device-width, initial-scale=1');\n" +
      "  }\n" +
      "  if (page === 'live') {",
  },
];

const HTML_PATCHES = [
  {
    // Portal · Modul 1 (#tileDash): tombol Project Execution Plan tepat setelah Master Schedule.
    file: 'Portal',
    find: 'Master Schedule &amp; Realisasi</button><button type="button" class="pri" onclick="go(\'weekly\')">',
    replace: 'Master Schedule &amp; Realisasi</button><button type="button" class="pri" onclick="go(\'pep\')"><i class="ic">' + PEP_SVG + '</i>Project Execution Plan (PEP)</button><button type="button" class="pri" onclick="go(\'weekly\')">',
  },
  {
    // Sidebar M1: tombol "Project Execution Plan" tepat setelah Master Schedule.
    file: 'AccountMenu',
    find: "      buckets.m2.push(liveBtn);\n    }\n",
    replace: "      buckets.m2.push(liveBtn);\n    }\n" +
      "    (function(){\n" +
      "      var pb=document.createElement('button');pb.type='button';pb.className='nav';pb.setAttribute('title','Project Execution Plan (PEP)');\n" +
      "      pb.innerHTML='<i class=\"ic\">" + PEP_SVG.replace(/'/g, "\\'") + "</i><span>Project Execution Plan</span>';\n" +
      "      if(/[?&]page=pep\\b/i.test(location.search))pb.classList.add('active');\n" +
      "      pb.onclick=function(){window.pmoGoWithProject('pep')};\n" +
      "      var at=-1;buckets.m1.forEach(function(x,i){if(/Master Schedule/i.test(String(x.getAttribute&&x.getAttribute('title')||x.textContent||'')))at=i});\n" +
      "      buckets.m1.splice(at>=0?at+1:buckets.m1.length,0,pb)})();\n",
  },
  {
    // Menu halaman (ponsel / menu akun) di grup M1.
    file: 'AccountMenu',
    find: "['master','Master Schedule','gantt','Jadwal & realisasi semua proyek'],['weekly','Weekly Progress','trend']]});",
    replace: "['master','Master Schedule','gantt','Jadwal & realisasi semua proyek'],['pep','Project Execution Plan','pep','15 komponen PEP & lampiran kontrak'],['weekly','Weekly Progress','trend']]});",
  },
  {
    file: 'AccountMenu',
    find: ",home:'<path d=\"M3 11",
    replace: ",pep:'" + PEP_ICON + "',home:'<path d=\"M3 11",
  },
];

module.exports = { PEP_HTML, GS_PATCHES, HTML_PATCHES };
