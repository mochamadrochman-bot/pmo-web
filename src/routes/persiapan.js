'use strict';

/**
 * API Proyek Persiapan · Tahap 2 Kesiapan Effective Date (9 Des 2026) · halaman ?page=persiapan
 *
 *   GET  /api/persiapan                        Daftar proyek yang dipantau + kandidat untuk diaktifkan
 *   GET  /api/persiapan/:pid                   Kesiapan satu proyek: syarat & sub-syarat terhitung, kartu, isu Syarat ED,
 *                                              batas waktu terdekat, riwayat target ED
 *   POST /api/persiapan                        Aktifkan / ubah data dasar pemantauan (target ED hanya saat aktivasi)
 *   POST /api/persiapan/:pid/off               Hentikan pemantauan (Admin)
 *   POST /api/persiapan/:pid/ed                Target ED: ubah (Admin) / usul (PIC) / setujui / tolak (Admin)
 *   POST /api/persiapan/:pid/steps             Tambah / ubah syarat atau sub-syarat
 *   POST /api/persiapan/:pid/steps/:sid/delete Hapus (sudah ada realisasi → wajib alasan, isi tersimpan di log audit)
 *   GET  /api/persiapan/:pid/steps-lite        Daftar syarat utama (untuk kaitan isu)
 *   POST /api/persiapan/:pid/agenda            Tambah / ubah kegiatan agenda manual (Tahap 3)
 *   POST /api/persiapan/:pid/agenda/:aid/delete Hapus kegiatan agenda manual
 *   POST /api/persiapan/:pid/cats              Ubah nama empat kategori agenda
 *   POST /api/persiapan/:pid/efektif           Effective Date aktual: ajukan / batal (PIC, Admin) · selesai (Admin, setelah status Berjalan) (Tahap 4)
 *
 * Perhitungan (concept §3): perkiraan ED = tanggal selesai terakhir dari semua syarat, mengikuti urutan sub-syarat;
 * yang lewat batas & belum selesai dihitung minimal hari ini; tanggal belum pasti → perkiraan "sementara".
 * Cadangan = target − perkiraan (hari kalender). Aman ≥ 5, Waspada 0–4, Berisiko < 0. Jalur kritis dihitung sistem.
 * Hak akses: kontraktor ditolak; viewer membaca; Admin semua; Input/PIC proyeknya (scopeOk).
 */

const express = require('express');
const db = require('../db');
const store = require('../gas/store');
const pep = require('../lib/pep');
const { requireUser, audit } = require('../middleware/auth');
const K = require('./pres').issueKit;

const router = express.Router();
const DAY = 86400000;
const ST = ['Belum', 'Proses', 'Selesai', 'Terhambat'];
const CAT_KEYS = ['lap', 'syarat', 'tim', 'ed'];
// Template awal syarat ED. Uang muka hanya syarat ED di proyek tertentu (Soda Ash), jadi tidak tercentang bawaan.
const TEMPLATE = [
  { key: 'pb', name: 'Performance Bond (jaminan pelaksanaan)', on: true },
  { key: 'apb', name: 'Advance Payment Bond (jaminan uang muka)', on: true },
  { key: 'asr', name: 'Asuransi (minimal cover note)', on: true, subs: ['Klarifikasi dan negosiasi', 'Penawaran setelah negosiasi', 'Penetapan pemenang', 'Cover note terbit'] },
  { key: 'um', name: 'Pembayaran uang muka', on: false, note: 'Hanya bila kontrak mensyaratkan uang muka dibayar sebelum Effective Date' },
];

const bad = (res, msg) => res.status(400).json({ ok: false, error: msg });
const deny = (res, msg) => res.status(403).json({ ok: false, error: msg || 'Anda hanya dapat mengubah data persiapan proyek Anda sendiri.' });
const clip = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
const isYmd = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) && !isNaN(Date.parse(String(v) + 'T00:00:00Z'));
const fmtJkt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' });
const today = () => fmtJkt.format(new Date());
const toUtc = (s) => Date.parse(s + 'T00:00:00Z');
const fromUtc = (ms) => new Date(ms).toISOString().slice(0, 10);
const days = (a, b) => Math.round((toUtc(b) - toUtc(a)) / DAY);
const addDays = (s, n) => fromUtc(toUtc(s) + n * DAY);
const maxD = (a, b) => (!a ? b : !b ? a : (a > b ? a : b));
const ymd = K.ymd;
const canRead = (u) => !!u && !K.isKtr(u);

/** Tanggal opsional dari body: '' / null → null, format salah → undefined (ditolak). */
function optDate(v) {
  if (v === '' || v == null) return null;
  return isYmd(v) ? String(v) : undefined;
}

function projectName(pid) {
  const p = K.allProjects().find((x) => x.id === pid);
  return p ? p.name : pid;
}
function contractor(pid) {
  try { return (pep.readMonthlyProfile(store.book(), pid) || {}).contractor || ''; } catch (e) { return ''; }
}
/** Status proyek di DATA BULANAN (Tahap 4): PERSIAPAN / BERJALAN / SELESAI / DITUTUP, dan tanggal mulai efektif. */
/** Proyek yang dikembalikan ke Persiapan: Effective Date lama tidak dianggap berlaku. */
function liveRow(p, life) {
  return life && life.stage === 'PERSIAPAN' && p.ed_aktual ? Object.assign({}, p, { ed_aktual: null, ed_confirmed_at: null, ed_confirmed_by: null }) : p;
}
function lifecycle(pid) {
  try {
    const m = pep.readMonthlyProfile(store.book(), pid) || {};
    const st = String(m.stage || 'BERJALAN').toUpperCase();
    return { stage: ['PERSIAPAN', 'SELESAI', 'DITUTUP'].includes(st) ? st : 'BERJALAN', startDate: m.startDate || '' };
  } catch (e) { return { stage: 'BERJALAN', startDate: '' }; }
}

