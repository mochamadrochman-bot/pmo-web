'use strict';

/**
 * Weekly Progress · bagian "Keuangan & pencapaian proyek" (1 Des 2026).
 * Menggantikan kartu "Realisasi keuangan" kecil (finBox) dengan tiga blok:
 *   A. Realisasi keuangan   — cut-off BULANAN (bulan laporan keuangan terakhir, sama dengan weeklyFinance_):
 *                             investasi, kontrak, realisasi bulan vs RKAP bulan, realisasi tahun berjalan vs
 *                             RKAP tahun, total s.d. bulan, % investasi; bar Plant/PM/IDC vs FS tetap dari renderFin.
 *   B. Pencapaian progres   — MINGGU terpilih: aktual, rencana, deviasi, SPI.
 *   C. Progres vs keuangan  — week cut-off bulan keuangan (cutWeekOf_, sama dengan Monthly Executive):
 *                             progres fisik, termin terbayar vs kontrak, selisih, CPI.
 *   Proyek induk: tabel sub-proyek (kelompok SUB) + baris total.
 * Tata letak (revisi 1 Des): kartu berdiri sendiri — section #sec-keu lebar penuh di bawah Progres & Kurva S,
 *   dua kolom (kiri A + bar per pos, kanan B + C). Panel kiri Progres per bidang direnggangkan agar tinggi
 *   sejajar dengan panel Kurva S.
 *
 * Supaya angkanya identik dengan Monthly Executive, server memakai fungsi yang sama:
 *   financialRow_, execProgress_, estimateCpi_, cutWeekOf_.
 * Termin terbayar = Plant Cost kumulatif s.d. bulan keuangan (pos mrFinanceAt_). Untuk bulan terbaru ini sama
 * dengan termPaid_ Monthly (kolom TOTAL_ALL); untuk minggu lama tidak memakai angka yang lebih baru.
 */

const WFX_GS = String.raw`
function wfxRange_(start, w) {
  if (!start || !(w > 0)) return '';
  const S = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const a = new Date(start.getFullYear(), start.getMonth(), start.getDate() + (w - 1) * 7);
  const b = new Date(a.getFullYear(), a.getMonth(), a.getDate() + 6);
  const ya = a.getFullYear() !== b.getFullYear() ? ' ' + a.getFullYear() : '';
  return a.getDate() + (a.getMonth() !== b.getMonth() || ya ? ' ' + S[a.getMonth()] + ya : '') + '–' + b.getDate() + ' ' + S[b.getMonth()] + ' ' + b.getFullYear();
}
function wfxOne_(db, p, F) {
  if (!F || F.none || F.error || !F.monthKey) return null;
  const m = db.monthly.months.find(function(x) { return monthKey_(x) === F.monthKey; });
  if (!m) return null;
  const fin = financialRow_(db, p, m, 1, 0);
  const info = weeklyInfo_(db, p);
  let cw = null; try { cw = info.startDate ? cutWeekOf_(db, p, m) : null; } catch (e) { cw = null; }
  let prog = { plan: null, actual: null }; try { prog = execProgress_(db, p, m); } catch (e) {}
  let cpi = { value: null, reason: '' }; try { cpi = estimateCpi_(db, p, m, prog, fin); } catch (e) { cpi = { value: null, reason: '' }; }
  const Rp = function(v) { return v === null || v === undefined || !isFinite(v) ? null : v * 1e6; };
  const termin = F.actual && F.actual.plant !== null && F.actual.plant !== undefined ? F.actual.plant : null;
  const contract = Rp(fin.contract);
  return {
    month: m.label, year: m.year, monthName: MONTHS_ID_[m.month],
    cutWeek: cw, cutRange: cw > 0 ? wfxRange_(info.startDate, cw) : '',
    plan: prog.plan, actual: prog.actual, pending: !!prog.pending,
    spi: prog.actual !== null && prog.plan ? prog.actual / prog.plan : null,
    cpi: cpi.value, cpiReason: cpi.reason || '',
    investment: Rp(fin.investment), contract: contract, historical: Rp(fin.historical),
    monthActual: Rp(fin.monthActual), monthRkap: Rp(fin.monthRkap),
    ytd: Rp(fin.actualToDate), rkapYear: Rp(fin.rkap2026), rkapToDate: Rp(fin.rkapToDate),
    total: Rp(fin.totalToDate), achievement: fin.achievement, investmentAchievement: fin.investmentAchievement,
    termin: termin, terminPct: termin !== null && contract ? termin / contract : null
  };
}
function weeklyFinExt_(db, p, week) {
  try {
    const F = weeklyFinance_(db, p, week);
    const out = { self: wfxOne_(db, p, F), subs: [] };
    let G = {}; try { G = (typeof __bridge !== 'undefined' && __bridge.groups) ? (__bridge.groups() || {}) : {}; } catch (e) { G = {}; }
    const me = normKey_(p.id);
    const subIds = Object.keys(G).filter(function(k) { return G[k] && G[k].type === 'SUB' && G[k].parent && normKey_(G[k].parent) === me; });
    if (!subIds.length) return out;
    const info = weeklyInfo_(db, p);
    const end = info.startDate ? new Date(info.startDate.getFullYear(), info.startDate.getMonth(), info.startDate.getDate() + week * 7 - 1) : new Date();
    subIds.forEach(function(k) {
      const s = db.projects.find(function(x) { return normKey_(x.id) === normKey_(k); });
      if (!s) return;
      const si = weeklyInfo_(db, s);
      let row = null;
      if (si.startDate) {
        const sw = Math.max(1, weekForDate_(si.startDate, end));
        try { row = wfxOne_(db, s, weeklyFinance_(db, s, sw)); } catch (e) { row = null; }
      }
      out.subs.push({ id: s.id, name: s.fullName || s.name || s.id, d: row,
        investment: row ? row.investment : (function() { const v = monthlyValue_(db, s.id, 'NILAI_INVESTASI_FS'); return v === null ? null : v; })() });
    });
    return out;
  } catch (e) { return { error: String(e && e.message || e) }; }
}
`;

