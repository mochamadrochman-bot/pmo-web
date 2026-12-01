'use strict';

/**
 * Input Progress Mingguan · proyek berstatus SELESAI tetap bisa direvisi (1 Des 2026).
 *
 * Sebelumnya: proyek yang sudah Selesai (mis. Dermaga A) hilang dari daftar Input dan inputProject_ menolak
 * semua penyimpanan, sehingga week terakhir tidak bisa dikoreksi.
 * Sekarang:
 *   - SELESAI muncul di daftar dengan label "· selesai (revisi)"; DITUTUP tetap terkunci penuh.
 *   - Untuk SELESAI hanya week yang sudah ada yang bisa dipilih dan disimpan (tidak ada week baru):
 *     getInputFormData membatasi pilihan week s.d. week terakhir; simpan (PIC/Admin) dan kiriman kontraktor
 *     menolak week setelah week terakhir.
 *   - Hak akses tetap sama (userCanOperateProject_).
 * Juga: Input Progress Bulanan — deviasi dibulatkan 2 desimal (selisih pembulatan tidak lagi "-0,00%" merah).
 */

const GS_PATCHES = [
  {
    file: 'InputApi',
    find: "projectReady_(db, p).ready && projectLifecycle_(db, p).stage === 'BERJALAN'; })",
    replace: "projectReady_(db, p).ready && projectLifecycle_(db, p).stage !== 'DITUTUP'; })",
  },
  {
    file: 'InputApi',
    find: '      return { id: p.id, name: p.name, fullName: p.fullName, team: p.team, latestWeek: info.latestWeek };',
    replace: "      return { id: p.id, name: p.name, fullName: p.fullName, team: p.team, latestWeek: info.latestWeek, finished: projectLifecycle_(db, p).stage === 'SELESAI' };",
  },
  {
    // DITUTUP tetap ditolak; SELESAI boleh lanjut (dibatasi week yang sudah ada di bawah).
    file: 'InputApi',
    find: "  if (stage !== 'BERJALAN') throw new Error('Proyek ' + p.name + ' sudah berstatus '",
    replace: "  if (stage === 'DITUTUP') throw new Error('Proyek ' + p.name + ' sudah berstatus '",
  },
  {
    file: 'InputApi',
    find: '  const allowedMax = Math.min(400, info.latestWeek + 1);',
    replace: "  const allowedMax = projectLifecycle_(db, p).stage === 'SELESAI' ? Math.max(1, info.latestWeek) : Math.min(400, info.latestWeek + 1);",
  },
  {
    file: 'InputApi',
    find: "    if (week > info.latestWeek + 1) {\n      throw new Error('WEEK '",
    replace: "    if (week > info.latestWeek && projectLifecycle_(db, p).stage === 'SELESAI') throw new Error('Proyek ' + p.name + ' sudah Selesai: hanya revisi week yang sudah ada (s.d. WEEK ' + info.latestWeek + ').');\n" +
      "    if (week > info.latestWeek + 1) {\n      throw new Error('WEEK '",
  },
];

const HTML_PATCHES = [
  {
    // Input Progress Bulanan: deviasi dibulatkan ke 2 desimal sebelum tanda & warna, supaya selisih pembulatan
    // (mis. aktual 99,9999999 vs plan 100 pada proyek selesai) tidak tampil "-0,00%" merah.
    file: 'MonthlyReport',
    find: "const dev=pr.plan==null||pr.actual==null?null:pr.actual-pr.plan;",
    replace: "let dev=pr.plan==null||pr.actual==null?null:pr.actual-pr.plan;if(dev!=null){dev=Math.round(dev*100)/100;if(dev===0)dev=0;}",
  },
  {
    file: 'InputProgress',
    find: `sel.innerHTML=c.projects.map(function(p){return '<option value="'+esc(p.id)+'">'+esc(p.name)+'</option>'}).join('');`,
    replace: `sel.innerHTML=c.projects.map(function(p){return '<option value="'+esc(p.id)+'">'+esc(p.name)+(p.finished?' · selesai (revisi)':'')+'</option>'}).join('');`,
  },
];

module.exports = { GS_PATCHES, HTML_PATCHES };