// ---------------------------------------------------------------- perhitungan
function stepOut(r) {
  return {
    id: Number(r.id), parentId: r.parent_id ? Number(r.parent_id) : null, kind: r.kind, name: r.name, urut: Number(r.urut || 0),
    planStart: ymd(r.plan_start), planEnd: ymd(r.plan_end), updEnd: ymd(r.upd_end), updUnsure: !!r.upd_unsure,
    actStart: ymd(r.act_start), actEnd: ymd(r.act_end), status: r.status, pic: r.pic, afterId: r.after_id ? Number(r.after_id) : null,
    bukti: r.bukti, updatedBy: r.updated_by || '', updatedAt: r.updated_at,
  };
}

/**
 * Hitung tiap sub-syarat / syarat: est (perkiraan selesai), unsure, late, lalu kartu & jalur kritis.
 * steps: hasil stepOut (sudah urut). t: hari ini (YYYY-MM-DD).
 */
function compute(prep, steps, t) {
  const byId = new Map(steps.map((s) => [s.id, s]));
  const kids = new Map();
  steps.forEach((s) => { if (s.parentId) { if (!kids.has(s.parentId)) kids.set(s.parentId, []); kids.get(s.parentId).push(s); } });
  const memo = new Map();
  const visiting = new Set();

  function leaf(s) {
    if (memo.has(s.id)) return memo.get(s.id);
    if (visiting.has(s.id)) return { est: null, unsure: true, late: false, cycle: true };
    visiting.add(s.id);
    let r;
    if (s.status === 'Selesai') {
      r = { est: s.actEnd || s.updEnd || s.planEnd || null, unsure: false, late: false, done: true };
    } else {
      let est = s.updEnd || s.planEnd || null;
      let unsure = s.updUnsure || !est;
      let late = false;
      const pred = s.afterId && byId.get(s.afterId);
      if (pred) {
        const p = node(pred);
        if (p.unsure && !p.done) unsure = true;
        if (p.est) {
          // Sub-syarat selesai paling cepat: selesai pendahulu + jeda rencana (mulai sendiri − selesai pendahulu) + durasi rencananya.
          // Jarak di rencana awal dipertahankan, jadi pendahulu yang mundur ikut menggeser sub-syarat ini.
          const predPlan = pred.planEnd || pred.updEnd || '';
          const lag = s.planStart && predPlan ? Math.max(0, days(predPlan, s.planStart)) : 0;
          const dur = s.planStart && s.planEnd ? Math.max(0, days(s.planStart, s.planEnd)) : 0;
          est = maxD(est, addDays(p.est, lag + dur));
        }
      }
      if (est && est < t) { est = t; late = true; }
      r = { est, unsure, late, done: false };
    }
    visiting.delete(s.id);
    memo.set(s.id, r);
    return r;
  }
  function node(s) {
    const ch = kids.get(s.id);
    if (!ch || !ch.length) return leaf(s);
    if (memo.has(s.id)) return memo.get(s.id);
    const rs = ch.map(leaf);
    const allDone = rs.every((x) => x.done);
    let est = null;
    rs.forEach((x) => { est = maxD(est, x.est); });
    const r = { est, unsure: rs.some((x) => !x.done && x.unsure), late: rs.some((x) => x.late), done: allDone };
    memo.set(s.id, r);
    return r;
  }

  const tops = steps.filter((s) => !s.parentId);
  const out = [];
  tops.forEach((s) => {
    const ch = kids.get(s.id) || [];
    const r = node(s);
    let status = s.status;
    let progress;
    if (ch.length) {
      const done = ch.filter((c) => c.status === 'Selesai').length;
      progress = { done, total: ch.length };
      if (done === ch.length) status = 'Selesai';
      else if (ch.some((c) => c.status === 'Terhambat')) status = 'Terhambat';
      else if (ch.some((c) => c.status === 'Proses' || c.status === 'Selesai')) status = 'Proses';
      else status = 'Belum';
    } else {
      progress = { done: s.status === 'Selesai' ? 1 : 0, total: 1 };
    }
    const subs = ch.map((c) => Object.assign({}, c, leaf(c), { critical: false }));
    out.push(Object.assign({}, s, r, { status, progress, subs, critical: false, actEnd: ch.length && status === 'Selesai' ? subs.reduce((m, c) => maxD(m, c.actEnd || c.est), null) : s.actEnd }));
  });

  const syarat = out.filter((s) => s.kind === 'SYARAT');
  const open = syarat.filter((s) => s.status !== 'Selesai');
  let perkiraan = null;
  syarat.forEach((s) => { perkiraan = maxD(perkiraan, s.status === 'Selesai' ? (s.actEnd || s.est) : s.est); });
  const sementara = open.some((s) => s.unsure || !s.est);
  // Jalur kritis: syarat terbuka yang menentukan perkiraan ED, lalu sub-syarat terbuka dengan perkiraan sama + pendahulunya.
  if (perkiraan) {
    open.filter((s) => s.est === perkiraan).forEach((s) => {
      s.critical = true;
      const mark = (sub) => {
        if (!sub || sub.critical || sub.status === 'Selesai') return;
        sub.critical = true;
        if (sub.afterId) mark(s.subs.find((x) => x.id === sub.afterId));
      };
      s.subs.filter((x) => x.status !== 'Selesai' && x.est === perkiraan).forEach(mark);
    });
  }
  const target = ymd(prep.target_ed);
  const slack = perkiraan && target ? days(perkiraan, target) : null;
  let level = 'unknown';
  if (syarat.length && !open.length) level = 'siap';
  else if (slack != null) level = slack >= 5 ? 'aman' : slack >= 0 ? 'waspada' : 'berisiko';
  return {
    steps: out,
    summary: {
      target, rencana: ymd(prep.rencana_ed), perkiraan, sementara, slack, level,
      daysToTarget: target ? days(t, target) : null,
      syaratDone: syarat.length - open.length, syaratTotal: syarat.length,
      terhambat: syarat.filter((s) => s.status === 'Terhambat').length,
      critical: out.filter((s) => s.critical).map((s) => s.name),
    },
  };
}

