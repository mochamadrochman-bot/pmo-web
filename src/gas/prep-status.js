'use strict';

/**
 * Proyek Persiapan · Tahap 4 Fondasi status Persiapan (9 Des 2026).
 * Konsep: claude/konsep-proyek-persiapan.md §7–§8; rencana: claude/tahapan-proyek-persiapan.md.
 *
 * Status proyek di DATA BULANAN (STATUS_PROYEK): PERSIAPAN → BERJALAN → SELESAI → DITUTUP.
 *
 * Server (kode lama, lewat GS_PATCHES + PREP_STATUS_GS):
 *   - projectLifecycle_ mengenal PERSIAPAN (label "Persiapan").
 *   - Input Mingguan dan Input Bulanan menolak proyek Persiapan (daftar + simpan), dengan pesan yang mengarah ke Proyek Persiapan.
 *   - Monthly Executive Review: proyek Persiapan tidak ikut dihitung (bukan berjalan, bukan selesai) dan tidak dianggap wajib lapor;
 *     daftarnya dikirim terpisah sebagai prepProjects.
 *   - saveProjectStatus: Admin boleh mengubah Berjalan → Persiapan hanya bila belum ada realisasi mingguan dan laporan bulanan.
 *     Persiapan → Berjalan hanya lewat konfirmasi Effective Date (form setup, Admin).
 *   - saveProjectSetup: payload.prep = proyek baru (atau proyek Persiapan) dengan isian minimal: nama, kode, tim, kelompok, kontraktor.
 *     payload.activate = { edDate } = konfirmasi Effective Date: tanggal mulai = ED aktual, simpan setup lengkap, lalu status Berjalan.
 *
 * Halaman (HTML_PATCHES):
 *   - Tambah/Edit Proyek: pilihan tahap "Sudah efektif / Persiapan", form ringkas Persiapan, status Persiapan, konfirmasi ED (?efektif=).
 *   - Pesan akun PIC (Input/Bulanan) khusus Persiapan; Weekly: proyek Persiapan tetap di daftar dengan label; Executive: baris terpisah.
 */

// ------------------------------------------------------------------ server: patch kode lama
const GS_PATCHES = [
  {
    file: 'LifecycleApi',
    find: "stage: raw === 'DITUTUP' ? 'DITUTUP' : raw === 'SELESAI' ? 'SELESAI' : 'BERJALAN',",
    replace: "stage: raw === 'DITUTUP' ? 'DITUTUP' : raw === 'SELESAI' ? 'SELESAI' : raw === 'PERSIAPAN' ? 'PERSIAPAN' : 'BERJALAN',",
  },
  {
    file: 'LifecycleApi',
    find: "stageLabel: L.stage === 'DITUTUP' ? 'Ditutup' : L.stage === 'SELESAI' ? 'Selesai' : 'Berjalan',",
    replace: "stageLabel: L.stage === 'DITUTUP' ? 'Ditutup' : L.stage === 'SELESAI' ? 'Selesai' : L.stage === 'PERSIAPAN' ? 'Persiapan' : 'Berjalan',",
  },
  // Input Mingguan: daftar proyek (sesudah patch input-revisi) dan gerbang simpan.
  {
    file: 'InputApi',
    find: "projectReady_(db, p).ready && projectLifecycle_(db, p).stage !== 'DITUTUP'; })",
    replace: "projectReady_(db, p).ready && ['DITUTUP', 'PERSIAPAN'].indexOf(projectLifecycle_(db, p).stage) < 0; })",
  },
  {
    file: 'InputApi',
    find: "  const stage = projectLifecycle_(db, p).stage;\n",
    replace: "  const stage = projectLifecycle_(db, p).stage;\n" +
      "  if (stage === 'PERSIAPAN') throw new Error('Proyek ' + p.name + ' masih tahap Persiapan. Input mingguan dibuka setelah Effective Date dikonfirmasi di menu Proyek Persiapan.');\n",
  },
  // Input Bulanan: daftar proyek dan gerbang simpan.
  {
    file: 'MonthlyApi',
    find: "      projectLifecycle_(db, p).stage !== 'DITUTUP';\n  }).map(function(p) {",
    replace: "      ['DITUTUP', 'PERSIAPAN'].indexOf(projectLifecycle_(db, p).stage) < 0;\n  }).map(function(p) {",
  },
  {
    file: 'MonthlyApi',
    find: "  if (projectLifecycle_(db, p).stage === 'DITUTUP') throw new Error('Proyek ' + p.name + ' sudah ditutup. Laporan bulanan tidak bisa diubah.');",
    replace: "  if (projectLifecycle_(db, p).stage === 'DITUTUP') throw new Error('Proyek ' + p.name + ' sudah ditutup. Laporan bulanan tidak bisa diubah.');\n" +
      "  if (projectLifecycle_(db, p).stage === 'PERSIAPAN') throw new Error('Proyek ' + p.name + ' masih tahap Persiapan. Input progress bulanan dibuka setelah Effective Date dikonfirmasi.');",
  },
  // Executive: proyek Persiapan tidak dihitung (bukan berjalan, bukan selesai).
  {
    file: 'Code',
    find: "  const projects = db.projects.filter(function(p) { return userCanAccess_(user, p); });\n  if (!projects.length) throw new Error('Proyek untuk akun ini tidak ditemukan pada database.');",
    replace: "  const projects = db.projects.filter(function(p) { return userCanAccess_(user, p) && projectLifecycle_(db, p).stage !== 'PERSIAPAN'; });\n  if (!projects.length) throw new Error('Proyek untuk akun ini tidak ditemukan pada database.');",
  },
  // Proyek Persiapan tidak wajib lapor bulanan (Executive, status periode, pengingat).
  {
    file: 'Code',
    find: "    const end = life.finishDate || life.closeDate;\n    if (life.stage !== 'BERJALAN' && end && end < first) ok = false;",
    replace: "    const end = life.finishDate || life.closeDate;\n    if (life.stage === 'PERSIAPAN') ok = false;\n    if (life.stage !== 'BERJALAN' && end && end < first) ok = false;",
  },
  {
    file: 'Code',
    find: "    const life = projectLifecycle_(db, p);\n    const end = life.finishDate || life.closeDate;\n    return !(life.stage !== 'BERJALAN' && end && end < first);",
    replace: "    const life = projectLifecycle_(db, p);\n    if (life.stage === 'PERSIAPAN') return false;\n    const end = life.finishDate || life.closeDate;\n    return !(life.stage !== 'BERJALAN' && end && end < first);",
  },
];

