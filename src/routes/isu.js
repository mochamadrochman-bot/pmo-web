'use strict';

/**
 * API Isu Manajemen (9 Des 2026) · halaman ?page=isu
 *
 *   GET  /api/isu                       Daftar isu + update terakhir, jadwal update, tindak lanjut
 *   GET  /api/isu/:id                   Rincian isu + log harian (dikelompokkan per Week/minggu) + tindak lanjut
 *   POST /api/isu/:id/update            Tambah log harian (update / tidak ada perkembangan / koreksi)
 *   POST /api/isu/:id/actions           Tambah / ubah tindak lanjut
 *   POST /api/isu/actions/:aid/delete   Hapus tindak lanjut
 *
 * Isu dibuat & diubah lewat POST /api/pres/issues (satu sumber dengan mode presentasi).
 * Hak akses: kontraktor ditolak; viewer membaca; admin semua proyek; Input/PIC proyeknya (scopeOk).
 * "Hari ini" memakai Asia/Jakarta; hari kerja Senin–Jumat.
 */

const express = require('express');
const db = require('../db');
const store = require('../gas/store');
const pep = require('../lib/pep');
const groups = require('../lib/groups');
const { requireUser, audit } = require('../middleware/auth');
const K = require('./pres').issueKit;
const cache = require('../lib/isu-cache');

const router = express.Router();

// Jadwal update menurut tingkat (disetujui 9 Des 2026): Tinggi tiap hari kerja, Sedang 3 hari kerja, Rendah mingguan.
const UPDATE_EVERY = { Tinggi: 1, Sedang: 3, Rendah: 5 };
const ACTION_ST = ['Belum', 'Proses', 'Selesai'];
const JENIS = ['update', 'nihil', 'koreksi'];
const DAY = 86400000;

const bad = (res, msg) => res.status(400).json({ ok: false, error: msg });
/** 0–100 dibulatkan, atau null bila bukan angka. */
const clampPct = (v) => { if (v === '' || v == null) return null; const n = Number(v); return Number.isFinite(n) && n >= 0 && n <= 100 ? Math.round(n) : null; };
/** Status tindak lanjut mengikuti progres: 100 = Selesai, >0 = Proses (kecuali status diminta tegas). */
function actionStatus(cur, pg, asked) {
  if (pg >= 100) return 'Selesai';
  if (asked && asked !== 'Selesai') return pg > 0 && asked === 'Belum' ? 'Proses' : asked;
  if (pg > 0) return 'Proses';
  return cur === 'Selesai' ? 'Proses' : (cur || 'Belum');
}
const clip = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
const isYmd = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) && !isNaN(Date.parse(String(v) + 'T00:00:00Z'));
const fmtJkt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' });
const jktDay = (t) => fmtJkt.format(t ? new Date(t) : new Date());
const toUtc = (s) => Date.parse(s + 'T00:00:00Z');
const fromUtc = (ms) => new Date(ms).toISOString().slice(0, 10);
const dow = (s) => new Date(toUtc(s)).getUTCDay();
const daysBetween = (a, b) => Math.round((toUtc(b) - toUtc(a)) / DAY);
const isWorkday = (s) => { const d = dow(s); return d >= 1 && d <= 5; };

function addWorkdays(s, n) {
  let ms = toUtc(s);
  let left = n;
  while (left > 0) {
    ms += DAY;
    const d = new Date(ms).getUTCDay();
    if (d >= 1 && d <= 5) left--;
  }
  return fromUtc(ms);
}
/** Senin dari minggu kalender tanggal s. */
function mondayOf(s) {
  const d = dow(s);
  return fromUtc(toUtc(s) - ((d + 6) % 7) * DAY);
}
const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
function calLabel(mon) {
  const a = new Date(toUtc(mon)), b = new Date(toUtc(mon) + 6 * DAY);
  const left = a.getUTCMonth() === b.getUTCMonth() ? String(a.getUTCDate()) : a.getUTCDate() + ' ' + BLN[a.getUTCMonth()];
  return 'Minggu ' + left + '–' + b.getUTCDate() + ' ' + BLN[b.getUTCMonth()] + ' ' + b.getUTCFullYear();
}