/** Empat tahap proyek (concept §2). */
function phases(prep, sum) {
  const st = (done, cur) => (done ? 'done' : cur ? 'current' : 'next');
  const kontrak = !!prep.tgl_kontrak;
  const efektif = !!prep.ed_aktual;
  return [
    { name: 'Pemenang ditetapkan', date: ymd(prep.tgl_pemenang), state: st(!!prep.tgl_pemenang || kontrak, false) },
    { name: 'Tanda tangan kontrak', date: ymd(prep.tgl_kontrak), state: st(kontrak, !kontrak) },
    { name: 'Menuju efektif', note: sum.syaratDone + ' dari ' + sum.syaratTotal + ' syarat terpenuhi', state: st(efektif, kontrak && !efektif),
      pct: sum.syaratTotal ? Math.round(sum.syaratDone / sum.syaratTotal * 100) : 0 },
    { name: 'Efektif', date: ymd(prep.ed_aktual) || sum.target, note: prep.ed_aktual ? 'Aktual' : 'Target', state: st(efektif, false) },
  ];
}

async function loadSteps(pid) {
  const r = await db.query('select * from prep_steps where project_id = $1 order by urut, id', [pid]);
  return r.rows.map(stepOut);
}
async function loadPrep(pid) {
  return (await db.query('select * from prep_projects where project_id = $1', [pid])).rows[0] || null;
}

function prepOut(p) {
  return {
    project: p.project_id, active: p.active, info: p.info, tglPemenang: ymd(p.tgl_pemenang), tglKontrak: ymd(p.tgl_kontrak),
    rencanaEd: ymd(p.rencana_ed), targetEd: ymd(p.target_ed), edAktual: ymd(p.ed_aktual), updatedBy: p.updated_by || '', updatedAt: p.updated_at,
    efektif: {
      usul: ymd(p.ed_usul), bukti: p.ed_bukti || '', catatan: p.ed_catatan || '', alasan: p.ed_alasan || '',
      usulBy: p.ed_usul_by || '', usulAt: p.ed_usul_at || null, confirmedBy: p.ed_confirmed_by || '', confirmedAt: p.ed_confirmed_at || null,
    },
  };
}

/** Kegiatan bertanggal dalam 21 hari ke depan (dan yang lewat batas), dari sub-syarat yang belum selesai. */
function upcoming(steps, t) {
  const until = addDays(t, 21);
  const list = [];
  steps.forEach((s) => {
    const items = s.subs.length ? s.subs : [s];
    items.forEach((x) => {
      if (x.status === 'Selesai') return;
      const d = x.updEnd || x.planEnd;
      if (!d || d > until) return;
      list.push({ date: d, name: x.name, syarat: s.subs.length ? s.name : '', late: d < t, unsure: x.updUnsure, critical: !!x.critical, pic: x.pic });
    });
  });
  return list.sort((a, b) => a.date.localeCompare(b.date)).slice(0, 12);
}

// ---------------------------------------------------------------- baca
router.get('/api/persiapan', requireUser, async (req, res, next) => {
  try {
    if (!canRead(req.user)) return res.status(403).json({ ok: false, error: 'Proyek Persiapan tidak tersedia untuk akun ini.' });
    const t = today();
    const preps = (await db.query('select * from prep_projects where active order by target_ed, project_id')).rows;
    const list = [];
    for (const p0 of preps) {
      const p = liveRow(p0, lifecycle(p0.project_id));
      const c = compute(p, await loadSteps(p.project_id), t);
      list.push(Object.assign(prepOut(p), { name: projectName(p.project_id), summary: c.summary, phases: phases(p, c.summary), canEdit: K.scopeOk(req.user, p.project_id), lifecycle: lifecycle(p.project_id) }));
    }
    const activeIds = new Set(preps.map((p) => p.project_id));
    const allowed = K.canManageAny(req.user) ? K.allowedProjects(req.user) : [];
    res.json({ ok: true, data: {
      today: t, projects: list,
      candidates: allowed.filter((p) => !activeIds.has(p.id)),
      canSetup: allowed.length > 0, isAdmin: K.isAdmin(req.user),
      template: TEMPLATE.map((x) => ({ key: x.key, name: x.name, on: x.on, note: x.note || '', subs: x.subs || [] })),
      statuses: ST,
    } });
  } catch (err) { next(err); }
});

router.get('/api/persiapan/:pid/steps-lite', requireUser, async (req, res, next) => {
  try {
    if (!canRead(req.user)) return res.status(403).json({ ok: false, error: 'Tidak tersedia untuk akun ini.' });
    const pid = K.resolveProjectId(req.params.pid);
    if (!pid) return res.json({ ok: true, data: [] });
    const r = await db.query(`select id, name from prep_steps where project_id = $1 and parent_id is null and kind = 'SYARAT' order by urut, id`, [pid]);
    res.json({ ok: true, data: r.rows.map((x) => ({ id: Number(x.id), name: x.name })) });
  } catch (err) { next(err); }
});