// ------------------------------------------------------------------ server: fungsi tambahan
const PREP_STATUS_GS = String.raw`
/** Tulis STATUS_PROYEK satu proyek (PERSIAPAN / BERJALAN), mengikuti cara saveProjectStatus. */
function prepWriteStage_(id, stage, user, note) {
  const lock = pmoLock_('DATA');
  lock.waitLock(30000);
  try {
    DB_CACHE_ = null;
    let db = loadDb_();
    let p = lifecycleProject_(db, id);
    db = ensureLifecycleItems_(db, p);
    p = lifecycleProject_(db, p.id);
    const M = db.monthly;
    const r = itemRow_(M, p.id, 'STATUS_PROYEK');
    if (r < 0) throw new Error('Baris STATUS_PROYEK untuk ' + p.id + ' tidak ditemukan di ' + DB_SHEETS.MONTHLY + '.');
    M.sheet.getRange(r + 1, M.valueCol + 1).setValue(stage);
    SpreadsheetApp.flush();
    logProjectSetup_(db.ss, user, p.id, p.fullName, 'STATUS PROYEK: ' + stage + (note ? ' · ' + note : ''));
    DB_CACHE_ = null;
    db = loadDb_();
    p = lifecycleProject_(db, p.id);
    dataChanged_();
    return { db: db, p: p };
  } finally {
    DB_CACHE_ = null;
    lock.releaseLock();
  }
}

/** Sudah ada laporan bulanan (realisasi biaya) di salah satu bulan? */
function prepHasMonthly_(db, p) {
  return db.monthly.months.some(function(m) { return monthHasReport_(db, p, m); });
}

var __prepStatusOrig = saveProjectStatus;
saveProjectStatus = function(token, payload) {
  payload = payload || {};
  const stage = String(payload.stage || '').toUpperCase();
  const user = requireAdminUser_(token);
  DB_CACHE_ = null;
  const db = loadDb_();
  const p = lifecycleProject_(db, payload.id);
  const cur = projectLifecycle_(db, p).stage;
  if (stage === 'PERSIAPAN') {
    if (cur === 'PERSIAPAN') return { success: true, id: p.id, name: p.name, lifecycle: lifecycleView_(db, p) };
    if (cur !== 'BERJALAN') throw new Error('Hanya proyek berstatus Berjalan yang bisa dikembalikan ke tahap Persiapan.');
    const info = weeklyInfo_(db, p);
    if (info.latestWeek > 0) throw new Error('Proyek ' + p.name + ' sudah punya realisasi mingguan sampai WEEK ' + info.latestWeek + ', jadi tidak bisa dikembalikan ke tahap Persiapan.');
    if (prepHasMonthly_(db, p)) throw new Error('Proyek ' + p.name + ' sudah punya laporan bulanan (realisasi biaya), jadi tidak bisa dikembalikan ke tahap Persiapan.');
    const w = prepWriteStage_(p.id, 'PERSIAPAN', user, '');
    return { success: true, id: w.p.id, name: w.p.name, lifecycle: lifecycleView_(w.db, w.p) };
  }
  if (cur === 'PERSIAPAN') throw new Error('Proyek ' + p.name + ' masih tahap Persiapan. Status menjadi Berjalan lewat konfirmasi Effective Date (menu Proyek Persiapan), bukan dari form status.');
  return __prepStatusOrig(token, payload);
};

/** Proyek baru tahap Persiapan, atau ubah identitas proyek Persiapan: isian minimal (konsep §7). */
function prepSaveIdentity_(token, payload) {
  const user = requireProjectEditor_(token);
  const lock = pmoLock_('EPCENG', 'DATA');
  lock.waitLock(30000);
  let id, fullName, mode;
  try {
    DB_CACHE_ = null;
    let db = loadDb_();
    mode = payload.mode === 'edit' ? 'edit' : 'new';
    id = normKey_(payload.id);
    const existing = db.allProjects.find(function(x) { return x.id === id; });
    if (!PROJECT_CONFIG.ID_PATTERN.test(id)) throw new Error('Kode proyek harus diawali huruf dan hanya berisi huruf, angka, atau garis bawah (contoh: GUDANG_B).');
    if (mode === 'new' && existing) throw new Error('Kode proyek ' + id + ' sudah dipakai. Pilih proyek tersebut untuk diedit, atau gunakan kode lain.');
    if (mode === 'edit' && !existing) throw new Error('Proyek ' + id + ' tidak ditemukan.');
    if (String(user.role || '').toUpperCase() !== 'ADMIN' && mode !== 'edit') {
      const own = normKey_(user.projectId || '');
      if (!own || own === 'ALL' || own !== id) throw new Error('Tim proyek hanya dapat membuat proyek dengan kode sesuai PROYEK_ID akun' + (own && own !== 'ALL' ? ' (' + own + ')' : '') + '. Proyek lain ditambahkan oleh ADMIN.');
    }
    if (mode === 'edit') {
      if (!userCanOperateProject_(user, existing)) throw new Error('Anda hanya dapat mengedit proyek sesuai PROYEK_ID akun.');
      if (projectLifecycle_(db, existing).stage !== 'PERSIAPAN') throw new Error('Proyek ' + existing.name + ' sudah efektif. Gunakan form setup lengkap.');
    }
    const name = String(payload.name || '').trim().toUpperCase();
    if (name.length < 3) throw new Error('Nama proyek wajib diisi.');
    fullName = /^PROYEK\b/.test(name) || /^PABRIK\b/.test(name) ? name : 'PROYEK ' + name;
    const team = normKey_(payload.team);
    if (!team) throw new Error('Tim proyek wajib diisi.');
    const contractor = cleanText_(payload.contractor);
    if (!contractor) throw new Error('Kontraktor wajib diisi untuk proyek tahap Persiapan.');
    if (mode === 'new' && !parseIsoDate_(payload.targetEd)) throw new Error('Target Effective Date wajib diisi.');
    const banner = String(payload.bannerUrl || '').trim();
    if (banner && !/^https:\/\//i.test(banner)) throw new Error('Link banner harus diawali https://');

    const M = db.monthly, W = db.weekly;
    const mRows = ensureProjectBlock_(M, id, team, fullName, templateItems_(M));
    ensureProjectBlock_(W, id, team, fullName, templateItems_(W));
    const setV = function(item, value) { if (mRows[item]) M.sheet.getRange(mRows[item], M.valueCol + 1).setValue(value); };
    setV('KONTRAKTOR', contractor); setV('TUJUAN', cleanText_(payload.purpose)); setV('KAPASITAS', cleanText_(payload.capacity));
    setV('LINK_BANNER', banner);
    SpreadsheetApp.flush();
    logProjectSetup_(db.ss, user, id, fullName, mode === 'new' ? 'TAMBAH PROYEK (PERSIAPAN)' : 'EDIT PROYEK (PERSIAPAN)');
    DB_CACHE_ = null;
  } finally {
    DB_CACHE_ = null;
    lock.releaseLock();
  }
  if (mode === 'new') prepWriteStage_(id, 'PERSIAPAN', user, 'proyek baru');
  DB_CACHE_ = null;
  const db2 = loadDb_();
  const p = db2.allProjects.find(function(x) { return x.id === id; });
  dataChanged_();
  let drive = null;
  const driveRef = String(payload.driveUrl || '').trim();
  if (driveRef) {
    let curD = null; try { curD = engDriveOf_(id); } catch (e) {}
    const same = curD && (driveRef === curD.url || driveRef.indexOf(curD.id) >= 0);
    if (same) drive = { ok: true, name: curD.name, url: curD.url, unchanged: true };
    else { try { const d = engSetDrive_(id, user, driveRef); drive = { ok: true, name: d.name, url: d.url }; } catch (e) { drive = { ok: false, message: e.message }; } }
  }
  return { success: true, mode: mode, id: id, name: p ? p.name : fullName, prep: true, stage: p ? projectLifecycle_(db2, p).stage : 'PERSIAPAN',
    status: p ? projectReady_(db2, p) : { ready: false, missing: [] }, drive: drive, account: (function() { try { return engScriptAccount_(); } catch (e) { return ''; } })() };
}

var __prepSetupOrig = saveProjectSetup;
saveProjectSetup = function(token, payload) {
  payload = payload || {};
  if (payload.prep) return prepSaveIdentity_(token, payload);
  if (payload.activate) {
    // Konfirmasi Effective Date (konsep §7): Admin, proyek Persiapan, tanggal mulai = ED aktual.
    const user = requireAdminUser_(token);
    const ed = parseIsoDate_(payload.activate.edDate);
    if (!ed) throw new Error('Tanggal Effective Date aktual tidak valid.');
    const today = new Date();
    if (ed > new Date(today.getFullYear(), today.getMonth(), today.getDate())) throw new Error('Effective Date aktual tidak boleh di masa depan.');
    DB_CACHE_ = null;
    const db = loadDb_();
    const p = db.allProjects.find(function(x) { return x.id === normKey_(payload.id); });
    if (!p) throw new Error('Proyek tidak ditemukan.');
    if (projectLifecycle_(db, p).stage !== 'PERSIAPAN') throw new Error('Proyek ' + p.name + ' tidak berstatus Persiapan.');
    const start = parseIsoDate_(payload.startDate);
    if (!start || isoDate_(start) !== isoDate_(ed)) throw new Error('Tanggal mulai proyek harus sama dengan Effective Date aktual (' + formatDateId_(ed) + ').');
    const body = Object.assign({}, payload, { mode: 'edit' });
    delete body.activate;
    const r = __prepSetupOrig(token, body);
    const w = prepWriteStage_(p.id, 'BERJALAN', user, 'Effective Date ' + isoDate_(ed));
    return Object.assign({}, r, { activated: { edDate: isoDate_(ed), stage: projectLifecycle_(w.db, w.p).stage }, status: projectReady_(w.db, w.p) });
  }
  return __prepSetupOrig(token, payload);
};

/** Executive: proyek Persiapan yang dapat diakses, sebagai baris terpisah (tidak dihitung). */
var __prepExecOrig = getExecutiveDashboardData;
getExecutiveDashboardData = function(token, requestedPeriod) {
  const out = __prepExecOrig(token, requestedPeriod);
  try {
    const user = requireUser_(token);
    const db = loadDb_();
    out.prepProjects = db.allProjects.filter(function(p) {
      return userCanAccess_(user, p) && db.monthly.projects[p.id] && projectLifecycle_(db, p).stage === 'PERSIAPAN';
    }).map(function(p) { return { id: p.id, name: p.name, fullName: p.fullName }; });
  } catch (e) { out.prepProjects = []; }
  return out;
};
`;

