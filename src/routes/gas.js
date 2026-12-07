'use strict';

/**
 * Halaman dan fungsi aplikasi lama (Apps Script) yang dijalankan di server baru.
 *   GET  /app?page=...      : sama seperti doGet di Apps Script
 *   POST /app/rpc/:fungsi   : pengganti google.script.run
 * Login memakai sesi baru (cookie). Akun diterjemahkan ke bentuk yang dikenal kode lama.
 */

const express = require('express');
const runtime = require('../gas/runtime');
const store = require('../gas/store');
const { PORTAL_INTRO_SNIPPET } = require('../gas/portal-intro');
const navTheme = require('../gas/nav-theme');
const groupsR3 = require('../gas/groups-r3');
const db = require('../db');
const groups = require('../lib/groups');
const { clearCache } = require('../gas/services');
const session = require('../session');
const access = require('../lib/access');
const { requireUser, forbidden, audit } = require('../middleware/auth');

const router = express.Router();

// Halaman yang boleh dibuka akun kontraktor (selain itu ditolak sebelum kode lama berjalan).
// Data tiap halaman tetap dibatasi ke proyek kontraktor di sisi server (lihat src/gas/ktr-access.js).
const viewerAccess = require('../gas/viewer-access');
const KONTRAKTOR_PAGES = ['', 'portal', 'pep', 'weekly', 'engineering', 'epcc', 'procurement', 'construction', 'commissioning', 'live', 'spotlight', 'lobby', 'visual3d', 'documents', 'input'];

function appUrl(req) {
  const base = process.env.APP_BASE_URL || (req.protocol + '://' + req.get('host'));
  return base.replace(/\/$/, '') + '/app';
}

/** Akun baru -> bentuk akun kode lama (role huruf besar, projectId tunggal). */
function legacyUser(u) {
  if (!u) return null;
  const ids = Array.isArray(u.project_ids) ? u.project_ids : [];
  let role;
  if (u.role === 'admin') role = 'ADMIN';
  else if (u.role === 'input') role = ['INPUT', 'PIC'].includes(String(u.legacy_role || '').toUpperCase()) ? String(u.legacy_role).toUpperCase() : 'INPUT';
  else if (u.role === 'kontraktor') role = 'KONTRAKTOR';
  else role = String(u.legacy_role || 'VIEWER').toUpperCase() === 'ADMIN' ? 'VIEWER' : String(u.legacy_role || 'VIEWER').toUpperCase();
  let projectId;
  if (u.role === 'admin' || ids.includes(access.ALL)) projectId = 'ALL';
  else projectId = ids[0] || '';
  return {
    username: u.username,
    name: u.full_name || u.username,
    nama: u.full_name || u.username,
    role,
    project: u.team || projectId,
    projectId,
    mustChangePassword: false,
    senaAccess: u.role === 'admin' || u.sena_access === true,
    projectIds: ids.slice(),
  };
}

