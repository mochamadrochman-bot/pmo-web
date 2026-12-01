'use strict';

/**
 * Master Schedule · lintasan kritis baseline yang dibekukan (docs/MS-CPM-KONSEP.md §5).
 *
 *   GET /api/ms/cp-baseline?projectId=   → { ok, data: snapshot | null }
 *
 * Snapshot dihitung server dengan modul MSC yang sama dengan halaman (src/lib/cp-baseline.js).
 * Halaman Jadwal CPM memakainya untuk "Ringkasan baseline"; bila null, halaman memakai lintasan
 * jadwal saat ini.
 */

const express = require('express');
const cpBase = require('../lib/cp-baseline');
const { requireUser } = require('../middleware/auth');
const access = require('../lib/access');

const router = express.Router();

router.get('/api/ms/cp-baseline', requireUser, async (req, res) => {
  const pid = String(req.query.projectId || '').trim().toUpperCase();
  if (!pid) return res.status(400).json({ ok: false, error: 'Kode proyek wajib diisi.' });
  if (!access.canViewProject(req.user, pid) || !access.canUseModule(req.user, 'dashboard')) {
    return res.status(403).json({ ok: false, error: 'Anda tidak berhak melihat jadwal proyek ini.' });
  }
  try {
    res.json({ ok: true, data: await cpBase.ensure(pid) });
  } catch (e) {
    res.json({ ok: false, error: e.message || 'Lintasan baseline gagal dimuat.' });
  }
});

module.exports = router;