// ------------------------------------------------------------------ halaman
const SETUP_JS = String.raw`
/* ===== Proyek Persiapan · Tahap 4: tahap Persiapan di Tambah/Edit Proyek (src/gas/prep-status.js) ===== */
(function(){
  var Q=new URLSearchParams(location.search||'');
  var ACT=/^\d{4}-\d{2}-\d{2}$/.test(Q.get('efektif')||'')?Q.get('efektif'):'';
  var prepMode=false,actMode=false,actDone=false,isPrepCur=false;
  function el(h){var d=document.createElement('div');d.innerHTML=h;return d.firstElementChild}
  function base(){return (typeof appUrl!=='undefined'&&appUrl)||'/app'}
  function prepUrl(id,extra){return base()+'?page=persiapan&project='+encodeURIComponent(id)+(extra||'')}
  var css=document.createElement('style');css.textContent=
    '.pst-stage{display:flex;flex-direction:column;align-items:flex-start;gap:6px;min-width:0}'+
    '.pst-stage .pst-lab{font-size:12px;font-weight:600;color:var(--muted)}.pst-stage .pst-lab em{color:var(--bad,#c0302f);font-style:normal}'+
    '.pst-stage .hint{max-width:860px;line-height:1.45}'+
    '.pst-seg{display:inline-flex;border:1px solid var(--line,#d8e2ec);border-radius:10px;overflow:hidden}'+
    '.pst-seg button{border:0;background:var(--card,#fff);padding:9px 16px;font:inherit;font-size:13.5px;font-weight:600;color:var(--muted,#5b7085);cursor:pointer}'+
    '.pst-seg button+button{border-left:1px solid var(--line,#d8e2ec)}'+
    '.pst-seg button.on{background:var(--pri,#0f5fa8)!important;color:#fff!important}'+
    'html[data-theme=dark] .pst-seg button{background:transparent;color:#c9d6e3}html[data-theme=dark] .pst-seg button.on{background:var(--pri,#1f6db3)!important;color:#fff!important}'+
    '.pst-seg button:disabled{cursor:not-allowed}.pst-seg button:disabled:not(.on){opacity:.55}'+
    '.pst-box{border:1px solid var(--line,#d8e2ec);border-left:4px solid #b7791f;border-radius:12px;padding:12px 14px;background:rgba(183,121,31,.06)}'+
    '.pst-box b{display:block;margin-bottom:4px}.pst-box p{margin:0;font-size:13px;color:var(--muted,#5b7085)}'+
    '.pst-act{border-left-color:#0f5fa8;background:rgba(15,95,168,.06)}'+
    '.badge.b-prep{background:#fff4e0;color:#8a5a12}html[data-theme=dark] .badge.b-prep{background:rgba(214,158,46,.18);color:#f6c66b}'+
    'html[data-theme=dark] .pst-box{background:rgba(214,158,46,.08)}html[data-theme=dark] .pst-act{background:rgba(96,165,250,.08)}';
  document.head.appendChild(css);

  /* ---- isian tambahan di bagian Identitas ---- */
  var secId=document.getElementById('sec-id'),cb=secId&&secId.querySelector('.cb');
  var stageRow=el('<div class="pst-stage" id="pstStageW"><span class="pst-lab">Tahap proyek <em>*</em></span><div class="seg pst-seg" id="pstSeg" role="tablist" aria-label="Tahap proyek"><button type="button" data-v="EFEKTIF" class="on">Sudah efektif</button><button type="button" data-v="PERSIAPAN">Persiapan</button></div><small class="hint" id="pstStageHint">Persiapan: pemenang tender sudah ditetapkan, Effective Date belum. Cukup isi identitas, kontraktor, dan target Effective Date; jadwal dan plan diisi saat Effective Date dikonfirmasi.</small></div>');
  var prepBox=el('<div id="pstPrep" hidden><div class="g g4">'+
    '<label class="f"><span>Target Effective Date <em>*</em></span><input class="inp" type="date" id="pstTarget"></label>'+
    '<label class="f"><span>Pemenang ditetapkan</span><input class="inp" type="date" id="pstWin"></label>'+
    '<label class="f"><span>Tanda tangan kontrak</span><input class="inp" type="date" id="pstSign"></label>'+
    '<label class="f"><span>Rencana awal Effective Date</span><input class="inp" type="date" id="pstPlanEd"></label>'+
    '</div><small class="hint">Tanggal ini menjadi data awal pemantauan di menu Proyek Persiapan.</small></div>');
  var editNote=el('<div class="pst-box" id="pstEditNote" hidden><b>Proyek tahap Persiapan</b><p>Input mingguan dan laporan bulanan dibuka setelah Effective Date dikonfirmasi. Syarat Effective Date dipantau di <a id="pstPrepLink" href="#">Proyek Persiapan</a>.</p></div>');
  var actNote=el('<div class="pst-box pst-act" id="pstActNote" hidden><b id="pstActTitle">Konfirmasi Effective Date</b><p id="pstActText"></p></div>');
  if(cb){cb.insertBefore(stageRow,cb.firstChild);cb.insertBefore(editNote,stageRow);cb.insertBefore(actNote,editNote);cb.appendChild(prepBox)}
  var seg=document.getElementById('pstSeg');
  function segVal(){var b=seg&&seg.querySelector('button.on');return b?b.getAttribute('data-v'):'EFEKTIF'}
  function setSeg(v){if(seg)seg.querySelectorAll('button').forEach(function(b){b.classList.toggle('on',b.getAttribute('data-v')===v)})}
  if(seg)seg.addEventListener('click',function(e){var b=e.target.closest('button');if(!b||b.disabled)return;setSeg(b.getAttribute('data-v'));prepMode=b.getAttribute('data-v')==='PERSIAPAN';applyPrep();try{dirty=true}catch(x){}refresh()});
  ['pstTarget','pstWin','pstSign','pstPlanEd'].forEach(function(id){var x=document.getElementById(id);if(x)x.addEventListener('change',function(){try{dirty=true}catch(e){}refresh()})});

  var HIDE=['sec-cost','sec-tpl','sec-month','sec-week'];
  function applyPrep(){
    HIDE.forEach(function(id){var s=document.getElementById(id);if(s)s.hidden=prepMode});
    var nav=document.querySelectorAll('[onclick*="jump(\'sec-cost\')"],[onclick*="jump(\'sec-tpl\')"],[onclick*="jump(\'sec-month\')"],[onclick*="jump(\'sec-week\')"]');
    nav.forEach(function(n){n.style.display=prepMode?'none':''});
    prepBox.hidden=!(prepMode&&mode==='new');
    var c=document.querySelector('#fContractor');if(c){var lab=c.closest('label');var sp=lab&&lab.querySelector('span');if(sp)sp.innerHTML=prepMode?'Kontraktor <em>*</em>':'Kontraktor'}
    var sb=document.getElementById('submitBtn');if(sb&&!sb.__pstTxt)sb.__pstTxt=sb.innerHTML;
    if(sb)sb.innerHTML=actMode?'Konfirmasi Effective Date':prepMode?(mode==='new'?'Simpan proyek Persiapan':'Simpan identitas'):sb.__pstTxt;
  }

  /* ---- bungkus fungsi halaman (dipasang sebelum init(), jadi tombol yang diikat init() memakai versi ini) ---- */
  var oSetMode=setMode;
  setMode=function(m){
    oSetMode(m);
    if(m==='new'){actMode=false;isPrepCur=false;stageRow.hidden=false;seg.querySelectorAll('button').forEach(function(b){b.disabled=false});
      prepMode=segVal()==='PERSIAPAN';editNote.hidden=true;actNote.hidden=true;applyPrep();refresh()}
  };
  var oFill=fillForm;
  fillForm=function(d){
    oFill(d);
    if(!d){['pstTarget','pstWin','pstSign','pstPlanEd'].forEach(function(id){var x=document.getElementById(id);if(x)x.value=''});return}
    var L=d.lifecycle||{};isPrepCur=L.stage==='PERSIAPAN';
    var adm=!!(ctx&&(ctx.isAdmin!==undefined?ctx.isAdmin:ctx.canCreate));
    actMode=isPrepCur&&!!ACT&&adm&&!actDone;
    prepMode=isPrepCur&&!actMode&&!(d.status&&d.status.ready);
    stageRow.hidden=!isPrepCur;setSeg(isPrepCur?'PERSIAPAN':'EFEKTIF');seg.querySelectorAll('button').forEach(function(b){b.disabled=true});
    var sh=document.getElementById('pstStageHint');if(sh)sh.textContent=isPrepCur?'Tahap berganti ke Berjalan lewat konfirmasi Effective Date.':'';
    editNote.hidden=!isPrepCur||actMode;
    var pl=document.getElementById('pstPrepLink');if(pl)pl.href=prepUrl(d.project.id);
    actNote.hidden=!actMode;
    if(actMode){
      var t=ACT.split('-');var txt=t[2]+'/'+t[1]+'/'+t[0];
      document.getElementById('pstActTitle').textContent='Konfirmasi Effective Date · '+txt;
      document.getElementById('pstActText').textContent='Tanggal mulai proyek diisi '+txt+'. Plan mingguan mengikuti nomor minggu, jadi ikut bergeser. Periksa tanggal selesai, plan bulanan (berbasis bulan kalender), bobot, dan plan mingguan, lalu simpan. Setelah tersimpan status menjadi Berjalan dan input mingguan terbuka.';
      var fs=document.getElementById('fStart');
      if(fs&&fs.value!==ACT){fs.value=ACT;fs.dispatchEvent(new Event('change'))}
      // Week cut-off bulanan lama mengikuti tanggal mulai lama: hitung ulang dari tanggal mulai baru.
      try{months.forEach(function(m){m.week=null});renderMonths()}catch(e){}
      try{dirty=true}catch(e){}
    }
    applyPrep();
    if(prepMode||actMode)refresh();
  };
  var oRefresh=refresh;
  refresh=function(){
    var L=oRefresh.apply(this,arguments);
    if(!prepMode)return L;
    var R=[];var add=function(ok,t){R.push([ok?'ok':'bad',t])};
    var nm=$('fName').value.trim(),id=$('fId').value.trim();
    add(nm.length>=3,'Nama proyek');
    var dup=mode==='new'&&ctx&&ctx.projects.some(function(p){return p.id===id});
    add(/^[A-Z][A-Z0-9_]{1,30}$/.test(id)&&!dup,dup?'Kode '+id+' sudah dipakai':'Kode proyek valid');
    add(!!$('fTeam').value.trim(),'Tim proyek');
    var g=document.getElementById('fGroup'),pr=document.getElementById('fParent');
    if(g&&g.value==='SUB')add(!!(pr&&pr.value),'Proyek induk');
    add(!!$('fContractor').value.trim(),'Kontraktor');
    if(mode==='new')add(!!document.getElementById('pstTarget').value,'Target Effective Date');
    $('checkList').innerHTML=R.map(function(x){return '<li class="'+x[0]+'"><i class="ic" data-ic="'+(x[0]==='ok'?'check':'x')+'"></i><span>'+esc(x[1])+'</span></li>'}).join('');paintIcons($('checkList'));
    var okN=R.filter(function(x){return x[0]!=='bad'}).length;$('meterBar').style.width=Math.round(okN/R.length*100)+'%';
    $('meterText').textContent='Kelengkapan '+okN+'/'+R.length+(R.some(function(x){return x[0]==='bad'})?' · lengkapi yang bertanda merah':' · siap disimpan');
    var W=[['DATA BULANAN','Identitas, kontraktor, status Persiapan'],['DATA MINGGUAN PROYEK','Blok proyek (bobot dan plan diisi saat Effective Date dikonfirmasi)'],['Proyek Persiapan',mode==='new'?'Pemantauan syarat Effective Date dimulai dengan target ini':'Tidak diubah']];
    $('writeSum').innerHTML=W.map(function(r){return '<tr><td>'+esc(r[0])+'</td><td>'+esc(r[1])+'</td></tr>'}).join('');
    return R;
  };
  var oCollect=collect;
  collect=function(){
    var o=oCollect();
    if(actMode)o.activate={edDate:ACT};
    if(!prepMode)return o;
    return {mode:o.mode,id:o.id,name:o.name,team:o.team,contractor:o.contractor,purpose:o.purpose,capacity:o.capacity,bannerUrl:o.bannerUrl,driveUrl:o.driveUrl,
      groupType:o.groupType,parentId:o.parentId,prep:true,targetEd:document.getElementById('pstTarget').value};
  };
  var oConfirm=openConfirm;
  openConfirm=function(){
    if(!prepMode){oConfirm();if(actMode&&!$('confirmModal').hidden){var s=document.getElementById('cfSub');if(s)s.textContent='Effective Date '+ACT+' dikonfirmasi: data setup diperbarui lalu status proyek menjadi Berjalan. Input mingguan terbuka setelahnya.'}return}
    if(busy)return;var L=refresh();var bad=L.filter(function(x){return x[0]==='bad'});
    if(bad.length){showError('Mohon lengkapi:\n• '+bad.map(function(x){return x[1]}).join('\n• '));jump('sec-review');return}hideError();
    var p=collect();
    var rows=[['Proyek',p.name+' ('+p.id.toUpperCase()+')'],['Tim',p.team],['Tahap','Persiapan'],['Kontraktor',p.contractor]];
    if(mode==='new')rows.push(['Target Effective Date',p.targetEd]);
    $('cfTable').innerHTML=rows.map(function(r){return '<tr><td>'+esc(r[0])+'</td><td>'+esc(r[1]||'—')+'</td></tr>'}).join('');
    $('cfSub').textContent=mode==='new'?'Blok proyek baru (status Persiapan) ditambahkan di bagian bawah DATA BULANAN dan DATA MINGGUAN PROYEK. Pemantauan syarat Effective Date dimulai di menu Proyek Persiapan.':'Identitas proyek Persiapan akan diperbarui.';
    var w=$('cfWarn');w.hidden=true;
    $('confirmModal').hidden=false;$('cfGo').focus();
  };
  function api(url,body){
    return fetch(url,{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify(body||{})})
      .then(function(r){return r.json().catch(function(){return {ok:false,error:'Respons server tidak valid ('+r.status+').'}})})
      .then(function(j){if(!j||!j.ok)throw new Error((j&&j.error)||'Permintaan gagal.');return j.data});
  }
  var oSubmit=doSubmit;
  doSubmit=function(){
    if(!prepMode&&!actMode)return oSubmit();
    if(busy)return;busy=true;var btn=$('cfGo');btn.disabled=true;btn.innerHTML='<span class="spin" style="width:16px;height:16px;border-width:2px"></span>Menyimpan…';
    var payload=collect(),wasAct=actMode;
    var meta={tglPemenang:document.getElementById('pstWin').value,tglKontrak:document.getElementById('pstSign').value,rencanaEd:document.getElementById('pstPlanEd').value};
    run('saveProjectSetup',[token,payload],function(r){
      busy=false;btn.disabled=false;btn.textContent='Ya, simpan';closeModal('confirmModal');dirty=false;
      var follow=Promise.resolve(null);
      if(wasAct){actDone=true;follow=api('/api/persiapan/'+encodeURIComponent(r.id)+'/efektif',{action:'selesai',tanggal:ACT}).then(function(){return null}).catch(function(e){return 'Status Proyek Persiapan belum diperbarui: '+e.message})}
      else if(payload.mode==='new'){follow=api('/api/persiapan',{project:r.id,targetEd:payload.targetEd,tglPemenang:meta.tglPemenang,tglKontrak:meta.tglKontrak,rencanaEd:meta.rencanaEd,info:'Kontraktor: '+payload.contractor}).then(function(){return null}).catch(function(e){return 'Pemantauan belum aktif: '+e.message+' Aktifkan dari menu Proyek Persiapan.'})}
      follow.then(function(warn){
        $('dnTitle').textContent=wasAct?'Effective Date dikonfirmasi':'Proyek tersimpan';
        $('dnSub').textContent=r.name+' · '+(wasAct?'status Berjalan':(r.mode==='new'?'proyek baru tahap Persiapan':'identitas diperbarui'));
        $('dnTable').innerHTML='<tr><td>Kode proyek</td><td>'+esc(r.id)+'</td></tr>'+
          (wasAct?'<tr><td>Effective Date</td><td>'+esc(ACT)+'</td></tr><tr><td>Status input mingguan</td><td>'+(r.status&&r.status.ready?'Terbuka':'Belum siap: '+esc((r.status&&r.status.missing||[]).join(', ')))+'</td></tr>'
            :'<tr><td>Tahap</td><td>Persiapan</td></tr>')+
          (r.drive?'<tr><td>Folder Google Drive</td><td>'+(r.drive.ok?'✓ '+esc(r.drive.name||'terhubung'):'<span style="color:var(--bad,#c0302f)">Belum tersimpan: '+esc(r.drive.message||'')+'</span>')+'</td></tr>':'')+
          (warn?'<tr><td>Catatan</td><td><span style="color:var(--bad,#c0302f)">'+esc(warn)+'</span></td></tr>':'');
        var go=$('dnInput');
        if(wasAct){go.textContent='Mulai input mingguan';go.onclick=function(){goPage('input',r.name)}}
        else{go.textContent='Buka Proyek Persiapan';go.onclick=function(){location.href=prepUrl(r.id)}}
        $('dnStay').onclick=function(){closeModal('doneModal');run('getProjectSetupContext',[token],function(c){ctx=c;$('modeNew').style.display=c.canCreate?'':'none';hideError();renderProjectList();setMode('edit');pickProject(r.id)})};
        $('doneModal').hidden=false;
      });
    },function(){busy=false;btn.disabled=false;btn.textContent='Ya, simpan';closeModal('confirmModal')});
  };
  var oList=renderProjectList;
  renderProjectList=function(){
    oList();
    var by={};(ctx&&ctx.projects||[]).forEach(function(p){by[p.id]=p});
    document.querySelectorAll('#projectList .pitem').forEach(function(b){var p=by[b.dataset.id];if(!p||p.stage!=='PERSIAPAN')return;var t=b.querySelector('.tags');if(t&&!t.querySelector('.b-prep'))t.insertAdjacentHTML('afterbegin','<span class="badge b-prep">Persiapan</span>')});
  };
  var oLife=renderLife;
  renderLife=function(d){
    oLife(d);
    if(!d||!d.lifecycle||d.lifecycle.stage!=='PERSIAPAN')return;
    var b=$('lifeBadge');if(b){b.className='badge b-prep';b.style.cssText=''}
    var t=document.querySelector('#lifeGrid .life');if(t){t.className='life';var sp=t.querySelector('span');if(sp)sp.textContent='Input mingguan dibuka setelah Effective Date dikonfirmasi'}
    var h=$('lifeHint');if(h)h.textContent='Addendum dan status Selesai/Ditutup tersedia setelah proyek Berjalan.';
  };
  /* ---- status: tombol Persiapan ---- */
  var stSeg=document.getElementById('stSeg');
  if(stSeg&&!stSeg.querySelector('[data-v="PERSIAPAN"]'))stSeg.insertAdjacentHTML('afterbegin','<button type="button" data-v="PERSIAPAN">Persiapan</button>');
  var oApplySt=applySt;
  applySt=function(){
    var curSt=cur&&cur.lifecycle?cur.lifecycle.stage:'';
    if(stSeg)stSeg.querySelectorAll('button').forEach(function(b){var v=b.getAttribute('data-v');b.disabled=curSt==='PERSIAPAN'?v!=='PERSIAPAN':(v==='PERSIAPAN'&&curSt!=='BERJALAN')});
    if(stVal!=='PERSIAPAN'){oApplySt();var g0=$('stGo');if(g0)g0.disabled=curSt==='PERSIAPAN';return}
    stSeg.querySelectorAll('button').forEach(function(b){b.classList.toggle('on',b.getAttribute('data-v')==='PERSIAPAN')});
    $('stDates').hidden=true;$('stBastWrap').hidden=true;$('stCloseWrap').hidden=true;
    var lw=cur&&cur.addendum?cur.addendum.latestWeek:0;
    $('stHelp').textContent=curSt==='PERSIAPAN'?'Proyek tahap Persiapan. Status menjadi Berjalan lewat konfirmasi Effective Date di menu Proyek Persiapan.':'Persiapan: pemenang tender sudah ditetapkan, Effective Date belum. Input mingguan dan laporan bulanan ditutup sampai Effective Date dikonfirmasi. Hanya untuk proyek yang belum punya realisasi mingguan maupun laporan bulanan.';
    var w=$('stWarn');if(lw>0&&curSt!=='PERSIAPAN'){w.hidden=false;w.textContent='Proyek ini sudah punya realisasi sampai WEEK '+lw+', jadi tidak bisa dikembalikan ke Persiapan.'}else w.hidden=true;
    var go=$('stGo');if(go)go.disabled=curSt==='PERSIAPAN'||lw>0;
  };
  var oSaveSt=saveStatus;
  saveStatus=function(){
    if(stVal!=='PERSIAPAN'){var go=$('stGo');if(go)go.disabled=false;return oSaveSt()}
    if(busy||!cur)return;var curSt=cur.lifecycle.stage;if(curSt==='PERSIAPAN')return;
    busy=true;var b=$('stGo');b.disabled=true;b.textContent='Menyimpan…';
    run('saveProjectStatus',[token,{id:cur.project.id,stage:'PERSIAPAN'}],function(r){busy=false;b.disabled=false;b.textContent='Simpan status';closeModal('statusModal');reloadAfter(r.id)},function(){busy=false;b.disabled=false;b.textContent='Simpan status';closeModal('statusModal')});
  };
  var oOpenSt=openStatus;
  openStatus=function(){oOpenSt();var go=$('stGo');if(go&&stVal!=='PERSIAPAN')go.disabled=false};
})();
`;

