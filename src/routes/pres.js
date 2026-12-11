'use strict';

/**
 * Pustaka slide presentasi (mode presentasi Executive & Weekly).
 * PDF dirender menjadi gambar JPEG di browser (pdf.js), lalu tiap halaman diunggah ke sini.
 * Jika Google Drive terhubung, gambar disimpan di folder Drive "PMO Presentation Slides";
 * jika tidak, disimpan di database. Gambar lama di database tetap dilayani.
 */

const express = require('express');
const db = require('../db');
const gauth = require('../google/auth');
const access = require('../lib/access');
const groups = require('../lib/groups');
const arsip = require('../arsip/service');
const { requireUser, audit } = require('../middleware/auth');

const router = express.Router();
const MAX_PAGES = 120;
const DRIVE_FOLDER_NAME = 'PMO Presentation Slides';
let cachedPresFolderId = null;

async function ensurePresFolder(token) {
  if (cachedPresFolderId) return cachedPresFolderId;
  const parent = String(process.env.LIBRARY_FOLDER_ID || '').trim();
  const qParts = [`name = '${DRIVE_FOLDER_NAME}'`, "mimeType = 'application/vnd.google-apps.folder'", 'trashed = false'];
  if (parent) qParts.push(`'${parent.replace(/'/g, "\\'")}' in parents`);
  const searchUrl = 'https://www.googleapis.com/drive/v3/files?q=' + encodeURIComponent(qParts.join(' and ')) + '&fields=files(id,name)&supportsAllDrives=true&includeItemsFromAllDrives=true';
  const sr = await fetch(searchUrl, { headers: { Authorization: 'Bearer ' + token } });
  if (sr.ok) {
    const sj = await sr.json().catch(() => ({}));
    if (sj.files && sj.files[0] && sj.files[0].id) {
      cachedPresFolderId = sj.files[0].id;
      return cachedPresFolderId;
    }
  }
  const meta = { name: DRIVE_FOLDER_NAME, mimeType: 'application/vnd.google-apps.folder' };
  if (parent) meta.parents = [parent];
  const cr = await fetch('https://www.googleapis.com/drive/v3/files?supportsAllDrives=true&fields=id', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(meta),
  });
  const cj = await cr.json().catch(() => ({}));
  if (!cr.ok || !cj.id) throw new Error('Gagal membuat folder slide presentasi di Google Drive.');
  cachedPresFolderId = cj.id;
  return cachedPresFolderId;
}

async function uploadJpegToDrive(token, folderId, name, buf) {
  const boundary = 'pmo_slide_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  const metaPart = Buffer.from(
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
    JSON.stringify({ name, parents: [folderId], mimeType: 'image/jpeg' }) +
    `\r\n--${boundary}\r\nContent-Type: image/jpeg\r\n\r\n`,
    'utf8'
  );
  const endPart = Buffer.from(`\r\n--${boundary}--`, 'utf8');
  const body = Buffer.concat([metaPart, buf, endPart]);
  const r = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + token,
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.id) throw new Error('Gagal mengunggah slide ke Google Drive.');
  return j.id;
}

async function uploadFileToDrive(token, folderId, name, buf, mime) {
  const boundary = 'pmo_file_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  const head = Buffer.from(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` + JSON.stringify({ name, parents: [folderId], mimeType: mime }) + `\r\n--${boundary}\r\nContent-Type: ${mime}\r\n\r\n`, 'utf8');
  const r = await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id', {
    method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': `multipart/related; boundary=${boundary}` },
    body: Buffer.concat([head, buf, Buffer.from(`\r\n--${boundary}--`, 'utf8')]),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.id) throw new Error('Gagal menyimpan PDF ke Google Drive.');
  return j.id;
}

/* PDF sederhana dari gambar JPEG halaman (untuk materi lama yang file aslinya tidak tersimpan).
 * Tiap halaman = satu gambar penuh; sisi terpanjang 842 pt (setara A4). */