/** Skrip yang disisipkan ke setiap halaman lama: pengganti google.script.run. */
function clientShim(user) {
  // pmoUser: peran akun untuk menu di browser (kode lama membacanya dari sessionStorage).
  const pu = user ? JSON.stringify({ username: user.username, name: user.name, role: user.role, project: user.project, projectId: user.projectId }).replace(/</g, '\\u003c') : '';
  return `<script>
(function () {
  try { sessionStorage.setItem('pmoSessionToken', 'server-session'); } catch (e) {}
  ${pu ? `try { sessionStorage.setItem('pmoUser', JSON.stringify(${pu})); } catch (e) {}` : ''}
  function call(name, args, ok, fail, userObj, attempt) {
    attempt = attempt || 0;
    fetch('/app/rpc/' + encodeURIComponent(name), {
      method: 'POST', credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ args: args })
    }).then(function (r) {
      if (r.status === 401) { location.href = '/login'; throw new Error('Sesi berakhir.'); }
      if ((r.status === 502 || r.status === 503 || r.status === 504) && attempt < 1 && /^(get|list|load|read|find|search|peek|check|auth)/i.test(name)) {
        return new Promise(function (resolve) { setTimeout(resolve, 1500); }).then(function () {
          return call(name, args, ok, fail, userObj, attempt + 1);
        });
      }
      return r.text().then(function (txt) {
        try { return JSON.parse(txt); }
        catch (e) {
          throw new Error(r.status >= 500 ? 'Server sedang sibuk atau memuat ulang (HTTP ' + r.status + '). Coba muat ulang halaman.' : 'Respons server tidak valid (HTTP ' + r.status + ').');
        }
      });
    }).then(function (j) {
      if (!j) return;
      if (j.ok) { if (ok) ok(j.data, userObj); return; }
      var err = new Error((j && j.error) || 'Terjadi kesalahan di server.'); err.name = 'ScriptError';
      if (fail) fail(err, userObj); else console.error(err.message);
    }).catch(function (e) { if (fail) fail(e, userObj); else console.error(e); });
  }
  function runner(ok, fail, userObj) {
    return new Proxy({}, {
      get: function (t, name) {
        if (name === 'withSuccessHandler') return function (h) { return runner(h, fail, userObj); };
        if (name === 'withFailureHandler') return function (h) { return runner(ok, h, userObj); };
        if (name === 'withUserObject') return function (o) { return runner(ok, fail, o); };
        if (typeof name !== 'string') return undefined;
        return function () { call(name, Array.prototype.slice.call(arguments), ok, fail, userObj); };
      }
    });
  }
  window.google = window.google || {};
  window.google.script = {
    run: runner(null, null, undefined),
    host: { close: function () {}, setHeight: function () {}, setWidth: function () {}, editor: { focus: function () {} }, origin: location.origin },
    url: { getLocation: function (cb) {
      var q = new URLSearchParams(location.search), p = {}, ps = {};
      q.forEach(function (v, k) { if (!(k in p)) p[k] = v; (ps[k] = ps[k] || []).push(v); });
      cb({ parameter: p, parameters: ps, hash: location.hash.replace(/^#/, '') });
    } },
    history: { push: function (s, p, h) { var q = new URLSearchParams(p || {}).toString(); history.pushState(s, '', '?' + q + (h ? '#' + h : '')); },
               replace: function (s, p, h) { var q = new URLSearchParams(p || {}).toString(); history.replaceState(s, '', '?' + q + (h ? '#' + h : '')); },
               setChangeHandler: function (fn) { window.addEventListener('popstate', function (e) { fn({ state: e.state, location: {} }); }); } }
  };
})();
</script>`;
}

const UJI_BANNER = '<div id="pmoUjiBanner" style="position:fixed;left:0;right:0;bottom:0;z-index:2147483000;background:#b45309;color:#fff;font:600 13px/1.4 system-ui,sans-serif;padding:6px 12px;text-align:center">MODE UJI COBA — data yang diisi di sini dapat dikembalikan ke versi Google Sheets oleh Admin.</div>';

