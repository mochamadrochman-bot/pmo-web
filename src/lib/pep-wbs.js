'use strict';

/**
 * PEP Bab 1 · WBS lengkap dari baseline EPCC (docs/PEP-KONSEP.md §12).
 *
 * Hanya MEMBACA data dashboard (gas_sheets lewat store.book()):
 * - ENG_PENGATURAN / ENG_REVISI / ENG_BASELINE  → fase 1 Engineering
 * - EPC_PENGATURAN / EPC_REVISI / EPC_ITEM      → fase 2 Procurement, 3 Construction, 4 Commissioning
 *   Nama grup (disiplin, area, kategori) diambil dari EPC_REVISI.PARAMETER_JSON.groups
 *   yang tersimpan saat baseline diunggah.
 *
 * Struktur 7 level: L1 proyek, L2 fase, L3 disiplin, L4 area, L5 kategori, L6 item, L7 langkah kerja.
 * Level yang tidak ada dilewati; item menempel ke induk terdekat.
 * Bobot = Weight Factor absolut (% terhadap proyek). Tanpa nilai Rp.
 */

const PHASES = [
  { key: 'E', bidang: 'ENG', code: '1', name: 'Engineering' },
  { key: 'P', bidang: 'PROC', code: '2', name: 'Procurement' },
  { key: 'C', bidang: 'CONS', code: '3', name: 'Construction' },
  { key: 'COM', bidang: 'COM', code: '4', name: 'Commissioning' },
];

const ENG_STEP_NAMES = ['IFR', 'Client Approval (IFA)', 'IFC', 'IFI'];
const ENG_WBS_STD = [40, 30, 30, 0];
const COM_STAGES = { UJI: ['Pre-commissioning', 'Commissioning', 'Uji kinerja'], DOK: ['Pengajuan', 'Pemeriksaan / inspeksi', 'Terbit / disahkan'] };
const CONS_STEP_NAMES = ['Persiapan', 'Fabrikasi', 'Instalasi', 'Finishing'];

function normKey(v) {
  return String(v == null ? '' : v).trim().toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_+|_+$/g, '');
}
function num(v) {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return isFinite(v) ? v : null;
  let s = String(v).trim().replace(/%$/, '').replace(/\s/g, '');
  if (!s) return null;
  if (s.indexOf(',') >= 0 && s.indexOf('.') >= 0) s = s.replace(/\./g, '').replace(',', '.');
  else if (s.indexOf(',') >= 0) s = s.replace(',', '.');
  const n = Number(s);
  return isFinite(n) ? n : null;
}
function json(v, def) {
  if (v && typeof v === 'object') return v;
  try { return v ? JSON.parse(String(v)) : def; } catch (e) { return def; }
}
function r6(v) { return Math.round((Number(v) || 0) * 1e6) / 1e6; }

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
    const o = {};
    for (let c = 0; c < head.length; c++) {
      if (!head[c]) continue;
      o[head[c]] = rowV[c] !== undefined && rowV[c] !== '' && rowV[c] !== null ? rowV[c] : rowD[c];
    }
    out.push(o);
  }
  return out;
}

/** Revisi aktif: dari sheet *_PENGATURAN, cadangan revisi terbesar. */
function activeRev(settingRows, revRows, pid, bidang) {
  const match = (r) => normKey(r.PROYEK_ID) === pid && (!bidang || normKey(r.BIDANG) === bidang);
  const s = settingRows.filter(match).map((r) => Number(r.REVISI_AKTIF)).filter((n) => isFinite(n) && n > 0);
  if (s.length) return s[s.length - 1];
  const rv = revRows.filter(match).map((r) => Number(r.REVISI)).filter((n) => isFinite(n));
  return rv.length ? Math.max.apply(null, rv) : null;
}

function mkNode(lv, code, name, extra) {
  return Object.assign({ lv, code: String(code || ''), name: String(name || ''), w: 0, kids: [] }, extra || {});
}
function sumUp(node) {
  if (!node.kids.length) return node.w;
  node.w = r6(node.kids.reduce((a, k) => a + sumUp(k), 0));
  return node.w;
}