router.get('/api/persiapan/:pid', requireUser, async (req, res, next) => {
  try {
    if (!canRead(req.user)) return res.status(403).json({ ok: false, error: 'Proyek Persiapan tidak tersedia untuk akun ini.' });
    const pid = K.resolveProjectId(req.params.pid);
    const p0 = pid && await loadPrep(pid);
    if (!p0 || !p0.active) return res.status(404).json({ ok: false, error: 'Proyek ini belum dipantau di Proyek Persiapan.' });
    const p = liveRow(p0, lifecycle(pid));
    const t = today();
    const steps = await loadSteps(pid);
    const c = compute(p, steps, t);
    const ed = (await db.query('select * from prep_ed_history where project_id = $1 order by at desc, id desc', [pid])).rows.map((h) => ({
      id: Number(h.id), oldTarget: ymd(h.old_target), newTarget: ymd(h.new_target), alasan: h.alasan, status: h.status, by: h.by_user || '', at: h.at,
      decidedBy: h.decided_by || '', decidedAt: h.decided_at,
    }));
    const iss = (await db.query(
      `select i.id, i.title, i.severity, i.status, i.pic, i.target, i.prep_step_id, i.bidang,
              (select count(*) from pres_issue_actions a where a.issue_id = i.id) as act_total,
              (select round(avg(progress)) from pres_issue_actions a where a.issue_id = i.id) as act_pg,
              (select progress from pres_issue_updates u where u.issue_id = i.id and u.jenis <> 'nihil' and u.progress <> '' order by u.tgl desc, u.id desc limit 1) as last_progress
         from pres_issues i
        where i.project_id = $1 and (i.bidang = 'Syarat ED' or i.prep_step_id is not null)
          and (i.status <> 'Selesai' or i.closed_at >= now() - interval '14 days')
        order by (i.status = 'Selesai'), i.created_at desc`, [pid])).rows.map((x) => ({
      id: Number(x.id), title: x.title, severity: x.severity, status: x.status, pic: x.pic, target: ymd(x.target),
      stepId: x.prep_step_id ? Number(x.prep_step_id) : null, progress: Number(x.act_total) ? Number(x.act_pg) : null, lastProgress: x.last_progress || '',
    }));
    // Syarat Terhambat wajib punya isu terbuka (concept §4).
    c.steps.forEach((s) => {
      s.issues = iss.filter((i) => i.stepId === s.id).map((i) => i.id);
      s.needIssue = s.status === 'Terhambat' && !iss.some((i) => i.stepId === s.id && i.status !== 'Selesai');
    });
    const hist = (await db.query(
      `select h.* from prep_step_history h join prep_steps s on s.id = h.step_id where s.project_id = $1 order by h.at desc, h.id desc limit 40`, [pid])).rows
      .map((h) => ({ stepId: Number(h.step_id), field: h.field, old: h.old_value, new: h.new_value, alasan: h.alasan, by: h.by_user || '', at: h.at }));
    const agItems = (await db.query('select * from prep_agenda where project_id = $1 order by tgl_mulai nulls last, id', [pid])).rows.map((a) => ({
      id: Number(a.id), title: a.title, kategori: a.kategori, start: ymd(a.tgl_mulai), end: ymd(a.tgl_selesai), unsure: !!a.unsure, pic: a.pic, note: a.note,
      by: a.updated_by || a.created_by || '',
    }));
    // Tindak lanjut isu Syarat ED yang belum selesai dan punya batas: pilihan tampil di Agenda.
    const agActs = (await db.query(
      `select a.id, a.title, a.pic, a.target, i.id as issue_id, i.title as issue_title
         from pres_issue_actions a join pres_issues i on i.id = a.issue_id
        where i.project_id = $1 and (i.bidang = 'Syarat ED' or i.prep_step_id is not null) and i.status <> 'Selesai'
          and a.status <> 'Selesai' and a.target is not null order by a.target`, [pid])).rows.map((a) => ({
      id: Number(a.id), title: a.title, pic: a.pic, target: ymd(a.target), issueId: Number(a.issue_id), issue: a.issue_title,
    }));
    const cats = Array.isArray(p.agenda_cats) ? p.agenda_cats.filter((c) => c && CAT_KEYS.includes(c.key)).map((c) => ({ key: c.key, name: clip(c.name, 60) })) : [];
    res.json({ ok: true, data: {
      agenda: { items: agItems, actions: agActs, cats },
      today: t, prep: Object.assign(prepOut(p), { name: projectName(pid), contractor: contractor(pid) }), lifecycle: lifecycle(pid),
      summary: c.summary, phases: phases(p, c.summary), steps: c.steps, upcoming: upcoming(c.steps, t),
      edHistory: ed, issues: iss, stepHistory: hist, early: await require('./early').summary(pid).catch(() => []),
      canEdit: K.scopeOk(req.user, pid), isAdmin: K.isAdmin(req.user), statuses: ST,
    } });
  } catch (err) { next(err); }
});

