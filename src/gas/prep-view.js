'use strict';

/**
 * Proyek Persiapan · tampilan bersama (Tahap 3, 9 Des 2026): window.pmoPrepView
 *   timeline(D)        Timeline: kolom Tahapan, Rencana, Realisasi, Progres + batang rencana (hijau), realisasi (biru),
 *                      perkiraan (biru garis putus), garis hari ini.
 *   agendaItems(D,o)   Agenda otomatis (sub-syarat, tahap, target ED) + manual + tindak lanjut isu (opsional).
 *   calendar(D,o)      Kalender Senin–Jumat (bulan atau 2 minggu).
 *   slide(kind,D)      Slide presentasi: pms Milestone, ped Kesiapan ED, ptl Timeline, pag Agenda.
 * Dipasang di AccountMenu (tersedia di semua halaman, termasuk mode presentasi) dan dipakai halaman Proyek Persiapan.
 * D = respons GET /api/persiapan/:pid. Prefix CSS: ppv-.
 */

const PREP_VIEW_CSS = String.raw`<style id="ppv-css">
.ppv{--ppv-plan:#16a34a;--ppv-act:#2563eb;--ppv-line:var(--line,#e0e8f0);--ppv-muted:var(--muted,#5b7085);--ppv-ink:var(--ink,#132b43);--ppv-navy:var(--navy,#073b63);--ppv-tint:var(--tint,#f4f8fc);--ppv-card:var(--card,#fff);color:var(--ppv-ink);font-size:13px}
.ppv *{box-sizing:border-box}
.ppv-tl{display:grid;grid-template-columns:minmax(220px,1.3fr) 120px 120px 92px minmax(380px,3fr);min-width:960px}
.ppv-tl>div{border-bottom:1px solid var(--ppv-line);padding:7px 8px;min-width:0;display:flex;align-items:center}
.ppv-tl .h{font-size:11px;font-weight:700;color:var(--ppv-muted);text-transform:uppercase;letter-spacing:.04em;padding-top:4px;padding-bottom:4px;align-items:flex-end}
.ppv-tl .nm{gap:6px}
.ppv-tl .nm b{color:var(--ppv-navy);font-weight:700}
.ppv-tl .nm.sub{padding-left:24px;color:var(--ppv-ink)}
.ppv-tl .nm small{color:var(--ppv-muted);font-size:11px}
.ppv-tl .top{background:var(--ppv-tint)}
.ppv-tl .nm.crit{box-shadow:inset 3px 0 0 #dc2626}
.ppv-tl .nm,.ppv-tl .h:first-child{position:sticky;left:0;z-index:4;background:var(--ppv-card)}
.ppv-tl .nm.top{background:var(--ppv-tint)}
.ppv-tl>div.dt{display:block;align-self:stretch;padding-top:8px}
.ppv-tl .dt{font-size:12px;white-space:nowrap;font-variant-numeric:tabular-nums}
.ppv-tl .dt small{display:block;color:var(--ppv-muted);font-size:10.5px;white-space:normal;line-height:1.3}
.ppv-tl .pg{gap:6px;font-variant-numeric:tabular-nums;font-size:12px}
.ppv-tl .pg i{display:block;width:38px;height:6px;border-radius:99px;background:var(--soft,#e6eef6);overflow:hidden;position:relative;flex:none}
.ppv-tl .pg i::after{content:"";position:absolute;left:0;top:0;bottom:0;width:var(--w,0%);background:var(--ppv-plan)}
.ppv-tr{position:relative;height:30px;width:100%}
.ppv-tr .wk{position:absolute;top:-8px;bottom:-8px;border-left:1px dashed var(--ppv-line)}
.ppv-tr .td{position:absolute;top:-8px;bottom:-8px;border-left:2px solid #dc2626;z-index:3}
.ppv-tr .b{position:absolute;height:9px;border-radius:3px;min-width:6px}
.ppv-tr .b.p{top:4px;background:var(--ppv-plan);opacity:.85}
.ppv-tr .b.a{top:16px;background:var(--ppv-act)}
.ppv-tr .b.e{top:16px;border:2px dashed var(--ppv-act);background:transparent;height:9px}
.ppv-tr .m{position:absolute;top:8px;width:13px;height:13px;transform:translateX(-6px) rotate(45deg);border-radius:2px;z-index:2}
.ppv-tr .m.p{background:var(--ppv-plan)}.ppv-tr .m.a{background:var(--ppv-act)}.ppv-tr .m.e{border:2px dashed var(--ppv-act);background:var(--ppv-card)}
.ppv-tr .m.t{background:#f59e0b}
.ppv-ax{position:relative;height:30px;width:100%}
.ppv-ax span{position:absolute;bottom:0;text-transform:none;letter-spacing:0;font-weight:600;transform:translateX(-50%);font-size:10.5px;color:var(--ppv-muted);white-space:nowrap}
.ppv-ax span.today{color:#dc2626;font-weight:700;bottom:14px}
.ppv-lg{display:flex;flex-wrap:wrap;gap:14px;font-size:11.5px;color:var(--ppv-muted);margin-top:10px}
.ppv-lg i{display:inline-block;width:18px;height:8px;border-radius:2px;margin-right:5px;vertical-align:0}
.ppv-scroll{overflow-x:auto}
/* kalender */
.ppv-cal{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));border:1px solid var(--ppv-line);border-radius:12px;overflow:hidden;background:var(--ppv-card)}
.ppv-cal .dh{padding:7px 8px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:var(--ppv-muted);background:var(--ppv-tint);border-bottom:1px solid var(--ppv-line)}
.ppv-cal .d{min-height:104px;padding:6px;border-right:1px solid var(--ppv-line);border-bottom:1px solid var(--ppv-line);display:flex;flex-direction:column;gap:4px;min-width:0}
.ppv-cal .d:nth-child(5n){border-right:0}
.ppv-cal .d.out{background:var(--ppv-tint);opacity:.6}
.ppv-cal .d.today{box-shadow:inset 0 0 0 2px #dc2626}
.ppv-cal .dn{font-size:11.5px;font-weight:700;color:var(--ppv-muted)}
.ppv-cal .d.today .dn{color:#dc2626}
.ppv-ev{display:block;width:100%;text-align:left;border:0;border-left:3px solid var(--c,#64748b);background:color-mix(in srgb,var(--c,#64748b) 12%,transparent);color:var(--ppv-ink);border-radius:5px;padding:3px 6px;font:inherit;font-size:11.5px;line-height:1.3;cursor:default;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ppv-ev.btn{cursor:pointer}
.ppv-ev.done{opacity:.6;text-decoration:line-through}
.ppv-ev.late{border-left-color:#dc2626}
.ppv-ev small{color:var(--ppv-muted)}
.ppv-cats{display:flex;flex-wrap:wrap;gap:12px;font-size:12px;color:var(--ppv-muted);margin:8px 0}
.ppv-cats i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;vertical-align:-1px}
.ppv-undated{margin-top:12px;border:1px dashed var(--ppv-line);border-radius:12px;padding:10px 12px}
.ppv-undated h4{margin:0 0 6px;font-size:12.5px;color:var(--ppv-navy)}
.ppv-undated .ppv-ev{white-space:normal;margin-bottom:5px}
.ppv-list .g{margin:10px 0 4px;font-size:12px;font-weight:700;color:var(--ppv-navy)}
.ppv-list .g.today{color:#dc2626}
.ppv-list .ppv-ev{white-space:normal;margin-bottom:5px;padding:7px 9px;font-size:13px}
/* slide */
.ppv-sl{padding:4px 6px}
.ppv-sl h3{margin:0 0 10px;font-size:20px;color:var(--ppv-navy)}
.ppv-kp{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-bottom:14px}
.ppv-kp div{border:1px solid var(--ppv-line);border-radius:12px;padding:10px 12px;background:var(--ppv-tint)}
.ppv-kp small{display:block;font-size:11.5px;color:var(--ppv-muted);font-weight:600}
.ppv-kp b{display:block;font-size:22px;color:var(--ppv-navy)}
.ppv-kp em{font-style:normal;font-size:11.5px;color:var(--ppv-muted)}
.ppv-tb{width:100%;border-collapse:collapse;font-size:13px}
.ppv-tb th{text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:var(--ppv-muted);padding:6px 8px;border-bottom:1px solid var(--ppv-line)}
.ppv-tb td{padding:7px 8px;border-bottom:1px solid var(--ppv-line);vertical-align:top}
.ppv-tb td small{display:block;color:var(--ppv-muted);font-size:11px}
.ppv-b{display:inline-flex;padding:1px 8px;border-radius:99px;font-size:11px;font-weight:700;white-space:nowrap;background:#e6eef6;color:#0f5fa8}
.ppv-b.ok{background:#dcf5ec;color:#0e7a56}.ppv-b.warn{background:#fef3c7;color:#9a5b00}.ppv-b.bad{background:#fee4e2;color:#b42318}.ppv-b.mute{background:#eef2f6;color:#5b7085}.ppv-b.crit{background:#dc2626;color:#fff}
html[data-theme="dark"] .ppv-b.ok{background:rgba(16,185,129,.16);color:#34d399}html[data-theme="dark"] .ppv-b.warn{background:rgba(245,158,11,.16);color:#fbbf24}html[data-theme="dark"] .ppv-b.bad{background:rgba(239,68,68,.16);color:#f87171}html[data-theme="dark"] .ppv-b.mute{background:rgba(148,163,184,.14);color:#cbd5e1}
.ppv-empty{padding:24px 8px;text-align:center;color:var(--ppv-muted)}
@media (max-width:760px){.ppv-cal .d{min-height:72px}.ppv-kp{grid-template-columns:repeat(2,minmax(0,1fr))}}
</style>`;

