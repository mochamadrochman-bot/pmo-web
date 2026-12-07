'use strict';

/**
 * Weekly Progress · kartu "Galeri foto proyek" (7 Des 2026).
 *
 * Tata letak bagian bawah halaman Weekly: baris 1 = Video minggu ini | Galeri foto, baris 2 = HSE performance
 * (urutan DOM tetap HSE, Video, Galeri agar indeks slide presentasi tidak bergeser; susunan visual lewat CSS order).
 * Foto: getGalleryIndex (foto terbaru proyek terpilih) + <img src="/media/gal/:id"> (rute Node di drive-preview.js, cache
 * disk + browser) agar dimuat paralel. Skrip juga memulai sendiri bila render() halaman jalan sebelum skrip dimuat.
 * Klik foto → lightbox dengan foto besar (/media/gal/:id?w=1280), tombol ‹ › dan Esc.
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
.wkg-grid img{width:100%;height:100%;object-fit:cover;display:block;opacity:0;transition:opacity .2s}
.wkg-grid img.on{opacity:1}
.wkg-grid .wkg-sk{position:absolute;inset:0}
.wkg-grid button:focus-visible{outline:2px solid var(--pri,#1E6FC0);outline-offset:2px}
.wkg-grid .wkg-cap{position:absolute;left:0;right:0;bottom:0;padding:14px 8px 5px;font-size:10.5px;line-height:1.25;color:#fff;background:linear-gradient(transparent,rgba(0,0,0,.62));white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wkg-sk{display:block;width:100%;height:100%;background:linear-gradient(90deg,rgba(127,140,160,.12),rgba(127,140,160,.24),rgba(127,140,160,.12));background-size:200% 100%;animation:wkgSk 1.2s linear infinite}
@keyframes wkgSk{from{background-position:200% 0}to{background-position:-200% 0}}
@media (prefers-reduced-motion:reduce){.wkg-sk{animation:none}}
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
  var MAX=8,memo=null,seq=0,cur=[],lbI=0;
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
  // Thumbnail lewat /media/gal/:id (rute Node, cache disk + browser 7 hari): dimuat paralel oleh browser,
  // tiap foto tampil begitu siap, kunjungan berikutnya langsung dari cache browser.
  function src(id,w){return '/media/gal/'+encodeURIComponent(id)+'?w='+(w||480)}
  function paint(list,total){
    var b=box();if(!b)return;
    var sub=document.getElementById('wkgSub');if(sub)sub.textContent=total?'('+total+' foto)':'';
    if(!list.length){b.innerHTML='<div class="wkg-empty">Belum ada foto untuk proyek ini.</div>';return}
    b.innerHTML='<div class="wkg-grid">'+list.map(function(x,i){return '<button type="button" data-i="'+i+'" title="'+E(x.cap||x.mon)+'"><span class="wkg-sk"></span><img alt="'+E(x.cap||'Foto proyek')+'" src="'+src(x.id)+'" decoding="async">'+(x.cap?'<span class="wkg-cap">'+E(x.cap)+'</span>':'')+'</button>'}).join('')+'</div>'+(total>list.length?'<div class="wkg-note">Menampilkan '+list.length+' foto terbaru dari '+total+'.</div>':'');
    b.querySelectorAll('button').forEach(function(btn){
      var im=btn.querySelector('img'),sk=btn.querySelector('.wkg-sk');
      function ok(){if(sk)sk.remove();im.classList.add('on')}
      var x=cur[+btn.getAttribute('data-i')];
      // Cadangan bila rute gambar gagal: data-URI dari getGalleryThumbs (cara lama).
      function fb(){if(im.dataset.fb||!x){btn.remove();return}im.dataset.fb='1';gs('getGalleryThumbs',[tok(),[x.id],480]).then(function(r){var u=r&&r.images&&r.images[x.id];if(u)im.src=u;else btn.remove()}).catch(function(){btn.remove()})}
      if(im.complete&&im.naturalWidth)ok();else{im.onload=ok;im.onerror=fb}
      btn.onclick=function(){openLb(+btn.getAttribute('data-i'))};
    });
  }
  function load(proj){
    var my=++seq,b=box();if(!b)return;
    window.__wkgProj=proj;
    if(!memo)b.innerHTML='<div class="wkg-grid">'+[0,1,2,3,4,5,6,7].map(function(){return '<button type="button" tabindex="-1"><span class="wkg-sk"></span></button>'}).join('')+'</div>';
    index().then(function(d){
      if(my!==seq)return;
      var all=pick(d,proj);cur=all.slice(0,MAX);
      paint(cur,all.length);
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
    var im=el.querySelector('img');im.src=src(x.id,480);
    el.querySelector('.wkg-lc').textContent=(x.cap?x.cap+' · ':'')+x.mon+'  ('+(lbI+1)+'/'+cur.length+')';
    var id=x.id,big=new Image();big.onload=function(){if(cur[lbI]&&cur[lbI].id===id)im.src=big.src};big.src=src(id,1280);
  }
  function openLb(i){lbI=i;lb().hidden=false;show()}
  function closeLb(){var el=document.getElementById('wkgLb');if(el)el.hidden=true}
  function step(d){if(!cur.length)return;lbI=(lbI+d+cur.length)%cur.length;show()}
  window.wkGal=load;
  // render() halaman bisa sudah jalan sebelum skrip ini dimuat (data awal tersaji di halaman): mulai sekarang.
  function kick(){try{if(typeof selectedProject!=='undefined'&&selectedProject&&window.__wkgProj!==selectedProject)load(selectedProject)}catch(e){}}
  kick();if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',kick);
  // Muat index lebih awal supaya siap saat kartu digambar.
  index().catch(function(){});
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
    replace: "function render(data,requested){selectedProject=data.project||selectedProject||'Dermaga A';try{if(window.wkGal&&window.__wkgProj!==selectedProject)window.wkGal(selectedProject)}catch(e){}",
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
