'use strict';

/**
 * Isu Manajemen · sambungan ke Weekly Progress, Input Progress Mingguan, dan lonceng notifikasi (9 Des 2026).
 *
 * Weekly (Dashboard):
 *   - Concern item per bidang EPCC: concern dari input weekly (label "Input weekly") + isu terbuka dari Isu Manajemen
 *     bidang yang sama (label "Isu Manajemen") yang tercentang untuk Week itu.
 *   - Mitigasi risiko: rencana tindak lanjut isu tersebut beserta progresnya.
 *   - Issue K3 (kotak HSE): isu bidang K3.
 *   - Bagian baru "Rekap isu minggu ini" (#sec-isu): terbuka awal/akhir Week, baru, selesai, update tercatat vs jadwal,
 *     tabel per isu, grafik kumulatif per Week. Tersembunyi bila proyek belum punya isu.
 *   Data: GET /api/isu/weekly?project=&week= (routes/isu.js). Week yang lewat >7 hari memakai salinan tersimpan.
 * Input Progress Mingguan: tiap bidang menampilkan isu terbukanya dengan centang (default tercentang);
 *   menghilangkan centang = tidak tampil di Weekly Week itu (POST /api/isu/weekly/include, tersimpan langsung).
 * Lonceng: isu yang lewat jadwal update (Tinggi tiap hari kerja, Sedang 3, Rendah 5 hari kerja) untuk Admin/PIC proyeknya.
 * Prefix CSS/ID: wki-. Tidak mengedit legacy/; semua lewat patch find/replace.
 */

// ---------------------------------------------------------------- server (kode lama): lonceng
const ISU_GS = String.raw`
var __isuOrigNtf = getNotifications;
getNotifications = function(token) {
  var r = __isuOrigNtf(token);
  try {
    if (!r || !r.success) return r;
    var user = requireUser_(token), role = String(user.role || '').trim().toUpperCase();
    if (['ADMIN', 'INPUT', 'PIC'].indexOf(role) < 0) return r;
    var due = __bridge.isu().due() || [];
    if (!due.length) return r;
    var db = loadDb_(), by = {}, order = [];
    due.forEach(function(x) {
      var p = (db.allProjects || []).filter(function(q) { return q.id === x.project; })[0];
      if (!p || !userCanOperateProject_(user, p)) return;
      if (!by[p.id]) { by[p.id] = { p: p, list: [] }; order.push(p.id); }
      by[p.id].list.push(x);
    });
    var add = order.map(function(k) {
      var g = by[k], L = g.list.slice().sort(function(a, b) { return b.lateDays - a.lateDays; });
      var late = L.filter(function(x) { return x.lateDays > 0; }).length;
      return { id: 'isu:' + k + ':' + L[0].today + ':' + L.length, kind: 'isu', level: late ? 'bad' : 'warn', project: g.p.name,
        title: L.length === 1 ? 'Isu perlu update hari ini' : L.length + ' isu perlu update hari ini',
        text: L.slice(0, 3).map(function(x) { return x.title + (x.lateDays > 0 ? ' (terlambat ' + x.lateDays + ' hari)' : ''); }).join('; ') +
          (L.length > 3 ? '; dan ' + (L.length - 3) + ' lainnya' : '') + '. Buka Isu Manajemen untuk mengisi update harian.',
        when: '', action: { page: 'isu', project: g.p.name, issue: L.length === 1 ? String(L[0].id) : '' } };
    });
    if (!add.length) return r;
    var items = (r.items || []).slice(), acc = items.filter(function(x) { return x.kind === 'account'; }), rest = items.filter(function(x) { return x.kind !== 'account'; });
    r = Object.assign({}, r, { items: acc.concat(add, rest) });
  } catch (e) { /* notifikasi lain tetap tampil */ }
  return r;
};
`;

const ISU_ICON = '<path d="M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z"/><path d="M12 9v4M12 17h.01"/>';

