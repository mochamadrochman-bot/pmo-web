'use strict';

/**
 * Master Schedule · Ringkasan lintasan kritis (2 Des 2026) — konsep docs/MS-CPM-KONSEP.md §5.
 *
 * Masalah: "Hanya lintasan kritis" menampilkan SEMUA aktivitas float ≤ 0 (Tangki SA: 1.049), karena
 * MultipleCriticalPaths membuat setiap ujung rantai ikut kritis. Sulit dibaca.
 *
 * Solusi:
 *  - MSC.cpChain(model, cpm): SATU jalur penentu — dari aktivitas kritis yang selesai paling akhir,
 *    ditelusuri mundur lewat predecessor yang mengendalikan (tanggal penggerak terbesar menurut tipe
 *    relasi + lag). Aktivitas yang sudah selesai ikut ditelusuri bila tidak ada predecessor kritis.
 *  - MSC.cpSegs(chain, level): aktivitas berurutan di bawah WBS yang sama (level 1/2/3) digabung
 *    menjadi segmen; milestone baris sendiri. level 'auto' = level 2, naik ke 1 bila > 15 segmen,
 *    turun ke 3 bila < 5 segmen.
 *  - MSC.cpCompare(segs, model, cpm, plan): pembanding segmen dengan jadwal sekarang (dicocokkan per KODE).
 *
 * Fungsi ini ada di modul MSC sehingga halaman Master Schedule dan server (src/lib/cpm.js untuk PEP
 * dan src/lib/cp-baseline.js untuk lintasan baseline yang dibekukan) memakai kode yang sama.
 *
 * Tampilan Jadwal CPM: checkbox "Hanya lintasan kritis" diganti pilihan "Lintasan":
 *   Ringkasan baseline · Ringkasan jadwal saat ini · Semua aktivitas kritis · (tidak disaring).
 * Lintasan baseline diambil dari server (GET /api/ms/cp-baseline). Bila belum tersedia (revisi baseline
 * sudah terhapus sebelum fitur ini), dipakai lintasan jadwal saat ini — keputusan pemilik 2 Des 2026.
 */

const F = 'MasterSchedule';