const ACCOUNT_NOTICE = {
  find: "    }else if(id&&setup.exists&&!setup.ready){\n      title='Proyek '+nm+' belum di-setup';",
  replace: "    }else if(id&&setup.exists&&setup.stage==='PERSIAPAN'&&(what==='input'||what==='monthly'||what==='report')){\n" +
    "      title='Proyek '+nm+' masih tahap Persiapan';\n" +
    "      text=(what==='report'?'Pelaporan':'Input progres mingguan dan laporan bulanan')+' dibuka setelah Effective Date dikonfirmasi. Syarat Effective Date dipantau di menu Proyek Persiapan.';\n" +
    "      btn='Buka Proyek Persiapan';link=base()+'?page=persiapan&project='+encodeURIComponent(id);\n" +
    "    }else if(id&&setup.exists&&!setup.ready){\n      title='Proyek '+nm+' belum di-setup';",
};

const EXEC_JS = String.raw`<script>
/* Proyek Persiapan · Tahap 4: proyek tahap Persiapan tampil satu baris terpisah, tidak dihitung (src/gas/prep-status.js) */
(function(){
  var cache=null,busyP=false;
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  function fd(s){if(!s)return '';var M=['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];var t=String(s).split('-');return Number(t[2])+' '+M[Number(t[1])-1]+' '+t[0]}
  function base(){return (typeof appUrl!=='undefined'&&appUrl)||'/app'}
  function paint(){
    var d=(typeof currentReportData!=='undefined'?currentReportData:null),list=d&&Array.isArray(d.prepProjects)?d.prepProjects:[];
    var tb=document.getElementById('projectRows');if(!tb)return;
    var host=tb.closest('article')||tb.closest('section')||tb.parentNode;
    var box=document.getElementById('pstExecPrep');
    if(!list.length){if(box)box.remove();return}
    if(!box){box=document.createElement('div');box.id='pstExecPrep';box.style.cssText='margin:12px 0 0;padding:10px 14px;border:1px dashed var(--line,#d8e2ec);border-left:4px solid #b7791f;border-radius:12px;font-size:13px;color:var(--muted,#5b7085)';host.appendChild(box)}
    var info=cache||{};
    box.innerHTML='<b style="color:var(--text,#132b43)">Tahap persiapan</b> · tidak dihitung di ringkasan, progres, dan keuangan periode ini: '+list.map(function(p){var x=info[p.id];return '<a href="'+base()+'?page=persiapan&project='+encodeURIComponent(p.id)+'" style="font-weight:600">'+esc(p.name)+'</a>'+(x&&x.targetEd?' (target ED '+esc(fd(x.targetEd))+')':'')}).join(', ');
    if(!cache&&!busyP){busyP=true;fetch('/api/persiapan',{credentials:'same-origin'}).then(function(r){return r.json()}).then(function(j){cache={};((j&&j.data&&j.data.projects)||[]).forEach(function(p){cache[p.project]=p});paint()}).catch(function(){cache={}})}
  }
  var mo=new MutationObserver(function(){if(document.getElementById('projectRows')&&!document.getElementById('pstExecPrep'))paint()});
  document.addEventListener('DOMContentLoaded',function(){var t=document.getElementById('projectRows');if(t)mo.observe(t,{childList:true});paint()});
  setInterval(function(){var d=(typeof currentReportData!=='undefined'?currentReportData:null);if(d&&d!==window.__pstLast){window.__pstLast=d;paint()}},1500);
})();
</script>`;

