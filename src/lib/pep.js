'use strict';

/**
 * Project Execution Plan (PEP) · R8 (29 Nov 2026)
 *
 * Aturan arsitektur (selaras docs/HANDOVER.md & docs/PEP-KONSEP.md):
 * - Seluruh data baru hanya disimpan di tabel Postgres berprefiks pep_ (db/migrations/018-pep.sql).
 * - Data dashboard (gas_sheets, contract_fx, doc_text, ktr_weekly, dll.) hanya DIBACA, tidak pernah ditulis.
 * - Ekstraksi usulan parameter kontrak dari doc_text memakai regex gratis (Rp 0).
 */

const XLSX = require('xlsx');
const db = require('../db');
const store = require('../gas/store');
const access = require('./access');
const groups = require('./groups');
const arsip = require('../arsip/service');

const CLUSTERS = [
  { id: 'C1', title: '1. Baseline (Lingkup, Jadwal, Biaya, Progres)', babs: [1, 2, 3, 4] },
  { id: 'C2', title: '2. Organisasi & Tata Kelola Dokumen', babs: [5, 6, 13] },
  { id: 'C3', title: '3. Risiko, Pengadaan, Mutu & K3L', babs: [7, 8, 9, 10] },
  { id: 'C4', title: '4. Interface & Pelaporan', babs: [11, 12] },
  { id: 'C5', title: '5. Perubahan & Penutupan Proyek', babs: [14, 15] },
];

const BAB_META = [
  { no: 1, cl: 'C1', title: 'Work Breakdown Structure (WBS)', src: 'Lampiran Q, J · EPCC', def: 'Struktur hierarkis penguraian lingkup pekerjaan proyek menjadi paket-paket kerja terkelola (Disiplin → Fasilitas → Kategori → Jenis Pekerjaan).' },
  { no: 2, cl: 'C1', title: 'Jadwal Proyek (Project Schedule)', src: 'Lampiran K, L, M · Master Schedule', def: 'Rencana lini masa proyek terintegrasi yang memuat jalur kritis (critical path), kurva S rencana, dan tonggak capaian (milestone) kontrak.' },
  { no: 3, cl: 'C1', title: 'Pengendalian Biaya & Anggaran', src: 'Lampiran K, N, G, Q · FX', def: 'Kerangka alokasi anggaran, jadwal pembayaran/termin, amortisasi uang muka, pajak, serta pemantauan jaminan dan asuransi proyek.' },
  { no: 4, cl: 'C1', title: 'Metode Pengukuran Kemajuan', src: 'Lampiran Q (90-05) · EPCC', def: 'Prosedur objektif perhitungan progres fisik per bidang (Engineering, Procurement, Construction, Commissioning), bobot disiplin, dan batas cut-off.' },
  { no: 5, cl: 'C2', title: 'Penetapan Tim Pelaksana Proyek', src: 'Lampiran B, C, E, O', def: 'Susunan struktur organisasi proyek (Pemilik & Kontraktor), penetapan pejabat kunci, personil start-up, dan komposisi minimal personel K3.' },
  { no: 6, cl: 'C2', title: 'Review & Approval Dokumen', src: 'Lampiran Q (90-04) · Engineering', def: 'Tata cara penelaahan dan persetujuan dokumen teknis/enjiniring (IFR, IFA, IFC/IFU) beserta SLA waktu review dan mekanisme notifikasi.' },
  { no: 7, cl: 'C3', title: 'Manajemen Risiko', src: 'pep_register (RISIKO) · Weekly', def: 'Kerangka pengelolaan risiko proyek menggunakan Matriks 5×5 (Likelihood × Impact), identifikasi Risk Register, Risk Owner, dan rencana mitigasi.' },
  { no: 8, cl: 'C3', title: 'Pengendalian Pengadaan & Pemasok', src: 'Lampiran J, N · Procurement', def: 'Strategi pengadaan barang/jasa lokal & impor (FAT/FOB/MOS), daftar pemasok utama, serta pengendalian komitmen dan jaminan TKDN.' },
  { no: 9, cl: 'C3', title: 'Manajemen Mutu (QA/QC)', src: 'Lampiran L, Q · Commissioning', def: 'Rencana penjaminan dan pengendalian mutu, persetujuan inspeksi oleh Pemilik, tahapan pengujian, serta pengendalian Punch List (A/B/C).' },
  { no: 10, cl: 'C3', title: 'Keselamatan, Kesehatan Kerja & Lingkungan', src: 'Lampiran O · HSE Plan · ktr_weekly', def: 'Penerapan sistem manajemen K3L mengacu pada HSE Plan awal proyek dan persyaratan kontrak (PQ, JSA/HIRADC, HAZOP/HAZID, PSSR, P2K3, laporan lingkungan).' },
  { no: 11, cl: 'C4', title: 'Pengelolaan Interface & Koordinasi', src: 'Lampiran P, Q · MoM', def: 'Tata kelola antarmuka (battery limit), lingkup penyediaan Pemilik, proteksi operasi pabrik eksisting, dan protokol koordinasi formal.' },
  { no: 12, cl: 'C4', title: 'Pelaporan Proyek', src: 'Lampiran Q · 5 Modul Laporan', def: 'Standar sistem, jadwal, dan format laporan kemajuan mingguan, bulanan, rapat manajemen, serta penerbitan risalah rapat (MoM).' },
  { no: 13, cl: 'C2', title: 'Dokumentasi & Manajemen Data', src: 'Lampiran Q (90-01, 90-03) · DocControl', def: 'Standar penomoran dokumen/gambar/equipment/pipa, kode korespondensi, pengarsipan Drive tim proyek, dan indeksasi OCR gratis.' },
  { no: 14, cl: 'C5', title: 'Rencana Manajemen Perubahan (CCB)', src: 'Lampiran Q (90-06) · Addendum', def: 'Prosedur penanganan usulan perubahan lingkup, jadwal, atau biaya (CN → CP → CO) melalui Change Control Board dan Change Log bulanan.' },
  { no: 15, cl: 'C5', title: 'Handover & Penutupan Proyek', src: 'Lampiran L, M, N · Lifecycle', def: 'Tata cara Mechanical Completion, Performance Test, PHO, Jaminan Pemeliharaan, FHO, Close-Out Report, dan pembelajaran proyek (Lessons Learned).' },
];

