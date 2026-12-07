'use strict';

/**
 * Highlight activities · kategori EPCC dan Umum (7 Des 2026).
 *
 * Input Progress: satu kotak "Highlight activities" menjadi dua kotak (EPCC, Umum). Penyimpanan tetap satu sel
 * HIGHLIGHT_ACTIVITY: baris EPCC ditulis apa adanya, baris Umum diawali "[Umum] ". Baris tanpa tag = EPCC, jadi data lama
 * tetap terbaca dan tidak perlu migrasi. #highlight tetap ada (disembunyikan) dengan properti value yang
 * membaca/menulis dua kotak itu, sehingga draf, salin minggu lalu, validasi, dan simpan memakai kode lama.
 * Weekly Progress: daftar highlight diurutkan EPCC dulu lalu Umum, berlabel kategori bila ada item Umum.
 * Konsumen lain (Executive, Portal, Sena, slide isu) memakai teks bersih tanpa tag.
 */

const HL_CSS = String.raw`
.hlc{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
@media (max-width:760px){.hlc{grid-template-columns:minmax(0,1fr)}}
.hlc-c{display:flex;flex-direction:column;gap:4px;min-width:0}
.hlc-c b{font-size:12px;font-weight:700;color:var(--ink)}
.hlc-c small{font-size:11px;color:var(--muted);line-height:1.35}
#highlight.invalid~.hlc textarea{border-color:var(--bad)}
`;

const HL_INPUT = String.raw`<label class="f" id="hlLabel"><span>Highlight activities <em>*</em></span><textarea id="highlight" hidden></textarea>
            <div class="hlc">
              <div class="hlc-c"><b>EPCC</b><small>Engineering, procurement, construction, commissioning</small><textarea class="inp" id="hlEpcc" rows="6" aria-label="Highlight EPCC" placeholder="1. …&#10;2. …"></textarea></div>
              <div class="hlc-c"><b>Umum</b><small>Perizinan, kontrak, administrasi, dan kegiatan non-EPCC</small><textarea class="inp" id="hlUmum" rows="6" aria-label="Highlight Umum" placeholder="1. …&#10;2. …"></textarea></div>
            </div></label>`;

const HL_JS = String.raw`<script id="hl-cat-js">
(function(){
  var h=document.getElementById('highlight'),e=document.getElementById('hlEpcc'),u=document.getElementById('hlUmum');
  if(!h||!e||!u)return;
  var nat=Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value');
  var TAG=/^\s*\[(EPCC|Umum)\]\s*/i;
  function lines(s){return String(s||'').split(/\n/).map(function(x){return x.replace(/\s+$/,'')}).filter(function(x){return x.trim()})}
  function parse(v){
    var a=[],b=[];
    lines(v).forEach(function(l){var m=l.match(TAG);var t=l.replace(TAG,'');if(m&&/^umum$/i.test(m[1]))b.push(t);else a.push(t)});
    e.value=a.join('\n');u.value=b.join('\n');
  }
  function join(){
    var a=lines(e.value).map(function(l){return l.replace(TAG,'')}),b=lines(u.value).map(function(l){return '[Umum] '+l.replace(TAG,'')});
    return a.concat(b).join('\n');
  }
  var init=nat.get.call(h);
  Object.defineProperty(h,'value',{configurable:true,get:join,set:function(v){parse(v)}});
  if(init)parse(init);
  function clr(){h.classList.remove('invalid')}
  e.addEventListener('input',clr);u.addEventListener('input',clr);
})();
</script>`;

const HL_DASH_CSS = String.raw`<style id="hl-dash-css">
.highlight .hl-tag{display:inline-block;margin-right:8px;padding:1px 7px;border-radius:999px;font-size:10.5px;font-weight:700;font-style:normal;letter-spacing:.03em;vertical-align:1px;background:rgba(30,111,192,.13);color:#1E6FC0}
.highlight .hl-tag.u{background:rgba(217,119,6,.14);color:#b45309}
html[data-theme="dark"] .highlight .hl-tag{background:rgba(96,165,250,.18);color:#93c5fd}
html[data-theme="dark"] .highlight .hl-tag.u{background:rgba(251,191,36,.16);color:#fcd34d}
</style>`;

