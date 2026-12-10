'use strict';

/**
 * API Early Work · Proyek Persiapan Tahap 5 (9 Des 2026) · tab "Early work" di ?page=persiapan
 * Konsep: claude/konsep-proyek-persiapan.md §5A. Mode Mandiri: tahap dan bobot sendiri, tanpa baseline EPCC,
 * tidak menulis ke EPCC Control maupun Week 1.
 *
 *   GET  /api/early/:pid                               Paket + tahap + rencana per EW + izin mulai + isian EW, terhitung
 *   POST /api/early/:pid/packages                      Tambah / ubah paket (tahap, bobot = 100, rencana kumulatif per EW)
 *   POST /api/early/:pid/packages/:id/delete           Hapus paket (hanya bila belum ada isian EW)
 *   POST /api/early/:pid/packages/:id/permit           Satu pemeriksaan izin mulai (k3 | akses | alat | titik), bukti wajib bila selesai
 *   POST /api/early/:pid/packages/:id/override         Pengecualian izin mulai (Admin, alasan) atau hapus pengecualian
 *   POST /api/early/:pid/packages/:id/status           Pengadaan → Menunggu izin mulai → Berjalan → Selesai; Ditahan dengan alasan
 *   POST /api/early/:pid/packages/:id/weekly           Isian EW: progres kumulatif per tahap, tenaga kerja, jam kerja, kecelakaan,
 *                                                      safety talk, kendala, tindak lanjut, foto
 *   POST /api/early/:pid/packages/:id/weekly/:ew/delete Hapus EW terakhir
 *
 * Progres paket = Σ(bobot × kumulatif tahap) / Σ bobot. Contoh §5A: Mobilisasi 10 × 100% + Bor & sondir 60 × 45% = 37%.
 * EW-1 = minggu (Senin–Minggu) yang memuat rencana mulai. Status deviasi sama dengan Weekly: ≥ 0 sesuai, > −5 terlambat, selain itu kritis.
 * Hak akses: kontraktor ditolak; viewer membaca; Admin semua; Input/PIC proyeknya (scopeOk). Pengecualian izin hanya Admin.
 */

const express = require('express');
const db = require('../db');
const { requireUser, audit } = require('../middleware/auth');
const K = require('./pres').issueKit;

const router = express.Router();
const DAY = 86400000;
const CHECKS = [
  { key: 'k3', name: 'Rencana K3 dan izin kerja disetujui' },
  { key: 'akses', name: 'Akses lokasi tersedia' },
  { key: 'alat', name: 'Alat sudah diinspeksi' },
  { key: 'titik', name: 'Titik kerja disetujui' },
];
const STATUS = ['PENGADAAN', 'MENUNGGU_IZIN', 'BERJALAN', 'SELESAI', 'DITAHAN'];
const STATUS_LABEL = { PENGADAAN: 'Pengadaan', MENUNGGU_IZIN: 'Menunggu izin mulai', BERJALAN: 'Berjalan', SELESAI: 'Selesai', DITAHAN: 'Ditahan' };

const bad = (res, msg) => res.status(400).json({ ok: false, error: msg });
const deny = (res, msg) => res.status(403).json({ ok: false, error: msg || 'Anda hanya dapat mengubah early work proyek Anda sendiri.' });
const clip = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
const isYmd = (v) => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) && !isNaN(Date.parse(String(v) + 'T00:00:00Z'));
const fmtJkt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' });
const today = () => fmtJkt.format(new Date());
const ymd = K.ymd;
const toUtc = (s) => Date.parse(s + 'T00:00:00Z');
const fromUtc = (ms) => new Date(ms).toISOString().slice(0, 10);
const monday = (s) => { const t = toUtc(s); const dow = (new Date(t).getUTCDay() + 6) % 7; return t - dow * DAY; };
const canRead = (u) => !!u && !K.isKtr(u);
const r2 = (v) => Math.round(v * 100) / 100;
const num = (v) => (v === '' || v == null ? null : Number(v));

