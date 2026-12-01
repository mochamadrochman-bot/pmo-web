'use strict';

/**
 * CPM server untuk PEP — memakai KODE YANG SAMA PERSIS dengan halaman Master Schedule.
 *
 * Modul `window.MSC` (parser XML, kalender kerja, forward/backward pass CPM, fixStatus) diambil dari
 * halaman Master Schedule HASIL PATCH (runtime.htmlPages(), termasuk src/gas/ms-cpm-fix.js) — persis
 * yang dijalankan browser — lalu dijalankan di sandbox vm. Cadangan: legacy/MasterSchedule.html mentah. Model disusun dengan aturan yang sama
 * dengan fungsi accept()/fixStatus()/build() di halaman itu, sehingga angka aktivitas, hubungan,
 * lintasan kritis, float negatif, tanggal mulai–selesai, dan hitung ulang CPM selalu identik
 * dengan yang ditampilkan Master Schedule.
 *
 * Jangan menyalin ulang algoritma ke file ini: bila CPM di halaman diubah, PEP otomatis ikut.
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const MS_FILE = path.join(__dirname, '..', '..', 'legacy', 'MasterSchedule.html');
let cache = { key: '', msc: null };

/** Halaman Master Schedule seperti yang dikirim ke browser (sudah dipatch). */
function pageSource() {
  try {
    const rt = require('../gas/runtime');
    const h = typeof rt.htmlPages === 'function' ? rt.htmlPages().get('MasterSchedule') : null;
    if (h) return { src: h, via: 'patched' };
  } catch (e) { /* jatuh ke file mentah */ }
  return { src: fs.readFileSync(MS_FILE, 'utf8').replace(/\r\n/g, '\n'), via: 'raw' };
}

/** Ambil modul MSC dari halaman Master Schedule (di-cache per isi modul). */
function msc() {
  const ps = pageSource();
  const src = ps.src;
  const a = src.indexOf('window.MSC=(function(){');
  if (a < 0) throw new Error('Modul CPM Master Schedule (window.MSC) tidak ditemukan.');
  const b = src.indexOf('\n})();', a);
  if (b < 0) throw new Error('Akhir modul CPM Master Schedule tidak ditemukan.');
  const code = src.slice(a, b + '\n})();'.length);
  const key = ps.via + ':' + code.length + ':' + code.slice(-400);
  if (cache.msc && cache.key === key) return cache.msc;
  const sandbox = { window: {}, TextDecoder, setTimeout, clearTimeout, Promise, console };
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox, { filename: 'MasterSchedule.html#MSC', timeout: 5000 });
  if (!sandbox.window.MSC || typeof sandbox.window.MSC.cpm !== 'function') throw new Error('Modul CPM Master Schedule tidak valid.');
  sandbox.window.MSC.__via = ps.via;
  cache = { key, msc: sandbox.window.MSC };
  return cache.msc;
}

const COLS = {
  REV: ['PROYEK_ID', 'REVISI', 'STATUS', 'SUMBER', 'NAMA_FILE', 'NAMA_PROYEK_FILE', 'DATA_DATE', 'STATUS_DATE', 'JML_WBS', 'JML_AKTIVITAS', 'JML_LINK', 'KALENDER_JSON', 'DIUNGGAH_OLEH', 'WAKTU'],
  WBS: ['PROYEK_ID', 'REVISI', 'WBS_ID', 'INDUK_ID', 'KODE', 'NAMA', 'URUT'],
  ACT: ['PROYEK_ID', 'REVISI', 'AKT_ID', 'KODE', 'NAMA', 'WBS_ID', 'TIPE', 'DURASI_HARI', 'RENCANA_MULAI', 'RENCANA_SELESAI', 'MULAI', 'SELESAI', 'AKTUAL_MULAI', 'AKTUAL_SELESAI', 'PERSEN', 'BATAS', 'BATAS_TGL', 'BOBOT_KONTRAK_XML', 'BOBOT_REALISASI_XML', 'FLOAT_FILE'],
  LINK: ['PROYEK_ID', 'REVISI', 'PRED', 'SUCC', 'TIPE', 'LAG_HARI', 'SUMBER', 'STATUS', 'OLEH', 'WAKTU', 'CATATAN'],
};

function normKey(v) { return String(v == null ? '' : v).trim().toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, ''); }

/** Baris sheet sebagai array teks dalam urutan kolom definisi MSCPM (sama dengan getMsCpm di Code.gs). */
function rowsOf(book, name, cols) {
  const sh = book && book.sheets ? book.sheets.get(name) : null;
  if (!sh || !Array.isArray(sh.values) || sh.values.length < 2) return [];
  const vals = sh.values;
  const disp = Array.isArray(sh.display) && sh.display.length === vals.length ? sh.display : vals;
  const head = (disp[0] || vals[0] || []).map((h, i) => normKey(h !== '' && h != null ? h : vals[0][i]));
  const at = cols.map((c, i) => { const k = head.indexOf(c); return k >= 0 ? k : i; });
  const out = [];
  for (let r = 1; r < vals.length; r++) {
    const d = disp[r] || vals[r] || [], v = vals[r] || [];
    out.push(at.map((k) => {
      const x = d[k] !== undefined && d[k] !== null && d[k] !== '' ? d[k] : v[k];
      return x === undefined || x === null ? '' : String(x);
    }));
  }
  return out;
}