/** Profil proyek: tanggal mulai (EFEKTIF_DATE_START) & tahap. Baseline dianggap ada bila tanggal mulai terisi dan bukan Persiapan. */
function projectInfo(pid, cache) {
  if (cache && cache.has(pid)) return cache.get(pid);
  let info = { startDate: '', stage: '', baseline: false };
  try {
    const p = pep.readMonthlyProfile(store.book(), pid) || {};
    const start = isYmd(p.startDate) ? p.startDate : '';
    info = { startDate: start, stage: p.stage || '', baseline: !!start && p.stage !== 'PERSIAPAN' };
  } catch (e) { /* proyek tanpa DATA BULANAN: dikelompokkan per minggu kalender */ }
  if (cache) cache.set(pid, info);
  return info;
}
/** Nomor Week proyek dari tanggal (0 = sebelum tanggal mulai / Pra-efektif). null bila belum ada baseline. */
function weekOf(info, tgl) {
  if (!info || !info.baseline || !tgl) return null;
  const d = daysBetween(info.startDate, tgl);
  return d < 0 ? 0 : Math.floor(d / 7) + 1;
}

function projectNames() {
  const m = {};
  K.allProjects().forEach((p) => { m[p.id] = p.name; });
  return m;
}
const canRead = (u) => !!u && !K.isKtr(u);

/** Jadwal update: dasar = update terakhir (atau tanggal dibuat). */
function schedule(row, today) {
  const open = row.status !== 'Selesai';
  const created = jktDay(row.created_at);
  const base = row.last_tgl ? K.ymd(row.last_tgl) : created;
  const every = UPDATE_EVERY[row.severity] || 3;
  const nextDue = addWorkdays(base, every);
  const target = K.ymd(row.target);
  return {
    open,
    created,
    nextDue: open ? nextDue : '',
    needUpdate: open && today >= nextDue,
    lateDays: open && today > nextDue ? daysBetween(nextDue, today) : 0,
    overdue: open && !!target && target < today,
    ageDays: Math.max(0, daysBetween(created, open ? today : jktDay(row.closed_at || row.updated_at))),
    updateEvery: every,
  };
}

function rowOut(r, u, names, today) {
  const o = Object.assign(K.issueOut(r, u), { projectName: names[r.project_id] || r.project_id }, schedule(r, today));
  o.lastUpdate = r.last_tgl ? { tgl: K.ymd(r.last_tgl), jenis: r.last_jenis, progress: r.last_progress || '', by: r.last_by || '' } : null;
  const total = Number(r.act_total || 0);
  // Progres isu: rata-rata progres rencana tindak lanjut; isu Selesai = 100 %.
  o.actions = { total, done: Number(r.act_done || 0), progress: r.status === 'Selesai' ? 100 : (total ? Math.round(Number(r.act_avg || 0)) : null) };
  o.updateCount = Number(r.upd_count || 0);
  return o;
}

const LIST_SQL = `
  select i.*, u.tgl as last_tgl, u.jenis as last_jenis, u.progress as last_progress, u.created_by as last_by,
         coalesce(a.total, 0) as act_total, coalesce(a.done, 0) as act_done, a.avg_prog as act_avg, coalesce(c.cnt, 0) as upd_count
    from pres_issues i
    left join lateral (select tgl, jenis, progress, created_by from pres_issue_updates x where x.issue_id = i.id order by x.tgl desc, x.id desc limit 1) u on true
    left join (select issue_id, count(*) as total, count(*) filter (where status = 'Selesai') as done, avg(progress) as avg_prog from pres_issue_actions group by issue_id) a on a.issue_id = i.id
    left join (select issue_id, count(*) as cnt from pres_issue_updates group by issue_id) c on c.issue_id = i.id`;

async function loadIssue(id) {
  const r = await db.query(LIST_SQL + ' where i.id = $1', [id]);
  return r.rows[0] || null;
}