const DASH_FIND = "hi=hi.flatMap(x=>String(x||'').split(/\\n+/)).map(x=>x.replace(/^\\s*\\d+[.)]\\s*/,'').trim()).filter(Boolean);document.getElementById('highlights').innerHTML=hi.length?hi.map((x,i)=>'<li><span class=\"n\">'+(i+1)+'</span><span>'+esc(x)+'</span></li>').join('')";
const DASH_REPL = "hi=hi.flatMap(x=>String(x||'').split(/\\n+/)).map(x=>{x=String(x).trim();const m=x.match(/^\\[(EPCC|Umum)\\]\\s*/i);return {u:!!(m&&/^umum$/i.test(m[1])),t:x.replace(/^\\[(EPCC|Umum)\\]\\s*/i,'').replace(/^\\s*\\d+[.)]\\s*/,'').trim()}}).filter(x=>x.t);const hiU=hi.some(x=>x.u);if(hiU)hi=hi.filter(x=>!x.u).concat(hi.filter(x=>x.u));document.getElementById('highlights').innerHTML=hi.length?hi.map((x,i)=>'<li><span class=\"n\">'+(i+1)+'</span><span>'+(hiU?'<em class=\"hl-tag'+(x.u?' u':'')+'\">'+(x.u?'Umum':'EPCC')+'</em>':'')+esc(x.t)+'</span></li>').join('')";

const HL_GS_PATCHES = [
  {
    file: 'Code',
    find: 'function weekText_(W, projectId, item, week) {',
    replace: "function hlPlain_(s) { return String(s || '').replace(/^[ \\t]*\\[(?:EPCC|Umum)\\][ \\t]*/gim, ''); }\nfunction weekText_(W, projectId, item, week) {",
  },
  {
    file: 'Code',
    find: "let hl = wk ? (weekText_(db.weekly, p.id, 'HIGHLIGHT_ACTIVITY', wk) || weekText_(db.weekly, p.id, 'HIGHLIGHT', wk)) : '';",
    replace: "let hl = wk ? hlPlain_(weekText_(db.weekly, p.id, 'HIGHLIGHT_ACTIVITY', wk) || weekText_(db.weekly, p.id, 'HIGHLIGHT', wk)) : '';",
  },
  {
    file: 'Code',
    find: "issue: weekOfMonth > 0 ? weekText_(db.weekly, p.id, 'HIGHLIGHT_ACTIVITY', weekOfMonth) : '',",
    replace: "issue: weekOfMonth > 0 ? hlPlain_(weekText_(db.weekly, p.id, 'HIGHLIGHT_ACTIVITY', weekOfMonth)) : '',",
  },
  {
    file: 'Code',
    find: "highlight: txt('HIGHLIGHT_ACTIVITY') || txt('HIGHLIGHT'), concerns: concerns,",
    replace: "highlight: hlPlain_(txt('HIGHLIGHT_ACTIVITY') || txt('HIGHLIGHT')), concerns: concerns,",
  },
];

const HL_HTML_PATCHES = [
  { file: 'InputProgress', find: '</style>', replace: HL_CSS + '</style>' },
  {
    file: 'InputProgress',
    find: '<label class="f"><span>Highlight activities <em>*</em></span><textarea class="inp" id="highlight" rows="5" placeholder="1. …&#10;2. …"></textarea></label>',
    replace: HL_INPUT,
  },
  { file: 'InputProgress', find: '</body>', replace: HL_JS + '\n</body>' },
  { file: 'Dashboard', find: '</head>', replace: HL_DASH_CSS + '\n</head>' },
  { file: 'Dashboard', find: DASH_FIND, replace: DASH_REPL },
];

module.exports = { HL_GS_PATCHES, HL_HTML_PATCHES };