const PREP_VIEW_JS = String.raw`<script id="ppv-js">
(function(){
  if(window.pmoPrepView)return;
  var BL=['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
  var HR=['Sen','Sel','Rab','Kam','Jum','Sab','Min'];
  var DAY=864e5;
  function esc(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  function ok(s){return /^\d{4}-\d{2}-\d{2}$/.test(String(s||''))}
  function ms(s){return Date.parse(s+'T00:00:00Z')}
  function ymd(n){return new Date(n).toISOString().slice(0,10)}
  function add(s,n){return ymd(ms(s)+n*DAY)}
  function fd(s){if(!ok(s))return '';var m=s.split('-');return (+m[2])+' '+BL[+m[1]-1]}
  function fdy(s){if(!ok(s))return '';var m=s.split('-');return (+m[2])+' '+BL[+m[1]-1]+' '+m[0]}
  function dow(s){return (new Date(ms(s)).getUTCDay()+6)%7}  // 0 = Senin
  function mn(a,b){return !a?b:!b?a:(a<b?a:b)}
  function mx(a,b){return !a?b:!b?a:(a>b?a:b)}
  function stB(s){var c=s==='Selesai'?'ok':s==='Terhambat'?'bad':s==='Proses'?'warn':'mute';return '<span class="ppv-b '+c+'">'+esc(s)+'</span>'}

  /* ---------- timeline ---------- */
  function row(s,sub){
    var subs=s.subs||[];
    var r={name:s.name,sub:!!sub,status:s.status,critical:!!s.critical,pic:s.pic};
    if(!sub&&subs.length){
      subs.forEach(function(x){r.ps=mn(r.ps,x.planStart||x.planEnd);r.pe=mx(r.pe,x.planEnd);r.as=mn(r.as,x.actStart||(x.status==='Selesai'?x.actEnd:''));if(x.status==='Selesai')r.ae=mx(r.ae,x.actEnd)});
      if(s.status!=='Selesai')r.ae='';
      r.prog=s.progress.total?Math.round(s.progress.done/s.progress.total*100):0;
      r.progTxt=s.progress.done+'/'+s.progress.total;
    }else{
      r.ps=s.planStart||s.planEnd;r.pe=s.planEnd;r.as=s.actStart||(s.status==='Selesai'?s.actEnd:'');r.ae=s.status==='Selesai'?s.actEnd:'';
      r.prog=s.status==='Selesai'?100:0;r.progTxt=r.prog+'%';
    }
    r.est=s.status==='Selesai'?'':s.est||'';r.unsure=!!s.unsure&&s.status!=='Selesai';r.late=!!s.late;
    return r;
  }
  function rows(D){
    var R=[],p=D.prep||{},S=D.summary||{};
    if(p.tglPemenang)R.push({name:'Pemenang ditetapkan',ms:true,top:true,pe:p.tglPemenang,ae:p.tglPemenang,prog:100,progTxt:'100%',status:'Selesai'});
    if(p.tglKontrak)R.push({name:'Tanda tangan kontrak',ms:true,top:true,pe:p.tglKontrak,ae:p.tglKontrak,prog:100,progTxt:'100%',status:'Selesai'});
    (D.steps||[]).forEach(function(s){var r=row(s,false);r.top=true;R.push(r);(s.subs||[]).forEach(function(x){R.push(row(x,true))})});
    R.push({name:'Effective Date',ms:true,top:true,ed:true,pe:S.rencana||'',target:S.target,est:S.level==='siap'?'':S.perkiraan,ae:p.edAktual||'',unsure:!!S.sementara,
      prog:S.syaratTotal?Math.round(S.syaratDone/S.syaratTotal*100):0,progTxt:S.syaratDone+'/'+S.syaratTotal,status:p.edAktual?'Selesai':'',critical:false});
    return R;
  }
  function timeline(D){
    var R=rows(D),t=D.today,lo='',hi='';
    R.forEach(function(r){[r.ps,r.pe,r.as,r.ae,r.est,r.target].forEach(function(d){if(ok(d)){lo=mn(lo,d);hi=mx(hi,d)}})});
    if(!lo)return '<div class="ppv-empty">Belum ada tanggal untuk digambar. Isi rencana sub-syarat dulu.</div>';
    lo=mn(lo,t);hi=mx(hi,t);
    lo=add(lo,-dow(lo)-0);hi=add(hi,6-dow(hi)+1);   // mulai Senin, akhir setelah Minggu
    var span=Math.max(7,(ms(hi)-ms(lo))/DAY);
    function x(d){return ((ms(d)-ms(lo))/DAY/span*100).toFixed(3)+'%'}
    function w(a,b){return Math.max(.6,((ms(b)-ms(a))/DAY+1)/span*100).toFixed(3)+'%'}
    var ticks='',axis='',k=0;
    for(var d=lo;d<=hi;d=add(d,7)){ticks+='<span class="wk" style="left:'+x(d)+'"></span>';if(span<=120||k%2===0)axis+='<span style="left:'+x(d)+'">'+fd(d)+'</span>';k++}
    var today='<span class="td" style="left:'+x(t)+'" title="Hari ini"></span>';
    axis+='<span class="today" style="left:'+x(t)+'">Hari ini</span>';
    var h='<div class="ppv"><div class="ppv-scroll"><div class="ppv-tl">'
      +'<div class="h">Tahapan</div><div class="h">Rencana</div><div class="h">Realisasi</div><div class="h">Progres</div><div class="h" style="display:block;padding:0"><div class="ppv-ax">'+axis+'</div></div>';
    R.forEach(function(r){
      var cls=(r.top?' top':'')+(r.critical?' crit':'');
      var bars=ticks+today;
      if(r.ms){
        if(r.pe)bars+='<span class="m p" style="left:'+x(r.pe)+'" title="Rencana '+esc(fdy(r.pe))+'"></span>';
        if(r.target)bars+='<span class="m t" style="left:'+x(r.target)+'" title="Target '+esc(fdy(r.target))+'"></span>';
        if(r.est)bars+='<span class="m e" style="left:'+x(r.est)+'" title="Perkiraan '+esc(fdy(r.est))+'"></span>';
        if(r.ae)bars+='<span class="m a" style="left:'+x(r.ae)+'" title="Realisasi '+esc(fdy(r.ae))+'"></span>';
      }else{
        if(r.pe)bars+='<span class="b p" style="left:'+x(r.ps||r.pe)+';width:'+w(r.ps||r.pe,r.pe)+'" title="Rencana '+esc(fd(r.ps)+(r.ps&&r.ps!==r.pe?' – ':'')+(r.ps!==r.pe?fd(r.pe):''))+'"></span>';
        if(r.as||r.ae){var a0=r.as||r.ae,a1=r.ae||(t>a0?t:a0);bars+='<span class="b a" style="left:'+x(a0)+';width:'+w(a0,a1)+'" title="Realisasi '+esc(fd(a0)+(a1!==a0?' – '+fd(a1):''))+'"></span>'}
        if(r.est&&r.status!=='Selesai'){var e0=r.ae?'':(r.as&&r.as<t?t:(r.as||mx(r.ps||r.est,t)));if(!e0||e0>r.est)e0=r.est;bars+='<span class="b e" style="left:'+x(e0)+';width:'+w(e0,r.est)+'" title="Perkiraan selesai '+esc(fd(r.est))+(r.unsure?' (belum pasti)':'')+'"></span>'}
      }
      var plan=r.ed?(r.pe?fd(r.pe)+'<small>rencana awal</small>':'')+(r.target?'<small>target '+fd(r.target)+'</small>':''):(r.pe?(r.ps&&r.ps!==r.pe?fd(r.ps)+' – '+fd(r.pe):fd(r.pe)):'—');
      var real=r.ae?fd(r.ae):r.as?'Berjalan<small>sejak '+fd(r.as)+'</small>':r.est?'–<small>perkiraan '+fd(r.est)+(r.unsure?', belum pasti':'')+'</small>':'–';
      h+='<div class="nm'+(r.sub?' sub':'')+cls+'">'+(r.sub?esc(r.name):'<b>'+esc(r.name)+'</b>')+(r.critical?' <span class="ppv-b crit">Kritis</span>':'')+'</div>'
        +'<div class="dt'+cls+'">'+plan+'</div><div class="dt'+cls+'">'+real+'</div>'
        +'<div class="pg'+cls+'"><i style="--w:'+(r.prog||0)+'%"></i>'+esc(r.progTxt||'')+'</div>'
        +'<div class="'+cls.trim()+'"><div class="ppv-tr">'+bars+'</div></div>';
    });
    h+='</div></div><div class="ppv-lg"><span><i style="background:#16a34a"></i>Rencana</span><span><i style="background:#2563eb"></i>Realisasi</span><span><i style="border:2px dashed #2563eb;height:9px"></i>Perkiraan</span><span><i style="background:#f59e0b;width:10px;height:10px;transform:rotate(45deg)"></i>Target ED</span><span><i style="background:#dc2626;width:2px;height:12px"></i>Hari ini</span></div></div>';
    return h;
  }

  /* ---------- agenda ---------- */
  var DEF_CATS=[{key:'lap',name:'Lapangan & kontraktor',color:'#0891b2'},{key:'syarat',name:'Syarat ED',color:'#7c3aed'},{key:'tim',name:'Agenda tim',color:'#ea580c'},{key:'ed',name:'Effective Date',color:'#dc2626'}];
  function cats(D){var c=(D.agenda&&D.agenda.cats)||[];return DEF_CATS.map(function(d){var f=c.find(function(x){return x.key===d.key});return {key:d.key,name:(f&&f.name)||d.name,color:d.color}})}
  function agendaItems(D,o){
    o=o||{};var dated=[],undated=[],t=D.today,S=D.summary||{},p=D.prep||{};
    (D.steps||[]).forEach(function(s){
      var list=s.subs&&s.subs.length?s.subs:[s];
      list.forEach(function(x){
        var done=x.status==='Selesai',d=done?x.actEnd:(x.updEnd||x.planEnd);
        var it={title:x.name,sub:list===s.subs?s.name:'',cat:'syarat',kind:'step',id:x.id,done:done,critical:!!x.critical,late:!done&&!!d&&d<t,pic:x.pic};
        if(!done&&(x.updUnsure||!d)){it.note=x.updUnsure?'belum pasti':'belum ada tanggal';undated.push(it)}else if(d){it.date=d;dated.push(it)}
      });
    });
    if(p.tglPemenang)dated.push({title:'Pemenang ditetapkan',cat:'tim',kind:'phase',date:p.tglPemenang,done:true});
    if(p.tglKontrak)dated.push({title:'Tanda tangan kontrak',cat:'tim',kind:'phase',date:p.tglKontrak,done:true});
    if(S.target)dated.push({title:'Target Effective Date',cat:'ed',kind:'ed',date:S.target,done:!!p.edAktual});
    if(S.perkiraan&&S.perkiraan!==S.target&&S.level!=='siap')dated.push({title:'Perkiraan Effective Date'+(S.sementara?' (sementara)':''),cat:'ed',kind:'ed',date:S.perkiraan});
    ((D.agenda&&D.agenda.items)||[]).forEach(function(a){
      var it={title:a.title,cat:a.kategori,kind:'manual',id:a.id,pic:a.pic,note:a.note};
      if(a.unsure||!a.start){it.note=(a.note?a.note+' · ':'')+(a.unsure?'belum pasti':'belum ada tanggal');undated.push(it)}else{it.date=a.start;it.end=a.end&&a.end>a.start?a.end:'';dated.push(it)}
    });
    if(o.actions)((D.agenda&&D.agenda.actions)||[]).forEach(function(a){if(a.target)dated.push({title:'Tindak lanjut: '+a.title,sub:a.issue,cat:'syarat',kind:'action',issueId:a.issueId,date:a.target,late:a.target<t,pic:a.pic})});
    dated.sort(function(a,b){return a.date.localeCompare(b.date)});
    return {dated:dated,undated:undated};
  }
  function evHtml(e,C,day){
    var c=(C.find(function(x){return x.key===e.cat})||C[2]).color;
    var lbl=esc(e.title)+(e.sub?' · '+esc(e.sub):'')+(e.pic?' · '+esc(e.pic):'')+(day?' ('+day+')':'')+(e.note?' · '+esc(e.note):'');
    var data=e.kind==='manual'?' data-ag="'+e.id+'"':e.kind==='step'?' data-st="'+e.id+'"':e.kind==='action'?' data-is="'+e.issueId+'"':'';
    return '<button type="button" class="ppv-ev'+(data?' btn':'')+(e.done?' done':'')+(e.late?' late':'')+'" style="--c:'+c+'"'+data+' title="'+lbl.replace(/<[^>]+>/g,'')+'">'+(e.critical?'● ':'')+esc(e.title)+(day?' <small>('+day+')</small>':'')+'</button>';
  }
  /** o: {month:'YYYY-MM-01'} atau {from:'YYYY-MM-DD', weeks:n}; o.actions; o.list (tampilan daftar untuk ponsel). */
  function calendar(D,o){
    o=o||{};var C=cats(D),A=agendaItems(D,o),t=D.today,from,to,month='';
    if(o.from){from=add(o.from,-dow(o.from));to=add(from,(o.weeks||2)*7-1)}
    else{month=(o.month||t).slice(0,7);var first=month+'-01';from=add(first,-dow(first));var nm=new Date(ms(first));nm.setUTCMonth(nm.getUTCMonth()+1);var last=ymd(nm.getTime()-DAY);to=add(last,6-dow(last))}
    var byDay={};
    function put(d,e,day){(byDay[d]=byDay[d]||[]).push({e:e,day:day})}
    A.dated.forEach(function(e){
      var s=e.date,en=e.end||e.date;
      for(var d=s;d<=en;d=add(d,1)){
        if(d<from||d>to)continue;
        var w=dow(d);
        // Kegiatan satu hari di Sabtu/Minggu ditampilkan di Jumat sebelumnya; kegiatan beberapa hari cukup di hari kerjanya.
        if(w>=5){if(s===en){if(o.list)put(d,e,'');else{var fri=add(d,4-w);if(fri>=from&&fri<=to)put(fri,e,HR[w]+' '+(+d.slice(8)))}}continue}
        put(d,e,'');
      }
    });
    var legend='<div class="ppv-cats">'+C.map(function(c){return '<span><i style="background:'+c.color+'"></i>'+esc(c.name)+'</span>'}).join('')+'<span>● jalur kritis</span></div>';
    var und=A.undated.length?'<div class="ppv-undated"><h4>Belum ada tanggal pasti</h4>'+A.undated.map(function(e){return evHtml(e,C,'')}).join('')+'</div>':'';
    if(o.list){
      var h='<div class="ppv"><div class="ppv-list">'+legend,any=false;
      for(var d=from;d<=to;d=add(d,1)){var L=byDay[d];if(!L||!L.length||(month&&d.slice(0,7)!==month))continue;any=true;h+='<div class="g'+(d===t?' today':'')+'">'+HR[dow(d)]+', '+fdy(d)+(d===t?' · hari ini':'')+'</div>'+L.map(function(x){return evHtml(x.e,C,x.day)}).join('')}
      if(!any)h+='<div class="ppv-empty">Tidak ada agenda pada periode ini.</div>';
      return h+und+'</div></div>';
    }
    var h2='<div class="ppv">'+legend+'<div class="ppv-cal">'+['Senin','Selasa','Rabu','Kamis','Jumat'].map(function(x){return '<div class="dh">'+x+'</div>'}).join('');
    for(var d2=from;d2<=to;d2=add(d2,1)){
      if(dow(d2)>=5)continue;
      var out=month&&d2.slice(0,7)!==month;
      var L2=byDay[d2]||[];
      h2+='<div class="d'+(out?' out':'')+(d2===t?' today':'')+'"><span class="dn">'+(+d2.slice(8))+(d2.slice(8)==='01'||d2===from?' '+BL[+d2.slice(5,7)-1]:'')+'</span>'+L2.map(function(x){return evHtml(x.e,C,x.day)}).join('')+'</div>';
    }
    return h2+'</div>'+und+'</div>';
  }

  /* ---------- slide ---------- */
  var LV={aman:['Aman','ok'],waspada:['Waspada','warn'],berisiko:['Berisiko','bad'],siap:['Siap efektif','ok'],unknown:['Belum bisa dihitung','mute']};
  function kpis(D){
    var S=D.summary,lv=LV[S.level]||LV.unknown;
    return '<div class="ppv-kp"><div><small>Target efektif</small><b>'+esc(fdy(S.target)||'—')+'</b><em>'+(S.daysToTarget==null?'':S.daysToTarget>0?S.daysToTarget+' hari lagi':S.daysToTarget===0?'hari ini':'lewat '+(-S.daysToTarget)+' hari')+'</em></div>'
      +'<div><small>Perkiraan efektif</small><b>'+esc(fdy(S.perkiraan)||'—')+'</b><em>'+(S.sementara?'sementara':'')+'</em></div>'
      +'<div><small>Cadangan waktu</small><b>'+(S.slack==null?'—':S.slack>=0?S.slack+' hari':'lewat '+(-S.slack)+' hari')+'</b><em><span class="ppv-b '+lv[1]+'">'+lv[0]+'</span></em></div>'
      +'<div><small>Syarat efektif</small><b>'+S.syaratDone+' dari '+S.syaratTotal+'</b><em>'+(S.syaratTotal-S.syaratDone)+' belum terpenuhi</em></div></div>';
  }
  function slideKesiapan(D){
    var h='<div class="ppv ppv-sl">'+kpis(D)+'<table class="ppv-tb"><thead><tr><th>Syarat</th><th>Status</th><th>Perkiraan / realisasi</th><th>Sub-syarat berjalan</th></tr></thead><tbody>';
    (D.steps||[]).forEach(function(s){
      var open=(s.subs||[]).filter(function(x){return x.status!=='Selesai'});
      var nx=open.slice(0,2).map(function(x){return esc(x.name)+' <small>'+(x.updUnsure?'belum pasti':fd(x.updEnd||x.planEnd)||'')+'</small>'}).join('');
      h+='<tr><td><b>'+esc(s.name)+'</b>'+(s.subs&&s.subs.length?'<small>'+s.progress.done+' dari '+s.progress.total+' sub-syarat selesai</small>':'')+'</td><td>'+stB(s.status)+(s.critical?' <span class="ppv-b crit">Kritis</span>':'')+'</td>'
        +'<td>'+(s.status==='Selesai'?fdy(s.actEnd):s.est?fdy(s.est)+(s.unsure?'<small>sementara</small>':''):'—')+'</td><td>'+(nx||'<small>—</small>')+'</td></tr>';
    });
    h+='</tbody></table>';
    var I=(D.issues||[]).filter(function(i){return i.status!=='Selesai'}).slice(0,3);
    if(I.length)h+='<div style="margin-top:12px"><b style="font-size:13px;color:var(--ppv-navy)">Isu yang menahan</b>'+I.map(function(i){return '<div style="margin-top:5px;font-size:12.5px"><span class="ppv-b '+(i.severity==='Tinggi'?'bad':i.severity==='Sedang'?'warn':'mute')+'">'+esc(i.severity)+'</span> '+esc(i.title)+(i.lastProgress?' <span style="color:var(--ppv-muted)">· '+esc(i.lastProgress)+'</span>':'')+'</div>'}).join('')+'</div>';
    return h+'</div>';
  }
  function slideMilestone(D){
    var done=[],next=[],p=D.prep||{};
    if(p.tglPemenang)done.push({d:p.tglPemenang,n:'Pemenang tender ditetapkan',s:''});
    if(p.tglKontrak)done.push({d:p.tglKontrak,n:'Tanda tangan kontrak',s:''});
    (D.steps||[]).forEach(function(s){
      if(s.subs&&s.subs.length){s.subs.forEach(function(x){if(x.status==='Selesai')done.push({d:x.actEnd,n:x.name,s:s.name});else next.push({d:x.updUnsure?'':(x.est||x.updEnd||x.planEnd),n:x.name,s:s.name,u:x.updUnsure,c:x.critical})});if(s.status==='Selesai')done.push({d:s.actEnd,n:s.name+' terpenuhi',s:'',b:true})}
      else if(s.status==='Selesai')done.push({d:s.actEnd,n:s.name+' terpenuhi',s:'',b:true});else next.push({d:s.updUnsure?'':(s.est||s.updEnd||s.planEnd),n:s.name,s:'',u:s.updUnsure,c:s.critical});
    });
    done.sort(function(a,b){return String(a.d).localeCompare(String(b.d))});
    next.sort(function(a,b){return (a.d||'9999').localeCompare(b.d||'9999')});
    function tb(L,cap,f){return '<div style="flex:1 1 360px;min-width:0"><b style="font-size:14px;color:var(--ppv-navy)">'+cap+'</b><table class="ppv-tb" style="margin-top:6px"><tbody>'+(L.length?L.map(f).join(''):'<tr><td><small>Belum ada.</small></td></tr>')+'</tbody></table></div>'}
    return '<div class="ppv ppv-sl">'+kpis(D)+'<div style="display:flex;flex-wrap:wrap;gap:18px">'
      +tb(done.slice(-12),'Milestone yang telah dicapai',function(x){return '<tr><td style="white-space:nowrap;width:90px">'+esc(fd(x.d)||'—')+'</td><td>'+(x.b?'<b>'+esc(x.n)+'</b>':esc(x.n))+(x.s?'<small>'+esc(x.s)+'</small>':'')+'</td><td style="width:30px">✓</td></tr>'})
      +tb(next.slice(0,10),'Berikutnya',function(x){return '<tr><td style="white-space:nowrap;width:90px">'+(x.u?'<small>belum pasti</small>':esc(fd(x.d)||'—'))+'</td><td>'+esc(x.n)+(x.c?' <span class="ppv-b crit">Kritis</span>':'')+(x.s?'<small>'+esc(x.s)+'</small>':'')+'</td></tr>'})
      +'</div></div>';
  }
  function slide(kind,D){
    if(!D||!D.prep)return '<div class="ppv-empty">Proyek ini belum dipantau di Proyek Persiapan.</div>';
    if(kind==='ptl')return '<div class="ppv-sl">'+timeline(D)+'</div>';
    if(kind==='pag')return '<div class="ppv-sl">'+calendar(D,{from:D.today,weeks:3,actions:false})+'</div>';
    if(kind==='pms')return slideMilestone(D);
    return slideKesiapan(D);
  }
  window.pmoPrepView={timeline:timeline,rows:rows,agendaItems:agendaItems,calendar:calendar,cats:cats,DEF_CATS:DEF_CATS,slide:slide,fd:fd,fdy:fdy,add:add,dow:dow};
})();
</script>`;

const HTML_PATCHES = [
  // Tersedia di semua halaman (dipakai halaman Proyek Persiapan dan slide di mode presentasi).
  { file: 'AccountMenu', find: '<script>\n/* ===== Akun KONTRAKTOR:', replace: PREP_VIEW_CSS + PREP_VIEW_JS + '\n<script>\n/* ===== Akun KONTRAKTOR:' },
];

module.exports = { PREP_VIEW_CSS, PREP_VIEW_JS, HTML_PATCHES };