/* ---------- fungsi bersama di modul MSC ---------- */
const MSC_FUNCS = [
  '  /* ===== Ringkasan lintasan kritis (src/gas/ms-cp-summary.js) ===== */',
  '  /* jalur penentu: [{i,k,n,t,s,f,d,p:[[kode,nama],...]}] urut dari awal ke akhir */',
  '  function cpChain(model,c){',
  '    var A=model.acts,N=A.length,C=c.cal,i,end=-1,ef=null;',
  '    var sd=function(a){return a[10]||a[8]||a[6]},fd=function(a){return a[11]||a[9]||a[7]};',
  '    for(i=0;i<N;i++){if(!c.rows[i].crit)continue;var f=parse(fd(A[i]));if(f===null)continue;',
  '      if(ef===null||f>ef||(f===ef&&String(A[i][1])<String(A[end][1]))){ef=f;end=i}}',
  '    if(end<0)return [];',
  '    var path=[end],seen={},k=end,guard=0;seen[end]=1;',
  '    while(guard++<N){',
  '      var P=c.pred[k]||[],crit=P.filter(function(e){return !seen[e.p]&&c.rows[e.p].crit}),cand=crit.length?crit:P.filter(function(e){return !seen[e.p]&&c.rows[e.p].lock===2});',
  '      var best=-1,bv=null;',
  '      cand.forEach(function(e){var a=A[e.p],v=parse(e.t==="SS"||e.t==="SF"?sd(a):fd(a));if(v===null)return;v=C.at(v)+(e.t==="SS"||e.t==="SF"?0:1)+e.lag;',
  '        if(bv===null||v>bv||(v===bv&&String(a[1])<String(A[best][1]))){bv=v;best=e.p}});',
  '      if(best<0)break;seen[best]=1;path.push(best);k=best;',
  '    }',
  '    path.reverse();',
  '    var W={};(model.wbs||[]).forEach(function(w){W[w[0]]=w});',
  '    var pathOf=function(id){var out=[],w=W[id],g=0;while(w&&g++<60){out.unshift([String(w[2]||""),String(w[3]||"")]);w=W[w[1]]}return out};',
  '    return path.map(function(j){var a=A[j];return {i:j,k:String(a[1]),n:String(a[2]),t:a[4],s:sd(a)||"",f:fd(a)||"",d:a[4]==="T"?Math.round(+a[5]||0):0,p:pathOf(a[3])}});',
  '  }',
  '  /* segmen per WBS level; level: 1..n | "auto" | "akt" */',
  '  function cpSegs(chain,level){',
  '    chain=chain||[];',
  '    var mk=function(L){var out=[],cur=null;',
  '      chain.forEach(function(x){',
  '        var ms=x.t!=="T",p=x.p||[],q=L==="akt"?null:p[Math.min(L,p.length)-1],key=ms?"#"+x.k:(L==="akt"?"@"+x.k:(q?q[0]+"|"+q[1]:"__none"));',
  '        if(!cur||cur.key!==key||ms){cur={key:key,ms:ms,lvl:L==="akt"?0:Math.min(L,p.length),code:ms||L==="akt"?x.k:(q?q[0]:""),nm:ms||L==="akt"?x.n:(q?q[1]:"Tanpa WBS"),up:L==="akt"?(p.length?p[p.length-1][1]:""):(Math.min(L,p.length)>=3?p[Math.min(L,p.length)-2][1]:""),k:[],s:"",f:"",n:0,d:0};out.push(cur)}',
  '        cur.k.push(x.k);cur.n++;cur.d+=x.d||0;if(x.s&&(!cur.s||x.s<cur.s))cur.s=x.s;if(x.f&&x.f>cur.f)cur.f=x.f;',
  '        if(ms)cur=null;',
  '      });',
  '      return out};',
  '    var maxL=0;chain.forEach(function(x){if((x.p||[]).length>maxL)maxL=x.p.length});',
  '    var L=level;',
  '    if(L==="akt")return {level:"akt",maxL:maxL,segs:mk("akt")};',
  '    if(L!=="auto"){L=Math.max(1,Math.min(+L||2,Math.max(1,maxL)));return {level:L,maxL:maxL,segs:mk(L)}}',
  '    L=Math.min(2,Math.max(1,maxL));var s=mk(L);',
  '    if(s.length>15&&L>1){L--;s=mk(L)}else if(s.length<5&&maxL>L){var s3=mk(L+1);if(s3.length<=15){L++;s=s3}}',
  '    return {level:L,maxL:maxL,segs:s};',
  '  }',
  '  /* pembanding: plan = {kode:[mulai,selesai]} (baseline per aktivitas) atau null = pakai tanggal segmen */',
  '  function cpCompare(segs,model,c,plan){',
  '    var A=model.acts,ix={};A.forEach(function(a,i){if(ix[a[1]]===undefined)ix[a[1]]=i});',
  '    var sd=function(a){return a[10]||a[8]||a[6]},fd=function(a){return a[11]||a[9]||a[7]};',
  '    return segs.map(function(g){',
  '      var r={s:"",f:"",ps:plan?"":g.s,pf:plan?"":g.f,done:0,run:0,miss:0,crit:0,pct:0,n:g.k.length,geser:null,st:""},wd=0,wp=0;',
  '      g.k.forEach(function(k){',
  '        if(plan&&plan[k]){var b=plan[k];if(b[0]&&(!r.ps||b[0]<r.ps))r.ps=b[0];if(b[1]&&b[1]>r.pf)r.pf=b[1]}',
  '        var i=ix[k];if(i===undefined){r.miss++;return}',
  '        var a=A[i],s=sd(a),f=fd(a),w=a[4]==="T"?Math.max(1,+a[5]||1):1,pc=a[11]?100:Math.max(0,Math.min(100,+a[12]||0));',
  '        if(s&&(!r.s||s<r.s))r.s=s;if(f&&f>r.f)r.f=f;',
  '        if(a[11])r.done++;else if(a[10])r.run++;',
  '        if(c.rows[i].crit)r.crit++;wd+=w;wp+=w*pc;',
  '      });',
  '      r.pct=wd?Math.round(wp/wd):0;',
  '      var have=r.n-r.miss;',
  '      r.st=!have?"hilang":r.done===have?"selesai":(r.done||r.run)?"berjalan":"belum";',
  '      var a1=parse(r.f),b1=parse(r.pf);if(a1!==null&&b1!==null)r.geser=a1-b1;',
  '      return r;',
  '    });',
  '  }',
].join('\n');

const HTML_PATCHES = [
  {
    file: F,
    find: '  return {parseFile:parseFile,cpm:cpm,validate:validate,push:push,parse:parse,fmt:fmt,fixStatus:fixStatus};\n})();',
    replace: MSC_FUNCS + '\n  return {parseFile:parseFile,cpm:cpm,validate:validate,push:push,parse:parse,fmt:fmt,fixStatus:fixStatus,cpChain:cpChain,cpSegs:cpSegs,cpCompare:cpCompare};\n})();',
  },
];


