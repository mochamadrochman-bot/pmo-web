'use strict';

/**
 * Input Progress Bulanan · tombol "Unggah file" untuk laporan bulanan (4 Des 2026).
 *
 * Di kartu "Dokumen laporan bulanan", selain menempel link, PIC/Admin bisa mengunggah file laporan
 * (PDF, PowerPoint, Excel, Word; maks 200 MB). File dikirim langsung dari browser ke Drive akun tim proyek
 * (folder "Laporan Bulanan/YYYY-MM"), per potongan 16 MB, bisa dijeda/dilanjutkan. Setelah selesai, link file
 * terisi otomatis di kolom "Link laporan bulanan" dan ikut tersimpan saat menekan Simpan laporan
 * (alur simpan & sinkron Document Control tidak berubah). Server: routes/monthly-upload.js + lib/monthly-upload.js.
 * Prefiks CSS: mu-.
 */

const FIND_INPUT = '<label class="f"><span>Link laporan bulanan</span><input class="inp" id="reportUrl" type="url" placeholder="https://…"></label>';
const REPL_INPUT = FIND_INPUT +
  '<div class="mu-row"><button type="button" class="mu-btn" id="muPick"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 16V4"/><path d="M7 9l5-5 5 5"/><path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/></svg>Unggah file</button>' +
  '<span class="mu-hint">PDF, PowerPoint, Excel, Word · maks 200 MB · masuk ke Drive akun tim proyek</span></div>' +
  '<input type="file" id="muFile" hidden accept=".pdf,.ppt,.pptx,.xls,.xlsx,.doc,.docx">' +
  '<div class="mu" id="muBox" hidden><div class="mu-top"><span class="mu-t" aria-live="polite"></span>' +
  '<button type="button" id="muPause" hidden>Jeda</button><button type="button" id="muCancel" hidden>Batal</button></div>' +
  '<div class="mu-bar"><i></i></div><div class="mu-dest"></div></div>';

const FIND_HEAD = '<p>Tautan dokumen laporan (Google Drive / OneDrive).</p>';
const REPL_HEAD = '<p>Tempel tautan dokumen laporan (Google Drive / OneDrive) atau unggah filenya.</p>';

const CSS = `<style id="pmoMuCss">
.mu-row{display:flex;align-items:center;flex-wrap:wrap;gap:8px 12px;margin-top:-4px}
.mu-btn{display:inline-flex;align-items:center;gap:7px;min-height:38px;padding:0 14px;border:1px solid var(--line);border-radius:10px;background:var(--card);color:var(--pri);font:inherit;font-size:13.5px;font-weight:700;cursor:pointer}
.mu-btn:hover{border-color:var(--pri);background:var(--soft)}
.mu-btn:disabled{opacity:.55;cursor:not-allowed}
.mu-btn .ic{width:16px;height:16px}
.mu-hint{color:var(--muted);font-size:12.5px}
.mu{padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:var(--soft);font-size:12.5px;line-height:1.45}
.mu[hidden]{display:none!important}
.mu-top{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.mu-t{flex:1;min-width:0;overflow-wrap:anywhere}
.mu-top button{min-height:28px;padding:0 10px;border:1px solid var(--line);border-radius:8px;background:var(--card);color:var(--ink);font:inherit;font-weight:600;cursor:pointer}
.mu-top button[hidden]{display:none}
.mu-bar{height:8px;border-radius:99px;background:var(--line);overflow:hidden;margin:6px 0}
.mu-bar i{display:block;height:100%;width:0;background:var(--pri);border-radius:99px;transition:width .3s}
.mu[data-s="ok"] .mu-bar i{background:var(--ok)}
.mu[data-s="ok"] .mu-t{color:var(--ok);font-weight:600}
.mu[data-s="fail"]{border-color:var(--bad)}
.mu[data-s="fail"] .mu-t{color:var(--bad)}
.mu-dest{color:var(--muted)}
.mu-dest a{color:var(--pri);font-weight:600}
</style>`;

