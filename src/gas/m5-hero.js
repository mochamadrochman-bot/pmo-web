'use strict';

/**
 * Unified Hero Banner untuk 3 halaman Modul 5 · Pelaporan Manajemen (Desktop):
 * - ManagementReport.html (?page=report)      -> Presentasi Bulanan
 * - WeeklyPrint.html      (?page=weeklyprint) -> Buat Laporan Weekly
 * - MonthlyDoc.html       (?page=monthlydoc)  -> Buat Laporan Bulanan
 *
 * Fitur & Pencegahan Regresi:
 * - Melebur topbar putih (header.top), strip breadcrumb #pmoPbar, dan panel/toolbar
 *   proyek + periode menjadi 1 Unified Hero Banner tematik (/media/m5-report-banner.jpg)
 *   yang mendukung 4 tema dashboard (Biru, Sage, Mocha, Gelap).
 * - Menyediakan Modern HUD Pemilih Proyek & Periode (Bulan/Week) di Row 1 Hero,
 *   dropdown frosted-glass "Isi halaman", tombol aksi asli di kanan bawah Hero,
 *   serta sticky bar #exStuckHost saat halaman digulir.
 * - Mobile (<= 900px / html.m-mode) dan @media print dikembalikan utuh ke layout standar.
 */

const M5_HERO_CSS = String.raw`<style id="pmoM5HeroCss">
html.ex-hero-hdr{
  --ex-stuck-top:#0B3A66;--ex-stuck-sub:#0B3A66;--ex-stuck-menu:#093157;--ex-stuck-act:#1E6FC0;
  --pri:#0F5FA8;--pri2:#1F6DB3;--pri-ink:#0C5394;--navy:#073B63;
}
html.ex-hero-hdr[data-accent="sage"]:not([data-theme="dark"]){
  --ex-stuck-top:#0F2A1D;--ex-stuck-sub:#0F2A1D;--ex-stuck-menu:#123022;--ex-stuck-act:#375534;
  --pri:#375534;--pri2:#6B9071;--pri-ink:#2C4A2A;--navy:#0F2A1D;
}
html.ex-hero-hdr[data-accent="mocha"]:not([data-theme="dark"]){
  --ex-stuck-top:#3B2A1F;--ex-stuck-sub:#3B2A1F;--ex-stuck-menu:#2D1F17;--ex-stuck-act:#6F4E37;
  --pri:#6F4E37;--pri2:#B08968;--pri-ink:#5D3E29;--navy:#3B2A1F;
}
html.ex-hero-hdr[data-theme="dark"]{
  --ex-stuck-top:#0f172a;--ex-stuck-sub:#0f172a;--ex-stuck-menu:#111c33;--ex-stuck-act:#1f6db3;
  --bg:#0E1A27;--card:#152435;--paper:#152435;--tint:#1A2C3F;--ink:#E3ECF4;--muted:#9BB0C3;--line:#263B4F;
  --pri:#1F6DB3;--pri2:#38BDF8;--pri-ink:#8FCAF6;--navy:#D9ECFA;--soft:#1B3550;
}

html.ex-hero-hdr main.wrap{max-width:1540px!important;padding-top:14px!important}
#m5Hero{display:none}
#m5HeroSpacer{display:none;grid-column:1 / -1;grid-row:1;flex:none}
#m5PbarSpacer{display:none;flex:none}
html.ex-hero-hdr.ex-hdr-mounted #m5HeroSpacer{display:block}
html.ex-hero-hdr.ex-pbar-mounted #m5PbarSpacer{display:block}

/* Sembunyikan toolbar lama & tombol topbar duplikat saat Unified Hero aktif */
html.ex-hero-hdr[data-m5-page="report"] #content>.panel>.tool,
html.ex-hero-hdr[data-m5-page="weeklyprint"] main.wrap>.toolbar,
html.ex-hero-hdr[data-m5-page="monthlydoc"] main.wrap>.toolbar,
html.ex-hero-hdr #m5Hero header.top .t,
html.ex-hero-hdr :is(#m5Hero,#exStuckHost) header.top .hamb,
html.ex-hero-hdr :is(#m5Hero,#exStuckHost) header.top .tbtn,
html.ex-hero-hdr .pmo-pbar .pmo-crumb{display:none!important}

/* Unified Hero Banner (#m5Hero) */
html.ex-hero-hdr main.wrap>#m5Hero{
  position:relative;overflow:visible!important;z-index:34;
  display:grid!important;grid-template-columns:minmax(0,1fr) auto;grid-template-rows:auto auto;
  align-items:end;justify-items:stretch;text-align:left;column-gap:18px;padding:12px 24px 20px;min-height:172px;
  border:0!important;border-radius:var(--r,16px);margin:0 0 14px!important;color:#fff;
  background:#073b63 url('/media/m5-report-banner.jpg') center 50%/cover no-repeat;
  box-shadow:0 12px 30px rgba(8,24,42,.18);
}
html.ex-hero-hdr main.wrap>#m5Hero::before{
  content:"";position:absolute;inset:0;border-radius:inherit;overflow:hidden;pointer-events:none;z-index:0;
  background:linear-gradient(96deg,rgba(8,30,51,.95) 0%,rgba(11,58,102,.82) 56%,rgba(8,30,51,.52) 100%);
  box-shadow:inset 0 72px 58px -28px rgba(0,0,0,.44);
}
html.ex-hero-hdr[data-accent="sage"]:not([data-theme="dark"]) main.wrap>#m5Hero::before{
  background:linear-gradient(100deg,rgba(15,42,29,.95) 0%,rgba(31,58,38,.82) 48%,rgba(55,85,52,.44) 100%)!important;
}
html.ex-hero-hdr[data-accent="mocha"]:not([data-theme="dark"]) main.wrap>#m5Hero::before{
  background:linear-gradient(100deg,rgba(59,42,31,.95) 0%,rgba(84,60,43,.82) 48%,rgba(111,78,55,.44) 100%)!important;
}
html.ex-hero-hdr[data-theme="dark"] main.wrap>#m5Hero::before{
  background:linear-gradient(96deg,rgba(9,14,24,.96) 0%,rgba(15,23,42,.84) 56%,rgba(9,14,24,.56) 100%)!important;
}
html.ex-hero-hdr :is(#m5Hero,#exStuckHost):has(.pop:not([hidden]),.acm-pop:not([hidden]),.ntf-pop:not([hidden]),.pmo-isi-drop.open,.pmo-isi-drop:hover,.pmo-isi-drop:focus-within,.m5-hud-wrap.open){z-index:150!important}

/* Baris 1 Hero & Sticky Header */
html.ex-hero-hdr :is(#m5Hero,#exStuckHost) header.top{
  position:relative!important;top:auto!important;z-index:40!important;
  background:transparent!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;
  border-bottom:1px solid rgba(255,255,255,.16)!important;gap:8px;flex-wrap:wrap;
}
html.ex-hero-hdr #m5Hero>header.top{grid-column:1 / -1;grid-row:1;padding:0 0 10px 0!important;margin:0 0 12px 0!important}
html.ex-hero-hdr :is(#m5Hero,#exStuckHost) header.top .m5-top-sp{flex:1;min-width:8px}
html.ex-hero-hdr #exStuckHost header.top .m5-top-sp{display:none}

/* Frosted Glass Controls di Hero & Sticky Bar */
html.ex-hero-hdr :is(#m5Hero,#exStuckHost) header.top .icon-btn,
html.ex-hero-hdr :is(#m5Hero,#exStuckHost) header.top .ntf-wrap>button,
html.ex-hero-hdr :is(#m5Hero,#exStuckHost) header.top .pmo-qs-trigger,
html.ex-hero-hdr :is(#m5Hero,#exStuckHost) header.top .acm-chip,
html.ex-hero-hdr :is(#m5Hero,#exStuckHost) header.top .m5-gl-btn,
html.ex-hero-hdr #m5Hero .m5-hero-acts>button{
  height:38px;min-height:38px;padding:0 13px;border-radius:11px;
  background:rgba(255,255,255,.13)!important;border:1px solid rgba(255,255,255,.28)!important;
  color:#fff!important;box-shadow:none!important;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);
  display:inline-flex;align-items:center;gap:7px;font-size:12.5px;font-weight:600;white-space:nowrap;
}
html.ex-hero-hdr :is(#m5Hero,#exStuckHost) header.top .icon-btn{width:38px;padding:0;justify-content:center}
html.ex-hero-hdr :is(#m5Hero,#exStuckHost) header.top .icon-btn:hover,
html.ex-hero-hdr :is(#m5Hero,#exStuckHost) header.top .ntf-wrap>button:hover,
html.ex-hero-hdr :is(#m5Hero,#exStuckHost) header.top .pmo-qs-trigger:hover,
html.ex-hero-hdr :is(#m5Hero,#exStuckHost) header.top .acm-chip:hover,
html.ex-hero-hdr :is(#m5Hero,#exStuckHost) header.top .m5-gl-btn:hover:not(:disabled),
html.ex-hero-hdr #m5Hero .m5-hero-acts>button:hover:not(:disabled){
  background:rgba(255,255,255,.22)!important;border-color:rgba(255,255,255,.46)!important;
}
html.ex-hero-hdr #m5Hero .m5-hero-acts>button:disabled,
html.ex-hero-hdr :is(#m5Hero,#exStuckHost) header.top .m5-gl-btn:disabled{
  opacity:.55;cursor:not-allowed;
}
html.ex-hero-hdr #m5Hero .m5-hero-acts>#btnPpt,
html.ex-hero-hdr #m5Hero .m5-hero-acts>#xlsx,
html.ex-hero-hdr #m5Hero .m5-hero-acts>#docx{
  background:#fff!important;border-color:#fff!important;color:var(--navy,#0b3a66)!important;
  font-weight:700!important;box-shadow:0 4px 14px rgba(0,0,0,.16)!important;
}
html[data-theme="dark"].ex-hero-hdr #m5Hero .m5-hero-acts>#btnPpt,
html[data-theme="dark"].ex-hero-hdr #m5Hero .m5-hero-acts>#xlsx,
html[data-theme="dark"].ex-hero-hdr #m5Hero .m5-hero-acts>#docx{
  background:var(--pri,#1f6db3)!important;border-color:var(--pri,#1f6db3)!important;color:#fff!important;
}
html.ex-hero-hdr #m5Hero .m5-hero-acts>#btnPpt:hover:not(:disabled),
html.ex-hero-hdr #m5Hero .m5-hero-acts>#xlsx:hover:not(:disabled),
html.ex-hero-hdr #m5Hero .m5-hero-acts>#docx:hover:not(:disabled){
  background:#eaf4ff!important;
}
html[data-theme="dark"].ex-hero-hdr #m5Hero .m5-hero-acts>#btnPpt:hover:not(:disabled),
html[data-theme="dark"].ex-hero-hdr #m5Hero .m5-hero-acts>#xlsx:hover:not(:disabled),
html[data-theme="dark"].ex-hero-hdr #m5Hero .m5-hero-acts>#docx:hover:not(:disabled){
  background:var(--pri,#1f6db3)!important;filter:brightness(1.12);
}
html.ex-hero-hdr[data-accent="sage"]:not([data-theme="dark"]) #m5Hero .m5-hero-acts>:is(#btnPpt,#xlsx,#docx):hover:not(:disabled){background:#E3EED4!important}
html.ex-hero-hdr[data-accent="mocha"]:not([data-theme="dark"]) #m5Hero .m5-hero-acts>:is(#btnPpt,#xlsx,#docx):hover:not(:disabled){background:#EDE3D4!important}
html.ex-hero-hdr #m5Hero .m5-hero-acts>button .ic{width:15px;height:15px}
html.ex-hero-hdr :is(#m5Hero,#exStuckHost) header.top .acm-chip .acm-t b,
html.ex-hero-hdr :is(#m5Hero,#exStuckHost) header.top .acm-chip .acm-t small,
html.ex-hero-hdr :is(#m5Hero,#exStuckHost) header.top .acm-chip .acm-caret,
html.ex-hero-hdr :is(#m5Hero,#exStuckHost) header.top .pmo-qs-trigger *,
html.ex-hero-hdr :is(#m5Hero,#exStuckHost) header.top .ntf-wrap>button svg,
html.ex-hero-hdr :is(#m5Hero,#exStuckHost) header.top .icon-btn svg{color:#fff!important}
html.ex-hero-hdr :is(#m5Hero,#exStuckHost) header.top .pmo-qs-trigger kbd{
  background:rgba(255,255,255,.16)!important;border-color:rgba(255,255,255,.26)!important;color:#fff!important;
}
html.ex-hero-hdr :is(#m5Hero,#exStuckHost) header.top .acm-chip .acm-av{
  background:rgba(255,255,255,.24)!important;border-color:rgba(255,255,255,.35)!important;
}

/* HUD Pemilih Proyek & Periode */
html.ex-hero-hdr .m5-hud-wrap{position:relative;flex:none}
html.ex-hero-hdr .m5-gl-btn{gap:8px;min-width:0;max-width:300px;text-align:left;cursor:pointer}
html.ex-hero-hdr .m5-gl-btn>svg{width:15px;height:15px;flex:none;opacity:.88}
html.ex-hero-hdr .m5-gl-btn>span{display:flex;align-items:baseline;gap:6px;min-width:0;overflow:hidden}
html.ex-hero-hdr .m5-gl-btn .m5-pl{font-size:10.5px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:rgba(219,234,254,.84);flex:none}
html.ex-hero-hdr .m5-gl-btn .m5-pn{font-size:12.5px;font-weight:700;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
html.ex-hero-hdr .m5-gl-btn .m5-chev{width:13px;height:13px;opacity:.8;transition:transform .16s}
html.ex-hero-hdr .m5-hud-wrap.open .m5-gl-btn .m5-chev{transform:rotate(180deg)}
html.ex-hero-hdr #exStuckHost .m5-gl-btn .m5-pl{display:none}
html.ex-hero-hdr #exStuckHost .m5-gl-btn{max-width:210px}

html.ex-hero-hdr .m5-pop{
  position:absolute;left:0;top:calc(100% + 8px);width:min(340px,88vw);
  border-radius:14px;background:var(--card,#fff);color:var(--ink,#132b43);
  border:1px solid var(--line,#dce5ed);box-shadow:0 18px 46px rgba(8,24,42,.26);
  overflow:hidden;z-index:180;text-align:left;
}
html.ex-hero-hdr .m5-pop[hidden]{display:none!important}
html.ex-hero-hdr .m5-pop-top{padding:10px 12px;border-bottom:1px solid var(--line,#e6edf4);background:var(--tint,#f7fafd)}
html.ex-hero-hdr .m5-pop-h{display:flex;align-items:center;justify-content:space-between;font-size:11px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:var(--muted,#5b7085);margin-bottom:8px}
html.ex-hero-hdr .m5-pop-qwrap{position:relative;display:flex;align-items:center}
html.ex-hero-hdr .m5-pop-qic{position:absolute;left:10px;width:14px;height:14px;color:var(--muted,#5b7085);pointer-events:none}
html.ex-hero-hdr .m5-pop-q{
  width:100%;height:34px;padding:0 28px 0 30px;border:1px solid var(--line,#dce5ed);
  border-radius:9px;background:var(--card,#fff);color:var(--ink,#132b43);font-size:12.5px;outline:none;
}
html.ex-hero-hdr .m5-pop-q:focus{border-color:var(--pri,#0f5fa8)}
html.ex-hero-hdr .m5-pop-clr{position:absolute;right:6px;width:22px;height:22px;border:0;border-radius:6px;background:transparent;color:var(--muted);cursor:pointer;display:none;place-items:center;font-size:14px;line-height:1}
html.ex-hero-hdr .m5-pop-q:not(:placeholder-shown)+.m5-pop-clr{display:grid}
html.ex-hero-hdr .m5-pop-list{max-height:280px;overflow-y:auto;padding:6px;display:flex;flex-direction:column;gap:2px}
html.ex-hero-hdr .m5-pop-opt{
  display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;
  padding:8px 10px;border:0;border-radius:9px;background:transparent;color:var(--ink,#132b43);
  font-family:inherit;font-size:12.5px;font-weight:500;text-align:left;cursor:pointer;min-height:0;
}
html.ex-hero-hdr .m5-pop-opt:hover{background:var(--tint,#f3f7fb);color:var(--pri-ink,#0f5fa8)}
html.ex-hero-hdr .m5-pop-opt.on{background:var(--soft,#e8f3fb);color:var(--pri-ink,#0f5fa8);font-weight:700}

/* Teks & Aksi Hero */
html.ex-hero-hdr #m5Hero .m5-hero-txt{grid-column:1;grid-row:2;position:relative;z-index:5;min-width:0;text-align:left;justify-self:start}
html.ex-hero-hdr #m5Hero .m5-hero-ey{
  display:flex;align-items:center;justify-content:flex-start;gap:8px;flex-wrap:wrap;
  font-size:11.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;
  color:rgba(219,234,254,.90);margin-bottom:5px;
}
html.ex-hero-hdr #m5Hero h1{
  margin:0 0 6px;font-size:clamp(21px,2.3vw,30px);line-height:1.14;font-weight:800;letter-spacing:-.015em;color:#fff!important;text-align:left;
}
html.ex-hero-hdr #m5Hero .m5-hero-sub{margin:0!important;color:#dcecf7!important;font-size:13px;max-width:70ch;line-height:1.45;text-align:left}

html.ex-hero-hdr #m5Hero .m5-hero-right{
  grid-column:2;grid-row:2;align-self:end;justify-self:end;z-index:10;
  display:flex;flex-direction:column;align-items:flex-end;gap:8px;
}
html.ex-hero-hdr #m5Hero .m5-hero-acts{display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:flex-end}

/* Isi Halaman Frosted Glass Dropdown */
html.ex-hero-hdr :is(#m5Hero,#exStuckHost) .pmo-pbar{
  position:relative!important;top:auto!important;margin:0!important;padding:0!important;
  border:0!important;background:transparent!important;-webkit-backdrop-filter:none!important;
  backdrop-filter:none!important;box-shadow:none!important;flex:none;overflow:visible!important;
}
html.ex-hero-hdr :is(#m5Hero,#exStuckHost) .pmo-pbar[hidden]{display:none!important}
html.ex-hero-hdr :is(#m5Hero,#exStuckHost) .pmo-pbar .pmo-pbar-r{min-height:0!important;overflow:visible!important}
html.ex-hero-hdr :is(#m5Hero,#exStuckHost) .pmo-pbar .pmo-isi-drop{margin-left:0}
html.ex-hero-hdr :is(#m5Hero,#exStuckHost) .pmo-pbar .pmo-isi-trig{
  height:38px;padding:0 13px;border-radius:11px;
  background:rgba(255,255,255,.13)!important;border:1px solid rgba(255,255,255,.28)!important;
  color:#fff!important;box-shadow:none!important;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);
}
html.ex-hero-hdr :is(#m5Hero,#exStuckHost) .pmo-pbar .pmo-isi-trig:hover,
html.ex-hero-hdr :is(#m5Hero,#exStuckHost) .pmo-pbar .pmo-isi-drop.open .pmo-isi-trig{
  background:rgba(255,255,255,.22)!important;border-color:rgba(255,255,255,.46)!important;color:#fff!important;
}
html.ex-hero-hdr :is(#m5Hero,#exStuckHost) .pmo-pbar .pmo-isi-trig .pmo-isi-l{color:rgba(219,234,254,.84)!important}
html.ex-hero-hdr :is(#m5Hero,#exStuckHost) .pmo-pbar .pmo-isi-trig svg{color:#fff!important;opacity:.92}
html.ex-hero-hdr #m5Hero .m5-hero-right>.pmo-pbar .pmo-isi-menu{
  background:var(--card,#fff)!important;border:1px solid var(--line,#dce5ed)!important;
  color:var(--ink,#132b43)!important;z-index:160!important;
}

/* Sticky Header Host (#exStuckHost) */
#exStuckHost{
  position:fixed;top:0;right:0;left:var(--ex-stuck-left,0);z-index:48;
  background:var(--ex-stuck-top);color:#fff;box-shadow:0 10px 28px rgba(0,0,0,.24);
  border-bottom:1px solid rgba(255,255,255,.14);
  transform:translate3d(0,-104%,0);opacity:0;pointer-events:none;
  transition:transform .36s cubic-bezier(.22,1,.36,1),opacity .28s ease,background-color .3s ease;
}
#exStuckHost[hidden]{display:none}
html.ex-hero-hdr.ex-hdr-stuck #exStuckHost{transform:translate3d(0,0,0);opacity:1;pointer-events:auto}
html.ex-hero-hdr #exStuckHost header.top{margin:0!important;padding:10px 24px!important;min-height:60px;border-bottom:0!important;gap:8px;flex-wrap:nowrap;align-items:center}
html.ex-hero-hdr #exStuckHost header.top .t{display:block!important;min-width:90px;flex:1 1 90px;overflow:hidden}
html.ex-hero-hdr #exStuckHost header.top .t small{color:rgba(255,255,255,.74);font-size:11px;display:block;margin-bottom:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
html.ex-hero-hdr #exStuckHost header.top .t b{color:#fff!important;font-size:15px;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#exStuckHost .pmo-isi-menu{background:var(--ex-stuck-menu)!important;border:1px solid rgba(255,255,255,.18)!important;box-shadow:0 18px 40px rgba(0,0,0,.44);z-index:160!important}
#exStuckHost .pmo-isi-menu .pmo-chip{color:rgba(255,255,255,.9)!important}
#exStuckHost .pmo-isi-menu .pmo-chip:hover{background:rgba(255,255,255,.12)!important;color:#fff!important}
#exStuckHost .pmo-isi-menu .pmo-chip.on{background:var(--ex-stuck-act)!important;color:#fff!important}

@media (max-width:1060px){
  html.ex-hero-hdr #m5Hero{grid-template-columns:minmax(0,1fr)}
  html.ex-hero-hdr #m5Hero .m5-hero-right{grid-column:1;grid-row:3;justify-self:start;align-items:flex-start;margin-top:12px}
  html.ex-hero-hdr #m5Hero .m5-hero-acts{justify-content:flex-start}
}
@media (max-width:900px){
  #m5Hero,#exStuckHost{display:none!important}
}
@media print{
  #m5Hero,#exStuckHost{display:none!important}
}
</style>`;