/* ---------- tampilan Jadwal CPM ---------- */
const CSS = `.cps{padding:14px 16px;display:grid;gap:10px}
.cps-h{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px}
.cps-h>b{font-size:15px;color:var(--navy)}
.cps-src{font-size:12.5px;color:var(--muted)}
.cps-h .sp{flex:1}
.cps-h label{display:inline-flex;align-items:center;gap:6px;font-size:13px;color:var(--muted);font-weight:600}
.cps-h .sel{max-width:180px;min-height:34px;padding-top:0;padding-bottom:0}
.cps-k{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.cps-k>div{background:var(--soft);border-radius:10px;padding:8px 12px;min-width:0}
.cps-k small{display:block;font-size:11.5px;color:var(--muted);font-weight:600}
.cps-k b{font-size:15px;color:var(--navy);font-variant-numeric:tabular-nums}
.cps-k b.bad{color:var(--bad)}.cps-k b.ok{color:var(--ok)}.cps-k b.warn{color:var(--warn)}
.cps-ax,.cps-r{display:grid;grid-template-columns:26px minmax(170px,260px) minmax(0,1fr) 78px;gap:10px;align-items:center}
.cps-ax{font-size:11px;color:var(--muted);padding-bottom:2px}
.cps-tk{position:relative;height:16px;overflow:hidden}
.cps-tk span{position:absolute;white-space:nowrap;padding-left:3px;border-left:1px solid var(--line)}
.cps-r{padding:5px 0;border-top:1px solid var(--line);cursor:pointer}
.cps-r:hover,.cps-r.on{background:color-mix(in srgb,var(--soft) 75%,transparent)}
.cps-no{font-size:12px;color:var(--muted);text-align:right}
.cps-nm{min-width:0;font-size:13px;font-weight:600;color:var(--navy)}
.cps-nm>span{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cps-nm small{display:block;font-weight:500;color:var(--muted);font-size:11.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cps-tr{position:relative;height:28px}
.cps-pl{position:absolute;top:3px;height:8px;border-radius:4px;background:var(--g-bl-bg);border:1px solid var(--g-bl-bd);box-sizing:border-box;min-width:3px}
.cps-nw{position:absolute;top:14px;height:11px;border-radius:4px;background:color-mix(in srgb,var(--g-late) 42%,transparent);overflow:hidden;min-width:3px}
.cps-nw u{position:absolute;left:0;top:0;bottom:0;background:var(--g-act)}
.cps-dm{position:absolute;top:13px;width:10px;height:10px;margin-left:-5px;transform:rotate(45deg);background:var(--g-late);border-radius:2px}
.cps-dm.pl{top:2px;width:8px;height:8px;margin-left:-4px;background:var(--g-bl-bd)}
.cps-dm.ok{background:var(--g-act)}
.cps-gs{font-size:12px;font-weight:700;text-align:center;padding:3px 6px;border-radius:8px;font-variant-numeric:tabular-nums}
.cps-gs.ok{color:var(--ok);background:color-mix(in srgb,var(--ok) 14%,transparent)}
.cps-gs.warn{color:var(--warn);background:color-mix(in srgb,var(--warn) 16%,transparent)}
.cps-gs.bad{color:var(--bad);background:color-mix(in srgb,var(--bad) 14%,transparent)}
.cps-gs.na{color:var(--muted);background:var(--soft)}
.cps-acts{padding:4px 0 10px 36px;overflow:auto}
.cps-t{width:100%;border-collapse:collapse;font-size:12.5px}
.cps-t th{text-align:left;font-size:11.5px;color:var(--muted);font-weight:700;padding:4px 8px;border-bottom:1px solid var(--line)}
.cps-t td{padding:4px 8px;border-bottom:1px solid var(--line);vertical-align:top}
.cps-t td.c{white-space:nowrap;font-variant-numeric:tabular-nums;color:var(--muted)}
.cps-t td.cr{color:var(--bad);font-weight:700}
.cps-go{border:0;background:none;padding:0;color:var(--navy);font-weight:700;cursor:pointer;text-decoration:underline;font:inherit}
.cps-leg{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:12px;color:var(--muted)}
.cps-leg i{display:inline-block;width:16px;height:8px;border-radius:3px;margin-right:5px;vertical-align:middle}
.cps-note{font-size:12.5px;color:var(--muted);margin:0}
@media(max-width:1280px){.cps-ax,.cps-r{grid-template-columns:22px minmax(130px,190px) minmax(0,1fr) 66px;gap:8px}}
@media(max-width:760px){.cps-k{grid-template-columns:repeat(2,minmax(0,1fr))}.cps-ax,.cps-r{grid-template-columns:18px minmax(110px,150px) minmax(0,1fr) 62px;gap:6px}.cps-acts{padding-left:0}}
`;

