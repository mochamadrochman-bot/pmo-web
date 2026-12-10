'use strict';

/**
 * Weekly Progress · kartu deviasi mingguan di bawah Kurva S (29 Nov 2026).
 *
 * Menggantikan strip grafik batang "Deviasi tiap 4 minggu" di dalam SVG #curve (legacy/Dashboard.html)
 * dengan deretan kartu bergaya "Peta deviasi bulanan" Monthly Executive Review:
 *   - 8 minggu terakhir sampai week terpilih (W(n-7)..Wn; proyek < 8 minggu mulai W1);
 *   - tiap kartu: nomor week, deviasi (aktual − plan, poin), plan & aktual kumulatif,
 *     panah perubahan deviasi dari minggu sebelumnya (▲ membaik / ▼ memburuk);
 *   - warna sama dengan Monthly: hijau > 0, kuning 0 s.d. −2, merah < −2;
 *   - hanya visual (tidak bisa diklik); 8 kolom → 4 → 2 mengikuti lebar card (container query).
 * Kartu berada di dalam .curve-wrap agar ikut tersalin ke mode presentasi Weekly.
 * Data: pointAt (plan/aktual kumulatif per week) yang sudah dipakai menggambar kurva — tanpa permintaan data baru.
 * Prefix CSS: wkdv-. Tidak mengedit legacy/; semua lewat patch find/replace (cek gas_patch_miss setelah deploy).
 */

const WKDV_CSS = String.raw`<style id="wkdv-css">
.wkdv{container-type:inline-size;margin-top:10px}
.wkdv:empty{display:none}
.wkdv-hd{display:flex;justify-content:space-between;align-items:center;gap:6px 12px;flex-wrap:wrap;margin-bottom:8px}
.wkdv-t{font-size:10.5px;font-weight:700;letter-spacing:.04em;color:var(--muted,#6f8296);text-transform:uppercase}
.wkdv-lg{display:flex;flex-wrap:wrap;gap:4px 12px;font-size:11px;color:var(--muted,#6f8296)}
.wkdv-lg i{display:inline-block;width:7px;height:7px;border-radius:50%;margin-right:5px;vertical-align:1px}
.wkdv-g{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:6px}
@container (max-width:600px){.wkdv-g{grid-template-columns:repeat(4,minmax(0,1fr))}}
@container (max-width:300px){.wkdv-g{grid-template-columns:repeat(2,minmax(0,1fr))}}
.wkdv-c{border-radius:9px;padding:8px 7px 7px;min-height:84px;font-variant-numeric:tabular-nums;background:var(--tint,#f1f5f9);color:var(--muted,#6f8296);cursor:default;user-select:none;position:relative}
.wkdv-c.wkdv-ok{background:rgba(22,135,93,.12);color:#16875d}
.wkdv-c.wkdv-wr{background:rgba(217,119,6,.13);color:#b45309}
.wkdv-c.wkdv-bd{background:rgba(200,50,50,.12);color:#c83232}
.wkdv-c.wkdv-on{box-shadow:inset 0 0 0 2px var(--pri,#0f5fa8)}
.wkdv-wk{font-size:11px;font-weight:700;color:var(--ink,#16324a)}
.wkdv-c.wkdv-on .wkdv-wk{color:var(--pri,#0f5fa8)}
.wkdv-dv{font-size:17px;font-weight:700;line-height:1.2;margin:3px 0 4px;white-space:nowrap;font-variant-numeric:tabular-nums}
.wkdv-dv small{font-size:10px;font-weight:600}
.wkdv-pr{font-size:10.5px;line-height:1.55;color:var(--ink,#16324a)}
.wkdv-pr b{font-weight:600}
.wkdv-ar{font-size:10.5px;font-weight:700;margin-top:3px;white-space:nowrap}
.wkdv-ar.up{color:#16875d}.wkdv-ar.down{color:#c83232}.wkdv-ar.eq{color:var(--muted,#6f8296)}
.wkdv-na{font-size:11px;margin-top:6px}
:root[data-theme="dark"] .wkdv-c{background:rgba(148,163,184,.10);color:#9bb0c3}
:root[data-theme="dark"] .wkdv-c.wkdv-ok{background:rgba(79,209,160,.14);color:#4fd1a0}
:root[data-theme="dark"] .wkdv-c.wkdv-wr{background:rgba(251,191,36,.14);color:#fbbf24}
:root[data-theme="dark"] .wkdv-c.wkdv-bd{background:rgba(248,113,113,.15);color:#f87171}
:root[data-theme="dark"] .wkdv-c.wkdv-on{box-shadow:inset 0 0 0 2px var(--pri-ink,#8fcaf6)}
:root[data-theme="dark"] .wkdv-wk,:root[data-theme="dark"] .wkdv-pr{color:#e3ecf4}
:root[data-theme="dark"] .wkdv-c.wkdv-on .wkdv-wk{color:#7dd3fc}
:root[data-theme="dark"] .wkdv-ar.up{color:#4fd1a0}:root[data-theme="dark"] .wkdv-ar.down{color:#f87171}
</style>
<script>
(function(){
  var NF=new Intl.NumberFormat('id-ID',{minimumFractionDigits:2,maximumFractionDigits:2});
  function num(v){if(v===null||v===undefined||v==='')return null;var n=Number(v);return isFinite(n)?n:null}
  function devAt(pointAt,w){var p=pointAt&&pointAt[w];if(!p)return null;var pl=num(p.plan),ac=num(p.actual);return pl===null||ac===null?null:{plan:pl,actual:ac,dev:Math.round((ac-pl)*100)/100}}
  /* pointAt: {week: {plan, actual}} dari renderer Kurva S; sel: week terpilih. */
  window.pmoWkDevCards=function(pointAt,sel){
    var svg=document.getElementById('curve');if(!svg)return;
    var wrap=svg.parentNode,host=wrap&&wrap.querySelector('.wkdv');
    if(!host){host=document.createElement('div');host.className='wkdv';wrap.appendChild(host)}
    sel=Number(sel)||0;
    if(sel<1){host.innerHTML='';return}
    var from=Math.max(1,sel-7),cards=[];
    for(var w=from;w<=sel;w++){
      var d=devAt(pointAt,w),prev=devAt(pointAt,w-1),ar='';
      if(d&&prev){var ch=Math.round((d.dev-prev.dev)*100)/100;
        ar=ch>0?'<div class="wkdv-ar up" title="Deviasi membaik dari W'+(w-1)+'">▲ '+NF.format(ch)+'</div>'
          :ch<0?'<div class="wkdv-ar down" title="Deviasi memburuk dari W'+(w-1)+'">▼ '+NF.format(Math.abs(ch))+'</div>'
          :'<div class="wkdv-ar eq" title="Deviasi sama dengan W'+(w-1)+'">= '+NF.format(0)+'</div>'}
      var on=w===sel?' wkdv-on':'';
      if(!d){cards.push('<div class="wkdv-c'+on+'" role="listitem"><div class="wkdv-wk">W'+w+'</div><div class="wkdv-na">Belum ada data</div></div>');continue}
      var dv=Math.round(d.dev*100)/100,cls=dv>0?'wkdv-ok':dv>=-2?'wkdv-wr':'wkdv-bd';
      cards.push('<div class="wkdv-c '+cls+on+'" role="listitem" aria-label="W'+w+' deviasi '+(dv>0?'+':'')+NF.format(dv)+' poin">'+
        '<div class="wkdv-wk">W'+w+'</div>'+
        '<div class="wkdv-dv">'+(dv>0?'+':'')+NF.format(dv)+'</div>'+
        '<div class="wkdv-pr">P <b>'+NF.format(d.plan)+'%</b><br>A <b>'+NF.format(d.actual)+'%</b></div>'+ar+'</div>');
    }
    host.innerHTML='<div class="wkdv-hd"><span class="wkdv-t">Deviasi mingguan (aktual − plan, poin) · W'+from+'–W'+sel+'</span>'+
      '<span class="wkdv-lg"><span><i style="background:#16875d"></i>Di atas plan</span><span><i style="background:#d97706"></i>0 s.d. −2</span><span><i style="background:#c83232"></i>&lt; −2</span></span></div>'+
      '<div class="wkdv-g" role="list">'+cards.join('')+'</div>';
  };
})();
</script>`;

