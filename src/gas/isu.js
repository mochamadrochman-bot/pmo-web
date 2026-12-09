'use strict';

/**
 * Isu Manajemen (9 Des 2026): halaman ?page=isu di kerangka halaman lama (pola pep.js / visual3d.js).
 * Templat virtual: isu.html ("Isu"). Data & API: src/routes/isu.js (+ /api/pres/issues untuk buat/ubah isu).
 * Menu: sidebar M1 tepat setelah Weekly Progress, menu ponsel, tile Portal Modul 1, Ctrl K (nav-theme.js).
 * Tidak tampil untuk akun Kontraktor (halaman juga ditolak server lewat KONTRAKTOR_PAGES).
 */

const fs = require('node:fs');
const path = require('node:path');

const ISU_HTML = fs.readFileSync(path.join(__dirname, 'isu.html'), 'utf8');
const ISU_ICON = '<path d="M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z"/><path d="M12 9v4M12 17h.01"/>';
const ISU_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ISU_ICON + '</svg>';
const KTR_ROLE = "(function(){try{var u=JSON.parse(sessionStorage.getItem('pmoUser')||'null');return String(u&&u.role||'').trim().toUpperCase()}catch(e){return ''}})()";

const GS_PATCHES = [
  {
    file: 'Code',
    find: "  if (page === 'live') {",
    replace: "  if (page === 'isu') {\n" +
      "    const template = HtmlService.createTemplateFromFile('Isu');\n" +
      "    template.appUrl = ScriptApp.getService().getUrl();\n" +
      "    template.initialProjectName = e && e.parameter ? (e.parameter.project || '') : '';\n" +
      "    template.initialIssue = e && e.parameter ? String(e.parameter.issue || '').replace(/[^0-9]/g, '') : '';\n" +
      "    return withFavicon_(template.evaluate())\n" +
      "      .setTitle(APP_TITLE + ' — Isu Manajemen')\n" +
      "      .addMetaTag('viewport', 'width=device-width, initial-scale=1');\n" +
      "  }\n" +
      "  if (page === 'live') {",
  },
];

const HTML_PATCHES = [
  {
    // Portal · Modul 1 (#tileDash): tombol Isu Manajemen tepat setelah Weekly Progress.
    file: 'Portal',
    find: '<i class="ic" data-ic="trend"></i>Weekly Progress</button>',
    replace: '<i class="ic" data-ic="trend"></i>Weekly Progress</button><button type="button" class="pri pmo-isu-tile" onclick="go(\'isu\')"><i class="ic">' + ISU_SVG + '</i>Isu Manajemen</button>',
  },
  {
    // Sidebar M1: tombol "Isu Manajemen" tepat setelah Weekly Progress (di halaman Weekly: setelah grup menu Weekly).
    file: 'AccountMenu',
    find: "      buckets.m2.push(liveBtn);\n    }\n",
    replace: "      buckets.m2.push(liveBtn);\n    }\n" +
      "    (function(){\n" +
      "      if(" + KTR_ROLE + "==='KONTRAKTOR')return;\n" +
      "      var ib=document.createElement('button');ib.type='button';ib.className='nav';ib.setAttribute('title','Isu Manajemen');\n" +
      "      ib.innerHTML='<i class=\"ic\">" + ISU_SVG.replace(/'/g, "\\'") + "</i><span>Isu Manajemen</span>';\n" +
      "      if(/[?&]page=isu\\b/i.test(location.search))ib.classList.add('active');\n" +
      "      ib.onclick=function(){window.pmoGoWithProject('isu')};\n" +
      "      var at=-1;buckets.m1.forEach(function(x,i){if((wkWrap&&x===wkWrap)||x.id==='navWeekly'||x.id==='weeklyMenuToggle'||/Weekly Progress/i.test(String(x.getAttribute&&x.getAttribute('title')||x.textContent||'')))at=i});\n" +
      "      buckets.m1.splice(at>=0?at+1:buckets.m1.length,0,ib)})();\n",
  },
  {
    // Menu halaman (ponsel / menu akun) di grup M1, setelah Weekly Progress.
    file: 'AccountMenu',
    find: "['pep','Project Execution Plan','pep','15 komponen PEP & lampiran kontrak'],['weekly','Weekly Progress','trend']]});",
    replace: "['pep','Project Execution Plan','pep','15 komponen PEP & lampiran kontrak'],['weekly','Weekly Progress','trend'],['isu','Isu Manajemen','isu','Isu per bidang, update harian & tindak lanjut']]});",
  },
  {
    file: 'AccountMenu',
    find: ",home:'<path d=\"M3 11",
    replace: ",isu:'" + ISU_ICON + "',home:'<path d=\"M3 11",
  },
];

// Banner hero desktop (selaras pep-hero.js).
HTML_PATCHES.push(...require('./isu-hero').ISU_HERO_PATCHES);

module.exports = { ISU_HTML, GS_PATCHES, HTML_PATCHES };