router.get('/api/isu', requireUser, async (req, res, next) => {
  try {
    if (!canRead(req.user)) return res.status(403).json({ ok: false, error: 'Isu Manajemen tidak tersedia untuk akun ini.' });
    const days = Math.max(7, Math.min(365, Number(req.query.days) || 90));
    const pid = K.resolveProjectId(req.query.project) || '';
    const r = await db.query(LIST_SQL + ` where i.status <> 'Selesai' or i.closed_at is null or i.closed_at >= now() - ($1::int * interval '1 day')
      order by i.created_at desc, i.id desc`, [days]);
    let rows = r.rows;
    if (pid) rows = rows.filter((x) => x.project_id === pid || ((groups.get(x.project_id) || {}).parent === pid));
    const names = projectNames();
    const today = jktDay();
    const issues = rows.map((x) => rowOut(x, req.user, names, today));
    const weekAgo = fromUtc(toUtc(today) - 7 * DAY);
    const stats = {
      open: issues.filter((x) => x.open).length,
      needUpdate: issues.filter((x) => x.needUpdate).length,
      overdue: issues.filter((x) => x.overdue).length,
      closed7: issues.filter((x) => !x.open && x.closedAt && jktDay(x.closedAt) > weekAgo).length,
    };
    const projects = K.allProjects().map((p) => ({ id: p.id, name: p.name }));
    res.json({ ok: true, data: {
      today, workday: isWorkday(today), issues, stats, projects,
      allowedProjects: K.canManageAny(req.user) ? K.allowedProjects(req.user) : [],
      canWrite: K.canManageAny(req.user) && K.allowedProjects(req.user).length > 0,
      isAdmin: K.isAdmin(req.user),
      options: { categories: K.ISSUE_CAT, severities: K.ISSUE_SEV, statuses: K.ISSUE_ST, bidang: K.ISSUE_BIDANG, actionStatuses: ACTION_ST, updateEvery: UPDATE_EVERY },
    } });
  } catch (err) { next(err); }
});

router.get('/api/isu/:id(\\d+)', requireUser, async (req, res, next) => {
  try {
    if (!canRead(req.user)) return res.status(403).json({ ok: false, error: 'Isu Manajemen tidak tersedia untuk akun ini.' });
    const id = Number(req.params.id) || 0;
    const row = await loadIssue(id);
    if (!row) return res.status(404).json({ ok: false, error: 'Isu tidak ditemukan.' });
    const today = jktDay();
    const issue = rowOut(row, req.user, projectNames(), today);
    const info = projectInfo(row.project_id);
    const ups = (await db.query('select * from pres_issue_updates where issue_id = $1 order by tgl desc, id desc', [id])).rows;
    const acts = (await db.query('select * from pres_issue_actions where issue_id = $1 order by id', [id])).rows;
    const updates = ups.map((x) => {
      const tgl = K.ymd(x.tgl);
      const week = x.week != null ? Number(x.week) : weekOf(info, tgl);
      const mon = mondayOf(tgl);
      return {
        id: Number(x.id), tgl, week, jenis: x.jenis, progress: x.progress, statusBefore: x.status_before, statusAfter: x.status_after,
        nextStep: x.next_step, targetBefore: K.ymd(x.target_before), targetAfter: K.ymd(x.target_after), alasan: x.alasan,
        actChanges: Array.isArray(x.act_changes) ? x.act_changes : [],
        by: x.created_by || '', at: x.created_at,
        groupKey: week != null ? 'W' + week : 'C' + mon,
        groupLabel: week != null ? (week === 0 ? 'Pra-efektif (sebelum Week 1)' : 'Week ' + week) : calLabel(mon),
      };
    });
    const actions = acts.map((a) => ({
      id: Number(a.id), title: a.title, pic: a.pic, target: K.ymd(a.target), status: a.status, bukti: a.bukti, progress: Number(a.progress || 0),
      doneAt: a.done_at, by: a.updated_by || a.created_by || '', late: a.status !== 'Selesai' && !!a.target && K.ymd(a.target) < today,
    }));
    res.json({ ok: true, data: {
      today, issue, updates, actions,
      project: { id: row.project_id, startDate: info.startDate, stage: info.stage, baseline: info.baseline, weekNow: weekOf(info, today) },
    } });
  } catch (err) { next(err); }
});

async function issueForWrite(req, res) {
  const id = Number(req.params.id) || 0;
  const cur = (await db.query('select * from pres_issues where id = $1', [id])).rows[0];
  if (!cur) { res.status(404).json({ ok: false, error: 'Isu tidak ditemukan.' }); return null; }
  if (!K.scopeOk(req.user, cur.project_id)) { res.status(403).json({ ok: false, error: 'Anda hanya dapat memperbarui isu proyek Anda sendiri.' }); return null; }
  return cur;
}