// ---------------------------------------------------------------- tulis
router.post('/api/persiapan', requireUser, async (req, res, next) => {
  try {
    const b = req.body || {};
    const pid = K.resolveProjectId(b.project);
    if (!pid) return bad(res, 'Pilih proyek.');
    if (!K.scopeOk(req.user, pid)) return deny(res);
    const dates = {};
    for (const k of ['tglPemenang', 'tglKontrak', 'rencanaEd', 'targetEd']) {
      dates[k] = optDate(b[k]);
      if (dates[k] === undefined) return bad(res, 'Format tanggal tidak valid (YYYY-MM-DD).');
    }
    const cur = await loadPrep(pid);
    const info = clip(b.info, 300);
    if (!cur || !cur.active) {
      if (!dates.targetEd) return bad(res, 'Isi target Effective Date.');
      const client = await db.pool.connect();
      try {
        await client.query('begin');
        await client.query(
          `insert into prep_projects (project_id, active, info, tgl_pemenang, tgl_kontrak, rencana_ed, target_ed, created_by, updated_by)
           values ($1, true, $2, $3, $4, $5, $6, $7, $7)
           on conflict (project_id) do update set active = true, info = excluded.info, tgl_pemenang = excluded.tgl_pemenang, tgl_kontrak = excluded.tgl_kontrak,
             rencana_ed = excluded.rencana_ed, target_ed = excluded.target_ed, updated_by = excluded.updated_by, updated_at = now()`,
          [pid, info, dates.tglPemenang, dates.tglKontrak, dates.rencanaEd, dates.targetEd, req.user.username]);
        await client.query(
          `insert into prep_ed_history (project_id, old_target, new_target, alasan, status, by_user) values ($1, null, $2, 'Target awal saat pemantauan dimulai', 'DISETUJUI', $3)`,
          [pid, dates.targetEd, req.user.username]);
        const has = (await client.query('select count(*)::int as n from prep_steps where project_id = $1', [pid])).rows[0].n;
        if (!has) {
          const pick = Array.isArray(b.template) ? b.template : TEMPLATE.filter((x) => x.on).map((x) => x.key);
          let urut = 0;
          for (const tpl of TEMPLATE.filter((x) => pick.includes(x.key))) {
            const s = (await client.query(
              `insert into prep_steps (project_id, name, urut, created_by, updated_by) values ($1, $2, $3, $4, $4) returning id`,
              [pid, tpl.name, (urut += 10), req.user.username])).rows[0];
            let u2 = 0;
            for (const sub of tpl.subs || []) {
              await client.query(`insert into prep_steps (project_id, parent_id, name, urut, created_by, updated_by) values ($1, $2, $3, $4, $5, $5)`,
                [pid, s.id, sub, (u2 += 10), req.user.username]);
            }
          }
        }
        await client.query('commit');
      } catch (e) {
        await client.query('rollback').catch(() => {});
        throw e;
      } finally { client.release(); }
      audit(req.user, 'prep_on', 'project', pid, { target: dates.targetEd });
    } else {
      // Ubah data dasar. Target ED tidak diubah di sini (lewat /ed); rencana awal ED hanya bisa diisi bila masih kosong, atau oleh Admin.
      const rencana = cur.rencana_ed && !K.isAdmin(req.user) ? cur.rencana_ed : dates.rencanaEd;
      await db.query(
        `update prep_projects set info = $2, tgl_pemenang = $3, tgl_kontrak = $4, rencana_ed = $5, updated_by = $6, updated_at = now() where project_id = $1`,
        [pid, info, dates.tglPemenang, dates.tglKontrak, rencana, req.user.username]);
    }
    res.json({ ok: true, data: { project: pid } });
  } catch (err) { next(err); }
});

