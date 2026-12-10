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

/* 5. Hormati preferensi pengurangan gerak */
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
