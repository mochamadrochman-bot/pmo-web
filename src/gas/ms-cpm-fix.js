'use strict';

/**
 * Master Schedule · perbaikan CPM (30 Nov 2026) — berlaku SEKALIGUS untuk halaman Master Schedule
 * dan PEP, karena src/lib/cpm.js menjalankan modul window.MSC dari halaman HASIL PATCH ini.
 *
 * Temuan dari XML asli Tangki SA (MS Project, 5.317 aktivitas):
 * 1. Status Date di file = 19 Mei 2027 (setelah proyek selesai), padahal laporan 22–30 Nov 2026.
 *    CPM memakai data date itu → "Hitung ulang CPM" melompat ke 25 Okt 2027.
 *    → Data date dianggap tidak wajar bila setelah hari ini atau > 31 hari setelah data aktual
 *      terakhir / tanggal status; diganti tanggal status, dan ditandai (dataDateRaw).
 * 2. Float file dibulatkan ke hari → slack 0,26 hari menjadi 0 → 1 aktivitas salah dianggap kritis
 *    (1.050 vs MS Project 1.049). → Float disimpan 2 desimal; kritis = float asli ≤ 0.
 *    (Berlaku untuk impor berikutnya; data lama yang sudah tersimpan bulat tetap bulat.)
 * 3. KPI tidak menyebut sumber angka. → "Lintasan kritis · float dari MS Project/P6" atau
 *    "· hitung ulang"; "Hitung ulang CPM" diberi keterangan perkiraan + data date yang dipakai.
 * 4. fixStatus dipindah ke modul MSC (MSC.fixStatus) agar halaman dan server memakai kode yang sama.
 */

const F = 'MasterSchedule';

const HTML_PATCHES = [
  // (4) fixStatus bersama + (1) pengaman data date, diekspor dari MSC
  {
    file: F,
    find: '  return {parseFile:parseFile,cpm:cpm,validate:validate,push:push,parse:parse,fmt:fmt};\n})();',
    replace: [
      '  /* tanggal status & data date file — dipakai halaman Jadwal CPM dan server PEP (src/lib/cpm.js) */',
      '  function fixStatus(d,today){',
      "    var r=d.rev,st=r.statusDate||r.dataDate||'',mx='',n=0,ex='';",
      '    (d.acts||[]).forEach(function(a){[a[10],a[11]].forEach(function(v){if(!v)return;if(v>today){n++;if(!ex)ex=String(a[1]).trim()}else if(v>mx)mx=v})});',
      '    r.futureActs=n;r.futureEx=ex;',
      '    if(!(st&&st<=today)){if(r.dataDate&&r.dataDate<=today&&r.dataDate>mx)mx=r.dataDate;r.statusRaw=st;r.statusDate=mx||today}',
      '    /* data date tidak wajar: setelah hari ini, atau > 31 hari setelah data aktual terakhir / tanggal status */',
      "    var lim=r.statusDate&&r.statusDate>mx?r.statusDate:mx,dd=r.dataDate||'';",
      '    if(dd&&(dd>today||(lim&&parse(dd)-parse(lim)>31))){r.dataDateRaw=dd;r.dataDate=r.statusDate&&r.statusDate<=today?r.statusDate:(mx||today)}',
      '  }',
      '  return {parseFile:parseFile,cpm:cpm,validate:validate,push:push,parse:parse,fmt:fmt,fixStatus:fixStatus};',
      '})();',
    ].join('\n'),
  },
  {
    file: F,
    find: [
      '  function fixStatus(d){',
      "    var r=d.rev,today=isoOf(new Date()),st=r.statusDate||r.dataDate||'',mx='',n=0,ex='';",
      '    (d.acts||[]).forEach(function(a){[a[10],a[11]].forEach(function(v){if(!v)return;if(v>today){n++;if(!ex)ex=String(a[1]).trim()}else if(v>mx)mx=v})});',
      '    r.futureActs=n;r.futureEx=ex;',
      '    if(st&&st<=today)return;',
      '    if(r.dataDate&&r.dataDate<=today&&r.dataDate>mx)mx=r.dataDate;',
      '    r.statusRaw=st;r.statusDate=mx||today;',
      '  }',
    ].join('\n'),
    replace: '  function fixStatus(d){MSC.fixStatus(d,isoOf(new Date()))}',
  },
  // (2) float file 2 desimal saat impor (P6 & MS Project)
  {
    file: F,
    find: "isFinite(Number(a.TotalFloat)))?Math.round(num(a.TotalFloat)/hpd):'';",
    replace: "isFinite(Number(a.TotalFloat)))?r2(num(a.TotalFloat)/hpd):'';",
  },
  {
    file: F,
    find: "isFinite(Number(t.TotalSlack)))?Math.round(num(t.TotalSlack)/10/mpd):'';",
    replace: "isFinite(Number(t.TotalSlack)))?r2(num(t.TotalSlack)/10/mpd):'';",
  },
  // (2) float tidak dibulatkan saat dimuat
  {
    file: F,
    find: "a[17]=ft!==''&&isFinite(Number(ft))?Math.round(Number(ft)):null;return a}),",
    replace: "a[17]=ft!==''&&isFinite(Number(ft))?Math.round(Number(ft)*100)/100:null;return a}),",
  },
  // (2) kritis memakai float asli; (3) catat sumber float
  {
    file: F,
    find: 'var LF=back(ES,EF,fin),out=[],crit=0,early=0;',
    replace: 'var LF=back(ES,EF,fin),out=[],crit=0,early=0,nf=0;',
  },
  {
    file: F,
    find: 'var tf=done?null:(hasFile?Math.round(Number(rawTf)):(LF[i]-EF[i])),cr=!done&&tf<=0&&!cycSet[i];if(cr)crit++;',
    replace: 'var tf0=done?null:(hasFile?Number(rawTf):(LF[i]-EF[i])),tf=tf0===null?null:Math.round(tf0),cr=!done&&tf0<=0&&!cycSet[i];if(cr)crit++;if(!done&&hasFile)nf++;',
  },
  {
    file: F,
    find: 'return {rows:out,index:ix,pred:pred,succ:succ,critical:crit,',
    replace: "return {floatSrc:nf?'file':'hitung',floatFile:nf,rows:out,index:ix,pred:pred,succ:succ,critical:crit,",
  },
  // (3) label sumber angka di kartu KPI
  {
    file: F,
    find: "kpi('Lintasan kritis',N(c.critical),'float ≤ 0'+(neg?' · '+neg+' float negatif':''),c.critical?'bad':'')+",
    replace: "kpi('Lintasan kritis',N(c.critical),'float ≤ 0'+(neg?' · '+neg+' float negatif':'')+' · '+(c.floatSrc==='file'?'float dari '+E(SRC[r.source]||r.source):'hitung ulang'),c.critical?'bad':'')+",
  },
  {
    file: F,
    find: "kpi('Hitung ulang CPM',D(c.calcFinish),N(c.early)+' aktivitas bisa lebih awal')+",
    replace: "kpi('Hitung ulang CPM',D(c.calcFinish),'perkiraan dari data date '+D(m.dataDate)+(r.dataDateRaw?' (data date di file '+D(r.dataDateRaw)+' tidak wajar → dipakai tanggal status)':'')+' · '+N(c.early)+' aktivitas bisa lebih awal')+",
  },
];

module.exports = { HTML_PATCHES };
