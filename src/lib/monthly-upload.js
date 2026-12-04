'use strict';

/**
 * Input Progress Bulanan · unggah file laporan bulanan (4 Des 2026).
 *
 * Sama dengan unggah materi mingguan (src/lib/weekly-upload.js): browser mengirim file LANGSUNG ke Google
 * Drive akun tim proyek (resumable upload, potongan 16 MB), tidak lewat VPS. Server hanya membuat sesi unggah,
 * memeriksa hasilnya, dan membuka akses "siapa saja yang memiliki link". Link hasil unggah diisikan ke kolom
 * "Link laporan bulanan", lalu ikut tersimpan lewat Simpan laporan seperti link tempel biasa (termasuk
 * sinkron dua arah ke Document Control).
 *
 * Folder tujuan: <folder akun tim>/Laporan Bulanan/<YYYY-MM>/
 * Nama file   : "Laporan Bulanan YYYY-MM - <nama asli>.<ext>"
 * Hak akses   : ADMIN, PIC/INPUT proyeknya (sama dengan siapa yang boleh mengisi Input Progress Bulanan).
 *               Kontraktor tidak.
 * File yang diganti tidak dibuang otomatis (bisa dihapus manual dari Drive akun tim).
 */

const wu = require('./weekly-upload');
const arsip = require('../arsip/service');

const MB = 1024 * 1024;
const MAX = 200 * MB;
const EXT = /\.(pdf|pptx?|xlsx?|docx?)$/i;
const ROOT = 'Laporan Bulanan';
const SESSION_TTL = 7 * 24 * 3600 * 1000;
const sessions = new Map(); // 'PID|nama file' -> { folder, at }

const pidOf = (v) => String(v || '').trim().toUpperCase();
const fail = (msg, status) => Object.assign(new Error(msg), { status: status || 400 });
const mbText = (n) => Math.max(1, Math.round(n / MB)) + ' MB';

function canUpload(lu, pid) {
  if (!lu) return false;
  const role = String(lu.role || '').toUpperCase();
  if (role === 'KONTRAKTOR') return false;
  return wu.canUpload(lu, pid);
}

function monthOf(v) {
  const m = /^(\d{4})-(\d{2})$/.exec(String(v || '').trim());
  if (!m || +m[2] < 1 || +m[2] > 12 || +m[1] < 2000 || +m[1] > 2100) throw fail('Bulan laporan tidak valid.');
  return m[1] + '-' + m[2];
}

function safeName(s) {
  return String(s || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 150);
}

async function status(lu, pid) {
  if (!canUpload(lu, pid)) return { ready: false, reason: 'Akun Anda tidak boleh mengunggah laporan untuk proyek ini.' };
  return wu.status(pid);
}

async function session(lu, body, origin) {
  const pid = pidOf(body.projectId);
  const month = monthOf(body.month);
  const name = String(body.name || '');
  const size = Number(body.size || 0);
  if (!canUpload(lu, pid)) throw fail('Akun Anda tidak boleh mengunggah laporan untuk proyek ini.', 403);
  if (!name || !(size > 0)) throw fail('File kosong.');
  if (!EXT.test(name)) throw fail('Jenis file harus PDF, PowerPoint, Excel atau Word.');
  if (size > MAX) throw fail('Ukuran file ' + mbText(size) + ' melebihi batas 200 MB.');
  const st = await wu.status(pid);
  if (!st.ready) throw fail(st.reason);
  if (st.free != null && st.free < size) throw fail('Ruang Drive akun tim tidak cukup: perlu ' + mbText(size) + ', tersisa ' + mbText(st.free) + '. Kosongkan sampah Drive atau tambah kapasitas.');
  const acc = await arsip.account(pid);
  const tok = await arsip.token(pid);
  const cache = new Map();
  const root = await arsip.subFolder(tok, acc.folder_id, ROOT, cache);
  const parent = await arsip.subFolder(tok, root, month, cache);
  const ext = (name.match(/\.[A-Za-z0-9]{1,6}$/) || [''])[0];
  const fname = 'Laporan Bulanan ' + month + ' - ' + safeName(name.replace(/\.[A-Za-z0-9]{1,6}$/, '')) + ext;
  const res = await arsip.gapi(tok, arsip.UPLOAD + '/files?uploadType=resumable&supportsAllDrives=true&fields=id,name,size,mimeType', {
    method: 'POST', raw: true,
    headers: { Origin: origin, 'X-Upload-Content-Type': String(body.type || 'application/octet-stream'), 'X-Upload-Content-Length': String(size) },
    body: { name: fname, parents: [parent] },
  });
  if (!res.ok) throw fail('Google menolak sesi unggah (HTTP ' + res.status + ').', 502);
  const now = Date.now();
  for (const [k, v] of sessions) if (now - v.at > SESSION_TTL) sessions.delete(k);
  sessions.set(pid + '|' + fname, { folder: parent, at: now });
  return { uploadUrl: res.headers.get('location'), name: fname, chunk: 16 * MB };
}

async function done(lu, body) {
  const pid = pidOf(body.projectId);
  const month = monthOf(body.month);
  const fileId = String(body.fileId || '').trim();
  if (!canUpload(lu, pid)) throw fail('Akun Anda tidak boleh mengunggah laporan untuk proyek ini.', 403);
  if (!/^[A-Za-z0-9_-]{10,}$/.test(fileId)) throw fail('ID file tidak valid.');
  const tok = await arsip.token(pid);
  const f = await arsip.gapi(tok, arsip.DRIVE + '/files/' + fileId + '?supportsAllDrives=true&fields=id,name,size,mimeType,parents,trashed');
  const ses = sessions.get(pid + '|' + f.name);
  const ok = ses ? (f.parents || []).includes(ses.folder) : String(f.name || '').startsWith('Laporan Bulanan ' + month + ' - ');
  if (!ok || f.trashed) throw fail('File tidak dikenali sebagai unggahan laporan bulan ini.');
  await arsip.shareAnyone(tok, f.id);
  if (ses) sessions.delete(pid + '|' + f.name);
  return { url: arsip.viewUrl(f.id), name: f.name, size: f.size ? Number(f.size) : null };
}

module.exports = { canUpload, status, session, done, monthOf, MAX };
