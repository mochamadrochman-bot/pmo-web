'use strict';

/**
 * Weekly Progress · kartu "Galeri foto proyek" (7 Des 2026).
 *
 * Tata letak bagian bawah halaman Weekly: baris 1 = Video minggu ini | Galeri foto, baris 2 = HSE performance
 * (urutan DOM tetap HSE, Video, Galeri agar indeks slide presentasi tidak bergeser; susunan visual lewat CSS order).
 * Foto: getGalleryIndex (foto terbaru proyek terpilih) + getGalleryThumbs (data-URI, jadi ikut tersalin ke presentasi).
 * Klik foto → lightbox dengan foto besar (getGalleryThumbs 1280), tombol ‹ › dan Esc.
 * Menu presentasi: slide "Galeri foto proyek" setelah slide Video.
 * Prefix CSS/ID: wkg-. Tidak mengedit legacy/; semua lewat patch find/replace.
 */

const WKG_CSS = String.raw`<style id="wkg-css">
#sec-hse>article:nth-child(1){order:3;grid-column:1/-1}
#sec-hse>article:nth-child(2){order:1}
#sec-hse>article:nth-child(3){order:2}
.wkg-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
@container panel (min-width:560px){.wkg-grid{grid-template-columns:repeat(4,minmax(0,1fr))}}
.wkg-grid button{all:unset;display:block;position:relative;aspect-ratio:4/3;border-radius:9px;overflow:hidden;background:var(--tint,#e8eef5);cursor:zoom-in}
.wkg-grid img{width:100%;height:100%;object-fit:cover;display:block}
.wkg-grid button:focus-visible{outline:2px solid var(--pri,#1E6FC0);outline-offset:2px}
.wkg-grid .wkg-cap{position:absolute;left:0;right:0;bottom:0;padding:14px 8px 5px;font-size:10.5px;line-height:1.25;color:#fff;background:linear-gradient(transparent,rgba(0,0,0,.62));white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wkg-empty{padding:26px 8px;text-align:center;color:var(--muted,#6f8296);font-size:13px}
.wkg-note{margin-top:8px;font-size:11px;color:var(--muted,#6f8296)}
#wkgLb{position:fixed;inset:0;z-index:99999;background:rgba(8,14,24,.86);display:flex;align-items:center;justify-content:center;flex-direction:column;gap:10px;padding:24px}
#wkgLb[hidden]{display:none}
#wkgLb img{max-width:min(1100px,92vw);max-height:78vh;border-radius:10px;background:#0b1320}
#wkgLb .wkg-lc{color:#fff;font-size:13px;text-align:center;max-width:min(900px,90vw)}
#wkgLb button{position:absolute;border:0;border-radius:50%;width:42px;height:42px;font-size:22px;line-height:42px;background:rgba(255,255,255,.16);color:#fff;cursor:pointer}
#wkgLb button:hover{background:rgba(255,255,255,.3)}
#wkgLb .wkg-x{top:18px;right:18px}
#wkgLb .wkg-p{left:18px;top:50%}
#wkgLb .wkg-n{right:18px;top:50%}
</style>`;

const WKG_CARD = String.raw`
      <article class="panel" id="wkgPanel">
        <div class="ph"><span class="pi"><i class="ic" data-ic="grid"></i></span><h3>Galeri foto proyek <span class="wk" id="wkgSub"></span></h3></div>
        <div class="pb"><div id="wkgBox"><div class="wkg-empty">Memuat foto…</div></div></div>
      </article>
`;

