'use strict';

/**
 * Shared local OCR & PDF rasterizer helper (Rp0, 24/7 on server).
 *
 * - Prefers native C++ `tesseract` (tesseract-ocr + ind & eng traineddata) + `pdftoppm` (poppler-utils)
 *   for speed, accuracy, and immediate memory release per page.
 * - Falls back automatically to `tesseract.js` with bundled `@tesseract.js-data/{ind,eng}`
 *   when native `tesseract` binary is not present (e.g. local dev without system packages).
 */

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const { execFile } = require('node:child_process');

const BIN_TIMEOUT_MS = 40000;
let nativeTessPromise = null;
let pdftoppmPromise = null;
let jsWorkerPromise = null;
let jsIdleTimer = null;

function probeBinary(cmd, args) {
  return new Promise((resolve) => {
    execFile(cmd, args, { timeout: 4000 }, (err) => resolve(!err));
  });
}

function hasNativeTesseract() {
  if (!nativeTessPromise) nativeTessPromise = probeBinary('tesseract', ['--version']);
  return nativeTessPromise;
}

function hasPdftoppm() {
  if (!pdftoppmPromise) pdftoppmPromise = probeBinary('pdftoppm', ['-v']);
  return pdftoppmPromise;
}

function engineLabel() {
  return 'Tesseract Presisi ind+eng (Gratis)';
}

function runTesseractCli(imgPath, psm, dpi) {
  const args = [
    imgPath,
    'stdout',
    '-l', 'ind+eng',
    '--oem', '1',
    '--psm', String(psm || 3),
    '-c', 'preserve_interword_spaces=1',
  ];
  if (dpi) args.push('-c', 'user_defined_dpi=' + String(dpi));
  return new Promise((resolve, reject) => {
    execFile('tesseract', args, { timeout: BIN_TIMEOUT_MS, maxBuffer: 8 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) return reject(new Error(String(stderr || err.message || 'tesseract failed').trim()));
      resolve(String(stdout || ''));
    });
  });
}

async function getJsWorker() {
  if (jsIdleTimer) { clearTimeout(jsIdleTimer); jsIdleTimer = null; }
  if (jsWorkerPromise) return jsWorkerPromise;
  jsWorkerPromise = (async () => {
    const dir = path.join(os.tmpdir(), 'pmo-tessdata');
    fs.mkdirSync(dir, { recursive: true });
    for (const l of ['ind', 'eng']) {
      const dst = path.join(dir, l + '.traineddata.gz');
      if (!fs.existsSync(dst)) {
        fs.copyFileSync(require.resolve('@tesseract.js-data/' + l + '/4.0.0_best_int/' + l + '.traineddata.gz'), dst);
      }
    }
    const T = require('tesseract.js');
    const w = await T.createWorker(['ind', 'eng'], 1, { langPath: dir, cachePath: dir, gzip: true });
    await w.setParameters({ preserve_interword_spaces: '1', tessedit_pageseg_mode: '3' });
    return w;
  })().catch((e) => {
    jsWorkerPromise = null;
    throw e;
  });
  return jsWorkerPromise;
}

function scheduleIdleShutdown() {
  if (jsIdleTimer) clearTimeout(jsIdleTimer);
  jsIdleTimer = setTimeout(async () => {
    jsIdleTimer = null;
    const p = jsWorkerPromise;
    jsWorkerPromise = null;
    if (p) {
      const w = await p.catch(() => null);
      if (w) await w.terminate().catch(() => {});
    }
  }, 5 * 60 * 1000);
  if (jsIdleTimer.unref) jsIdleTimer.unref();
}

function alnumCount(s) {
  return (String(s || '').match(/[a-zA-Z0-9]/g) || []).length;
}

