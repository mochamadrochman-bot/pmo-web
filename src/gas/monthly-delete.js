'use strict';

/**
 * Input Progress Bulanan · hapus laporan salah bulan + pengaman bulan berjalan (8 Des 2026).
 *
 * Kasus: laporan November Pabrik Pupuk Fosfat tersimpan di Desember 2026, karena bulan berjalan sudah terbuka
 * sejak tanggal 1 bulan itu sendiri dan belum ada cara menghapus laporan.
 *
 * Pengaman: laporan bulan m baru dibuka tanggal 1 bulan berikutnya (Desember 2026 → 1 Januari 2027).
 *   Diperiksa di server (getMonthlyFormData & submitMonthlyReport), berlaku untuk semua akun termasuk Admin.
 *   Bulan yang belum dibuka tetapi TERLANJUR terisi tetap tampil, hanya bisa dilihat dan dihapus.
 *   Lonceng "Input progress bulanan … belum diisi" ikut aturan ini (tidak menagih bulan yang belum dibuka).
 *   reportMonths_ sengaja tidak diubah karena juga dipakai Document Control.
 *
 * Hapus (deleteMonthlyReport), hak akses sama dengan menyimpan (ADMIN, INPUT/PIC proyeknya; DITUTUP ditolak):
 *   dikosongkan : Plant/IDC/PM cost, link laporan (entri LAPORAN di Document Control dinonaktifkan),
 *                 status & keterangan milestone, rincian valas + Biaya lain (tabel cost_fx, lewat routes/gas.js).
 *   tetap       : RKAP, rencana milestone, progres mingguan, file di Drive, laporan bulan lain.
 *   Milestone dipakai bersama dua laporan ("bulan laporan" dan "target bulan depan" dari laporan sebelumnya):
 *     bulan m dikosongkan hanya bila laporan bulan sebelumnya belum ada;
 *     bulan m+1 dikosongkan hanya bila laporan m+1 belum ada.
 *   Isi sebelum dihapus disimpan di audit_log (action monthly_delete) supaya bisa dilihat lagi.
 * Prefiks CSS: mdl-.
 */

const MDEL_GS = String.raw`
/** Laporan bulan m dibuka mulai tanggal 1 bulan berikutnya. */
function monthlyOpen_(m) {
  const now = new Date();
  return m.year * 12 + m.month < now.getFullYear() * 12 + now.getMonth();
}
function monthlyOpenDate_(m) { return formatDateId_(new Date(m.year, m.month + 1, 1)); }
/** Ada isian laporan bulan m, termasuk rincian valas / Biaya lain di cost_fx. */
function monthlyFilled_(db, p, m) {
  const c = ((fxSnap_().costs || {})[p.id] || {})[monthKey_(m)];
  return monthHasReport_(db, p, m) || !!(c && Object.keys(c).length);
}
/** Keterangan bulan terdekat yang belum dibuka (bulan berjalan, atau bulan laporan pertama proyek). */
function monthlyNextOpen_(db, p) {
  const sk = projectReportStartKey_(db, p);
  const m = db.monthly.months.find(function(x) { return !monthlyOpen_(x) && (sk === null || x.year * 12 + x.month >= sk); });
  return m ? { label: m.label, date: monthlyOpenDate_(m) } : null;
}

/** Hapus isian laporan satu bulan. Rincian cost_fx dihapus routes/gas.js setelah fungsi ini berhasil. */
function deleteMonthlyReport(token, payload) {
  const user = requireInputUser_(token);
  payload = payload || {};
  const lock = pmoLock_('DOC', 'DATA');
  lock.waitLock(30000);
  try {
    DB_CACHE_ = null;
    const db = loadDb_();
    const p = monthlyProject_(db, user, payload.projectId);
    const M = db.monthly;
    const m = M.months.find(function(x) { return monthKey_(x) === payload.month; });
    if (!m) throw new Error('Bulan laporan tidak valid untuk proyek ini.');
    if (!monthlyFilled_(db, p, m)) throw new Error('Laporan ' + m.label + ' untuk ' + p.name + ' belum ada atau sudah dihapus. Muat ulang halaman.');
    const rows = rowsOfProject_(M, p.id);
    const idx = M.months.indexOf(m), prev = idx > 0 ? M.months[idx - 1] : null, next = M.months[idx + 1] || null;
    const before = { costs: {}, reportUrl: monthLink_(db, p.id, 'LINK_LAPORAN_MONTHLY', m) || '', milestones: [] };
    const clear = function(item, mm) { if (rows[item]) M.sheet.getRange(rows[item], mm.col + 1).setValue(''); };

    const clearMs = [];
    if (!prev || !monthlyFilled_(db, p, prev)) clearMs.push(m);
    if (next && !monthlyFilled_(db, p, next)) clearMs.push(next);
    clearMs.forEach(function(mm) {
      before.milestones.push({ month: monthKey_(mm), status: monthText_(db, p.id, 'PROGRESS_MILESTONE_MONTHLY', mm), note: monthText_(db, p.id, 'KETERANGAN_MILESTONE_MONTHLY', mm) });
    });
    MONTHLY_CONFIG.COSTS.forEach(function(c) { before.costs[c[1]] = cellNumber_(M, p.id, c[0], m.col); });

    const table = reportLinkTable_(), ov = {};
    ov[monthKey_(m)] = { url: '' };
    reportLinkProject_(db, p, user, table, ov);
    clear('LINK_LAPORAN_MONTHLY', m);
    MONTHLY_CONFIG.COSTS.forEach(function(c) { clear(c[0], m); });
    clearMs.forEach(function(mm) { clear('PROGRESS_MILESTONE_MONTHLY', mm); clear('KETERANGAN_MILESTONE_MONTHLY', mm); });
    SpreadsheetApp.flush();
    monthlyLog_(db.ss, user, p, m, 'HAPUS LAPORAN BULANAN');
    dataChanged_();
    return { success: true, projectId: p.id, project: p.name, month: m.label, monthKey: monthKey_(m), before: before };
  } finally {
    DB_CACHE_ = null;
    lock.releaseLock();
  }
}
`;