const FUNCS = String.raw`
  /* ===== Ringkasan lintasan kritis (src/gas/ms-cp-summary.js · MS-CPM-KONSEP §5) ===== */
  function cpsFetch(id,req){
    CP.cps.snap=null;CP.cps.got=false;CP.cps.open={};
    try{fetch('/api/ms/cp-baseline?projectId='+encodeURIComponent(id),{credentials:'same-origin'}).then(function(r){return r.json()}).then(function(j){
      if(req!==CP.req)return;CP.cps.got=true;CP.cps.snap=j&&j.ok&&j.data&&j.data.chain&&j.data.chain.length?j.data:null;
      if(CP.model){cpsSet();cpsRender();if(CP.critOnly==='path')layout()}
    }).catch(function(){if(req!==CP.req)return;CP.cps.got=true;cpsRender()})}catch(e){CP.cps.got=true}
  }
  function cpsSet(){
    var x=CP.cps,m=CP.model,c=CP.cpm;x.set={};x.segs=[];x.cmp=[];x.chain=[];CP.cpSet=x.set;if(!m||!c)return;
    var useBl=x.src==='baseline'&&!!x.snap;x.useBl=useBl;
    x.chain=useBl?x.snap.chain:MSC.cpChain(m,c);
    var ix={};m.acts.forEach(function(a,i){if(ix[a[1]]===undefined)ix[a[1]]=i});x.ix=ix;
    x.byK={};x.chain.forEach(function(it){x.byK[it.k]=it;var i=ix[it.k];if(i!==undefined)x.set[i]=1});
    var sg=MSC.cpSegs(x.chain,x.level);x.lv=sg.level;x.maxL=sg.maxL;x.segs=sg.segs;
    x.cmp=MSC.cpCompare(sg.segs,m,c,useBl?null:(CP.hasBl?CP.bl:null));
  }
  function cpsTone(g){return g===null||g===undefined?'na':g<=0?'ok':g<=7?'warn':'bad'}
  function cpsGs(g){return g===null||g===undefined?'—':(g>0?'+':g<0?'−':'')+Math.abs(g)+' hr'}
  function cpsSt(r){return r.st==='selesai'?'Selesai':r.st==='berjalan'?'Berjalan '+r.pct+'%':r.st==='hilang'?'Tidak ada di jadwal sekarang':'Belum mulai'}
  function cpsKpi(){
    var x=CP.cps,pf='',nf='',done=0,late=0,inCrit=0;
    x.segs.forEach(function(g,i){var r=x.cmp[i];if(r.pf>pf)pf=r.pf;if(r.f>nf)nf=r.f;if(r.st==='selesai')done++;if(r.geser>0)late++});
    Object.keys(x.set).forEach(function(i){if(CP.cpm.rows[i]&&CP.cpm.rows[i].crit)inCrit++});
    var gp=pf&&nf?MSC.parse(nf)-MSC.parse(pf):null;
    return {pf:pf,nf:nf,gp:gp,done:done,late:late,other:Math.max(0,CP.cpm.critical-inCrit)};
  }
  function cpsRender(){
    var el=document.getElementById('cpSum'),x=CP.cps;if(!el)return;
    if(!CP.model||!x.segs){el.innerHTML='';return}
    var bl=x.useBl,lvo='<option value="auto">Otomatis'+(x.lv&&x.lv!=='akt'&&x.level==='auto'?' (level '+x.lv+')':'')+'</option>';
    for(var l=1;l<=Math.max(1,x.maxL);l++)lvo+='<option value="'+l+'">WBS level '+l+'</option>';lvo+='<option value="akt">Per aktivitas</option>';
    var src=bl?'Jalur penentu baseline Rev '+E(x.snap.baseRev)+(x.snap.rev&&x.snap.rev.file?' · '+E(x.snap.rev.file):'')+' · dibekukan '+D(String(x.snap.at||'').slice(0,10))
      :'Jalur penentu jadwal saat ini (Rev '+E(CP.data.rev.no)+')'+(x.src==='baseline'&&x.got?' · lintasan baseline belum tersimpan (revisi baseline sudah tidak ada), jadi dipakai jadwal saat ini':'');
    if(CP.sim)src+=' · hasil simulasi';
    var h='<div class="cps-h"><b>Ringkasan lintasan kritis</b><span class="cps-src">'+src+'</span><span class="sp"></span>'+
      '<label>Sumber<select class="sel" id="cpsSrc"><option value="baseline">Baseline</option><option value="jadwal">Jadwal saat ini</option></select></label>'+
      '<label>Ringkas<select class="sel" id="cpsLvl">'+lvo+'</select></label>'+
      '<button type="button" class="cp-btn" data-cps="print">Cetak</button><button type="button" class="cp-btn" data-cps="hide">'+(x.hide?'Tampilkan':'Sembunyikan')+'</button></div>';
    if(!x.segs.length){el.innerHTML=h+'<p class="cps-note">Belum ada aktivitas kritis yang tersisa, jadi jalur penentu tidak dapat disusun.</p>';cpsSync();return}
    if(x.hide){el.innerHTML=h;cpsSync();return}
    var k=cpsKpi(),segs=x.segs,cm=x.cmp,t0=null,t1=null;
    function see(s){var d=MSC.parse(s);if(d===null)return;if(t0===null||d<t0)t0=d;if(t1===null||d>t1)t1=d}
    segs.forEach(function(g,i){var r=cm[i];see(r.ps);see(r.pf);see(r.s);see(r.f)});
    if(t0===null){t0=0;t1=1}var span=Math.max(1,t1-t0+1),P=function(s){return ((MSC.parse(s)-t0)/span*100).toFixed(2)+'%'},W=function(a,b){return Math.max(0.4,(MSC.parse(b)-MSC.parse(a)+1)/span*100).toFixed(2)+'%'};
    h+='<div class="cps-k">'+
      '<div><small>Selesai '+(bl?'baseline':'rencana')+' → sekarang</small><b>'+(k.pf?D(k.pf):'—')+' → '+D(k.nf)+'</b></div>'+
      '<div><small>Geser selesai jalur</small><b class="'+(k.gp===null?'':k.gp>7?'bad':k.gp>0?'warn':'ok')+'">'+cpsGs(k.gp)+'</b></div>'+
      '<div><small>Jalur penentu</small><b>'+N(segs.length)+' segmen · '+N(x.chain.length)+' aktivitas</b></div>'+
      '<div><small>Segmen selesai / bergeser</small><b>'+N(k.done)+' / '+N(k.late)+'</b></div></div>';
    var ax='',d=new Date(t0*864e5),mo=[],m0=Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1)/864e5;
    for(var q=0;q<120;q++){var dd=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+q,1)),day=Math.round(dd.getTime()/864e5);if(day>t1)break;if(day>=t0)mo.push([day,dd])}
    var tw=Math.max(120,(el.clientWidth||900)-(window.innerWidth<=1280?250:400)),step=Math.max(1,Math.ceil(mo.length/Math.max(2,Math.floor(tw/58))));
    mo.forEach(function(v,i){if(i%step||(v[0]-t0)/span>0.93)return;ax+='<span style="left:'+((v[0]-t0)/span*100).toFixed(2)+'%">'+MON[v[1].getUTCMonth()]+' '+String(v[1].getUTCFullYear()).slice(2)+'</span>'});
    h+='<div class="cps-ax"><span></span><span>Segmen ('+(x.lv==='akt'?'per aktivitas':'WBS level '+x.lv)+')</span><div class="cps-tk">'+ax+'</div><span style="text-align:center">Geser</span></div>';
    segs.forEach(function(g,i){
      var r=cm[i],bar='',ms=g.ms;
      if(r.ps&&r.pf)bar+=ms?'<i class="cps-dm pl" style="left:'+P(r.pf)+'"></i>':'<i class="cps-pl" style="left:'+P(r.ps)+';width:'+W(r.ps,r.pf)+'"></i>';
      if(r.s&&r.f)bar+=ms?'<i class="cps-dm'+(r.st==='selesai'?' ok':'')+'" style="left:'+P(r.f)+'"></i>':'<i class="cps-nw" style="left:'+P(r.s)+';width:'+W(r.s,r.f)+'"><u style="width:'+r.pct+'%"></u></i>';
      var tip=E(g.nm)+'&#10;'+(r.ps?(bl?'Baseline ':'Rencana ')+D(r.ps)+' – '+D(r.pf)+'&#10;':'')+(r.s?'Sekarang '+D(r.s)+' – '+D(r.f)+'&#10;':'')+N(g.n)+' aktivitas · '+cpsSt(r)+(r.crit?' · '+r.crit+' masih kritis':'');
      h+='<div class="cps-r'+(x.open[i]?' on':'')+'" data-cps-seg="'+i+'" title="'+tip+'"><span class="cps-no">'+(i+1)+'</span><div class="cps-nm"><span>'+(ms?'◆ ':'')+E(g.nm)+'</span><small>'+(g.code&&!ms?E(g.code)+' · ':'')+N(g.n)+' akt · '+cpsSt(r)+'</small></div><div class="cps-tr">'+bar+'</div><span class="cps-gs '+cpsTone(r.geser)+'">'+cpsGs(r.geser)+'</span></div>';
      if(x.open[i])h+=cpsActs(g,r);
    });
    h+='<div class="cps-leg"><span><i style="background:var(--g-bl-bg);border:1px solid var(--g-bl-bd)"></i>'+(bl?'Baseline':'Baseline per aktivitas')+'</span><span><i style="background:color-mix(in srgb,var(--g-late) 42%,transparent)"></i>Jadwal sekarang</span><span><i style="background:var(--g-act)"></i>Porsi selesai</span>'+
      '<span>Geser: ≤ 0 hari hijau · 1–7 oranye · &gt; 7 merah</span></div>'+
      '<p class="cps-note">Klik segmen untuk melihat aktivitasnya. '+(k.other?N(k.other)+' aktivitas kritis lain (rantai paralel / ujung terbuka) tidak menentukan tanggal selesai; lihat dengan Lintasan: Semua aktivitas kritis.':'')+'</p>';
    el.innerHTML=h;cpsSync();
  }
  function cpsSync(){var a=document.getElementById('cpsSrc'),b=document.getElementById('cpsLvl');if(a)a.value=CP.cps.src;if(b)b.value=String(CP.cps.level)}
  function cpsActs(g,r){
    var x=CP.cps,bl=x.useBl,rows=g.k.map(function(k){
      var i=x.ix[k],a=i===undefined?null:CP.model.acts[i],it=x.byK[k]||{},p=bl?[it.s,it.f]:(CP.bl&&CP.bl[k])||['',''],R=a?CP.cpm.rows[i]:null;
      var st=!a?'tidak ada':a[11]?'selesai':a[10]?'berjalan '+Math.round(+a[12]||0)+'%':'belum mulai';
      return '<tr><td class="c">'+(a?'<button type="button" class="cps-go" data-cps-go="'+i+'" title="Tampilkan di Gantt">'+E(k)+'</button>':E(k))+'</td><td>'+E(a?a[2]:it.n||'')+'</td><td class="c">'+(p[0]?D(p[0])+' – '+D(p[1]):'—')+'</td><td class="c">'+(a?D(sOf(a))+' – '+D(fOf(a)):'—')+'</td><td class="c">'+st+'</td><td class="c'+(R&&R.crit?' cr':'')+'">'+(!R?'—':R.tf===null?'selesai':R.crit?'kritis':'float '+R.tf)+'</td></tr>';
    });
    return '<div class="cps-acts"><table class="cps-t"><thead><tr><th>Kode</th><th>Aktivitas</th><th>'+(bl?'Baseline':'Baseline (per aktivitas)')+'</th><th>Jadwal sekarang</th><th>Status</th><th>Float sekarang</th></tr></thead><tbody>'+rows.join('')+'</tbody></table></div>';
  }
  function cpsClick(el){
    var x=CP.cps;
    if(el.hasAttribute('data-cps-go')){var i=+el.getAttribute('data-cps-go');CP.critOnly=false;var cc=document.getElementById('cpCrit');if(cc)cc.value='';select(i,true);var g=document.getElementById('cpGrid');if(g&&g.scrollIntoView)g.scrollIntoView({block:'nearest',behavior:'smooth'});return true}
    if(el.hasAttribute('data-cps-seg')){var s=+el.getAttribute('data-cps-seg');if(x.open[s])delete x.open[s];else x.open[s]=1;cpsRender();return true}
    var k=el.getAttribute('data-cps');
    if(k==='hide'){x.hide=!x.hide;cpsRender();return true}
    if(k==='print'){cpsPrint();return true}
    return false;
  }
  function cpsPrint(){
    var x=CP.cps;if(!x.segs||!x.segs.length){tell('Belum ada jalur penentu untuk dicetak.');return}
    var w=window.open('','_blank');if(!w){tell('Jendela cetak diblokir browser. Izinkan pop-up untuk situs ini.');return}
    var bl=x.useBl,k=cpsKpi(),t0=null,t1=null,cm=x.cmp;
    function see(s){var d=MSC.parse(s);if(d===null)return;if(t0===null||d<t0)t0=d;if(t1===null||d>t1)t1=d}
    x.segs.forEach(function(g,i){see(cm[i].ps);see(cm[i].pf);see(cm[i].s);see(cm[i].f)});
    var span=Math.max(1,t1-t0+1),P=function(s){return ((MSC.parse(s)-t0)/span*100).toFixed(2)},Wd=function(a,b){return Math.max(0.5,(MSC.parse(b)-MSC.parse(a)+1)/span*100).toFixed(2)};
    var col=function(g){return g===null?'#5b6678':g<=0?'#0e7a56':g<=7?'#9a5b00':'#b42318'};
    var rows=x.segs.map(function(g,i){var r=cm[i],b='';
      if(r.ps&&r.pf)b+=g.ms?'<i style="position:absolute;top:2px;left:'+P(r.pf)+'%;width:7px;height:7px;margin-left:-3px;transform:rotate(45deg);background:#94a3b8"></i>':'<i style="position:absolute;top:2px;left:'+P(r.ps)+'%;width:'+Wd(r.ps,r.pf)+'%;height:7px;background:#dbe3ec;border:1px solid #94a3b8;box-sizing:border-box"></i>';
      if(r.s&&r.f)b+=g.ms?'<i style="position:absolute;top:11px;left:'+P(r.f)+'%;width:8px;height:8px;margin-left:-4px;transform:rotate(45deg);background:'+(r.st==='selesai'?'#16875d':'#d9483f')+'"></i>':'<i style="position:absolute;top:11px;left:'+P(r.s)+'%;width:'+Wd(r.s,r.f)+'%;height:9px;background:#f3b6b1;overflow:hidden"><u style="position:absolute;left:0;top:0;bottom:0;width:'+r.pct+'%;background:#16875d"></u></i>';
      return '<tr><td>'+(i+1)+'</td><td><b>'+(g.ms?'◆ ':'')+E(g.nm)+'</b><br><small>'+(g.code&&!g.ms?E(g.code)+' · ':'')+N(g.n)+' aktivitas</small></td><td>'+(r.ps?D(r.ps)+' – '+D(r.pf):'—')+'</td><td>'+(r.s?D(r.s)+' – '+D(r.f):'—')+'</td><td style="font-weight:700;color:'+col(r.geser)+'">'+cpsGs(r.geser)+'</td><td>'+cpsSt(r)+'</td><td style="width:34%"><div style="position:relative;height:22px">'+b+'</div></td></tr>'});
    var css='@page{size:A4 landscape;margin:12mm}*{box-sizing:border-box}body{font:11px/1.45 Arial,Helvetica,sans-serif;color:#111827;margin:0}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}h1{font-size:17px;margin:0 0 2px;color:#0b3a66}.s{color:#5b6678;margin:0 0 10px}'+
      '.k{display:flex;gap:8px;margin:0 0 10px}.k div{flex:1;border:1px solid #d5dbe5;border-radius:6px;padding:6px 8px}.k small{display:block;color:#5b6678}.k b{font-size:13px}'+
      'table{width:100%;border-collapse:collapse}th{background:#f4f6fa;text-align:left;font-size:10px;padding:5px 6px;border:1px solid #d5dbe5}td{padding:4px 6px;border:1px solid #d5dbe5;vertical-align:middle}tr{break-inside:avoid}small{color:#5b6678}.f{margin-top:8px;color:#5b6678;font-size:10px}';
    var src=bl?'Jalur penentu baseline Rev '+E(x.snap.baseRev)+(x.snap.rev&&x.snap.rev.file?' ('+E(x.snap.rev.file)+')':'')+' · dibandingkan jadwal Rev '+E(CP.data.rev.no):'Jalur penentu jadwal saat ini Rev '+E(CP.data.rev.no)+(CP.hasBl?' · dibandingkan baseline per aktivitas':'');
    var html='<!doctype html><'+'html lang="id"><'+'head><meta charset="utf-8"><title>Ringkasan lintasan kritis · '+E(projName())+'<'+'/title><'+'style>'+css+'<'+'/style><'+'/head><'+'body>'+
      '<h1>Ringkasan Lintasan Kritis · '+E(projName())+'</h1><p class="s">'+src+' · ringkas '+(x.lv==='akt'?'per aktivitas':'WBS level '+x.lv)+' · status file '+D(CP.data.rev.statusDate||CP.data.rev.dataDate)+(CP.sim?' · HASIL SIMULASI (belum disimpan)':'')+' · dicetak '+D(isoOf(new Date()))+'</p>'+
      '<div class="k"><div><small>Selesai '+(bl?'baseline':'rencana')+' → sekarang</small><b>'+(k.pf?D(k.pf):'—')+' → '+D(k.nf)+'</b></div><div><small>Geser selesai jalur</small><b style="color:'+col(k.gp)+'">'+cpsGs(k.gp)+'</b></div><div><small>Jalur penentu</small><b>'+N(x.segs.length)+' segmen · '+N(x.chain.length)+' aktivitas</b></div><div><small>Segmen selesai / bergeser</small><b>'+N(k.done)+' / '+N(k.late)+'</b></div></div>'+
      '<table><thead><tr><th>No</th><th>Segmen</th><th>'+(bl?'Baseline':'Rencana (baseline)')+'</th><th>Jadwal sekarang</th><th>Geser</th><th>Status</th><th>'+D(MSC.fmt(t0))+' – '+D(MSC.fmt(t1))+' · atas = '+(bl?'baseline':'rencana')+', bawah = sekarang</th></tr></thead><tbody>'+rows.join('')+'<'+'/tbody><'+'/table>'+
      '<p class="f">Jalur penentu = rantai aktivitas kritis yang menentukan tanggal selesai, ditelusuri mundur dari aktivitas kritis yang selesai paling akhir. '+(k.other?N(k.other)+' aktivitas kritis lain (rantai paralel / ujung terbuka) tidak dicantumkan. ':'')+'Geser = selesai sekarang − selesai '+(bl?'baseline':'rencana')+' (hari kalender).</p>'+
      '<'+'/body><'+'/html>';
    w.document.open();w.document.write(html);w.document.close();setTimeout(function(){try{w.focus();w.print()}catch(e){}},500);
  }
`;