// ===== Engineering =====

function buildEng(book, pid, phaseW, checks) {
  const phase = mkNode(2, '1', 'Engineering', { phase: 'E' });
  const rev = activeRev(sheetRows(book, 'ENG_PENGATURAN'), sheetRows(book, 'ENG_REVISI'), pid, null);
  if (rev === null) { phase.empty = true; return phase; }
  const revRow = sheetRows(book, 'ENG_REVISI').find((r) => normKey(r.PROYEK_ID) === pid && Number(r.REVISI) === rev);
  const P = json(revRow && revRow.PARAMETER_JSON, {}) || {};
  const pola = P.pola || {};
  const docs = sheetRows(book, 'ENG_BASELINE')
    .filter((r) => normKey(r.PROYEK_ID) === pid && Number(r.REVISI) === rev && normKey(r.STATUS) !== 'BATAL');
  phase.baselineRev = rev;
  if (!docs.length) { phase.empty = true; return phase; }

  const totRel = docs.reduce((a, d) => a + (num(d.BOBOT_DOK) || 0), 0);
  const scale = totRel > 0 && phaseW != null ? phaseW / totRel : (totRel > 0 ? 1 : 0);
  if (phaseW == null) checks.push({ level: 'warn', text: 'Bobot fase Engineering belum ada (Lampiran Q / weekly). Bobot dokumen ditampilkan relatif (total 100).' });

  // Pola tahap: periksa P1 terhadap standar WBS 40/30/30
  const p1 = Array.isArray(pola.P1) ? pola.P1.map((v) => num(v) || 0) : null;
  if (p1 && (Math.abs(p1[0] - 40) > 0.01 || Math.abs(p1[1] - 30) > 0.01 || Math.abs(p1[2] - 30) > 0.01)) {
    checks.push({ level: 'warn', text: `Pola P1 baseline Engineering Rev ${rev} = ${p1.slice(0, 3).join('/')} (IFR/IFA/IFC), berbeda dari standar WBS 40/30/30. Perbaiki lewat revisi baseline (sheet PARAMETER).` });
  }

  const discMap = new Map();
  let noWbs = 0;
  docs.forEach((d) => {
    const paket = String(d.PAKET_WBS || '').trim();
    const m = paket.match(/^([\d]+(?:\.[\d]+)*)\.?\s*[-–:]?\s*(.*)$/);
    let parts = m ? m[1].split('.') : [];
    let label = m ? m[2].trim() : paket;
    if (parts.length && parts[0] === '1' && parts.length >= 2) parts = parts.slice(1);
    const nm = label.split(/\s+[-–]\s+/);
    let discCode, discName, catCode = null, catName = '';
    if (parts.length) {
      discCode = parts[0];
      discName = nm[0] || String(d.DISIPLIN || '').trim() || 'Umum';
      if (parts.length >= 2) { catCode = parts[parts.length - 1]; catName = nm.slice(1).join(' - ') || label; }
    } else {
      noWbs++;
      discName = String(d.DISIPLIN || '').trim() || 'Umum';
      discCode = null;
    }
    const dKey = discCode ? 'C' + discCode : 'N' + normKey(discName);
    let disc = discMap.get(dKey);
    if (!disc) {
      disc = { code: discCode, name: discName, cats: new Map(), docs: [] };
      discMap.set(dKey, disc);
    }
    const w = num(d.BOBOT_DOK) || 0;
    const pk = String(d.POLA || '').trim().toUpperCase();
    const pw = Array.isArray(pola[pk]) ? pola[pk].map((v) => num(v) || 0) : (pk === 'P1' || !pk ? ENG_WBS_STD : null);
    const steps = pw ? pw.map((p, i) => ({ n: ENG_STEP_NAMES[i], p })).filter((s) => s.p > 0) : [];
    const doc = mkNode(6, '', String(d.NAMA_DOKUMEN || d.NOMOR_DOKUMEN || ''), {
      w: r6(w * scale), docNo: String(d.NOMOR_DOKUMEN || ''), type: String(d.JENIS_DOKUMEN || ''), pola: pk, steps,
    });
    if (catCode) {
      let cat = disc.cats.get(catCode);
      if (!cat) { cat = { code: catCode, name: catName, docs: [] }; disc.cats.set(catCode, cat); }
      cat.docs.push(doc);
    } else {
      disc.docs.push(doc);
    }
  });
  if (noWbs) checks.push({ level: 'warn', text: `${noWbs} dokumen Engineering belum punya PAKET_WBS; dikelompokkan menurut DISIPLIN.` });

  // susun kode numerik: disiplin tanpa kode diberi nomor lanjutan
  const used = new Set(Array.from(discMap.values()).filter((x) => x.code).map((x) => Number(x.code)));
  let nextNo = (used.size ? Math.max.apply(null, Array.from(used)) : 0) + 1;
  const discs = Array.from(discMap.values()).sort((a, b) => Number(a.code || 1e9) - Number(b.code || 1e9));
  discs.forEach((x) => {
    if (!x.code) x.code = String(nextNo++);
    const l3 = mkNode(3, `1.${x.code}`, x.name);
    const l4 = mkNode(4, `1.${x.code}.1`, 'General', { auto: true });
    l3.kids.push(l4);
    const cats = Array.from(x.cats.values()).sort((a, b) => Number(a.code) - Number(b.code));
    cats.forEach((c) => {
      const l5 = mkNode(5, `1.${x.code}.1.${c.code}`, c.name);
      c.docs.forEach((doc, i) => { doc.code = `${l5.code}.${i + 1}`; l5.kids.push(doc); });
      l4.kids.push(l5);
    });
    x.docs.forEach((doc, i) => { doc.code = `${l4.code}.${cats.length + i + 1}`; l4.kids.push(doc); });
    phase.kids.push(l3);
  });
  return phase;
}

