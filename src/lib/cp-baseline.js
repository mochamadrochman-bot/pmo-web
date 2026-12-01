'use strict';

/**
 * Lintasan kritis BASELINE yang dibekukan (docs/MS-CPM-KONSEP.md §5, 2 Des 2026).
 *
 * MS_BASELINE hanya menyimpan KODE + MULAI + SELESAI dari revisi baseline; relasi & float revisi itu
 * terhapus setelah dua impor berikutnya (mscActivate_). Maka saat revisi AKTIF = revisi baseline,
 * server menghitung jalur penentu dengan modul MSC yang sama dengan halaman (src/lib/cpm.js →
 * MSC.cpm + MSC.cpChain) dan menyimpannya di tabel ms_cp_baseline (bukan gas_sheets, agar tidak
 * tertimpa sinkron). Dipanggil setelah sinkron Google Sheets dan saat halaman/PEP meminta.
 *
 * Bila revisi baseline sudah terhapus sebelum fitur ini ada → tidak ada snapshot; tampilan memakai
 * lintasan jadwal saat ini (keputusan pemilik 2 Des 2026).
 */

const db = require('../db');
const store = require('../gas/store');
const cpm = require('./cpm');

function normKey(v) { return String(v == null ? '' : v).trim().toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, ''); }

/** Nomor revisi asal baseline proyek (MS_BASELINE.REVISI_ASAL), 0 bila belum ada. */
function baseRevOf(book, pid) {
  const rows = cpm.rowsOf(book, 'MS_BASELINE', ['PROYEK_ID', 'REVISI_ASAL', 'KODE', 'MULAI', 'SELESAI']);
  for (const r of rows) if (String(r[0]).trim().toUpperCase() === pid) return Number(r[1]) || 0;
  return 0;
}

/** Hitung snapshot dari revisi aktif (hanya bila revisi aktif = revisi baseline). */
function compute(book, pid, baseRev) {
  const L = cpm.loadModel(book, pid);
  if (!L || Number(L.rev.no) !== Number(baseRev)) return null;
  const M = cpm.msc();
  const c = M.cpm(L.model);
  const chain = M.cpChain(L.model, c).map((x) => ({ k: x.k, n: x.n, t: x.t, s: x.s, f: x.f, d: x.d, p: x.p }));
  return {
    v: 1, baseRev: Number(baseRev), at: new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 16).replace('T', ' ') + ' WIB',
    rev: { no: L.rev.no, file: L.rev.file, source: L.rev.source, dataDate: L.rev.dataDate, statusDate: L.rev.statusDate },
    acts: L.model.acts.length, critical: c.critical, finish: c.finish, chain,
  };
}

async function read(pid, baseRev) {
  const r = await db.query('select data from ms_cp_baseline where project_id = $1 and base_rev = $2', [pid, baseRev]);
  return r.rows[0] ? r.rows[0].data : null;
}

/**
 * Snapshot lintasan baseline untuk proyek: dibaca dari tabel, atau dihitung & disimpan bila revisi
 * aktif adalah revisi baseline. null bila belum tersedia.
 */
async function ensure(projectId) {
  const pid = normKey(projectId);
  if (!pid) return null;
  const book = store.book();
  const baseRev = baseRevOf(book, pid);
  if (!baseRev) return null;
  const have = await read(pid, baseRev);
  if (have) return have;
  let snap = null;
  try { snap = compute(book, pid, baseRev); } catch (e) {
    console.warn(JSON.stringify({ ev: 'cp_baseline_fail', pid, msg: e.message }));
    return null;
  }
  if (!snap || !snap.chain.length) return null;
  await db.query('insert into ms_cp_baseline (project_id, base_rev, data) values ($1, $2, $3) on conflict do nothing', [pid, baseRev, snap]);
  console.log(JSON.stringify({ ev: 'cp_baseline_saved', pid, baseRev, chain: snap.chain.length }));
  return snap;
}

/** Semua proyek yang punya jadwal (dipanggil setelah sinkron). Tidak pernah melempar. */
async function ensureAll() {
  try {
    const book = store.book();
    const rows = cpm.rowsOf(book, 'MS_REVISI', ['PROYEK_ID']);
    const pids = Array.from(new Set(rows.map((r) => normKey(r[0])).filter(Boolean)));
    for (const pid of pids) await ensure(pid).catch(() => null);
  } catch (e) {
    console.warn(JSON.stringify({ ev: 'cp_baseline_all_fail', msg: e.message }));
  }
}

module.exports = { ensure, ensureAll, compute, baseRevOf };