const GS_PATCHES = [
  {
    file: 'MonthlyApi',
    find: "  const months = reportMonths_(db, p);\n  if (!months.length) throw new Error('Belum ada kolom bulan yang sesuai dengan periode proyek ' + p.name + '.');\n" +
      "  const last = lastReportedMonth_(db, p);\n  let m = months.find(function(x) { return monthKey_(x) === monthKey; });\n  if (!m) {\n" +
      "    const li = last ? months.indexOf(last) : -1;\n    m = months[Math.min(months.length - 1, li + 1)] || months[months.length - 1];\n  }\n",
    replace: "  const months = reportMonths_(db, p).filter(function(x) { return monthlyOpen_(x) || monthlyFilled_(db, p, x); });\n" +
      "  const nextOpen = monthlyNextOpen_(db, p);\n" +
      "  if (!months.length) throw new Error(nextOpen ? 'Belum ada laporan bulanan yang bisa diisi untuk ' + p.name + '. Laporan ' + nextOpen.label + ' dibuka mulai ' + nextOpen.date + '.' : 'Belum ada kolom bulan yang sesuai dengan periode proyek ' + p.name + '.');\n" +
      "  let m = months.find(function(x) { return monthKey_(x) === monthKey; });\n  if (!m) {\n" +
      "    const openM = months.filter(monthlyOpen_), pool = openM.length ? openM : months;\n" +
      "    let li = -1; pool.forEach(function(x, i) { if (monthHasReport_(db, p, x)) li = i; });\n" +
      "    m = pool[Math.min(pool.length - 1, li + 1)];\n  }\n",
  },
  {
    file: 'MonthlyApi',
    find: 'filled: monthHasReport_(db, p, x) }; }).reverse(),\n    existing: monthHasReport_(db, p, m),',
    replace: 'filled: monthlyFilled_(db, p, x), locked: !monthlyOpen_(x) }; }).reverse(),\n    existing: monthlyFilled_(db, p, m),\n' +
      "    locked: !monthlyOpen_(m), openDate: monthlyOpenDate_(m), nextOpen: nextOpen,",
  },
  {
    file: 'MonthlyApi',
    find: "    if (!m) throw new Error('Bulan laporan tidak valid untuk proyek ini.');\n",
    replace: "    if (!m) throw new Error('Bulan laporan tidak valid untuk proyek ini.');\n" +
      "    if (!monthlyOpen_(m)) throw new Error('Laporan ' + m.label + ' baru bisa diisi mulai ' + monthlyOpenDate_(m) + '. Periksa kembali bulan laporan yang dipilih.');\n",
  },
  {
    // Lonceng: jangan menagih bulan berjalan yang formnya belum dibuka.
    file: 'Code',
    find: 'return k <= tk && k >= tk - 3; }).forEach(function(m) {',
    replace: 'return k < tk && k >= tk - 3; }).forEach(function(m) {',
  },
];