function wrapPage(out, opts) {
  let html = out.getContent();
  if (opts && opts.intro) html = /<\/body>/i.test(html) ? html.replace(/<\/body>/i, PORTAL_INTRO_SNIPPET + '</body>') : html + PORTAL_INTRO_SNIPPET;
  let tail = navTheme.NAV_SNIPPET;
  if (opts && ['monthly', 'report', 'monthlydoc', 'weeklyprint', 'input'].includes(opts.page)) {
    tail += groupsR3.selectGroupsSnippet(groups.all(), opts.page);
  }
  if (/<\/body>/i.test(html)) html = html.replace(/<\/body>(?![\s\S]*<\/body>)/i, () => tail + '</body>');
  else html += tail;
  if (store.mode() === 'uji') html = /<\/body>/i.test(html) ? html.replace(/<\/body>/i, UJI_BANNER + '</body>') : html + UJI_BANNER;
  const head = [
    '<meta charset="utf-8">',
    out.getTitle() && !/<title[\s>]/i.test(html) ? '<title>' + out.getTitle().replace(/</g, '&lt;') + '</title>' : '',
    ...out._meta.filter(([n]) => !new RegExp('name=["\\\']' + n + '["\\\']', 'i').test(html))
      .map(([n, c]) => '<meta name="' + n + '" content="' + String(c).replace(/"/g, '&quot;') + '">'),
    out._favicon ? '<link rel="icon" type="image/png" href="' + (/1JP0hqePxcaiFN0aZ2dv6WJ6qCNwrRLxf/.test(out._favicon) ? '/media/brand/icon.png' : out._favicon) + '">' : '',
    clientShim(opts && opts.user),
    navTheme.accentHead((opts && opts.accent) || 'blue'),
  ].filter(Boolean).join('\n');
  if (/<head[^>]*>/i.test(html)) html = html.replace(/<head[^>]*>/i, (m) => m + '\n' + head);
  else if (/<html[^>]*>/i.test(html)) html = html.replace(/<html[^>]*>/i, (m) => m + '\n<head>' + head + '</head>');
  else html = '<!doctype html>\n<html><head>' + head + '</head><body>\n' + html + '\n</body></html>';
  if (!/^\s*<!doctype/i.test(html)) html = '<!doctype html>\n' + html;
  return html;
}

function makeScope(req, res) {
  let loggedOut = false;
  const scope = runtime.createScope({
    user: legacyUser(req.user),
    appUrl: appUrl(req),
    onLogout: () => { loggedOut = true; },
  });
  return { scope, wasLoggedOut: () => loggedOut };
}

function hasSheetChanges() {
  for (const b of store.state.books.values()) {
    if (b.deleted.size || b.dirtySheets().some((d) => !store.writableInReadOnly(d.name))) return true;
  }
  return false;
}

// --- Halaman ---------------------------------------------------------------
router.get('/app', requireUser, async (req, res, next) => {
  try {
    const page = String(req.query.page || '').toLowerCase();
    if (!page) return res.redirect('/app?page=portal');
    if (req.user.role === 'kontraktor' && !KONTRAKTOR_PAGES.includes(page)) return forbidden(req, res);
    // Akun USER / VIEWER: tanpa EPCC Control (src/gas/viewer-access.js).
    if (viewerAccess.noEpcc(req.user) && viewerAccess.EPCC_PAGES.includes(page)) return forbidden(req, res, 'EPCC Control hanya untuk akun Admin, PIC, Input, dan Kontraktor.');
    const book = store.book();
    if (!book || !book.sheets.has('DATA MINGGUAN PROYEK')) {
      if (req.user.role === 'admin') return res.redirect('/admin/data');
      return forbidden(req, res, 'Data dashboard belum diimpor. Hubungi Admin PMO.');
    }

    const parameter = {};
    const parameters = {};
    Object.keys(req.query).forEach((k) => {
      const v = req.query[k];
      parameters[k] = Array.isArray(v) ? v.map(String) : [String(v)];
      parameter[k] = parameters[k][0];
    });
    const { scope } = makeScope(req, res);
    const out = scope.exported.doGet({ parameter, parameters, queryString: new URLSearchParams(parameter).toString() });
    if (store.readOnly() && hasSheetChanges()) { await store.revertDirty(); clearCache(); }
    await store.flush();
    res.set('Cache-Control', 'no-store');
    res.type('html').send(wrapPage(out, {
      user: legacyUser(req.user),
      intro: page === 'portal' && store.introEnabled(),
      page,
      accent: navTheme.cleanAccent(req.user.ui_accent) || store.defaultAccent(),
    }));
  } catch (err) {
    next(err);
  }
});

// --- Preferensi tampilan per akun ------------------------------------------
router.post('/api/prefs/accent', requireUser, async (req, res, next) => {
  try {
    const accent = navTheme.cleanAccent(req.body && req.body.accent);
    if (!accent) return res.status(400).json({ ok: false, error: 'Pilihan tema tidak dikenal.' });
    await db.query('update users set ui_accent = $1 where id = $2', [accent, req.user.id]);
    res.json({ ok: true, data: { accent } });
  } catch (err) {
    next(err);
  }
});

// --- Pengganti google.script.run --------------------------------------------
router.post('/app/rpc/:fn', requireUser, async (req, res, next) => {
  try {
    const name = String(req.params.fn || '');
    const args = Array.isArray(req.body && req.body.args) ? req.body.args : [];
    if (!runtime.isPublic(name)) {
      return res.status(404).json({ ok: false, error: 'Fungsi tidak dikenal: ' + name });
    }
    if (viewerAccess.noEpcc(req.user) && viewerAccess.EPCC_FNS.has(name)) {
      return res.status(403).json({ ok: false, error: 'Akun Anda tidak memiliki akses EPCC Control.' });
    }
    const started = Date.now();
    let result;
    let failed = null;
    const { scope, wasLoggedOut } = makeScope(req, res);
    try {
      const fn = scope.exported[name];
      if (typeof fn !== 'function') throw new Error('Fungsi tidak dikenal: ' + name);
      result = fn.apply(null, args);
    } catch (err) {
      failed = err;
    }
    if (store.readOnly() && hasSheetChanges()) {
      // Mode baca-saja: rumus spreadsheet belum dihitung ulang di server, jadi input
      // tetap dilakukan di aplikasi lama. Perubahan dibatalkan supaya data tidak menyimpang.
      try {
        const reverted = await store.revertDirty();
        clearCache();
        console.warn(JSON.stringify({ ev: 'gas_readonly_block', fn: name, sheets: reverted }));
      } catch (revErr) {
        console.error(JSON.stringify({ ev: 'gas_revert_fail', fn: name, message: String(revErr.message || revErr) }));
      }
      failed = new Error('Server baru masih dalam mode baca. Simpan atau ubah data melalui aplikasi lama (Apps Script); data di sini mengikuti Google Sheets secara otomatis.');
    }
    try {
      await store.flush();
    } catch (err) {
      console.error(JSON.stringify({ ev: 'gas_flush_fail', fn: name, message: String(err.message || err) }));
      if (!failed) failed = new Error('Data gagal disimpan ke database. Coba lagi.');
    }
    // Kelompok proyek dari menu Tambah/Edit Proyek: ikut tersimpan hanya bila penyimpanan proyek berhasil.
    try {
      if (failed) await groups.discard();
      else await groups.settle();
    } catch (err) {
      console.error(JSON.stringify({ ev: 'project_group_save_fail', fn: name, message: String(err.message || err) }));
      if (!failed) failed = new Error('Data proyek tersimpan, tetapi kelompok proyek gagal disimpan. Atur ulang di menu Kelompok Proyek.');
      await groups.load().catch(() => {});
    }
    // Input mingguan: tandai kiriman kontraktor terpakai + buang file unggahan lama yang tidak dipakai lagi.
    if (!failed && name === 'submitWeeklyInput') require('../lib/weekly-upload').afterSave(args[1] || {}, legacyUser(req.user)).catch((e) => console.error(JSON.stringify({ ev: 'weekly_upload_after_fail', message: String(e.message || e) })));
    // Hapus laporan bulanan: rincian valas / Biaya lain ikut dihapus, isi lama dicatat di audit (src/gas/monthly-delete.js).
    if (!failed && name === 'deleteMonthlyReport' && result) {
      const { before, ...rest } = result;
      result = rest;
      let costFx = null;
      try {
        costFx = await require('../lib/fx').deleteCost(rest.projectId, rest.monthKey);
        if (costFx.length) { require('./fx').bumpData(); await store.flush(); }
      } catch (err) {
        console.error(JSON.stringify({ ev: 'cost_fx_delete_fail', message: String(err.message || err) }));
        failed = new Error('Laporan ' + rest.month + ' dihapus, tetapi rincian mata uang / biaya lain belum terhapus. Muat ulang halaman lalu hapus sekali lagi.');
      }
      await audit(req.user, 'monthly_delete', 'project', rest.projectId, { month: rest.monthKey, before, costFx });
    }
    if (!failed && name === 'saveProjectSetup') await require('../lib/project-sync').syncProjects().catch(() => {});
    const ms = Date.now() - started;
    if (ms > 3000) console.warn(JSON.stringify({ ev: 'gas_slow', fn: name, ms }));

    if (wasLoggedOut()) {
      try {
        const token = req.cookies ? req.cookies[session.COOKIE] : null;
        await session.destroy(token);
        session.clearCookie(res);
        await audit(req.user, 'logout', 'user', req.user.username, { via: 'app' });
      } catch (outErr) {
        console.error(JSON.stringify({ ev: 'gas_logout_fail', message: String(outErr.message || outErr) }));
      }
    }
    if (failed) {
      const msg = String((failed && failed.message) || failed);
      if (!/^(Sesi|Akun|Halaman|Fitur|Tidak ada|Data|Server baru)/.test(msg)) {
        console.error(JSON.stringify({ ev: 'gas_error', fn: name, message: msg.slice(0, 300) }));
      }
      return res.json({ ok: false, error: msg });
    }
    return res.json({ ok: true, data: result === undefined ? null : result });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
module.exports.legacyUser = legacyUser;