/** Normalize OCR artifacts while preserving line breaks and table spacing. */
function cleanOcrText(raw) {
  let s = String(raw || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
    .replace(/[¦|]{2,}/g, ' ')
    .replace(/([A-Za-z]{2,})-\s*\n\s*([a-z]{2,})/g, '$1$2');

  const lines = s.split('\n').map((line) => {
    let ln = line.replace(/\t+/g, '  ').replace(/[ \u00a0]{4,}/g, '  ').trimEnd();
    ln = ln
      .replace(/^\s*B\s+A\s+B\s+([IVXLC0-9]+)\b/i, 'BAB $1')
      .replace(/^\s*P\s*a\s*s\s*a\s*l\s+(\d)/i, 'Pasal $1');
    return ln;
  }).filter((ln, idx, arr) => {
    const t = ln.trim();
    if (!t) return idx > 0 && arr[idx - 1].trim() !== '';
    // Drop isolated 1-char punctuation noise on its own line (common border/staple artifacts)
    if (t.length === 1 && !/[a-zA-Z0-9]/.test(t)) return false;
    return true;
  });

  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

async function recognizeImageFile(imgPath, opt) {
  opt = opt || {};
  const dpi = Number(opt.dpi) || 280;
  if (await hasNativeTesseract()) {
    let text = await runTesseractCli(imgPath, 3, dpi);
    // Retry sparse text segmentation for diagrams, flowcharts, or boxed cover sheets
    if (alnumCount(text) < 25) {
      const sparse = await runTesseractCli(imgPath, 11, dpi).catch(() => '');
      if (alnumCount(sparse) > alnumCount(text)) text = sparse;
    }
    return cleanOcrText(text);
  }
  const w = await getJsWorker();
  const r = await w.recognize(imgPath);
  scheduleIdleShutdown();
  return cleanOcrText((r && r.data && r.data.text) || '');
}

function extForMedia(mediaType) {
  const mt = String(mediaType || '').toLowerCase();
  if (mt === 'image/png') return '.png';
  if (mt === 'image/webp') return '.webp';
  return '.jpg';
}

async function recognizeBase64(rawBase64, mediaType, opt) {
  const buf = Buffer.from(String(rawBase64 || ''), 'base64');
  if (!buf.length) throw new Error('Gambar halaman kosong.');
  const tmpFile = path.join(os.tmpdir(), 'pmo-ocr-' + crypto.randomUUID() + extForMedia(mediaType));
  await fs.promises.writeFile(tmpFile, buf);
  try {
    return await recognizeImageFile(tmpFile, opt);
  } finally {
    await fs.promises.unlink(tmpFile).catch(() => {});
  }
}

/** Rasterize a single PDF page to a high-DPI grayscale PNG via poppler-utils `pdftoppm`. */
async function pdfPageToPng(pdfPath, pageNo, dpi) {
  if (!(await hasPdftoppm())) return null;
  const r = Math.max(150, Math.min(350, Number(dpi) || 250));
  const prefix = path.join(os.tmpdir(), 'pmo-pg-' + crypto.randomUUID());
  await new Promise((resolve, reject) => {
    execFile(
      'pdftoppm',
      ['-png', '-gray', '-r', String(r), '-f', String(pageNo), '-l', String(pageNo), '-singlefile', pdfPath, prefix],
      { timeout: 35000, maxBuffer: 2 * 1024 * 1024 },
      (err, _out, stderr) => (err ? reject(new Error(String(stderr || err.message || 'pdftoppm failed').trim())) : resolve())
    );
  });
  const outPath = prefix + '.png';
  if (!fs.existsSync(outPath)) throw new Error('Gagal merender halaman PDF.');
  return outPath;
}

/** Extract Indonesian/English structural headings and TOC detection from OCR plain text. */
function extractStructure(text, page) {
  const lines = String(text || '').split('\n').map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const lead = /\.{3,}|…{2,}|(\s\.){3,}/;
  let hasTocHdr = false;
  let tocRowCount = 0;

  lines.forEach((s) => {
    if (/^(daftar\s+(isi|tabel|gambar|lampiran)|table\s+of\s+contents)\b/i.test(s)) hasTocHdr = true;
    if (s.length <= 130 && (lead.test(s) || (/\s\d{1,4}$/.test(s) && !/^(pasal|bab|tahun|no\.?)\b/i.test(s) && s.split(' ').length >= 2))) {
      tocRowCount++;
    }
  });

  const isTocPage = hasTocHdr || (lines.length > 0 && tocRowCount >= 4 && tocRowCount / lines.length >= 0.32);
  const headings = [];
  const seen = new Set();
  const add = (t, l) => {
    const clean = String(t || '').replace(/[.:;]+$/, '').replace(/\s+/g, ' ').trim().slice(0, 160);
    if (!clean || clean.length < 3) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    headings.push({ t: clean, p: page, l });
  };

  if (!isTocPage) {
    for (let i = 0; i < lines.length; i++) {
      const s = lines[i];
      if (s.length > 130 || lead.test(s)) continue;
      let m;
      if ((m = s.match(/^BAB\s+([IVXLC]+|\d{1,2})\b[\s.:\-–]*(.*)$/i)) && !/\s\d+$/.test(m[2] || '')) {
        let rest = (m[2] || '').trim();
        if (!rest && lines[i + 1] && lines[i + 1].length <= 80 && !/^(BAB|Pasal|Lampiran|\d+[.)])/i.test(lines[i + 1])) {
          rest = lines[i + 1];
        }
        add('BAB ' + m[1].toUpperCase() + (rest ? ' · ' + rest : ''), 1);
      } else if ((m = s.match(/^Lampiran\s+([A-Z0-9]{1,3})\b[\s.:\-–]*(.*)$/i))) {
        add('Lampiran ' + m[1].toUpperCase() + (m[2] ? ' · ' + m[2].trim() : ''), 1);
      } else if ((m = s.match(/^Pasal\s+(\d{1,3}[A-Z]?)\b[\s.:\-–]*(.*)$/i)) && !/^(ayat|huruf|angka)\b/i.test(m[2] || '') && !/\s\d+$/.test(m[2] || '')) {
        add('Pasal ' + m[1].toUpperCase() + (m[2] ? ' · ' + m[2].trim() : ''), 2);
      } else if ((m = s.match(/^(\d{1,2}\.\d{1,2}(?:\.\d{1,2})?)\.?\s+([A-Z][^.;:]{2,85})$/)) && m[2].split(/\s+/).length <= 10) {
        add(m[1] + ' ' + m[2], m[1].split('.').length >= 3 ? 3 : 2);
      } else if ((m = s.match(/^(X{0,3}(?:IX|IV|V?I{0,3}))\.\s+([A-Z][A-Z0-9\s,&/-]{3,75})$/)) && m[1]) {
        add(m[1] + '. ' + m[2], 1);
      }
      if (headings.length >= 16) break;
    }
  }

  return { isTocPage, headings };
}

/** Rule-based TOC candidate cleanup (zero-cost alternative to Claude TOC cleaner). */
function refineTocCandidates(candidates) {
  const list = Array.isArray(candidates) ? candidates : [];
  const lead = /\.{3,}|…{2,}|(\s\.){3,}/;
  const freq = {};
  const sig = (s) => String(s || '').toLowerCase().replace(/\d+/g, '#').replace(/\s+/g, ' ').trim();
  list.forEach((c) => {
    const k = sig(c && c.t);
    if (k) freq[k] = (freq[k] || 0) + 1;
  });

  const out = [];
  const seen = new Set();
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    if (!c) continue;
    const p = Math.max(1, Math.min(3000, Math.round(Number(c.p) || 1)));
    let s = String(c.t || '').replace(/\s+/g, ' ').trim();
    if (!s || s.length > 130 || lead.test(s) || (freq[sig(s)] || 0) >= 3) continue;
    if (/\s\d{1,4}$/.test(s) && !/^(pasal|bab|lampiran)\b/i.test(s)) continue;

    let lv = 0;
    let m;
    if ((m = s.match(/^BAB\s+([IVXLC]+|\d{1,2})\b[\s.:\-–]*(.*)$/i))) {
      lv = 1;
      let rest = (m[2] || '').trim();
      const nxt = list[i + 1];
      if (!rest && nxt && Number(nxt.p) === p && String(nxt.t || '').length <= 80) {
        rest = String(nxt.t).trim();
        i++;
      }
      s = 'BAB ' + m[1].toUpperCase() + (rest ? ' · ' + rest : '');
    } else if (/^Lampiran\s+[A-Z0-9]{1,3}\b/i.test(s)) {
      lv = 1;
    } else if (/^Pasal\s+\d{1,3}[A-Z]?\b/i.test(s)) {
      lv = 2;
    } else if ((m = s.match(/^(\d{1,2}(?:\.\d{1,2}){0,2})\.?\s+([A-Z].{2,90})$/))) {
      const words = m[2].trim().split(/\s+/);
      if (words.length > 11 || /[.;:]$/.test(s)) continue;
      lv = Math.min(3, m[1].split('.').length);
      if (lv === 1 && !c.b && (Number(c.s) || 11) < 12 && words.length > 7) continue;
    } else if (/^(X{0,3}(?:IX|IV|V?I{0,3}))\.\s+\S/.test(s) && (c.b || (Number(c.s) || 11) >= 12)) {
      lv = 1;
    } else if (/^[A-H]\.\s+[A-Z]/.test(s) && (c.b || s.split(/\s+/).length <= 8)) {
      lv = 2;
    }
    if (!lv) continue;

    s = s.replace(/[.:;]+$/, '').slice(0, 160);
    const key = p + '|' + s.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ t: s, p, l: lv });
  }
  return out.sort((a, b) => a.p - b.p);
}

module.exports = {
  hasNativeTesseract,
  hasPdftoppm,
  engineLabel,
  cleanOcrText,
  recognizeImageFile,
  recognizeBase64,
  pdfPageToPng,
  extractStructure,
  refineTocCandidates,
  scheduleIdleShutdown,
};
