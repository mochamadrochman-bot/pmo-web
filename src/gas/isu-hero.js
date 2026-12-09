'use strict';

/**
 * Isu Manajemen (Desktop) · Unified Hero Banner + Modern HUD (9 Des 2026, turunan pep-hero.js).
 * - Melebur topbar putih (header.top) dan strip #pmoPbar ke dalam 1 Unified Hero Banner (#isuHero)
 *   memakai foto /media/isu-banner.jpg, overlay mengikuti 4 tema (Biru, Sage, Mocha, Gelap).
 * - HUD pemilih proyek (dengan pencarian) membaca #isuProjSel; tombol "Isu baru" dipindah ke kanan bawah banner;
 *   sticky bar #exStuckHost saat halaman digulir.
 * - Mobile (<= 900px / html.m-mode) dikembalikan ke layout standar (hero isi halaman tetap tampil).
 */

const ISU_HERO_CSS = String.raw`<style id="pmoIsuHeroCss">
html.ex-hero-hdr{
  --ex-stuck-top:#0B3A66;--ex-stuck-sub:#0B3A66;--ex-stuck-menu:#093157;--ex-stuck-act:#1E6FC0;
}
html.ex-hero-hdr[data-accent="sage"]:not([data-theme="dark"]){
  --ex-stuck-top:#0F2A1D;--ex-stuck-sub:#0F2A1D;--ex-stuck-menu:#123022;--ex-stuck-act:#375534;
}
html.ex-hero-hdr[data-accent="mocha"]:not([data-theme="dark"]){
  --ex-stuck-top:#3B2A1F;--ex-stuck-sub:#3B2A1F;--ex-stuck-menu:#2D1F17;--ex-stuck-act:#6F4E37;
}
html.ex-hero-hdr[data-theme="dark"]{
  --ex-stuck-top:#0f172a;--ex-stuck-sub:#0f172a;--ex-stuck-menu:#111c33;--ex-stuck-act:#2563eb;
}

html.ex-hero-hdr main.isu-wrap{max-width:1540px!important;padding-top:14px!important}
#isuHero{display:none}
#isuHeroSpacer{display:none;grid-column:1 / -1;grid-row:1;flex:none}
#isuPbarSpacer{display:none;flex:none}
html.ex-hero-hdr.ex-hdr-mounted #isuHeroSpacer{display:block}
html.ex-hero-hdr.ex-pbar-mounted #isuPbarSpacer{display:block}

/* Unified Hero Banner (#isuHero) */
html.ex-hero-hdr main.isu-wrap>#isuHero{
  position:relative;overflow:visible!important;z-index:34;
  display:grid!important;grid-template-columns:minmax(0,1fr) auto;grid-template-rows:auto auto;
  align-items:end;column-gap:18px;padding:12px 24px 20px;min-height:164px;
  border:0!important;border-radius:var(--r,16px);margin:0 0 14px!important;color:#fff;
  background:#073b63 url('/media/isu-banner.jpg') center 50%/cover no-repeat;
  box-shadow:0 12px 30px rgba(8,24,42,.18);
}
html.ex-hero-hdr main.isu-wrap>#isuHero::before{
  content:"";position:absolute;inset:0;border-radius:inherit;overflow:hidden;pointer-events:none;z-index:0;
  background:linear-gradient(96deg,rgba(8,30,51,.95) 0%,rgba(11,58,102,.82) 56%,rgba(8,30,51,.52) 100%);
  box-shadow:inset 0 72px 58px -28px rgba(0,0,0,.44);
}
html.ex-hero-hdr[data-accent="sage"]:not([data-theme="dark"]) main.isu-wrap>#isuHero::before{
  background:linear-gradient(100deg,rgba(15,42,29,.95) 0%,rgba(31,58,38,.82) 48%,rgba(55,85,52,.44) 100%)!important;
}
html.ex-hero-hdr[data-accent="mocha"]:not([data-theme="dark"]) main.isu-wrap>#isuHero::before{
  background:linear-gradient(100deg,rgba(59,42,31,.95) 0%,rgba(84,60,43,.82) 48%,rgba(111,78,55,.44) 100%)!important;
}
html.ex-hero-hdr[data-theme="dark"] main.isu-wrap>#isuHero::before{
  background:linear-gradient(96deg,rgba(9,14,24,.96) 0%,rgba(15,23,42,.84) 56%,rgba(9,14,24,.56) 100%)!important;
}
html.ex-hero-hdr :is(#isuHero,#exStuckHost):has(.pop:not([hidden]),.acm-pop:not([hidden]),.ntf-pop:not([hidden]),.pmo-isi-drop.open,.pmo-isi-drop:hover,.pmo-isi-drop:focus-within,.isu-hud-wrap.open){z-index:150!important}

/* Sembunyikan kartu hero bawaan lama & select putih bawaan ketika Unified Hero aktif */
html.ex-hero-hdr #isuLegacyHero,
html.ex-hero-hdr #isuHero header.top .t,
html.ex-hero-hdr #isuHero .isu-stuck-t{display:none!important}
html.ex-hero-hdr .pmo-pbar .pmo-crumb{display:none!important}

/* Baris 1 Hero & Sticky Header */
html.ex-hero-hdr :is(#isuHero,#exStuckHost) header.top{
  position:relative!important;top:auto!important;z-index:40!important;
  background:transparent!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;
  border-bottom:1px solid rgba(255,255,255,.16)!important;gap:8px;flex-wrap:wrap;
}
html.ex-hero-hdr #isuHero>header.top{grid-column:1 / -1;grid-row:1;padding:0 0 10px 0!important;margin:0 0 12px 0!important}
html.ex-hero-hdr :is(#isuHero,#exStuckHost) header.top .isu-top-sp{flex:1;min-width:8px}
html.ex-hero-hdr #exStuckHost header.top .isu-top-sp{display:none}

/* Frosted Glass Controls di Hero & Sticky Bar */
html.ex-hero-hdr :is(#isuHero,#exStuckHost) header.top .icon-btn,
html.ex-hero-hdr :is(#isuHero,#exStuckHost) header.top .ntf-wrap>button,
html.ex-hero-hdr :is(#isuHero,#exStuckHost) header.top .pmo-qs-trigger,
html.ex-hero-hdr :is(#isuHero,#exStuckHost) header.top .acm-chip,
html.ex-hero-hdr :is(#isuHero,#exStuckHost) header.top .isu-gl-btn,
html.ex-hero-hdr #isuHero .isu-hero-acts .isu-hbtn{
  height:38px;min-height:38px;background:rgba(255,255,255,.13)!important;border:1px solid rgba(255,255,255,.28)!important;
  color:#fff!important;box-shadow:none!important;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);
}
html.ex-hero-hdr #isuHero .isu-hero-acts .isu-hbtn.ok{background:#10b981!important;border-color:#10b981!important;color:#fff!important}
html.ex-hero-hdr #isuHero .isu-hero-acts .isu-hbtn.pri{background:#fff!important;border-color:#fff!important;color:#0b3a66!important;font-weight:700}
html.ex-hero-hdr :is(#isuHero,#exStuckHost) header.top .icon-btn{width:38px;border-radius:11px}
html.ex-hero-hdr :is(#isuHero,#exStuckHost) header.top .icon-btn:hover,
html.ex-hero-hdr :is(#isuHero,#exStuckHost) header.top .ntf-wrap>button:hover,
html.ex-hero-hdr :is(#isuHero,#exStuckHost) header.top .pmo-qs-trigger:hover,
html.ex-hero-hdr :is(#isuHero,#exStuckHost) header.top .acm-chip:hover,
html.ex-hero-hdr :is(#isuHero,#exStuckHost) header.top .isu-gl-btn:hover,
html.ex-hero-hdr #isuHero .isu-hero-acts .isu-hbtn:hover{
  background:rgba(255,255,255,.22)!important;border-color:rgba(255,255,255,.46)!important;
}
html.ex-hero-hdr #isuHero .isu-hero-acts .isu-hbtn.ok:hover{background:#059669!important;border-color:#059669!important}
html.ex-hero-hdr #isuHero .isu-hero-acts .isu-hbtn.pri:hover{background:#eaf4ff!important}
html.ex-hero-hdr :is(#isuHero,#exStuckHost) header.top .acm-chip .acm-t b,
html.ex-hero-hdr :is(#isuHero,#exStuckHost) header.top .acm-chip .acm-t small,
html.ex-hero-hdr :is(#isuHero,#exStuckHost) header.top .acm-chip .acm-caret,
html.ex-hero-hdr :is(#isuHero,#exStuckHost) header.top .pmo-qs-trigger *,
html.ex-hero-hdr :is(#isuHero,#exStuckHost) header.top .ntf-wrap>button svg,
html.ex-hero-hdr :is(#isuHero,#exStuckHost) header.top .icon-btn svg{color:#fff!important}
html.ex-hero-hdr :is(#isuHero,#exStuckHost) header.top .pmo-qs-trigger kbd{
  background:rgba(255,255,255,.16)!important;border-color:rgba(255,255,255,.32)!important;color:#fff!important;
}
html.ex-hero-hdr :is(#isuHero,#exStuckHost) header.top :is(.ntf-wrap,.account-wrap,.acm-wrap,.isu-hud-wrap){position:relative;z-index:25}
html.ex-hero-hdr :is(#isuHero,#exStuckHost) header.top :is(.ntf-wrap,.account-wrap,.acm-wrap,.isu-hud-wrap):has(.pop:not([hidden]),.acm-pop:not([hidden]),.ntf-pop:not([hidden]),.isu-pop:not([hidden])){z-index:55}
html.ex-hero-hdr :is(#isuHero,#exStuckHost) header.top :is(.pop,.acm-pop,.ntf-pop){background:var(--card,#fff);color:var(--ink,#132b43);z-index:160!important}

/* Project & Revision HUD Selectors */
.isu-hud-wrap{display:none}
html.ex-hero-hdr #isuHero header.top .isu-hud-wrap{display:inline-flex;align-items:center}
html.ex-hero-hdr #exStuckHost .isu-hud-wrap{display:none!important}
.isu-gl-btn{
  display:inline-flex;align-items:center;gap:8px;padding:0 13px;border-radius:11px;
  font:600 12.5px/1.2 inherit;cursor:pointer;max-width:300px;
}
.isu-gl-btn .isu-pl{font-size:10px;text-transform:uppercase;letter-spacing:.05em;color:rgba(219,234,254,.84);display:block;line-height:1;text-align:left}
.isu-gl-btn .isu-pn{display:block;font-size:12.5px;font-weight:700;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:210px;text-align:left}
.isu-gl-btn svg{width:14px;height:14px;flex:none;opacity:.9}
.isu-gl-btn.single svg.isu-chev{display:none}

html.ex-hero-hdr .isu-hud-wrap .isu-pop{
  position:absolute;left:0;top:calc(100% + 8px);width:min(365px,calc(100vw - 32px));
  background:rgba(16,25,39,.96);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);
  border:1px solid rgba(255,255,255,.15);border-radius:16px;
  box-shadow:0 24px 54px rgba(3,8,18,.62);
  color:#f1f5f9;display:flex;flex-direction:column;overflow:hidden;z-index:160!important;
}
html.ex-hero-hdr[data-accent="sage"]:not([data-theme="dark"]) .isu-hud-wrap .isu-pop{background:rgba(15,38,26,.96)}
html.ex-hero-hdr[data-accent="mocha"]:not([data-theme="dark"]) .isu-hud-wrap .isu-pop{background:rgba(44,30,21,.96)}
.isu-pop[hidden]{display:none!important}
.isu-pop-top{flex:none;padding:12px 12px 10px;border-bottom:1px solid rgba(255,255,255,.08);background:rgba(255,255,255,.02)}
.isu-pop-h{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:0 2px;margin-bottom:8px;font-size:13px;font-weight:600;color:#7dd3fc}
.isu-pop-cnt{font-size:12.5px;font-weight:500;color:#9db0c4;font-variant-numeric:tabular-nums}
.isu-pop-qwrap{position:relative;display:flex;align-items:center}
.isu-pop-qic{position:absolute;left:11px;width:15px;height:15px;color:#9db0c4;pointer-events:none}
.isu-pop-q{
  width:100%;height:38px;padding:0 34px;border-radius:9px;
  border:1px solid rgba(255,255,255,.14);background:rgba(6,12,22,.56);
  color:#f1f5f9;font:500 13.5px/1.2 inherit;
}
.isu-pop-q::placeholder{color:#8fa3b8}
.isu-pop-q:focus{outline:0;border-color:rgba(125,211,252,.7);background:rgba(6,12,22,.82)}
.isu-pop-clr{
  position:absolute;right:7px;width:24px;height:24px;padding:0;border:0;border-radius:6px;
  background:rgba(255,255,255,.09);color:#e2e8f0;cursor:pointer;display:none;place-items:center;font-size:15px;line-height:1;
}
.isu-pop-clr.on{display:grid}
.isu-pop-list{max-height:min(320px,56vh);overflow-y:auto;padding:8px;display:flex;flex-direction:column;gap:2px}
.isu-pop-opt{
  display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;min-height:42px;
  padding:9px 12px;border:1px solid transparent;border-radius:10px;background:transparent;
  color:#f1f5f9;font:600 13.5px/1.35 inherit;text-align:left;cursor:pointer;
}
.isu-pop-opt:hover,.isu-pop-opt:focus-visible{background:rgba(255,255,255,.08);border-color:rgba(255,255,255,.14);color:#fff;outline:0}
.isu-pop-opt.on{background:rgba(30,111,192,.36);border-color:rgba(125,211,252,.45);color:#fff}
.isu-pop-bdg{padding:2px 7px;border-radius:6px;background:rgba(125,211,252,.16);color:#93c5fd;font-size:11px;font-weight:700;flex:none;font-variant-numeric:tabular-nums}
.isu-pop-empty{padding:20px 12px;text-align:center;font-size:13px;color:#9db0c4}

/* Baris 2 Hero: Kiri Judul + Pills, Kanan Aksi PEP + Isi Halaman */
html.ex-hero-hdr #isuHero .isu-hero-txt{grid-column:1;grid-row:2;position:relative;min-width:0;z-index:5}
.isu-hero-ey{display:flex;align-items:center;gap:7px;flex-wrap:wrap;margin-bottom:6px;font-size:12px;font-weight:600;color:#c3e4f7}
.isu-hero-pill{
  display:inline-flex;align-items:center;padding:2px 9px;border-radius:99px;font-size:11px;font-weight:700;
  background:rgba(255,255,255,.15);border:1px solid rgba(255,255,255,.28);color:#e0f2fe;white-space:nowrap;
}
.isu-hero-pill.ok{background:rgba(79,209,160,.22);border-color:rgba(110,231,183,.45);color:#a7f3d0}
.isu-hero-pill.warn{background:rgba(245,158,11,.24);border-color:rgba(252,211,77,.45);color:#fde68a}
.isu-hero-pill.bad{background:rgba(239,68,68,.26);border-color:rgba(252,165,165,.5);color:#fecaca}
html.ex-hero-hdr #isuHero h1{
  margin:0 0 6px;font-size:clamp(21px,2.3vw,30px);line-height:1.14;font-weight:800;letter-spacing:-.015em;color:#fff!important;
}
html.ex-hero-hdr #isuHero h1 span{color:#7dd3fc}
html.ex-hero-hdr[data-accent="sage"]:not([data-theme="dark"]) #isuHero h1 span{color:#bce39a}
html.ex-hero-hdr[data-accent="mocha"]:not([data-theme="dark"]) #isuHero h1 span{color:#f3cb99}
html.ex-hero-hdr #isuHero .isu-hero-sub{margin:0;color:#dcecf7!important;font-size:13px;max-width:70ch;line-height:1.45}

html.ex-hero-hdr #isuHero .isu-hero-right{
  grid-column:2;grid-row:2;align-self:end;justify-self:end;z-index:10;
  display:flex;flex-direction:column;align-items:flex-end;gap:8px;
}
html.ex-hero-hdr #isuHero .isu-hero-acts{display:flex;align-items:center;gap:6px;flex-wrap:wrap;justify-content:flex-end}

/* Isi Halaman Frosted Glass Dropdown */
html.ex-hero-hdr :is(#isuHero,#exStuckHost) .pmo-pbar{
  position:relative!important;top:auto!important;margin:0!important;padding:0!important;
  border:0!important;background:transparent!important;-webkit-backdrop-filter:none!important;
  backdrop-filter:none!important;box-shadow:none!important;flex:none;overflow:visible!important;
}
html.ex-hero-hdr :is(#isuHero,#exStuckHost) .pmo-pbar[hidden]{display:none!important}
html.ex-hero-hdr :is(#isuHero,#exStuckHost) .pmo-pbar .pmo-pbar-r{min-height:0!important;overflow:visible!important}
html.ex-hero-hdr :is(#isuHero,#exStuckHost) .pmo-pbar .pmo-isi-drop{margin-left:0}
html.ex-hero-hdr :is(#isuHero,#exStuckHost) .pmo-pbar .pmo-isi-trig{
  height:38px;padding:0 13px;border-radius:11px;
  background:rgba(255,255,255,.13)!important;border:1px solid rgba(255,255,255,.28)!important;
  color:#fff!important;box-shadow:none!important;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);
}
html.ex-hero-hdr :is(#isuHero,#exStuckHost) .pmo-pbar .pmo-isi-trig:hover,
html.ex-hero-hdr :is(#isuHero,#exStuckHost) .pmo-pbar .pmo-isi-drop.open .pmo-isi-trig{
  background:rgba(255,255,255,.22)!important;border-color:rgba(255,255,255,.46)!important;color:#fff!important;
}
html.ex-hero-hdr :is(#isuHero,#exStuckHost) .pmo-pbar .pmo-isi-trig .pmo-isi-l{color:rgba(219,234,254,.84)!important}
html.ex-hero-hdr :is(#isuHero,#exStuckHost) .pmo-pbar .pmo-isi-trig svg{color:#fff!important;opacity:.92}
html.ex-hero-hdr #isuHero .isu-hero-right>.pmo-pbar .pmo-isi-menu{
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
html.ex-hero-hdr #exStuckHost header.top .t{display:block!important;min-width:100px;flex:1 1 110px;overflow:hidden}
html.ex-hero-hdr #exStuckHost header.top .t small{color:rgba(255,255,255,.74);font-size:11px;display:block;margin-bottom:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
html.ex-hero-hdr #exStuckHost header.top .t b{color:#fff!important;font-size:15px;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#exStuckHost .pmo-isi-menu{background:var(--ex-stuck-menu)!important;border:1px solid rgba(255,255,255,.18)!important;box-shadow:0 18px 40px rgba(0,0,0,.44);z-index:160!important}
#exStuckHost .pmo-isi-menu .pmo-chip{color:rgba(255,255,255,.9)!important}
#exStuckHost .pmo-isi-menu .pmo-chip:hover{background:rgba(255,255,255,.12)!important;color:#fff!important}
#exStuckHost .pmo-isi-menu .pmo-chip.on{background:var(--ex-stuck-act)!important;color:#fff!important}

@media (max-width:1060px){
  html.ex-hero-hdr #isuHero{grid-template-columns:minmax(0,1fr)}
  html.ex-hero-hdr #isuHero .isu-hero-right{grid-column:1;grid-row:3;justify-self:start;align-items:flex-start;margin-top:12px}
  html.ex-hero-hdr #isuHero .isu-hero-acts{justify-content:flex-start}
}
@media (max-width:900px){
  #isuHero,#exStuckHost{display:none!important}
}
</style>`;

