#!/usr/bin/env node
'use strict';
/**
 * Verifikasi WAJIB sebelum menyerahkan perubahan (Claude & Antigravity).  Jalankan:  npm run verify
 *
 * 1. Sintaks semua file .js di src/ dan scripts/ (node --check setara, via vm.Script).
 * 2. Semua HTML_PATCHES / GS_PATCHES menemukan sasarannya (tidak ada "gas_patch_miss").
 * 3. Setiap halaman dirakit SEPERTI DI SERVER (patch + include) lalu SETIAP blok <script> dicek sintaksnya.
 *    Ini menangkap kesalahan yang tidak terlihat bila hanya mengecek file sumber, mis. string JS berisi
 *    tag penutup body/head yang tertangkap patch sehingga skrip terpotong (kasus halaman PEP macet 30 Nov 2026).
 * 4. Tag penutup body/head/html tidak boleh muncul lebih dari sekali di halaman hasil rakitan.
 * 5. Modul CPM server (src/lib/cpm.js) dapat memuat window.MSC dari legacy/MasterSchedule.html.
 *
 * Tidak butuh database: koneksi tidak dibuka.  Keluar dengan kode 1 bila ada yang gagal.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');

process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://verify:verify@127.0.0.1:1/verify';
const ROOT = path.join(__dirname, '..');
const fails = [];
const warns = [];
const ok = (m) => console.log('  ✓ ' + m);
const bad = (m) => { fails.push(m); console.log('  ✗ ' + m); };

function walk(dir, out) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
    const f = path.join(dir, e.name);
    if (e.isDirectory()) walk(f, out); else if (e.name.endsWith('.js')) out.push(f);
  }
  return out;
}
function syntaxError(code, name) {
  try { new vm.Script(code, { filename: name }); return null; } catch (e) { return e; }
}

console.log('1) Sintaks file JavaScript');
const jsFiles = walk(path.join(ROOT, 'src'), []).concat(fs.existsSync(path.join(ROOT, 'scripts')) ? walk(path.join(ROOT, 'scripts'), []) : []);
let jsBad = 0;
for (const f of jsFiles) {
  let src = fs.readFileSync(f, 'utf8');
  if (src.startsWith('#!')) src = '//' + src;
  const e = syntaxError('(function(exports, require, module, __filename, __dirname){' + src + '\n})', path.relative(ROOT, f));
  if (e) { jsBad++; bad(path.relative(ROOT, f) + ': ' + e.message); }
}
if (!jsBad) ok(jsFiles.length + ' file .js lolos');

console.log('2) Patch kompatibilitas (HTML_PATCHES / GS_PATCHES)');
const miss = [];
const ow = console.warn;
console.warn = (...a) => { const t = a.map(String).join(' '); if (t.includes('gas_patch_miss')) miss.push(t); };
let runtime;
try {
  runtime = require(path.join(ROOT, 'src', 'gas', 'runtime.js'));
  runtime.load();
} catch (e) {
  console.warn = ow;
  bad('runtime.load() gagal: ' + e.message);
}
console.warn = ow;
if (miss.length) miss.forEach((m) => bad('patch tidak menemukan sasaran: ' + m));
else if (runtime) ok('semua patch menemukan sasarannya (kode server .gs ikut terkompilasi)');

console.log('3) Halaman hasil rakitan: sintaks setiap blok <script>');
if (runtime && typeof runtime.htmlPages === 'function') {
  const H = runtime.htmlPages();
  const assemble = (name, depth) => {
    let h = H.get(name) || '';
    if ((depth || 0) > 6) return h;
    h = h.replace(/<\?!=\s*include\(\s*['"]([^'"]+)['"]\s*\)\s*;?\s*\?>/g, (m, n) => assemble(n, (depth || 0) + 1));
    return h;
  };
  // halaman utama = dokumen lengkap (punya <html atau <!DOCTYPE)
  const pages = [...H.keys()].filter((k) => /<!doctype html|<html[\s>]/i.test(H.get(k) || ''));
  let blocks = 0, pageBad = 0;
  for (const name of pages) {
    let h = assemble(name, 0);
    // scriptlet ekspresi → nilai netral, scriptlet perintah → dibuang
    h = h.replace(/<\?!?=[\s\S]*?\?>/g, 'null').replace(/<\?[\s\S]*?\?>/g, '');
    const scripts = [...h.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/gi)];
    let thisBad = 0;
    scripts.forEach((m, i) => {
      const attrs = m[1] || '';
      if (/type\s*=\s*["'](?!text\/javascript|module)[^"']*["']/i.test(attrs)) return; // JSON/template
      blocks++;
      const e = syntaxError(m[2], name + '#script' + (i + 1));
      if (e) {
        thisBad++;
        const line = (e.stack || '').split('\n').find((l) => /:\d+/.test(l)) || '';
        bad(`${name} blok <script> ke-${i + 1}: ${e.message} ${line.trim()}`);
      }
    });
    const closers = ['body', 'head', 'html'].map((t) => [t, (h.match(new RegExp('</' + t + '>', 'gi')) || []).length]).filter(([, n]) => n > 1);
    if (closers.length) warns.push(`${name}: tag penutup ganda ${closers.map(([t, n]) => t + '×' + n).join(', ')} (periksa string JS; patch yang menyasar tag penutup bisa salah tempat)`);
    if (thisBad) pageBad++;
  }
  if (!pageBad) ok(pages.length + ' halaman · ' + blocks + ' blok skrip lolos');
} else {
  bad('runtime.htmlPages() tidak tersedia');
}

console.log('4) Modul CPM PEP = Master Schedule');
try {
  const M = require(path.join(ROOT, 'src', 'lib', 'cpm.js')).msc();
  if (typeof M.cpm !== 'function') bad('window.MSC.cpm tidak ditemukan');
  else if (M.__via !== 'patched') bad('cpm.js memakai MasterSchedule.html mentah, bukan halaman hasil patch (angka PEP bisa beda dengan Master Schedule)');
  else if (typeof M.fixStatus !== 'function') bad('MSC.fixStatus tidak ada (patch src/gas/ms-cpm-fix.js tidak terpasang?)');
  else ok('window.MSC (+fixStatus) termuat dari halaman Master Schedule hasil patch — sama dengan browser');
} catch (e) { bad('cpm.js: ' + e.message); }

console.log('5) Kepatuhan DESIGN.md (modul UI baru & Admin)');
{
  const uiTargets = [
    'src/gas/pep.html',
    'src/gas/isu.html',
    'src/gas/persiapan.html',
    'src/gas/prep-view.js',
    'src/gas/gloss.js',
    'src/gas/design-polish.js',
    'src/gas/portal-v2.js',
    'src/gas/weekly-devcards.js',
    'src/gas/library-v2.js',
    'src/gas/visual3d.html',
    'views/layout.ejs',
  ];
  let designIssues = 0;
  for (const rel of uiTargets) {
    const abs = path.join(ROOT, rel);
    if (!fs.existsSync(abs)) continue;
    const raw = fs.readFileSync(abs, 'utf8');
    // Kecualikan blok definisi token tema resmi (:root di layout.ejs, html.pv2{...} di portal-v2.js).
    let scan = raw;
    if (rel === 'views/layout.ejs') scan = scan.replace(/:root\s*\{[\s\S]*?\}/, '');
    if (rel === 'src/gas/portal-v2.js') scan = scan.replace(/html\.pv2(?:\[data-theme="dark"\])?\{[^}]*\}/g, '');
    const w800 = (scan.match(/font-weight\s*:\s*(800|900)\b/gi) || []).length;
    // Warna biru hardcoded di luar fallback var(--..., #...)
    const blueRaw = (scan.replace(/var\([^)]*\)/g, '').match(/#(0f5fa8|073b63|087fc1|38bdf8)\b/gi) || []).length;
    if (w800 || blueRaw) {
      designIssues++;
      const parts = [];
      if (w800) parts.push(`font-weight > 700 (${w800}×)`);
      if (blueRaw) parts.push(`warna biru hardcoded (${blueRaw}×)`);
      warns.push(`DESIGN.md · ${rel}: ${parts.join(', ')}`);
    }
  }
  if (!designIssues) ok(uiTargets.length + ' berkas UI baru & Admin patuh DESIGN.md (0 warna biru hardcoded, 0 bobot > 700)');
  else ok('pemeriksaan selesai (' + designIssues + ' berkas memiliki peringatan DESIGN.md — lihat di bawah)');
}

if (warns.length) { console.log('\nPeringatan (bukan kegagalan, tapi periksa bila halaman itu diubah):'); warns.forEach((w) => console.log('  ! ' + w)); }
console.log('\n' + (fails.length ? `GAGAL: ${fails.length} masalah. Perbaiki sebelum commit.` : 'LOLOS: semua pemeriksaan otomatis berhasil. Lanjutkan uji di browser untuk fitur yang diubah.'));
process.exit(fails.length ? 1 : 0);