function pdfFromJpegs(pages) {
  const parts = [], offs = [];
  let len = 0;
  const push = (b) => { const x = Buffer.isBuffer(b) ? b : Buffer.from(b, 'binary'); parts.push(x); len += x.length; };
  const obj = (n, body) => { offs[n] = len; push(`${n} 0 obj\n`); body(); push('\nendobj\n'); };
  push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  const n = pages.length, kids = [];
  for (let i = 0; i < n; i++) kids.push(3 + i * 3);
  obj(1, () => push('<< /Type /Catalog /Pages 2 0 R >>'));
  obj(2, () => push(`<< /Type /Pages /Count ${n} /Kids [${kids.map((k) => k + ' 0 R').join(' ')}] >>`));
  pages.forEach((p, i) => {
    const pg = 3 + i * 3, im = pg + 1, ct = pg + 2;
    const sc = 842 / Math.max(p.width || 1, p.height || 1, 1), W = +((p.width || 1) * sc).toFixed(2), H = +((p.height || 1) * sc).toFixed(2);
    obj(pg, () => push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im${i} ${im} 0 R >> >> /Contents ${ct} 0 R >>`));
    obj(im, () => { push(`<< /Type /XObject /Subtype /Image /Width ${p.width} /Height ${p.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpg.length} >>\nstream\n`); push(p.jpg); push('\nendstream'); });
    const c = `q ${W} 0 0 ${H} 0 0 cm /Im${i} Do Q`;
    obj(ct, () => push(`<< /Length ${c.length} >>\nstream\n${c}\nendstream`));
  });
  const total = 3 + n * 3, xref = len;
  let x = `xref\n0 ${total}\n0000000000 65535 f \n`;
  for (let i = 1; i < total; i++) x += String(offs[i]).padStart(10, '0') + ' 00000 n \n';
  push(x + `trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return Buffer.concat(parts, len);
}

async function fetchDriveFile(token, fileId) {
  const r = await fetch('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(fileId) + '?alt=media&supportsAllDrives=true', {
    headers: { Authorization: 'Bearer ' + token },
  });
  if (!r.ok) return null;
  return Buffer.from(await r.arrayBuffer());
}

async function deleteDriveFile(token, fileId) {
  if (!fileId) return;
  try {
    await fetch('https://www.googleapis.com/drive/v3/files/' + encodeURIComponent(fileId) + '?supportsAllDrives=true', {
      method: 'DELETE',
      headers: { Authorization: 'Bearer ' + token },
    });
  } catch (_) { /* abaikan */ }
}

// Mengubah susunan & pustaka presentasi: Admin untuk semua, PIC / Input khusus proyeknya masing-masing.
const isAdmin = (u) => !!u && u.role === 'admin';
const isInputOrPic = (u) => !!u && u.role === 'input';
const canManageAny = (u) => isAdmin(u) || isInputOrPic(u);

function scopeOk(u, pid) {
  if (!u || !pid) return false;
  if (isAdmin(u)) return true;
  if (!isInputOrPic(u)) return false;
  if (access.inScope(u, pid)) return true;
  const g = groups.get(pid);
  return !!(g && g.parent && access.inScope(u, g.parent));
}

function normProj(v) {
  return String(v || '').toUpperCase().replace(/^PROYEK\s+/, '').replace(/[^A-Z0-9]+/g, ' ').trim();
}

function allProjects() {
  try { return arsip.projects() || []; } catch (_) { return []; }
}

function resolveProjectId(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  const list = allProjects();
  const up = s.toUpperCase();
  const nm = normProj(s);
  const found =
    list.find((p) => String(p.id) === s) ||
    list.find((p) => String(p.id).toUpperCase() === up) ||
    list.find((p) => normProj(p.id) === nm || normProj(p.name) === nm);
  return found ? String(found.id) : '';
}

function allowedProjects(u) {
  return allProjects()
    .filter((p) => isAdmin(u) || scopeOk(u, p.id))
    .map((p) => ({ id: p.id, name: p.name }));
}

function keyProjectId(key, fallbackKey) {
  const fromKey = (k) => (isProjKey(k) ? resolveProjectId(String(k).slice(String(k).indexOf(':') + 1)) : '');
  return fromKey(key) || fromKey(fallbackKey) || '';
}

function canManageSet(u, key, fallbackKey) {
  if (isAdmin(u)) return true;
  if (!isInputOrPic(u)) return false;
  if (key === 'executive') return allowedProjects(u).length > 0;
  if (isProjKey(key)) {
    const pid = keyProjectId(key, fallbackKey);
    return !!(pid && scopeOk(u, pid));
  }
  return false;
}

function canManageDeckRow(u, row) {
  if (!u || !row) return false;
  if (isAdmin(u)) return true;
  if (!isInputOrPic(u)) return false;
  if (row.project_id) return scopeOk(u, row.project_id);
  return String(row.created_by || '') === String(u.username || '');
}

function itemSig(x) {
  if (!x) return '';
  if (x.type === 'model3d') return 'm:' + (Number(x.model) || 0);
  if (x.type === 'video') return 'v:' + String(x.project || '') + ':' + (Number(x.week) || 0);
  if (x.type === 'proj') return 'j:' + String(x.project || '') + ':' + String(x.kind || '');
  return 'p:' + (Number(x.deck) || 0) + ':' + (Number(x.page) || 0);
}

function onlyManager(req, res, next) {
  if (!canManageAny(req.user)) return res.status(403).json({ ok: false, error: 'Hanya Admin dan PIC / Input yang dapat mengatur susunan presentasi.' });
  next();
}
const PROJ_KINDS = ['week', 'fin', 'la', 'prog', 'pms', 'ped', 'ptl', 'pag', 'pew']; // p*: Proyek Persiapan (src/gas/prep-view.js)
const bad = (res, msg) => res.status(400).json({ ok: false, error: msg });
// 11 Des 2026: kode proyek boleh berisi karakter apa pun selain kontrol (mis. ×, huruf beraksen); dulu kunci
// persiapan:<kode> ditolak bila kode memuat karakter di luar A-Z0-9, sehingga Simpan susunan/judul/Isu manajemen hilang.
const KEY_RE = /^(executive|(?:weekly|persiapan):[^\u0000-\u001f\u007f]{1,120}|_settings)$/;
// Kunci per proyek: weekly:<proyek> (Weekly Progress) dan persiapan:<proyek> (Proyek Persiapan, 10 Des 2026).
const isProjKey = (k) => /^(weekly|persiapan):/.test(String(k || ''));

router.get('/api/pres/library', requireUser, async (req, res, next) => {
  try {
    const r = await db.query('select id, title, file_name, pages, project_id, created_by, created_at, (pdf is not null or pdf_drive_id is not null) as has_pdf, pdf_size from pres_decks where ready order by created_at desc');
    const names = {};
    allProjects().forEach((p) => { names[p.id] = p.name; });
    const reqPid = resolveProjectId(req.query.project);
    const decks = r.rows
      .filter((d) => isAdmin(req.user) || canManageDeckRow(req.user, d))
      .filter((d) => !reqPid || !d.project_id || d.project_id === reqPid || (groups.get(d.project_id) && groups.get(d.project_id).parent === reqPid))
      .map((d) => Object.assign({}, d, {
        project_name: d.project_id ? (names[d.project_id] || d.project_id) : '',
        canDelete: canManageDeckRow(req.user, d),
      }));
    res.json({
      ok: true,
      data: {
        canManage: canManageAny(req.user),
        isAdmin: isAdmin(req.user),
        projects: allowedProjects(req.user),
        decks,
      },
    });
  } catch (err) { next(err); }
});

router.get('/api/pres/img/:deck/:page', requireUser, async (req, res, next) => {
  try {
    const isThumb = req.query.t === '1';
    const col = isThumb ? 'thumb' : 'image';
    const dcol = isThumb ? 'thumb_drive_id' : 'image_drive_id';
    const r = await db.query(`select ${col} as b, ${dcol} as drive_id from pres_pages where deck_id = $1 and page_no = $2`, [Number(req.params.deck) || 0, Number(req.params.page) || 0]);
    const row = r.rows[0];
    if (!row) return res.status(404).end();
    let buf = row.b;
    if (!buf && row.drive_id) {
      const token = await gauth.accessToken();
      buf = await fetchDriveFile(token, row.drive_id);
    }
    if (!buf) return res.status(404).end();
    res.set('Cache-Control', 'private, max-age=86400, immutable');
    res.type('jpeg').send(buf);
  } catch (err) { next(err); }
});

router.post('/api/pres/decks', requireUser, onlyManager, async (req, res, next) => {
  try {
    const title = String((req.body && req.body.title) || '').trim().slice(0, 160);
    const fileName = String((req.body && req.body.fileName) || '').trim().slice(0, 200);
    const pages = Number(req.body && req.body.pages);
    if (!title) return bad(res, 'Judul materi wajib diisi.');
    if (!Number.isInteger(pages) || pages < 1 || pages > MAX_PAGES) return bad(res, `Jumlah halaman harus 1–${MAX_PAGES}.`);
    const rawPid = String((req.body && req.body.projectId) || '').trim();
    let pid = resolveProjectId(rawPid);
    if (!isAdmin(req.user)) {
      const mine = allowedProjects(req.user);
      if (!mine.length) return res.status(403).json({ ok: false, error: 'Akun Anda tidak memiliki proyek yang dapat dikelola.' });
      if (!rawPid && mine.length === 1) pid = String(mine[0].id);
      if (!pid || !scopeOk(req.user, pid)) return res.status(403).json({ ok: false, error: 'Anda hanya dapat mengunggah PDF untuk proyek Anda sendiri.' });
    } else if (rawPid && !pid) {
      return bad(res, 'Proyek yang dipilih tidak ditemukan.');
    }
    const r = await db.query(
      'insert into pres_decks (title, file_name, pages, project_id, created_by) values ($1, $2, $3, $4, $5) returning id',
      [title, fileName, pages, pid || null, req.user.username]
    );
    res.json({ ok: true, data: { id: r.rows[0].id, project_id: pid || null } });
  } catch (err) { next(err); }
});

// Satu halaman: body = JSON { width, height, thumb, image } dengan gambar base64 JPEG.
router.post('/api/pres/decks/:id/pages/:n', requireUser, onlyManager, async (req, res, next) => {
  try {
    const id = Number(req.params.id), n = Number(req.params.n);
    const d = await db.query('select pages, ready, project_id, created_by from pres_decks where id = $1', [id]);
    if (!d.rows[0]) return bad(res, 'Materi tidak ditemukan.');
    if (!canManageDeckRow(req.user, d.rows[0])) return res.status(403).json({ ok: false, error: 'Materi PDF ini milik proyek lain.' });
    if (d.rows[0].ready) return bad(res, 'Materi sudah selesai diunggah.');
    if (!Number.isInteger(n) || n < 1 || n > d.rows[0].pages) return bad(res, 'Nomor halaman tidak valid.');
    const b = req.body || {};
    const jpg = (s) => { const m = /^data:image\/jpeg;base64,(.+)$/.exec(String(s || '')); return m ? Buffer.from(m[1], 'base64') : null; };
    const image = jpg(b.image), thumb = jpg(b.thumb);
    if (!image || !thumb || image.length < 100) return bad(res, 'Gambar halaman tidak terbaca.');
    if (image.slice(0, 2).toString('hex') !== 'ffd8') return bad(res, 'Gambar harus JPEG.');
    const w = Math.round(Number(b.width)), h = Math.round(Number(b.height));
    if (!(w > 0 && h > 0)) return bad(res, 'Ukuran halaman tidak valid.');
    let imageDriveId = null, thumbDriveId = null, dbThumb = thumb, dbImage = image;
    if (gauth.status().connected) {
      const token = await gauth.accessToken();
      const folderId = await ensurePresFolder(token);
      [imageDriveId, thumbDriveId] = await Promise.all([
        uploadJpegToDrive(token, folderId, `deck-${id}-p${n}.jpg`, image),
        uploadJpegToDrive(token, folderId, `deck-${id}-p${n}-thumb.jpg`, thumb),
      ]);
      dbThumb = null;
      dbImage = null;
    }
    await db.query(
      `insert into pres_pages (deck_id, page_no, width, height, thumb, image, thumb_drive_id, image_drive_id) values ($1,$2,$3,$4,$5,$6,$7,$8)
       on conflict (deck_id, page_no) do update set width = excluded.width, height = excluded.height, thumb = excluded.thumb, image = excluded.image, thumb_drive_id = excluded.thumb_drive_id, image_drive_id = excluded.image_drive_id`,
      [id, n, w, h, dbThumb, dbImage, thumbDriveId, imageDriveId]
    );
    res.json({ ok: true });
  } catch (err) { next(err); }
});

router.post('/api/pres/decks/:id/done', requireUser, onlyManager, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const d = await db.query('select pages, project_id, created_by from pres_decks where id = $1', [id]);
    if (!d.rows[0]) return bad(res, 'Materi tidak ditemukan.');
    if (!canManageDeckRow(req.user, d.rows[0])) return res.status(403).json({ ok: false, error: 'Materi PDF ini milik proyek lain.' });
    const c = await db.query('select count(*)::int as n from pres_pages where deck_id = $1', [id]);
    if (c.rows[0].n !== d.rows[0].pages) return bad(res, `Baru ${c.rows[0].n} dari ${d.rows[0].pages} halaman yang terunggah. Ulangi unggahan.`);
    await db.query('update pres_decks set ready = true where id = $1', [id]);
    await audit(req.user, 'pres_upload', 'pres_deck', id, { pages: d.rows[0].pages, project_id: d.rows[0].project_id || null });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

router.get('/api/pres/decks/:id', requireUser, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const d = await db.query('select id, title, file_name, pages, project_id, created_by from pres_decks where id = $1 and ready', [id]);
    if (!d.rows[0]) return res.status(404).json({ ok: false, error: 'Materi tidak ditemukan.' });
    if (!isAdmin(req.user) && !canManageDeckRow(req.user, d.rows[0])) {
      return res.status(403).json({ ok: false, error: 'Materi PDF ini milik proyek lain.' });
    }
    const p = await db.query('select page_no, width, height from pres_pages where deck_id = $1 order by page_no', [id]);
    res.json({ ok: true, data: Object.assign(d.rows[0], { pageList: p.rows }) });
  } catch (err) { next(err); }
});

// 11 Des 2026: file PDF asli (dikirim setelah semua halaman terunggah) supaya materi bisa diunduh kembali.
const MAX_PDF = 60 * 1024 * 1024;
const rebuildInFlight = new Map();
router.post('/api/pres/decks/:id/file', requireUser, onlyManager, express.raw({ type: 'application/pdf', limit: MAX_PDF }), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) return bad(res, 'ID materi tidak valid.');
    const d = await db.query('select ready, project_id, created_by, pdf_drive_id from pres_decks where id = $1', [id]);
    if (!d.rows[0]) return bad(res, 'Materi tidak ditemukan.');
    if (!canManageDeckRow(req.user, d.rows[0])) return res.status(403).json({ ok: false, error: 'Materi PDF ini milik proyek lain.' });
    if (d.rows[0].ready) return bad(res, 'Materi sudah selesai diunggah.');
    const buf = req.body;
    if (!Buffer.isBuffer(buf) || buf.length < 100 || buf.slice(0, 5).toString('latin1') !== '%PDF-') return bad(res, 'File PDF tidak terbaca.');
    let driveId = null, dbPdf = buf;
    if (gauth.status().connected) {
      const token = await gauth.accessToken();
      if (d.rows[0].pdf_drive_id) await deleteDriveFile(token, d.rows[0].pdf_drive_id);
      driveId = await uploadFileToDrive(token, await ensurePresFolder(token), `deck-${id}.pdf`, buf, 'application/pdf');
      dbPdf = null;
    }
    await db.query('update pres_decks set pdf = $2, pdf_drive_id = $3, pdf_size = $4 where id = $1', [id, dbPdf, driveId, buf.length]);
    await audit(req.user, 'pres_upload_pdf', 'pres_deck', id, { size: buf.length, drive: !!driveId });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// Susun ulang PDF dari halaman JPEG dengan deduplikasi agar request paralel tidak menghabiskan memori.
function rebuildDeckPdf(id) {
  if (rebuildInFlight.has(id)) return rebuildInFlight.get(id);
  const job = (async () => {
    const p = await db.query('select page_no, width, height, image, image_drive_id from pres_pages where deck_id = $1 order by page_no', [id]);
    const token = p.rows.some((x) => !x.image && x.image_drive_id) && gauth.status().connected ? await gauth.accessToken() : null;
    const pages = [];
    for (const x of p.rows) {
      let jpg = x.image;
      if (!jpg && x.image_drive_id && token) jpg = await fetchDriveFile(token, x.image_drive_id);
      if (!jpg) return { status: 502, error: `Gambar halaman ${x.page_no} tidak dapat diambil. Coba lagi nanti.` };
      const w = jpegSize(jpg);
      pages.push({ jpg, width: (w && w.w) || x.width || 1, height: (w && w.h) || x.height || 1 });
    }
    if (!pages.length) return { status: 404, error: 'Materi tidak punya halaman.' };
    return { buf: pdfFromJpegs(pages) };
  })();
  rebuildInFlight.set(id, job);
  job.finally(() => { rebuildInFlight.delete(id); });
  return job;
}

// Unduh materi PDF: file asli bila tersimpan, bila tidak disusun ulang dari gambar halaman.
router.get('/api/pres/decks/:id/pdf', requireUser, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) return bad(res, 'ID materi tidak valid.');
    const d = await db.query('select id, title, file_name, project_id, created_by, ready, pdf, pdf_drive_id from pres_decks where id = $1', [id]);
    const row = d.rows[0];
    if (!row || !row.ready) return res.status(404).json({ ok: false, error: 'Materi tidak ditemukan.' });
    if (!isAdmin(req.user) && !canManageDeckRow(req.user, row)) return res.status(403).json({ ok: false, error: 'Materi ini tidak dapat diunduh dari akun Anda.' });
    let buf = row.pdf;
    if (!buf && row.pdf_drive_id && gauth.status().connected) buf = await fetchDriveFile(await gauth.accessToken(), row.pdf_drive_id);
    let rebuilt = false;
    if (!buf) {
      const built = await rebuildDeckPdf(id);
      if (built.error) return res.status(built.status).json({ ok: false, error: built.error });
      buf = built.buf;
      rebuilt = true;
    }
    const base = String(row.file_name || row.title || 'materi').replace(/\.pdf$/i, '').replace(/[^\w .()\-]+/g, ' ').trim().slice(0, 120) || 'materi';
    res.set('Content-Disposition', `attachment; filename="${base.replace(/"/g, '')}.pdf"; filename*=UTF-8''${encodeURIComponent(base)}.pdf`);
    res.set('Cache-Control', 'private, no-store');
    if (rebuilt) res.set('X-PMO-Rebuilt', '1');
    res.type('application/pdf').send(buf);
  } catch (err) { next(err); }
});

