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

const router = express.Router();

// Jadwal update menurut tingkat (disetujui 9 Des 2026): Tinggi tiap hari kerja, Sedang 3 hari kerja, Rendah mingguan.
const UPDATE_EVERY = { Tinggi: 1, Sedang: 3, Rendah: 5 };
const ACTION_ST = ['Belum', 'Proses', 'Selesai'];
const JENIS = ['update', 'nihil', 'koreksi'];
const DAY = 86400000;

const bad = (res, msg) => res.status(400).json({ ok: false, error: msg });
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
  o.actions = { total: Number(r.act_total || 0), done: Number(r.act_done || 0) };
  o.updateCount = Number(r.upd_count || 0);
  return o;
}

const LIST_SQL = `
  select i.*, u.tgl as last_tgl, u.jenis as last_jenis, u.progress as last_progress, u.created_by as last_by,
         coalesce(a.total, 0) as act_total, coalesce(a.done, 0) as act_done, coalesce(c.cnt, 0) as upd_count
    from pres_issues i
    left join lateral (select tgl, jenis, progress, created_by from pres_issue_updates x where x.issue_id = i.id order by x.tgl desc, x.id desc limit 1) u on true
    left join (select issue_id, count(*) as total, count(*) filter (where status = 'Selesai') as done from pres_issue_actions group by issue_id) a on a.issue_id = i.id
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

router.get('/api/isu/:id', requireUser, async (req, res, next) => {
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
        by: x.created_by || '', at: x.created_at,
        groupKey: week != null ? 'W' + week : 'C' + mon,
        groupLabel: week != null ? (week === 0 ? 'Pra-efektif (sebelum Week 1)' : 'Week ' + week) : calLabel(mon),
      };
    });
    const actions = acts.map((a) => ({
      id: Number(a.id), title: a.title, pic: a.pic, target: K.ymd(a.target), status: a.status, bukti: a.bukti,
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

router.post('/api/isu/:id/update', requireUser, async (req, res, next) => {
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
    if (jenis === 'koreksi' && progress.length < 3) return bad(res, 'Tulis isi koreksi.');
    if (target !== curTarget && curTarget && !alasan) return bad(res, 'Batas berubah: isi alasannya.');
    if (status === 'Baru' && cur.status !== 'Baru') status = cur.status; // isu yang sudah diproses tidak kembali ke "Baru"
    const today = jktDay();
    const week = weekOf(projectInfo(cur.project_id), today);
    const client = await db.pool.connect();
    let up;
    try {
      await client.query('begin');
      up = (await client.query(
        `insert into pres_issue_updates (issue_id, tgl, week, jenis, progress, status_before, status_after, next_step, target_before, target_after, alasan, created_by)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) returning id`,
        [cur.id, today, week, jenis, progress, cur.status, status, jenis === 'nihil' ? '' : clip(b.nextStep, 600),
          curTarget || null, target || null, alasan, req.user.username])).rows[0];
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
    res.json({ ok: true, data: { id: Number(up.id), tgl: today, week } });
  } catch (err) { next(err); }
});

router.post('/api/isu/:id/actions', requireUser, async (req, res, next) => {
  try {
    const cur = await issueForWrite(req, res);
    if (!cur) return;
    const b = req.body || {};
    const title = clip(b.title, 300);
    if (!title) return bad(res, 'Isi tindak lanjut wajib diisi.');
    const st = ACTION_ST.includes(b.status) ? b.status : 'Belum';
    if (b.target && !isYmd(b.target)) return bad(res, 'Format batas tidak valid (YYYY-MM-DD).');
    const vals = [title, clip(b.pic, 120), b.target || null, st, clip(b.bukti, 600), req.user.username];
    let row;
    if (b.id) {
      const a = (await db.query('select * from pres_issue_actions where id = $1 and issue_id = $2', [Number(b.id) || 0, cur.id])).rows[0];
      if (!a) return res.status(404).json({ ok: false, error: 'Tindak lanjut tidak ditemukan.' });
      row = (await db.query(
        `update pres_issue_actions set title=$1, pic=$2, target=$3, status=$4, bukti=$5, updated_by=$6, updated_at=now(),
           done_at = case when $4 = 'Selesai' then coalesce(done_at, now()) else null end where id = $7 returning id`, vals.concat([a.id]))).rows[0];
    } else {
      row = (await db.query(
        `insert into pres_issue_actions (issue_id, title, pic, target, status, bukti, created_by, updated_by, done_at)
         values ($7,$1,$2,$3,$4,$5,$6,$6, case when $4 = 'Selesai' then now() else null end) returning id`, vals.concat([cur.id]))).rows[0];
    }
    res.json({ ok: true, data: { id: Number(row.id) } });
  } catch (err) { next(err); }
});

router.post('/api/isu/actions/:aid/delete', requireUser, async (req, res, next) => {
  try {
    const a = (await db.query(
      'select a.id, i.project_id from pres_issue_actions a join pres_issues i on i.id = a.issue_id where a.id = $1', [Number(req.params.aid) || 0])).rows[0];
    if (!a) return res.status(404).json({ ok: false, error: 'Tindak lanjut tidak ditemukan.' });
    if (!K.scopeOk(req.user, a.project_id)) return res.status(403).json({ ok: false, error: 'Anda tidak berhak menghapus tindak lanjut ini.' });
    await db.query('delete from pres_issue_actions where id = $1', [a.id]);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

module.exports = router;
module.exports._test = { addWorkdays, mondayOf, calLabel, weekOf, schedule, jktDay };