// ---------------------------------------------------------------- Weekly Progress
const WKI_CSS = String.raw`<style id="wki-css">
.wki{margin-top:8px;display:flex;flex-direction:column;gap:6px}
.wki-src{display:inline-block;margin:0 0 3px;font-size:10.5px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--muted,#6f8296)}
.wki-it{padding:7px 9px;border-radius:9px;background:var(--tint,#f2f6fa);border:1px solid var(--line,#e0e8f0);font-size:12.5px;line-height:1.4}
.wki-it b{color:var(--navy,#0b3a66);font-weight:700}
.wki-it .wki-m{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:2px;font-size:11.5px;color:var(--muted,#6f8296)}
.wki-it p{margin:3px 0 0;font-size:12px;color:var(--ink,#132b43)}
.wki-b{display:inline-flex;align-items:center;padding:1px 7px;border-radius:99px;font-size:10.5px;font-weight:700;white-space:nowrap;background:var(--soft,#e6eef6);color:var(--pri-ink,#0f5fa8)}
.wki-b.bad{background:rgba(220,38,38,.12);color:#b42318}.wki-b.warn{background:rgba(245,158,11,.16);color:#9a5b00}.wki-b.ok{background:rgba(16,185,129,.14);color:#0e7a56}
html[data-theme="dark"] .wki-b.bad{color:#f87171}html[data-theme="dark"] .wki-b.warn{color:#fbbf24}html[data-theme="dark"] .wki-b.ok{color:#34d399}
.wki-pg{display:inline-flex;align-items:center;gap:5px}
.wki-pg i{display:inline-block;width:44px;height:5px;border-radius:99px;background:var(--soft,#e6eef6);overflow:hidden;position:relative}
.wki-pg i::after{content:"";position:absolute;left:0;top:0;bottom:0;width:var(--w,0%);background:#10b981}
.wki-act{font-size:12px;padding:3px 0;display:flex;gap:8px;align-items:baseline;justify-content:space-between;border-top:1px dashed var(--line,#e0e8f0)}
.wki-act:first-of-type{border-top:0}
.wki-orig{color:var(--ink,#132b43)}
#sec-isu .pb{display:flex;flex-direction:column;gap:14px}
.wki-kpi{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px}
.wki-kpi div{padding:10px 12px;border-radius:12px;background:var(--tint,#f2f6fa);border:1px solid var(--line,#e0e8f0)}
.wki-kpi small{display:block;font-size:11px;color:var(--muted,#6f8296);font-weight:600}
.wki-kpi b{display:block;font-size:20px;font-weight:800;color:var(--navy,#0b3a66);font-variant-numeric:tabular-nums}
.wki-kpi em{font-style:normal;font-size:11px;color:var(--muted,#6f8296)}
.wki-two{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(260px,1fr);gap:14px;align-items:start}
.wki-tbl{width:100%;border-collapse:collapse;font-size:12.5px}
.wki-tbl th{text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:var(--muted,#6f8296);padding:7px 8px;border-bottom:1px solid var(--line,#e0e8f0)}
.wki-tbl td{padding:8px;border-bottom:1px solid var(--line,#e0e8f0);vertical-align:top}
.wki-tbl td b{color:var(--navy,#0b3a66)}
.wki-tbl small{display:block;color:var(--muted,#6f8296);font-size:11px}
.wki-tbl .num{text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
.wki-chart{border:1px solid var(--line,#e0e8f0);border-radius:12px;padding:10px 12px}
.wki-chart h4{margin:0 0 6px;font-size:12.5px;color:var(--navy,#0b3a66)}
.wki-chart svg{width:100%;height:auto;display:block}
.wki-lg{display:flex;gap:12px;font-size:11px;color:var(--muted,#6f8296);margin-top:4px}
.wki-lg i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:4px;vertical-align:-1px}
.wki-foot{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;font-size:11.5px;color:var(--muted,#6f8296)}
.wki-foot a{color:var(--pri-ink,#0f5fa8);font-weight:600;text-decoration:none}
.wki-foot a:hover{text-decoration:underline}
@media (max-width:900px){.wki-kpi{grid-template-columns:repeat(2,minmax(0,1fr))}.wki-two{grid-template-columns:1fr}}
</style>`;

