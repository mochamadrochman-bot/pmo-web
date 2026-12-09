'use strict';

/**
 * Project Execution Plan (PEP) · R8 (29 Nov 2026)
 *
 * Aturan arsitektur (selaras docs/HANDOVER.md & docs/PEP-KONSEP.md):
 * - Seluruh data baru hanya disimpan di tabel Postgres berprefiks pep_ (db/migrations/018-pep.sql).
 * - Data dashboard (gas_sheets, contract_fx, fs_fx, doc_text, ktr_weekly, pres_issues, users, dll.)
 *   hanya DIBACA memakai aturan normKey_ & headerRow yang sama persis dengan legacy/Code.gs.
 * - Ekstraksi usulan parameter kontrak dari doc_text memakai regex gratis (Rp 0).
 */

const XLSX = require('xlsx');
const db = require('../db');
const store = require('../gas/store');
const fx = require('./fx');
const access = require('./access');
const groups = require('./groups');
const arsip = require('../arsip/service');
const pepWbs = require('./pep-wbs');
const cpm = require('./cpm');

const CLUSTERS = [
  { id: 'C1', title: '1. Baseline (Lingkup, Jadwal, Biaya, Progres)', titleEn: '1. Baseline (Scope, Schedule, Cost, Progress)', babs: [1, 2, 3, 4] },
  { id: 'C2', title: '2. Organisasi & Tata Kelola Dokumen', titleEn: '2. Organization & Document Governance', babs: [5, 6, 13] },
  { id: 'C3', title: '3. Risiko, Pengadaan, Mutu & K3L', titleEn: '3. Risk, Procurement, Quality & HSE', babs: [7, 8, 9, 10] },
  { id: 'C4', title: '4. Interface & Pelaporan', titleEn: '4. Interface & Project Reporting', babs: [11, 12] },
  { id: 'C5', title: '5. Perubahan & Penutupan Proyek', titleEn: '5. Change Management & Close-Out', babs: [14, 15] },
];

const BAB_META = [
  {
    no: 1, cl: 'C1',
    title: 'Work Breakdown Structure (WBS)', titleEn: 'Work Breakdown Structure (WBS)',
    src: 'Lampiran Q, J · EPCC · Master Schedule', srcEn: 'Appendix Q, J · EPCC · Master Schedule',
    def: 'Struktur hierarkis penguraian lingkup pekerjaan proyek menjadi paket-paket kerja terkelola (Disiplin → Fasilitas → Kategori → Jenis Pekerjaan).',
    defEn: 'Hierarchical breakdown of the project scope of work into manageable work packages (Discipline → Facility → Category → Work Type).',
  },
  {
    no: 2, cl: 'C1',
    title: 'Jadwal Proyek (Project Schedule)', titleEn: 'Project Schedule & Critical Path',
    src: 'Lampiran K, L, M · Master Schedule', srcEn: 'Appendix K, L, M · Master Schedule',
    def: 'Rencana lini masa proyek terintegrasi yang memuat jalur kritis (critical path), kurva S rencana, dan tonggak capaian (milestone) kontrak.',
    defEn: 'Integrated project timeline incorporating the critical path, planned S-curve, and contractual milestones.',
  },
  {
    no: 3, cl: 'C1',
    title: 'Pengendalian Biaya & Anggaran', titleEn: 'Cost Control & Budgeting',
    src: 'Lampiran K, N, G, Q · FX', srcEn: 'Appendix K, N, G, Q · FX',
    def: 'Kerangka alokasi anggaran, jadwal pembayaran/termin, amortisasi uang muka, pajak, serta pemantauan jaminan dan asuransi proyek.',
    defEn: 'Budget allocation framework, monthly payment/milestone schedule, down payment amortization, taxes, and monitoring of project bonds and insurances.',
  },
  {
    no: 4, cl: 'C1',
    title: 'Metode Pengukuran Kemajuan', titleEn: 'Progress Measurement Methodology',
    src: 'Dashboard Mingguan · EPCC (Opsional Lampiran Q)', srcEn: 'Weekly Dashboard · EPCC (Optional Appendix Q)',
    def: 'Prosedur objektif perhitungan progres fisik per bidang (Engineering, Procurement, Construction, Commissioning), bobot disiplin, dan batas cut-off.',
    defEn: 'Objective procedure for calculating physical progress across Engineering, Procurement, Construction, and Commissioning, discipline weightings, and cut-off rules.',
  },
  {
    no: 5, cl: 'C2',
    title: 'Penetapan Tim Pelaksana Proyek', titleEn: 'Project Execution Organization',
    src: 'Struktur Organisasi Proyek · Lampiran B, C, E, O', srcEn: 'Project Organization Chart · Appendix B, C, E, O',
    def: 'Susunan struktur organisasi proyek (Pemilik & Kontraktor), penetapan pejabat kunci, personil start-up, dan komposisi minimal personel K3.',
    defEn: 'Project organization structure (Owner & Contractor), appointment of key personnel, start-up team, and minimum HSE staffing requirements.',
  },
  {
    no: 6, cl: 'C2',
    title: 'Review & Approval Dokumen', titleEn: 'Document Review & Approval',
    src: 'Lampiran Q (90-04) · Engineering', srcEn: 'Appendix Q (90-04) · Engineering',
    def: 'Tata cara penelaahan dan persetujuan dokumen teknis/enjiniring (IFR, IFA, IFC/IFU) beserta SLA waktu review dan mekanisme notifikasi.',
    defEn: 'Procedure for reviewing and approving engineering deliverables (IFR, IFA, IFC/IFU), review SLA timelines, and notification mechanisms.',
  },
  {
    no: 7, cl: 'C3',
    title: 'Manajemen Risiko', titleEn: 'Risk Management',
    src: 'pep_register (RISIKO) · Weekly · Isu', srcEn: 'Risk Register · Weekly · Management Issues',
    def: 'Kerangka pengelolaan risiko proyek menggunakan Matriks 5×5 (Likelihood × Impact), identifikasi Risk Register, Risk Owner, dan rencana mitigasi.',
    defEn: 'Project risk management framework using a 5×5 Matrix (Likelihood × Impact), Risk Register identification, Risk Owners, and mitigation plans.',
  },
  {
    no: 8, cl: 'C3',
    title: 'Pengendalian Pengadaan & Pemasok', titleEn: 'Procurement & Vendor Control',
    src: 'Lampiran J, N · Procurement', srcEn: 'Appendix J, N · Procurement',
    def: 'Strategi pengadaan barang/jasa lokal & impor (FAT/FOB/MOS), daftar pemasok utama, serta pengendalian komitmen dan jaminan TKDN.',
    defEn: 'Local and overseas procurement strategy (FAT/FOB/MOS), approved vendor list, and local content (TKDN) commitment and bond control.',
  },
  {
    no: 9, cl: 'C3',
    title: 'Manajemen Mutu (QA/QC)', titleEn: 'Quality Management (QA/QC)',
    src: 'Lampiran L, Q · Commissioning', srcEn: 'Appendix L, Q · Commissioning',
    def: 'Rencana penjaminan dan pengendalian mutu, persetujuan inspeksi oleh Pemilik, tahapan pengujian, serta pengendalian Punch List (A/B/C).',
    defEn: 'Quality assurance and quality control plan, Owner inspection witness/approval, testing stages, and Punch List (Category A/B/C) close-out control.',
  },
  {
    no: 10, cl: 'C3',
    title: 'Keselamatan, Kesehatan Kerja & Lingkungan', titleEn: 'Health, Safety & Environment (HSE)',
    src: 'Lampiran O · HSE Plan · ktr_weekly', srcEn: 'Appendix O · HSE Plan · Weekly HSE',
    def: 'Penerapan sistem manajemen K3L mengacu pada HSE Plan awal proyek dan persyaratan kontrak (PQ, JSA/HIRADC, HAZOP/HAZID, PSSR, P2K3, laporan lingkungan).',
    defEn: 'Implementation of the HSE management system referring to the project HSE Plan and contract requirements (PQ, JSA/HIRADC, HAZOP/HAZID, PSSR, P2K3, environmental reporting).',
  },
  {
    no: 11, cl: 'C4',
    title: 'Pengelolaan Interface & Koordinasi', titleEn: 'Interface Management & Coordination',
    src: 'Lampiran P, Q · MoM', srcEn: 'Appendix P, Q · MoM',
    def: 'Tata kelola antarmuka (battery limit), lingkup penyediaan Pemilik, proteksi operasi pabrik eksisting, dan protokol koordinasi formal.',
    defEn: 'Battery-limit interface governance, Owner-supplied scope/utilities, protection of existing plant operations, and formal coordination protocols.',
  },
  {
    no: 12, cl: 'C4',
    title: 'Pelaporan Proyek', titleEn: 'Project Reporting & Meetings',
    src: 'Lampiran Q · 5 Modul Laporan', srcEn: 'Appendix Q · Reporting Modules',
    def: 'Standar sistem, jadwal, dan format laporan kemajuan mingguan, bulanan, rapat manajemen, serta penerbitan risalah rapat (MoM).',
    defEn: 'Standardized reporting system, schedules, and formats for weekly/monthly progress reports, management reviews, and Minutes of Meeting (MoM) issuance.',
  },
  {
    no: 13, cl: 'C2',
    title: 'Dokumentasi & Manajemen Data', titleEn: 'Documentation & Data Control',
    src: 'Lampiran Q (90-01, 90-03) · DocControl', srcEn: 'Appendix Q (90-01, 90-03) · DocControl',
    def: 'Standar penomoran dokumen/gambar/equipment/pipa, kode korespondensi, pengarsipan Drive tim proyek, dan indeksasi OCR gratis.',
    defEn: 'Document, drawing, equipment, and piping numbering standards, correspondence coding, project Drive archiving, and OCR indexing.',
  },
  {
    no: 14, cl: 'C5',
    title: 'Rencana Manajemen Perubahan (CCB)', titleEn: 'Change Management Plan (CCB)',
    src: 'Lampiran Q (90-06) · Addendum', srcEn: 'Appendix Q (90-06) · Addendum',
    def: 'Prosedur penanganan usulan perubahan lingkup, jadwal, atau biaya (CN → CP → CO) melalui Change Control Board dan Change Log bulanan.',
    defEn: 'Procedure for managing scope, schedule, or cost changes (CN → CP → CO) through the Change Control Board and monthly Change Log.',
  },
  {
    no: 15, cl: 'C5',
    title: 'Handover & Penutupan Proyek', titleEn: 'Handover & Project Close-Out',
    src: 'Lampiran L, M, N · Lifecycle', srcEn: 'Appendix L, M, N · Lifecycle',
    def: 'Tata cara Mechanical Completion, Performance Test, PHO, Jaminan Pemeliharaan, FHO, Close-Out Report, dan pembelajaran proyek (Lessons Learned).',
    defEn: 'Procedures for Mechanical Completion, Performance Test, PHO, Maintenance Bond, FHO, Close-Out Report, and project Lessons Learned.',
  },
];

const MONTHS_ID = {
  JAN: 0, FEB: 1, MAR: 2, APR: 3, MEI: 4, MAY: 4, JUN: 5,
  JUL: 6, AGU: 7, AUG: 7, SEP: 8, OKT: 9, OCT: 9, NOV: 10, DES: 11, DEC: 11,
};

const ORG_PRESET_MANAGERS = [
  'Engineering Manager',
  'Procurement Manager',
  'Construction Manager',
  'Commissioning / Start-up Manager',
  'Project Control / Admin Manager',
  'QA / QC Manager',
  'HSE / K3L Manager',
];