// ===== Procurement / Construction / Commissioning =====

function epcSteps(F, it, P) {
  const msRaw = Array.isArray(P.ms) ? P.ms.map((v) => num(v) || 0) : null;
  if (F === 'PROC') {
    const ms = msRaw || [40, 40, 20, 100];
    const pX = ms.length >= 6;
    if (it.t === 'LN') {
      return (pX ? [['Manufacturing', ms[4]], ['FAT', ms[0]], ['FOB', ms[1]], ['MOS / On Site', ms[2]]]
        : [['FAT', ms[0]], ['FOB', ms[1]], ['MOS / On Site', ms[2]]]).map(([n, p]) => ({ n, p })).filter((s) => s.p > 0);
    }
    return (pX ? [['Fabrikasi', ms[5]], ['MOS / On Site', ms[3]]] : [['MOS / On Site', ms[3] || 100]])
      .map(([n, p]) => ({ n, p })).filter((s) => s.p > 0);
  }
  if (F === 'CONS') {
    const prof = Array.isArray(P.prof) ? P.prof.find((x) => x && x.c === it.t) : null;
    if (prof) return (prof.w || []).map((p, k) => ({ n: (prof.st && prof.st[k]) || CONS_STEP_NAMES[k] || 'Tahap ' + (k + 1), p: num(p) || 0 })).filter((s) => s.p > 0);
    const ms = msRaw || [10, 40, 40, 10];
    return CONS_STEP_NAMES.map((n, k) => ({ n, p: ms[k] || 0 })).filter((s) => s.p > 0);
  }
  const ms = msRaw || [30, 20, 50];
  const names = COM_STAGES[it.t === 'DOK' ? 'DOK' : 'UJI'];
  return names.map((n, k) => ({ n, p: ms[k] || 0 })).filter((s) => s.p > 0);
}