const WKI_SECTION = `<section id="sec-isu" class="anchor" hidden>
      <article class="panel">
        <div class="ph"><span class="pi"><i class="ic" data-ic="alert"></i></span><h3>Rekap isu minggu ini</h3><span class="hint" id="wkiHint"></span></div>
        <div class="pb" id="wkiBody"></div>
      </article>
    </section>
    `;

const WKI_JS = String.raw`<script id="wki-js">
(function(){
  if(window.__wki)return;window.__wki=true;
  var D=null,key='',busy='',off=false,raf=0;
  var EPC=['ENGINEERING','PROCUREMENT','CONSTRUCTION','COMMISSIONING'];
  var BL=['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  function fd(s){var m=String(s||'').match(/^(\d{4})-(\d{2})-(\d{2})/);return m?(+m[3])+' '+BL[+m[2]-1]:''}
  function $(id){return document.getElementById(id)}
  function proj(){var p='';try{if(typeof selectedProject!=='undefined')p=selectedProject}catch(e){}return String(p||($('weeklyProjectName')||{}).textContent||'').trim()}
  function wk(){var s=$('weekSelect');return s?Number(s.value)||0:0}
  function base(){try{if(typeof appUrl!=='undefined'&&appUrl)return appUrl}catch(e){}return '/app'}
  function sev(s){return '<span class="wki-b '+(s==='Tinggi'?'bad':s==='Sedang'?'warn':'')+'">'+esc(s)+'</span>'}
  function st(s){return '<span class="wki-b '+(s==='Selesai'?'ok':'')+'">'+esc(s||'—')+'</span>'}
  function pg(v){return v==null?'':'<span class="wki-pg"><i style="--w:'+Math.max(0,Math.min(100,v))+'%"></i>'+v+'%</span>'}
  function link(id){return base()+'?page=isu&project='+encodeURIComponent(proj())+(id?'&issue='+id:'')}
  function sched(){if(off)return;cancelAnimationFrame(raf);raf=requestAnimationFrame(function(){setTimeout(load,0)})}
  function load(){
    var p=proj(),w=wk();if(!p||!w)return;var k=p.toUpperCase()+'|'+w;
    if(k===key){paint();return}
    if(busy===k)return;busy=k;
    fetch('/api/isu/weekly?project='+encodeURIComponent(p)+'&week='+w,{credentials:'same-origin'}).then(function(r){return r.json()}).then(function(j){
      busy='';
      if(!j||!j.ok){if(j&&/tidak tersedia/i.test(j.error||''))off=true;D=null;key=k;paint();return}
      if(k!==proj().toUpperCase()+'|'+wk())return sched();
      D=j.data;key=k;paint();
    }).catch(function(){busy=''});
  }
  function items(b){return D&&D.items?D.items.filter(function(i){return i.included&&String(i.bidang).toUpperCase()===b}):[]}
  function itemHtml(i){
    return '<div class="wki-it"><a href="'+esc(link(i.id))+'" target="_top" style="text-decoration:none"><b>'+esc(i.title)+'</b></a>'
      +'<div class="wki-m">'+sev(i.severity)+st(i.statusEnd)+(i.pic?'<span>PIC '+esc(i.pic)+'</span>':'')+(i.target?'<span>Batas '+fd(i.target)+'</span>':'')+pg(i.progress)+'</div>'
      +(i.lastProgress?'<p>'+esc(i.lastProgress)+(i.lastTgl?' <span style="color:var(--muted,#6f8296)">('+fd(i.lastTgl)+')</span>':'')+'</p>':'')+'</div>';
  }
  function clean(root){if(!root)return;Array.prototype.forEach.call(root.querySelectorAll('td'),function(td){if(td.__wkiOrig!=null){td.innerHTML=td.__wkiOrig;td.__wkiOrig=null}})}
  // Teks bawaan "Belum ada concern/mitigasi" disembunyikan bila ada isu, supaya tidak bertentangan.
  function wrap(td){if(td.__wkiOrig==null)td.__wkiOrig=td.innerHTML;var t=String(td.textContent||'').trim();td.innerHTML=/^Belum ada (concern|mitigasi)/i.test(t)?'':'<span class="wki-src">Input weekly</span><div class="wki-orig">'+td.__wkiOrig+'</div>'}
  function paint(){
    var cb=$('concerns'),mb=$('mitigations'),kb=$('k3issue');
    var mute=[cb,mb,kb].filter(Boolean);mute.forEach(function(n){n.__wkiBusy=true});
    try{
      [cb,mb].forEach(clean);if(kb)kb.querySelectorAll('.wki').forEach(function(n){n.remove()});
      if(D&&D.baseline&&D.items){
        if(cb)Array.prototype.forEach.call(cb.rows,function(tr){
          var b=String((tr.cells[0]||{}).textContent||'').trim().toUpperCase(),L=items(b),td=tr.cells[2];if(!L.length||!td)return;
          wrap(td);
          td.insertAdjacentHTML('beforeend','<div class="wki"><span class="wki-src">Isu Manajemen</span>'+L.map(itemHtml).join('')+'</div>');
        });
        if(mb)Array.prototype.forEach.call(mb.rows,function(tr){
          var b=String((tr.cells[0]||{}).textContent||'').trim().toUpperCase(),td=tr.cells[1];if(!td)return;
          var A=[];items(b).forEach(function(i){(i.actions||[]).forEach(function(a){if(a.status!=='Selesai')A.push({a:a,i:i})})});if(!A.length)return;
          wrap(td);
          td.insertAdjacentHTML('beforeend','<div class="wki"><span class="wki-src">Tindak lanjut isu</span>'+A.map(function(x){return '<div class="wki-act"><span>'+esc(x.a.title)+(x.a.pic?' <small style="color:var(--muted,#6f8296)">· '+esc(x.a.pic)+'</small>':'')+(x.a.target?' <small style="color:var(--muted,#6f8296)">· '+fd(x.a.target)+'</small>':'')+'</span>'+pg(x.a.progress)+'</div>'}).join('')+'</div>');
        });
        var K=items('K3');
        if(kb&&K.length)kb.insertAdjacentHTML('beforeend','<div class="wki"><span class="wki-src">Isu Manajemen · K3</span>'+K.map(itemHtml).join('')+'</div>');
      }
      recap();
    }finally{setTimeout(function(){mute.forEach(function(n){n.__wkiBusy=false})},0)}
  }
  function chart(S){
    if(!S||S.length<2)return '';
    var W=320,H=150,pl=26,pb=20,pt=8,mx=Math.max(1,Math.max.apply(null,S.map(function(s){return Math.max(s.open,s.closed)})));
    var bw=(W-pl-6)/S.length,y=function(v){return pt+(H-pt-pb)*(1-v/mx)};
    var bars=S.map(function(s,i){var x=pl+i*bw+bw*.18,h=(H-pb)-y(s.open);return '<rect x="'+x.toFixed(1)+'" y="'+y(s.open).toFixed(1)+'" width="'+(bw*.64).toFixed(1)+'" height="'+Math.max(0,h).toFixed(1)+'" rx="2" fill="#f59e0b" opacity=".85"><title>Week '+s.week+': '+s.open+' terbuka</title></rect>'}).join('');
    var line=S.map(function(s,i){return (i?'L':'M')+(pl+i*bw+bw/2).toFixed(1)+' '+y(s.closed).toFixed(1)}).join(' ');
    var dots=S.map(function(s,i){return '<circle cx="'+(pl+i*bw+bw/2).toFixed(1)+'" cy="'+y(s.closed).toFixed(1)+'" r="2.6" fill="#10b981"><title>Week '+s.week+': '+s.closed+' selesai kumulatif</title></circle>'}).join('');
    var step=Math.max(1,Math.ceil(S.length/8)),lb=S.map(function(s,i){return i%step&&i!==S.length-1?'':'<text x="'+(pl+i*bw+bw/2).toFixed(1)+'" y="'+(H-5)+'" font-size="9" text-anchor="middle" fill="currentColor" opacity=".7">W'+s.week+'</text>'}).join('');
    var ax='<text x="'+(pl-6)+'" y="'+(y(mx)+3).toFixed(1)+'" font-size="9" text-anchor="end" fill="currentColor" opacity=".7">'+mx+'</text><text x="'+(pl-6)+'" y="'+(y(0)+3).toFixed(1)+'" font-size="9" text-anchor="end" fill="currentColor" opacity=".7">0</text><line x1="'+pl+'" x2="'+W+'" y1="'+y(0)+'" y2="'+y(0)+'" stroke="currentColor" opacity=".2"/>';
    return '<div class="wki-chart"><h4>Kumulatif per Week</h4><svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Isu terbuka akhir Week dan selesai kumulatif" style="color:var(--muted,#6f8296)">'+ax+bars+'<path d="'+line+'" fill="none" stroke="#10b981" stroke-width="2"/>'+dots+lb+'</svg><div class="wki-lg"><span><i style="background:#f59e0b"></i>Terbuka akhir Week</span><span><i style="background:#10b981"></i>Selesai kumulatif</span></div></div>';
  }
  function recap(){
    var sec=$('sec-isu'),body=$('wkiBody'),nav=document.querySelector('[data-wki-nav]');if(!sec||!body)return;
    var has=!!(D&&D.baseline&&D.recap&&(D.items.length||D.recap.openStart||D.recap.closed));
    sec.hidden=!has;if(nav)nav.hidden=!has;
    if(!has){body.innerHTML='';return}
    var R=D.recap;
    $('wkiHint').textContent='Week '+D.week+' · '+fd(D.range.from)+' – '+fd(D.range.to)+(D.locked?' · salinan tersimpan':'');
    var k='<div class="wki-kpi">'
      +'<div><small>Terbuka awal Week</small><b>'+R.openStart+'</b></div>'
      +'<div><small>Isu baru</small><b>'+R.added+'</b></div>'
      +'<div><small>Selesai</small><b>'+R.closed+'</b></div>'
      +'<div><small>Terbuka akhir Week</small><b>'+R.openEnd+'</b></div>'
      +'<div><small>Update tercatat</small><b>'+R.updates+'</b><em>jadwal ±'+R.expected+'</em></div></div>';
    var rows=D.items.map(function(i){
      return '<tr><td><b>'+esc(i.title)+'</b><small>'+esc(i.bidang)+' · '+esc(i.severity)+(i.isNew?' · baru':'')+(i.included?'':' · tidak ditampilkan di Concern')+'</small>'+(i.lastProgress?'<small>'+esc(i.lastProgress)+'</small>':'')+'</td>'
        +'<td>'+(i.statusStart?st(i.statusStart):'<span class="wki-b">Baru</span>')+' → '+st(i.statusEnd)+'</td>'
        +'<td class="num">'+i.updates+(i.expected?' / '+i.expected:'')+'</td><td class="num">'+(i.progress==null?'—':pg(i.progress))+'</td></tr>';
    }).join('');
    var tbl=rows?'<div style="overflow-x:auto"><table class="wki-tbl"><thead><tr><th>Isu</th><th>Status awal → akhir</th><th class="num">Update</th><th class="num">Progres</th></tr></thead><tbody>'+rows+'</tbody></table></div>':'<p style="margin:0;color:var(--muted,#6f8296);font-size:13px">Tidak ada isu terbuka pada Week ini.</p>';
    body.innerHTML=k+'<div class="wki-two"><div>'+tbl+'</div>'+chart(D.series)+'</div>'
      +'<div class="wki-foot"><span>Sumber: Isu Manajemen. Update tercatat dibandingkan jadwal update menurut tingkat isu.'+(D.locked?' Week ini sudah disalin, jadi perubahan isu sesudahnya tidak mengubah rekap.':'')+'</span><a href="'+esc(link(''))+'" target="_top">Buka Isu Manajemen →</a></div>';
  }
  function watch(id){var el=$(id);if(el&&window.MutationObserver)new MutationObserver(function(){if(!el.__wkiBusy)sched()}).observe(el,{childList:true})}
  function start(){watch('concerns');watch('mitigations');watch('k3issue');var s=$('weekSelect');if(s)s.addEventListener('change',sched);sched()}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
</script>`;

