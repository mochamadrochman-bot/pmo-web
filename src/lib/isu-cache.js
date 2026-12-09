'use strict';

/**
 * Isu Manajemen · daftar isu yang perlu diupdate, disimpan di memori untuk notifikasi lonceng (9 Des 2026).
 *
 * Kode lama (getNotifications) berjalan sinkron, jadi tidak bisa membaca Postgres langsung. Daftar ini
 * diisi ulang tiap 10 menit dan sesaat setelah isu / update / tindak lanjut disimpan.
 * Pemuat datanya dipasang oleh routes/isu.js (setLoader) agar aturan jadwal update tetap di satu tempat.
 */

let loader = null;
let list = [];
let at = 0;
let timer = null;
let soon = null;
let busy = false;

function setLoader(fn) { loader = fn; }

async function refresh() {
  if (!loader || busy) return;
  busy = true;
  try {
    list = (await loader()) || [];
    at = Date.now();
  } catch (e) {
    console.error(JSON.stringify({ ev: 'isu_cache_fail', message: String(e.message || e) }));
  } finally {
    busy = false;
  }
}

/** Dipanggil setelah data isu berubah; beberapa perubahan beruntun cukup dimuat sekali. */
function refreshSoon() {
  clearTimeout(soon);
  soon = setTimeout(() => { refresh(); }, 1500);
  if (soon.unref) soon.unref();
}

function start() {
  if (timer) return;
  refresh();
  timer = setInterval(refresh, 10 * 60 * 1000);
  if (timer.unref) timer.unref();
}

/** Salinan daftar: [{ id, project, title, severity, lateDays, nextDue, today }]. */
function due() { return list.map((x) => Object.assign({}, x)); }

module.exports = { setLoader, refresh, refreshSoon, start, due, bridge: { due }, _state: () => ({ at, count: list.length }) };
