'use strict';

/**
 * Proyek Persiapan · Tahap 2 Kesiapan ED (9 Des 2026): halaman ?page=persiapan (pola isu.js / pep.js).
 * Templat virtual: persiapan.html ("Persiapan"). Data & API: src/routes/persiapan.js.
 * Menu: sidebar M1 tepat setelah Isu Manajemen, menu ponsel, tile Portal Modul 1, Ctrl K (nav-theme.js).
 * Tidak tampil untuk akun Kontraktor (halaman juga ditolak server lewat KONTRAKTOR_PAGES).
 */

const fs = require('node:fs');
const path = require('node:path');

const PREP_HTML = fs.readFileSync(path.join(__dirname, 'persiapan.html'), 'utf8');
const PREP_ICON = '<path d="M5 21V4"/><path d="M5 4h11l-1.5 4L16 12H5"/>';
const PREP_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + PREP_ICON + '</svg>';
const KTR_ROLE = "(function(){try{var u=JSON.parse(sessionStorage.getItem('pmoUser')||'null');return String(u&&u.role||'').trim().toUpperCase()}catch(e){return ''}})()";

const GS_PATCHES = [
  {
    file: 'Code',
    find: "  if (page === 'live') {",
    replace: "  if (page === 'persiapan') {\n" +
      "    const template = HtmlService.createTemplateFromFile('Persiapan');\n" +
      "    template.appUrl = ScriptApp.getService().getUrl();\n" +
      "    template.initialProjectName = e && e.parameter ? (e.parameter.project || '') : '';\n" +
      "    return withFavicon_(template.evaluate())\n" +
      "      .setTitle(APP_TITLE + ' — Proyek Persiapan')\n" +
      "      .addMetaTag('viewport', 'width=device-width, initial-scale=1');\n" +
      "  }\n" +
      "  if (page === 'live') {",
  },
];

const HTML_PATCHES = [
  {
    // Portal · Modul 1: tombol Proyek Persiapan tepat setelah Isu Manajemen.
    file: 'Portal',
    find: 'Isu Manajemen</button>',
    replace: 'Isu Manajemen</button><button type="button" class="pri pmo-prep-tile" onclick="go(\'persiapan\')"><i class="ic">' + PREP_SVG + '</i>Proyek Persiapan</button>',
  },
  {
    // Sidebar M1: tombol "Proyek Persiapan" tepat setelah Isu Manajemen (atau Weekly Progress).
    file: 'AccountMenu',
    find: "      buckets.m2.push(liveBtn);\n    }\n",
    replace: "      buckets.m2.push(liveBtn);\n    }\n" +
      "    (function(){\n" +
      "      if(" + KTR_ROLE + "==='KONTRAKTOR')return;\n" +
      "      var pb=document.createElement('button');pb.type='button';pb.className='nav';pb.setAttribute('title','Proyek Persiapan');\n" +
      "      pb.innerHTML='<i class=\"ic\">" + PREP_SVG.replace(/'/g, "\\'") + "</i><span>Proyek Persiapan</span>';\n" +
      "      if(/[?&]page=persiapan\\b/i.test(location.search))pb.classList.add('active');\n" +
      "      pb.onclick=function(){window.pmoGoWithProject('persiapan')};\n" +
      "      var at=-1;buckets.m1.forEach(function(x,i){var t=String(x.getAttribute&&x.getAttribute('title')||x.textContent||'');if(/Isu Manajemen/i.test(t)||(at<0&&((wkWrap&&x===wkWrap)||x.id==='navWeekly'||/Weekly Progress/i.test(t))))at=i});\n" +
      "      buckets.m1.splice(at>=0?at+1:buckets.m1.length,0,pb)})();\n",
  },
  {
    file: 'AccountMenu',
    find: "['isu','Isu Manajemen','isu','Isu per bidang, update harian & tindak lanjut']]});",
    replace: "['isu','Isu Manajemen','isu','Isu per bidang, update harian & tindak lanjut'],['persiapan','Proyek Persiapan','prep','Kesiapan Effective Date proyek baru']]});",
  },
  {
    file: 'AccountMenu',
    find: ",home:'<path d=\"M3 11",
    replace: ",prep:'" + PREP_ICON + "',home:'<path d=\"M3 11",
  },
];

HTML_PATCHES.push(...require('./prep-hero').PREP_HERO_PATCHES);

module.exports = { PREP_HTML, GS_PATCHES, HTML_PATCHES };