const WKG_JS = String.raw`<script id="wkg-js">
(function(){
  var MAX=8,memo=null,seq=0,cur=[],lbI=0,full={};
  function gs(fn,args){return new Promise(function(res,rej){try{var r=google.script.run.withSuccessHandler(res).withFailureHandler(rej);r[fn].apply(r,args)}catch(e){rej(e)}})}
  function tok(){try{if(typeof token!=='undefined'&&token)return token}catch(e){}try{return sessionStorage.getItem('pmoSessionToken')||''}catch(e){return ''}}
  function nk(v){return String(v||'').toUpperCase().replace(/^PROYEK\s+/,'').replace(/[^A-Z0-9]+/g,' ').trim()}
  function E(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
  function box(){return document.getElementById('wkgBox')}
  function index(){
    if(memo)return Promise.resolve(memo);
    return gs('getGalleryIndex',[tok()]).then(function(d){memo=d||{};return memo});
  }
  function pick(d,proj){
    var ps=((d&&d.projects)||[]).filter(function(p){return nk(p.name)===nk(proj)||nk(p.id)===nk(proj)});
    var out=[];
    ps.forEach(function(p){(p.months||[]).forEach(function(m){(m.photos||[]).forEach(function(x){if(x&&x.id)out.push({id:x.id,cap:x.caption||'',mon:m.label||m.key||'',k:String(m.key||'')})})})});
    out.sort(function(a,b){return a.k<b.k?1:a.k>b.k?-1:0});
    return out;
  }
  function paint(list,total){
    var b=box();if(!b)return;
    var sub=document.getElementById('wkgSub');if(sub)sub.textContent=total?'('+total+' foto)':'';
    if(!list.length){b.innerHTML='<div class="wkg-empty">Belum ada foto untuk proyek ini.</div>';return}
    b.innerHTML='<div class="wkg-grid">'+list.map(function(x,i){return '<button type="button" data-i="'+i+'" title="'+E(x.cap||x.mon)+'"><img alt="'+E(x.cap||'Foto proyek')+'" src="'+x.src+'">'+(x.cap?'<span class="wkg-cap">'+E(x.cap)+'</span>':'')+'</button>'}).join('')+'</div>'+(total>list.length?'<div class="wkg-note">Menampilkan '+list.length+' foto terbaru dari '+total+'.</div>':'');
    b.querySelectorAll('button').forEach(function(btn){btn.onclick=function(){openLb(+btn.getAttribute('data-i'))}});
  }
  function load(proj){
    var my=++seq,b=box();if(!b)return;
    b.innerHTML='<div class="wkg-empty">Memuat foto…</div>';
    index().then(function(d){
      if(my!==seq)return;
      var all=pick(d,proj),use=all.slice(0,MAX);
      if(!use.length){cur=[];paint([],0);return}
      return gs('getGalleryThumbs',[tok(),use.map(function(x){return x.id}),480]).then(function(r){
        if(my!==seq)return;
        var im=(r&&r.images)||{};
        cur=use.filter(function(x){return im[x.id]}).map(function(x){x.src=im[x.id];return x});
        paint(cur,all.length);
      });
    }).catch(function(){if(my===seq){var bb=box();if(bb)bb.innerHTML='<div class="wkg-empty">Foto belum dapat dimuat.</div>'}});
  }
  function lb(){
    var el=document.getElementById('wkgLb');
    if(el)return el;
    el=document.createElement('div');el.id='wkgLb';el.hidden=true;
    el.innerHTML='<button type="button" class="wkg-x" aria-label="Tutup">×</button><button type="button" class="wkg-p" aria-label="Foto sebelumnya">‹</button><img alt=""><div class="wkg-lc"></div><button type="button" class="wkg-n" aria-label="Foto berikutnya">›</button>';
    document.body.appendChild(el);
    el.onclick=function(e){if(e.target===el)closeLb()};
    el.querySelector('.wkg-x').onclick=closeLb;
    el.querySelector('.wkg-p').onclick=function(){step(-1)};
    el.querySelector('.wkg-n').onclick=function(){step(1)};
    document.addEventListener('keydown',function(e){if(el.hidden)return;if(e.key==='Escape')closeLb();else if(e.key==='ArrowLeft')step(-1);else if(e.key==='ArrowRight')step(1)});
    return el;
  }
  function show(){
    var el=lb(),x=cur[lbI];if(!x)return;
    var im=el.querySelector('img');im.src=full[x.id]||x.src;
    el.querySelector('.wkg-lc').textContent=(x.cap?x.cap+' · ':'')+x.mon+'  ('+(lbI+1)+'/'+cur.length+')';
    if(!full[x.id]){var id=x.id;gs('getGalleryThumbs',[tok(),[id],1280]).then(function(r){var u=r&&r.images&&r.images[id];if(u){full[id]=u;if(cur[lbI]&&cur[lbI].id===id)im.src=u}}).catch(function(){})}
  }
  function openLb(i){lbI=i;lb().hidden=false;show()}
  function closeLb(){var el=document.getElementById('wkgLb');if(el)el.hidden=true}
  function step(d){if(!cur.length)return;lbI=(lbI+d+cur.length)%cur.length;show()}
  window.wkGal=load;
})();
</script>`;