const GS_PATCHES = [
  {
    file: 'Code',
    find: '    addenda: addendaView_(db, project.id),\n',
    replace: '    addenda: addendaView_(db, project.id),\n' +
      '    financeExt: (function() { try { return weeklyFinExt_(db, project, week); } catch (e) { return { error: String(e && e.message || e) }; } })(),\n',
  },
];

const WFX_CSS = `
#sec-progres>article.panel:first-child{display:flex;flex-direction:column}
#sec-progres>article.panel:first-child>.pb{flex:1 1 auto;display:flex;flex-direction:column}
#sec-progres>article.panel:first-child #fields{flex:1 1 auto;display:flex;flex-direction:column;justify-content:space-around}
.fin.wfx-on .fin-tot{display:none}
.wfx-strip{font-size:12px;line-height:1.5;color:#8a5a00;background:rgba(245,197,71,.16);border:1px solid rgba(245,197,71,.45);border-radius:10px;padding:6px 10px}
.wfx-h{display:flex;justify-content:space-between;align-items:baseline;gap:8px;flex-wrap:wrap;margin:0;font-size:13px;font-weight:700;color:var(--navy)}
.wfx-h span{font-size:11px;font-weight:500;color:var(--muted)}
.fin.wfx-on{justify-content:flex-start;gap:14px;padding:14px 18px 16px}
.wfx-cols{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px 32px;align-items:start}
.wfx-col{display:flex;flex-direction:column;gap:12px;min-width:0}
.wfx-col>.wfx{display:flex;flex-direction:column;gap:10px}
.wfx-g{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
/* Baris per pos mengikuti lebar KOLOM-nya, bukan lebar panel: di bawah 540px bar pindah ke baris kedua.
   Selektor sengaja setara .fin-row supaya aturan ponsel (@container panel) setelahnya tetap menang. */
.wfx-cols>.wfx-col{container:wfxcol/inline-size}
.wfx-col .fin-row .fl{white-space:normal;overflow-wrap:anywhere}
@container wfxcol (max-width:540px){
.fin-row{grid-template-columns:minmax(0,1fr) 78px 98px 52px;gap:6px 10px}
.fin-bar{grid-column:1/-1;grid-row:2}
}
@container panel (max-width:760px){.wfx-cols{grid-template-columns:minmax(0,1fr)}}
.wfx-k{border:1px solid var(--line);border-radius:11px;padding:8px 11px;background:rgba(127,148,170,.06);min-width:0}
.wfx-k small{display:block;font-size:11px;color:var(--muted);font-weight:600}
.wfx-k b{display:block;font-size:17px;line-height:1.3;color:var(--ink);font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wfx-k em{display:block;font-style:normal;font-size:11px;color:var(--muted);line-height:1.35}
.wfx-pos{color:#16875d!important}.wfx-neg{color:#b42318!important}.wfx-warn{color:#b45309!important}
.wfx-sub{width:100%;border-collapse:collapse;font-size:12px;font-variant-numeric:tabular-nums}
.wfx-sub th{font-size:11px;font-weight:600;color:var(--muted);text-align:right;padding:4px 6px;border-bottom:1px solid var(--line)}
.wfx-sub td{padding:6px;border-bottom:1px solid var(--line);text-align:right;color:var(--ink)}
.wfx-sub th:first-child,.wfx-sub td:first-child{text-align:left}
.wfx-sub td small{display:block;font-size:11px;color:var(--muted)}
.wfx-sub tr.tot td{font-weight:700;border-bottom:0}
`;