const M5_HERO_JS = String.raw`<script id="pmoM5HeroJs">
(function(){
  if(window.__pmoM5HeroInit)return;window.__pmoM5HeroInit=true;
  var stuckTimer=0,syncRaf=0,metaRaf=0;

  function detectPage(){
    var p='';try{p=new URLSearchParams(location.search).get('page')||''}catch(e){}
    p=p.toLowerCase();
    if(p==='weeklyprint'||document.getElementById('xlsx'))return 'weeklyprint';
    if(p==='monthlydoc'||document.getElementById('docx'))return 'monthlydoc';
    return 'report';
  }
  var PAGE_MODE=detectPage();
  document.documentElement.setAttribute('data-m5-page',PAGE_MODE);

  var META={
    report:{
      crumb:'Presentasi Bulanan',
      title:'Presentasi Bulanan',
      desc:'Susun dan ekspor deck presentasi bulanan manajemen: cover, progres EPC, realisasi keuangan, analisis schedule, 3-month look ahead, & critical schedule.',
      projId:'projSel',ctxId:'monSel',ctxLabel:'Bulan',
      actIds:['btnSave','btnArch','btnPpt']
    },
    weeklyprint:{
      crumb:'Buat Laporan Weekly',
      title:'Buat Laporan Weekly',
      desc:'Cetak PDF atau ekspor Excel laporan mingguan proyek lengkap dengan cover, kop pengesahan, ringkasan progres, kurva S, dan rincian EPCC.',
      projId:'project',ctxId:'week',ctxLabel:'Week',
      actIds:['reload','print','xlsx']
    },
    monthlydoc:{
      crumb:'Buat Laporan Bulanan',
      title:'Buat Laporan Bulanan',
      desc:'Susun dokumen laporan bulanan Word (.docx) dari template proyek, kendala & action plan, kegiatan utama, lingkup catatan, dan dokumentasi foto.',
      projId:'project',ctxId:'month',ctxLabel:'Bulan',
      actIds:['reload','save','docx']
    }
  };
  var CFG=META[PAGE_MODE];

  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  function wrapEl(){return document.querySelector('.main>main.wrap')||document.querySelector('main.wrap')}
  function heroEl(){return document.getElementById('m5Hero')}
  function projSelEl(){return document.getElementById(CFG.projId)}
  function ctxSelEl(){return document.getElementById(CFG.ctxId)}

  function origActHost(){
    if(PAGE_MODE==='report')return document.querySelector('#content>.panel>.tool');
    return document.querySelector('main.wrap>.toolbar');
  }

  function ensureHeroSection(){
    var w=wrapEl();if(!w)return null;
    var hero=heroEl();
    if(!hero){
      hero=document.createElement('section');
      hero.id='m5Hero';
      hero.className='hero m5-hero-unified';
      hero.setAttribute('aria-label','Header '+CFG.title);
      hero.innerHTML='<div id="m5HeroSpacer" aria-hidden="true"></div>'
        +'<div class="m5-hero-txt">'
          +'<div class="m5-hero-ey"><span>Modul 5 · Pelaporan Manajemen</span><span>›</span><span>'+esc(CFG.crumb)+'</span></div>'
          +'<h1>'+esc(CFG.title)+'</h1>'
          +'<p class="m5-hero-sub">'+esc(CFG.desc)+'</p>'
        +'</div>'
        +'<div class="m5-hero-right">'
          +'<div class="m5-hero-acts" id="m5HeroActs"></div>'
        +'</div>';
      w.insertBefore(hero,w.firstChild);
    }
    return hero;
  }

  function closeMenus(){
    ['m5ProjWrap','m5CtxWrap'].forEach(function(id){
      var w=document.getElementById(id);if(!w)return;
      w.classList.remove('open');
      var p=w.querySelector('.m5-pop'),b=w.querySelector('.m5-gl-btn');
      if(p)p.hidden=true;
      if(b)b.setAttribute('aria-expanded','false');
    });
  }

  function buildHudSelect(wrapId,btnId,nameId,popId,cntId,qId,listId,label,isSearchable,getSel){
    var w=document.createElement('div');
    w.id=wrapId;w.className='m5-hud-wrap';
    w.innerHTML='<button type="button" class="m5-gl-btn" id="'+btnId+'" aria-haspopup="true" aria-expanded="false">'
      +'<span><span class="m5-pl">'+esc(label)+'</span><span class="m5-pn" id="'+nameId+'">Memuat…</span></span>'
      +'<svg class="m5-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>'
      +'</button>'
      +'<div class="m5-pop" id="'+popId+'" hidden role="region" aria-label="Pilih '+esc(label)+'">'
        +'<div class="m5-pop-top">'
          +'<div class="m5-pop-h"><span>Pilih '+esc(label)+'</span><span id="'+cntId+'"></span></div>'
          +(isSearchable?'<div class="m5-pop-qwrap">'
            +'<svg class="m5-pop-qic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>'
            +'<input type="search" class="m5-pop-q" id="'+qId+'" placeholder="Cari…" autocomplete="off">'
            +'<button type="button" class="m5-pop-clr" aria-label="Bersihkan">\u00d7</button>'
          +'</div>':'')
        +'</div>'
        +'<div class="m5-pop-list" id="'+listId+'" tabindex="0"></div>'
      +'</div>';

    var btn=w.querySelector('#'+btnId),pop=w.querySelector('#'+popId),qInp=w.querySelector('#'+qId),clr=w.querySelector('.m5-pop-clr');
    btn.addEventListener('click',function(ev){
      ev.stopPropagation();
      var sel=getSel();
      if(!sel||sel.disabled||sel.options.length<1)return;
      var open=pop.hidden;
      closeMenus();
      if(open){
        if(qInp)qInp.value='';
        syncHudSelect(w,getSel);
        pop.hidden=false;w.classList.add('open');btn.setAttribute('aria-expanded','true');
        if(qInp)requestAnimationFrame(function(){qInp.focus()});
      }
    });
    pop.addEventListener('click',function(ev){ev.stopPropagation()});
    if(qInp){
      qInp.addEventListener('input',function(){syncHudSelect(w,getSel)});
      if(clr)clr.addEventListener('click',function(ev){ev.stopPropagation();qInp.value='';qInp.focus();syncHudSelect(w,getSel)});
    }
    return w;
  }

  function syncHudSelect(w,getSel){
    if(!w)return;
    var sel=getSel(),btn=w.querySelector('.m5-gl-btn'),nm=w.querySelector('.m5-pn'),cnt=w.querySelector('.m5-pop-h span:last-child'),list=w.querySelector('.m5-pop-list'),qInp=w.querySelector('.m5-pop-q');
    if(!btn||!nm||!list)return;
    if(!sel||!sel.options.length){
      btn.disabled=true;nm.textContent='Memuat…';list.innerHTML='';if(cnt)cnt.textContent='';return;
    }
    btn.disabled=!!sel.disabled;
    var opts=Array.prototype.slice.call(sel.options);
    var act=opts.find(function(o){return o.selected})||opts[0];
    nm.textContent=act?String(act.textContent||'').trim():'Pilih…';
    if(cnt)cnt.textContent=opts.length;
    var q=qInp?String(qInp.value||'').toLowerCase().trim():'';
    list.innerHTML='';
    opts.forEach(function(o){
      var txt=String(o.textContent||'').trim();
      if(q&&txt.toLowerCase().indexOf(q)<0)return;
      var b=document.createElement('button');
      b.type='button';b.className='m5-pop-opt'+(o.selected?' on':'');
      b.textContent=txt;
      b.onclick=function(){
        closeMenus();
        if(sel.value!==o.value){
          sel.value=o.value;
          try{sel.dispatchEvent(new Event('change',{bubbles:true}))}catch(e){if(typeof sel.onchange==='function')sel.onchange()}
        }
      };
      list.appendChild(b);
    });
  }

  function ensureControls(hdr){
    if(!hdr)return;
    if(!document.getElementById('m5ProjWrap')){
      var pw=buildHudSelect('m5ProjWrap','m5ProjBtn','m5ProjName','m5ProjPop','m5ProjCount','m5ProjSearch','m5ProjList','Proyek',true,projSelEl);
      var cw=buildHudSelect('m5CtxWrap','m5CtxBtn','m5CtxName','m5CtxPop','m5CtxCount','m5CtxSearch','m5CtxList',CFG.ctxLabel,false,ctxSelEl);
      var sp=document.createElement('span');sp.className='m5-top-sp';
      var t=hdr.querySelector('.t');
      var after=t?t.nextSibling:hdr.firstChild;
      hdr.insertBefore(pw,after);
      hdr.insertBefore(cw,pw.nextSibling);
      hdr.insertBefore(sp,cw.nextSibling);
      document.addEventListener('click',function(ev){if(!ev.target.closest('.m5-hud-wrap'))closeMenus()});
    }
    syncHudSelect(document.getElementById('m5ProjWrap'),projSelEl);
    syncHudSelect(document.getElementById('m5CtxWrap'),ctxSelEl);
  }

  function moveActions(toHero){
    var acts=document.getElementById('m5HeroActs'),orig=origActHost();
    if(!acts||!orig)return;
    CFG.actIds.forEach(function(id){
      var btn=document.getElementById(id);
      if(!btn)return;
      if(toHero&&btn.parentNode!==acts)acts.appendChild(btn);
      else if(!toHero&&btn.parentNode!==orig)orig.appendChild(btn);
    });
  }

  function ensureStuckNodes(hero,mainEl){
    var host=document.getElementById('exStuckHost');
    if(!host&&mainEl){host=document.createElement('div');host.id='exStuckHost';host.hidden=true;mainEl.insertBefore(host,mainEl.firstChild)}
    var hSp=document.getElementById('m5HeroSpacer');
    var pSp=document.getElementById('m5PbarSpacer');
    if(!pSp&&hero&&hero.parentNode){pSp=document.createElement('div');pSp.id='m5PbarSpacer';hero.parentNode.insertBefore(pSp,hero.nextSibling)}
    return {host:host,hSp:hSp,pSp:pSp};
  }

  function syncStuckRect(){
    var mainEl=document.querySelector('.main'),host=document.getElementById('exStuckHost');
    if(!mainEl||!host)return;
    var r=mainEl.getBoundingClientRect();
    host.style.setProperty('--ex-stuck-left',Math.max(0,Math.round(r.left))+'px');
  }

  function clearStuckState(nodes){
    clearTimeout(stuckTimer);
    var H=document.documentElement;
    H.classList.remove('ex-hdr-stuck','ex-hdr-mounted','ex-pbar-mounted');
    if(nodes.hSp&&nodes.hSp.style.height!=='0px')nodes.hSp.style.height='0px';
    if(nodes.pSp&&nodes.pSp.style.height!=='0px')nodes.pSp.style.height='0px';
    if(nodes.host&&!nodes.host.hidden)nodes.host.hidden=true;
  }

  function restoreInHero(hdr,pbar,hero,nodes){
    clearStuckState(nodes);
    if(hdr&&hero&&hdr.parentNode!==hero)hero.insertBefore(hdr,hero.firstChild);
    var rightBox=hero?hero.querySelector('.m5-hero-right'):null;
    if(pbar&&rightBox&&pbar.parentNode!==rightBox)rightBox.insertBefore(pbar,rightBox.firstChild);
    if(pbar&&pbar.style.top!=='0px')pbar.style.top='0px';
  }

  function syncScrollHeader(){
    var H=document.documentElement;
    if(!H.classList.contains('ex-hero-hdr'))return;
    var hero=heroEl(),mainEl=document.querySelector('.main'),hdr=document.querySelector('header.top'),pbar=document.getElementById('pmoPbar');
    if(!hero||!mainEl||!hdr)return;
    var nodes=ensureStuckNodes(hero,mainEl);
    syncStuckRect();

    var rect=hero.getBoundingClientRect();
    var wasStuck=H.classList.contains('ex-hdr-stuck');
    var wantStuck=wasStuck?(rect.bottom<108):(rect.bottom<58);

    if(wantStuck){
      if(!wasStuck){
        clearTimeout(stuckTimer);
        if(hdr.parentNode===hero&&nodes.hSp){
          nodes.hSp.style.height=Math.max(48,hdr.offsetHeight+12)+'px';
          H.classList.add('ex-hdr-mounted');
        }
        nodes.host.hidden=false;
        if(hdr.parentNode!==nodes.host)nodes.host.appendChild(hdr);
        if(pbar){
          var anchor=hdr.querySelector('.pmo-qs-trigger,.ntf-wrap,.account-wrap,.acm-wrap,#themeBtn,#userAv');
          if(anchor)hdr.insertBefore(pbar,anchor);else hdr.appendChild(pbar);
        }
        void nodes.host.offsetHeight;
        H.classList.add('ex-hdr-stuck');
      }else if(pbar&&pbar.parentNode!==hdr){
        var anchor2=hdr.querySelector('.pmo-qs-trigger,.ntf-wrap,.account-wrap,.acm-wrap,#themeBtn,#userAv');
        if(anchor2)hdr.insertBefore(pbar,anchor2);else hdr.appendChild(pbar);
      }
    }else if(wasStuck){
      H.classList.remove('ex-hdr-stuck');
      clearTimeout(stuckTimer);
      stuckTimer=setTimeout(function(){
        if(H.classList.contains('ex-hdr-stuck'))return;
        restoreInHero(hdr,pbar,hero,nodes);
      },320);
    }else{
      restoreInHero(hdr,pbar,hero,nodes);
    }
  }

  function syncUnifiedHeader(){
    var H=document.documentElement;
    var hero=ensureHeroSection(),mainEl=document.querySelector('.main'),hdr=document.querySelector('header.top'),pbar=document.getElementById('pmoPbar');
    if(!hero||!mainEl||!hdr)return;
    var mob=window.innerWidth<=900||H.classList.contains('m-mode');

    if(mob){
      H.classList.remove('ex-hero-hdr');
      hero.hidden=true;
      moveActions(false);
      var host=document.getElementById('exStuckHost');
      clearStuckState({host:host,hSp:document.getElementById('m5HeroSpacer'),pSp:document.getElementById('m5PbarSpacer')});
      if(hdr.parentNode!==mainEl)mainEl.insertBefore(hdr,mainEl.firstChild);
      if(pbar&&pbar.parentNode!==mainEl)mainEl.insertBefore(pbar,hdr.nextSibling);
      return;
    }

    hero.hidden=false;
    H.classList.add('ex-hero-hdr');
    ensureControls(hdr);
    moveActions(true);
    syncScrollHeader();
  }

  function schedSync(){if(!syncRaf)syncRaf=requestAnimationFrame(function(){syncRaf=0;syncUnifiedHeader()})}
  function schedMeta(){
    if(!metaRaf)metaRaf=requestAnimationFrame(function(){
      metaRaf=0;
      syncHudSelect(document.getElementById('m5ProjWrap'),projSelEl);
      syncHudSelect(document.getElementById('m5CtxWrap'),ctxSelEl);
    });
  }

  window.addEventListener('scroll',function(){if(document.documentElement.classList.contains('ex-hero-hdr'))syncScrollHeader()},{passive:true});
  window.addEventListener('resize',schedSync,{passive:true});

  var sideNode=document.querySelector('aside.side');
  if(sideNode&&window.ResizeObserver){
    try{new ResizeObserver(function(){if(document.documentElement.classList.contains('ex-hero-hdr'))syncStuckRect()}).observe(sideNode)}catch(e){}
  }
  var mainNode=document.querySelector('.main');
  if(mainNode&&window.MutationObserver){
    new MutationObserver(function(){
      var mob=window.innerWidth<=900||document.documentElement.classList.contains('m-mode');
      var pbar=document.getElementById('pmoPbar');
      if(!mob&&pbar&&pbar.parentNode===mainNode)schedSync();
    }).observe(mainNode,{childList:true});
  }

  [CFG.projId,CFG.ctxId].forEach(function(id){
    var el=document.getElementById(id);
    if(!el)return;
    el.addEventListener('change',schedMeta);
    if(window.MutationObserver)new MutationObserver(schedMeta).observe(el,{childList:true,attributes:true,attributeFilter:['disabled']});
  });

  syncUnifiedHeader();
  setTimeout(syncUnifiedHeader,150);
  setTimeout(syncUnifiedHeader,600);
})();
</script>`;

const M5_HERO_PATCHES = [
  { file: 'ManagementReport', find: '</head>', replace: M5_HERO_CSS + '\n</head>' },
  { file: 'ManagementReport', find: '</body>', replace: M5_HERO_JS + '\n</body>' },
  { file: 'WeeklyPrint', find: '</head>', replace: M5_HERO_CSS + '\n</head>' },
  { file: 'WeeklyPrint', find: '</body>', replace: M5_HERO_JS + '\n</body>' },
  { file: 'MonthlyDoc', find: '</head>', replace: M5_HERO_CSS + '\n</head>' },
  { file: 'MonthlyDoc', find: '</body>', replace: M5_HERO_JS + '\n</body>' },
];

module.exports = { M5_HERO_PATCHES };