// ---------------------------------------------------------------- Input Progress Mingguan
const WKI_INPUT_CSS = String.raw`<style id="wki-in-css">
.wki-in{grid-column:1/-1;margin-top:2px;padding:10px 12px;border-radius:12px;border:1px dashed var(--line,#dce5ed);background:var(--tint,#f4f8fb)}
.wki-in-h{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;font-size:12px;font-weight:700;color:var(--muted,#5b7085);margin-bottom:6px}
.wki-in-h a{color:var(--pri-ink,#0f5fa8);text-decoration:none;font-weight:600}
.wki-ck{display:flex;gap:10px;align-items:flex-start;padding:7px 4px;border-top:1px solid var(--line,#e0e8f0);cursor:pointer}
.wki-ck:first-of-type{border-top:0}
.wki-ck input{width:18px;height:18px;margin:2px 0 0;flex:none;accent-color:var(--pri,#0f5fa8)}
.wki-ck b{display:block;font-size:13px;color:var(--ink,#132b43)}
.wki-ck small{display:block;font-size:11.5px;color:var(--muted,#5b7085)}
.wki-ck.off b{color:var(--muted,#5b7085);text-decoration:line-through}
.wki-in-n{font-size:11.5px;color:var(--muted,#5b7085);margin-top:6px}
.wki-in-n.ok{color:#0e7a56}.wki-in-n.bad{color:#b42318}
.wki-k3{display:block;padding:14px 0;border-top:1px solid var(--line,#e0e8f0)}
@media (max-width:760px){.wki-ck input{width:22px;height:22px}}
</style>`;