router.post('/api/isu/:id(\\d+)/update', requireUser, async (req, res, next) => {
  try {
    const cur = await issueForWrite(req, res);
    if (!cur) return;
    const b = req.body || {};
    const jenis = JENIS.includes(b.jenis) ? b.jenis : 'update';
    const progress = clip(b.progress, 1500);
    const curTarget = K.ymd(cur.target);
    let status = jenis === 'update' && K.ISSUE_ST.includes(b.status) ? b.status : cur.status;
    let target = curTarget;
    if (jenis === 'update' && b.target !== undefined) {
      if (b.target === '' || b.target === null) target = '';
      else if (isYmd(b.target)) target = String(b.target);
      else return bad(res, 'Format batas tidak valid (YYYY-MM-DD).');
    }
    const alasan = clip(b.alasan, 600);
    if (jenis === 'update' && progress.length < 3) return bad(res, 'Tulis perkembangan isu hari ini.');
    if (b.actions !== undefined && !Array.isArray(b.actions)) return bad(res, 'Format progres tindak lanjut tidak valid.');
    if (jenis === 'koreksi' && progress.length < 3) return bad(res, 'Tulis isi koreksi.');
    if (target !== curTarget && curTarget && !alasan) return bad(res, 'Batas berubah: isi alasannya.');
    if (status === 'Baru' && cur.status !== 'Baru') status = cur.status; // isu yang sudah diproses tidak kembali ke "Baru"
    const today = jktDay();
    const week = weekOf(projectInfo(cur.project_id), today);
    // Progres rencana tindak lanjut yang diubah bersama update harian (hanya jenis "update").
    const want = new Map();
    if (jenis === 'update' && Array.isArray(b.actions)) {
      for (const a of b.actions.slice(0, 50)) {
        const id = Number(a && a.id); const pg = clampPct(a && a.progress);
        if (!id || pg == null) return bad(res, 'Progres tindak lanjut harus angka 0–100.');
        want.set(id, pg);
      }
    }
    const client = await db.pool.connect();
    let up;
    try {
      await client.query('begin');
      const changes = [];
      if (want.size) {
        const acts = (await client.query('select id, title, progress, status from pres_issue_actions where issue_id = $1 for update', [cur.id])).rows;
        for (const a of acts) {
          const to = want.get(Number(a.id));
          if (to == null || to === Number(a.progress)) continue;
          const st = actionStatus(a.status, to, null);
          await client.query(
            `update pres_issue_actions set progress = $1, status = $2, updated_by = $3, updated_at = now(),
               done_at = case when $2 = 'Selesai' then coalesce(done_at, now()) else null end where id = $4`,
            [to, st, req.user.username, a.id]);
          changes.push({ id: Number(a.id), title: a.title, from: Number(a.progress), to });
        }
      }
      up = (await client.query(
        `insert into pres_issue_updates (issue_id, tgl, week, jenis, progress, status_before, status_after, next_step, target_before, target_after, alasan, created_by, act_changes)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) returning id`,
        [cur.id, today, week, jenis, progress, cur.status, status, jenis === 'nihil' ? '' : clip(b.nextStep, 600),
          curTarget || null, target || null, alasan, req.user.username, JSON.stringify(changes)])).rows[0];
      if (status !== cur.status || target !== curTarget) {
        await client.query(
          `update pres_issues set status = $1, target = $2, updated_by = $3, updated_at = now(),
             closed_at = case when $1 = 'Selesai' then coalesce(closed_at, now()) else null end where id = $4`,
          [status, target || null, req.user.username, cur.id]);
      }
      await client.query('commit');
    } catch (e) {
      await client.query('rollback').catch(() => {});
      throw e;
    } finally {
      client.release();
    }
    audit(req.user, 'isu_update', 'pres_issue', cur.id, { jenis, status, target: target || null });
    cache.refreshSoon();
    res.json({ ok: true, data: { id: Number(up.id), tgl: today, week } });
  } catch (err) { next(err); }
});

