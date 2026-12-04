'use strict';

/**
 * Input Progress Bulanan · unggah file laporan bulanan langsung ke Drive akun tim proyek (4 Des 2026).
 *
 *   GET  /api/monthly-upload/status?projectId=                 → { ready, email, folder, free, reason }
 *   POST /api/monthly-upload/session { projectId, month: 'YYYY-MM', name, size, type } → { uploadUrl, name, chunk }
 *   POST /api/monthly-upload/done    { projectId, month, fileId } → { url, name, size }
 * Boleh: ADMIN dan PIC/INPUT proyeknya. Isi file tidak lewat server ini.
 */

const express = require('express');
const mu = require('../lib/monthly-upload');
const { requireUser, audit } = require('../middleware/auth');
const { legacyUser } = require('./gas');

const router = express.Router();

function origin(req) {
  const base = process.env.APP_BASE_URL || (req.protocol + '://' + req.get('host'));
  return new URL(base).origin;
}
const wrap = (fn) => async (req, res) => {
  try { res.json({ ok: true, data: await fn(req) }); } catch (e) { res.status(e.status && e.status < 500 ? e.status : 200).json({ ok: false, error: e.message }); }
};

router.get('/api/monthly-upload/status', requireUser, wrap((req) =>
  mu.status(legacyUser(req.user), String(req.query.projectId || '').trim().toUpperCase())));

router.post('/api/monthly-upload/session', requireUser, wrap((req) => mu.session(legacyUser(req.user), req.body || {}, origin(req))));

router.post('/api/monthly-upload/done', requireUser, wrap(async (req) => {
  const b = req.body || {};
  const r = await mu.done(legacyUser(req.user), b);
  await audit(req.user, 'monthly_upload', 'project', String(b.projectId || '').toUpperCase(), { month: b.month, name: r.name, size: r.size }).catch(() => {});
  return r;
}));

module.exports = router;
