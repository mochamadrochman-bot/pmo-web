'use strict';

/**
 * Polesan visual global selaras DESIGN.md (Tahap 2, 11 Des 2026).
 *
 * Disisipkan ke AccountMenu sehingga berlaku seragam di semua halaman /app?page=*:
 *   1. Angka sejajar vertikal (font-variant-numeric: tabular-nums) pada tabel, KPI, deviasi, dan nilai uang.
 *   2. Elevasi border-first / shadow-light: bayangan panel & kartu lebih tenang dan seragam.
 *   3. Fokus keyboard (:focus-visible) mengikuti warna tema aktif (--pri).
 *   4. Menghormati prefers-reduced-motion tanpa mengubah tata letak atau mode cetak/presentasi.
 *
 * Prefix ID/CSS: dp- (tidak menimpa aturan layout, grid, atau slide presentasi).
 */

const DESIGN_POLISH_CSS = String.raw`<style id="dp-design-polish">
/* 1. Tipografi angka sejajar vertikal (tabular-nums) lintas dashboard */
table th,
table td,
.kpi,
.kpi b,
.kpi strong,
.kpi-v,
.kpi-val,
.dev-pill,
.fin-val,
.wfx-v,
.xv {
  font-variant-numeric: tabular-nums;
}

/* 2. Elevasi border-first, shadow-light (tenang & konsisten di 4 tema) */
:where(:root) {
  --shadow: 0 1px 2px rgba(13, 49, 79, .04), 0 4px 12px rgba(13, 49, 79, .045);
}
:where(:root[data-theme="dark"]) {
  --shadow: 0 1px 2px rgba(0, 0, 0, .24), 0 6px 16px rgba(0, 0, 0, .22);
}
html[data-accent="sage"]:not([data-theme="dark"]) {
  --shadow: 0 1px 2px rgba(15, 42, 29, .04), 0 4px 12px rgba(15, 42, 29, .05);
}
html[data-accent="mocha"]:not([data-theme="dark"]) {
  --shadow: 0 1px 2px rgba(59, 42, 31, .04), 0 4px 12px rgba(59, 42, 31, .055);
}

/* 3. Fokus keyboard seragam mengikuti aksen tema aktif */
button:focus-visible,
a:focus-visible,
input:focus-visible,
select:focus-visible,
textarea:focus-visible {
  outline: 2px solid var(--pri, #0f5fa8);
  outline-offset: 2px;
}

/* 4. Baris tabel hover halus tanpa loncatan */
table tbody tr {
  transition: background-color .12s ease;
}

/* 5. Tahap 3B · Monthly Executive Review & Weekly Progress (tabel rapat & KPI) */
/* 5a. Kartu KPI seragam tinggi & bobot konsisten 700 */
html:is([data-page="executive"],[data-page="dashboard"],[data-page="weekly"]) .kpis {
  align-items: stretch;
}
html:is([data-page="executive"],[data-page="dashboard"],[data-page="weekly"]) .kpi {
  height: 100%;
}
html:is([data-page="executive"],[data-page="dashboard"],[data-page="weekly"]) .kpi .val,
html:is([data-page="executive"],[data-page="dashboard"],[data-page="weekly"]) .kpi b {
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

/* 5b. Header tabel menempel (sticky) saat digulir di desktop (non-HP, non-presentasi, non-cetak) */
@media screen and (min-width: 761px) {
  html:not(.m-mode):not(.pp-open):is([data-page="executive"],[data-page="dashboard"],[data-page="weekly"]) .table-wrap:has(> table.projects, > table.milestones, > table.finance-table) {
    max-height: 70vh;
    overflow: auto;
  }
  html:not(.m-mode):not(.pp-open):is([data-page="executive"],[data-page="dashboard"],[data-page="weekly"]) .table-wrap > table.projects thead,
  html:not(.m-mode):not(.pp-open):is([data-page="executive"],[data-page="dashboard"],[data-page="weekly"]) .table-wrap > table.milestones thead,
  html:not(.m-mode):not(.pp-open):is([data-page="executive"],[data-page="dashboard"],[data-page="weekly"]) .table-wrap > table.finance-table thead {
    position: sticky;
    top: 0;
    z-index: 3;
    box-shadow: 0 1px 0 var(--line);
  }
}

/* 5c. Baris Subtotal & Total lebih tegas + warna kelompok Pengembangan ikut tema (Sage/Mocha/Gelap) */
html:is([data-page="executive"],[data-page="dashboard"]) .finance-table tfoot td {
  background: var(--th);
  color: var(--navy);
  font-weight: 700;
  border-top: 2px solid var(--pri);
}
html:is([data-page="executive"],[data-page="dashboard"]) tr.xg-tot td {
  background: var(--soft);
  color: var(--navy);
  font-weight: 700;
  border-top: 1.5px solid var(--line);
  border-bottom: 2px solid var(--line);
}
html:is([data-page="executive"],[data-page="dashboard"]) tr.xg-h.xg-dev td {
  border-left-color: var(--pri);
  background: var(--soft);
  color: var(--navy);
}
html:is([data-page="executive"],[data-page="dashboard"]) .xg-pill:not(.xg-rut),
html:is([data-page="executive"],[data-page="dashboard"]) .xg-fin-bar:not(.ok):not(.warn):not(.bad) > i {
  background: var(--pri);
}
html:is([data-page="executive"],[data-page="dashboard"]) .xg-card:not(.xg-rut),
html:is([data-page="executive"],[data-page="dashboard"]) .xg-fin-card:not(.xg-rut) {
  border-top-color: var(--pri);
}
html:is([data-page="executive"],[data-page="dashboard"]) .xg-la-h:not(.xg-rut) {
  border-left-color: var(--pri);
  background: var(--soft);
}
html:is([data-page="executive"],[data-page="dashboard"]) .xg-fin-pcttop b {
  font-weight: 700;
}
html:is([data-page="executive"],[data-page="dashboard"]) .projects tbody tr:not(.xg-h):not(.xg-tot):hover td,
html:is([data-page="executive"],[data-page="dashboard"]) .finance-table tbody tr:not(.xg-h):not(.xg-tot):hover td,
html:is([data-page="executive"],[data-page="dashboard"]) .milestones tbody tr:not(.xg-h):hover td {
  background: var(--tint);
}

/* 6. Standar Banner Seragam (12 halaman *-hero.js: dimensi, h1, kontrol 38px & tombol aksi) */
html.ex-hero-hdr:not(.pv2) :is(#dcHero,#epcHero,#inpHero,#isuHero,#libHero,#lvHero,#m5Hero,#pepHero,#prepHero,#v3dHero,#desk>.hero,.content>.hero) {
  min-height: 160px;
  border-radius: 16px;
  padding: 14px 24px 20px;
}
html.ex-hero-hdr:not(.pv2) :is(#dcHero,#epcHero,#inpHero,#isuHero,#libHero,#lvHero,#m5Hero,#pepHero,#prepHero,#v3dHero,#desk>.hero,.content>.hero) h1 {
  font-size: clamp(22px, 2.2vw, 28px) !important;
  font-weight: 700 !important;
  line-height: 1.18 !important;
  letter-spacing: -.015em;
  color: #fff;
}
html.ex-hero-hdr:not(.pv2) :is(#dcHero,#epcHero,#inpHero,#isuHero,#libHero,#lvHero,#m5Hero,#pepHero,#prepHero,#v3dHero,#desk>.hero,.content>.hero) :is(header.top,header.topbar) {
  border-bottom: 1px solid rgba(255, 255, 255, .15);
  gap: 8px;
}
html.ex-hero-hdr:not(.pv2) :is(#dcHero,#epcHero,#inpHero,#isuHero,#libHero,#lvHero,#m5Hero,#pepHero,#prepHero,#v3dHero,#desk>.hero,.content>.hero) :is(header.top,header.topbar) :is(.icon-btn,.pp-btn,.pmo-isi-trig,.dc-gl-btn,.epc-gl-btn,.ms-gl-btn,.pep-gl-btn,.v3d-gl-btn,.lv-gl-btn,.isu-gl-btn,.prp-gl-btn,.inp-gl-btn,.lib-gl-btn,.m5-gl-btn,.wk-gl-btn) {
  min-height: 38px;
  border-radius: 10px;
}
html.ex-hero-hdr:not(.pv2) :is(#dcHero,#epcHero,#inpHero,#isuHero,#libHero,#lvHero,#m5Hero,#pepHero,#prepHero,#v3dHero,#desk>.hero,.content>.hero) :is(.pep-hbtn,.prp-hbtn,.isu-hbtn) {
  min-height: 38px;
  padding: 0 13px;
  border-radius: 10px;
  font-size: 12.5px;
  font-weight: 600;
}
html.ex-hero-hdr:not(.pv2) :is(#dcHero,#epcHero,#inpHero,#isuHero,#libHero,#lvHero,#m5Hero,#pepHero,#prepHero,#v3dHero,#desk>.hero,.content>.hero) :is(.pep-hbtn.pri,.prp-hbtn.pri,.isu-hbtn.pri) {
  background: #fff;
  color: var(--navy, #073b63);
  border-color: #fff;
  font-weight: 700;
}
html[data-theme="dark"].ex-hero-hdr:not(.pv2) :is(#dcHero,#epcHero,#inpHero,#isuHero,#libHero,#lvHero,#m5Hero,#pepHero,#prepHero,#v3dHero,#desk>.hero,.content>.hero) :is(.pep-hbtn.pri,.prp-hbtn.pri,.isu-hbtn.pri,#btnPpt,#xlsx,#docx) {
  background: var(--pri, #1f6db3) !important;
  color: #fff !important;
  border-color: var(--pri, #1f6db3) !important;
}
html[data-theme="dark"].ex-hero-hdr:not(.pv2) :is(#dcHero,#epcHero,#inpHero,#isuHero,#libHero,#lvHero,#m5Hero,#pepHero,#prepHero,#v3dHero,#desk>.hero,.content>.hero) :is(.pep-hbtn.pri,.prp-hbtn.pri,.isu-hbtn.pri,#btnPpt,#xlsx,#docx):hover:not(:disabled) {
  background: var(--pri, #1f6db3) !important;
  color: #fff !important;
  filter: brightness(1.12);
}
@media (min-width: 901px) {
  html.ex-hero-hdr:not(.pv2) :is(#dcHero,#epcHero,#inpHero,#isuHero,#libHero,#lvHero,#m5Hero,#pepHero,#prepHero,#v3dHero,#desk>.hero,.content>.hero) .hamb {
    display: none !important;
  }
}
@media (max-width: 760px) {
  html.ex-hero-hdr:not(.pv2) :is(#dcHero,#epcHero,#inpHero,#isuHero,#libHero,#lvHero,#m5Hero,#pepHero,#prepHero,#v3dHero,#desk>.hero,.content>.hero) {
    min-height: 124px;
    padding: 12px 16px 16px;
    border-radius: 14px;
  }
}
@media (pointer: coarse) {
  html.ex-hero-hdr:not(.pv2) :is(#dcHero,#epcHero,#inpHero,#isuHero,#libHero,#lvHero,#m5Hero,#pepHero,#prepHero,#v3dHero,#desk>.hero,.content>.hero) :is(.pep-hbtn,.prp-hbtn,.isu-hbtn) {
    min-height: 44px;
  }
}

/* 7. Hormati preferensi pengurangan gerak */
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    scroll-behavior: auto !important;
    transition-duration: .01ms !important;
    animation-duration: .01ms !important;
    animation-iteration-count: 1 !important;
  }
}
</style>`;

const HTML_PATCHES = [
  // Dipasang di AccountMenu (tersedia di seluruh halaman dashboard /app?page=*).
  {
    file: 'AccountMenu',
    find: '<script>\n/* ===== Akun KONTRAKTOR:',
    replace: DESIGN_POLISH_CSS + '\n<script>\n/* ===== Akun KONTRAKTOR:',
  },
];

module.exports = { DESIGN_POLISH_CSS, HTML_PATCHES };
