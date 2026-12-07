'use strict';

/**
 * Proxy pratinjau file Google Drive / Docs / Slides / Sheets sebagai PDF atau gambar
 * langsung dari origin server, menghindari error cookie pihak ketiga di iframe.
 */

const express = require('express');
const gauth = require('../google/auth');
const { requireUser } = require('../middleware/auth');

const router = express.Router();
const DRIVE_API = process.env.GOOGLE_DRIVE_API || 'https://www.googleapis.com/drive/v3';
const ID_RE = /^[A-Za-z0-9_-]{10,120}$/;

const EXPORT_PDF_MIMES = new Set([
  'application/vnd.google-apps.presentation',
  'application/vnd.google-apps.document',
  'application/vnd.google-apps.spreadsheet',
  'application/vnd.google-apps.drawing',
]);

async function fetchTimed(url, headers, ms) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try { return await fetch(url, { headers, signal: ctl.signal }); }
  finally { clearTimeout(t); }
}

async function resolveDriveTarget(id) {
  const token = await gauth.accessToken();
  const metaRes = await fetchTimed(
    `${DRIVE_API}/files/${encodeURIComponent(id)}?fields=id,name,mimeType,size&supportsAllDrives=true`,
    { headers: { Authorization: `Bearer ${token}` } },
    15000
  );
  if (!metaRes.ok) {
    return { ok: false, status: metaRes.status };
  }
  const meta = await metaRes.json().catch(() => ({}));
  const mime = String(meta.mimeType || '');

  if (EXPORT_PDF_MIMES.has(mime)) {
    return {
      ok: true,
      token,
      kind: 'pdf',
      contentType: 'application/pdf',
      name: meta.name || 'preview.pdf',
      url: `${DRIVE_API}/files/${encodeURIComponent(id)}/export?mimeType=application/pdf`,
    };
  }
  if (mime === 'application/pdf') {
    return {
      ok: true,
      token,
      kind: 'pdf',
      contentType: 'application/pdf',
      name: meta.name || 'preview.pdf',
      url: `${DRIVE_API}/files/${encodeURIComponent(id)}?alt=media&supportsAllDrives=true`,
    };
  }
  if (mime.startsWith('image/')) {
    return {
      ok: true,
      token,
      kind: 'image',
      contentType: mime,
      name: meta.name || 'preview',
      url: `${DRIVE_API}/files/${encodeURIComponent(id)}?alt=media&supportsAllDrives=true`,
    };
  }
  return { ok: false, status: 415, unsupported: true };
}

router.get('/api/drive/preview-pdf/:id', requireUser, async (req, res) => {
  const id = String(req.params.id || '').trim();
  if (!ID_RE.test(id)) {
    return res.status(400).json({ ok: false, error: 'ID file Drive tidak valid.' });
  }
  try {
    const target = await resolveDriveTarget(id);
    if (!target.ok) {
      return res.status(target.status || 404).json({ ok: false, unsupported: !!target.unsupported });
    }
    if (req.query.check === '1') {
      return res.json({ ok: true, kind: target.kind, name: target.name });
    }

    const upstream = await fetchTimed(target.url, {
      headers: { Authorization: `Bearer ${target.token}` },
    }, 30000);
    if (!upstream.ok) {
      return res.status(upstream.status).json({ ok: false, error: 'Gagal mengambil pratinjau dari Google Drive.' });
    }

    const buf = Buffer.from(await upstream.arrayBuffer());
    res.set({
      'Content-Type': target.contentType,
      'Content-Disposition': 'inline',
      'Cache-Control': 'private, max-age=300',
    });
    return res.send(buf);
  } catch (err) {
    return res.status(404).json({ ok: false, error: String((err && err.message) || err) });
  }
});

// --- Thumbnail galeri foto (7/8 Des 2026) ------------------------------------
// GET /media/gal/:id?w=480|1280 → JPEG thumbnail Drive (thumbnailLink=sN) dengan cache memori + disk,
// lalu cache browser 7 hari. Dipakai kartu Galeri di halaman Weekly: gambar dimuat paralel oleh browser
// dan tidak antre di runtime kode lama (getGalleryThumbs). Akun KONTRAKTOR tidak boleh (sama dengan ktrBlock_).
const fs = require('fs');
const os = require('os');
const path = require('path');
const GAL_DIR = process.env.GAL_CACHE_DIR || path.join(os.tmpdir(), 'pmo-gal-cache');
const galMem = new Map(); // key -> { buf, type }
const galPending = new Map();
const galFail = new Map();
const GAL_MEM_MAX = 160;

function galMemSet(k, v) {
  if (galMem.has(k)) galMem.delete(k);
  galMem.set(k, v);
  while (galMem.size > GAL_MEM_MAX) galMem.delete(galMem.keys().next().value);
}

async function galThumb(id, size) {
  const key = size + '_' + id;
  if (galMem.has(key)) return galMem.get(key);
  const file = path.join(GAL_DIR, key);
  try {
    const buf = fs.readFileSync(file);
    const type = fs.readFileSync(file + '.type', 'utf8').trim() || 'image/jpeg';
    if (buf.length > 200) { const v = { buf, type }; galMemSet(key, v); return v; }
  } catch (e) { /* belum ada di disk */ }
  if (galFail.has(key) && Date.now() - galFail.get(key) < 3 * 60 * 1000) return null;
  if (galPending.has(key)) return galPending.get(key);
  const job = (async () => {
    try {
      const token = await gauth.accessToken();
      const H = { Authorization: `Bearer ${token}` };
      const m = await fetchTimed(`${DRIVE_API}/files/${encodeURIComponent(id)}?fields=thumbnailLink,mimeType,trashed&supportsAllDrives=true`, H, 15000);
      if (!m.ok) throw new Error('meta ' + m.status);
      const meta = await m.json().catch(() => ({}));
      if (meta.trashed || !/^image\//.test(String(meta.mimeType || '')) || !meta.thumbnailLink) throw new Error('bukan gambar');
      const url = String(meta.thumbnailLink).replace(/=s\d+(-[a-z0-9-]+)?$/i, '') + '=s' + size;
      const r = await fetchTimed(url, H, 20000);
      const type = String(r.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      if (!r.ok || !/^image\//.test(type)) throw new Error('thumb ' + r.status);
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length < 200) throw new Error('kosong');
      try { fs.mkdirSync(GAL_DIR, { recursive: true }); fs.writeFileSync(file, buf); fs.writeFileSync(file + '.type', type); } catch (e) { /* memori saja */ }
      const v = { buf, type };
      galMemSet(key, v);
      galFail.delete(key);
      return v;
    } catch (e) {
      galFail.set(key, Date.now());
      return null;
    } finally {
      galPending.delete(key);
    }
  })();
  galPending.set(key, job);
  return job;
}

router.get('/media/gal/:id', requireUser, async (req, res) => {
  const id = String(req.params.id || '').trim();
  if (!ID_RE.test(id)) return res.status(400).type('text').send('ID gambar tidak valid.');
  if (String((req.user && req.user.role) || '').trim().toUpperCase() === 'KONTRAKTOR') return res.status(403).type('text').send('Tidak diizinkan.');
  const size = Number(req.query.w) >= 1000 ? 1280 : 480;
  const v = await galThumb(id, size).catch(() => null);
  if (!v) { res.set('Cache-Control', 'no-store'); return res.status(404).type('text').send('Foto tidak tersedia.'); }
  res.set('Cache-Control', 'private, max-age=604800');
  res.type(v.type).send(v.buf);
});

module.exports = router;