function buildEpc(book, pid, ph, phaseW, checks) {
  const phase = mkNode(2, ph.code, ph.name, { phase: ph.key });
  const F = ph.bidang;
  const rev = activeRev(sheetRows(book, 'EPC_PENGATURAN'), sheetRows(book, 'EPC_REVISI'), pid, F);
  if (rev === null) { phase.empty = true; return phase; }
  phase.baselineRev = rev;
  const revRow = sheetRows(book, 'EPC_REVISI').find((r) => normKey(r.PROYEK_ID) === pid && normKey(r.BIDANG) === F && Number(r.REVISI) === rev);
  const P = json(revRow && revRow.PARAMETER_JSON, {}) || {};
  const items = sheetRows(book, 'EPC_ITEM')
    .filter((r) => normKey(r.PROYEK_ID) === pid && normKey(r.BIDANG) === F && Number(r.REVISI) === rev)
    .sort((a, b) => (Number(a.NO) || 0) - (Number(b.NO) || 0));
  if (!items.length) { phase.empty = true; return phase; }

  // bobot item: absolut terhadap proyek; bila total ≈100 sementara bobot fase < 100 → anggap relatif
  const tot = items.reduce((a, r) => a + (num(r.BOBOT) || 0), 0);
  let scale = 1;
  if (phaseW != null && phaseW < 99.5 && Math.abs(tot - 100) < 0.5) {
    scale = phaseW / tot;
    checks.push({ level: 'info', text: `Bobot item ${ph.name} di baseline bersifat relatif (total 100); diskalakan ke bobot fase ${phaseW}%.` });
  } else if (phaseW != null && Math.abs(tot - phaseW) > 0.05) {
    checks.push({ level: 'warn', text: `Total bobot item ${ph.name} (baseline Rev ${rev}) = ${r6(tot).toFixed(3)}%, berbeda dari bobot fase ${phaseW}%.` });
  }

  const groups = Array.isArray(P.groups) ? P.groups.filter((g) => g && g.c) : [];
  const mkItem = (r) => {
    const it = { t: String(r.TIPE || '').trim().toUpperCase() };
    return mkNode(6, String(r.KODE || r.ID || ''), String(r.URAIAN || ''), {
      w: r6((num(r.BOBOT) || 0) * scale), type: it.t, sat: String(r.SATUAN || ''), vol: num(r.VOLUME), steps: epcSteps(F, it, P),
    });
  };

  if (groups.length) {
    // susun berurutan: grup ditempatkan sebelum item ke-`at`, induk = grup terakhir dengan level lebih kecil
    const byAt = new Map();
    groups.forEach((g) => {
      const at = Number(g.at) || 0;
      if (!byAt.has(at)) byAt.set(at, []);
      byAt.get(at).push(g);
    });
    const stack = [{ lvl: 1, node: phase }];
    const top = () => stack[stack.length - 1].node;
    const stored = [];
    const place = (g) => {
      const l = Math.round(Number(g.l) || 3);
      if (l <= 1) return; // level 1 = fase, sudah dibuat
      while (stack.length > 1 && stack[stack.length - 1].lvl >= l) stack.pop();
      const n = mkNode(Math.min(5, l + 1), g.c, g.n);
      stored.push([n, num(g.w)]);
      top().kids.push(n);
      stack.push({ lvl: l, node: n });
    };
    items.forEach((r, i) => {
      (byAt.get(i) || []).forEach(place);
      top().kids.push(mkItem(r));
    });
    (byAt.get(items.length) || []).forEach(place);
    sumUp(phase);
    const bad = stored.filter(([n, w]) => w !== null && n.kids.length && Math.abs((w * scale) - n.w) > 0.001);
    if (bad.length) {
      checks.push({ level: 'warn', text: `${bad.length} grup ${ph.name} punya bobot tertulis yang tidak sama dengan jumlah anaknya (mis. ${bad[0][0].code} tertulis ${r6(bad[0][1] * scale)}%, jumlah anak ${bad[0][0].w}%).` });
    }
    // buang grup kosong
    const prune = (n) => { n.kids = n.kids.filter((k) => k.lv === 6 || (prune(k), k.kids.length > 0)); };
    prune(phase);
  } else {
    // baseline lama tanpa daftar grup: disiplin → grup langsung → item
    checks.push({ level: 'info', text: `Baseline ${ph.name} Rev ${rev} tidak menyimpan daftar grup; WBS disusun dari DISIPLIN dan GRUP item. Unggah ulang baseline dari template agar nama area/kategori lengkap.` });
    const dMap = new Map();
    items.forEach((r) => {
      const dn = String(r.DISIPLIN || '').trim() || 'Umum';
      if (!dMap.has(dn)) dMap.set(dn, { gs: new Map() });
      const d = dMap.get(dn);
      const gk = String(r.GRUP_KODE || '').trim();
      if (!d.gs.has(gk)) d.gs.set(gk, { name: String(r.GRUP || '').trim(), items: [] });
      d.gs.get(gk).items.push(r);
    });
    let di = 0;
    dMap.forEach((d, dn) => {
      di++;
      const l3 = mkNode(3, `${ph.code}.${di}`, dn);
      d.gs.forEach((g, gk) => {
        if (!gk) { g.items.forEach((r) => l3.kids.push(mkItem(r))); return; }
        const l4 = mkNode(4, gk, g.name || gk);
        g.items.forEach((r) => l4.kids.push(mkItem(r)));
        l3.kids.push(l4);
      });
      phase.kids.push(l3);
    });
  }
  return phase;
}