const PORTAL_JS = String.raw`<script>
/* Proyek Persiapan · Portal (Tahap 4, 10 Des): baris "Tahap persiapan" di bawah kartu ringkasan, dan label induk
   "Persiapan, target ED …" pada sub-proyek yang induknya masih Persiapan. Data: /api/persiapan (src/gas/prep-status.js). */
(function(){
  var M=['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  function fd(s){if(!s)return '—';var t=String(s).split('-');return Number(t[2])+' '+M[Number(t[1])-1]+' '+t[0]}
  function base(){return (typeof appUrl!=='undefined'&&appUrl)||'/app'}
  function key(s){return String(s||'').toUpperCase().replace(/^PROYEK\s+/,'').replace(/\s+/g,' ').trim()}
  var css=document.createElement('style');css.textContent=
    '.pst-pp{margin:0 0 22px}.pst-pp h3{margin:0 0 10px;font:700 11.5px/1 Inter,system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#0f5fa8}'+
    '.pst-pp-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:14px}'+
    '.pst-pp a.c{display:flex;flex-direction:column;gap:6px;text-decoration:none;background:var(--v-card,#fff);border:1px solid var(--v-line,#e0e8f0);border-left:5px solid #d97706;border-radius:16px;padding:14px 18px;box-shadow:0 6px 20px rgba(0,0,0,.06);color:var(--v-ink,#132b43)}'+
    '.pst-pp a.c:hover{box-shadow:0 10px 26px rgba(0,0,0,.1)}'+
    '.pst-pp .tg{align-self:flex-start;font:700 11px/1 Inter,system-ui,sans-serif;padding:4px 9px;border-radius:99px;background:#fff4e0;color:#8a5a12}'+
    '.pst-pp b{font-size:16px}.pst-pp small{font-size:12.5px;color:var(--v-mut,#5b7085)}'+
    '.pst-pp .lv{font-weight:700}.pst-pp .lv.aman,.pst-pp .lv.siap{color:#15803d}.pst-pp .lv.waspada{color:#b45309}.pst-pp .lv.berisiko{color:#c0302f}'+
    '.pst-pp .go{font-size:12.5px;font-weight:700;color:#0f5fa8}';
  document.head.appendChild(css);
  var prep=null;
  function lvText(s){if(!s)return '';if(s.level==='siap')return 'Semua syarat terpenuhi';if(s.slack==null)return 'Cadangan belum bisa dihitung';return s.slack>=0?'Cadangan '+s.slack+' hari':'Perkiraan lewat '+(-s.slack)+' hari'}
  function paint(){
    if(!prep)return;
    var host=document.getElementById('vSum')||document.getElementById('heroKpis');if(!host||!host.parentNode)return;
    var box=document.getElementById('pstPortalPrep');
    if(!prep.length){if(box)box.remove();return}
    if(!box){box=document.createElement('section');box.id='pstPortalPrep';box.className='pst-pp';host.parentNode.insertBefore(box,host.nextSibling)}
    box.innerHTML='<h3>Tahap persiapan · menuju Effective Date</h3><div class="pst-pp-grid">'+prep.map(function(p){var s=p.summary||{};
      return '<a class="c" href="'+base()+'?page=persiapan&project='+encodeURIComponent(p.project)+'"><span class="tg">Persiapan, target ED '+esc(fd(p.targetEd))+'</span><b>'+esc(p.name)+'</b>'
        +'<small><span class="lv '+esc(s.level||'')+'">'+esc(lvText(s))+'</span>'+(s.perkiraan?' · perkiraan ED '+esc(fd(s.perkiraan))+(s.sementara?' (sementara)':''):'')+(s.syaratTotal!=null?' · '+s.syaratDone+' dari '+s.syaratTotal+' syarat':'')+'</small>'
        +'<span class="go">Buka Proyek Persiapan →</span></a>'}).join('')+'</div>';
  }
  function label(){
    var el=document.getElementById('v20Par');if(!el||el.hidden||!prep||!prep.length)return;
    var t=el.textContent||'';if(t.indexOf('Persiapan')>=0)return;
    var nm=key(t.replace(/^Sub-proyek\s*·\s*/,''));
    var p=prep.find(function(x){return key(x.name)===nm});
    if(p)el.textContent=t+' · Persiapan, target ED '+fd(p.targetEd);
  }
  function load(){
    fetch('/api/persiapan',{credentials:'same-origin'}).then(function(r){return r.json()}).then(function(j){
      prep=((j&&j.ok&&j.data&&j.data.projects)||[]).filter(function(p){return p.lifecycle&&p.lifecycle.stage==='PERSIAPAN'});
      paint();label();
      var el=document.getElementById('v20Par');if(el&&window.MutationObserver)new MutationObserver(label).observe(el,{childList:true,characterData:true,subtree:true,attributes:true,attributeFilter:['hidden']});
    }).catch(function(){prep=[]});
  }
  var tries=0;(function wait(){if(document.getElementById('vSum')||document.getElementById('heroKpis')||tries>40){load();return}tries++;setTimeout(wait,250)})();
  setInterval(function(){if(prep&&prep.length&&!document.getElementById('pstPortalPrep'))paint()},2000);
})();
</script>`;