function todayIso() {
  const t = new Date(Date.now() + 7 * 3600e3); // WIB, sama dengan tanggal di browser pengguna
  return t.toISOString().slice(0, 10);
}

/** Revisi aktif + model persis seperti accept() di MasterSchedule.html. */
function loadModel(book, projectId) {
  const pid = String(projectId || '').trim().toUpperCase();
  const revs = rowsOf(book, 'MS_REVISI', COLS.REV)
    .filter((r) => String(r[0]).trim().toUpperCase() === pid)
    .map((r) => ({ no: Number(r[1]), status: String(r[2]).trim().toUpperCase(), source: r[3], file: r[4], projName: r[5], dataDate: r[6], statusDate: r[7], cal: r[11], by: r[12], at: r[13] }));
  const act = revs.filter((r) => r.status === 'AKTIF').sort((a, b) => b.no - a.no)[0];
  if (!act) return null;
  const mine = (r) => String(r[0]).trim().toUpperCase() === pid && Number(r[1]) === act.no;
  const cut = (r) => r.slice(2);
  let cal = null; try { cal = JSON.parse(act.cal || 'null'); } catch (e) { cal = null; }
  const rev = { no: act.no, source: act.source, file: act.file, projName: act.projName, dataDate: act.dataDate, statusDate: act.statusDate, by: act.by, at: act.at, cal };
  const d = {
    rev,
    wbs: rowsOf(book, 'MS_WBS', COLS.WBS).filter(mine).map(cut),
    acts: rowsOf(book, 'MS_AKTIVITAS', COLS.ACT).filter(mine).map(cut),
    links: rowsOf(book, 'MS_LINK', COLS.LINK).filter(mine).map(cut),
  };
  // fixStatus(d) — kode bersama dari halaman (MSC.fixStatus, src/gas/ms-cpm-fix.js)
  const r = d.rev;
  const M = msc();
  if (typeof M.fixStatus === 'function') M.fixStatus(d, todayIso());
  // accept(d)
  const all = d.links.map((l) => [l[0], l[1], l[2], +l[3] || 0, String(l[4] || 'IMPORT').toUpperCase(), String(l[5] || 'DISETUJUI').toUpperCase(), l[6] || '', l[7] || '', l[8] || '']);
  const revManual = String(r.source || '').toUpperCase() === 'MANUAL';
  const model = {
    cal: r.cal || { work: [1, 1, 1, 1, 1, 1, 1], hol: [] },
    dataDate: r.dataDate,
    statusDate: r.statusDate,
    wbs: d.wbs.map((w) => [w[0], w[1], w[2], String(w[3]).trim(), +w[4] || 0]),
    acts: d.acts.map((a0) => {
      const a = a0.slice();
      a[1] = String(a[1]).trim(); a[2] = String(a[2]).trim(); a[5] = +a[5] || 0; a[12] = +a[12] || 0;
      const ft = revManual ? '' : String(a[17] == null ? '' : a[17]).trim();
      a[17] = ft !== '' && isFinite(Number(ft)) ? Math.round(Number(ft) * 100) / 100 : null;
      return a;
    }),
    links: all.filter((l) => l[5] !== 'NONAKTIF').map((l) => l.slice(0, 4)),
  };
  return { rev, model, linksAll: all };
}

const sOf = (a) => a[10] || a[8] || a[6];
const fOf = (a) => a[11] || a[9] || a[7];

/**
 * Ringkasan jadwal CPM untuk PEP. Angka KPI sama dengan kartu di Master Schedule:
 * Aktivitas, Hubungan, Mulai–selesai, Status menurut file, Lintasan kritis, Hitung ulang CPM.
 */