const CSS = `<style id="pmoMdlCss">
.btn.mdl-del{color:var(--bad);border-color:var(--bad-line)}
.btn.mdl-del:hover{background:var(--bad-bg)}
.btn.mdl-go{background:#b3261e;border-color:#b3261e;color:#fff}
.btn.mdl-go:hover{background:#8f1d17}
.mdl-keep{margin:12px 0 0;font-size:13px;line-height:1.55;color:var(--muted)}
.mdl-ok{margin-top:16px;padding:11px 14px;background:var(--ok-bg);border:1px solid var(--ok-line);border-radius:10px;color:var(--ok);font-size:13px}
#form.mdl-lock #sec-cost,#form.mdl-lock #sec-ms,#form.mdl-lock #sec-doc,#form.mdl-lock #sec-rkap{opacity:.7}
/* Ponsel: menu bawah (.pmn-dock, ±78px) sebelumnya menutupi bilah Simpan / Hapus. Dipasang hanya selama dock tampil. */
html.mdl-dock .actionbar{bottom:var(--mdl-dock,78px)}
html.mdl-dock .content{padding-bottom:calc(150px + var(--mdl-dock,78px))}
html.mdl-dock body:has(.actionbar:not([hidden])) .aic-fab{bottom:calc(116px + var(--mdl-dock,78px))!important}
@media (max-width:560px){.actionbar{flex-wrap:wrap;gap:10px}.actionbar .meter{flex:1 1 100%}.actionbar .btn{flex:1;justify-content:center}}
</style>`;

const MODAL = `<div class="modal" id="delModal" hidden role="alertdialog" aria-modal="true" aria-labelledby="delTitle" aria-describedby="delKeep">
  <div class="dialog">
    <div class="dh"><h3 id="delTitle"></h3><p>Isian berikut akan dihapus dari dashboard.</p></div>
    <div class="db"><table class="sum" id="delTable"></table>
      <p class="mdl-keep" id="delKeep">Rincian mata uang dan status milestone dari laporan ini ikut dihapus. Status milestone yang juga menjadi target di laporan bulan sebelumnya dipertahankan. RKAP, rencana milestone, progres mingguan, laporan bulan lain, dan file di Drive tidak berubah.</p></div>
    <div class="df"><button type="button" class="btn" id="delCancel">Batal</button><button type="button" class="btn mdl-go" id="delGo">Hapus laporan</button></div>
  </div>
</div>
`;