const WFX_JS = String.raw`
function wfxRender(data){
  const box=document.getElementById('finBox');if(!box)return;
  box.querySelectorAll('.wfx').forEach(function(n){n.remove()});
  box.classList.add('wfx-on');
  const E=function(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})};
  const ok=function(v){return v!=null&&isFinite(v)};
  const nf=function(v,d){return Number(v).toLocaleString('id-ID',{minimumFractionDigits:d,maximumFractionDigits:d})};
  const pc=function(v,d){return ok(v)?nf(v,d==null?2:d)+'%':'—'};
  const rat=function(a,b){return ok(a)&&ok(b)&&b>0?a/b*100:null};
  const card=function(l,v,s,cls){return '<div class="wfx-k"><small>'+E(l)+'</small><b'+(cls?' class="'+cls+'"':'')+'>'+v+'</b>'+(s?'<em>'+s+'</em>':'')+'</div>'};
  const tone=function(v){return !ok(v)?'':v>=0?'wfx-pos':v>=-2?'wfx-warn':'wfx-neg'};
  const el=function(cls,h){const d=document.createElement('div');d.className='wfx '+cls;d.innerHTML=h;return d};
  const F=data.finance||{},X=data.financeExt||{},S=X.self,o=data.overall||{},du=data.duration||{};
  const legacy=Array.prototype.slice.call(box.children);box.innerHTML='';
  const cols=el('wfx-cols',''),L=el('wfx-col',''),R=el('wfx-col','');
  // Garis periode
  const pr=data.period,prT=pr&&typeof pr==='object'?(pr.start&&pr.end?pr.start+' – '+pr.end:''):String(pr||'');
  let strip='Progres fisik: W'+E(data.week)+(prT?' ('+E(prT)+')':'')+' · Keuangan: ';
  strip+=S?'s.d. '+E(S.month)+(F.lag?' (laporan '+E(F.weekMonth)+' belum diinput)':''):'belum ada laporan bulanan';
  box.appendChild(el('wfx-strip',strip));box.appendChild(cols);cols.appendChild(L);cols.appendChild(R);
  // A. Realisasi keuangan (cut-off bulanan)
  if(S){
    const hA=el('wfx-a','<div class="wfx-h">A. Realisasi keuangan<span>cut-off bulanan · sama dengan Monthly Executive</span></div>'+
      '<div class="wfx-g">'+
      card('Nilai investasi',finRp(S.investment),'Kontrak '+finRp(S.contract))+
      card('Realisasi '+(S.monthName||''),finRp(S.monthActual),'RKAP bulan '+finRp(S.monthRkap)+(ok(rat(S.monthActual,S.monthRkap))?' · '+pc(rat(S.monthActual,S.monthRkap),1):''))+
      card('Realisasi '+S.year+' s.d. '+(S.monthName||'').slice(0,3),finRp(S.ytd),'RKAP '+S.year+' '+finRp(S.rkapYear)+(ok(S.achievement)?' · '+pc(S.achievement*100,1):''))+
      card('Total realisasi s.d. '+(S.monthName||'').slice(0,3),finRp(S.total),(ok(S.historical)?'s.d. '+(S.year-1)+' '+finRp(S.historical)+' · ':'')+(ok(S.investmentAchievement)?pc(S.investmentAchievement*100,1)+' investasi':''))+
      '</div><div class="wfx-h" style="margin-top:2px">Realisasi per pos vs FS<span>s.d. '+E(S.month)+'</span></div>');
    L.appendChild(hA);
  }
  legacy.forEach(function(n){L.appendChild(n)});
  // B. Pencapaian progres (minggu terpilih)
  const a=Number(o.actual),p=Number(o.plan),hasAP=o.actual!=null&&o.plan!=null&&isFinite(a)&&isFinite(p);
  const dev=hasAP?a-p:null,spi=hasAP&&p>0?a/p:null;
  let hB='<div class="wfx-h">B. Pencapaian progres<span>minggu terpilih · W'+E(data.week)+'</span></div><div class="wfx-g">'+
    card('Aktual',pc(hasAP?a:null))+card('Rencana',pc(hasAP?p:null))+
    card('Deviasi',ok(dev)?(dev>0?'+':'')+nf(dev,2)+'%':'—','',tone(dev))+
    card('SPI',ok(spi)?nf(spi,2):'—',ok(du.timeUsed)?'Waktu terpakai '+nf(du.timeUsed,1)+'%':'')+'</div>';
  R.appendChild(el('wfx-b',hB));
  // C. Progres vs keuangan (week cut-off bulan keuangan)
  if(S){
    const fis=ok(S.actual)?S.actual*100:null,tp=ok(S.terminPct)?S.terminPct*100:null,gap=ok(fis)&&ok(tp)?fis-tp:null;
    const cut=S.cutWeek>0?'W'+S.cutWeek+(S.cutRange?' ('+S.cutRange+')':''):'—';
    let hC='<div class="wfx-h">C. Progres vs keuangan<span>cut-off '+E(S.monthName||S.month)+' = '+E(cut)+'</span></div><div class="wfx-g">'+
      card('Progres fisik '+(S.cutWeek>0?'W'+S.cutWeek:''),S.pending?'Menunggu':pc(fis),S.pending?'Input mingguan belum sampai W'+S.cutWeek:'Rencana '+pc(ok(S.plan)?S.plan*100:null)+(ok(S.spi)?' · SPI '+nf(S.spi,2):''))+
      card('Termin terbayar',pc(tp),finRp(S.termin)+' dari kontrak')+
      card('Selisih fisik − termin',ok(gap)?(gap>0?'+':'')+nf(gap,1)+' poin':'—',ok(gap)?(gap>=0?'Termin di bawah progres fisik':'Termin mendahului progres fisik'):'',tone(gap))+
      card('CPI',ok(S.cpi)?nf(S.cpi,2):'—',ok(S.cpi)?'per '+E(S.month)+(S.cutWeek>0?' (W'+S.cutWeek+')':''):E(S.cpiReason||'Belum tersedia'))+'</div>';
    R.appendChild(el('wfx-c',hC));
  }
  // Sub-proyek
  const subs=Array.isArray(X.subs)?X.subs:[];
  if(subs.length){
    let tot=0,anyT=false,inv=(S&&ok(S.investment))?S.investment:(ok(F.investment)?F.investment:0);
    let h='<div class="wfx-h">Sub-proyek<span>keuangan s.d. bulan laporan masing-masing</span></div><table class="wfx-sub"><thead><tr><th>Sub-proyek</th><th>Total real.</th><th>% invest.</th><th>Fisik (cut-off)</th><th>Termin</th></tr></thead><tbody>';
    const row=function(name,d,note){return '<tr><td>'+E(name)+(note?'<small>'+note+'</small>':'')+'</td><td>'+(d?finRp(d.total):'—')+'</td><td>'+(d&&ok(d.investmentAchievement)?pc(d.investmentAchievement*100,1):'—')+'</td><td>'+(d&&ok(d.actual)&&!d.pending?pc(d.actual*100):'—')+'</td><td>'+(d&&ok(d.terminPct)?pc(d.terminPct*100,1):'—')+'</td></tr>'};
    h+=row((data.project||'Proyek induk')+' (utama)',S,S?'s.d. '+E(S.month)+(S.cutWeek>0?' · cut-off W'+S.cutWeek:''):'belum ada laporan keuangan');
    if(S&&ok(S.total)){tot+=S.total;anyT=true}
    subs.forEach(function(s){const d=s.d;if(d&&ok(d.total)){tot+=d.total;anyT=true}if(ok(s.investment))inv+=s.investment;
      h+=row(s.name,d,d?'s.d. '+E(d.month)+(d.cutWeek>0?' · cut-off W'+d.cutWeek:'')+(ok(d.cpi)?' · CPI '+nf(d.cpi,2):''):'belum ada laporan keuangan')});
    h+='<tr class="tot"><td>Total induk</td><td>'+(anyT?finRp(tot):'—')+'</td><td>'+(anyT&&inv>0?pc(tot/inv*100,1):'—')+'</td><td></td><td></td></tr></tbody></table>';
    box.appendChild(el('wfx-s',h));
  }
}
`;