// Ukuran asli JPEG (lebar/tinggi di penanda SOF) supaya PDF hasil susun ulang tidak terdistorsi.
function jpegSize(b) {
  if (!Buffer.isBuffer(b) || b.length < 11 || b[0] !== 0xff || b[1] !== 0xd8) return null;
  let i = 2;
  while (i + 1 < b.length) {
    if (b[i] !== 0xff) { i++; continue; }
    while (i < b.length && b[i] === 0xff) i++;
    if (i >= b.length) break;
    const m = b[i++];
    if (m === 0x00 || m === 0x01 || (m >= 0xd0 && m <= 0xd9)) continue;
    if (i + 2 > b.length) break;
    const L = b.readUInt16BE(i);
    if (L < 2 || i + L > b.length) break;
    if ((m >= 0xc0 && m <= 0xc3) || (m >= 0xc5 && m <= 0xc7) || (m >= 0xc9 && m <= 0xcb) || (m >= 0xcd && m <= 0xcf)) {
      if (i + 7 > b.length) break;
      const h = b.readUInt16BE(i + 3), w = b.readUInt16BE(i + 5);
      return w > 0 && h > 0 ? { h, w } : null;
    }
    i += L;
  }
  return null;
}

router.delete('/api/pres/decks/:id', requireUser, onlyManager, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const d = await db.query('select project_id, created_by from pres_decks where id = $1', [id]);
    if (!d.rows[0]) return bad(res, 'Materi tidak ditemukan.');
    if (!canManageDeckRow(req.user, d.rows[0])) return res.status(403).json({ ok: false, error: 'Materi ini hanya dapat dihapus oleh PIC / Input proyek terkait atau Admin.' });
    const driveRows = await db.query('select image_drive_id, thumb_drive_id from pres_pages where deck_id = $1', [id]);
    const pdfRow = await db.query('select pdf_drive_id from pres_decks where id = $1', [id]);
    // Lepaskan dari semua susunan slide.
    const sets = await db.query("select key, data from pres_sets where key <> '_settings' and key not like 'layout:%' and key not like 'settings:%'");
    for (const s of sets.rows) {
      const items = Array.isArray(s.data) ? s.data : [];
      const kept = items.filter((x) => Number(x.deck) !== id);
      if (kept.length !== items.length) await db.query('update pres_sets set data = $2 where key = $1', [s.key, JSON.stringify(kept)]);
    }
    await db.query('delete from pres_decks where id = $1', [id]);
    const driveIds = driveRows.rows.flatMap((x) => [x.image_drive_id, x.thumb_drive_id]).concat([pdfRow.rows[0] && pdfRow.rows[0].pdf_drive_id]).filter(Boolean);
    if (driveIds.length && gauth.status().connected) {
      gauth.accessToken().then((token) => Promise.all(driveIds.map((fid) => deleteDriveFile(token, fid)))).catch(() => {});
    }
    await audit(req.user, 'pres_delete', 'pres_deck', id, null);
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// Susunan slide tambahan + teks sampul/terima kasih untuk satu halaman presentasi.
router.get('/api/pres/set', requireUser, async (req, res, next) => {
  try {
    const normKey = (raw) => String(raw || '').toUpperCase().replace(/^EXECUTIVE$/, 'executive').replace(/^WEEKLY:/, 'weekly:').replace(/^PERSIAPAN:/, 'persiapan:');
    const key = normKey(req.query.key);
    if (!KEY_RE.test(key) || key === '_settings') return bad(res, 'Kunci presentasi tidak valid.');
    const fb = normKey(req.query.fallbackKey);
    const useFb = fb && fb !== key && KEY_RE.test(fb) && fb !== '_settings';
    const keys = [key, '_settings', 'layout:' + key, 'settings:' + key];
    if (useFb) keys.push(fb, 'layout:' + fb, 'settings:' + fb);
    const r = await db.query("select key, data from pres_sets where key = any($1::text[])", [keys]);
    const get = (k, d) => { const x = r.rows.find((y) => y.key === k); return x ? x.data : d; };
    const hasPrimaryItems = r.rows.some((y) => y.key === key && Array.isArray(y.data) && y.data.length);
    const hasPrimaryLayout = r.rows.some((y) => y.key === 'layout:' + key);
    const items = hasPrimaryItems ? get(key, []) : (useFb ? get(fb, []) : get(key, []));
    // Lengkapi ukuran halaman supaya slide bisa ditata tanpa menunggu gambar.
    const ids = [...new Set(items.map((x) => Number(x.deck)).filter(Boolean))];
    let meta = [];
    if (ids.length) {
      meta = (await db.query(
        'select p.deck_id, p.page_no, p.width, p.height, d.title, d.project_id, d.created_by from pres_pages p join pres_decks d on d.id = p.deck_id where d.ready and p.deck_id = any($1::int[])', [ids]
      )).rows;
    }
    const mids = [...new Set(items.filter((x) => x && x.type === 'model3d').map((x) => Number(x.model)).filter(Boolean))];
    const mrows = mids.length ? (await db.query('select id, project_id, title from model3d where id = any($1::bigint[])', [mids])).rows : [];
    const full = items.map((x) => {
      if (x && x.type === 'model3d') {
        const m = mrows.find((y) => Number(y.id) === Number(x.model));
        const pid = m ? m.project_id : '';
        return { type: 'model3d', model: Number(x.model) || 0, pos: x.pos || 'end', title: m ? m.title : String(x.title || ''), project: pid, missing: !m, canEdit: isAdmin(req.user) || (!!pid && scopeOk(req.user, pid)) };
      }
      if (x && x.type === 'proj') {
        const pid = String(x.project || '');
        const rpid = resolveProjectId(pid) || pid;
        return { type: 'proj', project: pid, kind: String(x.kind || ''), pos: x.pos || 'end', title: String(x.title || ''), canEdit: isAdmin(req.user) || scopeOk(req.user, rpid) };
      }
      if (x && x.type === 'video') {
        const pid = String(x.project || '');
        const rpid = resolveProjectId(pid) || pid;
        return { type: 'video', project: pid, week: Number(x.week) || 0, pos: x.pos || 'end', title: String(x.title || ''), canEdit: isAdmin(req.user) || scopeOk(req.user, rpid) };
      }
      const m = meta.find((y) => y.deck_id === Number(x.deck) && y.page_no === Number(x.page));
      return m ? { deck: m.deck_id, page: m.page_no, pos: x.pos || 'end', width: m.width, height: m.height, title: m.title, project: m.project_id || '', canEdit: canManageDeckRow(req.user, { project_id: m.project_id, created_by: m.created_by }) } : null;
    }).filter(Boolean);
    const lay = hasPrimaryLayout ? get('layout:' + key, {}) : (useFb ? get('layout:' + fb, {}) : {});
    const layout = { order: Array.isArray(lay.order) ? lay.order : [], hidden: Array.isArray(lay.hidden) ? lay.hidden : [] };
    res.json({
      ok: true,
      data: {
        key,
        items: full,
        layout,
        // 8 Des 2026: teks sampul/penutup Weekly per proyek (settings:weekly:<proyek>), diisi admin atau tim proyek.
        // Executive tetap memakai _settings (admin).
        settings: isProjKey(key)
          ? (r.rows.some((y) => y.key === 'settings:' + key) ? get('settings:' + key, {}) : (useFb ? get('settings:' + fb, {}) : {}))
          : get('_settings', {}),
        canSettings: isProjKey(key) ? canManageSet(req.user, key, fb) : isAdmin(req.user),
        canManage: canManageSet(req.user, key, fb),
        isAdmin: isAdmin(req.user),
        allowedProjects: canManageAny(req.user) ? allowedProjects(req.user) : [],
        pageProjectId: isProjKey(key) ? keyProjectId(key, fb) : '',
      },
    });
  } catch (err) { next(err); }
});

router.put('/api/pres/set', requireUser, onlyManager, async (req, res, next) => {
  try {
    const b = req.body || {};
    const key = String(b.key || '').toUpperCase().replace(/^EXECUTIVE$/, 'executive').replace(/^WEEKLY:/, 'weekly:').replace(/^PERSIAPAN:/, 'persiapan:');
    if (!KEY_RE.test(key) || key === '_settings') return bad(res, 'Kunci presentasi tidak valid.');
    if (!canManageSet(req.user, key, b.fallbackKey)) {
      return res.status(403).json({ ok: false, error: 'Anda tidak berhak mengatur susunan presentasi untuk proyek ini.' });
    }
    let items = (Array.isArray(b.items) ? b.items : []).slice(0, 200).map((x) => {
      if (x && x.type === 'model3d') {
        const model = Number(x.model);
        if (!Number.isInteger(model) || model < 1) return null;
        return { type: 'model3d', model, pos: String(x.pos || 'end').slice(0, 200), title: String(x.title || '').slice(0, 160) };
      }
      if (x && x.type === 'video') {
        const project = String(x.project || '').trim().slice(0, 60), week = Number(x.week);
        if (!project || /[\u0000-\u001f\u007f]/.test(project) || !Number.isInteger(week) || week < 1 || week > 2000) return null;
        return { type: 'video', project, week, pos: String(x.pos || 'end').slice(0, 200), title: String(x.title || '').slice(0, 160) };
      }
      if (x && x.type === 'proj') {
        // Slide proyek: ringkasan minggu terakhir, keuangan cut-off, look ahead, prognosa (src/gas/pres-proj.js).
        const project = String(x.project || '').trim().slice(0, 60), kind = String(x.kind || '');
        if (!project || /[\u0000-\u001f\u007f]/.test(project) || !PROJ_KINDS.includes(kind)) return null;
        return { type: 'proj', project, kind, pos: String(x.pos || 'end').slice(0, 200), title: String(x.title || '').slice(0, 160) };
      }
      return { deck: Number(x.deck), page: Number(x.page), pos: String(x.pos || 'end').slice(0, 200) };
    }).filter((x) => x && (x.type === 'video' || x.type === 'model3d' || x.type === 'proj' || (Number.isInteger(x.deck) && Number.isInteger(x.page))));

    const admin = isAdmin(req.user);
    const pagePid = isProjKey(key) ? keyProjectId(key, b.fallbackKey) : '';
    if (!admin) {
      const deckIds = [...new Set(items.filter((x) => x.deck).map((x) => x.deck))];
      const modelIds = [...new Set(items.filter((x) => x.type === 'model3d').map((x) => x.model))];
      const [dRes, mRes, exRes] = await Promise.all([
        deckIds.length ? db.query('select id, project_id, created_by from pres_decks where id = any($1::int[])', [deckIds]) : { rows: [] },
        modelIds.length ? db.query('select id, project_id from model3d where id = any($1::bigint[])', [modelIds]) : { rows: [] },
        db.query('select data from pres_sets where key = $1', [key]),
      ]);
      const dMap = new Map(dRes.rows.map((r) => [Number(r.id), r]));
      const mMap = new Map(mRes.rows.map((r) => [Number(r.id), r]));
      const existing = (exRes.rows[0] && Array.isArray(exRes.rows[0].data)) ? exRes.rows[0].data : [];
      const exSigs = new Set(existing.map(itemSig));
      const sameProj = (pid) => {
        if (!pagePid) return true;
        if (!pid) return false;
        if (String(pid) === String(pagePid)) return true;
        const g = groups.get(pid);
        return !!(g && String(g.parent || '') === String(pagePid));
      };
      const itemAllowed = (x) => {
        if (x.type === 'model3d') {
          const m = mMap.get(Number(x.model));
          return !!(m && scopeOk(req.user, m.project_id) && (!pagePid || sameProj(m.project_id)));
        }
        if (x.type === 'proj') {
          // Slide proyek: PIC/Input boleh memakai proyek mana pun dalam aksesnya (proyek & sub-proyek), juga di halaman Weekly proyek lain miliknya.
          return scopeOk(req.user, resolveProjectId(x.project) || x.project);
        }
        if (x.type === 'video') {
          const vp = resolveProjectId(x.project) || x.project;
          return scopeOk(req.user, vp) && (!pagePid || sameProj(vp));
        }
        const d = dMap.get(Number(x.deck));
        return !!(d && canManageDeckRow(req.user, d) && (!pagePid || !d.project_id || sameProj(d.project_id)));
      };
      for (const x of items) {
        if (!itemAllowed(x) && (pagePid || !exSigs.has(itemSig(x)))) {
          return res.status(403).json({ ok: false, error: 'Anda hanya dapat menambahkan PDF, video, model 3D, atau slide proyek milik proyek Anda sendiri (dan sub-proyeknya).' });
        }
      }
      if (!pagePid) {
        const sentSigs = new Set(items.map(itemSig));
        const exDeckIds = [...new Set(existing.filter((x) => x.deck).map((x) => Number(x.deck)).filter((id) => !dMap.has(id)))];
        const exModelIds = [...new Set(existing.filter((x) => x.type === 'model3d').map((x) => Number(x.model)).filter((id) => !mMap.has(id)))];
        if (exDeckIds.length) {
          (await db.query('select id, project_id, created_by from pres_decks where id = any($1::int[])', [exDeckIds])).rows.forEach((r) => dMap.set(Number(r.id), r));
        }
        if (exModelIds.length) {
          (await db.query('select id, project_id from model3d where id = any($1::bigint[])', [exModelIds])).rows.forEach((r) => mMap.set(Number(r.id), r));
        }
        existing.forEach((old) => {
          if (!sentSigs.has(itemSig(old)) && !itemAllowed(old)) {
            items.push(old);
          }
        });
      }
    }

    await db.query(
      `insert into pres_sets (key, data, updated_by, updated_at) values ($1, $2, $3, now())
       on conflict (key) do update set data = excluded.data, updated_by = excluded.updated_by, updated_at = now()`,
      [key, JSON.stringify(items), req.user.username]
    );
    if (b.layout && typeof b.layout === 'object' && (admin || isProjKey(key))) {
      const clean = (a) => (Array.isArray(a) ? a : []).map((t) => String(t || '').slice(0, 200)).filter(Boolean).slice(0, 200);
      const lay = { order: clean(b.layout.order), hidden: clean(b.layout.hidden) };
      await db.query(
        `insert into pres_sets (key, data, updated_by, updated_at) values ($1, $2, $3, now())
         on conflict (key) do update set data = excluded.data, updated_by = excluded.updated_by, updated_at = now()`,
        ['layout:' + key, JSON.stringify(lay), req.user.username]
      );
    }
    // Weekly: teks sampul per proyek (tim proyek boleh, sudah lolos canManageSet di atas). Executive: global, admin saja.
    const weeklySet = isProjKey(key);
    if ((weeklySet || admin) && b.settings && typeof b.settings === 'object') {
      const s = {};
      ['coverTitle', 'coverSub', 'thanksSub', 'thanksContact'].forEach((k) => { if (b.settings[k] !== undefined) s[k] = String(b.settings[k] || '').slice(0, 200); });
      await db.query(
        `insert into pres_sets (key, data, updated_by, updated_at) values ($1, $2, $3, now())
         on conflict (key) do update set data = excluded.data, updated_by = excluded.updated_by, updated_at = now()`,
        [weeklySet ? 'settings:' + key : '_settings', JSON.stringify(s), req.user.username]
      );
    }
    res.json({ ok: true });
  } catch (err) { next(err); }
});

// ---------------------------------------------------------------- isu manajemen (slide presentasi)
// Satu sumber untuk Monthly & Weekly. Isu terbuka selalu tampil; isu Selesai tampil selama `days` hari
// setelah ditutup (Weekly 7, Monthly 31). Admin: semua proyek; PIC/Input: proyek & sub-proyeknya.
const ISSUE_CAT = ['Biaya', 'Jadwal', 'Teknis', 'Perizinan', 'Kontrak', 'K3', 'SDM', 'Lainnya'];
const ISSUE_SEV = ['Tinggi', 'Sedang', 'Rendah'];
const ISSUE_ST = ['Baru', 'Proses', 'Selesai'];
// Bidang (9 Des 2026): EPCC ditarik ke Concern item Weekly, K3 ke Issue K3, Syarat ED ke Proyek Persiapan.
const ISSUE_BIDANG = ['Engineering', 'Procurement', 'Construction', 'Commissioning', 'K3', 'Syarat ED', 'Umum'];
const isKtr = (u) => !!u && u.role === 'kontraktor';
// Kolom date dibaca node-postgres sebagai tengah malam waktu lokal: format dengan komponen lokal (bukan toISOString/UTC).
const ymd = (v) => { if (!v) return ''; const d = v instanceof Date ? v : new Date(v); return isNaN(d) ? String(v).slice(0, 10) : d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
function issueOut(r, u) {
  return {
    id: Number(r.id), project: r.project_id, category: r.category, title: r.title, detail: r.detail, ask: r.ask,
    severity: r.severity, status: r.status, pic: r.pic, target: ymd(r.target), bidang: r.bidang || 'Umum', prepStepId: r.prep_step_id ? Number(r.prep_step_id) : null,
    createdBy: r.created_by || '', createdAt: r.created_at, updatedBy: r.updated_by || '', updatedAt: r.updated_at, closedAt: r.closed_at,
    canEdit: scopeOk(u, r.project_id),
  };
}
router.get('/api/pres/issues', requireUser, async (req, res, next) => {
  try {
    if (isKtr(req.user)) return res.status(403).json({ ok: false, error: 'Isu manajemen tidak tersedia untuk akun ini.' });
    const days = Math.max(1, Math.min(120, Number(req.query.days) || 31));
    const pid = resolveProjectId(req.query.project) || String(req.query.project || '').trim();
    const r = await db.query(
      `select * from pres_issues where status <> 'Selesai' or closed_at is null or closed_at >= now() - ($1::int * interval '1 day') order by created_at`, [days]);
    let rows = r.rows;
    if (pid) rows = rows.filter((x) => x.project_id === pid || ((groups.get(x.project_id) || {}).parent === pid));
    const ids = rows.map((x) => Number(x.id));
    const lastBy = new Map();
    const actBy = new Map();
    if (ids.length) {
      const [uRes, aRes] = await Promise.all([
        db.query(
          `select distinct on (issue_id) issue_id, tgl, progress
             from pres_issue_updates
            where issue_id = any($1) and jenis <> 'nihil' and length(trim(coalesce(progress, ''))) > 0
            order by issue_id, tgl desc, id desc`, [ids]),
        db.query(
          `select issue_id, title, progress, status
             from pres_issue_actions
            where issue_id = any($1)
            order by id`, [ids]),
      ]);
      uRes.rows.forEach((u) => { lastBy.set(Number(u.issue_id), { tgl: ymd(u.tgl), progress: String(u.progress || '').trim() }); });
      aRes.rows.forEach((a) => {
        const k = Number(a.issue_id);
        if (!actBy.has(k)) actBy.set(k, []);
        actBy.get(k).push({ title: String(a.title || '').trim(), progress: Number(a.progress || 0), status: String(a.status || '') });
      });
    }
    const names = {};
    allProjects().forEach((p) => { names[p.id] = p.name; });
    res.json({ ok: true, data: { issues: rows.map((x) => {
      const id = Number(x.id);
      const allActs = actBy.get(id) || [];
      const openActs = allActs.filter((a) => a.status !== 'Selesai').map((a) => ({ title: a.title, progress: a.progress }));
      const progress = x.status === 'Selesai' ? 100
        : (allActs.length ? Math.round(allActs.reduce((t, a) => t + a.progress, 0) / allActs.length) : null);
      return Object.assign(issueOut(x, req.user), {
        projectName: names[x.project_id] || x.project_id,
        progress,
        lastUpdate: lastBy.get(id) || null,
        actions: openActs,
        actionsTotal: openActs.length,
      });
    }),
      allowedProjects: canManageAny(req.user) ? allowedProjects(req.user) : [], isAdmin: isAdmin(req.user),
      options: { categories: ISSUE_CAT, severities: ISSUE_SEV, statuses: ISSUE_ST, bidang: ISSUE_BIDANG } } });
  } catch (err) { next(err); }
});
router.post('/api/pres/issues', requireUser, async (req, res, next) => {
  try {
    const b = req.body || {};
    const clip = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
    const project = resolveProjectId(b.project) || clip(b.project, 60);
    if (!project || !scopeOk(req.user, project)) return res.status(403).json({ ok: false, error: 'Anda hanya dapat mengisi isu untuk proyek Anda sendiri (dan sub-proyeknya).' });
    const title = clip(b.title, 200);
    if (!title) return bad(res, 'Judul isu wajib diisi.');
    const cat = ISSUE_CAT.includes(b.category) ? b.category : 'Lainnya';
    const sev = ISSUE_SEV.includes(b.severity) ? b.severity : 'Sedang';
    const st = ISSUE_ST.includes(b.status) ? b.status : 'Baru';
    const target = /^\d{4}-\d{2}-\d{2}$/.test(String(b.target || '')) ? b.target : null;
    // Bidang hanya diubah bila dikirim (editor presentasi lama tidak mengirimnya).
    const bidang = ISSUE_BIDANG.includes(b.bidang) ? b.bidang : null;
    const vals = [project, cat, title, clip(b.detail, 1200), clip(b.ask, 600), sev, st, clip(b.pic, 120), target, req.user.username, bidang];
    let row;
    if (b.id) {
      const cur = (await db.query('select * from pres_issues where id = $1', [Number(b.id)])).rows[0];
      if (!cur) return res.status(404).json({ ok: false, error: 'Isu tidak ditemukan.' });
      if (!scopeOk(req.user, cur.project_id)) return res.status(403).json({ ok: false, error: 'Anda tidak berhak mengubah isu ini.' });
      row = (await db.query(
        `update pres_issues set project_id=$1, category=$2, title=$3, detail=$4, ask=$5, severity=$6, status=$7, pic=$8, target=$9, updated_by=$10, updated_at=now(),
           bidang = coalesce($11, bidang), closed_at = case when $7 = 'Selesai' then coalesce(closed_at, now()) else null end where id = $12 returning *`, vals.concat([Number(b.id)]))).rows[0];
    } else {
      row = (await db.query(
        `insert into pres_issues (project_id, category, title, detail, ask, severity, status, pic, target, created_by, updated_by, bidang, closed_at)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$10, coalesce($11, 'Umum'), case when $7 = 'Selesai' then now() else null end) returning *`, vals)).rows[0];
    }
    // Kaitan ke syarat ED (Proyek Persiapan). Hanya diubah bila dikirim; syarat harus milik proyek yang sama.
    if (b.prepStepId !== undefined) {
      let sid = Number(b.prepStepId) || null;
      if (sid) {
        const ok = (await db.query('select 1 from prep_steps where id = $1 and project_id = $2 and parent_id is null', [sid, row.project_id])).rows[0];
        if (!ok) sid = null;
      }
      row = (await db.query('update pres_issues set prep_step_id = $2 where id = $1 returning *', [row.id, sid])).rows[0];
    }
    try { require('../lib/isu-cache').refreshSoon(); } catch (_) { /* pengingat lonceng menyusul */ }
    res.json({ ok: true, data: issueOut(row, req.user) });
  } catch (err) { next(err); }
});
router.post('/api/pres/issues/:id/delete', requireUser, async (req, res, next) => {
  try {
    const cur = (await db.query('select project_id from pres_issues where id = $1', [Number(req.params.id) || 0])).rows[0];
    if (!cur) return res.status(404).json({ ok: false, error: 'Isu tidak ditemukan.' });
    if (!scopeOk(req.user, cur.project_id)) return res.status(403).json({ ok: false, error: 'Anda tidak berhak menghapus isu ini.' });
    await db.query('delete from pres_issues where id = $1', [Number(req.params.id)]);
    try { require('../lib/isu-cache').refreshSoon(); } catch (_) { /* abaikan */ }
    res.json({ ok: true });
  } catch (err) { next(err); }
});

module.exports = router;
// Dipakai routes/isu.js (halaman Isu Manajemen) agar aturan akses & normalisasi proyek tetap satu.
module.exports.issueKit = { ISSUE_CAT, ISSUE_SEV, ISSUE_ST, ISSUE_BIDANG, isKtr, isAdmin, canManageAny, scopeOk, allProjects, resolveProjectId, allowedProjects, issueOut, ymd };