router.post('/api/isu/:id(\\d+)/actions', requireUser, async (req, res, next) => {
  try {
    const cur = await issueForWrite(req, res);
    if (!cur) return;
    const b = req.body || {};
    const title = clip(b.title, 300);
    if (!title) return bad(res, 'Isi tindak lanjut wajib diisi.');
    if (b.target && !isYmd(b.target)) return bad(res, 'Format batas tidak valid (YYYY-MM-DD).');
    if (b.progress !== undefined && b.progress !== '' && clampPct(b.progress) == null) return bad(res, 'Progres harus angka 0–100.');
    let prev = null;
    if (b.id) {
      prev = (await db.query('select * from pres_issue_actions where id = $1 and issue_id = $2', [Number(b.id) || 0, cur.id])).rows[0];
      if (!prev) return res.status(404).json({ ok: false, error: 'Tindak lanjut tidak ditemukan.' });
    }
    const reqSt = ACTION_ST.includes(b.status) ? b.status : null;
    let pg = clampPct(b.progress);
    if (pg == null) pg = prev ? Number(prev.progress || 0) : 0;
    if (reqSt === 'Selesai') pg = 100;
    else if (reqSt && pg >= 100) pg = 90; // dibuka kembali dari Selesai
    const st = actionStatus(reqSt || (prev ? prev.status : 'Belum'), pg, reqSt);
    const vals = [title, clip(b.pic, 120), b.target || null, st, clip(b.bukti, 600), req.user.username, pg];
    let row;
    if (prev) {
      row = (await db.query(
        `update pres_issue_actions set title=$1, pic=$2, target=$3, status=$4, bukti=$5, updated_by=$6, progress=$7, updated_at=now(),
           done_at = case when $4 = 'Selesai' then coalesce(done_at, now()) else null end where id = $8 returning id`, vals.concat([prev.id]))).rows[0];
    } else {
      row = (await db.query(
        `insert into pres_issue_actions (issue_id, title, pic, target, status, bukti, created_by, updated_by, progress, done_at)
         values ($8,$1,$2,$3,$4,$5,$6,$6,$7, case when $4 = 'Selesai' then now() else null end) returning id`, vals.concat([cur.id]))).rows[0];
    }
    cache.refreshSoon();
    res.json({ ok: true, data: { id: Number(row.id), progress: pg, status: st } });
  } catch (err) { next(err); }
});