const WEEKLY_GALLERY_PATCHES = [
  { file: 'Dashboard', find: '</head>', replace: WKG_CSS + '\n</head>' },
  // Kartu galeri: setelah kartu Video (artikel ke-2 di #sec-hse), di dalam section yang sama.
  {
    file: 'Dashboard',
    find: '          <div class="media" id="media"><div class="note">Belum ada tautan materi pada minggu ini.</div></div>\n        </div>\n      </article>\n',
    replace: '          <div class="media" id="media"><div class="note">Belum ada tautan materi pada minggu ini.</div></div>\n        </div>\n      </article>\n' + WKG_CARD,
  },
  { file: 'Dashboard', find: '</body>', replace: WKG_JS + '\n</body>' },
  // Muat foto tiap proyek/week dirender.
  {
    file: 'Dashboard',
    find: "function render(data,requested){selectedProject=data.project||selectedProject||'Dermaga A';",
    replace: "function render(data,requested){selectedProject=data.project||selectedProject||'Dermaga A';try{if(window.wkGal&&window.__wkgProj!==selectedProject){window.__wkgProj=selectedProject;window.wkGal(selectedProject)}}catch(e){}",
  },
  // Menu presentasi: slide galeri setelah slide Video.
  {
    file: 'Dashboard',
    find: "p.appendChild(cl(av.querySelector(':scope>.ph')));if(vid)pb.appendChild(cl(vid));p.appendChild(pb);host.appendChild(p)}});\n    }\n",
    replace: "p.appendChild(cl(av.querySelector(':scope>.ph')));if(vid)pb.appendChild(cl(vid));p.appendChild(pb);host.appendChild(p)}});\n    }\n    const ag=art('#sec-hse',2);\n    if(ag&&ag.querySelector('.wkg-grid'))S.push({title:ttl(ag,'Galeri foto proyek'),node:ag});\n",
  },
];

// Galeri (Gallery.html, Portal, Weekly, Presentasi) mengikuti urutan dari server: foto terbaru dulu.
const GALLERY_GS_PATCHES = [
  {
    file: 'Code',
    find: 'files.sort(function(a, b) { return a.getDateCreated() - b.getDateCreated(); });',
    replace: 'files.sort(function(a, b) { return b.getDateCreated() - a.getDateCreated(); });',
  },
  {
    file: 'Code',
    find: "src: 'Folder galeri', date: formatDateId_(f.getDateCreated()) }",
    replace: "src: 'Folder galeri', date: formatDateId_(f.getDateCreated()), t: f.getDateCreated().getTime() }",
  },
  {
    file: 'Code',
    find: 'return { key: k, label: m.label, photos: by[k], actual: prog.actual,',
    replace: 'return { key: k, label: m.label, photos: by[k].slice().sort(function(a, b) { return (b.t || 0) - (a.t || 0); }), actual: prog.actual,',
  },
];

module.exports = { WEEKLY_GALLERY_PATCHES, GALLERY_GS_PATCHES };