function summarize(book, projectId, opts) {
  const L = loadModel(book, projectId);
  if (!L) return null;
  const M = msc();
  const m = L.model;
  const c = M.cpm(m);
  const o = opts || {};
  const nearMax = o.nearDays == null ? 10 : o.nearDays;

  // pohon WBS (seperti build()) untuk mengelompokkan per WBS level 1–2
  const map = {};
  m.wbs.forEach((w) => { map[w[0]] = { id: w[0], parent: w[1], code: w[2], name: w[3], seq: w[4] }; });
  const lvl1 = (id) => {
    let w = map[id], guard = 0, chain = [];
    while (w && guard++ < 50) { chain.unshift(w); w = map[w.parent]; }
    return { l1: chain[0] || null, l2: chain[1] || null };
  };

  let start = '', finish = '', done = 0, running = 0, neg = 0;
  const crit = [], near = [];
  m.acts.forEach((a, i) => {
    const s = sOf(a), f = fOf(a);
    if (s && (!start || s < start)) start = s;
    if (f && f > finish) finish = f;
    if (a[11]) done++; else if (a[10]) running++;
    const row = c.rows[i];
    if (row.tf !== null && row.tf < 0) neg++;
    const g = lvl1(a[3]);
    const item = {
      kode: a[1], nama: a[2], tipe: a[4], dur: a[4] === 'T' ? Math.round(a[5] || 0) : 0,
      mulai: s || '', selesai: f || '', rencMulai: a[6] || a[8] || '', rencSelesai: a[7] || a[9] || '', es: row.es, ef: row.ef, tf: row.tf, lock: row.lock,
      persen: Number(a[12]) || 0, aktMulai: a[10] || '', aktSelesai: a[11] || '',
      wbs1: g.l1 ? (g.l1.code ? g.l1.code + ' ' : '') + g.l1.name : 'Tanpa WBS',
      wbs2: g.l2 ? (g.l2.code ? g.l2.code + ' ' : '') + g.l2.name : '',
    };
    if (row.crit) crit.push(item);
    else if (row.tf !== null && row.tf > 0 && row.tf <= nearMax && !row.lock) near.push(item);
  });
  const byDate = (x, y) => (x.mulai < y.mulai ? -1 : x.mulai > y.mulai ? 1 : (x.selesai < y.selesai ? -1 : x.selesai > y.selesai ? 1 : String(x.kode).localeCompare(String(y.kode), undefined, { numeric: true })));
  crit.sort(byDate);
  near.sort((x, y) => (x.tf - y.tf) || byDate(x, y));

  // kelompok lintasan kritis per WBS level 1
  const groups = [];
  const gi = {};
  crit.forEach((x) => {
    if (gi[x.wbs1] === undefined) { gi[x.wbs1] = groups.length; groups.push({ wbs: x.wbs1, n: 0, mulai: '', selesai: '' }); }
    const g = groups[gi[x.wbs1]];
    g.n++;
    if (x.mulai && (!g.mulai || x.mulai < g.mulai)) g.mulai = x.mulai;
    if (x.selesai && x.selesai > g.selesai) g.selesai = x.selesai;
  });

  // Ringkasan lintasan kritis (docs/MS-CPM-KONSEP.md §5): jalur penentu baseline yang dibekukan
  // (o.cpBase dari src/lib/cp-baseline.js) atau, bila belum ada, jalur jadwal saat ini.
  const base = o.cpBase && Array.isArray(o.cpBase.chain) && o.cpBase.chain.length ? o.cpBase : null;
  const srcChain = base ? base.chain : M.cpChain(m, c).map((x) => ({ k: x.k, n: x.n, t: x.t, s: x.s, f: x.f, d: x.d, p: x.p }));
  const sg = M.cpSegs(srcChain, o.cpLevel || 'auto');
  const cmp = M.cpCompare(sg.segs, m, c, null);
  const cp = srcChain.length ? {
    src: base ? 'baseline' : 'jadwal',
    baseRev: base ? base.baseRev : null, baseAt: base ? base.at : '', baseFile: base && base.rev ? base.rev.file : '',
    level: sg.level, maxL: sg.maxL, total: srcChain.length,
    finish: base ? base.finish : (sg.segs.length ? sg.segs[sg.segs.length - 1].f : ''),
    start: sg.segs.length ? sg.segs[0].s : '',
    segs: sg.segs.map((g, i) => ({ code: g.code, nm: g.nm, up: g.up, ms: g.ms, lvl: g.lvl, n: g.n, d: g.d, s: g.s, f: g.f, now: cmp[i] })),
    chain: srcChain.map((x) => ({ k: x.k, n: x.n, t: x.t, s: x.s, f: x.f, d: x.d, w: (x.p && x.p.length ? x.p[Math.min(2, x.p.length) - 1][1] : '') })),
  } : null;

  const noP = m.acts.filter((a, i) => !c.pred[i].length).length;
  const noS = m.acts.filter((a, i) => !c.succ[i].length).length;
  return {
    rev: { no: L.rev.no, source: L.rev.source, file: L.rev.file, projName: L.rev.projName, dataDate: L.rev.dataDate, dataDateRaw: L.rev.dataDateRaw || '', statusDate: L.rev.statusDate, by: L.rev.by, at: L.rev.at },
    floatSrc: c.floatSrc || (L.rev.source === 'MANUAL' ? 'hitung' : 'file'),
    actCount: m.acts.length,
    wbsCount: m.wbs.length,
    linkCount: m.links.length,
    noPred: noP,
    noSucc: noS,
    start, finish,
    calcFinish: c.calcFinish,
    early: c.early,
    done, running, notStarted: m.acts.length - done - running,
    critical: c.critical,
    negFloat: neg,
    cycles: c.cycle.length,
    badLinks: c.badLinks,
    critPct: m.acts.length ? Math.round(c.critical / Math.max(1, m.acts.length - done) * 1000) / 10 : 0,
    chain: crit.slice(0, o.chainMax || 400),
    chainTotal: crit.length,
    groups,
    near: near.slice(0, o.nearMax || 40),
    nearTotal: near.length,
    nearDays: nearMax,
    cp,
  };
}

module.exports = { msc, loadModel, summarize, rowsOf };