// Effective Date aktual (Tahap 4): PIC/Admin mengajukan tanggal + bukti; Admin mengonfirmasi lewat form setup
// (tanggal mulai = ED aktual), lalu halaman setup memanggil action 'selesai' setelah status proyek menjadi Berjalan.
router.post('/api/persiapan/:pid/efektif', requireUser, async (req, res, next) => {
  try {
    const pid = K.resolveProjectId(req.params.pid);
    const p = pid && await loadPrep(pid);
    if (!p || !p.active) return bad(res, 'Proyek ini belum dipantau di Proyek Persiapan.');
    if (!K.scopeOk(req.user, pid)) return deny(res);
    const b = req.body || {};
    const action = String(b.action || '');
    const life = lifecycle(pid);
    const t = today();
    if (action === 'ajukan') {
      if (life.stage !== 'PERSIAPAN') return bad(res, 'Status proyek di data proyek bukan Persiapan. Ubah status ke Persiapan lewat menu Tambah/Edit Proyek bila perlu.');
      if (!isYmd(b.tanggal)) return bad(res, 'Isi tanggal Effective Date aktual.');
      if (b.tanggal > t) return bad(res, 'Effective Date aktual tidak boleh di masa depan.');
      const bukti = clip(b.bukti, 500);
      if (!/^https:\/\//i.test(bukti)) return bad(res, 'Isi tautan bukti Effective Date (diawali https://), misalnya surat atau berita acara di Document Control.');
      const c = compute(p, await loadSteps(pid), t);
      const lengkap = c.summary.syaratTotal > 0 && c.summary.syaratDone === c.summary.syaratTotal;
      const alasan = clip(b.alasan, 600);
      if (!lengkap) {
        if (!K.isAdmin(req.user)) return bad(res, 'Effective Date bisa diajukan setelah semua syarat terpenuhi (' + c.summary.syaratDone + ' dari ' + c.summary.syaratTotal + '). Admin dapat mengajukan dengan alasan tertulis.');
        if (alasan.length < 10) return bad(res, 'Syarat belum lengkap: tulis alasan (minimal 10 karakter), misalnya kontrak mengizinkan.');
      }
      await db.query(
        `update prep_projects set ed_usul = $2, ed_bukti = $3, ed_catatan = $4, ed_alasan = $5, ed_usul_by = $6, ed_usul_at = now(),
           ed_confirmed_by = null, ed_confirmed_at = null, updated_by = $6, updated_at = now() where project_id = $1`,
        [pid, b.tanggal, bukti, clip(b.catatan, 600), lengkap ? '' : alasan, req.user.username]);
      audit(req.user, 'prep_ed_usul', 'project', pid, { tanggal: b.tanggal, lengkap });
      return res.json({ ok: true, data: { project: pid, usul: b.tanggal } });
    }
    if (action === 'batal') {
      if (p.ed_confirmed_at) return bad(res, 'Effective Date sudah dikonfirmasi.');
      if (!p.ed_usul) return bad(res, 'Belum ada pengajuan Effective Date.');
      await db.query(`update prep_projects set ed_usul = null, ed_bukti = '', ed_catatan = '', ed_alasan = '', ed_usul_by = null, ed_usul_at = null, updated_by = $2, updated_at = now() where project_id = $1`,
        [pid, req.user.username]);
      audit(req.user, 'prep_ed_batal', 'project', pid, null);
      return res.json({ ok: true });
    }
    if (action === 'selesai') {
      if (!K.isAdmin(req.user)) return deny(res, 'Hanya Admin yang dapat mengonfirmasi Effective Date.');
      if (life.stage !== 'BERJALAN') return bad(res, 'Status proyek belum Berjalan. Simpan konfirmasi di form setup proyek terlebih dahulu.');
      const ed = isYmd(b.tanggal) ? b.tanggal : (ymd(p.ed_usul) || life.startDate);
      if (!isYmd(ed)) return bad(res, 'Tanggal Effective Date tidak diketahui.');
      await db.query(
        `update prep_projects set ed_aktual = $2, ed_usul = coalesce(ed_usul, $2), ed_confirmed_by = $3, ed_confirmed_at = now(), updated_by = $3, updated_at = now() where project_id = $1`,
        [pid, ed, req.user.username]);
      audit(req.user, 'prep_ed_konfirmasi', 'project', pid, { tanggal: ed });
      return res.json({ ok: true, data: { project: pid, edAktual: ed } });
    }
    return bad(res, 'Aksi tidak dikenal.');
  } catch (err) { next(err); }
});

router.post('/api/persiapan/:pid/off', requireUser, async (req, res, next) => {
  try {
    if (!K.isAdmin(req.user)) return deny(res, 'Hanya Admin yang dapat menghentikan pemantauan.');
    const pid = K.resolveProjectId(req.params.pid);
    if (!pid) return bad(res, 'Proyek tidak dikenal.');
    await db.query('update prep_projects set active = false, updated_by = $2, updated_at = now() where project_id = $1', [pid, req.user.username]);
    audit(req.user, 'prep_off', 'project', pid, null);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

router.post('/api/persiapan/:pid/ed', requireUser, async (req, res, next) => {
  try {
    const pid = K.resolveProjectId(req.params.pid);
    const p = pid && await loadPrep(pid);
    if (!p || !p.active) return res.status(404).json({ ok: false, error: 'Proyek ini belum dipantau.' });
    if (!K.scopeOk(req.user, pid)) return deny(res);
    const b = req.body || {};
    const admin = K.isAdmin(req.user);
    const action = String(b.action || '');
    if (action === 'setujui' || action === 'tolak') {
      if (!admin) return deny(res, 'Hanya Admin yang dapat memutuskan usulan target.');
      const h = (await db.query(`select * from prep_ed_history where id = $1 and project_id = $2 and status = 'DIUSULKAN'`, [Number(b.id) || 0, pid])).rows[0];
      if (!h) return res.status(404).json({ ok: false, error: 'Usulan tidak ditemukan atau sudah diputuskan.' });
      await db.query(`update prep_ed_history set status = $2, decided_by = $3, decided_at = now(), old_target = $4 where id = $1`,
        [h.id, action === 'setujui' ? 'DISETUJUI' : 'DITOLAK', req.user.username, p.target_ed]);
      if (action === 'setujui') await db.query('update prep_projects set target_ed = $2, updated_by = $3, updated_at = now() where project_id = $1', [pid, h.new_target, req.user.username]);
      return res.json({ ok: true });
    }
    const nt = optDate(b.target);
    if (!nt) return bad(res, 'Isi target Effective Date baru (YYYY-MM-DD).');
    const alasan = clip(b.alasan, 600);
    if (alasan.length < 3) return bad(res, 'Tulis alasan perubahan target.');
    if (nt === ymd(p.target_ed)) return bad(res, 'Tanggal sama dengan target sekarang.');
    if (admin) {
      await db.query(`insert into prep_ed_history (project_id, old_target, new_target, alasan, status, by_user, decided_by, decided_at) values ($1,$2,$3,$4,'DISETUJUI',$5,$5, now())`,
        [pid, p.target_ed, nt, alasan, req.user.username]);
      await db.query('update prep_projects set target_ed = $2, updated_by = $3, updated_at = now() where project_id = $1', [pid, nt, req.user.username]);
    } else {
      await db.query(`insert into prep_ed_history (project_id, old_target, new_target, alasan, status, by_user) values ($1,$2,$3,$4,'DIUSULKAN',$5)`,
        [pid, p.target_ed, nt, alasan, req.user.username]);
    }
    audit(req.user, admin ? 'prep_ed_set' : 'prep_ed_propose', 'project', pid, { target: nt });
    res.json({ ok: true, data: { proposed: !admin } });
  } catch (err) { next(err); }
});

router.post('/api/persiapan/:pid/steps', requireUser, async (req, res, next) => {
  try {
    const pid = K.resolveProjectId(req.params.pid);
    const p = pid && await loadPrep(pid);
    if (!p || !p.active) return res.status(404).json({ ok: false, error: 'Proyek ini belum dipantau.' });
    if (!K.scopeOk(req.user, pid)) return deny(res);
    const b0 = req.body || {};
    const all = await loadSteps(pid);
    const id = b0.id ? Number(b0.id) : 0;
    const cur = id ? all.find((s) => s.id === id) : null;
    if (id && !cur) return res.status(404).json({ ok: false, error: 'Syarat tidak ditemukan.' });
    // Kolom yang tidak dikirim saat mengubah = tetap (bukan dikosongkan).
    const b = Object.assign({}, b0);
    if (cur) {
      ['name', 'planStart', 'planEnd', 'updEnd', 'updUnsure', 'actStart', 'actEnd', 'status', 'pic', 'afterId', 'bukti'].forEach((k) => { if (b[k] === undefined) b[k] = cur[k]; });
    }
    const name = clip(b.name, 300);
    if (!name) return bad(res, 'Isi nama syarat / sub-syarat.');
    const d = {};
    for (const k of ['planStart', 'planEnd', 'updEnd', 'actStart', 'actEnd']) {
      d[k] = optDate(b[k]);
      if (d[k] === undefined) return bad(res, 'Format tanggal tidak valid (YYYY-MM-DD).');
    }
    if (d.planStart && d.planEnd && d.planStart > d.planEnd) return bad(res, 'Rencana selesai tidak boleh sebelum rencana mulai.');
    if (d.actStart && d.actEnd && d.actStart > d.actEnd) return bad(res, 'Realisasi selesai tidak boleh sebelum realisasi mulai.');
    let status = ST.includes(b.status) ? b.status : 'Belum';
    const t = today();
    if (d.actEnd && d.actEnd > t) return bad(res, 'Realisasi selesai tidak boleh setelah hari ini.');
    // Status dipilih bukan Selesai → realisasi selesai dikosongkan (koreksi realisasi yang terlanjur diisi, 11 Des 2026).
    if (b0.status !== undefined && ST.includes(b0.status) && b0.status !== 'Selesai') d.actEnd = null;
    if (status === 'Selesai' && !d.actEnd) d.actEnd = t;
    if (d.actEnd) status = 'Selesai';
    let parentId = b.parentId ? Number(b.parentId) : null;
    if (cur) parentId = cur.parentId; // tidak dipindah antar syarat
    if (parentId) {
      const par = all.find((s) => s.id === parentId);
      if (!par || par.parentId) return bad(res, 'Syarat utama tidak ditemukan.');
    }
    let afterId = b.afterId ? Number(b.afterId) : null;
    if (afterId) {
      const a = all.find((s) => s.id === afterId);
      if (!a || afterId === id) return bad(res, 'Urutan tidak valid.');
      // Cegah lingkaran urutan.
      let x = a, guard = 0;
      while (x && x.afterId && guard++ < 200) { if (x.afterId === id) return bad(res, 'Urutan melingkar: pilih sub-syarat lain.'); x = all.find((s) => s.id === x.afterId); }
    }
    const pic = clip(b.pic, 120);
    const bukti = clip(b.bukti, 600);
    const alasan = clip(b.alasan, 600);
    const unsure = !!b.updUnsure && status !== 'Selesai';
    // Rencana awal: koreksi boleh oleh Admin dan Input/PIC proyeknya (11 Des 2026), wajib alasan dan tercatat di riwayat.
    const planStart = d.planStart, planEnd = d.planEnd;
    if (planStart && planEnd && planStart > planEnd) return bad(res, 'Rencana selesai tidak boleh sebelum rencana mulai.');
    if (cur && ((cur.planStart && (planStart || '') !== cur.planStart) || (cur.planEnd && (planEnd || '') !== cur.planEnd)) && alasan.length < 3) {
      return bad(res, 'Rencana awal diubah: tulis alasan koreksinya.');
    }
    if (cur && cur.actEnd && !d.actEnd && alasan.length < 3) {
      return bad(res, 'Realisasi selesai dikosongkan: tulis alasan koreksinya.');
    }
    if (cur) {
      const prevEnd = cur.updEnd || cur.planEnd;
      if (prevEnd && d.updEnd && d.updEnd > prevEnd && d.updEnd !== cur.updEnd && alasan.length < 3) return bad(res, 'Tanggal update mundur dari sebelumnya: tulis alasannya.');
    }
    const client = await db.pool.connect();
    let rowId;
    try {
      await client.query('begin');
      if (!cur) {
        const urut = (all.filter((s) => (s.parentId || null) === (parentId || null)).reduce((m, s) => Math.max(m, s.urut), 0)) + 10;
        rowId = (await client.query(
          `insert into prep_steps (project_id, parent_id, kind, name, urut, plan_start, plan_end, upd_end, upd_unsure, act_start, act_end, status, pic, after_id, bukti, created_by, updated_by)
           values ($1,$2,'SYARAT',$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$15) returning id`,
          [pid, parentId, name, urut, d.planStart, d.planEnd, d.updEnd, unsure, d.actStart, d.actEnd, status, pic, afterId, bukti, req.user.username])).rows[0].id;
      } else {
        // Perubahan rencana/update/realisasi/status dicatat di riwayat.
        const hist = [];
        const chg = (field, a, bb) => { if ((a || '') !== (bb || '')) hist.push([field, a || '', bb || '']); };
        // Rencana yang baru pertama kali diisi bukan perubahan; yang dicatat hanya koreksi rencana.
        if (cur.planStart) chg('Rencana mulai', cur.planStart, planStart);
        if (cur.planEnd) chg('Rencana selesai', cur.planEnd, planEnd);
        chg('Update selesai', cur.updEnd, d.updEnd); chg('Belum pasti', cur.updUnsure ? 'ya' : '', unsure ? 'ya' : '');
        chg('Realisasi mulai', cur.actStart, d.actStart); chg('Realisasi selesai', cur.actEnd, d.actEnd); chg('Status', cur.status, status);
        await client.query(
          `update prep_steps set name=$2, plan_start=$3, plan_end=$4, upd_end=$5, upd_unsure=$6, act_start=$7, act_end=$8, status=$9, pic=$10, after_id=$11, bukti=$12,
             updated_by=$13, updated_at=now() where id=$1`,
          [id, name, planStart, planEnd, d.updEnd, unsure, d.actStart, d.actEnd, status, pic, afterId, bukti, req.user.username]);
        for (const h of hist) {
          await client.query('insert into prep_step_history (step_id, field, old_value, new_value, alasan, by_user) values ($1,$2,$3,$4,$5,$6)',
            [id, h[0], h[1], h[2], alasan, req.user.username]);
        }
        rowId = id;
      }
      await client.query('commit');
    } catch (e) {
      await client.query('rollback').catch(() => {});
      throw e;
    } finally { client.release(); }
    // Pratinjau dampak: perkiraan ED sebelum dan sesudah simpan.
    const before = compute(p, all, t).summary;
    const after = compute(p, await loadSteps(pid), t).summary;
    res.json({ ok: true, data: { id: Number(rowId), before: { perkiraan: before.perkiraan, slack: before.slack }, after: { perkiraan: after.perkiraan, slack: after.slack, sementara: after.sementara } } });
  } catch (err) { next(err); }
});

router.post('/api/persiapan/:pid/steps/:sid(\\d+)/delete', requireUser, async (req, res, next) => {
  try {
    const p = await prepForWrite(req, res);
    if (!p) return;
    const pid = p.project_id;
    const sid = Number(req.params.sid);
    const rows = (await db.query('select * from prep_steps where project_id = $1 and (id = $2 or parent_id = $2)', [pid, sid])).rows;
    if (!rows.some((r) => Number(r.id) === sid)) return res.status(404).json({ ok: false, error: 'Syarat tidak ditemukan.' });
    // Sudah ada realisasi: tetap boleh dihapus (Admin, Input/PIC proyeknya) dengan alasan; isinya disimpan di log audit.
    const realized = rows.some((r) => r.act_start || r.act_end || r.status === 'Selesai');
    const alasan = clip((req.body || {}).alasan, 600);
    if (realized && alasan.length < 5) return bad(res, 'Syarat ini sudah punya realisasi: tulis alasan penghapusan (minimal 5 huruf).');
    const ids = rows.map((r) => Number(r.id));
    const detail = {
      alasan, steps: rows.map((r) => ({ id: Number(r.id), parent: r.parent_id ? Number(r.parent_id) : null, name: r.name, planStart: ymd(r.plan_start), planEnd: ymd(r.plan_end),
        updEnd: ymd(r.upd_end), actStart: ymd(r.act_start), actEnd: ymd(r.act_end), status: r.status, pic: r.pic, bukti: r.bukti })),
    };
    const client = await db.pool.connect();
    try {
      await client.query('begin');
      await client.query(
        'insert into audit_log (actor_id, actor_name, action, entity, entity_id, detail) values ($1,$2,$3,$4,$5,$6)',
        [req.user.id || null, req.user.username || 'anonim', 'prep_step_delete', 'project', String(pid), JSON.stringify(detail)]
      );
      await client.query('update pres_issues set prep_step_id = null where prep_step_id = any($1)', [ids]);
      await client.query('delete from prep_steps where id = $1', [sid]);
      await client.query('commit');
    } catch (e) {
      await client.query('rollback').catch(() => {});
      throw e;
    } finally { client.release(); }
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ---------------------------------------------------------------- agenda (Tahap 3)
async function prepForWrite(req, res) {
  const pid = K.resolveProjectId(req.params.pid);
  const p = pid && await loadPrep(pid);
  if (!p || !p.active) { res.status(404).json({ ok: false, error: 'Proyek ini belum dipantau.' }); return null; }
  if (!K.scopeOk(req.user, pid)) { deny(res); return null; }
  return p;
}

router.post('/api/persiapan/:pid/agenda', requireUser, async (req, res, next) => {
  try {
    const p = await prepForWrite(req, res);
    if (!p) return;
    const b = req.body || {};
    const title = clip(b.title, 300);
    if (!title) return bad(res, 'Isi nama kegiatan.');
    const kat = CAT_KEYS.includes(b.kategori) ? b.kategori : 'tim';
    const start = optDate(b.start), end = optDate(b.end);
    if (start === undefined || end === undefined) return bad(res, 'Format tanggal tidak valid (YYYY-MM-DD).');
    const unsure = !!b.unsure;
    if (!unsure && !start) return bad(res, 'Isi tanggal kegiatan, atau tandai "Belum ada tanggal pasti".');
    if (start && end && end < start) return bad(res, 'Tanggal selesai tidak boleh sebelum tanggal mulai.');
    if (start && end && days(start, end) > 120) return bad(res, 'Rentang kegiatan paling lama 120 hari.');
    const vals = [title, kat, start, end && end !== start ? end : null, unsure, clip(b.pic, 120), clip(b.note, 600), req.user.username];
    let id;
    if (b.id) {
      const cur = (await db.query('select id from prep_agenda where id = $1 and project_id = $2', [Number(b.id) || 0, p.project_id])).rows[0];
      if (!cur) return res.status(404).json({ ok: false, error: 'Kegiatan tidak ditemukan.' });
      id = (await db.query(`update prep_agenda set title=$1, kategori=$2, tgl_mulai=$3, tgl_selesai=$4, unsure=$5, pic=$6, note=$7, updated_by=$8, updated_at=now()
        where id=$9 returning id`, vals.concat([cur.id]))).rows[0].id;
    } else {
      id = (await db.query(`insert into prep_agenda (project_id, title, kategori, tgl_mulai, tgl_selesai, unsure, pic, note, created_by, updated_by)
        values ($9,$1,$2,$3,$4,$5,$6,$7,$8,$8) returning id`, vals.concat([p.project_id]))).rows[0].id;
    }
    res.json({ ok: true, data: { id: Number(id) } });
  } catch (err) { next(err); }
});

router.post('/api/persiapan/:pid/agenda/:aid(\\d+)/delete', requireUser, async (req, res, next) => {
  try {
    const p = await prepForWrite(req, res);
    if (!p) return;
    const r = await db.query('delete from prep_agenda where id = $1 and project_id = $2', [Number(req.params.aid), p.project_id]);
    if (!r.rowCount) return res.status(404).json({ ok: false, error: 'Kegiatan tidak ditemukan.' });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

router.post('/api/persiapan/:pid/cats', requireUser, async (req, res, next) => {
  try {
    const p = await prepForWrite(req, res);
    if (!p) return;
    const list = Array.isArray((req.body || {}).cats) ? req.body.cats : [];
    const cats = CAT_KEYS.map((k) => { const f = list.find((c) => c && c.key === k); return { key: k, name: clip(f && f.name, 60) }; }).filter((c) => c.name);
    await db.query('update prep_projects set agenda_cats = $2, updated_by = $3, updated_at = now() where project_id = $1', [p.project_id, JSON.stringify(cats), req.user.username]);
    res.json({ ok: true, data: { cats } });
  } catch (err) { next(err); }
});

module.exports = router;
module.exports._test = { compute, phases, upcoming };