const ISU_HERO_JS = String.raw`<script id="pmoIsuHeroJs">
(function(){
  if(window.__pmoIsuHeroInit)return;window.__pmoIsuHeroInit=true;
  var stuckTimer=0,syncRaf=0,metaRaf=0;

  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  function wrapEl(){return document.querySelector('.main>main.isu-wrap')||document.querySelector('main.isu-wrap')}
  function heroEl(){return document.getElementById('isuHero')}

  function ensureHeroSection(){
    var w=wrapEl();if(!w)return null;
    var hero=heroEl();
    if(!hero){
      hero=document.createElement('section');
      hero.id='isuHero';
      hero.className='hero isu-hero-unified';
      hero.setAttribute('aria-label','Header Isu Manajemen');
      hero.innerHTML='<div id="isuHeroSpacer" aria-hidden="true"></div>'
        +'<div class="isu-hero-txt">'
          +'<div class="isu-hero-ey" id="isuHeroEy"><span>Modul 1 · Dashboard Proyek</span></div>'
          +'<h1 id="isuHeroH1">Isu Manajemen</h1>'
          +'<p class="isu-hero-sub" id="isuHeroSub2">Isu proyek per bidang EPCC dengan update harian dan tindak lanjut.</p>'
        +'</div>'
        +'<div class="isu-hero-right">'
          +'<div class="isu-hero-acts" id="isuHeroActs"></div>'
        +'</div>';
      w.insertBefore(hero,w.firstChild);
    }
    return hero;
  }

  function closeMenus(){
    ['isuProjWrap'].forEach(function(id){
      var pw=document.getElementById(id);
      if(!pw)return;
      pw.classList.remove('open');
      var p=pw.querySelector('.isu-pop'),b=pw.querySelector('button');
      if(p)p.hidden=true;
      if(b)b.setAttribute('aria-expanded','false');
    });
  }

  function ensureControls(hdr){
    if(!hdr)return;
    if(!document.getElementById('isuProjWrap')){
      var pw=document.createElement('div');
      pw.id='isuProjWrap';
      pw.className='pop-wrap isu-hud-wrap';
      pw.innerHTML='<button type="button" class="isu-gl-btn" id="isuProjBtn" aria-haspopup="true" aria-expanded="false">'
        +'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 21V7l8-4 8 4v14M9 21v-6h6v6"/></svg>'
        +'<span><span class="isu-pl">Proyek ditampilkan</span><span class="isu-pn" id="isuProjBtnName">Memuat…</span></span>'
        +'<svg class="isu-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>'
        +'</button>'
        +'<div class="isu-pop" id="isuProjPop" hidden role="region" aria-label="Pilih proyek">'
          +'<div class="isu-pop-top">'
            +'<div class="isu-pop-h"><span>Pilih Proyek</span><span class="isu-pop-cnt" id="isuProjCount"></span></div>'
            +'<div class="isu-pop-qwrap">'
              +'<svg class="isu-pop-qic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>'
              +'<input type="search" class="isu-pop-q" id="isuProjSearch" placeholder="Cari proyek…" autocomplete="off">'
              +'<button type="button" class="isu-pop-clr" id="isuProjClear" aria-label="Bersihkan">\u00d7</button>'
            +'</div>'
          +'</div>'
          +'<div class="isu-pop-list" id="isuProjList" tabindex="0"></div>'
        +'</div>';
      var t=hdr.querySelector('.t');
      if(t&&t.nextSibling)hdr.insertBefore(pw,t.nextSibling);else hdr.appendChild(pw);

      var btn=document.getElementById('isuProjBtn'),pop=document.getElementById('isuProjPop'),qInp=document.getElementById('isuProjSearch'),clr=document.getElementById('isuProjClear');
      btn.addEventListener('click',function(ev){
        ev.stopPropagation();
        var sel=document.getElementById('isuProjSel');
        if(!sel||sel.options.length<2)return;
        var open=pop.hidden;
        closeMenus();
        if(open){qInp.value='';syncProjMenu();pop.hidden=false;pw.classList.add('open');btn.setAttribute('aria-expanded','true');requestAnimationFrame(function(){qInp.focus()});}
      });
      pop.addEventListener('click',function(ev){ev.stopPropagation()});
      qInp.addEventListener('input',syncProjMenu);
      clr.addEventListener('click',function(ev){ev.stopPropagation();qInp.value='';qInp.focus();syncProjMenu()});
    }


    if(!document.getElementById('isuTopSpacer')){
      var sp=document.createElement('span');
      sp.id='isuTopSpacer';
      sp.className='isu-top-sp';
      var anchor=hdr.querySelector('.pmo-qs-trigger,.ntf-wrap,.account-wrap,.acm-wrap,#themeBtn,#userAv');
      if(anchor)hdr.insertBefore(sp,anchor);else hdr.appendChild(sp);
    }
    if(!window.__isuHeroClickBound){
      window.__isuHeroClickBound=true;
      document.addEventListener('click',function(ev){if(!ev.target.closest('.isu-hud-wrap'))closeMenus()});
    }
  }

  function syncProjMenu(){
    var sel=document.getElementById('isuProjSel'),list=document.getElementById('isuProjList'),btn=document.getElementById('isuProjBtn'),lbl=document.getElementById('isuProjBtnName');
    var qInp=document.getElementById('isuProjSearch'),clr=document.getElementById('isuProjClear'),cnt=document.getElementById('isuProjCount');
    if(!sel||!lbl)return;
    var opts=Array.prototype.slice.call(sel.options||[]);
    var curOpt=opts.find(function(o){return o.selected})||opts[0];
    var cleanTitle=function(t){return String(t||'').replace(/\s*\([^)]*terbuka\)\s*$/,'').trim()};
    lbl.textContent=curOpt?cleanTitle(curOpt.textContent):'Memuat…';
    if(btn)btn.classList.toggle('single',opts.length<2);
    if(!list)return;
    var rawQ=qInp?(qInp.value||''):'',ql=rawQ.trim().toLocaleLowerCase('id');
    if(clr)clr.classList.toggle('on',rawQ.length>0);
    var shown=opts.filter(function(o){return !ql||String(o.textContent||'').toLocaleLowerCase('id').indexOf(ql)>=0});
    if(cnt)cnt.textContent=shown.length+(ql?' dari '+opts.length:' Proyek');
    list.innerHTML='';
    if(!shown.length){list.innerHTML='<div class="isu-pop-empty">Tidak ada proyek cocok.</div>';return;}
    shown.forEach(function(o){
      var raw=String(o.textContent||'').trim();
      var m=raw.match(/^(.*)\s+\(([^)]+)\)$/);
      var nm=m?m[1]:raw,bdg=m?m[2]:'';
      var b=document.createElement('button');
      b.type='button';b.className='isu-pop-opt'+(o.selected?' on':'');
      b.innerHTML='<span>'+esc(nm)+'</span>'+(bdg?'<span class="isu-pop-bdg">'+esc(bdg)+'</span>':'');
      b.onclick=function(){closeMenus();if(sel.value!==o.value){sel.value=o.value;sel.dispatchEvent(new Event('change',{bubbles:true}))}};
      list.appendChild(b);
    });
  }

  function syncHeroMeta(){
    var hero=heroEl();if(!hero)return;
    var h1=document.getElementById('isuHeroH1'),ey=document.getElementById('isuHeroEy'),sub=document.getElementById('isuHeroSub2'),acts=document.getElementById('isuHeroActs');
    var sel=document.getElementById('isuProjSel');
    var pn=sel&&sel.value?String((sel.options[sel.selectedIndex]||{}).textContent||'').replace(/\s*\([^)]*terbuka\)\s*$/,'').trim():'';
    var nextH=pn?'Isu Manajemen: <span>'+esc(pn)+'</span>':'Isu Manajemen <span>· Semua proyek</span>';
    if(h1&&h1.innerHTML!==nextH)h1.innerHTML=nextH;
    var num=function(id){var el=document.getElementById(id);return el?parseInt(el.textContent,10)||0:0};
    if(ey){
      var o=num('kOpen'),n=num('kNeed'),l=num('kLate');
      var eh='<span>Modul 1 · Dashboard Proyek</span>'
        +'<span class="isu-hero-pill">'+o+' terbuka</span>'
        +'<span class="isu-hero-pill '+(n?'warn':'ok')+'">'+n+' perlu update hari ini</span>'
        +'<span class="isu-hero-pill '+(l?'bad':'ok')+'">'+l+' lewat batas</span>';
      if(ey.innerHTML!==eh)ey.innerHTML=eh;
    }
    var st='Isu proyek per bidang EPCC, K3, dan syarat Effective Date. Jadwal update: Tinggi setiap hari kerja, Sedang 3 hari kerja, Rendah mingguan.';
    if(sub&&sub.textContent!==st)sub.textContent=st;
    // Pindahkan tombol aksi dari #isuLegacyActs ke #isuHeroActs
    var legActs=document.getElementById('isuLegacyActs');
    if(acts&&legActs){
      Array.prototype.slice.call(legActs.children).forEach(function(ch){acts.appendChild(ch)});
    }
    syncProjMenu();
  }

  function ensureStuckNodes(hero,mainEl){
    var host=document.getElementById('exStuckHost');
    if(!host&&mainEl){host=document.createElement('div');host.id='exStuckHost';host.hidden=true;mainEl.insertBefore(host,mainEl.firstChild)}
    var hSp=document.getElementById('isuHeroSpacer');
    var pSp=document.getElementById('isuPbarSpacer');
    if(!pSp&&hero&&hero.parentNode){pSp=document.createElement('div');pSp.id='isuPbarSpacer';hero.parentNode.insertBefore(pSp,hero.nextSibling)}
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
    var rightBox=hero?hero.querySelector('.isu-hero-right'):null;
    if(pbar&&rightBox&&pbar.parentNode!==rightBox)rightBox.appendChild(pbar);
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
      var host=document.getElementById('exStuckHost');
      clearStuckState({host:host,hSp:document.getElementById('isuHeroSpacer'),pSp:document.getElementById('isuPbarSpacer')});
      if(hdr.parentNode!==mainEl)mainEl.insertBefore(hdr,mainEl.firstChild);
      if(pbar&&pbar.parentNode!==mainEl)mainEl.insertBefore(pbar,hdr.nextSibling);
      var legActs=document.getElementById('isuLegacyActs'),acts=document.getElementById('isuHeroActs');
      if(acts&&legActs)Array.prototype.slice.call(acts.children).forEach(function(ch){legActs.appendChild(ch)});
      return;
    }

    hero.hidden=false;
    H.classList.add('ex-hero-hdr');
    ensureControls(hdr);
    syncHeroMeta();
    syncScrollHeader();
  }

  function schedSync(){if(!syncRaf)syncRaf=requestAnimationFrame(function(){syncRaf=0;syncUnifiedHeader()})}
  function schedMeta(){if(!metaRaf)metaRaf=requestAnimationFrame(function(){metaRaf=0;syncHeroMeta()})}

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
  ['isuProjSel','kOpen','kNeed','kLate'].forEach(function(id){
    var el=document.getElementById(id);
    if(el&&window.MutationObserver)new MutationObserver(schedMeta).observe(el,{childList:true,characterData:true,subtree:true});
  });
  var selEl=document.getElementById('isuProjSel');
  if(selEl)selEl.addEventListener('change',schedMeta);

  syncUnifiedHeader();
  setTimeout(syncUnifiedHeader,150);
  setTimeout(syncUnifiedHeader,600);
})();
</script>`;

const ISU_HERO_PATCHES = [
  { file: 'Isu', find: '</head>', replace: ISU_HERO_CSS + '\n</head>' },
  { file: 'Isu', find: '</body>', replace: ISU_HERO_JS + '\n</body>' },
];

module.exports = { ISU_HERO_PATCHES };