const HTML_PATCHES = [
  {
    file: 'Dashboard',
    find: '.fin-empty{padding:14px 18px;font-size:13px;color:var(--muted)}',
    replace: '.fin-empty{padding:14px 18px;font-size:13px;color:var(--muted)}' + WFX_CSS,
  },
  // Kartu keuangan dipindah dari panel kiri ke section sendiri (lebar penuh) di bawah Progres & Kurva S.
  {
    file: 'Dashboard',
    find: '        <div class="ph ph-sub"><span class="pi"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="6" width="19" height="13" rx="2.5"/><path d="M16 12.5h2.5M2.5 10h19M6 6V4.5h12V6"/></svg></span><h3>Realisasi keuangan <span class="wk" id="finMonth"></span></h3><span class="hint" id="finHint"></span></div>\n        <div id="finBox" class="fin"><div class="fin-empty">Memuat realisasi keuangan…</div></div>\n',
    replace: '',
  },
  {
    file: 'Dashboard',
    // Setelah pres-proj menata ulang: urutan Progres & Kurva S → (sec-keu) → Highlight.
    find: '    <section id="sec-hl" class="anchor">\n',
    replace: '' +
      '    <section id="sec-keu" class="grid anchor">\n' +
      '      <article class="panel">\n' +
      '        <div class="ph"><span class="pi"><i class="ic" data-ic="cash"></i></span><h3>Keuangan &amp; pencapaian proyek <span class="wk" id="finMonth"></span></h3><span class="hint" id="finHint"></span></div>\n' +
      '        <div id="finBox" class="fin"><div class="fin-empty">Memuat realisasi keuangan…</div></div>\n' +
      '      </article>\n' +
      '    </section>\n\n    <section id="sec-hl" class="anchor">\n',
  },
  {
    file: 'Dashboard',
    find: '<button type="button" class="nav sub" data-target="sec-progres" title="Progres dan kurva S"><i class="ic" data-ic="chart"></i><span>Progres dan kurva S</span></button>',
    replace: '<button type="button" class="nav sub" data-target="sec-progres" title="Progres dan kurva S"><i class="ic" data-ic="chart"></i><span>Progres dan kurva S</span></button>\n' +
      '    <button type="button" class="nav sub" data-target="sec-keu" title="Keuangan dan pencapaian"><i class="ic" data-ic="cash"></i><span>Keuangan dan pencapaian</span></button>',
  },
  {
    file: 'Dashboard',
    find: "fin=a0.querySelector(':scope>#finBox');",
    replace: "fin=document.getElementById('finBox');",
  },
  {
    file: 'Dashboard',
    find: "nodes:[subs[1],fin]",
    replace: "nodes:[document.querySelector('#sec-keu .ph'),fin]",
  },
  {
    file: 'Dashboard',
    find: 'try{renderFin(data.finance)}catch(e){}',
    replace: 'try{renderFin(data.finance)}catch(e){}try{wfxRender(data)}catch(e){console.warn(\'wfxRender\',e)}',
  },
  {
    file: 'Dashboard',
    find: 'function renderFin(F){',
    replace: WFX_JS + 'function renderFin(F){',
  },
  {
    file: 'Dashboard',
    find: "S.push({title:'Realisasi keuangan',wrap:'panel'",
    replace: "S.push({title:'Keuangan & pencapaian proyek',wrap:'panel'",
  },
];

module.exports = { WFX_GS, GS_PATCHES, HTML_PATCHES };