/** Nomor EW untuk tanggal s (EW-1 = minggu yang memuat rencana mulai). */
function ewOf(start, s) { return start && s ? Math.floor((monday(s) - monday(start)) / (7 * DAY)) + 1 : null; }
/** Rentang tanggal EW n (Senin–Minggu). */
function ewRange(start, n) { if (!start) return null; const a = monday(start) + (n - 1) * 7 * DAY; return { from: fromUtc(a), to: fromUtc(a + 6 * DAY) }; }
function devStatus(d) { return d == null ? '' : d >= 0 ? 'sesuai' : d > -5 ? 'terlambat' : 'kritis'; }

function overall(stages, prog) {
  const tot = stages.reduce((m, s) => m + Number(s.bobot || 0), 0);
  if (!tot) return 0;
  return stages.reduce((m, s) => m + Number(s.bobot || 0) * Number(prog[s.id] || 0), 0) / tot;
}

async function loadAll(pid) {
  const pk = (await db.query('select * from early_packages where project_id = $1 order by urut, id', [pid])).rows;
  if (!pk.length) return [];
  const ids = pk.map((p) => p.id);
  const st = (await db.query('select * from early_stages where package_id = any($1) order by urut, id', [ids])).rows;
  const pl = (await db.query('select * from early_plan where package_id = any($1) order by ew', [ids])).rows;
  const pm = (await db.query('select * from early_permits where package_id = any($1)', [ids])).rows;
  const wk = (await db.query('select * from early_weekly where package_id = any($1) order by ew', [ids])).rows;
  return pk.map((p) => ({ p, stages: st.filter((x) => x.package_id === p.id), plan: pl.filter((x) => x.package_id === p.id), permits: pm.filter((x) => x.package_id === p.id), weekly: wk.filter((x) => x.package_id === p.id) }));
}

function shape(x, t) {
  const p = x.p;
  const start = ymd(p.plan_start);
  const stages = x.stages.map((s) => ({ id: Number(s.id), name: s.name, bobot: Number(s.bobot) }));
  const plan = x.plan.map((r) => ({ ew: r.ew, pct: Number(r.plan_pct) }));
  const planAt = (ew) => { let v = null; plan.forEach((r) => { if (r.ew <= ew) v = r.pct; }); return v == null ? (plan.length ? 0 : null) : v; };
  // kumulatif per tahap terbawa ke EW berikutnya bila tidak diisi
  const carry = {};
  const weekly = x.weekly.map((w) => {
    const prog = w.progress || {};
    stages.forEach((s) => { if (prog[s.id] != null && prog[s.id] !== '') carry[s.id] = Number(prog[s.id]); });
    const cum = {}; stages.forEach((s) => { cum[s.id] = carry[s.id] || 0; });
    const actual = r2(overall(stages, cum));
    const pl = planAt(w.ew);
    return {
      ew: w.ew, range: ewRange(start, w.ew), progress: cum, actual, plan: pl, deviation: pl == null ? null : r2(actual - pl),
      tenagaKerja: w.tenaga_kerja, jamKerja: w.jam_kerja == null ? null : Number(w.jam_kerja), kecelakaan: w.kecelakaan, safetyTalk: w.safety_talk,
      kendala: w.kendala, tindakLanjut: w.tindak_lanjut, foto: Array.isArray(w.foto) ? w.foto : [], by: w.updated_by || w.created_by || '', at: w.updated_at,
    };
  });
  const last = weekly[weekly.length - 1] || null;
  const permits = CHECKS.map((c) => {
    const r = x.permits.find((y) => y.check_key === c.key) || {};
    return { key: c.key, name: c.name, done: !!r.done, bukti: r.bukti || '', tanggal: ymd(r.tanggal), catatan: r.catatan || '', by: r.by_user || '' };
  });
  const permitOk = permits.every((c) => c.done) || !!p.permit_override;
  const ewNow = start ? ewOf(start, t) : null;
  const k3 = weekly.reduce((m, w) => ({ jam: m.jam + (w.jamKerja || 0), celaka: m.celaka + (w.kecelakaan || 0), talk: m.talk + (w.safetyTalk || 0) }), { jam: 0, celaka: 0, talk: 0 });
  return {
    id: Number(p.id), name: p.name, mode: p.mode, status: p.status, statusLabel: STATUS_LABEL[p.status] || p.status, statusNote: p.status_note,
    pelaksana: p.pelaksana, pic: p.pic, planStart: start, planEnd: ymd(p.plan_end), actStart: ymd(p.act_start), actEnd: ymd(p.act_end), note: p.note,
    permitOverride: p.permit_override, permitOverrideBy: p.permit_override_by || '',
    stages, plan, permits, permitOk, permitDone: permits.filter((c) => c.done).length,
    weekly, ewNow, nextEw: last ? last.ew + 1 : 1,
    actual: last ? last.actual : 0, planNow: last ? last.plan : (ewNow ? planAt(Math.max(ewNow, 0)) : null),
    deviation: last ? last.deviation : null, devStatus: devStatus(last ? last.deviation : null), lastEw: last ? last.ew : null,
    k3: { jamKerja: r2(k3.jam), kecelakaan: k3.celaka, safetyTalk: k3.talk, tenagaKerja: last ? last.tenagaKerja : null },
    updatedBy: p.updated_by || '', updatedAt: p.updated_at,
  };
}