const UI_PATCHES = [
  // CSS
  { file: F, find: '.cp-tools{display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding:12px 16px}', replace: CSS + '.cp-tools{display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding:12px 16px}' },
  // status ringkasan di objek CP
  { file: F, find: "critOnly:false,links:true,showBase:false,zoom:'month',sel:-1,rows:[],req:0,base:null,sim:null};",
    replace: "critOnly:false,links:true,showBase:false,zoom:'month',sel:-1,rows:[],req:0,base:null,sim:null,cpSet:{},cps:{src:'baseline',level:'auto',snap:null,got:false,open:{},hide:false}};" },
  // panel ringkasan di atas Gantt + pilihan Lintasan
  { file: F, find: `view.innerHTML='<div id="cpTop" style="display:grid;gap:14px"></div>'+`,
    replace: `view.innerHTML='<div id="cpTop" style="display:grid;gap:14px"></div>'+'<section class="panel cps" id="cpSum" aria-live="polite"></section>'+` },
  { file: F, find: `'<label><input type="checkbox" id="cpCrit"> Hanya lintasan kritis</label>`,
    replace: `'<label>Lintasan<select class="sel" id="cpCrit"><option value="">Tidak disaring</option><option value="path">Jalur penentu saja</option><option value="crit">Semua aktivitas kritis</option></select></label>` },
  { file: F, find: "document.getElementById('cpCrit').checked=CP.critOnly;",
    replace: "document.getElementById('cpCrit').value=CP.critOnly==='path'?'path':CP.critOnly?'crit':'';" },
  { file: F, find: "else if(t.id==='cpCrit'){CP.critOnly=t.checked;layout()}",
    replace: "else if(t.id==='cpCrit'){CP.critOnly=t.value==='crit'?true:t.value==='path'?'path':false;layout()}\n    else if(t.id==='cpsSrc'){CP.cps.src=t.value==='jadwal'?'jadwal':'baseline';CP.cps.open={};cpsSet();cpsRender();if(CP.critOnly==='path')layout()}\n    else if(t.id==='cpsLvl'){CP.cps.level=t.value==='auto'||t.value==='akt'?t.value:+t.value;CP.cps.open={};cpsSet();cpsRender()}" },
  // saringan Gantt: 'path' = hanya aktivitas jalur penentu
  { file: F, find: 'if(CP.critOnly&&!CP.cpm.rows[i].crit)return;',
    replace: "if(CP.critOnly&&(CP.critOnly==='path'?!CP.cpSet[i]:!CP.cpm.rows[i].crit))return;" },
  { file: F, find: 'if(q)q.value=\'\';if(cc)cc.checked=false}',
    replace: 'if(q)q.value=\'\';if(cc)cc.value=\'\'}' },
  // hitung ringkasan setiap kali jadwal/simulasi berubah
  { file: F, find: 'CP.cpm=MSC.cpm(CP.model);build(fresh);\n    if(fresh)renderShell();else{renderTop();layout();detail()}',
    replace: 'CP.cpm=MSC.cpm(CP.model);build(fresh);cpsSet();\n    if(fresh)renderShell();else{renderTop();layout();detail()}\n    cpsRender();' },
  // ambil lintasan baseline beku dari server saat proyek dimuat
  { file: F, find: "var req=++CP.req;CP.pid=id;CP.data=null;CP.base=null;CP.sim=null;CP.loading=true;CP.sel=-1;CP.open={};",
    replace: "var req=++CP.req;CP.pid=id;CP.data=null;CP.base=null;CP.sim=null;CP.loading=true;CP.sel=-1;CP.open={};cpsFetch(id,req);" },
  // klik di panel ringkasan
  { file: F, find: "view.addEventListener('click',function(e){\n    var t=e.target,b=t.closest('[data-cp]'),s=CP.sim;",
    replace: "view.addEventListener('click',function(e){\n    var cz=e.target.closest&&e.target.closest('[data-cps],[data-cps-seg],[data-cps-go]');if(cz&&cpsClick(cz))return;\n    var t=e.target,b=t.closest('[data-cp]'),s=CP.sim;" },
  // fungsi panel
  { file: F, find: '  function sumSave(){', replace: FUNCS + '  function sumSave(){' },
  // ekspor Gantt: isi "jalur penentu"
  { file: F, find: `lv+='<option value="crit">Hanya lintasan kritis</option><option value="all">Semua aktivitas</option>';`,
    replace: `lv+='<option value="path">Hanya jalur penentu (ringkasan lintasan kritis)</option><option value="crit">Semua aktivitas kritis</option><option value="all">Semua aktivitas</option>';` },
  { file: F, find: "CP.critOnly=mode==='crit';", replace: "CP.critOnly=mode==='crit'?true:mode==='path'?'path':false;" },
  { file: F, find: "mode==='crit'?'hanya lintasan kritis':", replace: "mode==='crit'?'semua aktivitas kritis':mode==='path'?'jalur penentu lintasan kritis':" },
];

module.exports = { HTML_PATCHES: HTML_PATCHES.concat(UI_PATCHES), MSC_FUNCS };