// ===== Rakit seluruh WBS =====

/**
 * @param book   store.book()
 * @param pid    kode proyek (normKey)
 * @param info   { name, phaseW: {E,P,C,COM} }
 */
function buildWbs(book, pid, info) {
  const checks = [];
  const phaseW = (info && info.phaseW) || {};
  const root = mkNode(1, pid, (info && info.name) || pid);
  PHASES.forEach((ph) => {
    const pw = phaseW[ph.key] != null && isFinite(phaseW[ph.key]) ? Number(phaseW[ph.key]) : null;
    const node = ph.key === 'E' ? buildEng(book, pid, pw, checks) : buildEpc(book, pid, ph, pw, checks);
    node.contractW = pw;
    if (node.empty) checks.push({ level: 'warn', text: `Baseline ${ph.name} belum ada; fase ini kosong di WBS.` });
    root.kids.push(node);
  });
  sumUp(root);

  // pemeriksaan
  root.kids.forEach((ph) => {
    if (ph.contractW != null && !ph.empty && Math.abs(ph.w - ph.contractW) > 0.05) {
      checks.push({ level: 'warn', text: `Bobot WBS ${ph.name} = ${ph.w.toFixed(3)}%, bobot fase kontrak ${ph.contractW}%.` });
    }
  });
  if (Math.abs(root.w - 100) > 0.05) {
    checks.push({ level: root.kids.some((p) => p.empty) ? 'warn' : 'bad', text: `Total bobot WBS = ${root.w.toFixed(3)}% (seharusnya 100%).` });
  }
  const codes = new Map();
  let stepBad = 0, items = 0;
  const walk = (n) => {
    if (n.lv === 6) {
      items++;
      const s = (n.steps || []).reduce((a, x) => a + x.p, 0);
      if (n.steps && n.steps.length && Math.abs(s - 100) > 0.01) stepBad++;
    }
    if (n.code && n.lv > 1) codes.set(n.code, (codes.get(n.code) || 0) + 1);
    n.kids.forEach(walk);
  };
  walk(root);
  const dup = Array.from(codes.entries()).filter(([, c]) => c > 1);
  if (dup.length) checks.push({ level: 'warn', text: `${dup.length} kode WBS ganda (mis. ${dup.slice(0, 3).map((d) => d[0]).join(', ')}).` });
  if (stepBad) checks.push({ level: 'warn', text: `${stepBad} item memiliki total langkah kerja ≠ 100%.` });
  if (!checks.some((c) => c.level === 'warn' || c.level === 'bad')) checks.push({ level: 'ok', text: `WBS konsisten: ${items} item, total bobot ${root.w.toFixed(2)}%.` });

  return { root, checks, items, builtAt: new Date().toISOString() };
}