router.post('/api/isu/actions/:aid(\\d+)/delete', requireUser, async (req, res, next) => {
  try {
    const a = (await db.query(
      'select a.id, i.project_id from pres_issue_actions a join pres_issues i on i.id = a.issue_id where a.id = $1', [Number(req.params.aid) || 0])).rows[0];
    if (!a) return res.status(404).json({ ok: false, error: 'Tindak lanjut tidak ditemukan.' });
    if (!K.scopeOk(req.user, a.project_id)) return res.status(403).json({ ok: false, error: 'Anda tidak berhak menghapus tindak lanjut ini.' });
    await db.query('delete from pres_issue_actions where id = $1', [a.id]);
    cache.refreshSoon();
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ---------------------------------------------------------------- sambungan Weekly Progress
// Week n = tanggal mulai + 7(n-1) s.d. +6 hari. Isu yang terbuka kapan saja dalam Week tersebut ditampilkan
// di Concern item bidangnya (kecuali centangnya dihilangkan di Input). Status dibaca dari log harian per akhir Week.
function weekRange(info, week) {
  const from = fromUtc(toUtc(info.startDate) + (week - 1) * 7 * DAY);
  return { from, to: fromUtc(toUtc(from) + 6 * DAY) };
}
function workdaysIn(a, b) {
  let n = 0;
  for (let ms = toUtc(a); ms <= toUtc(b); ms += DAY) { const d = new Date(ms).getUTCDay(); if (d >= 1 && d <= 5) n++; }
  return n;
}
function familyOf(pid) {
  return [pid].concat(K.allProjects().map((p) => p.id).filter((id) => id !== pid && (groups.get(id) || {}).parent === pid));
}
const SNAP_AFTER_DAYS = 7;

async function weeklyData(pid, week, opts) {
  const info = projectInfo(pid);
  const today = jktDay();
  const base = { project: pid, week, baseline: info.baseline, stage: info.stage, today };
  if (!info.baseline) return base;
  const range = weekRange(info, week);
  const useLatest = !!(opts && opts.latest);
  const effTo = useLatest && today > range.to ? today : range.to;
  const lockable = !useLatest && daysBetween(range.to, today) > SNAP_AFTER_DAYS;
  if (!opts.live && !useLatest) {
    const snap = (await db.query('select data, locked_at from pres_issue_weekly_snap where project_id = $1 and week = $2', [pid, week])).rows[0];
    if (snap) return Object.assign({}, snap.data, { locked: true, lockedAt: snap.locked_at, today });
  }
  const fam = familyOf(pid);
  const issues = (await db.query('select * from pres_issues where project_id = any($1) order by id', [fam])).rows;
  const ids = issues.map((x) => Number(x.id));
  const ups = ids.length ? (await db.query(
    `select issue_id, tgl, jenis, progress, status_before, status_after, created_by from pres_issue_updates
      where issue_id = any($1) and tgl <= $2 order by tgl, id`, [ids, effTo])).rows : [];
  const acts = ids.length ? (await db.query('select * from pres_issue_actions where issue_id = any($1) order by id', [ids])).rows : [];
  const incl = new Map((await db.query('select issue_id, included from pres_issue_weekly where project_id = $1 and week = $2', [pid, week])).rows
    .map((r) => [Number(r.issue_id), r.included]));
  const names = projectNames();
  const upsBy = new Map(); ups.forEach((u) => { const k = Number(u.issue_id); if (!upsBy.has(k)) upsBy.set(k, []); upsBy.get(k).push(Object.assign(u, { tgl: K.ymd(u.tgl) })); });
  const actBy = new Map(); acts.forEach((a) => { const k = Number(a.issue_id); if (!actBy.has(k)) actBy.set(k, []); actBy.get(k).push(a); });

  const rows = issues.map((x) => {
    const c = jktDay(x.created_at);
    const cl = x.closed_at ? jktDay(x.closed_at) : (x.status === 'Selesai' ? jktDay(x.updated_at) : '');
    const list = upsBy.get(Number(x.id)) || [];
    const statusAt = (d) => {
      const before = list.filter((u) => u.tgl <= d);
      if (before.length) return before[before.length - 1].status_after || x.status;
      if (cl && cl <= d) return 'Selesai';
      if (list.length) return list[0].status_before || 'Baru';
      return x.status === 'Selesai' ? 'Proses' : x.status;
    };
    return { x, c, cl, list, statusAt };
  });
  // Opsi A (11 Des): pada Week terbaru yang sedang dibuka (latest=1), isu yang baru diinput setelah tanggal akhir
  // Week tersebut tetapi masih terbuka saat ini tetap ditampilkan agar langsung terlihat di Weekly & rapat mingguan.
  const inWeek = rows.filter((r) => (r.c <= range.to && (!r.cl || r.cl >= range.from)) || (useLatest && r.c > range.to && !r.cl));
  const hasCarryOpen = useLatest && inWeek.some((r) => r.c > range.to);
  const items = inWeek.map((r) => {
    const x = r.x;
    const wkEnd = r.c > range.to ? effTo : range.to;
    const wk = r.list.filter((u) => u.tgl >= range.from && u.tgl <= wkEnd);
    const last = r.list.filter((u) => u.jenis !== 'nihil' && u.progress).pop();
    const al = actBy.get(Number(x.id)) || [];
    const every = UPDATE_EVERY[x.severity] || 3;
    const wdEnd = r.cl && r.cl < wkEnd ? r.cl : (today < wkEnd ? today : wkEnd);
    const wd = workdaysIn(r.c > range.from ? fromUtc(toUtc(r.c) + DAY) : range.from, wdEnd);
    return {
      id: Number(x.id), project: x.project_id, projectName: names[x.project_id] || x.project_id,
      title: x.title, bidang: x.bidang || 'Umum', category: x.category, severity: x.severity, pic: x.pic, target: K.ymd(x.target),
      statusStart: r.c < range.from ? r.statusAt(fromUtc(toUtc(range.from) - DAY)) : '', statusEnd: r.statusAt(effTo),
      isNew: r.c >= range.from, closedInWeek: !!r.cl && r.cl <= effTo,
      updates: wk.length, expected: Math.floor(wd / every), lastProgress: last ? last.progress : '', lastTgl: last ? last.tgl : '',
      progress: x.status === 'Selesai' && r.cl && r.cl <= effTo ? 100 : (al.length ? Math.round(al.reduce((t, a) => t + Number(a.progress || 0), 0) / al.length) : null),
      actions: al.map((a) => ({ title: a.title, pic: a.pic, target: K.ymd(a.target), progress: Number(a.progress || 0), status: a.status })),
      included: incl.has(Number(x.id)) ? !!incl.get(Number(x.id)) : true,
    };
  });
  const sevRank = { Tinggi: 0, Sedang: 1, Rendah: 2 };
  items.sort((a, b) => (a.closedInWeek - b.closedInWeek) || (sevRank[a.severity] - sevRank[b.severity]) || a.id - b.id);
  const openStart = rows.filter((r) => r.c < range.from && !(r.cl && r.cl < range.from)).length;
  const recap = {
    openStart,
    added: inWeek.filter((r) => r.c >= range.from).length,
    closed: rows.filter((r) => r.cl && r.cl >= range.from && r.cl <= effTo).length,
    openEnd: inWeek.filter((r) => !(r.cl && r.cl <= effTo)).length,
    updates: items.reduce((t, i) => t + i.updates, 0),
    expected: items.filter((i) => !i.closedInWeek || i.updates).reduce((t, i) => t + i.expected, 0),
  };
  const series = [];
  for (let w = Math.max(1, week - 25); w <= week; w++) {
    const e = weekRange(info, w).to;
    series.push({ week: w, open: rows.filter((r) => r.c <= e && !(r.cl && r.cl <= e)).length, closed: rows.filter((r) => r.cl && r.cl <= e && r.c <= e).length });
  }
  const out = Object.assign(base, { range, items, recap, series, locked: false, lockable, liveLatest: hasCarryOpen });
  if (!opts.live && lockable) {
    await db.query(`insert into pres_issue_weekly_snap (project_id, week, data) values ($1, $2, $3) on conflict (project_id, week) do nothing`,
      [pid, week, JSON.stringify(Object.assign({}, out, { today: undefined }))]);
  }
  return out;
}

router.get('/api/isu/weekly', requireUser, async (req, res, next) => {
  try {
    if (!canRead(req.user)) return res.status(403).json({ ok: false, error: 'Isu Manajemen tidak tersedia untuk akun ini.' });
    const pid = K.resolveProjectId(req.query.project);
    if (!pid) return bad(res, 'Proyek tidak dikenal.');
    const week = Math.floor(Number(req.query.week));
    if (!(week >= 1 && week <= 600)) return bad(res, 'Week tidak valid.');
    const live = req.query.mode === 'input';
    const latest = req.query.latest === '1' || req.query.latest === 'true';
    const d = await weeklyData(pid, week, { live, latest });
    if (live && d.baseline && !latest) {
      const snap = (await db.query('select 1 from pres_issue_weekly_snap where project_id = $1 and week = $2', [pid, week])).rows[0];
      d.locked = !!snap;
    }
    d.canEdit = K.scopeOk(req.user, pid);
    res.json({ ok: true, data: d });
  } catch (err) { next(err); }
});

router.post('/api/isu/weekly/include', requireUser, async (req, res, next) => {
  try {
    const b = req.body || {};
    const pid = K.resolveProjectId(b.project);
    if (!pid || !K.scopeOk(req.user, pid)) return res.status(403).json({ ok: false, error: 'Anda hanya dapat mengatur isu Weekly proyek Anda sendiri.' });
    const week = Math.floor(Number(b.week));
    if (!(week >= 1 && week <= 600)) return bad(res, 'Week tidak valid.');
    const iid = Number(b.issueId) || 0;
    const iss = (await db.query('select project_id from pres_issues where id = $1', [iid])).rows[0];
    if (!iss || familyOf(pid).indexOf(iss.project_id) < 0) return res.status(404).json({ ok: false, error: 'Isu tidak ditemukan di proyek ini.' });
    await db.query(
      `insert into pres_issue_weekly (project_id, week, issue_id, included, set_by, set_at) values ($1,$2,$3,$4,$5, now())
       on conflict (project_id, week, issue_id) do update set included = excluded.included, set_by = excluded.set_by, set_at = now()`,
      [pid, week, iid, b.included !== false, req.user.username]);
    // Salinan Week itu dibuat ulang dari data terkini saat dibuka lagi.
    const del = await db.query('delete from pres_issue_weekly_snap where project_id = $1 and week = $2', [pid, week]);
    res.json({ ok: true, data: { included: b.included !== false, resnap: del.rowCount > 0 } });
  } catch (err) { next(err); }
});

// ---------------------------------------------------------------- pengingat lonceng
cache.setLoader(async () => {
  const today = jktDay();
  const r = await db.query(LIST_SQL + ` where i.status <> 'Selesai'`);
  return r.rows.map((x) => Object.assign({ x }, schedule(x, today)))
    .filter((o) => o.needUpdate)
    .map((o) => ({ id: Number(o.x.id), project: o.x.project_id, title: o.x.title, severity: o.x.severity, lateDays: o.lateDays, nextDue: o.nextDue, today }));
});

module.exports = router;
module.exports._test = { addWorkdays, mondayOf, calLabel, weekOf, schedule, jktDay };