async function pkgFor(req, res) {
  if (!canRead(req.user)) { res.status(403).json({ ok: false, error: 'Early work tidak tersedia untuk akun ini.' }); return null; }
  const pid = K.resolveProjectId(req.params.pid);
  if (!pid) { bad(res, 'Proyek tidak dikenal.'); return null; }
  if (!K.scopeOk(req.user, pid)) { deny(res); return null; }
  const id = Number(req.params.id);
  const p = (await db.query('select * from early_packages where id = $1 and project_id = $2', [id, pid])).rows[0];
  if (!p) { bad(res, 'Paket early work tidak ditemukan.'); return null; }
  return { pid, p };
}

// ---------------------------------------------------------------- baca
router.get('/api/early/:pid', requireUser, async (req, res, next) => {
  try {
    if (!canRead(req.user)) return res.status(403).json({ ok: false, error: 'Early work tidak tersedia untuk akun ini.' });
    const pid = K.resolveProjectId(req.params.pid);
    if (!pid) return bad(res, 'Proyek tidak dikenal.');
    const t = today();
    const list = (await loadAll(pid)).map((x) => shape(x, t));
    res.json({ ok: true, data: { today: t, packages: list, checks: CHECKS, statuses: STATUS.map((s) => ({ key: s, name: STATUS_LABEL[s] })),
      canEdit: K.scopeOk(req.user, pid), isAdmin: K.isAdmin(req.user) } });
  } catch (err) { next(err); }
});

