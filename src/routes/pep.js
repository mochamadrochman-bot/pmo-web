'use strict';

/**
 * API Project Execution Plan (PEP) · R8 (29 Nov 2026)
 *
 *   GET  /api/pep/projects          Daftar proyek + ringkasan status PEP
 *   GET  /api/pep?projectId=&rev=   Data 15 bab (ketentuan + rencana + pemantauan)
 *   PUT  /api/pep/bab               Simpan ketentuan/catatan/kelengkapan 1 bab
 *   PUT  /api/pep/kontrak           Simpan parameter Data Kontrak (pep_kontrak)
 *   POST /api/pep/kontrak/usul      Usulan parameter kontrak dari doc_text (regex gratis)
 *   GET  /api/pep/wbs?projectId=&rev=      WBS 7 level dari baseline EPCC (Bab 1)
 *   GET  /api/pep/wbs.xlsx?projectId=&rev= Ekspor WBS ke Excel
 *   POST /api/pep/termin/impor      Impor jadwal bayar & milestone (Lampiran K)
 *   POST /api/pep/bobot/impor       Impor bobot kontrak (Lampiran Q)
 *   POST /api/pep/register          Tambah/ubah item pep_register (RISIKO/INTERFACE/CHANGE/PUNCH/K3)
 *   POST /api/pep/register/:id/delete Hapus item pep_register
 *   POST /api/pep/ajukan            Ajukan draf PEP untuk pengesahan
 *   POST /api/pep/sahkan            Sahkan PEP (Admin) + bekukan snapshot
 *   POST /api/pep/revisi            Buka draf revisi berikutnya
 */

const express = require('express');
const pep = require('../lib/pep');
const { requireUser, audit } = require('../middleware/auth');

const router = express.Router();

const wrap = (fn) => async (req, res) => {
  try {
    res.json({ ok: true, data: await fn(req) });
  } catch (e) {
    res.status(e.status && e.status < 500 ? e.status : 200).json({ ok: false, error: e.message || 'Permintaan PEP gagal.' });
  }
};

router.get('/api/pep/projects', requireUser, wrap((req) => pep.listProjects(req.user)));

router.get('/api/pep', requireUser, wrap((req) => pep.getPepData(req.user, req.query.projectId, req.query.rev)));

router.get('/api/pep/wbs', requireUser, wrap((req) => pep.getWbs(req.user, req.query.projectId, req.query.rev)));

router.get('/api/pep/wbs.xlsx', requireUser, async (req, res) => {
  try {
    const r = await pep.getWbsXlsx(req.user, req.query.projectId, req.query.rev);
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${r.fileName.replace(/[^A-Za-z0-9_.-]/g, '_')}"`);
    res.send(r.buffer);
  } catch (e) {
    res.status(e.status && e.status < 500 ? e.status : 500).type('text/plain').send(e.message || 'Ekspor WBS gagal.');
  }
});

router.put('/api/pep/bab', requireUser, wrap(async (req) => {
  const r = await pep.saveBab(req.user, req.body || {});
  await audit(req.user, 'pep_save_bab', 'pep', `${r.projectId}:R${r.rev}:B${r.bab}`, {}).catch(() => {});
  return r;
}));

router.put('/api/pep/kontrak', requireUser, wrap(async (req) => {
  const r = await pep.saveKontrak(req.user, req.body || {});
  await audit(req.user, 'pep_save_kontrak', 'pep', r.projectId, {}).catch(() => {});
  return r;
}));

router.put('/api/pep/org', requireUser, wrap(async (req) => {
  const r = await pep.saveOrg(req.user, req.body || {});
  await audit(req.user, 'pep_save_org', 'pep', r.projectId, {}).catch(() => {});
  return r;
}));

router.post('/api/pep/kontrak/usul', requireUser, wrap((req) => pep.suggestKontrakFromDocText(req.user, (req.body || {}).projectId)));

router.post('/api/pep/termin/impor', requireUser, wrap(async (req) => {
  const r = await pep.importTermin(req.user, req.body || {});
  await audit(req.user, 'pep_import_termin', 'pep', String((req.body || {}).projectId || '').toUpperCase(), { count: r.count }).catch(() => {});
  return r;
}));

router.post('/api/pep/bobot/impor', requireUser, wrap(async (req) => {
  const r = await pep.importBobot(req.user, req.body || {});
  await audit(req.user, 'pep_import_bobot', 'pep', String((req.body || {}).projectId || '').toUpperCase(), { count: r.count }).catch(() => {});
  return r;
}));

router.post('/api/pep/register', requireUser, wrap(async (req) => {
  const b = req.body || {};
  const r = await pep.saveRegister(req.user, b);
  await audit(req.user, 'pep_save_register', 'pep', String(b.projectId || '').toUpperCase(), { jenis: b.jenis, id: r.id }).catch(() => {});
  return r;
}));

router.post('/api/pep/register/:id/delete', requireUser, wrap(async (req) => {
  const pid = (req.body || {}).projectId || req.query.projectId;
  const r = await pep.deleteRegister(req.user, pid, req.params.id);
  await audit(req.user, 'pep_del_register', 'pep', String(pid || '').toUpperCase(), { id: req.params.id }).catch(() => {});
  return r;
}));

router.post('/api/pep/ajukan', requireUser, wrap(async (req) => {
  const b = req.body || {};
  const r = await pep.ajukan(req.user, b);
  await audit(req.user, 'pep_ajukan', 'pep', String(b.projectId || '').toUpperCase(), { rev: b.rev }).catch(() => {});
  return r;
}));

router.post('/api/pep/sahkan', requireUser, wrap(async (req) => {
  const b = req.body || {};
  const r = await pep.sahkan(req.user, b);
  await audit(req.user, 'pep_sahkan', 'pep', String(b.projectId || '').toUpperCase(), { rev: r.rev }).catch(() => {});
  return r;
}));

router.post('/api/pep/revisi', requireUser, wrap(async (req) => {
  const b = req.body || {};
  const r = await pep.buatRevisi(req.user, b);
  await audit(req.user, 'pep_revisi', 'pep', String(b.projectId || '').toUpperCase(), { rev: r.rev, alasan: b.alasan }).catch(() => {});
  return r;
}));

module.exports = router;