const JS = String.raw`
<script>
(function(){
  if(window.__pmoMU)return;window.__pmoMU=true;
  var MB=1048576,MAX=200*MB,EXT=/\.(pdf|pptx?|xlsx?|docx?)$/i,U=null,ST={};
  function g(id){return document.getElementById(id)}
  function sz(n){return n>=MB?(n/MB).toFixed(n>=10*MB?0:1).replace('.',',')+' MB':Math.max(1,Math.round(n/1024))+' KB'}
  function dur(s){s=Math.round(s);return s<60?s+' dtk':s<3600?Math.round(s/60)+' menit':Math.floor(s/3600)+' jam '+Math.round(s%3600/60)+' menit'}
  function sleep(ms){return new Promise(function(r){setTimeout(r,ms)})}
  function api(url,body){return fetch(url,{method:body?'POST':'GET',credentials:'same-origin',headers:{'content-type':'application/json'},body:body?JSON.stringify(body):undefined})
    .then(function(r){return r.json().catch(function(){return{ok:false,error:'HTTP '+r.status}})}).then(function(j){if(!j.ok)throw new Error(j.error||'Gagal');return j.data})}
  function cur(){return typeof data!=='undefined'&&data&&data.project&&data.month?data:null}
  function busy(){return !!(U&&!U.done)}
  function box(state,text,pct,dest){var b=g('muBox');if(!b)return;b.hidden=false;b.setAttribute('data-s',state||'');
    b.querySelector('.mu-t').textContent=text||'';b.querySelector('.mu-bar i').style.width=(pct==null?0:Math.max(0,Math.min(100,pct)))+'%';
    b.querySelector('.mu-bar').style.display=pct==null?'none':'';
    if(dest!=null){var d=b.querySelector('.mu-dest');if(dest&&dest.nodeType){d.innerHTML='';d.appendChild(dest)}else d.textContent=dest}
    var live=busy();g('muPause').hidden=!live;g('muCancel').hidden=!live;g('muPause').textContent=U&&U.paused?'Lanjut':'Jeda';
    var pb=g('muPick');if(pb)pb.disabled=live}
  function hideBox(){var b=g('muBox');if(b)b.hidden=true}
  function destText(s){return s&&s.ready?'Tujuan: Drive akun tim '+(s.email||'')+(s.folder?' · folder '+s.folder:'')+' / Laporan Bulanan':''}
  function status(pid){if(!ST[pid])ST[pid]=api('/api/monthly-upload/status?projectId='+encodeURIComponent(pid)).catch(function(e){delete ST[pid];return{ready:false,reason:e.message}});return ST[pid]}

  /* ---------- unggah resumable ke Google Drive (potongan 16 MB) ---------- */
  function put(start,end){return new Promise(function(ok,no){var x=new XMLHttpRequest();U.xhr=x;x.open('PUT',U.url);
    var total=U.file.size;x.setRequestHeader('Content-Range',start==null?'bytes */'+total:'bytes '+start+'-'+end+'/'+total);
    if(start!=null){var V=U;x.upload.onprogress=function(e){prog(V,start+e.loaded)}}
    x.onload=function(){ok(x)};x.onerror=function(){no(new Error('net'))};x.onabort=function(){no(new Error('abort'))};
    x.send(start==null?null:U.file.slice(start,end+1))})}
  function rangeOf(x){var r=null;try{r=x.getResponseHeader('Range')}catch(e){}var m=r&&/bytes=0-(\d+)/.exec(r);return m?+m[1]+1:null}
  function fileJson(x){try{return JSON.parse(x.responseText)}catch(e){return null}}
  function prog(V,sent){if(V!==U)return;var now=Date.now();V.samples.push([now,sent]);while(V.samples.length>2&&now-V.samples[0][0]>20000)V.samples.shift();
    var a=V.samples[0],sp=now>a[0]?(sent-a[1])/((now-a[0])/1000):0,pct=sent/V.file.size*100;
    box('run','Mengunggah '+pct.toFixed(0)+'% · '+sz(sent)+' / '+sz(V.file.size)+(sp>0?' · sisa ±'+dur((V.file.size-sent)/sp):''),pct)}
  async function loop(V){
    var total=V.file.size,fails=0;
    while(V===U&&!V.cancel&&!V.paused){
      var end=Math.min(V.off+V.chunk,total)-1,x=null;
      try{x=await put(V.off,end)}catch(e){
        if(V.cancel||V.paused)return;fails++;
        if(fails>10){V.paused=true;box('run','Koneksi terputus. Tekan Lanjut setelah internet kembali.',V.off/total*100);return}
        box('run','Koneksi terputus, mencoba lagi dalam '+Math.min(30,2*fails)+' dtk… ('+sz(V.off)+' sudah terkirim)',V.off/total*100);
        await sleep(Math.min(30000,2000*fails));if(V.cancel||V.paused)return;
        if(!(await resync(V)))return;continue}
      if(x.status===308){var r=rangeOf(x);V.off=r!=null?r:end+1;fails=0;continue}
      if(x.status===200||x.status===201){var j=fileJson(x);if(j&&j.id)return finish(V,j.id);return fail(V,'Jawaban Google tidak terbaca.')}
      if(x.status===404||x.status===410)return fail(V,'Sesi unggah sudah kedaluwarsa. Pilih file lagi untuk mengunggah ulang.');
      if(x.status>=500||x.status===429){fails++;await sleep(Math.min(30000,2000*fails));if(!(await resync(V)))return;continue}
      return fail(V,'Unggah ditolak Google (HTTP '+x.status+').')}
  }
  async function resync(V){try{var x=await put(null,null);
      if(x.status===308){var r=rangeOf(x);V.off=r!=null?r:0;return true}
      if(x.status===200||x.status===201){var j=fileJson(x);if(j&&j.id){finish(V,j.id);return false}}
      if(x.status===404||x.status===410){fail(V,'Sesi unggah sudah kedaluwarsa. Pilih file lagi untuk mengunggah ulang.');return false}
    }catch(e){}return true}
  function finish(V,fileId){box('run','Menyelesaikan & mengatur akses link…',100);
    api('/api/monthly-upload/done',{projectId:V.pid,month:V.month,fileId:fileId}).then(function(r){
      V.done=true;var d=cur(),same=d&&d.project.id===V.pid&&d.month.key===V.month;
      var a=document.createElement('a');a.href=r.url;a.target='_blank';a.rel='noopener';a.textContent='Buka file';
      if(same){var inp=g('reportUrl');inp.value=r.url;inp.classList.remove('invalid');
        try{inp.dispatchEvent(new Event('input',{bubbles:true}))}catch(e){}
        box('ok','✓ Terunggah: '+r.name+' ('+sz(r.size||V.file.size)+'). Link sudah terisi; tekan Simpan laporan agar tersimpan.',100,a)}
      else box('ok','✓ Terunggah: '+r.name+' (untuk laporan '+V.monthLabel+'; buka bulan itu dan tempel linknya).',100,a);
    }).catch(function(e){fail(V,'File sudah terkirim, tetapi gagal diproses: '+e.message)})}
  function fail(V,msg){V.done=true;box('fail','✕ '+msg,null)}
  function start(file){
    var d=cur();if(!d)return;
    if(busy()){box('run','Masih ada unggahan berjalan.',null);return}
    if(!EXT.test(file.name)){box('fail','✕ Jenis file harus PDF, PowerPoint, Excel atau Word.',null);return}
    if(file.size>MAX){box('fail','✕ Ukuran '+sz(file.size)+' melebihi batas 200 MB.',null);return}
    var V={file:file,off:0,chunk:16*MB,pid:d.project.id,month:d.month.key,monthLabel:d.month.label,samples:[],paused:false,cancel:false,done:false};U=V;
    box('run','Menyiapkan unggahan '+file.name+' ('+sz(file.size)+')…',0);
    api('/api/monthly-upload/session',{projectId:V.pid,month:V.month,name:file.name,size:file.size,type:file.type})
      .then(function(s){V.url=s.uploadUrl;V.chunk=s.chunk||V.chunk;V.samples=[[Date.now(),0]];loop(V)})
      .catch(function(e){fail(V,e.message)})}
  function pick(){var d=cur();if(!d||busy())return;
    box('','Memeriksa sambungan Drive akun tim…',null,'');
    status(d.project.id).then(function(s){
      if(!s.ready){box('fail','✕ '+(s.reason||'Unggah belum bisa dipakai.'),null,'');return}
      box('','Pilih file laporan (PDF, PowerPoint, Excel atau Word; maks 200 MB).',null,destText(s));
      var inp=g('muFile');inp.value='';inp.click()})}

  document.addEventListener('click',function(e){var t=e.target.closest&&e.target.closest('#muPick,#muPause,#muCancel');if(!t)return;
    if(t.id==='muPick'){pick();return}
    if(!U||U.done)return;
    if(t.id==='muPause'){
      if(U.paused){U.paused=false;U.samples=[[Date.now(),U.off]];box('run','Melanjutkan…',U.off/U.file.size*100);var V=U;resync(V).then(function(go){if(go)loop(V)})}
      else{U.paused=true;try{U.xhr&&U.xhr.abort()}catch(e){}box('run','Dijeda di '+sz(U.off)+' / '+sz(U.file.size)+'. Tekan Lanjut untuk meneruskan.',U.off/U.file.size*100)}
      return}
    if(t.id==='muCancel'){var W=U;W.cancel=true;W.done=true;try{W.xhr&&W.xhr.abort()}catch(e){}try{if(W.url)fetch(W.url,{method:'DELETE'}).catch(function(){})}catch(e){}box('','Unggahan dibatalkan.',null,'')}});
  var fi=g('muFile');if(fi)fi.addEventListener('change',function(){if(fi.files&&fi.files[0])start(fi.files[0])});
  window.addEventListener('beforeunload',function(e){if(busy()){e.preventDefault();e.returnValue='Unggahan laporan masih berjalan.';return e.returnValue}});

  /* Ganti proyek/bulan: sembunyikan kotak status yang sudah selesai. */
  if(typeof render==='function'){var _render=render;render=function(d){_render.apply(this,arguments);if(!busy())hideBox()}}
  /* Jangan simpan selagi file masih diunggah. */
  if(typeof openConfirm==='function'){var _open=openConfirm;openConfirm=function(){if(busy()){showError('Tunggu unggahan file laporan selesai sebelum menyimpan.');return}return _open.apply(this,arguments)}}
})();
</script>
`;

const HTML_PATCHES = [
  { file: 'MonthlyReport', find: FIND_INPUT, replace: REPL_INPUT },
  { file: 'MonthlyReport', find: FIND_HEAD, replace: REPL_HEAD },
  { file: 'MonthlyReport', find: '</head>', replace: CSS + '\n</head>' },
  { file: 'MonthlyReport', find: '</body>', replace: JS + '</body>' },
];

module.exports = { HTML_PATCHES };