// ===== Ekspor Excel (tata letak WBS kontraktor) =====

function toXlsx(XLSX, wbs, meta) {
  const head = ['No', 'Kode', 'Uraian', 'Level', 'Bobot (%)',
    'Weight Factor 1', 'Weight Factor 2', 'Weight Factor 3', 'Weight Factor 4', 'Weight Factor 5', 'Weight Factor 6', 'Weight Factor 7',
    'Code L1', 'Description L1', 'Code L2', 'Description L2', 'Code L3', 'Description L3', 'Code L4', 'Description L4',
    'Code L5', 'Description L5', 'Code L6', 'Description L6', 'Description L7', 'Langkah (%)'];
  const aoa = [
    ['WORK BREAKDOWN STRUCTURE (WBS)'],
    [meta.projectName || ''],
    [`PEP Rev ${meta.rev != null ? meta.rev : '-'} · ${meta.status || ''} · dibuat ${new Date(wbs.builtAt).toLocaleString('id-ID')}`],
    [],
    head,
  ];
  const rows = [{}, {}, {}, {}, {}];
  let no = 0;
  const path = [];
  const put = (n) => {
    path[n.lv] = n;
    for (let i = n.lv + 1; i <= 7; i++) path[i] = null;
    no++;
    const r = [no, n.code, n.name, 'L' + n.lv, r6(n.w)];
    for (let i = 1; i <= 7; i++) r.push(i === n.lv ? r6(n.w) : '');
    for (let i = 1; i <= 6; i++) { const p = path[i]; r.push(p ? p.code : '', p ? p.name : ''); }
    r.push('', '');
    aoa.push(r);
    rows.push({ level: Math.max(0, n.lv - 1) });
    if (n.lv === 6 && n.steps) {
      n.steps.forEach((s) => {
        const sr = ['', '', s.n, 'L7', ''];
        for (let i = 1; i <= 7; i++) sr.push(i === 7 ? r6(n.w * s.p / 100) : '');
        for (let i = 1; i <= 6; i++) { const p = path[i]; sr.push(p ? p.code : '', p ? p.name : ''); }
        sr.push(s.n, s.p);
        aoa.push(sr);
        rows.push({ level: 6, hidden: false });
      });
    }
    n.kids.forEach(put);
  };
  put(wbs.root);
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = [{ wch: 6 }, { wch: 14 }, { wch: 54 }, { wch: 6 }, { wch: 10 }]
    .concat(Array(7).fill({ wch: 9 }))
    .concat([].concat(...Array(6).fill([{ wch: 12 }, { wch: 30 }])))
    .concat([{ wch: 24 }, { wch: 10 }]);
  ws['!rows'] = rows;
  ws['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 4, c: 0 }, e: { r: aoa.length - 1, c: head.length - 1 } }) };

  const rek = [['Rekap WBS'], [], ['Kode', 'Fase', 'Bobot WBS (%)', 'Bobot kontrak (%)', 'Baseline Rev']];
  wbs.root.kids.forEach((p) => rek.push([p.code, p.name, r6(p.w), p.contractW == null ? '' : p.contractW, p.baselineRev == null ? '' : p.baselineRev]));
  rek.push(['', 'TOTAL', r6(wbs.root.w), '', '']);
  rek.push([], ['Pemeriksaan']);
  wbs.checks.forEach((c) => rek.push([c.level.toUpperCase(), c.text]));
  const ws2 = XLSX.utils.aoa_to_sheet(rek);
  ws2['!cols'] = [{ wch: 10 }, { wch: 70 }, { wch: 14 }, { wch: 16 }, { wch: 12 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws2, 'Rekap');
  XLSX.utils.book_append_sheet(wb, ws, 'WBS');
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
}

module.exports = { buildWbs, toXlsx, PHASES };