function sanitizeOrgSide(raw, defaultPmRole) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const pmRaw = s.pm && typeof s.pm === 'object' ? s.pm : {};
  const pm = {
    jabatan: String(pmRaw.jabatan || defaultPmRole).trim().slice(0, 80) || defaultPmRole,
    nama: String(pmRaw.nama || '').trim().slice(0, 120),
  };
  const inMgrs = Array.isArray(s.managers) ? s.managers : [];
  const managers = inMgrs.slice(0, 12).map((m, idx) => ({
    jabatan: String((m && m.jabatan) || ORG_PRESET_MANAGERS[idx] || 'Manager').trim().slice(0, 80),
    nama: String((m && m.nama) || '').trim().slice(0, 120),
  })).filter((m) => m.jabatan && m.nama);
  return { pm, managers };
}

function sanitizeOrg(raw) {
  const o = raw && typeof raw === 'object' ? raw : {};
  return {
    owner: sanitizeOrgSide(o.owner, 'PM Proyek'),
    contractor: sanitizeOrgSide(o.contractor, 'Project Manager Kontraktor'),
  };
}

// ===== Hak Akses (§10.2) =====

function isAdmin(u) { return !!u && u.role === 'admin'; }
function isPic(u) { return !!u && u.role === 'input' && String(u.legacy_role || '').toUpperCase() === 'PIC'; }
function isKtr(u) { return !!u && u.role === 'kontraktor'; }

function scopeOk(u, pid) {
  if (!u || !pid) return false;
  const id = normKey(pid);
  if (access.inScope(u, id) || access.inScope(u, String(pid).trim().toUpperCase())) return true;
  const g = groups.get(id) || groups.get(String(pid).trim().toUpperCase());
  return !!(g && g.parent && (access.inScope(u, g.parent) || access.inScope(u, normKey(g.parent))));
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

// ===== Helper Pembacaan Sheet (Sama Persis dengan legacy/Code.gs) =====

function normKey(v) {
  return String(v == null ? '' : v).trim().toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}

function numVal(v, shown) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (v instanceof Date) return null;
  const text = String(shown !== undefined && shown !== null && shown !== '' ? shown : v || '').trim();
  if (!text || text === '-' || text === '—') return null;
  let clean = text.replace(/[^0-9,.\-]/g, '');
  if (!clean || clean === '-' || clean === '.') return null;
  if (clean.includes(',') && clean.includes('.')) {
    clean = clean.lastIndexOf(',') > clean.lastIndexOf('.')
      ? clean.replace(/\./g, '').replace(',', '.')
      : clean.replace(/,/g, '');
  } else if (clean.includes(',')) {
    const parts = clean.split(',');
    clean = (parts.length === 2 && parts[1].length <= 4) ? clean.replace(',', '.') : clean.replace(/,/g, '');
  } else if ((clean.match(/\./g) || []).length > 1) {
    // 5.139.742.053 → pemisah ribuan format Indonesia (29 Nov 2026)
    clean = clean.replace(/\./g, '');
  }
  const n = Number(clean);
  return Number.isFinite(n) ? n : null;
}

/** Angka rupiah / ton / satuan bulat: "1.000" & "161.600" juga dibaca sebagai ribuan (29 Nov 2026). */
function numIdr(v, shown) {
  if (typeof v !== 'number') {
    const t = String(shown !== undefined && shown !== null && shown !== '' ? shown : v || '').trim().replace(/[^0-9,.\-]/g, '');
    if (/^-?[1-9]\d{0,2}\.\d{3}$/.test(t)) return Number(t.replace('.', ''));
  }
  return numVal(v, shown);
}