const JS = String.raw`
<script>
(function(){
  if(window.__pmoMdl)return;window.__pmoMdl=true;
  var flash='';
  function g(id){return document.getElementById(id)}
  function closeDel(){if(busy)return;g('delModal').hidden=true;if(!g('delBtn').hidden)g('delBtn').focus()}
  function openDel(){
    if(!data||busy||!data.existing)return;
    var c=data.costs||{},o=data.costFx&&data.costFx.other,rows=[['Plant cost',rp(c.plant)],['IDC',rp(c.idc)],['PM cost',rp(c.pm)]];
    if(o&&o.now!=null)rows.push([o.name||'Biaya lain',rp(o.now)]);
    rows.push(['Link laporan',data.reportUrl?'Ada, dilepas dari Document Control':'Tidak ada']);
    g('delTitle').textContent='Hapus laporan '+data.month.label+' · '+data.project.name+'?';
    g('delTable').innerHTML=rows.map(function(r){return '<tr><td>'+esc(r[0])+'</td><td>'+esc(r[1])+'</td></tr>'}).join('');
    g('delModal').hidden=false;g('delCancel').focus();
  }
  function goDel(){
    if(busy||!data)return;busy=true;var b=g('delGo');b.disabled=g('delCancel').disabled=true;b.textContent='Menghapus…';
    var reset=function(){busy=false;b.disabled=g('delCancel').disabled=false;b.textContent='Hapus laporan';g('delModal').hidden=true};
    run('deleteMonthlyReport',[token,{projectId:data.project.id,month:data.month.key}],function(r){
      reset();dirty=false;flash='Laporan '+r.month+' · '+r.project+' sudah dihapus.';loadForm(r.projectId,'');
    },reset);
  }
  g('delBtn').addEventListener('click',openDel);
  g('delCancel').addEventListener('click',closeDel);
  g('delGo').addEventListener('click',goDel);
  g('delModal').addEventListener('click',function(e){if(e.target===this)closeDel()});
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!g('delModal').hidden)closeDel()});
  function dock(){var d=document.querySelector('.pmn-dock'),r=d&&getComputedStyle(d).display!=='none'?d.getBoundingClientRect():null,on=!!(r&&r.height>0),h=document.documentElement;
    h.classList.toggle('mdl-dock',on);if(on)h.style.setProperty('--mdl-dock',Math.round(r.height)+'px')}
  window.addEventListener('resize',dock);window.addEventListener('load',dock);
  var _load=loadForm;loadForm=function(){if(!busy)g('delDone').hidden=true;return _load.apply(this,arguments)};
  var _err=showError;showError=function(){if(flash){g('delDone').textContent=flash;g('delDone').hidden=false;flash=''}return _err.apply(this,arguments)};
  var _render=render;render=function(d){
    _render.apply(this,arguments);
    var lock=!!d.locked;
    dock();
    g('delBtn').hidden=!d.existing;g('submitBtn').hidden=lock;
    g('form').classList.toggle('mdl-lock',lock);
    ['sec-cost','sec-ms','sec-doc','sec-rkap'].forEach(function(id){g(id).inert=lock});
    var n=g('lockNote');n.hidden=!lock;
    n.textContent=lock?'Laporan '+d.month.label+' baru dibuka mulai '+d.openDate+'. Isian yang terlanjur tersimpan ini hanya bisa dilihat atau dihapus. Bila salah bulan, hapus laporan ini lalu isi di bulan yang benar.':'';
    if(lock){g('modeBadge').textContent='Belum waktunya diisi';g('meterText').textContent='Laporan '+d.month.label+' dibuka mulai '+d.openDate;g('meterBar').style.width='0%'}
    g('monthRule').textContent=!lock&&d.nextOpen?' Laporan '+d.nextOpen.label+' dibuka mulai '+d.nextOpen.date+'.':'';
    g('delDone').hidden=!flash;g('delDone').textContent=flash;flash='';
  };
})();
</script>
`;

const HTML_PATCHES = [
  { file: 'MonthlyReport', find: '    <button type="button" class="btn primary" id="submitBtn"', replace: '    <button type="button" class="btn mdl-del" id="delBtn" hidden>Hapus laporan</button>\n    <button type="button" class="btn primary" id="submitBtn"' },
  { file: 'MonthlyReport', find: '    <div id="error" class="error" hidden></div>', replace: '    <div id="delDone" class="mdl-ok" role="status" hidden></div>\n    <div id="lockNote" class="notice" hidden></div>\n    <div id="error" class="error" hidden></div>' },
  { file: 'MonthlyReport', find: '<p>Pilih proyek dan bulan laporan.</p>', replace: '<p>Pilih proyek dan bulan laporan.<span id="monthRule"></span></p>' },
  { file: 'MonthlyReport', find: "(m.filled?' · sudah diisi':' · belum')", replace: "(m.locked?' · terkunci':m.filled?' · sudah diisi':' · belum')" },
  // Form pertama gagal dimuat (mis. proyek yang laporannya belum dibuka): pilihan proyek tetap bisa diganti.
  { file: 'MonthlyReport', find: 'guardSwitch(this,data.project.id,', replace: "guardSwitch(this,data?data.project.id:''," },
  { file: 'MonthlyReport', find: 'guardSwitch(this,data.month.key,', replace: "guardSwitch(this,data?data.month.key:''," },
  { file: 'MonthlyReport', find: '<div class="modal" id="confirmModal"', replace: MODAL + '<div class="modal" id="confirmModal"' },
  { file: 'MonthlyReport', find: '</head>', replace: CSS + '\n</head>' },
  { file: 'MonthlyReport', find: '</body>', replace: JS + '</body>' },
];

module.exports = { MDEL_GS, GS_PATCHES, HTML_PATCHES };