const WKI_INPUT_JS = String.raw`<script id="wki-in-js">
(function(){
  var seq=0;
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  function base(){try{if(typeof appUrl!=='undefined'&&appUrl)return appUrl}catch(e){}return '/app'}
  function block(D,L,title){
    var lock=D.locked?'<div class="wki-in-n">Week ini sudah disalin ke Weekly. Mengubah centang akan memperbarui salinannya.</div>':'';
    return '<div class="wki-in" data-wki-box><div class="wki-in-h"><span>'+esc(title)+' · centang = tampil di Concern item Weekly</span><a href="'+esc(base()+'?page=isu&project='+encodeURIComponent(D.project))+'" target="_top">Buka Isu Manajemen</a></div>'
      +L.map(function(i){return '<label class="wki-ck'+(i.included?'':' off')+'"><input type="checkbox" data-wki-id="'+i.id+'"'+(i.included?' checked':'')+(D.canEdit?'':' disabled')+'><span><b>'+esc(i.title)+'</b><small>'+esc(i.severity)+' · '+esc(i.statusEnd)+(i.progress!=null?' · progres '+i.progress+'%':'')+(i.lastProgress?' · '+esc(i.lastProgress):'')+'</small></span></label>'}).join('')
      +lock+'<div class="wki-in-n" data-wki-msg hidden></div></div>';
  }
  window.pmoIsuInput=function(d){
    var my=++seq,box=document.getElementById('concernRows');if(!box||!d||!d.project||!d.week)return;
    box.querySelectorAll('[data-wki-box],.wki-k3').forEach(function(n){n.remove()});
    fetch('/api/isu/weekly?mode=input&project='+encodeURIComponent(d.project.id)+'&week='+encodeURIComponent(d.week),{credentials:'same-origin'}).then(function(r){return r.json()}).then(function(j){
      if(my!==seq||!j||!j.ok||!j.data||!j.data.baseline)return;
      var D=j.data,open=(D.items||[]).filter(function(i){return !i.closedInWeek||i.updates});if(!open.length)return;
      box.querySelectorAll('.cc').forEach(function(cc){
        var b=String((cc.querySelector('.who b')||{}).textContent||'').trim().toUpperCase();
        var L=open.filter(function(i){return String(i.bidang).toUpperCase()===b});
        if(L.length)cc.insertAdjacentHTML('beforeend',block(D,L,'Isu Manajemen terbuka ('+L.length+')'));
      });
      var K=open.filter(function(i){return i.bidang==='K3'});
      if(K.length)box.insertAdjacentHTML('beforeend','<div class="wki-k3">'+block(D,K,'Isu Manajemen K3 ('+K.length+')')+'</div>');
      box.querySelectorAll('[data-wki-id]').forEach(function(cb){cb.addEventListener('change',function(){
        var wrap=cb.closest('[data-wki-box]'),msg=wrap&&wrap.querySelector('[data-wki-msg]'),lab=cb.closest('.wki-ck'),on=cb.checked;
        cb.disabled=true;
        fetch('/api/isu/weekly/include',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({project:d.project.id,week:d.week,issueId:Number(cb.getAttribute('data-wki-id')),included:on})})
          .then(function(r){return r.json()}).then(function(r){
            cb.disabled=false;if(!r||!r.ok)throw new Error(r&&r.error||'Gagal menyimpan.');
            if(lab)lab.classList.toggle('off',!on);
            if(msg){msg.hidden=false;msg.className='wki-in-n ok';msg.textContent=on?'Tersimpan: isu tampil di Weekly Week '+d.week+'.':'Tersimpan: isu tidak tampil di Weekly Week '+d.week+'.'}
          }).catch(function(e){cb.disabled=false;cb.checked=!on;if(msg){msg.hidden=false;msg.className='wki-in-n bad';msg.textContent=e.message}});
      })});
    }).catch(function(){});
  };
})();
</script>`;