const WEEKLY_DEVCARDS_PATCHES = [
  { file: 'Dashboard', find: '</head>', replace: WKDV_CSS + '\n</head>' },
  // Tinggi area kurva tetap (ch = H−T−B = 220); ruang strip batang (B=134) dibuang.
  { file: 'Dashboard', find: 'const W=520,H=380,L=42,R=18,T=26,B=134,', replace: 'const W=520,H=300,L=42,R=18,T=26,B=54,' },
  // Strip batang deviasi tiap 4 minggu dimatikan (blok dibungkus if(false)) lalu kartu dirender.
  {
    file: 'Dashboard',
    find: '  // Strip Grafik Batang Deviasi Tiap 4 Minggu (menggantikan teks vertikal -90deg agar mudah dibaca)\n',
    replace: '  // Strip batang deviasi tiap 4 minggu diganti kartu deviasi mingguan (src/gas/weekly-devcards.js)\n  if(false){\n',
  },
  {
    file: 'Dashboard',
    find: '  });\n  svg.innerHTML=s;',
    replace: '  });\n  }\n  svg.innerHTML=s;\n  if(window.pmoWkDevCards)window.pmoWkDevCards(pointAt,selectedWeek);',
  },
  {
    file: 'Dashboard',
    find: 'viewBox="0 0 520 380" role="img" aria-label="Kurva S progres mingguan"></svg></div>',
    replace: 'viewBox="0 0 520 300" role="img" aria-label="Kurva S progres mingguan"></svg><div class="wkdv" aria-label="Deviasi mingguan 8 minggu terakhir"></div></div>',
  },
  {
    file: 'Dashboard',
    find: '<span><i class="key positive"></i>Deviasi positif</span><span><i class="key negative"></i>Deviasi negatif</span>',
    replace: '',
  },
  { file: 'Dashboard', find: '<span class="hint">Week terpilih, deviasi per 4 minggu</span>', replace: '<span class="hint">Week terpilih, deviasi 8 minggu terakhir</span>' },
  { file: 'Dashboard', find: 'deviasi dihitung tiap 4 minggu.', replace: 'kartu deviasi menampilkan 8 minggu terakhir sampai week terpilih.' },
];

module.exports = { WEEKLY_DEVCARDS_PATCHES };