// ---------------------------------------------------------------- paket
router.post('/api/early/:pid/packages', requireUser, async (req, res, next) => {
  try {
    if (!canRead(req.user)) return deny(res);
    const pid = K.resolveProjectId(req.params.pid);
    if (!pid) return bad(res, 'Proyek tidak dikenal.');
    if (!K.scopeOk(req.user, pid)) return deny(res);
    const b = req.body || {};
    const id = b.id ? Number(b.id) : 0;
    const name = clip(b.name, 160);
    if (name.length < 3) return bad(res, 'Isi nama paket.');
    if (!isYmd(b.planStart)) return bad(res, 'Isi rencana mulai (menentukan EW-1).');
    if (b.planEnd && !isYmd(b.planEnd)) return bad(res, 'Format rencana selesai tidak valid.');
    if (b.planEnd && b.planEnd < b.planStart) return bad(res, 'Rencana selesai harus sesudah rencana mulai.');
    const stages = Array.isArray(b.stages) ? b.stages : [];
    if (!stages.length || stages.length > 20) return bad(res, 'Isi tahap progres (1–20 tahap).');
    let sum = 0;
    for (const s of stages) {
      if (clip(s.name, 120).length < 2) return bad(res, 'Setiap tahap perlu nama.');
      const w = Number(s.bobot);
      if (!Number.isFinite(w) || w < 0 || w > 100) return bad(res, 'Bobot tahap "' + clip(s.name, 60) + '" harus 0–100.');
      sum += w;
    }
    if (Math.abs(sum - 100) > 0.01) return bad(res, 'Total bobot tahap harus 100 (saat ini ' + r2(sum) + ').');
    const plan = Array.isArray(b.plan) ? b.plan.map(num) : [];
    if (plan.length > 104) return bad(res, 'Rencana paling banyak 104 EW.');
    let prev = 0;
    for (let i = 0; i < plan.length; i++) {
      const v = plan[i];
      if (v == null || !Number.isFinite(v) || v < 0 || v > 100) return bad(res, 'Rencana EW-' + (i + 1) + ' harus 0–100.');
      if (v + 1e-9 < prev) return bad(res, 'Rencana kumulatif tidak boleh turun (EW-' + (i + 1) + ').');
      prev = v;
    }
    if (plan.length && Math.abs(plan[plan.length - 1] - 100) > 0.01) return bad(res, 'Rencana EW terakhir harus 100%.');
    const client = await db.pool.connect();
    let pkgId = id;
    try {
      await client.query('begin');
      if (id) {
        const cur = (await client.query('select * from early_packages where id = $1 and project_id = $2 for update', [id, pid])).rows[0];
        if (!cur) throw Object.assign(new Error('Paket early work tidak ditemukan.'), { status: 400 });
        const hasW = (await client.query('select count(*)::int n from early_weekly where package_id = $1', [id])).rows[0].n;
        const old = (await client.query('select id from early_stages where package_id = $1', [id])).rows.map((r) => Number(r.id));
        const keep = stages.filter((s) => s.id).map((s) => Number(s.id));
        const gone = old.filter((x) => !keep.includes(x));
        if (gone.length && hasW) throw Object.assign(new Error('Paket ini sudah punya isian EW: tahap yang ada tidak bisa dihapus (ubah nama/bobot saja).'), { status: 400 });
        if (keep.some((x) => !old.includes(x))) throw Object.assign(new Error('Tahap tidak dikenal.'), { status: 400 });
        if (hasW && cur.plan_start && ymd(cur.plan_start) !== b.planStart && ewOf(ymd(cur.plan_start), b.planStart) !== 1) {
          throw Object.assign(new Error('Paket ini sudah punya isian EW: rencana mulai hanya bisa diubah di minggu yang sama (EW-1 tetap).'), { status: 400 });
        }
        await client.query(
          `update early_packages set name = $3, pelaksana = $4, pic = $5, plan_start = $6, plan_end = $7, note = $8, updated_by = $9, updated_at = now() where id = $1 and project_id = $2`,
          [id, pid, name, clip(b.pelaksana, 160), clip(b.pic, 80), b.planStart, b.planEnd || null, clip(b.note, 600), req.user.username]);
        if (gone.length) await client.query('delete from early_stages where id = any($1)', [gone]);
      } else {
        const urut = (await client.query('select coalesce(max(urut), 0) + 10 as u from early_packages where project_id = $1', [pid])).rows[0].u;
        pkgId = (await client.query(
          `insert into early_packages (project_id, name, pelaksana, pic, plan_start, plan_end, note, urut, created_by, updated_by)
           values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $9) returning id`,
          [pid, name, clip(b.pelaksana, 160), clip(b.pic, 80), b.planStart, b.planEnd || null, clip(b.note, 600), urut, req.user.username])).rows[0].id;
      }
      let u = 0;
      for (const s of stages) {
        u += 10;
        if (s.id) await client.query('update early_stages set name = $2, bobot = $3, urut = $4 where id = $1', [Number(s.id), clip(s.name, 120), Number(s.bobot), u]);
        else await client.query('insert into early_stages (package_id, name, bobot, urut) values ($1, $2, $3, $4)', [pkgId, clip(s.name, 120), Number(s.bobot), u]);
      }
      await client.query('delete from early_plan where package_id = $1', [pkgId]);
      for (let i = 0; i < plan.length; i++) await client.query('insert into early_plan (package_id, ew, plan_pct) values ($1, $2, $3)', [pkgId, i + 1, plan[i]]);
      await client.query('commit');
    } catch (e) {
      await client.query('rollback').catch(() => {});
      if (e.status === 400) return bad(res, e.message);
      throw e;
    } finally { client.release(); }
    audit(req.user, id ? 'early_ubah' : 'early_tambah', 'early_package', pkgId, { project: pid, name });
    res.json({ ok: true, data: { id: Number(pkgId) } });
  } catch (err) { next(err); }
});