/** Judul kolom tempelan/Excel → kunci baku: "Potongan DP 20%" → potongan_dp, "PPh 2,65%" → pph, "Prosentase (%)" → prosentase. */
function normHead(h) {
  return String(h == null ? '' : h).toLowerCase()
    .replace(/\(\s*%\s*\)/g, ' ')
    .replace(/\d+(?:[.,]\d+)?\s*%/g, ' ')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function pick(r, keys) {
  for (const k of keys) {
    if (r[k] !== undefined && r[k] !== null && r[k] !== '') return r[k];
  }
  return undefined;
}

const NUM_WORD = { satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, delapan: 8, sembilan: 9, sepuluh: 10, 'empat belas': 14, 'tiga puluh': 30 };
/** "7 (tujuh)", "tujuh (7)", "7", atau "tiga" → angka. */
function numWordVal(digits, word) {
  if (digits) return Number(digits);
  const w = String(word || '').toLowerCase().replace(/\s+/g, ' ').trim();
  return NUM_WORD[w] || null;
}

function parseDateVal(v, shown) {
  // Tanggal dari sheet = tengah malam waktu lokal (Asia/Bangkok): pakai komponen lokal, bukan UTC (UTC mundur satu hari).
  if (v instanceof Date && !Number.isNaN(v.getTime())) return v.getFullYear() + '-' + String(v.getMonth() + 1).padStart(2, '0') + '-' + String(v.getDate()).padStart(2, '0');
  if (typeof v === 'number' && Number.isFinite(v) && v > 20000 && v < 80000) {
    const d = new Date(Math.round((v - 25569) * 86400000));
    if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  }
  const t = String(shown != null && shown !== '' ? shown : v || '').trim();
  if (!t || t === '-' || t === '—') return '';
  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = t.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
  if (m) {
    const a = Number(m[1]), b = Number(m[2]);
    // Indonesia format dd/mm/yyyy; jika angka kedua > 12 maka mm/dd/yyyy
    const day = b > 12 ? b : a;
    const mon = b > 12 ? a : b;
    if (mon >= 1 && mon <= 12 && day >= 1 && day <= 31) {
      return `${m[3]}-${String(mon).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    }
  }
  m = t.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/);
  if (m) {
    const mon = MONTHS_ID[m[2].slice(0, 3).toUpperCase()];
    if (mon !== undefined) return `${m[3]}-${String(mon + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  }
  const d = new Date(t);
  return Number.isNaN(d.getTime()) ? t : d.toISOString().slice(0, 10);
}

/** Baca sheet format panjang PROYEK_ID | TIM_PROYEK | NAMA_PROYEK | ITEM_DATA | ... (scan headerRow 0..29) */
function readLongSheet(book, name) {
  const sh = book && book.sheets ? book.sheets.get(name) : null;
  if (!sh || !Array.isArray(sh.values) || !sh.values.length) return null;
  const values = sh.values;
  const display = Array.isArray(sh.display) && sh.display.length === values.length ? sh.display : values;

  let headerRow = -1;
  for (let r = 0; r < Math.min(values.length, 30); r++) {
    const cell0 = display[r] && display[r][0] !== undefined ? display[r][0] : (values[r] && values[r][0]);
    if (normKey(cell0) === 'PROYEK_ID') { headerRow = r; break; }
  }
  if (headerRow < 0) return null;

  const headers = (display[headerRow] || values[headerRow] || []).map((h, i) => {
    const d = display[headerRow] && display[headerRow][i];
    const v = values[headerRow] && values[headerRow][i];
    return String(d != null && d !== '' ? d : v || '').trim();
  });
  const headNorm = headers.map((h) => normKey(h));
  const iPid = headNorm.indexOf('PROYEK_ID');
  const iTeam = headNorm.indexOf('TIM_PROYEK');
  const iName = headNorm.indexOf('NAMA_PROYEK');
  const iItem = headNorm.indexOf('ITEM_DATA');
  if (iPid < 0 || iItem < 0) return null;

  const projects = {};
  for (let r = headerRow + 1; r < values.length; r++) {
    const rowV = values[r] || [];
    const rowD = display[r] || rowV;
    const pid = normKey(rowD[iPid] !== undefined && rowD[iPid] !== '' ? rowD[iPid] : rowV[iPid]);
    const item = normKey(rowD[iItem] !== undefined && rowD[iItem] !== '' ? rowD[iItem] : rowV[iItem]);
    if (!pid || !item) continue;
    if (!projects[pid]) {
      projects[pid] = {
        team: iTeam >= 0 ? String(rowD[iTeam] || rowV[iTeam] || '').trim() : '',
        name: iName >= 0 ? String(rowD[iName] || rowV[iName] || '').trim() : '',
        items: {},
      };
    }
    if (!(item in projects[pid].items)) projects[pid].items[item] = r;
  }

  return { values, display, headerRow, headers, headNorm, projects };
}

/** Baca sheet tabel datar standar (baris 0 = header): ENG_*, EPC_*, DOC_REGISTER, MS_*, RIWAYAT ADDENDUM */
function sheetRows(book, name) {
  const sh = book && book.sheets ? book.sheets.get(name) : null;
  if (!sh || !Array.isArray(sh.values) || sh.values.length < 2) return [];
  const values = sh.values;
  const display = Array.isArray(sh.display) && sh.display.length === values.length ? sh.display : values;
  const head = (display[0] || values[0] || []).map((h, i) => normKey(h != null && h !== '' ? h : values[0][i]));
  const out = [];
  for (let r = 1; r < values.length; r++) {
    const rowV = values[r] || [];
    const rowD = display[r] || rowV;
    if (!rowV.length && !rowD.length) continue;
    const obj = {};
    for (let c = 0; c < head.length; c++) {
      if (!head[c]) continue;
      obj[head[c]] = rowV[c] !== undefined && rowV[c] !== '' && rowV[c] !== null ? rowV[c] : rowD[c];
      obj['__D_' + head[c]] = rowD[c];
    }
    out.push(obj);
  }
  return out;
}

function readMonthlyProfile(book, pid) {
  const res = {
    name: pid, team: '', contractor: '', purpose: '', capacity: '',
    startDate: '', finishDate: '', finishActual: '', closeDate: '',
    maxWeek: null, stage: 'BERJALAN',
    contract: null, contractNote: '', fsTotal: null, plantFs: null, idcFs: null, pmFs: null,
    rkapYear: null, actualToDate: null,
    addendumCount: 0, revision: 0, bastUrl: '', milestones: [],
    monthly: [], monthlyActual: [],
  };
  const M = readLongSheet(book, 'DATA BULANAN');
  if (!M || !M.projects[pid]) return res;
  const meta = M.projects[pid];
  if (meta.name) res.name = meta.name.replace(/^\s*PROYEK\s*/i, '').trim() || meta.name;
  if (meta.team) res.team = meta.team;

  const valueCol = M.headNorm.indexOf('VALUE');
  const totalAllCol = M.headNorm.indexOf('TOTAL_ALL');
  const curYearCol = M.headNorm.indexOf('TOTAL_' + new Date().getFullYear());
  const iVal = valueCol >= 0 ? valueCol : 4;

  const rowIdx = (itemKey) => {
    const r = meta.items[normKey(itemKey)];
    return r === undefined ? -1 : r;
  };
  const cellTxt = (itemKey, col) => {
    const r = rowIdx(itemKey); if (r < 0 || col < 0) return '';
    const d = String(M.display[r][col] || '').trim();
    const v = M.values[r][col];
    const s = (d && d !== '-') ? d : (v != null && !(v instanceof Date) ? String(v).trim() : '');
    return s === '-' ? '' : s;
  };
  const cellNum = (itemKey, col) => {
    const r = rowIdx(itemKey); if (r < 0 || col < 0) return null;
    return numVal(M.values[r][col], M.display[r][col]);
  };
  const cellDate = (itemKey, col) => {
    const r = rowIdx(itemKey); if (r < 0 || col < 0) return '';
    return parseDateVal(M.values[r][col], M.display[r][col]);
  };

  res.contractor = cellTxt('KONTRAKTOR', iVal);
  res.purpose = cellTxt('TUJUAN', iVal);
  res.capacity = cellTxt('KAPASITAS', iVal);
  res.startDate = cellDate('EFEKTIF_DATE_START', iVal);
  res.finishDate = cellDate('EFEKTIF_DATE_FINISH', iVal);
  res.finishActual = cellDate('TANGGAL_SELESAI_AKTUAL', iVal);
  res.closeDate = cellDate('TANGGAL_DITUTUP', iVal);
  res.maxWeek = cellNum('MAX_WEEK', iVal);
  res.stage = normKey(cellTxt('STATUS_PROYEK', iVal)) || 'BERJALAN';
  res.contract = cellNum('NILAI_KONTRAK', iVal);
  res.fsTotal = cellNum('NILAI_INVESTASI_FS', iVal);
  res.plantFs = cellNum('PLANT_COST_FS', iVal);
  res.idcFs = cellNum('IDC_FS', iVal);
  res.pmFs = cellNum('PM_COST_FS', iVal);
  res.addendumCount = cellNum('JUMLAH_ADDENDUM', iVal) || 0;
  res.revision = cellNum('REVISI_BASELINE', iVal) || 0;
  res.bastUrl = cellTxt('LINK_BAST', iVal);
  if (curYearCol >= 0) res.rkapYear = cellNum('RKAP', curYearCol);
  if (totalAllCol >= 0) res.actualToDate = cellNum('TOTAL_INVESTASI_AKTUAL', totalAllCol);

  // Override kontrak / FS dengan nilai multi-currency (contract_fx / fs_fx) bila ada
  try {
    const snap = fx.snapshot ? fx.snapshot() : {};
    const cf = snap.contracts && snap.contracts[pid];
    if (cf && (cf.usd || cf.cny || cf.cnh)) {
      const latestR = fx.rateFor ? fx.rateFor('') : null;
      if (latestR) {
        res.contract = (cf.idr || 0) + (cf.usd || 0) * (latestR.usd || 0) + (cf.cny || 0) * (latestR.cny || 0) + (cf.cnh || 0) * (latestR.cnh || latestR.cny || 0);
        const parts = [];
        if (cf.usd) parts.push('USD ' + (cf.usd >= 1e6 ? (cf.usd / 1e6).toFixed(2) + ' jt' : cf.usd));
        if (cf.cny) parts.push('CNY ' + (cf.cny >= 1e6 ? (cf.cny / 1e6).toFixed(2) + ' jt' : cf.cny));
        if (cf.cnh) parts.push('CNH ' + (cf.cnh >= 1e6 ? (cf.cnh / 1e6).toFixed(2) + ' jt' : cf.cnh));
        if (cf.idr) parts.push('Rp ' + (cf.idr >= 1e9 ? (cf.idr / 1e9).toFixed(2) + ' M' : (cf.idr / 1e6).toFixed(1) + ' jt'));
        res.contractNote = parts.join(' + ') + (latestR.date ? ' · kurs ' + latestR.date : '');
      }
    }
    const ff = snap.fs && snap.fs[pid];
    if (ff && ff.items) {
      const sum = ['plant', 'idc', 'pm', 'other'].reduce((s, k) => s + ((ff.items[k] && ff.items[k].total) || 0), 0);
      if (sum > 0) res.fsTotal = sum;
    }
  } catch (e) {}

  // Kumpulkan milestone bulanan non-kosong
  const rMs = rowIdx('MILESTONE_FISIK_MONTHLY');
  const rSt = rowIdx('PROGRESS_MILESTONE_MONTHLY');
  if (rMs >= 0) {
    for (let c = iVal + 1; c < M.headers.length; c++) {
      const m = String(M.display[rMs][c] || M.values[rMs][c] || '').trim();
      if (!m || m === '-' || m === '0') continue;
      const st = rSt >= 0 ? String(M.display[rSt][c] || M.values[rSt][c] || '').trim() : '';
      res.milestones.push({ bulan: M.headers[c] || '', milestone: m, status: st === '-' ? '' : st });
    }
  }

  // Rencana kumulatif bulanan per cut-off (PLAN_MONTHLY_PROGRESS, pecahan 0..1 atau %)
  const rPl = rowIdx('PLAN_MONTHLY_PROGRESS');
  const rAc = rowIdx('AKTUAL_MONTHLY_PROGRESS');
  const pctOf = (r, c) => {
    if (r < 0) return null;
    const v = numVal(M.values[r][c], M.display[r][c]);
    if (v === null) return null;
    return Number((Math.abs(v) > 1.5 ? v : v * 100).toFixed(4));
  };
  for (let c = 0; c < M.headers.length; c++) {
    const mh = parseMonthHead(M.headers[c]);
    if (!mh) continue;
    const plan = pctOf(rPl, c);
    const ms = rMs >= 0 ? String(M.display[rMs][c] || M.values[rMs][c] || '').trim() : '';
    const milestone = ms && ms !== '-' && ms !== '0' ? ms : '';
    if (plan === null && !milestone) continue;
    res.monthly.push({ key: mh.key, label: mh.label, cum: plan, milestone });
    const act = pctOf(rAc, c);
    const st = rSt >= 0 ? String(M.display[rSt][c] || M.values[rSt][c] || '').trim() : '';
    res.monthlyActual.push({ key: mh.key, cum: act, status: st === '-' ? '' : st });
  }
  res.monthly.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
  return res;
}

const MONTH_LABEL_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

/** Judul kolom bulan DATA BULANAN ("January 2026", "Jan-26", "Nov 2026") → { key:'2026-01', label:'Jan 2026' } */
function parseMonthHead(h) {
  const m = String(h == null ? '' : h).trim().match(/^([A-Za-z]+)[\s\-\/']+(\d{2}|\d{4})$/);
  if (!m) return null;
  const mon = MONTHS_ID[m[1].slice(0, 3).toUpperCase()];
  if (mon === undefined) return null;
  let y = Number(m[2]);
  if (y < 100) y += 2000;
  return { key: `${y}-${String(mon + 1).padStart(2, '0')}`, label: `${MONTH_LABEL_ID[mon]} ${y}` };
}

/** Jadwal bayar bulanan dari rencana kumulatif × nilai kontrak; potongan UM & PPh dari Data Kontrak. */
function buildTerminFromDashboard(profile, kontrak) {
  const rows = (profile.monthly || []).filter((m) => m.cum !== null);
  if (!rows.length) return [];
  const nilaiK = Number(profile.contract) || 0;
  const um = numVal(kontrak && kontrak.um_pct);
  const pph = numVal(kontrak && kontrak.pph_pct);
  let prev = 0;
  return rows.map((m, i) => {
    const pct = Number(Math.max(0, m.cum - prev).toFixed(4));
    prev = Math.max(prev, m.cum);
    const nilai = nilaiK ? nilaiK * pct / 100 : null;
    const umPot = nilai !== null && um !== null ? nilai * um / 100 : null;
    const pphV = nilai !== null && pph !== null ? nilai * pph / 100 : null;
    return {
      id: null, no: i + 1, bulan: m.label, key: m.key, pct_cum: m.cum, pct,
      nilai, um_potong: umPot, pph: pphV,
      bersih: nilai !== null ? nilai - (umPot || 0) - (pphV || 0) : null,
      milestone: m.milestone || '', catatan: '',
    };
  });
}

/** Bagian rencana dari ringkasan CPM: tanpa status aktual per aktivitas. */
function cpmPlan(c) {
  const strip = (x) => ({ kode: x.kode, nama: x.nama, tipe: x.tipe, dur: x.dur, rencMulai: x.rencMulai, rencSelesai: x.rencSelesai, tf: x.tf, wbs1: x.wbs1, wbs2: x.wbs2 });
  return {
    rev: c.rev, floatSrc: c.floatSrc, actCount: c.actCount, wbsCount: c.wbsCount, linkCount: c.linkCount, noPred: c.noPred, noSucc: c.noSucc,
    start: c.start, finish: c.finish, calcFinish: c.calcFinish, critical: c.critical, negFloat: c.negFloat,
    cycles: c.cycles, badLinks: c.badLinks, critPct: c.critPct,
    chain: c.chain.map(strip), chainTotal: c.chainTotal, groups: c.groups,
    near: c.near.map(strip), nearTotal: c.nearTotal, nearDays: c.nearDays,
    cp: c.cp ? Object.assign({}, c.cp, { segs: c.cp.segs.map((g) => Object.assign({}, g, { now: undefined })) }) : null,
  };
}
/** Bagian pantau: aktivitas kritis yang terlambat menurut status file XML terbaru. */
function cpmMonitor(c) {
  const st = (c.rev && (c.rev.statusDate || c.rev.dataDate)) || '';
  const late = c.chain.filter((x) => !x.aktSelesai && ((x.rencSelesai && st && x.rencSelesai < st) || (!x.aktMulai && x.rencMulai && st && x.rencMulai < st)))
    .map((x) => ({ kode: x.kode, nama: x.nama, rencMulai: x.rencMulai, rencSelesai: x.rencSelesai, aktMulai: x.aktMulai, persen: x.persen, tf: x.tf }));
  return { cp: c.cp ? { src: c.cp.src, baseRev: c.cp.baseRev, finish: c.cp.finish, segs: c.cp.segs.map((g) => ({ code: g.code, nm: g.nm, ms: g.ms, n: g.n, s: g.s, f: g.f, now: g.now })) } : null, rev: c.rev, statusDate: st, done: c.done, running: c.running, notStarted: c.notStarted, finish: c.finish, calcFinish: c.calcFinish, critical: c.critical, early: c.early, late: late.slice(0, 40), lateTotal: late.length };
}

/** Pisahkan data dashboard: `plan` (boleh tampil di dokumen PEP) dan `monitor` (aktual, hanya Lapis 3 setelah disahkan). */
function splitLive(live) {
  const w = live.weekly || {};
  const p = live.profile || {};
  const fieldsPlan = {};
  Object.keys(w.fields || {}).forEach((k) => { fieldsPlan[k] = { bobot: w.fields[k].bobot }; });
  const plan = Object.assign({}, live, {
    profile: Object.assign({}, p, {
      actualToDate: null, finishActual: '', closeDate: '', stage: '', bastUrl: '',
      monthlyActual: [],
      milestones: (p.milestones || []).map((m) => ({ bulan: m.bulan, milestone: m.milestone })),
    }),
    weekly: {
      planEndWeek: w.planEndWeek || 0,
      bobot: w.bobot || {},
      fields: fieldsPlan,
      history: (w.history || []).filter((h) => h.plan !== null).map((h) => ({ week: h.week, plan: h.plan })),
    },
    ms: Object.assign({}, live.ms, { cpm: live.ms && live.ms.cpm ? cpmPlan(live.ms.cpm) : null }),
    eng: Object.assign({}, live.eng, { waiting: null }),
    epc: Object.assign({}, live.epc, { shipCount: null, punchTotal: null, punchAOpen: null }),
    docs: Object.assign({}, live.docs, {
      bonds: (live.docs.bonds || []).map((b) => Object.assign({}, b, { daysLeft: null, status: '' })),
      expiringBonds: [], hasPho: null, hasFho: null, hasAsbuilt: null,
    }),
    momOpenActions: null, openIssues: [], ktrHse: null,
  });
  const monitor = {
    weekly: {
      latestWeek: w.latestWeek || 0, plan: w.plan, actual: w.actual, deviation: w.deviation,
      history: w.history || [], fields: w.fields || {}, concerns: w.concerns || [], highlights: w.highlights || [], k3: w.k3 || {},
    },
    monthlyActual: p.monthlyActual || [],
    milestones: p.milestones || [],
    actualToDate: p.actualToDate, finishActual: p.finishActual, stage: p.stage, bastUrl: p.bastUrl,
    eng: { waiting: live.eng.waiting },
    ms: live.ms && live.ms.cpm ? cpmMonitor(live.ms.cpm) : null,
    epc: { shipCount: live.epc.shipCount, punchTotal: live.epc.punchTotal, punchAOpen: live.epc.punchAOpen },
    docs: { bonds: live.docs.bonds || [], expiringBonds: live.docs.expiringBonds || [], hasPho: live.docs.hasPho, hasFho: live.docs.hasFho, hasAsbuilt: live.docs.hasAsbuilt },
    momOpenActions: live.momOpenActions, openIssues: live.openIssues || [], ktrHse: live.ktrHse,
  };
  return { plan, monitor };
}

function readWeeklySummary(book, pid) {
  const out = {
    latestWeek: 0, planEndWeek: 0, plan: null, actual: null, deviation: null,
    history: [],
    fields: {},
    bobot: { E: null, P: null, C: null, COM: null },
    concerns: [],
    highlights: [],
    k3: { manhour: null, fatality: null, safetyTalk: null, smwt: null, hsePlan: null, hseAktual: null },
  };
  const W = readLongSheet(book, 'DATA MINGGUAN PROYEK');
  if (!W || !W.projects[pid]) return out;
  const items = W.projects[pid].items;

  const weekCols = [];
  for (let c = 0; c < W.headNorm.length; c++) {
    const m = W.headNorm[c].match(/^WEEK_(\d+)$/);
    if (m) weekCols.push({ w: Number(m[1]), c });
  }
  weekCols.sort((a, b) => a.w - b.w);
  const colOfW = new Map(weekCols.map((x) => [x.w, x.c]));

  const pctAt = (itemKey, w) => {
    const r = items[normKey(itemKey)];
    const c = colOfW.get(w);
    if (r === undefined || c === undefined) return null;
    const v = W.values[r][c];
    const shown = String(W.display[r][c] || '').trim();
    if (v === '' || v === null || v === undefined || shown === '' || shown === '-') return null;
    if (shown.indexOf('%') >= 0) {
      if (typeof v === 'number' && Number.isFinite(v)) return v * 100;
      const n = Number(shown.replace(/[%\s]/g, '').replace(/,/g, ''));
      if (Number.isFinite(n)) return n;
    }
    const n = numVal(v, shown);
    if (n === null) return null;
    return Math.abs(n) <= 1.000001 ? n * 100 : n;
  };

  const numAt = (itemKey, w) => {
    const r = items[normKey(itemKey)];
    const c = colOfW.get(w);
    if (r === undefined || c === undefined) return null;
    return numVal(W.values[r][c], W.display[r][c]);
  };

  const txtAt = (itemKey, w) => {
    const r = items[normKey(itemKey)];
    const c = colOfW.get(w);
    if (r === undefined || c === undefined) return '';
    const d = String(W.display[r][c] || '').trim();
    return (!d || d === '-') ? '' : d;
  };

  const lastFilled = (itemKey) => {
    let last = 0;
    for (const x of weekCols) {
      if (x.w > 0 && pctAt(itemKey, x.w) !== null) last = x.w;
    }
    return last;
  };

  const lastFilledAny = (itemKey) => {
    const r = items[normKey(itemKey)];
    if (r === undefined) return { w: 0, v: null };
    for (let i = weekCols.length - 1; i >= 0; i--) {
      const x = weekCols[i];
      const n = numVal(W.values[r][x.c], W.display[r][x.c]);
      if (n !== null) return { w: x.w, v: n };
    }
    return { w: 0, v: null };
  };

  out.latestWeek = lastFilled('KOMULATIF_REALISASI');
  out.planEndWeek = lastFilled('KOMULATIF_PLAN');
  if (out.latestWeek > 0) {
    out.actual = Number(pctAt('KOMULATIF_REALISASI', out.latestWeek).toFixed(2));
    const p = pctAt('KOMULATIF_PLAN', out.latestWeek);
    if (p !== null) {
      out.plan = Number(p.toFixed(2));
      out.deviation = Number((out.actual - out.plan).toFixed(2));
    }
  }

  // Kurva S Mingguan (W1..maxWeek)
  const maxH = Math.max(out.latestWeek, out.planEndWeek);
  for (let w = 1; w <= maxH; w++) {
    const pl = w <= out.planEndWeek ? pctAt('KOMULATIF_PLAN', w) : null;
    const ac = w <= out.latestWeek ? pctAt('KOMULATIF_REALISASI', w) : null;
    if (pl !== null || ac !== null) {
      out.history.push({
        week: w,
        plan: pl !== null ? Number(pl.toFixed(2)) : null,
        actual: ac !== null ? Number(ac.toFixed(2)) : null,
      });
    }
  }

  // Bobot & realisasi 4 bidang EPCC
  const FLD = [['E', 'ENGINEERING'], ['P', 'PROCUREMENT'], ['C', 'CONSTRUCTION'], ['COM', 'COMMISSIONING']];
  FLD.forEach(([shortK, f]) => {
    let bw = null;
    for (let i = weekCols.length - 1; i >= 0; i--) {
      const v = pctAt('BOBOT_' + f, weekCols[i].w);
      if (v !== null && v > 0) { bw = Number(v.toFixed(2)); break; }
    }
    out.bobot[shortK] = bw;
    const wRef = out.latestWeek || out.planEndWeek;
    const pl = wRef ? pctAt(f + '_KOMULATIF_PLAN', wRef) : null;
    const ac = out.latestWeek ? pctAt(f + '_KOMULATIF_REALISASI', out.latestWeek) : null;
    out.fields[shortK] = {
      bobot: bw,
      plan: pl !== null ? Number(pl.toFixed(2)) : null,
      actual: ac !== null ? Number(ac.toFixed(2)) : null,
    };

    if (out.latestWeek) {
      const cText = txtAt('CONCERN_' + f, out.latestWeek) || txtAt(f + '_CONCERN', out.latestWeek);
      const mText = txtAt('MITIGASI_' + f, out.latestWeek) || txtAt(f + '_MITIGASI', out.latestWeek);
      if (cText) out.concerns.push({ field: f, concern: cText, mitigation: mText });
    }
  });

  if (out.latestWeek) {
    const hl = txtAt('HIGHLIGHT', out.latestWeek) || txtAt('HIGHLIGHT_KEGIATAN', out.latestWeek);
    if (hl) out.highlights = hl.split(/\r?\n/).map((s) => s.trim()).filter(Boolean).slice(0, 8);
  }

  out.k3 = {
    manhour: lastFilledAny('KOMULATIF_MANHOUR').v,
    fatality: lastFilledAny('FATALITY_KOMULATIF').v,
    safetyTalk: lastFilledAny('SAFETY_TALK_KOMULATIF').v,
    smwt: lastFilledAny('SMWT_KOMULATIF').v,
    hsePlan: lastFilledAny('KOMULATIF_HSE_PLAN').v,
    hseAktual: lastFilledAny('KOMULATIF_HSE_AKTUAL').v,
  };
  return out;
}

async function readDashboardLive(pid) {
  const book = store.book();
  const profile = readMonthlyProfile(book, pid);
  const weekly = readWeeklySummary(book, pid);

  // Master Schedule CPM (Bab 1, 2)
  const msRevs = sheetRows(book, 'MS_REVISI').filter((r) => normKey(r.PROYEK_ID) === pid && normKey(r.STATUS) === 'AKTIF');
  const activeMsRev = msRevs.sort((a, b) => Number(b.REVISI || 0) - Number(a.REVISI || 0))[0] || null;
  const msRevNo = activeMsRev ? Number(activeMsRev.REVISI || 0) : null;
  const msWbs = msRevNo !== null ? sheetRows(book, 'MS_WBS').filter((r) => normKey(r.PROYEK_ID) === pid && Number(r.REVISI || 0) === msRevNo) : [];
  const msActs = msRevNo !== null ? sheetRows(book, 'MS_AKTIVITAS').filter((r) => normKey(r.PROYEK_ID) === pid && Number(r.REVISI || 0) === msRevNo) : [];
  // Lintasan kritis: kode CPM yang sama persis dengan halaman Master Schedule (src/lib/cpm.js)
  let msCpm = null;
  let cpBaseSnap = null;
  if (msRevNo !== null) { try { cpBaseSnap = await require('./cp-baseline').ensure(pid); } catch (e) { cpBaseSnap = null; } }
  try { msCpm = msRevNo !== null ? cpm.summarize(book, pid, { cpBase: cpBaseSnap }) : null; } catch (e) { console.warn(JSON.stringify({ ev: 'pep_cpm_fail', pid, msg: e.message })); msCpm = null; }
  const msCritical = msCpm ? msCpm.critical : 0;

  // Engineering (Bab 1, 6, 9)
  const engBase = sheetRows(book, 'ENG_BASELINE').filter((r) => normKey(r.PROYEK_ID) === pid);
  const engReal = sheetRows(book, 'ENG_REALISASI').filter((r) => normKey(r.PROYEK_ID) === pid);
  const engNoWbs = engBase.filter((r) => !String(r.PAKET_WBS || '').trim()).length;
  const engWait = engReal.filter((r) => /MENUNGGU|WAIT|REVIEW/i.test(String(r.IFR_KODE || '') + ' ' + String(r.IFA_KODE || ''))).length;
  const engQaDocs = engBase.filter((r) => /ITP|PHDS|PROSEDUR|APPROVAL MATERIAL/i.test(String(r.JENIS_DOKUMEN || '') + ' ' + String(r.NAMA_DOKUMEN || ''))).length;

  // EPCC (Bab 1, 8, 9)
  const epcItems = sheetRows(book, 'EPC_ITEM').filter((r) => normKey(r.PROYEK_ID) === pid);
  const epcNoWbs = epcItems.filter((r) => !String(r.GRUP_KODE || r.KODE || '').trim()).length;
  const procItems = epcItems.filter((r) => normKey(r.BIDANG) === 'PROC');
  const consItems = epcItems.filter((r) => normKey(r.BIDANG) === 'CONS');
  const comItems = epcItems.filter((r) => normKey(r.BIDANG) === 'COM');
  const procVendors = [];
  const seenVendor = new Set();
  procItems.forEach((it) => {
    try {
      const j = it.JADWAL_JSON ? JSON.parse(String(it.JADWAL_JSON)) : null;
      if (j && j.vendor && !seenVendor.has(j.vendor)) {
        seenVendor.add(j.vendor);
        procVendors.push({ item: String(it.URAIAN || it.KODE || ''), vendor: String(j.vendor), negara: String(j.negara || '') });
      }
    } catch (e) {}
  });
  const epcShips = sheetRows(book, 'EPC_PENGIRIMAN').filter((r) => normKey(r.PROYEK_ID) === pid);
  const epcPunch = sheetRows(book, 'EPC_PUNCH').filter((r) => normKey(r.PROYEK_ID) === pid);
  const punchAOpen = epcPunch.filter((r) => normKey(r.KATEGORI) === 'A' && normKey(r.STATUS) !== 'CLOSED').length;

  // Document Control (Bab 3, 12, 13, 15)
  const docReg = sheetRows(book, 'DOC_REGISTER').filter((r) => normKey(r.PROYEK_ID) === pid && r.ID && r.AKTIF !== false && normKey(r.AKTIF) !== 'FALSE');
  const kontrakDocs = docReg.filter((r) => normKey(r.KATEGORI) === 'KONTRAK').map((r) => ({
    id: String(r.ID || ''), judul: String(r.JUDUL || ''), nomor: String(r.NOMOR || ''),
    url: String(r.URL || ''), fileId: String(r.FILE_ID || ''),
  }));
  const now = Date.now();
  const bonds = docReg.filter((r) => ['JAMINAN', 'ASURANSI'].includes(normKey(r.KATEGORI))).map((r) => {
    const expStr = parseDateVal(r.BERLAKU_SAMPAI, r.__D_BERLAKU_SAMPAI);
    const exp = expStr ? new Date(expStr) : null;
    const daysLeft = exp && !Number.isNaN(exp.getTime()) ? Math.ceil((exp.getTime() - now) / 86400000) : null;
    return {
      id: String(r.ID || ''), kat: normKey(r.KATEGORI), sub: String(r.SUB || ''), judul: String(r.JUDUL || ''),
      nilai: numVal(r.NILAI, r.__D_NILAI), berlakuSampai: expStr,
      status: String(r.STATUS || ''), daysLeft,
    };
  });
  const expiringBonds = bonds.filter((b) => b.daysLeft !== null && b.daysLeft <= 30 && b.daysLeft >= -30);
  const hasPho = docReg.some((r) => normKey(r.KATEGORI) === 'BA_PA');
  const hasFho = docReg.some((r) => normKey(r.KATEGORI) === 'BA_PAK');
  const hasAsbuilt = docReg.some((r) => normKey(r.KATEGORI) === 'ASBUILT');

  // Addendum (Bab 14)
  const addenda = sheetRows(book, 'RIWAYAT ADDENDUM')
    .filter((r) => normKey(r.PROYEK_ID) === pid)
    .map((r) => ({
      no: r.NO_ADDENDUM || '',
      docNo: String(r.NOMOR_DOKUMEN || ''),
      date: parseDateVal(r.TANGGAL_ADDENDUM, r.__D_TANGGAL_ADDENDUM),
      type: String(r.JENIS || ''),
      reason: String(r.ALASAN || ''),
      delta: numVal(r.SELISIH_NILAI, r.__D_SELISIH_NILAI),
    }));

  // Postgres tables (read-only)
  let docTextStats = { total: 0, indexed: 0, docs: [] };
  let ktrHse = null;
  let momOpenActions = 0;
  let openIssues = [];
  let teamUsers = [];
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
  } catch (e) {}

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

  try {
    const isq = await db.query(
      `select id, category, severity, title, status, pic, due_date
       from pres_issues where upper(project_id) = $1 and status <> 'SELESAI' order by id desc limit 10`,
      [pid]
    );
    openIssues = isq.rows;
  } catch (e) {}

  try {
    const uq = await db.query(
      `select username, full_name, role, legacy_role, team, project_ids
       from users where status = 'aktif' order by full_name`
    );
    teamUsers = uq.rows.filter((u) => {
      const ids = Array.isArray(u.project_ids) ? u.project_ids.map(normKey) : [];
      return u.role !== 'viewer' && (ids.includes(pid) || (u.role === 'input' && ids.includes('*')));
    }).map((u) => ({
      name: u.full_name || u.username,
      role: u.role === 'admin' ? 'ADMIN' : (u.legacy_role || u.role).toUpperCase(),
      team: u.team || '',
    }));
  } catch (e) {}

  const grp = groups.get(pid) || { type: 'pengembangan', parent: null };

  return {
    profile, weekly, grp,
    ms: { revNo: msRevNo, wbsCount: msWbs.length, actCount: msActs.length, criticalCount: msCritical, file: activeMsRev ? String(activeMsRev.NAMA_FILE || '') : '', cpm: msCpm },
    eng: { totalDocs: engBase.length, noWbs: engNoWbs, waiting: engWait, qaDocs: engQaDocs },
    epc: { totalItems: epcItems.length, noWbs: epcNoWbs, procCount: procItems.length, consCount: consItems.length, comCount: comItems.length, procVendors: procVendors.slice(0, 15), shipCount: epcShips.length, punchTotal: epcPunch.length, punchAOpen },
    docs: { total: docReg.length, kontrakDocs, bonds, expiringBonds, hasPho, hasFho, hasAsbuilt },
    addenda,
    addendaCount: Math.max(addenda.length, profile.addendumCount || 0),
    docTextStats, ktrHse, momOpenActions, openIssues, teamUsers,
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

  const docMap = new Map(docsQ.rows.map((r) => [normKey(r.project_id), r]));
  const babMap = new Map(babQ.rows.map((r) => [`${normKey(r.project_id)}:${r.rev}`, r.lengkap_cnt]));

  return all.map((p) => {
    const pid = normKey(p.id);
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

/**
 * Pemeriksaan otomatis per bab.
 * kind 'rencana' = kelengkapan/konsistensi draf (selalu tampil);
 * kind 'pantau'  = aktual vs rencana (hanya bila PEP DISAHKAN → `monitor` terisi).
 */
function buildChecks(live, monitor, kontrak, termin, bobot, registers, terminSource) {
  const checks = {};
  const add = (bab, level, text, kind) => { (checks[bab] = checks[bab] || []).push({ level, text, kind: kind || 'rencana' }); };
  const prof = live.profile || {};

  // Bab 1: WBS
  const missWbs = (live.eng.noWbs || 0) + (live.epc.noWbs || 0);
  if (missWbs > 0) add(1, 'warn', `${missWbs} item baseline Engineering/EPCC belum memiliki kode WBS/grup.`);
  else if (live.epc.totalItems + live.eng.totalDocs + live.ms.wbsCount > 0) add(1, 'ok', `Baseline WBS aktif (${live.epc.totalItems} item EPCC · ${live.eng.totalDocs} dok ENG · ${live.ms.wbsCount} node WBS Master Schedule).`);
  else add(1, 'warn', 'Baseline EPCC / Engineering / Master Schedule proyek ini belum diunggah.');

  // Bab 2: Jadwal (rencana)
  if (!prof.startDate || !prof.finishDate) add(2, 'warn', 'Tanggal mulai / target selesai efektif belum diisi di Tambah/Edit Proyek.');
  const mPlan = (prof.monthly || []).filter((m) => m.cum !== null);
  if (!mPlan.length) {
    add(2, 'warn', 'Rencana kumulatif bulanan belum diisi. Lengkapi di Tambah/Edit Proyek → Rencana bulanan.');
  } else {
    const last = mPlan[mPlan.length - 1];
    const turun = mPlan.some((m, i) => i > 0 && m.cum < mPlan[i - 1].cum - 0.001);
    if (turun) add(2, 'bad', 'Rencana kumulatif bulanan ada yang turun dari bulan sebelumnya. Periksa isian Rencana bulanan.');
    if (last.cum < 99.95) add(2, 'warn', `Rencana kumulatif bulanan berakhir di ${last.cum.toFixed(2)}% (${last.label}), belum 100%.`);
    else add(2, 'ok', `Rencana bulanan ${mPlan.length} cut-off (${mPlan[0].label} – ${last.label}), kumulatif akhir 100%.`);
  }
  const msCount = (prof.monthly || []).filter((m) => m.milestone).length;
  if (!msCount) add(2, 'warn', 'Milestone fisik bulanan belum diisi.');
  const cp = live.ms && live.ms.cpm;
  if (!live.ms.actCount || !cp) add(2, 'warn', 'Master Schedule (XML P6/MSP) belum diimpor; jalur kritis belum tersedia.');
  else {
    add(2, 'ok', `Jadwal CPM Rev ${cp.rev.no}${cp.rev.file ? ' (' + cp.rev.file + ')' : ''}: ${cp.actCount} aktivitas, ${cp.critical} di lintasan kritis, selesai hitung ulang CPM ${cp.calcFinish}.`);
    if (prof.finishDate && cp.finish && cp.finish > prof.finishDate) {
      const hari = Math.round((Date.parse(cp.finish) - Date.parse(prof.finishDate)) / 864e5);
      add(2, 'bad', `Selesai menurut jadwal XML (${cp.finish}) melewati target selesai kontrak (${prof.finishDate}) ${hari} hari.`);
    }
    if (cp.cycles > 0 || cp.badLinks > 0) add(2, 'warn', `Jaringan jadwal bermasalah: ${cp.cycles} aktivitas dalam siklus, ${cp.badLinks} hubungan rusak. Perbaiki di file XML / Master Schedule.`);
    if (cp.critPct > 30) add(2, 'warn', `${cp.critPct}% aktivitas belum selesai berada di lintasan kritis; kemungkinan relasi predecessor di file XML belum lengkap (${cp.noSucc} aktivitas tanpa successor).`);
  }
  if (monitor && monitor.ms && cp && monitor.ms.rev && cp.rev && monitor.ms.rev.no !== cp.rev.no) {
    const geser = monitor.ms.calcFinish && cp.calcFinish ? Math.round((Date.parse(monitor.ms.calcFinish) - Date.parse(cp.calcFinish)) / 864e5) : 0;
    add(2, geser > 0 ? 'bad' : 'warn', `XML Master Schedule baru (Rev ${monitor.ms.rev.no}) diimpor setelah PEP disahkan (Rev ${cp.rev.no})${geser ? '; selesai CPM bergeser ' + (geser > 0 ? '+' : '') + geser + ' hari' : ''}. Pertimbangkan revisi PEP.`, 'pantau');
  }
  if (monitor && monitor.ms && prof.finishDate && monitor.ms.calcFinish > prof.finishDate) {
    add(2, 'bad', `Hitung ulang CPM (status ${monitor.ms.statusDate}) memperkirakan selesai ${monitor.ms.calcFinish}, melewati target kontrak ${prof.finishDate}.`, 'pantau');
  }
  if (monitor && monitor.ms && monitor.ms.lateTotal > 0) add(2, 'warn', `${monitor.ms.lateTotal} aktivitas lintasan kritis terlambat terhadap jadwal rencana (status ${monitor.ms.statusDate}).`, 'pantau');
  if (monitor && monitor.weekly.latestWeek > 0 && monitor.weekly.plan !== null && monitor.weekly.actual !== null) {
    const mw = monitor.weekly, dev = mw.deviation;
    if (dev !== null && dev < -2) add(2, 'bad', `Progres aktual W${mw.latestWeek} (${mw.actual.toFixed(2)}%) tertinggal ${Math.abs(dev).toFixed(2)} poin dari rencana (${mw.plan.toFixed(2)}%).`, 'pantau');
    else add(2, 'ok', `Progres aktual W${mw.latestWeek}: ${mw.actual.toFixed(2)}% vs rencana ${mw.plan.toFixed(2)}% (deviasi ${dev >= 0 ? '+' : ''}${(dev || 0).toFixed(2)}%).`, 'pantau');
  }

  // Bab 3: Biaya, jadwal bayar, jaminan
  if (!prof.contract) add(3, 'warn', 'Nilai kontrak belum diisi di Tambah/Edit Proyek.');
  if (numVal(kontrak.um_pct) === null || numVal(kontrak.pph_pct) === null) add(3, 'warn', 'Persentase Uang Muka / PPh belum diisi di Data Kontrak; potongan jadwal bayar belum dihitung.');
  if (termin.length && prof.contract) {
    const tot = termin.reduce((a, r) => a + (Number(r.nilai) || 0), 0);
    const selisih = Math.abs(tot - prof.contract) / prof.contract * 100;
    if (selisih > 0.5) add(3, 'warn', `Total jadwal bayar (${(tot / 1e9).toFixed(2)} M) berbeda ${selisih.toFixed(1)}% dari nilai kontrak (${(prof.contract / 1e9).toFixed(2)} M).`);
    else add(3, 'ok', `Jadwal bayar ${termin.length} bulan, total sama dengan nilai kontrak (${terminSource === 'IMPOR' ? 'versi kontrak terimpor' : 'dari rencana bulanan'}).`);
  } else if (!termin.length) add(3, 'warn', 'Jadwal bayar bulanan belum tersedia (isi rencana bulanan dan nilai kontrak).');
  if (live.docs.bonds.length) add(3, 'ok', `${live.docs.bonds.length} jaminan/asuransi tercatat di Document Control.`);
  else add(3, 'warn', 'Belum ada catatan Jaminan atau Polis Asuransi di Document Control.');
  if (monitor && monitor.docs.expiringBonds.length) add(3, 'bad', `${monitor.docs.expiringBonds.length} jaminan/polis asuransi berakhir dalam ≤ 30 hari.`, 'pantau');

  // Bab 4: Bobot kontrak vs dashboard
  const kBobot = { E: 0, P: 0, C: 0, COM: 0 };
  bobot.forEach((b) => { if (kBobot[b.bidang] !== undefined) kBobot[b.bidang] += Number(b.bobot || 0); });
  if (!bobot.length) {
    add(4, 'warn', 'Bobot 4 bidang EPCC belum tersedia di dashboard maupun Lampiran Q.');
  } else {
    const isAutoSynced = bobot.every((b) => b.sumber === 'Dashboard');
    const diffs = [];
    [['E', 'Engineering'], ['P', 'Procurement'], ['C', 'Construction'], ['COM', 'Commissioning']].forEach(([k, lbl]) => {
      const dVal = live.weekly.bobot[k];
      const kVal = Number(kBobot[k].toFixed(2));
      if (dVal !== null && dVal !== undefined && Math.abs(dVal - kVal) > 0.25) diffs.push(`${lbl}: kontrak ${kVal}% vs dashboard ${dVal}%`);
    });
    if (diffs.length) add(4, 'warn', `Selisih bobot kontrak vs dashboard: ${diffs.join('; ')}.`);
    else add(4, 'ok', isAutoSynced ? 'Bobot 4 bidang kontrak diselaraskan otomatis dengan bobot di dashboard.' : 'Bobot 4 bidang kontrak sesuai dengan bobot di dashboard.');
  }

  // Bab 5: Tim Pelaksana
  const org = kontrak.org || {};
  const ownerOrg = org.owner || {};
  const ownPmName = String((ownerOrg.pm && ownerOrg.pm.nama) || '').trim();
  const ownMgrs = (Array.isArray(ownerOrg.managers) ? ownerOrg.managers : []).filter((m) => String(m.nama || '').trim());
  const ctrOrg = org.contractor || {};
  const ctrPmName = String((ctrOrg.pm && ctrOrg.pm.nama) || '').trim();
  const ctrMgrs = (Array.isArray(ctrOrg.managers) ? ctrOrg.managers : []).filter((m) => String(m.nama || '').trim());
  if (ownPmName && ownMgrs.length > 0) {
    const ktrInfo = prof.contractor
      ? ` · Kontraktor: ${prof.contractor}` + (ctrPmName ? ` (PM: ${ctrPmName}, ${ctrMgrs.length} Manager)` : '')
      : (ctrPmName ? ` · PM Kontraktor: ${ctrPmName} (${ctrMgrs.length} Manager)` : '');
    add(5, 'ok', `Struktur Tim Pemilik lengkap: PM Proyek ${ownPmName} dengan ${ownMgrs.length} Manager${ktrInfo}.`);
  } else {
    const missing = [];
    if (!ownPmName) missing.push('PM Proyek (Pemilik)');
    if (!ownMgrs.length) missing.push('minimal 1 Manager di bawah PM Proyek');
    add(5, 'warn', `Struktur organisasi proyek belum lengkap: isi ${missing.join(' & ')} pada Bab 05.`);
  }

  // Bab 6: Review Dokumen
  add(6, 'ok', `SLA review dokumen: ${kontrak.review_days || 7} hari + notifikasi ${kontrak.review_notif_days || 3} hari.`);
  if (monitor) {
    if (monitor.eng.waiting > 0) add(6, 'warn', `${monitor.eng.waiting} dokumen Engineering sedang menunggu review.`, 'pantau');
    else add(6, 'ok', 'Tidak ada antrean review dokumen Engineering yang tertunda.', 'pantau');
  }

  // Bab 7: Risk Register
  const risks = registers.filter((r) => r.jenis === 'RISIKO');
  if (!risks.length) add(7, 'bad', 'Risk Register formal (Matriks 5×5) belum diisi.');
  else add(7, 'ok', `${risks.length} risiko proyek tercatat di Risk Register.`);
  if (monitor && (monitor.openIssues.length || monitor.weekly.concerns.length)) {
    add(7, 'warn', `${monitor.openIssues.length} isu manajemen terbuka & ${monitor.weekly.concerns.length} concern mingguan.`, 'pantau');
  }

  // Bab 9: Mutu & Punch List
  if (!live.eng.qaDocs) add(9, 'warn', 'Belum ada dokumen mutu (ITP/PHDS/prosedur) di baseline Engineering.');
  else add(9, 'ok', `${live.eng.qaDocs} dokumen mutu (ITP/PHDS/prosedur) direncanakan di baseline Engineering.`);
  if (monitor) {
    if (monitor.epc.punchAOpen > 0) add(9, 'bad', `${monitor.epc.punchAOpen} Punch List Kategori A masih terbuka (wajib CLOSED sebelum MC).`, 'pantau');
    else add(9, 'ok', 'Tidak ada Punch List Kategori A yang terbuka.', 'pantau');
  }

  // Bab 10: K3 & HSE Plan
  const k3Regs = registers.filter((r) => r.jenis === 'K3');
  const hasHsePlan = !!(kontrak.hse_plan_title || kontrak.hse_plan_url || k3Regs.length);
  if (!hasHsePlan) add(10, 'warn', 'Acuan Dokumen HSE Plan awal proyek & checklist Lampiran O belum diisi.');
  else add(10, 'ok', `Acuan HSE Plan aktif (${k3Regs.length} item kepatuhan K3L tercatat).`);

  // Bab 12: Pelaporan & MoM
  add(12, 'ok', `Batas laporan bulanan tanggal ${kontrak.monthly_report_day || 5}; MoM terbit ≤ ${kontrak.mom_days || 3} hari kerja.`);
  if (monitor) {
    if (monitor.momOpenActions > 0) add(12, 'warn', `${monitor.momOpenActions} tindak lanjut MoM masih terbuka di Document Control.`, 'pantau');
    else add(12, 'ok', 'Tidak ada tindak lanjut MoM yang tertunggak.', 'pantau');
  }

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
  const pid = normKey(projectId);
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

  let activeDoc = null;
  if (reqRev !== undefined && reqRev !== '' && reqRev !== null) {
    activeDoc = allRevs.find((r) => r.rev === Number(reqRev));
  }
  if (!activeDoc) {
    activeDoc = !editor ? (allRevs.find((r) => r.status === 'DISAHKAN') || null) : allRevs[0];
  }
  if (!editor && activeDoc && activeDoc.status !== 'DISAHKAN') {
    activeDoc = allRevs.find((r) => r.status === 'DISAHKAN') || null;
  }

  const live = await readDashboardLive(pid);
  const pEntry = arsip.projects().find((x) => normKey(x.id) === pid);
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
    db.query('select bab, ketentuan, ketentuan_en, sumber, catatan, lengkap, updated_by, updated_at from pep_bab where project_id = $1 and rev = $2 order by bab', [pid, rev]),
    db.query('select data, updated_by, updated_at from pep_kontrak where project_id = $1', [pid]),
    db.query('select id, no, bulan, pct_cum, pct, nilai, um_potong, pph, bersih, milestone, catatan from pep_termin where project_id = $1 order by no', [pid]),
    db.query('select id, bidang, disiplin, tahap, bobot, sumber from pep_bobot where project_id = $1 order by bidang, id', [pid]),
    db.query('select id, jenis, no, judul, data, status, pic, due, created_by, updated_at from pep_register where project_id = $1 order by jenis, id desc', [pid]),
  ]);

  const babMap = new Map(babQ.rows.map((r) => [Number(r.bab), r]));
  const isApproved = activeDoc.status === 'DISAHKAN';
  const snap = isApproved && activeDoc.snapshot ? activeDoc.snapshot : null;

  const kontrak = snap ? (snap.kontrak || {}) : (kontrakQ.rows[0] ? kontrakQ.rows[0].data : {});
  const terminImp = snap ? [] : terminQ.rows.map((r) => ({
    ...r,
    pct_cum: r.pct_cum != null ? Number(r.pct_cum) : null,
    pct: r.pct != null ? Number(r.pct) : null,
    nilai: r.nilai != null ? Number(r.nilai) : null,
    um_potong: r.um_potong != null ? Number(r.um_potong) : null,
    pph: r.pph != null ? Number(r.pph) : null,
    bersih: r.bersih != null ? Number(r.bersih) : null,
  }));
  // Lapis 2 = rencana (beku bila disahkan); data aktual hanya ke `monitor` setelah DISAHKAN
  const split = splitLive(live);
  const planLive = snap && snap.plan ? snap.plan : split.plan;
  const monitor = isApproved ? split.monitor : null;
  let termin, terminSource;
  if (snap) {
    termin = snap.termin || [];
    terminSource = snap.terminSource || (termin.length ? 'IMPOR' : 'KOSONG');
  } else if (terminImp.length) {
    termin = terminImp; terminSource = 'IMPOR';
  } else {
    termin = buildTerminFromDashboard(live.profile, kontrak);
    terminSource = termin.length ? 'DASHBOARD' : 'KOSONG';
  }
  let bobot = snap ? (snap.bobot || []) : bobotQ.rows.map((r) => ({ ...r, bobot: Number(r.bobot || 0) }));
  if (!bobot.length && live.weekly && live.weekly.bobot) {
    bobot = [['E', 'Engineering'], ['P', 'Procurement'], ['C', 'Construction'], ['COM', 'Commissioning']]
      .filter(([k]) => live.weekly.bobot[k] !== null && live.weekly.bobot[k] !== undefined)
      .map(([k, lbl]) => ({
        id: null,
        bidang: k,
        disiplin: lbl,
        tahap: '',
        bobot: Number(live.weekly.bobot[k]),
        sumber: 'Dashboard',
      }));
  }
  const registers = regQ.rows;
  const checks = buildChecks(planLive, monitor, kontrak, termin, bobot, registers, terminSource);

  const babs = BAB_META.map((m) => {
    const saved = babMap.get(m.no);
    const ch = checks[m.no] || [];
    const hasBad = ch.some((c) => c.level === 'bad');
    const hasWarn = ch.some((c) => c.level === 'warn');
    return {
      no: m.no,
      cl: m.cl,
      title: m.title,
      titleEn: m.titleEn || m.title,
      src: m.src,
      srcEn: m.srcEn || m.src,
      ketentuan: saved && saved.ketentuan ? saved.ketentuan : m.def,
      ketentuanEn: saved && saved.ketentuan_en ? saved.ketentuan_en : '',
      defEn: m.defEn || m.def,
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
  const readiness = pepReadiness(babs);
  const nameOf = {};
  try {
    const un = [activeDoc.submitted_by, activeDoc.approved_by].filter(Boolean);
    if (un.length) {
      const uq = await db.query('select username, full_name, legacy_role, role from users where username = any($1::text[])', [un]);
      uq.rows.forEach((u) => { nameOf[u.username] = { name: u.full_name || u.username, role: u.role === 'admin' ? 'Admin' : String(u.legacy_role || u.role || '').toUpperCase() }; });
    }
  } catch (e) {}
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
      submittedByName: activeDoc.submitted_by ? ((nameOf[activeDoc.submitted_by] || {}).name || activeDoc.submitted_by) : null,
      submittedByRole: activeDoc.submitted_by ? ((nameOf[activeDoc.submitted_by] || {}).role || '') : '',
      submittedAt: activeDoc.submitted_at,
      approvedBy: activeDoc.approved_by,
      approvedAt: activeDoc.approved_at,
      signedFileId: activeDoc.signed_file_id,
      isFrozen: isApproved,
    },
    revs: (editor ? allRevs : allRevs.filter((r) => r.status === 'DISAHKAN')).map((r) => ({
      rev: r.rev, status: r.status, alasan: r.alasan, updatedAt: r.updated_at, approvedAt: r.approved_at, submittedAt: r.submitted_at,
    })),
    summary: { lengkapCount, totalBabs: 15, warnCount, ready: readiness.ok, readyReason: readiness.reason },
    clusters: CLUSTERS,
    orgPresets: ORG_PRESET_MANAGERS,
    babs,
    kontrak,
    termin,
    terminSource,
    bobot,
    registers,
    live: planLive,
    monitor,
    planOnly: !isApproved,
    canEdit: editor && activeDoc.status !== 'DISAHKAN' && activeDoc.status !== 'DIGANTI',
    canApprove: canApprove(user) && activeDoc.status === 'DIAJUKAN',
    canCreateRevision: editor && activeDoc.status === 'DISAHKAN',
  };
}

// ===== Simpan & Mutasi Tabel pep_* =====

async function saveBab(user, body) {
  const pid = normKey(body.projectId);
  const rev = Number(body.rev || 0);
  const bab = Number(body.bab);
  if (!canEdit(user, pid)) throw err('Anda tidak berhak mengedit PEP proyek ini.', 403);
  if (!Number.isInteger(bab) || bab < 1 || bab > 15) throw err('Nomor bab harus 1–15.', 400);

  const d = await db.query('select status from pep_docs where project_id = $1 and rev = $2', [pid, rev]);
  if (d.rows[0] && d.rows[0].status === 'DISAHKAN') throw err('Revisi yang sudah DISAHKAN terkunci. Buat revisi baru untuk mengubah.', 400);

  await ensureRev0(pid);
  const sumber = Array.isArray(body.sumber) ? body.sumber.slice(0, 20) : [];
  const hasEn = body.ketentuanEn !== undefined;
  const ketEn = hasEn ? String(body.ketentuanEn || '').slice(0, 20000) : null;
  await db.query(
    `insert into pep_bab (project_id, rev, bab, ketentuan, ketentuan_en, sumber, catatan, lengkap, updated_by, updated_at)
     values ($1, $2, $3, $4, $5, $6::jsonb, $7, $8, $9, now())
     on conflict (project_id, rev, bab) do update set
       ketentuan = excluded.ketentuan,
       ketentuan_en = case when $10 then excluded.ketentuan_en else pep_bab.ketentuan_en end,
       sumber = excluded.sumber,
       catatan = excluded.catatan,
       lengkap = excluded.lengkap,
       updated_by = excluded.updated_by,
       updated_at = now()`,
    [pid, rev, bab, String(body.ketentuan || '').slice(0, 20000), ketEn, JSON.stringify(sumber), String(body.catatan || '').slice(0, 5000), !!body.lengkap, user.username, hasEn]
  );
  return { ok: true, projectId: pid, rev, bab };
}

async function saveKontrak(user, body) {
  const pid = normKey(body.projectId);
  if (!canEdit(user, pid)) throw err('Anda tidak berhak mengubah Data Kontrak proyek ini.', 403);
  const prevQ = await db.query('select data from pep_kontrak where project_id = $1', [pid]);
  const prevData = (prevQ.rows[0] && prevQ.rows[0].data) || {};
  const data = Object.assign({}, body.data && typeof body.data === 'object' ? body.data : {});
  if (data.org === undefined && prevData.org) data.org = prevData.org;
  await db.query(
    `insert into pep_kontrak (project_id, data, updated_by, updated_at)
     values ($1, $2::jsonb, $3, now())
     on conflict (project_id) do update set data = excluded.data, updated_by = excluded.updated_by, updated_at = now()`,
    [pid, JSON.stringify(data), user.username]
  );
  return { ok: true, projectId: pid, data };
}

async function saveOrg(user, body) {
  const pid = normKey(body.projectId);
  if (!canEdit(user, pid)) throw err('Anda tidak berhak mengubah Struktur Organisasi proyek ini.', 403);
  const prevQ = await db.query('select data from pep_kontrak where project_id = $1', [pid]);
  const prevData = (prevQ.rows[0] && prevQ.rows[0].data) || {};
  const org = sanitizeOrg(body.org);
  const nextData = Object.assign({}, prevData, { org });
  await db.query(
    `insert into pep_kontrak (project_id, data, updated_by, updated_at)
     values ($1, $2::jsonb, $3, now())
     on conflict (project_id) do update set data = excluded.data, updated_by = excluded.updated_by, updated_at = now()`,
    [pid, JSON.stringify(nextData), user.username]
  );
  return { ok: true, projectId: pid, org };
}

async function suggestKontrakFromDocText(user, projectId) {
  const pid = normKey(projectId);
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
    if (key in suggestions || val === null) return;
    suggestions[key] = val;
    sources[key] = { docId: doc.doc_id, judul: doc.judul, page };
  };

  // Angka kontrak: "7 (tujuh)", "tujuh (7)", "7", atau kata saja ("tiga") → grup (digit)|(kata)|(kata dalam kurung).
  const N = '(?:(\\d{1,2})\\s*(?:\\(\\s*([a-z ]+?)\\s*\\))?|(satu|dua|tiga|empat|lima|enam|tujuh|delapan|sembilan|sepuluh|empat\\s*belas|tiga\\s*puluh)(?:\\s*\\(\\s*\\d{1,2}\\s*\\))?)';
  const weak = {};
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
      // Review/approval: "7 (tujuh) Hari kalender ... pemberitahuan 3 (tiga) Hari" atau pola Inggris "7 days ... 3 days notification".
      if ((m = t.match(new RegExp(N + '\\s*hari\\s*kalender[\\s\\S]{0,220}?(?:pemberitahuan|notifikasi)\\s*' + N + '\\s*hari', 'i')))) {
        setHit('review_days', numWordVal(m[1], m[2] || m[3]), doc, pNo);
        setHit('review_notif_days', numWordVal(m[4], m[5] || m[6]), doc, pNo);
      } else if ((m = t.match(/(\d{1,2})\s*(?:days|hari)\s*(?:client|kalender)?[\s\S]{0,80}?(\d{1,2})\s*(?:days|hari)\s*(?:notification|notifikasi)/i))) {
        setHit('review_days', Number(m[1]), doc, pNo);
        setHit('review_notif_days', Number(m[2]), doc, pNo);
      }
      // Change Order: hanya dihitung di konteks Pemberitahuan/Usulan Perubahan (bukan "14 hari kerja" pencairan jaminan).
      const ctxChange = /pemberitahuan\s+perubahan|change\s+notification|usulan\s+perubahan|change\s+proposal|perintah\s+perubahan|change\s+order/i.test(t);
      if (ctxChange && (m = t.match(new RegExp('(?:empat\\s*belas\\s*\\(\\s*14\\s*\\)|\\b14\\s*(?:\\(\\s*empat\\s*belas\\s*\\))?)\\s*(?:working\\s*days|hari\\s*kerja)', 'i')))) setHit('co_owner_days', 14, doc, pNo);
      if (ctxChange && (m = t.match(new RegExp('(?:tujuh\\s*\\(\\s*7\\s*\\)|\\b7\\s*(?:\\(\\s*tujuh\\s*\\))?)\\s*(?:working\\s*days|hari\\s*kerja)', 'i')))) setHit('co_eval_days', 7, doc, pNo);
      // Laporan bulanan: pola kuat (Laporan Progres bulanan ... maksimum tanggal 5) didahulukan; pola umum hanya cadangan.
      if ((m = t.match(/laporan\s+progres\s+bulanan[\s\S]{0,80}?(?:paling\s+lambat|maksimum|maksimal|selambat-lambatnya)\s+tanggal\s+(\d{1,2})/i))) setHit('monthly_report_day', Number(m[1]), doc, pNo);
      else if (!weak.monthly_report_day && (m = t.match(/laporan\s+(?:kemajuan\s+)?bulanan[\s\S]{0,80}?(?:paling\s+lambat|maksimum|maksimal|selambat-lambatnya)\s+tanggal\s+(\d{1,2})/i)) && !/k3|hse|keselamatan|lingkungan/i.test(t.slice(Math.max(0, m.index - 200), m.index))) {
        weak.monthly_report_day = { val: Number(m[1]), doc, pNo };
      }
      // Risalah rapat: "maksimal tiga hari kerja", "dalam waktu tiga (3) Hari kerja", "3 hari kerja".
      if ((m = t.match(new RegExp('(?:risalah\\s+rapat|minutes\\s+of\\s+meeting|\\bmom\\b)[\\s\\S]{0,320}?(?:maksimal|maksimum|paling\\s+lambat|dalam\\s+waktu)\\s*' + N + '\\s*hari\\s*kerja', 'i')))) setHit('mom_days', numWordVal(m[1], m[2] || m[3]), doc, pNo);
      if ((m = t.match(/(\d)\s*(?:\([a-z]+\)\s*)?hari\s*berturut-turut[\s\S]{0,60}?([\d.,]+)\s*ton/i))) {
        setHit('pt_days', Number(m[1]), doc, pNo);
        setHit('pt_min_ton', numIdr(m[2]), doc, pNo);
      }
      if ((m = t.match(/6\s*\(enam\)\s*bulan\s*sebelum/i))) setHit('pt_submit_months', 6, doc, pNo);
      if ((m = t.match(/30\s*\(tiga\s*puluh\)\s*hari\s*sebelum/i))) setHit('pt_approve_days', 30, doc, pNo);
    }
  }

  for (const k of Object.keys(weak)) setHit(k, weak[k].val, weak[k].doc, weak[k].pNo);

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
  // Setiap baris memakai kunci asli (huruf kecil) + kunci baku normHead(), agar judul kolom asli
  // Lampiran K/Q ("Potongan DP 20%", "PPh 2,65%", "Mile Stone", ...) terbaca dari tempelan maupun Excel.
  const norm = (rows) => rows.map((r) => {
    const o = {};
    for (const k of Object.keys(r)) {
      const v = typeof r[k] === 'string' ? r[k].trim() : r[k];
      o[String(k).toLowerCase().trim()] = v;
      const nk = normHead(k);
      if (nk && !(nk in o)) o[nk] = v;
    }
    return o;
  }).filter((o) => {
    const vals = Object.values(o).map((v) => String(v == null ? '' : v).trim());
    if (!vals.some(Boolean)) return false;
    return !vals.some((v) => /^(total|jumlah|grand\s*total)\b/i.test(v));
  });
  if (Array.isArray(body.rows)) return norm(body.rows);
  if (body.xlsxBase64) {
    const buf = Buffer.from(String(body.xlsxBase64).replace(/^data:[^;]+;base64,/, ''), 'base64');
    const wb = XLSX.read(buf, { type: 'buffer' });
    const sh = wb.Sheets[wb.SheetNames[0]];
    return norm(XLSX.utils.sheet_to_json(sh, { defval: '' }));
  }
  if (typeof body.text === 'string' && body.text.trim()) {
    const lines = body.text.trim().split(/\r?\n/).map((l) => l.split(/\t|;/).map((c) => c.trim()));
    if (lines.length < 2) return [];
    const head = lines[0];
    return norm(lines.slice(1).map((r) => {
      const o = {};
      head.forEach((h, i) => { o[h] = r[i] || ''; });
      return o;
    }));
  }
  return [];
}

async function importTermin(user, body) {
  const pid = normKey(body.projectId);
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
      const no = Number(pick(r, ['no', 'bulan_ke', 'bulan_ke_', 'bulan ke', 'bulan ke-'])) || (i + 1);
      const bulan = String(pick(r, ['bulan', 'periode']) || '').trim();
      const pctCum = numVal(pick(r, ['pct_cum', 'kumulatif', 'prosentase', 'prosentase_kumulatif', 'persentase']));
      const pct = numVal(pick(r, ['pct', 'incremental', 'inkremental', 'prosentase_bulanan']));
      const nilai = numIdr(pick(r, ['nilai', 'pembayaran_prosentase', 'bruto', 'nilai_bruto']));
      const um = numIdr(pick(r, ['um_potong', 'potongan_dp', 'potongan_uang_muka', 'dp']));
      const pph = numIdr(pick(r, ['pph', 'potongan_pph']));
      const bersih = numIdr(pick(r, ['bersih', 'pembayaran', 'netto', 'pembayaran_bersih']));
      const milestone = String(pick(r, ['milestone', 'mile_stone', 'mile stone']) || '').trim();
      const catatan = String(pick(r, ['catatan', 'keterangan']) || '').trim();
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
  const pid = normKey(body.projectId);
  if (!canEdit(user, pid)) throw err('Anda tidak berhak mengimpor bobot kontrak proyek ini.', 403);
  const raw = parseTabularInput(body);
  if (!raw.length) throw err('Data bobot kosong.', 400);

  const client = await db.pool.connect();
  try {
    await client.query('begin');
    await client.query('delete from pep_bobot where project_id = $1', [pid]);
    let n = 0;
    for (const r of raw) {
      let bdg = normKey(r.bidang || '');
      if (bdg.startsWith('ENG')) bdg = 'E';
      else if (bdg.startsWith('PRO')) bdg = 'P';
      else if (bdg.startsWith('CON')) bdg = 'C';
      else if (bdg.startsWith('COM')) bdg = 'COM';
      if (!['E', 'P', 'C', 'COM'].includes(bdg)) continue;
      const val = numVal(pick(r, ['bobot', 'weight', 'bobot (%)', 'weight_factor']));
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
  const pid = normKey(body.projectId);
  if (!canEdit(user, pid)) throw err('Anda tidak berhak mengubah register PEP proyek ini.', 403);
  const jenis = normKey(body.jenis);
  if (!['RISIKO', 'INTERFACE', 'CHANGE', 'PUNCH', 'K3'].includes(jenis)) throw err('Jenis register tidak valid.', 400);
  const judul = String(body.judul || '').trim();
  if (!judul) throw err('Judul item register wajib diisi.', 400);
  const data = body.data && typeof body.data === 'object' ? body.data : {};
  const due = body.due && /^\d{4}-\d{2}-\d{2}$/.test(String(body.due)) ? body.due : null;

  if (body.id) {
    await db.query(
      `update pep_register set no=$1, judul=$2, data=$3::jsonb, status=$4, pic=$5, due=$6, updated_by=$7, updated_at=now()
       where id=$8 and project_id=$9`,
      [String(body.no || '').trim(), judul, JSON.stringify(data), normKey(body.status || 'TERBUKA'), String(body.pic || '').trim(), due, user.username, Number(body.id), pid]
    );
    return { ok: true, id: Number(body.id) };
  }
  const r = await db.query(
    `insert into pep_register (project_id, jenis, no, judul, data, status, pic, due, created_by, updated_by)
     values ($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9,$9) returning id`,
    [pid, jenis, String(body.no || '').trim(), judul, JSON.stringify(data), normKey(body.status || 'TERBUKA'), String(body.pic || '').trim(), due, user.username]
  );
  return { ok: true, id: r.rows[0].id };
}

async function deleteRegister(user, projectId, id) {
  const pid = normKey(projectId);
  if (!canEdit(user, pid)) throw err('Anda tidak berhak menghapus item register ini.', 403);
  await db.query('delete from pep_register where id = $1 and project_id = $2', [Number(id), pid]);
  return { ok: true };
}

async function ajukan(user, body) {
  const pid = normKey(body.projectId);
  const rev = Number(body.rev || 0);
  if (!canEdit(user, pid)) throw err('Hanya Admin/PIC proyek yang dapat mengajukan PEP.', 403);
  await ensureRev0(pid);
  const cur = await getPepData(user, pid, rev);
  if (cur.doc.status !== 'DRAF') throw err(`Revisi ini berstatus ${cur.doc.status}; hanya DRAF yang dapat diajukan.`, 400);
  const ready = pepReadiness(cur.babs);
  if (!ready.ok) throw err(ready.reason, 400);
  await db.query(
    `update pep_docs set status = 'DIAJUKAN', submitted_by = $1, submitted_at = now(), updated_at = now()
     where project_id = $2 and rev = $3 and status in ('DRAF','DIAJUKAN')`,
    [user.username, pid, rev]
  );
  return { ok: true, status: 'DIAJUKAN' };
}

/** Syarat Ajukan: 15/15 bab Lengkap dan tidak ada pemeriksaan merah (bad). */
function pepReadiness(babs) {
  const belum = babs.filter((b) => !b.lengkap).map((b) => b.no);
  const merah = babs.filter((b) => b.checks.some((c) => c.level === 'bad')).map((b) => b.no);
  const parts = [];
  if (belum.length) parts.push(`${belum.length} bab belum ditandai Lengkap (Bab ${belum.join(', ')})`);
  if (merah.length) parts.push(`pemeriksaan merah di Bab ${merah.join(', ')}`);
  return { ok: !parts.length, belum, merah, reason: parts.length ? `PEP belum dapat diajukan: ${parts.join('; ')}.` : '' };
}

// ===== Bab 1 · WBS lengkap dari baseline EPCC (PEP-KONSEP §12) =====

function phaseWeights(bobot) {
  const out = {};
  ['E', 'P', 'C', 'COM'].forEach((k) => {
    const rows = (bobot || []).filter((r) => r.bidang === k);
    if (!rows.length) return;
    const total = rows.find((r) => !String(r.disiplin || '').trim() || /^(engineering|procurement|construction|commissioning|total)$/i.test(String(r.disiplin).trim()));
    out[k] = Number((total ? Number(total.bobot) : rows.reduce((a, r) => a + Number(r.bobot || 0), 0)).toFixed(4));
  });
  return out;
}

async function getWbs(user, projectId, reqRev) {
  const d = await getPepData(user, projectId, reqRev);
  if (d.lockedDraft) throw err(d.message, 403);
  const meta = { projectId: d.projectId, projectName: d.projectName, rev: d.doc.rev, status: d.doc.status, frozen: d.doc.isFrozen };
  if (d.doc.isFrozen) {
    const q = await db.query('select snapshot from pep_docs where project_id = $1 and rev = $2', [d.projectId, d.doc.rev]);
    const snap = q.rows[0] && q.rows[0].snapshot;
    if (snap && snap.wbs) return Object.assign({ meta, source: 'SNAPSHOT' }, snap.wbs);
  }
  const wbs = pepWbs.buildWbs(store.book(), d.projectId, { name: d.projectName, phaseW: phaseWeights(d.bobot) });
  return Object.assign({ meta, source: 'LIVE' }, wbs);
}

async function getWbsXlsx(user, projectId, reqRev) {
  const w = await getWbs(user, projectId, reqRev);
  return { buffer: pepWbs.toXlsx(XLSX, w, w.meta), fileName: `WBS_${w.meta.projectId}_PEP-Rev${w.meta.rev}.xlsx` };
}

async function sahkan(user, body) {
  const pid = normKey(body.projectId);
  const rev = Number(body.rev || 0);
  if (!canApprove(user)) throw err('Hanya Admin yang dapat mengesahkan dokumen PEP.', 403);
  const st = await db.query('select status from pep_docs where project_id = $1 and rev = $2', [pid, rev]);
  if (!st.rows[0]) throw err('Revisi PEP ini tidak ditemukan.', 404);
  if (st.rows[0].status !== 'DIAJUKAN') {
    throw err(st.rows[0].status === 'DRAF'
      ? 'PEP masih DRAF. Ajukan dulu sebelum disahkan.'
      : `Revisi ini berstatus ${st.rows[0].status} dan tidak dapat disahkan lagi.`, 400);
  }
  const cur = await getPepData(user, pid, rev);
  const snapshot = {
    frozenAt: new Date().toISOString(),
    kontrak: cur.kontrak,
    termin: cur.termin,
    bobot: cur.bobot,
    profile: cur.live.profile,
    weeklyBobot: cur.live.weekly.bobot,
    terminSource: cur.terminSource,
    plan: cur.live,
    wbs: pepWbs.buildWbs(store.book(), pid, { name: cur.projectName, phaseW: phaseWeights(cur.bobot) }),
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
  const pid = normKey(body.projectId);
  if (!canEdit(user, pid)) throw err('Hanya Admin/PIC proyek yang dapat membuat revisi baru.', 403);
  const q = await db.query('select max(rev)::int as m from pep_docs where project_id = $1', [pid]);
  const prev = q.rows[0] && q.rows[0].m !== null ? q.rows[0].m : 0;
  const nextRev = prev + 1;
  const alasan = String(body.alasan || 'revisi').trim().slice(0, 120);

  const client = await db.pool.connect();
  try {
    await client.query('begin');
    await client.query(`insert into pep_docs (project_id, rev, status, alasan) values ($1, $2, 'DRAF', $3)`, [pid, nextRev, alasan]);
    await client.query(
      `insert into pep_bab (project_id, rev, bab, ketentuan, ketentuan_en, sumber, catatan, lengkap, updated_by)
       select project_id, $2, bab, ketentuan, ketentuan_en, sumber, catatan, lengkap, $3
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
  CLUSTERS, BAB_META, ORG_PRESET_MANAGERS,
  canView, canEdit, canApprove,
  listProjects, getPepData,
  saveBab, saveKontrak, saveOrg, suggestKontrakFromDocText,
  importTermin, importBobot,
  saveRegister, deleteRegister,
  ajukan, sahkan, buatRevisi,
  getWbs, getWbsXlsx,
  // Profil proyek dari DATA BULANAN (tanggal mulai & tahap), dipakai Isu Manajemen untuk nomor Week.
  readMonthlyProfile,
};