const HTML_PATCHES = [
  // Weekly Progress
  { file: 'Dashboard', find: '</head>', replace: WKI_CSS + '\n</head>' },
  { file: 'Dashboard', find: '    <section id="sec-rtl" class="anchor" hidden>', replace: '    ' + WKI_SECTION + '<section id="sec-rtl" class="anchor" hidden>' },
  {
    file: 'Dashboard',
    find: '<button type="button" class="nav sub" data-target="sec-risiko" title="Concern dan mitigasi"><i class="ic" data-ic="alert"></i><span>Concern dan mitigasi</span></button>',
    replace: '<button type="button" class="nav sub" data-target="sec-risiko" title="Concern dan mitigasi"><i class="ic" data-ic="alert"></i><span>Concern dan mitigasi</span></button>' +
      '<button type="button" class="nav sub" data-target="sec-isu" title="Rekap isu minggu ini" data-wki-nav hidden><i class="ic">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ISU_ICON + '</svg></i><span>Rekap isu minggu ini</span></button>',
  },
  { file: 'Dashboard', find: '</body>', replace: WKI_JS + '\n</body>' },
  // Input Progress Mingguan
  { file: 'InputProgress', find: '</head>', replace: WKI_INPUT_CSS + '\n</head>' },
  { file: 'InputProgress', find: '  rtlEdit=null;renderRtl();\n', replace: '  rtlEdit=null;renderRtl();\n  try{if(window.pmoIsuInput)window.pmoIsuInput(d)}catch(e){}\n' },
  { file: 'InputProgress', find: '</body>', replace: WKI_INPUT_JS + '\n</body>' },
  // Lonceng: klik notifikasi isu membuka rincian isunya.
  {
    file: 'AccountMenu',
    find: "(a.sena?'&sena='+encodeURIComponent(a.sena):'');",
    replace: "(a.sena?'&sena='+encodeURIComponent(a.sena):'')+(a.issue?'&issue='+encodeURIComponent(a.issue):'');",
  },
];

module.exports = { ISU_GS, HTML_PATCHES };