// ===== Hak Akses (§10.2) =====

function isAdmin(u) { return !!u && u.role === 'admin'; }
function isPic(u) { return !!u && u.role === 'input' && String(u.legacy_role || '').toUpperCase() === 'PIC'; }
function isKtr(u) { return !!u && u.role === 'kontraktor'; }

function scopeOk(u, pid) {
  if (!u || !pid) return false;
  const id = String(pid).trim().toUpperCase();
  if (access.inScope(u, id)) return true;
  const g = groups.get(id);
  return !!(g && g.parent && access.inScope(u, g.parent));
}

function canView(u, pid) {
  if (!u) return false;
  if (!isKtr(u)) return true;
  return pid ? scopeOk(u, pid) : true;
}

function canEdit(u, pid) {
  if (!u || !pid) return false;
  if (isAdmin(u)) return true;
  if (isPic(u)) return scopeOk(u, pid);
  return false;
}

function canApprove(u) { return isAdmin(u); }

function err(msg, status) {
  const e = new Error(msg);
  if (status) e.status = status;
  return e;
}

// ===== Helper Pembacaan Sheet (Read-Only dari gas_sheets di memori) =====

function norm(v) { return String(v == null ? '' : v).trim().toUpperCase(); }
function numVal(v) {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const s = String(v).replace(/[^\d.,-]/g, '').trim();
  if (!s) return null;
  // Tangani format koma desimal Indonesia bila hanya 1 koma dan tanpa titik atau titik sebagai ribuan
  const cleaned = s.includes(',') && (!s.includes('.') || s.lastIndexOf(',') > s.lastIndexOf('.'))
    ? s.replace(/\./g, '').replace(',', '.')
    : s.replace(/,/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function pctVal(v) {
  const n = numVal(v);
  if (n === null) return null;
  return Math.abs(n) <= 1.5 && String(v || '').indexOf('%') < 0 ? n * 100 : n;
}

function sheetRows(book, name) {
  if (!book || !book.sheets) return [];
  const sh = book.sheets.get(name);
  if (!sh || !Array.isArray(sh.values) || sh.values.length < 2) return [];
  const head = sh.values[0].map((h) => norm(h));
  const out = [];
  for (let r = 1; r < sh.values.length; r++) {
    const row = sh.values[r];
    if (!row || !row.length) continue;
    const obj = {};
    for (let c = 0; c < head.length; c++) if (head[c]) obj[head[c]] = row[c];
    out.push(obj);
  }
  return out;
}

function readMonthlyProfile(book, pid) {
  const sh = book && book.sheets ? book.sheets.get('DATA BULANAN') : null;
  const res = {
    name: pid, team: '', contractor: '', purpose: '', capacity: '',
    startDate: '', finishDate: '', maxWeek: null, stage: 'BERJALAN',
    contract: null, fsTotal: null, plantFs: null, idcFs: null, pmFs: null,
    addendumCount: 0, bastUrl: '', milestones: [],
  };
  if (!sh || !Array.isArray(sh.values) || sh.values.length < 2) return res;
  const head = sh.values[0].map((h) => norm(h));
  const iPid = head.indexOf('PROYEK_ID');
  const iName = head.indexOf('NAMA_PROYEK');
  const iTeam = head.indexOf('TIM_PROYEK');
  const iItem = head.indexOf('ITEM_DATA');
  const iVal = head.indexOf('VALUE') >= 0 ? head.indexOf('VALUE') : 4;
  if (iPid < 0 || iItem < 0) return res;

  const map = {};
  for (let r = 1; r < sh.values.length; r++) {
    const row = sh.values[r];
    if (norm(row[iPid]) !== pid) continue;
    if (iName >= 0 && row[iName] && res.name === pid) res.name = String(row[iName]).trim();
    if (iTeam >= 0 && row[iTeam] && !res.team) res.team = String(row[iTeam]).trim();
    const k = norm(row[iItem]);
    if (!k) continue;
    if (!(k in map)) map[k] = row;
  }
  const txt = (k) => {
    const r = map[k]; if (!r) return '';
    const v = r[iVal];
    if (v instanceof Date) return v.toISOString().slice(0, 10);
    return String(v == null ? '' : v).trim();
  };
  const num = (k) => { const r = map[k]; return r ? numVal(r[iVal]) : null; };

  res.contractor = txt('KONTRAKTOR');
  res.purpose = txt('TUJUAN');
  res.capacity = txt('KAPASITAS');
  res.startDate = txt('EFEKTIF_DATE_START');
  res.finishDate = txt('EFEKTIF_DATE_FINISH');
  res.maxWeek = num('MAX_WEEK');
  res.stage = norm(txt('STATUS_PROYEK')) || 'BERJALAN';
  res.contract = num('NILAI_KONTRAK');
  res.fsTotal = num('NILAI_INVESTASI_FS');
  res.plantFs = num('PLANT_COST_FS');
  res.idcFs = num('IDC_FS');
  res.pmFs = num('PM_COST_FS');
  res.addendumCount = num('JUMLAH_ADDENDUM') || 0;
  res.bastUrl = txt('LINK_BAST');

  // Kumpulkan milestone bulanan non-kosong
  const msRow = map.MILESTONE_FISIK_MONTHLY;
  const stRow = map.PROGRESS_MILESTONE_MONTHLY;
  if (msRow) {
    for (let c = iVal + 1; c < head.length; c++) {
      const m = String(msRow[c] == null ? '' : msRow[c]).trim();
      if (!m || m === '-' || m === '0') continue;
      res.milestones.push({
        bulan: String(sh.values[0][c] || '').trim(),
        milestone: m,
        status: stRow ? String(stRow[c] == null ? '' : stRow[c]).trim() : '',
      });
    }
  }
  return res;
}

function readWeeklySummary(book, pid) {
  const sh = book && book.sheets ? book.sheets.get('DATA MINGGUAN PROYEK') : null;
  const out = {
    latestWeek: 0, plan: null, actual: null, deviation: null,
    bobot: { E: null, P: null, C: null, COM: null },
    k3: { manhour: null, fatality: null, safetyTalk: null, smwt: null },
  };
  if (!sh || !Array.isArray(sh.values) || sh.values.length < 2) return out;
  const head = sh.values[0].map((h) => norm(h));
  const iPid = head.indexOf('PROYEK_ID');
  const iItem = head.indexOf('ITEM_DATA');
  if (iPid < 0 || iItem < 0) return out;

  const weekCols = [];
  for (let c = 0; c < head.length; c++) {
    const m = head[c].match(/^WEEK\s*(\d+)$/);
    if (m) weekCols.push({ w: Number(m[1]), c });
  }
  weekCols.sort((a, b) => a.w - b.w);

  const rows = {};
  for (let r = 1; r < sh.values.length; r++) {
    const row = sh.values[r];
    if (norm(row[iPid]) !== pid) continue;
    const k = norm(row[iItem]);
    if (k && !(k in rows)) rows[k] = row;
  }

  const lastNonEmpty = (key) => {
    const r = rows[key];
    if (!r) return { w: 0, v: null };
    for (let i = weekCols.length - 1; i >= 0; i--) {
      const v = r[weekCols[i].c];
      if (v !== '' && v != null && numVal(v) !== null) return { w: weekCols[i].w, v };
    }
    return { w: 0, v: null };
  };

  const act = lastNonEmpty('KOMULATIF_REALISASI');
  out.latestWeek = act.w;
  if (act.w > 0) {
    const colObj = weekCols.find((x) => x.w === act.w);
    const col = colObj ? colObj.c : -1;
    out.actual = pctVal(act.v);
    if (col >= 0 && rows.KOMULATIF_PLAN) out.plan = pctVal(rows.KOMULATIF_PLAN[col]);
    if (out.actual !== null && out.plan !== null) out.deviation = Number((out.actual - out.plan).toFixed(2));
  }

  const bobotOf = (fKey) => {
    const r = rows['BOBOT_' + fKey];
    if (!r) return null;
    for (let i = weekCols.length - 1; i >= 0; i--) {
      const v = pctVal(r[weekCols[i].c]);
      if (v !== null && v > 0) return Number(v.toFixed(2));
    }
    return null;
  };
  out.bobot = {
    E: bobotOf('ENGINEERING'),
    P: bobotOf('PROCUREMENT'),
    C: bobotOf('CONSTRUCTION'),
    COM: bobotOf('COMMISSIONING'),
  };

  out.k3 = {
    manhour: numVal(lastNonEmpty('KOMULATIF_MANHOUR').v),
    fatality: numVal(lastNonEmpty('FATALITY_KOMULATIF').v),
    safetyTalk: numVal(lastNonEmpty('SAFETY_TALK_KOMULATIF').v),
    smwt: numVal(lastNonEmpty('SMWT_KOMULATIF').v),
  };
  return out;
}

async function readDashboardLive(pid) {
  const book = store.book();
  const profile = readMonthlyProfile(book, pid);
  const weekly = readWeeklySummary(book, pid);

  // Engineering (Bab 1, 6)
  const engBase = sheetRows(book, 'ENG_BASELINE').filter((r) => norm(r.PROYEK_ID) === pid);
  const engReal = sheetRows(book, 'ENG_REALISASI').filter((r) => norm(r.PROYEK_ID) === pid);
  const engNoWbs = engBase.filter((r) => !String(r.PAKET_WBS || '').trim()).length;
  const engWait = engReal.filter((r) => /MENUNGGU|WAIT|REVIEW/i.test(String(r.IFR_KODE || '') + ' ' + String(r.IFA_KODE || ''))).length;

  // EPCC (Bab 1, 8, 9)
  const epcItems = sheetRows(book, 'EPC_ITEM').filter((r) => norm(r.PROYEK_ID) === pid);
  const epcNoWbs = epcItems.filter((r) => !String(r.GRUP_KODE || r.KODE || '').trim()).length;
  const procItems = epcItems.filter((r) => norm(r.BIDANG) === 'PROC');
  const epcShips = sheetRows(book, 'EPC_PENGIRIMAN').filter((r) => norm(r.PROYEK_ID) === pid);
  const epcPunch = sheetRows(book, 'EPC_PUNCH').filter((r) => norm(r.PROYEK_ID) === pid);
  const punchAOpen = epcPunch.filter((r) => norm(r.KATEGORI) === 'A' && norm(r.STATUS) !== 'CLOSED').length;

  // Document Control (Bab 3, 12, 13, 15)
  const docReg = sheetRows(book, 'DOC_REGISTER').filter((r) => norm(r.PROYEK_ID) === pid && norm(r.AKTIF) !== 'TIDAK');
  const kontrakDocs = docReg.filter((r) => norm(r.KATEGORI) === 'KONTRAK').map((r) => ({
    id: String(r.ID || ''), judul: String(r.JUDUL || ''), nomor: String(r.NOMOR || ''),
    url: String(r.URL || ''), fileId: String(r.FILE_ID || ''),
  }));
  const now = Date.now();
  const bonds = docReg.filter((r) => ['JAMINAN', 'ASURANSI'].includes(norm(r.KATEGORI))).map((r) => {
    const exp = r.BERLAKU_SAMPAI ? new Date(r.BERLAKU_SAMPAI) : null;
    const daysLeft = exp && !Number.isNaN(exp.getTime()) ? Math.ceil((exp.getTime() - now) / 86400000) : null;
    return {
      id: String(r.ID || ''), kat: norm(r.KATEGORI), sub: String(r.SUB || ''), judul: String(r.JUDUL || ''),
      nilai: numVal(r.NILAI), berlakuSampai: exp && !Number.isNaN(exp.getTime()) ? exp.toISOString().slice(0, 10) : String(r.BERLAKU_SAMPAI || ''),
      status: String(r.STATUS || ''), daysLeft,
    };
  });
  const expiringBonds = bonds.filter((b) => b.daysLeft !== null && b.daysLeft <= 30 && b.daysLeft >= -30);

  // Addendum (Bab 14)
  const addenda = sheetRows(book, 'RIWAYAT ADDENDUM').filter((r) => norm(r.PROYEK_ID) === pid);

  // Postgres tables (read-only)
  let docTextStats = { total: 0, indexed: 0, docs: [] };
  let ktrHse = null;
  let momOpenActions = 0;
  try {
    const dt = await db.query(
      `select doc_id, kat, judul, nomor, pages, ocr_pages, status, indexed_at
       from doc_text where upper(project_id) = $1 order by indexed_at desc nulls last`,
      [pid]
    );
    docTextStats = {
      total: dt.rows.length,
      indexed: dt.rows.filter((x) => x.status === 'OK').length,
      docs: dt.rows.filter((x) => x.kat === 'KONTRAK'),
    };
  } catch (e) { /* tabel opsional bila migrasi belum ada */ }

  try {
    const kw = await db.query(
      `select week, hse, report_date, status, updated_at from ktr_weekly
       where upper(project_id) = $1 order by week desc limit 1`,
      [pid]
    );
    if (kw.rows[0]) ktrHse = kw.rows[0];
  } catch (e) {}

  try {
    const da = await db.query(
      `select count(*)::int as c from doc_actions
       where upper(project_id) = $1 and upper(status) <> 'SELESAI'`,
      [pid]
    );
    momOpenActions = da.rows[0] ? da.rows[0].c : 0;
  } catch (e) {}

  const grp = groups.get(pid) || { type: 'pengembangan', parent: null };

  return {
    profile, weekly, grp,
    eng: { totalDocs: engBase.length, noWbs: engNoWbs, waiting: engWait },
    epc: { totalItems: epcItems.length, noWbs: epcNoWbs, procCount: procItems.length, shipCount: epcShips.length, punchTotal: epcPunch.length, punchAOpen },
    docs: { total: docReg.length, kontrakDocs, bonds, expiringBonds },
    addendaCount: addenda.length,
    docTextStats, ktrHse, momOpenActions,
  };
}

// ===== Daftar Proyek + Status Ringkas PEP =====

async function listProjects(user) {
  const all = arsip.projects().filter((p) => canView(user, p.id));
  if (!all.length) return [];

  const docsQ = await db.query(
    `select distinct on (project_id) project_id, rev, status, updated_at
     from pep_docs order by project_id, rev desc`
  );
  const babQ = await db.query(
    `select project_id, rev, count(*) filter (where lengkap)::int as lengkap_cnt
     from pep_bab group by project_id, rev`
  );

  const docMap = new Map(docsQ.rows.map((r) => [norm(r.project_id), r]));
  const babMap = new Map(babQ.rows.map((r) => [`${norm(r.project_id)}:${r.rev}`, r.lengkap_cnt]));

  return all.map((p) => {
    const pid = norm(p.id);
    const d = docMap.get(pid);
    const rev = d ? d.rev : 0;
    return {
      id: pid,
      name: p.name,
      rev,
      status: d ? d.status : 'DRAF',
      lengkapCount: babMap.get(`${pid}:${rev}`) || 0,
      canEdit: canEdit(user, pid),
      canApprove: canApprove(user),
    };
  });
}

// ===== Pemeriksaan Otomatis per Bab (§4 PEP-KONSEP.md) =====

function buildChecks(live, kontrak, termin, bobot, registers) {
  const checks = {};
  const add = (bab, level, text) => { (checks[bab] = checks[bab] || []).push({ level, text }); };

  // Bab 1: WBS
  const missWbs = (live.eng.noWbs || 0) + (live.epc.noWbs || 0);
  if (missWbs > 0) add(1, 'warn', `${missWbs} item baseline Engineering/EPCC belum memiliki kode WBS/grup.`);
  else if (live.epc.totalItems + live.eng.totalDocs > 0) add(1, 'ok', `Seluruh ${live.epc.totalItems + live.eng.totalDocs} item baseline sudah memiliki kode WBS.`);
  else add(1, 'warn', 'Baseline EPCC / Engineering proyek ini belum diunggah.');

  // Bab 2: Jadwal & Kurva K
  if (!termin.length) {
    add(2, 'warn', 'Jadwal milestone & kurva rencana Lampiran K belum diimpor.');
  } else {
    const lastT = termin[termin.length - 1];
    add(2, 'ok', `${termin.length} baris milestone & kurva rencana kontrak tersedia (target akhir ${lastT.bulan || 'Bln ' + lastT.no}).`);
    if (live.weekly.plan !== null && live.weekly.actual !== null && live.weekly.deviation < -2) {
      add(2, 'bad', `Progres aktual (${live.weekly.actual.toFixed(2)}%) tertinggal ${Math.abs(live.weekly.deviation).toFixed(2)} poin terhadap rencana.`);
    }
  }

  // Bab 3: Biaya, Jaminan & Asuransi
  if (live.docs.expiringBonds.length) {
    add(3, 'bad', `${live.docs.expiringBonds.length} jaminan/polis asuransi berakhir dalam ≤ 30 hari.`);
  } else if (live.docs.bonds.length) {
    add(3, 'ok', `${live.docs.bonds.length} jaminan/asuransi tercatat aktif di Document Control.`);
  } else {
    add(3, 'warn', 'Belum ada catatan Jaminan atau Polis Asuransi di Document Control.');
  }

  // Bab 4: Perbandingan Bobot Kontrak vs Dashboard (§10.5)
  const kBobot = { E: 0, P: 0, C: 0, COM: 0 };
  bobot.forEach((b) => { if (kBobot[b.bidang] !== undefined) kBobot[b.bidang] += Number(b.bobot || 0); });
  const hasKBobot = bobot.length > 0;
  if (!hasKBobot) {
    add(4, 'warn', 'Bobot kontrak (Lampiran Q) belum diimpor untuk dibandingkan dengan dashboard.');
  } else {
    const diffs = [];
    [['E', 'Engineering'], ['P', 'Procurement'], ['C', 'Construction'], ['COM', 'Commissioning']].forEach(([k, lbl]) => {
      const dVal = live.weekly.bobot[k];
      const kVal = Number(kBobot[k].toFixed(2));
      if (dVal !== null && Math.abs(dVal - kVal) > 0.25) {
        diffs.push(`${lbl}: kontrak ${kVal}% vs dashboard ${dVal}%`);
      }
    });
    if (diffs.length) add(4, 'warn', `Selisih bobot kontrak vs dashboard (rumus lama tetap dipertahankan): ${diffs.join('; ')}.`);
    else add(4, 'ok', 'Bobot 4 bidang kontrak sesuai dengan bobot di dashboard.');
  }

  // Bab 6: Review Dokumen
  if (live.eng.waiting > 0) add(6, 'warn', `${live.eng.waiting} dokumen Engineering sedang menunggu review (pantau batas SLA ${kontrak.review_days || 7} + ${kontrak.review_notif_days || 3} hari).`);
  else add(6, 'ok', 'Tidak ada antrean review dokumen Engineering yang tertunda.');

  // Bab 7: Risk Register
  const risks = registers.filter((r) => r.jenis === 'RISIKO');
  if (!risks.length) add(7, 'bad', 'Risk Register formal (Matriks 5×5) belum diisi.');
  else add(7, 'ok', `${risks.length} risiko proyek tercatat di Risk Register.`);

  // Bab 9: Mutu & Punch List
  if (live.epc.punchAOpen > 0) add(9, 'bad', `${live.epc.punchAOpen} Punch List Kategori A masih terbuka (wajib CLOSED sebelum MC).`);
  else add(9, 'ok', 'Tidak ada Punch List Kategori A yang terbuka.');

  // Bab 10: K3 & HSE Plan
  const k3Regs = registers.filter((r) => r.jenis === 'K3');
  const hasHsePlan = !!(kontrak.hse_plan_title || kontrak.hse_plan_url || k3Regs.length);
  if (!hasHsePlan) add(10, 'warn', 'Acuan Dokumen HSE Plan awal proyek & checklist Lampiran O belum diisi.');
  else add(10, 'ok', `Acuan HSE Plan aktif (${k3Regs.length} item kepatuhan K3L tercatat).`);

  // Bab 12: Pelaporan & MoM
  if (live.momOpenActions > 0) add(12, 'warn', `${live.momOpenActions} tindak lanjut MoM masih terbuka di Document Control.`);
  else add(12, 'ok', 'Tidak ada tindak lanjut MoM yang tertunggak.');

  // Bab 13: Dokumentasi & OCR
  if (live.docTextStats.docs.length > 0) add(13, 'ok', `${live.docTextStats.docs.length} dokumen Kontrak sudah terindeks OCR gratis (doc_text).`);
  else add(13, 'warn', 'Belum ada dokumen kategori KONTRAK yang terindeks di doc_text. Unggah lampiran kontrak (< 20 MB per file) ke Document Control.');

  return checks;
}

// ===== Rakit Data Lengkap 15 Bab PEP =====

async function ensureRev0(pid) {
  await db.query(
    `insert into pep_docs (project_id, rev, status, alasan)
     values ($1, 0, 'DRAF', 'awal') on conflict (project_id, rev) do nothing`,
    [pid]
  );
}

async function getPepData(user, projectId, reqRev) {
  const pid = norm(projectId);
  if (!pid) throw err('Kode proyek wajib diisi.', 400);
  if (!canView(user, pid)) throw err('Anda tidak berhak melihat PEP proyek ini.', 403);

  await ensureRev0(pid);

  const revsQ = await db.query(
    `select rev, status, alasan, submitted_by, submitted_at, approved_by, approved_at, signed_file_id, snapshot, updated_at
     from pep_docs where project_id = $1 order by rev desc`,
    [pid]
  );
  const allRevs = revsQ.rows;
  const editor = canEdit(user, pid);

  // Role baca-saja (§10.2) hanya melihat versi DISAHKAN bila tersedia
  let activeDoc = null;
  if (reqRev !== undefined && reqRev !== '' && reqRev !== null) {
    activeDoc = allRevs.find((r) => r.rev === Number(reqRev));
  }
  if (!activeDoc) {
    if (!editor) {
      activeDoc = allRevs.find((r) => r.status === 'DISAHKAN') || null;
    } else {
      activeDoc = allRevs[0];
    }
  }
  if (!editor && activeDoc && activeDoc.status !== 'DISAHKAN') {
    activeDoc = allRevs.find((r) => r.status === 'DISAHKAN') || null;
  }

  const live = await readDashboardLive(pid);
  const pEntry = arsip.projects().find((x) => norm(x.id) === pid);
  const fullProjName = (live.profile.name && live.profile.name !== pid) ? live.profile.name : ((pEntry && pEntry.name) || pid);

  if (!editor && !activeDoc) {
    return {
      projectId: pid,
      projectName: fullProjName,
      lockedDraft: true,
      message: 'Dokumen PEP proyek ini masih dalam penyusunan draf oleh Admin/PIC dan belum disahkan.',
      revs: [],
      canEdit: false,
      canApprove: false,
    };
  }

  const rev = activeDoc.rev;
  const [babQ, kontrakQ, terminQ, bobotQ, regQ] = await Promise.all([
    db.query('select bab, ketentuan, sumber, catatan, lengkap, updated_by, updated_at from pep_bab where project_id = $1 and rev = $2 order by bab', [pid, rev]),
    db.query('select data, updated_by, updated_at from pep_kontrak where project_id = $1', [pid]),
    db.query('select id, no, bulan, pct_cum, pct, nilai, um_potong, pph, bersih, milestone, catatan from pep_termin where project_id = $1 order by no', [pid]),
    db.query('select id, bidang, disiplin, tahap, bobot, sumber from pep_bobot where project_id = $1 order by bidang, id', [pid]),
    db.query('select id, jenis, no, judul, data, status, pic, due, created_by, updated_at from pep_register where project_id = $1 order by jenis, id desc', [pid]),
  ]);

  const babMap = new Map(babQ.rows.map((r) => [Number(r.bab), r]));
  const isApproved = activeDoc.status === 'DISAHKAN';
  const snap = isApproved && activeDoc.snapshot ? activeDoc.snapshot : null;

  const kontrak = snap ? (snap.kontrak || {}) : (kontrakQ.rows[0] ? kontrakQ.rows[0].data : {});
  const termin = snap ? (snap.termin || []) : terminQ.rows.map((r) => ({
    ...r,
    pct_cum: r.pct_cum != null ? Number(r.pct_cum) : null,
    pct: r.pct != null ? Number(r.pct) : null,
    nilai: r.nilai != null ? Number(r.nilai) : null,
    um_potong: r.um_potong != null ? Number(r.um_potong) : null,
    pph: r.pph != null ? Number(r.pph) : null,
    bersih: r.bersih != null ? Number(r.bersih) : null,
  }));
  const bobot = snap ? (snap.bobot || []) : bobotQ.rows.map((r) => ({ ...r, bobot: Number(r.bobot || 0) }));
  const registers = regQ.rows;
  const checks = buildChecks(live, kontrak, termin, bobot, registers);

  const babs = BAB_META.map((m) => {
    const saved = babMap.get(m.no);
    const ch = checks[m.no] || [];
    const hasBad = ch.some((c) => c.level === 'bad');
    const hasWarn = ch.some((c) => c.level === 'warn');
    return {
      no: m.no,
      cl: m.cl,
      title: m.title,
      src: m.src,
      ketentuan: saved && saved.ketentuan ? saved.ketentuan : m.def,
      isDefaultText: !(saved && saved.ketentuan),
      sumber: saved && Array.isArray(saved.sumber) ? saved.sumber : [],
      catatan: saved ? saved.catatan : '',
      lengkap: saved ? !!saved.lengkap : false,
      updatedBy: saved ? saved.updated_by : null,
      updatedAt: saved ? saved.updated_at : null,
      checks: ch,
      alertLevel: hasBad ? 'bad' : hasWarn ? 'warn' : 'ok',
    };
  });

  const lengkapCount = babs.filter((b) => b.lengkap).length;
  const warnCount = Object.values(checks).flat().filter((c) => c.level === 'warn' || c.level === 'bad').length;

  return {
    projectId: pid,
    projectName: fullProjName,
    lockedDraft: false,
    doc: {
      rev: activeDoc.rev,
      status: activeDoc.status,
      alasan: activeDoc.alasan,
      submittedBy: activeDoc.submitted_by,
      submittedAt: activeDoc.submitted_at,
      approvedBy: activeDoc.approved_by,
      approvedAt: activeDoc.approved_at,
      signedFileId: activeDoc.signed_file_id,
      isFrozen: isApproved,
    },
    revs: (editor ? allRevs : allRevs.filter((r) => r.status === 'DISAHKAN')).map((r) => ({
      rev: r.rev, status: r.status, alasan: r.alasan, updatedAt: r.updated_at,
    })),
    summary: { lengkapCount, totalBabs: 15, warnCount },
    clusters: CLUSTERS,
    babs,
    kontrak,
    termin,
    bobot,
    registers,
    live,
    canEdit: editor && activeDoc.status !== 'DISAHKAN' && activeDoc.status !== 'DIGANTI',
    canApprove: canApprove(user) && activeDoc.status !== 'DISAHKAN' && activeDoc.status !== 'DIGANTI',
    canCreateRevision: editor && activeDoc.status === 'DISAHKAN',
  };
}

// ===== Simpan & Mutasi Tabel pep_* =====

async function saveBab(user, body) {
  const pid = norm(body.projectId);
  const rev = Number(body.rev || 0);
  const bab = Number(body.bab);
  if (!canEdit(user, pid)) throw err('Anda tidak berhak mengedit PEP proyek ini.', 403);
  if (!Number.isInteger(bab) || bab < 1 || bab > 15) throw err('Nomor bab harus 1–15.', 400);

  const d = await db.query('select status from pep_docs where project_id = $1 and rev = $2', [pid, rev]);
  if (d.rows[0] && d.rows[0].status === 'DISAHKAN') throw err('Revisi yang sudah DISAHKAN terkunci. Buat revisi baru untuk mengubah.', 400);

  await ensureRev0(pid);
  const sumber = Array.isArray(body.sumber) ? body.sumber.slice(0, 20) : [];
  await db.query(
    `insert into pep_bab (project_id, rev, bab, ketentuan, sumber, catatan, lengkap, updated_by, updated_at)
     values ($1, $2, $3, $4, $5::jsonb, $6, $7, $8, now())
     on conflict (project_id, rev, bab) do update set
       ketentuan = excluded.ketentuan,
       sumber = excluded.sumber,
       catatan = excluded.catatan,
       lengkap = excluded.lengkap,
       updated_by = excluded.updated_by,
       updated_at = now()`,
    [pid, rev, bab, String(body.ketentuan || '').slice(0, 20000), JSON.stringify(sumber), String(body.catatan || '').slice(0, 5000), !!body.lengkap, user.username]
  );
  return { ok: true, projectId: pid, rev, bab };
}

async function saveKontrak(user, body) {
  const pid = norm(body.projectId);
  if (!canEdit(user, pid)) throw err('Anda tidak berhak mengubah Data Kontrak proyek ini.', 403);
  const data = body.data && typeof body.data === 'object' ? body.data : {};
  await db.query(
    `insert into pep_kontrak (project_id, data, updated_by, updated_at)
     values ($1, $2::jsonb, $3, now())
     on conflict (project_id) do update set data = excluded.data, updated_by = excluded.updated_by, updated_at = now()`,
    [pid, JSON.stringify(data), user.username]
  );
  return { ok: true, projectId: pid, data };
}

/** Ekstrak usulan parameter kontrak dari tabel doc_text (kategori KONTRAK) memakai regex gratis (Rp 0). */
async function suggestKontrakFromDocText(user, projectId) {
  const pid = norm(projectId);
  if (!canEdit(user, pid)) throw err('Anda tidak berhak menarik usulan kontrak proyek ini.', 403);

  const q = await db.query(
    `select doc_id, judul, nomor, content from doc_text
     where upper(project_id) = $1 and upper(kat) = 'KONTRAK' and status = 'OK'`,
    [pid]
  );
  if (!q.rows.length) {
    return { found: false, docsScanned: 0, suggestions: {}, sources: {}, note: 'Belum ada dokumen kategori KONTRAK yang terindeks OCR di doc_text.' };
  }

  const suggestions = {};
  const sources = {};
  const setHit = (key, val, doc, page) => {
    if (key in suggestions) return;
    suggestions[key] = val;
    sources[key] = { docId: doc.doc_id, judul: doc.judul, page };
  };

  for (const doc of q.rows) {
    const pages = Array.isArray(doc.content) ? doc.content : [];
    for (const pg of pages) {
      const t = String(pg.t || '');
      if (!t) continue;
      const pNo = pg.p || 1;
      let m;
      if ((m = t.match(/(?:potongan\s+dp|uang\s+muka)[^\d%]{0,25}(\d{1,2}(?:[.,]\d+)?)\s*%/i))) setHit('um_pct', numVal(m[1]), doc, pNo);
      if ((m = t.match(/pph[^\d%]{0,20}(\d{1,2}(?:[.,]\d+)?)\s*%/i))) setHit('pph_pct', numVal(m[1]), doc, pNo);
      if ((m = t.match(/jaminan\s+pelaksanaan[\s\S]{0,120}?(\d{1,2})\s*(?:\([a-z]+\)\s*)?%/i))) setHit('jaminan_pelaksanaan_pct', Number(m[1]), doc, pNo);
      if ((m = t.match(/jaminan\s+tkdn[\s\S]{0,120}?(\d{1,2})\s*(?:\([a-z]+\)\s*)?%/i))) setHit('jaminan_tkdn_pct', Number(m[1]), doc, pNo);
      if ((m = t.match(/(\d{1,2})\s*(?:days|hari)\s*(?:client|kalender)?[\s\S]{0,80}?(\d{1,2})\s*(?:days|hari)\s*(?:notification|notifikasi)/i))) {
        setHit('review_days', Number(m[1]), doc, pNo);
        setHit('review_notif_days', Number(m[2]), doc, pNo);
      }
      if ((m = t.match(/14\s*(?:working\s*days|hari\s*kerja)/i))) setHit('co_owner_days', 14, doc, pNo);
      if ((m = t.match(/(?:tujuh|7)\s*(?:\(7\))?\s*(?:working\s*days|hari\s*kerja)/i))) setHit('co_eval_days', 7, doc, pNo);
      if ((m = t.match(/paling\s+lambat\s+tanggal\s+(\d{1,2})/i))) setHit('monthly_report_day', Number(m[1]), doc, pNo);
      if ((m = t.match(/(?:risalah|mom)[\s\S]{0,50}?(\d{1,2})\s*hari\s*kerja/i))) setHit('mom_days', Number(m[1]), doc, pNo);
      if ((m = t.match(/(\d)\s*hari\s*berturut-turut[\s\S]{0,40}?([\d.,]+)\s*ton/i))) {
        setHit('pt_days', Number(m[1]), doc, pNo);
        setHit('pt_min_ton', numVal(m[2]), doc, pNo);
      }
      if ((m = t.match(/6\s*\(enam\)\s*bulan\s*sebelum/i))) setHit('pt_submit_months', 6, doc, pNo);
      if ((m = t.match(/30\s*\(tiga\s*puluh\)\s*hari\s*sebelum/i))) setHit('pt_approve_days', 30, doc, pNo);
    }
  }

  return {
    found: Object.keys(suggestions).length > 0,
    docsScanned: q.rows.length,
    suggestions,
    sources,
    note: Object.keys(suggestions).length
      ? `Ditemukan ${Object.keys(suggestions).length} parameter dari ${q.rows.length} dokumen kontrak. Periksa dan simpan.`
      : `Sudah memindai ${q.rows.length} dokumen kontrak, belum ada pola parameter yang cocok otomatis. Silakan isi manual.`,
  };
}

function parseTabularInput(body) {
  if (Array.isArray(body.rows)) return body.rows;
  if (body.xlsxBase64) {
    const buf = Buffer.from(String(body.xlsxBase64).replace(/^data:[^;]+;base64,/, ''), 'base64');
    const wb = XLSX.read(buf, { type: 'buffer' });
    const sh = wb.Sheets[wb.SheetNames[0]];
    return XLSX.utils.sheet_to_json(sh, { defval: '' });
  }
  if (typeof body.text === 'string' && body.text.trim()) {
    const lines = body.text.trim().split(/\r?\n/).map((l) => l.split(/\t|;/).map((c) => c.trim()));
    if (lines.length < 2) return [];
    const head = lines[0].map((h) => h.toLowerCase());
    return lines.slice(1).filter((r) => r.some(Boolean)).map((r) => {
      const o = {};
      head.forEach((h, i) => { o[h] = r[i] || ''; });
      return o;
    });
  }
  return [];
}

async function importTermin(user, body) {
  const pid = norm(body.projectId);
  if (!canEdit(user, pid)) throw err('Anda tidak berhak mengimpor jadwal termin proyek ini.', 403);
  const raw = parseTabularInput(body);
  if (!raw.length) throw err('Data termin kosong. Tempel tabel atau unggah file Excel.', 400);

  const client = await db.pool.connect();
  try {
    await client.query('begin');
    await client.query('delete from pep_termin where project_id = $1', [pid]);
    let n = 0;
    for (let i = 0; i < raw.length; i++) {
      const r = raw[i];
      const no = Number(r.no || r.bulan_ke || r['bulan ke'] || (i + 1));
      const bulan = String(r.bulan || r.periode || '').trim();
      const pctCum = numVal(r.pct_cum ?? r.kumulatif ?? r['prosentase (%)'] ?? r.prosentase);
      const pct = numVal(r.pct ?? r.incremental ?? r['incremental (%)']);
      const nilai = numVal(r.nilai ?? r.pembayaran_prosentase ?? r.bruto);
      const um = numVal(r.um_potong ?? r.potongan_dp ?? r.dp);
      const pph = numVal(r.pph);
      const bersih = numVal(r.bersih ?? r.pembayaran ?? r.netto);
      const milestone = String(r.milestone || r['mile stone'] || '').trim();
      const catatan = String(r.catatan || r.keterangan || '').trim();
      await client.query(
        `insert into pep_termin (project_id, no, bulan, pct_cum, pct, nilai, um_potong, pph, bersih, milestone, catatan)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
        [pid, no, bulan, pctCum, pct, nilai, um, pph, bersih, milestone, catatan]
      );
      n++;
    }
    await client.query('commit');
    return { ok: true, count: n };
  } catch (e) {
    await client.query('rollback');
    throw e;
  } finally {
    client.release();
  }
}

async function importBobot(user, body) {
  const pid = norm(body.projectId);
  if (!canEdit(user, pid)) throw err('Anda tidak berhak mengimpor bobot kontrak proyek ini.', 403);
  const raw = parseTabularInput(body);
  if (!raw.length) throw err('Data bobot kosong.', 400);

  const client = await db.pool.connect();
  try {
    await client.query('begin');
    await client.query('delete from pep_bobot where project_id = $1', [pid]);
    let n = 0;
    for (const r of raw) {
      let bdg = norm(r.bidang || '');
      if (bdg.startsWith('ENG')) bdg = 'E';
      else if (bdg.startsWith('PRO')) bdg = 'P';
      else if (bdg.startsWith('CON')) bdg = 'C';
      else if (bdg.startsWith('COM')) bdg = 'COM';
      if (!['E', 'P', 'C', 'COM'].includes(bdg)) continue;
      const val = numVal(r.bobot ?? r.weight ?? r['bobot (%)']);
      if (val === null) continue;
      await client.query(
        `insert into pep_bobot (project_id, bidang, disiplin, tahap, bobot, sumber)
         values ($1,$2,$3,$4,$5,$6)`,
        [pid, bdg, String(r.disiplin || '').trim(), String(r.tahap || '').trim(), val, String(r.sumber || 'Lampiran Q').trim()]
      );
      n++;
    }
    await client.query('commit');
    return { ok: true, count: n };
  } catch (e) {
    await client.query('rollback');
    throw e;
  } finally {
    client.release();
  }
}

async function saveRegister(user, body) {
  const pid = norm(body.projectId);
  if (!canEdit(user, pid)) throw err('Anda tidak berhak mengubah register PEP proyek ini.', 403);
  const jenis = norm(body.jenis);
  if (!['RISIKO', 'INTERFACE', 'CHANGE', 'PUNCH', 'K3'].includes(jenis)) throw err('Jenis register tidak valid.', 400);
  const judul = String(body.judul || '').trim();
  if (!judul) throw err('Judul item register wajib diisi.', 400);
  const data = body.data && typeof body.data === 'object' ? body.data : {};
  const due = body.due && /^\d{4}-\d{2}-\d{2}$/.test(String(body.due)) ? body.due : null;

  if (body.id) {
    await db.query(
      `update pep_register set no=$1, judul=$2, data=$3::jsonb, status=$4, pic=$5, due=$6, updated_by=$7, updated_at=now()
       where id=$8 and project_id=$9`,
      [String(body.no || '').trim(), judul, JSON.stringify(data), norm(body.status || 'TERBUKA'), String(body.pic || '').trim(), due, user.username, Number(body.id), pid]
    );
    return { ok: true, id: Number(body.id) };
  }
  const r = await db.query(
    `insert into pep_register (project_id, jenis, no, judul, data, status, pic, due, created_by, updated_by)
     values ($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9,$9) returning id`,
    [pid, jenis, String(body.no || '').trim(), judul, JSON.stringify(data), norm(body.status || 'TERBUKA'), String(body.pic || '').trim(), due, user.username]
  );
  return { ok: true, id: r.rows[0].id };
}

async function deleteRegister(user, projectId, id) {
  const pid = norm(projectId);
  if (!canEdit(user, pid)) throw err('Anda tidak berhak menghapus item register ini.', 403);
  await db.query('delete from pep_register where id = $1 and project_id = $2', [Number(id), pid]);
  return { ok: true };
}

// ===== Alur Revisi & Pengesahan (Snapshot Beku) =====

async function ajukan(user, body) {
  const pid = norm(body.projectId);
  const rev = Number(body.rev || 0);
  if (!canEdit(user, pid)) throw err('Hanya Admin/PIC proyek yang dapat mengajukan PEP.', 403);
  await ensureRev0(pid);
  await db.query(
    `update pep_docs set status = 'DIAJUKAN', submitted_by = $1, submitted_at = now(), updated_at = now()
     where project_id = $2 and rev = $3 and status in ('DRAF','DIAJUKAN')`,
    [user.username, pid, rev]
  );
  return { ok: true, status: 'DIAJUKAN' };
}

async function sahkan(user, body) {
  const pid = norm(body.projectId);
  const rev = Number(body.rev || 0);
  if (!canApprove(user)) throw err('Hanya Admin yang dapat mengesahkan dokumen PEP.', 403);
  const cur = await getPepData(user, pid, rev);
  const snapshot = {
    frozenAt: new Date().toISOString(),
    kontrak: cur.kontrak,
    termin: cur.termin,
    bobot: cur.bobot,
    profile: cur.live.profile,
    weeklyBobot: cur.live.weekly.bobot,
  };
  await db.query(
    `update pep_docs set status = 'DIGANTI', updated_at = now()
     where project_id = $1 and rev < $2 and status = 'DISAHKAN'`,
    [pid, rev]
  );
  await db.query(
    `update pep_docs set status = 'DISAHKAN', snapshot = $1::jsonb, approved_by = $2, approved_at = now(),
       signed_file_id = coalesce($3, signed_file_id), updated_at = now()
     where project_id = $4 and rev = $5`,
    [JSON.stringify(snapshot), user.username, body.signedFileId ? String(body.signedFileId).trim() : null, pid, rev]
  );
  return { ok: true, status: 'DISAHKAN', rev };
}

async function buatRevisi(user, body) {
  const pid = norm(body.projectId);
  if (!canEdit(user, pid)) throw err('Hanya Admin/PIC proyek yang dapat membuat revisi baru.', 403);
  const q = await db.query('select max(rev)::int as m from pep_docs where project_id = $1', [pid]);
  const prev = q.rows[0] && q.rows[0].m !== null ? q.rows[0].m : 0;
  const nextRev = prev + 1;
  const alasan = String(body.alasan || 'revisi').trim().slice(0, 120);

  const client = await db.pool.connect();
  try {
    await client.query('begin');
    await client.query(
      `insert into pep_docs (project_id, rev, status, alasan) values ($1, $2, 'DRAF', $3)`,
      [pid, nextRev, alasan]
    );
    await client.query(
      `insert into pep_bab (project_id, rev, bab, ketentuan, sumber, catatan, lengkap, updated_by)
       select project_id, $2, bab, ketentuan, sumber, catatan, lengkap, $3
       from pep_bab where project_id = $1 and rev = $4`,
      [pid, nextRev, user.username, prev]
    );
    await client.query('commit');
    return { ok: true, rev: nextRev };
  } catch (e) {
    await client.query('rollback');
    throw e;
  } finally {
    client.release();
  }
}

module.exports = {
  CLUSTERS, BAB_META,
  canView, canEdit, canApprove,
  listProjects, getPepData,
  saveBab, saveKontrak, suggestKontrakFromDocText,
  importTermin, importBobot,
  saveRegister, deleteRegister,
  ajukan, sahkan, buatRevisi,
};