router.post('/api/early/:pid/packages/:id(\\d+)/delete', requireUser, async (req, res, next) => {
  try {
    const c = await pkgFor(req, res); if (!c) return;
    const n = (await db.query('select count(*)::int n from early_weekly where package_id = $1', [c.p.id])).rows[0].n;
    if (n) return bad(res, 'Paket ini sudah punya ' + n + ' isian EW, jadi tidak bisa dihapus.');
    await db.query('delete from early_packages where id = $1', [c.p.id]);
    audit(req.user, 'early_hapus', 'early_package', c.p.id, { project: c.pid, name: c.p.name });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ---------------------------------------------------------------- izin mulai
router.post('/api/early/:pid/packages/:id(\\d+)/permit', requireUser, async (req, res, next) => {
  try {
    const c = await pkgFor(req, res); if (!c) return;
    const b = req.body || {};
    const chk = CHECKS.find((x) => x.key === b.key);
    if (!chk) return bad(res, 'Pemeriksaan tidak dikenal.');
    const done = !!b.done;
    const bukti = clip(b.bukti, 500);
    if (done && !/^https:\/\//i.test(bukti)) return bad(res, 'Bukti "' + chk.name + '" wajib berupa tautan (diawali https://).');
    if (b.tanggal && !isYmd(b.tanggal)) return bad(res, 'Format tanggal tidak valid.');
    if (!done && c.p.status === 'BERJALAN' && !c.p.permit_override) return bad(res, 'Paket sedang Berjalan: izin mulai tidak bisa dibatalkan. Ubah status ke Ditahan dulu bila perlu.');
    await db.query(
      `insert into early_permits (package_id, check_key, done, bukti, tanggal, catatan, by_user, at) values ($1, $2, $3, $4, $5, $6, $7, now())
       on conflict (package_id, check_key) do update set done = excluded.done, bukti = excluded.bukti, tanggal = excluded.tanggal, catatan = excluded.catatan, by_user = excluded.by_user, at = now()`,
      [c.p.id, chk.key, done, bukti, done ? (b.tanggal || today()) : null, clip(b.catatan, 300), req.user.username]);
    await db.query('update early_packages set updated_by = $2, updated_at = now() where id = $1', [c.p.id, req.user.username]);
    audit(req.user, 'early_izin', 'early_package', c.p.id, { key: chk.key, done });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

router.post('/api/early/:pid/packages/:id(\\d+)/override', requireUser, async (req, res, next) => {
  try {
    const c = await pkgFor(req, res); if (!c) return;
    if (!K.isAdmin(req.user)) return deny(res, 'Pengecualian izin mulai hanya oleh Admin.');
    const b = req.body || {};
    if (b.clear) {
      await db.query(`update early_packages set permit_override = '', permit_override_by = null, updated_by = $2, updated_at = now() where id = $1`, [c.p.id, req.user.username]);
    } else {
      const alasan = clip(b.alasan, 600);
      if (alasan.length < 10) return bad(res, 'Tulis alasan pengecualian (minimal 10 karakter).');
      await db.query('update early_packages set permit_override = $2, permit_override_by = $3, updated_by = $3, updated_at = now() where id = $1', [c.p.id, alasan, req.user.username]);
    }
    audit(req.user, 'early_pengecualian', 'early_package', c.p.id, { clear: !!b.clear });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ---------------------------------------------------------------- status
router.post('/api/early/:pid/packages/:id(\\d+)/status', requireUser, async (req, res, next) => {
  try {
    const c = await pkgFor(req, res); if (!c) return;
    const b = req.body || {};
    const to = String(b.status || '');
    if (!STATUS.includes(to)) return bad(res, 'Status tidak dikenal.');
    const note = clip(b.note, 600);
    const t = today();
    const x = shape((await loadAll(c.pid)).find((y) => Number(y.p.id) === Number(c.p.id)), t);
    let actStart = ymd(c.p.act_start), actEnd = ymd(c.p.act_end);
    if (to === 'DITAHAN' && note.length < 5) return bad(res, 'Tulis alasan paket ditahan.');
    if (to === 'BERJALAN') {
      if (!x.permitOk) return bad(res, 'Izin mulai belum lengkap (' + x.permitDone + ' dari 4). Lengkapi keempat pemeriksaan dengan bukti, atau minta pengecualian Admin.');
      const d = b.tanggal || actStart || t;
      if (!isYmd(d) || d > t) return bad(res, 'Tanggal mulai aktual tidak valid (tidak boleh di masa depan).');
      actStart = actStart || d;
      actEnd = null;
    }
    if (to === 'SELESAI') {
      if (!['BERJALAN', 'DITAHAN'].includes(c.p.status) && !actStart) return bad(res, 'Paket belum pernah berjalan.');
      if (x.actual < 99.95 && !(K.isAdmin(req.user) && note.length >= 5)) return bad(res, 'Progres baru ' + x.actual + '%. Paket bisa ditandai selesai setelah 100%, atau oleh Admin dengan catatan.');
      const d = b.tanggal || t;
      if (!isYmd(d) || d > t) return bad(res, 'Tanggal selesai aktual tidak valid (tidak boleh di masa depan).');
      if (actStart && d < actStart) return bad(res, 'Tanggal selesai tidak boleh sebelum tanggal mulai.');
      actEnd = d;
    }
    if ((to === 'PENGADAAN' || to === 'MENUNGGU_IZIN') && x.weekly.length) return bad(res, 'Paket sudah punya isian EW, jadi tidak bisa kembali ke ' + STATUS_LABEL[to] + '. Gunakan Ditahan.');
    await db.query('update early_packages set status = $2, status_note = $3, act_start = $4, act_end = $5, updated_by = $6, updated_at = now() where id = $1',
      [c.p.id, to, note, actStart || null, to === 'SELESAI' ? actEnd : null, req.user.username]);
    audit(req.user, 'early_status', 'early_package', c.p.id, { from: c.p.status, to });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ---------------------------------------------------------------- isian EW
router.post('/api/early/:pid/packages/:id(\\d+)/weekly', requireUser, async (req, res, next) => {
  try {
    const c = await pkgFor(req, res); if (!c) return;
    if (c.p.status !== 'BERJALAN') return bad(res, 'Isian EW hanya untuk paket berstatus Berjalan (sekarang ' + (STATUS_LABEL[c.p.status] || c.p.status) + ').');
    const b = req.body || {};
    const ew = Number(b.ew);
    const rows = (await db.query('select * from early_weekly where package_id = $1 order by ew', [c.p.id])).rows;
    const last = rows.length ? rows[rows.length - 1].ew : 0;
    if (!Number.isInteger(ew) || ew < 1 || ew > last + 1) return bad(res, 'EW tidak valid: isi berurutan (EW berikutnya EW-' + (last + 1) + ').');
    const start = ymd(c.p.plan_start);
    const ewNow = ewOf(start, today());
    if (ewNow != null && ew > Math.max(ewNow, 1)) return bad(res, 'EW-' + ew + ' belum berjalan (minggu ini EW-' + ewNow + ').');
    const stages = (await db.query('select * from early_stages where package_id = $1 order by urut, id', [c.p.id])).rows;
    const prevRow = rows.filter((r) => r.ew < ew).pop(), nextRow = rows.find((r) => r.ew > ew);
    const cumAt = (row) => { const o = {}; rows.filter((r) => r.ew <= row.ew).forEach((r) => stages.forEach((s) => { const v = (r.progress || {})[s.id]; if (v != null && v !== '') o[s.id] = Number(v); })); return o; };
    const prev = prevRow ? cumAt(prevRow) : {}, next = nextRow ? nextRow.progress || {} : {};
    const src = b.progress || {}, prog = {};
    for (const s of stages) {
      const v = num(src[s.id]);
      if (v == null || !Number.isFinite(v)) return bad(res, 'Isi progres kumulatif tahap "' + s.name + '" (isi angka sebelumnya bila tidak berubah).');
      if (v < 0 || v > 100) return bad(res, 'Progres "' + s.name + '" harus 0–100%.');
      if (v + 1e-9 < (prev[s.id] || 0)) return bad(res, 'Progres kumulatif "' + s.name + '" tidak boleh turun (EW sebelumnya ' + (prev[s.id] || 0) + '%).');
      if (next[s.id] != null && v > Number(next[s.id]) + 1e-9) return bad(res, 'Progres "' + s.name + '" melebihi isian EW sesudahnya (' + next[s.id] + '%).');
      prog[s.id] = r2(v);
    }
    const ints = {};
    for (const [k, lab] of [['tenagaKerja', 'Tenaga kerja'], ['kecelakaan', 'Kecelakaan'], ['safetyTalk', 'Safety talk']]) {
      const v = num(b[k]);
      if (v != null && (!Number.isInteger(v) || v < 0 || v > 100000)) return bad(res, lab + ' harus bilangan bulat ≥ 0.');
      ints[k] = v;
    }
    const jam = num(b.jamKerja);
    if (jam != null && (!Number.isFinite(jam) || jam < 0 || jam > 10000000)) return bad(res, 'Jam kerja harus angka ≥ 0.');
    if (ints.tenagaKerja == null || jam == null || ints.kecelakaan == null) return bad(res, 'Isi tenaga kerja, jam kerja, dan jumlah kecelakaan (isi 0 bila tidak ada).');
    const foto = (Array.isArray(b.foto) ? b.foto : []).slice(0, 12).map((f) => ({ url: clip(f && f.url, 500), cap: clip(f && f.cap, 160) })).filter((f) => f.url);
    if (foto.some((f) => !/^https:\/\//i.test(f.url))) return bad(res, 'Tautan foto harus diawali https://');
    await db.query(
      `insert into early_weekly (package_id, ew, progress, tenaga_kerja, jam_kerja, kecelakaan, safety_talk, kendala, tindak_lanjut, foto, created_by, updated_by)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $11)
       on conflict (package_id, ew) do update set progress = excluded.progress, tenaga_kerja = excluded.tenaga_kerja, jam_kerja = excluded.jam_kerja,
         kecelakaan = excluded.kecelakaan, safety_talk = excluded.safety_talk, kendala = excluded.kendala, tindak_lanjut = excluded.tindak_lanjut,
         foto = excluded.foto, updated_by = excluded.updated_by, updated_at = now()`,
      [c.p.id, ew, JSON.stringify(prog), ints.tenagaKerja, jam, ints.kecelakaan, ints.safetyTalk, clip(b.kendala, 1500), clip(b.tindakLanjut, 1500), JSON.stringify(foto), req.user.username]);
    await db.query('update early_packages set updated_by = $2, updated_at = now() where id = $1', [c.p.id, req.user.username]);
    audit(req.user, 'early_ew', 'early_package', c.p.id, { ew });
    const x = shape((await loadAll(c.pid)).find((y) => Number(y.p.id) === Number(c.p.id)), today());
    res.json({ ok: true, data: { ew, actual: x.weekly.find((w) => w.ew === ew).actual } });
  } catch (err) { next(err); }
});

router.post('/api/early/:pid/packages/:id(\\d+)/weekly/:ew(\\d+)/delete', requireUser, async (req, res, next) => {
  try {
    const c = await pkgFor(req, res); if (!c) return;
    const ew = Number(req.params.ew);
    const last = (await db.query('select max(ew) m from early_weekly where package_id = $1', [c.p.id])).rows[0].m;
    if (!last || ew !== Number(last)) return bad(res, 'Hanya EW terakhir yang bisa dihapus.');
    await db.query('delete from early_weekly where package_id = $1 and ew = $2', [c.p.id, ew]);
    audit(req.user, 'early_ew_hapus', 'early_package', c.p.id, { ew });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

module.exports = router;
module.exports.overall = overall;
/** Ringkasan paket untuk halaman Proyek Persiapan (milestone direksi). */
module.exports.summary = async function summary(pid) {
  const t = today();
  // Ringkasan untuk halaman & slide Proyek Persiapan (slide Early work memakai seri kurva S dan status izin).
  return (await loadAll(pid)).map((x) => shape(x, t)).map((p) => {
    const last = p.weekly[p.weekly.length - 1] || null;
    return {
      id: p.id, name: p.name, status: p.status, statusLabel: p.statusLabel, statusNote: p.statusNote || '', actual: p.actual, plan: p.planNow, deviation: p.deviation, lastEw: p.lastEw,
      pelaksana: p.pelaksana || '', planStart: p.planStart, planEnd: p.planEnd, actStart: p.actStart, ewNow: p.ewNow,
      permitOk: p.permitOk, permitDone: p.permitDone, permitTotal: p.permits.length,
      lastRange: last ? last.range : null, kendala: last ? (last.kendala || '') : '',
      planSeries: p.plan, actSeries: p.weekly.map((w) => ({ ew: w.ew, pct: w.actual })),
    };
  });
};
module.exports.ewOf = ewOf;