const HTML_PATCHES = [
  // Tambah/Edit Proyek: dipasang sebelum init() supaya tombol yang diikat init() memakai fungsi yang sudah dibungkus.
  {
    file: 'ProjectSetup',
    find: "closeModal('confirmModal');closeModal('statusModal');closeModal('addModal')}});\ninit();",
    replace: "closeModal('confirmModal');closeModal('statusModal');closeModal('addModal')}});\n" + SETUP_JS + "\ninit();",
  },
  { file: 'AccountMenu', find: ACCOUNT_NOTICE.find, replace: ACCOUNT_NOTICE.replace },
  // Weekly: proyek Persiapan tetap di daftar (bukan "Selesai") dengan label, dan banner keterangan.
  {
    file: 'Dashboard',
    find: "const running=items.filter(function(p){return !p.stage||p.stage==='BERJALAN'})",
    replace: "const running=items.filter(function(p){return !p.stage||p.stage==='BERJALAN'||p.stage==='PERSIAPAN'})",
  },
  {
    file: 'Dashboard',
    find: "  if(L.stage==='SELESAI'||L.stage==='DITUTUP'){cls='done';icon='✓';",
    replace: "  if(L.stage==='PERSIAPAN'){cls='';icon='i';parts.push('<b>Proyek tahap Persiapan</b> · Effective Date belum dikonfirmasi; input mingguan dibuka setelahnya. <a href=\"'+((typeof appUrl!=='undefined'&&appUrl)||'/app')+'?page=persiapan&project='+encodeURIComponent(data.projectId||data.project||'')+'\">Proyek Persiapan</a>')}\n  if(L.stage==='SELESAI'||L.stage==='DITUTUP'){cls='done';icon='✓';",
  },
  // Portal: baris Tahap persiapan + label induk Persiapan pada sub-proyek.
  { file: 'Portal', find: '</body>', replace: PORTAL_JS + '\n</body>' },
  { file: 'ExecutiveDashboard', find: '\n</body></html>', replace: '\n' + EXEC_JS + '\n</body></html>' },
];

module.exports = { GS_PATCHES, PREP_STATUS_GS, HTML_PATCHES, SETUP_JS };
