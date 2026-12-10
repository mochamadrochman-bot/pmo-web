'use strict';

/**
 * Proyek Persiapan · tampilan bersama (Tahap 3, 9 Des 2026): window.pmoPrepView
 *   timeline(D)        Timeline: kolom Tahapan, Rencana, Realisasi, Progres + batang rencana (hijau), realisasi (biru),
 *                      perkiraan (biru garis putus), garis hari ini.
 *   agendaItems(D,o)   Agenda otomatis (sub-syarat, tahap, target ED) + manual + tindak lanjut isu (opsional).
 *   calendar(D,o)      Kalender Senin–Jumat (bulan atau 2 minggu).
 *   milestone(D,o)     Milestone untuk direksi: tercapai · hari ini · menuju ED + 3 kartu (halaman awal & slide pms).
 *   slide(kind,D)      Slide presentasi (desain 10 Des 2026, prefix ppx-): pms Milestone, ped Kesiapan ED,
 *                      ptl Timeline per syarat, pag Agenda 2 minggu, pew Early work.
 * Dipasang di AccountMenu (tersedia di semua halaman, termasuk mode presentasi) dan dipakai halaman Proyek Persiapan.
 * D = respons GET /api/persiapan/:pid. Prefix CSS: ppv-.
 */

const PREP_VIEW_CSS = String.raw`<style id="ppv-css">
.ppv{--ppv-plan:var(--ok,#14724f);--ppv-act:var(--pri,#0f5fa8);--ppv-line:var(--line,#e0e8f0);--ppv-muted:var(--muted,#5b7085);--ppv-ink:var(--ink,#132b43);--ppv-navy:var(--navy,#073b63);--ppv-tint:var(--tint,#f4f8fc);--ppv-card:var(--card,#fff);color:var(--ppv-ink);font-size:13px}
.ppv *{box-sizing:border-box}
.ppv-tl{display:grid;grid-template-columns:minmax(220px,1.3fr) 120px 120px 92px minmax(380px,3fr);min-width:960px}
.ppv-tl>div{border-bottom:1px solid var(--ppv-line);padding:7px 8px;min-width:0;display:flex;align-items:center}
.ppv-tl .h{font-size:11px;font-weight:700;color:var(--ppv-muted);text-transform:uppercase;letter-spacing:.04em;padding-top:4px;padding-bottom:4px;align-items:flex-end}
.ppv-tl .nm{gap:6px}
.ppv-tl .nm b{color:var(--ppv-navy);font-weight:700}
.ppv-tl .nm.sub{padding-left:24px;color:var(--ppv-ink)}
.ppv-tl .nm small{color:var(--ppv-muted);font-size:11px}
.ppv-tl .top{background:var(--ppv-tint)}
.ppv-tl .nm.crit{box-shadow:inset 3px 0 0 #dc2626}
.ppv-tl .nm,.ppv-tl .h:first-child{position:sticky;left:0;z-index:4;background:var(--ppv-card)}
.ppv-tl .nm.top{background:var(--ppv-tint)}
.ppv-tl>div.dt{display:block;align-self:stretch;padding-top:8px}
.ppv-tl .dt{font-size:12px;white-space:nowrap;font-variant-numeric:tabular-nums}
.ppv-tl .dt small{display:block;color:var(--ppv-muted);font-size:10.5px;white-space:normal;line-height:1.3}
.ppv-tl .pg{gap:6px;font-variant-numeric:tabular-nums;font-size:12px}
.ppv-tl .pg i{display:block;width:38px;height:6px;border-radius:99px;background:var(--soft,#e6eef6);overflow:hidden;position:relative;flex:none}
.ppv-tl .pg i::after{content:"";position:absolute;left:0;top:0;bottom:0;width:var(--w,0%);background:var(--ppv-plan)}
.ppv-tr{position:relative;height:30px;width:100%}
.ppv-tr .wk{position:absolute;top:-8px;bottom:-8px;border-left:1px dashed var(--ppv-line)}
.ppv-tr .td{position:absolute;top:-8px;bottom:-8px;border-left:2px solid #dc2626;z-index:3}
.ppv-tr .b{position:absolute;height:9px;border-radius:3px;min-width:6px}
.ppv-tr .b.p{top:4px;background:var(--ppv-plan);opacity:.85}
.ppv-tr .b.a{top:16px;background:var(--ppv-act)}
.ppv-tr .b.e{top:16px;border:2px dashed var(--ppv-act);background:transparent;height:9px}
.ppv-tr .m{position:absolute;top:8px;width:13px;height:13px;transform:translateX(-6px) rotate(45deg);border-radius:2px;z-index:2}
.ppv-tr .m.p{background:var(--ppv-plan)}.ppv-tr .m.a{background:var(--ppv-act)}.ppv-tr .m.e{border:2px dashed var(--ppv-act);background:var(--ppv-card)}
.ppv-tr .m.t{background:#f59e0b}
.ppv-ax{position:relative;height:30px;width:100%}
.ppv-ax span{position:absolute;bottom:0;text-transform:none;letter-spacing:0;font-weight:600;transform:translateX(-50%);font-size:10.5px;color:var(--ppv-muted);white-space:nowrap}
.ppv-ax span.today{color:#dc2626;font-weight:700;bottom:14px}
.ppv-lg{display:flex;flex-wrap:wrap;gap:14px;font-size:11.5px;color:var(--ppv-muted);margin-top:10px}
.ppv-lg i{display:inline-block;width:18px;height:8px;border-radius:2px;margin-right:5px;vertical-align:0}
.ppv-scroll{overflow-x:auto}
/* kalender */
.ppv-cal{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));border:1px solid var(--ppv-line);border-radius:12px;overflow:hidden;background:var(--ppv-card)}
.ppv-cal .dh{padding:7px 8px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;color:var(--ppv-muted);background:var(--ppv-tint);border-bottom:1px solid var(--ppv-line)}
.ppv-cal .d{min-height:104px;padding:6px;border-right:1px solid var(--ppv-line);border-bottom:1px solid var(--ppv-line);display:flex;flex-direction:column;gap:4px;min-width:0}
.ppv-cal .d:nth-child(5n){border-right:0}
.ppv-cal .d.out{background:var(--ppv-tint);opacity:.6}
.ppv-cal .d.today{box-shadow:inset 0 0 0 2px #dc2626}
.ppv-cal .dn{font-size:11.5px;font-weight:700;color:var(--ppv-muted)}
.ppv-cal .d.today .dn{color:#dc2626}
.ppv-ev{display:block;width:100%;text-align:left;border:0;border-left:3px solid var(--c,#64748b);background:color-mix(in srgb,var(--c,#64748b) 12%,transparent);color:var(--ppv-ink);border-radius:5px;padding:3px 6px;font:inherit;font-size:11.5px;line-height:1.3;cursor:default;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ppv-ev.btn{cursor:pointer}
.ppv-ev.done{opacity:.6;text-decoration:line-through}
.ppv-ev.late{border-left-color:#dc2626}
.ppv-ev small{color:var(--ppv-muted)}
.ppv-cats{display:flex;flex-wrap:wrap;gap:12px;font-size:12px;color:var(--ppv-muted);margin:8px 0}
.ppv-cats i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;vertical-align:-1px}
.ppv-undated{margin-top:0;border:1px solid var(--ppv-line);background:var(--ppv-tint);border-radius:12px;padding:12px 14px}
.ppv-ag-split{display:grid;grid-template-columns:minmax(0,1fr) 280px;gap:14px;align-items:start}
@media (max-width:900px){.ppv-ag-split{grid-template-columns:1fr}}
.ppv-undated h4{margin:0 0 6px;font-size:12.5px;color:var(--ppv-navy)}
.ppv-undated .ppv-ev{white-space:normal;margin-bottom:5px}
.ppv-list .g{margin:10px 0 4px;font-size:12px;font-weight:700;color:var(--ppv-navy)}
.ppv-list .g.today{color:#dc2626}
.ppv-list .ppv-ev{white-space:normal;margin-bottom:5px;padding:7px 9px;font-size:13px}
/* slide */
.ppv-sl{padding:4px 6px}
.ppv-sl h3{margin:0 0 10px;font-size:20px;color:var(--ppv-navy)}
.ppv-kp{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-bottom:14px}
.ppv-kp div{border:1px solid var(--ppv-line);border-radius:12px;padding:10px 12px;background:var(--ppv-tint)}
.ppv-kp small{display:block;font-size:11.5px;color:var(--ppv-muted);font-weight:600}
.ppv-kp b{display:block;font-size:22px;color:var(--ppv-navy)}
.ppv-kp em{font-style:normal;font-size:11.5px;color:var(--ppv-muted)}
.ppv-tb{width:100%;border-collapse:collapse;font-size:13px}
.ppv-tb th{text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:var(--ppv-muted);padding:6px 8px;border-bottom:1px solid var(--ppv-line)}
.ppv-tb td{padding:7px 8px;border-bottom:1px solid var(--ppv-line);vertical-align:top}
.ppv-tb td small{display:block;color:var(--ppv-muted);font-size:11px}
.ppv-b{display:inline-flex;padding:1px 8px;border-radius:99px;font-size:12px;font-weight:700;white-space:nowrap;background:var(--soft,#e8f3fb);color:var(--pri-ink,#0f5fa8)}
.ppv-b.ok{background:#dcf5ec;color:#0e7a56}.ppv-b.warn{background:#fef3c7;color:#9a5b00}.ppv-b.bad{background:#fee4e2;color:#b42318}.ppv-b.mute{background:#eef2f6;color:#5b7085}.ppv-b.crit{background:#dc2626;color:#fff}
html[data-theme="dark"] .ppv-b.ok{background:rgba(16,185,129,.16);color:#34d399}html[data-theme="dark"] .ppv-b.warn{background:rgba(245,158,11,.16);color:#fbbf24}html[data-theme="dark"] .ppv-b.bad{background:rgba(239,68,68,.16);color:#f87171}html[data-theme="dark"] .ppv-b.mute{background:rgba(148,163,184,.14);color:#cbd5e1}
.ppv-empty{padding:24px 8px;text-align:center;color:var(--ppv-muted)}
@media (max-width:760px){.ppv-cal .d{min-height:72px}.ppv-kp{grid-template-columns:repeat(2,minmax(0,1fr))}}
/* ---- Milestone ala slide direksi (jalur tercapai → hari ini → menuju ED) ---- */
.ppv-ms{--ms-ok:#16a34a;--ms-okbg:#e8f5ec;--ms-nx:#a16207;--ms-nxbg:#fff7e0;--ms-bad:#dc2626}
html[data-theme="dark"] .ppv-ms{--ms-ok:#34d399;--ms-okbg:rgba(16,185,129,.13);--ms-nx:#fbbf24;--ms-nxbg:rgba(245,158,11,.13)}
.ppv-ms-head{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 12px;margin:0 0 10px}
.ppv-ms-head b{font-size:16px;color:var(--ppv-navy)}.ppv-ms-head i{font-size:12.5px;color:var(--ppv-muted)}
.ppv-ms-wrap{overflow-x:auto;padding-bottom:4px}
.ppv-ms-trk{display:grid;grid-auto-flow:column;grid-template-rows:auto 46px auto;min-width:100%;position:relative}
.ppv-ms-col{display:contents}
.ppv-ms-c{display:flex;flex-direction:column;align-items:center;min-width:112px;padding:0 4px}
.ppv-ms-c.top{justify-content:flex-end;grid-row:1}.ppv-ms-c.bot{justify-content:flex-start;grid-row:3}
.ppv-ms-box{width:100%;max-width:170px;border-radius:9px;padding:7px 8px;text-align:center;background:var(--ms-okbg);font-size:11.5px;line-height:1.3;color:var(--ppv-ink)}
.ppv-ms-box b{display:block;font-size:12px;font-weight:700}.ppv-ms-box small{display:block;color:var(--ppv-muted);font-size:10.5px;margin-top:2px}
.ppv-ms-box.nx{background:var(--ms-nxbg)}.ppv-ms-box.crit{box-shadow:inset 0 0 0 1.5px var(--ms-bad)}.ppv-ms-box.ed{background:var(--ms-nxbg);box-shadow:inset 0 0 0 1.5px var(--ms-nx)}
.ppv-ms-d{font-weight:700;font-size:13px;margin:5px 0 2px;color:var(--ms-ok);white-space:nowrap}.ppv-ms-d.nx{color:var(--ms-nx)}
.ppv-ms-tick{width:2px;height:8px;background:var(--ppv-line)}
.ppv-ms-mid{grid-row:2;position:relative;display:flex;align-items:center;justify-content:center}
.ppv-ms-mid::before{content:"";position:absolute;left:0;right:0;top:50%;height:4px;margin-top:-2px;background:var(--ms-ok);opacity:.55}
.ppv-ms-mid.nx::before{background:repeating-linear-gradient(90deg,var(--ms-nx) 0 10px,transparent 10px 16px);opacity:.7}
.ppv-ms-mid.first::before{left:50%}.ppv-ms-mid.last::before{right:50%}
.ppv-ms-dot{position:relative;z-index:1;width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:var(--ms-ok);color:#fff;font-size:15px;font-weight:700;box-shadow:0 0 0 3px var(--ppv-card)}
.ppv-ms-dot.nx{background:var(--ppv-card);border:3px solid var(--ms-nx);color:var(--ms-nx)}
.ppv-ms-dot.ed{width:36px;height:36px;background:var(--ms-nx);border:0;color:#fff;font-size:11px}
.ppv-ms-dot.late{background:var(--ms-bad)}
.ppv-ms-today{grid-row:1/4;position:relative;min-width:44px;display:flex;flex-direction:column;align-items:center;justify-content:center}
.ppv-ms-today::before{content:"";position:absolute;top:10%;bottom:8%;left:50%;border-left:2px dashed var(--ms-bad)}
.ppv-ms-today span{position:relative;margin-top:96px;background:var(--ppv-card);color:var(--ms-bad);font-size:11px;font-weight:700;padding:1px 3px;white-space:nowrap}
.ppv-ms-more{font-size:11.5px;color:var(--ppv-muted);margin:4px 0 0}
.ppv-ms-cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-top:14px}
.ppv-ms-card{border-radius:12px;padding:12px 14px 12px 16px;background:var(--ms-okbg);border-left:5px solid var(--ms-ok)}
.ppv-ms-card.run{border-left-color:#0f766e}.ppv-ms-card.ed{background:var(--ms-nxbg);border-left-color:var(--ms-nx)}.ppv-ms-card.ed.bad{border-left-color:var(--ms-bad)}
.ppv-ms-card b{display:block;font-size:14.5px;color:var(--ppv-ink);margin-bottom:3px}.ppv-ms-card.ed b{color:var(--ms-nx)}.ppv-ms-card.ed.bad b{color:var(--ms-bad)}
.ppv-ms-card p{margin:0;font-size:12.5px;line-height:1.45;color:var(--ppv-ink)}
.ppv-ms-list{display:none}
@media (max-width:760px){
  .ppv-ms-wrap{display:none}.ppv-ms-list{display:block;position:relative;padding-left:22px}
  .ppv-ms-list::before{content:"";position:absolute;left:8px;top:6px;bottom:6px;width:3px;background:var(--ms-ok);opacity:.5}
  .ppv-ms-li{position:relative;padding:4px 0 10px}.ppv-ms-li::before{content:"";position:absolute;left:-20px;top:7px;width:13px;height:13px;border-radius:50%;background:var(--ms-ok)}
  .ppv-ms-li.nx::before{background:var(--ppv-card);border:3px solid var(--ms-nx);width:9px;height:9px}
  .ppv-ms-li b{font-size:12.5px;color:var(--ms-ok)}.ppv-ms-li.nx b{color:var(--ms-nx)}.ppv-ms-li>span{display:block;font-size:13px}.ppv-ms-li .ppv-b{display:inline-flex;margin-left:4px}.ppv-ms-li small{color:var(--ppv-muted);font-size:11.5px}
  .ppv-ms-li.today{color:var(--ms-bad);font-weight:700;font-size:12px;padding:0 0 8px}.ppv-ms-li.today::before{background:var(--ms-bad);border:0;width:13px;height:3px;top:8px;border-radius:0}
  .ppv-ms-cards{grid-template-columns:1fr}
}
/* ---- Slide presentasi Proyek Persiapan (desain 10 Des 2026): prefix ppx- ---- */
.ppx{min-width:1180px;--x-ok:#059669;--x-warn:#d97706;--x-bad:#dc2626;--x-pri:var(--pri,#0f5fa8);--x-gray:#94a3b8;--x-soft:var(--soft,#eef2f7);font-size:14px;display:flex;flex-direction:column;gap:16px;padding:2px 2px 6px}
html[data-theme="dark"] .ppx{--x-ok:#34d399;--x-warn:#fbbf24;--x-bad:#f87171;--x-gray:#64748b;--x-soft:rgba(148,163,184,.18)}
.ppx-hd{display:flex;align-items:center;gap:12px;flex-wrap:wrap;font-size:13px;color:var(--ppv-muted)}
.ppx-hd>span:first-child{font-weight:600}
.ppx-hd .r{margin-left:auto;display:flex;gap:16px;align-items:center;flex-wrap:wrap}
.ppx-pill{margin-left:auto;display:inline-flex;align-items:center;gap:7px;padding:6px 13px;border-radius:999px;font-weight:700;font-size:13px;background:color-mix(in srgb,var(--c) 12%,transparent);color:var(--c);--c:var(--x-gray);white-space:nowrap}
.ppx-pill i{width:8px;height:8px;border-radius:50%;background:currentColor}
.ppx-pill.ok{--c:var(--x-ok)}.ppx-pill.warn{--c:var(--x-warn)}.ppx-pill.bad{--c:var(--x-bad)}
.ppx-c{border:1px solid var(--ppv-line);border-radius:14px;padding:14px 18px;background:var(--ppv-card);min-width:0}
.ppx-c small,.ppx-k{display:block;font-size:11.5px;letter-spacing:.08em;text-transform:uppercase;color:var(--ppv-muted);font-weight:700}
.ppx-c b{display:block;font-size:30px;font-weight:700;color:var(--ppv-navy);line-height:1.15;margin-top:2px;font-variant-numeric:tabular-nums}
.ppx-c b span{font-size:20px;color:var(--ppv-muted)}
.ppx-c b.bad{color:var(--x-bad)}.ppx-c b.ok{color:var(--x-ok)}
.ppx-c em{display:block;font-style:normal;font-size:12.5px;color:var(--ppv-muted);margin-top:3px}
.ppx-c p{margin:6px 0 0;font-size:14px;font-weight:700;line-height:1.4;color:var(--ppv-ink)}
.ppx-kp4{display:grid;grid-template-columns:1.25fr 1fr 1fr 1fr;gap:14px}
.ppx-cd{background:linear-gradient(135deg,var(--pmo-side,#073b63),var(--pri,#0f5fa8));border:0}
.ppx-cd small{color:#bfe3ff}.ppx-cd b{color:#fff;font-size:40px}.ppx-cd em{color:#d9ecfa}
.ppx-pb{height:8px;border-radius:8px;background:var(--x-soft);overflow:hidden;margin-top:10px}
.ppx-pb i{display:block;height:100%;background:var(--c,var(--x-ok));border-radius:8px}
.ppx-tag{display:inline-flex;font-size:11px;font-weight:700;padding:2px 8px;border-radius:6px;white-space:nowrap;vertical-align:1px;background:color-mix(in srgb,var(--c) 14%,transparent);color:var(--c);--c:var(--ppv-muted)}
.ppx-tag.ok{--c:var(--x-ok)}.ppx-tag.warn{--c:var(--x-warn)}.ppx-tag.bad{--c:var(--x-bad)}
/* milestone */
.ppx-rail{position:relative;height:250px}
.ppx-rail .ln,.ppx-rail .fl{position:absolute;top:126px;height:8px;border-radius:8px;background:var(--x-soft)}
.ppx-rail .fl{background:linear-gradient(90deg,#059669,#10b981)}
.ppx-rail .gp{position:absolute;top:120px;height:20px;border-radius:6px;border:1px dashed var(--x-bad);background:repeating-linear-gradient(45deg,color-mix(in srgb,var(--x-bad) 20%,transparent) 0 6px,color-mix(in srgb,var(--x-bad) 6%,transparent) 6px 12px)}
.ppx-rail .td{position:absolute;top:30px;bottom:18px;border-left:2px dashed var(--x-bad)}
.ppx-rail .td span{position:absolute;top:-4px;left:-32px;width:64px;text-align:center;font-size:11px;font-weight:700;color:#fff;background:var(--x-bad);border-radius:6px;padding:2px 0}
.ppx-nd{position:absolute;top:114px;transform:translateX(-50%);width:0;display:flex;justify-content:center;--nc:var(--x-gray);color:var(--nc)}
.ppx-nd>i{flex:none;width:32px;height:32px;border-radius:50%;display:grid;place-items:center;font-style:normal;font-size:14px;font-weight:700;color:#fff;background:var(--nc);border:4px solid var(--ppv-card);box-shadow:0 0 0 2px var(--nc)}
.ppx-nd.done{--nc:var(--x-ok)}
.ppx-nd.now{--nc:var(--x-pri)}.ppx-nd.now>i{box-shadow:0 0 0 2px var(--nc),0 0 0 9px color-mix(in srgb,var(--nc) 16%,transparent)}
.ppx-nd.next>i{background:var(--ppv-card);color:var(--nc)}
.ppx-nd.crit{--nc:var(--x-bad)}
.ppx-nd.tgt{--nc:var(--ppv-navy)}.ppx-nd.tgt>i{border-radius:8px;transform:rotate(45deg)}.ppx-nd.tgt>i>u{transform:rotate(-45deg);text-decoration:none}
.ppx-nd.est{--nc:var(--x-bad)}
.ppx-nd .lb{position:absolute;width:156px;left:-78px;text-align:center;line-height:1.25}
.ppx-nd .lb.up{bottom:46px}.ppx-nd .lb.dn{top:46px}
.ppx-nd .lb b{display:block;font-size:13px;font-weight:700;color:inherit}
.ppx-nd.next .lb b{color:var(--ppv-muted)}.ppx-nd.next.crit .lb b{color:var(--x-bad)}
.ppx-nd .lb span{display:block;font-size:13px;font-weight:600;color:var(--ppv-ink);margin-top:2px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.ppx-nd .lb small{display:block;font-size:11.5px;color:var(--ppv-muted);margin-top:2px}
.ppx-3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}
.ppx-3 .ppx-c{border-left:5px solid var(--c);background:color-mix(in srgb,var(--c) 5%,var(--ppv-card))}
.ppx-3 h4{margin:0 0 6px;font-size:15px;color:var(--c)}
.ppx-3 ul{margin:0;padding-left:18px}.ppx-3 li{font-size:13.5px;line-height:1.45}
/* kesiapan */
.ppx-ks{display:grid;grid-template-columns:340px minmax(0,1fr);gap:20px}
.ppx-ring{position:relative;width:190px;height:190px;margin:16px auto 10px}
.ppx-ring svg{display:block}
.ppx-ring>div{position:absolute;inset:0;display:grid;place-items:center;text-align:center}
.ppx-ring>div b{font-size:44px;line-height:1;margin:0}
.ppx-ring>div em{font-size:13px;margin-top:6px}
.ppx-cmp{position:relative;height:70px;margin-top:18px}
.ppx-cmp .ax{position:absolute;left:0;right:0;top:34px;height:4px;background:var(--x-soft);border-radius:4px}
.ppx-cmp .gp{position:absolute;top:30px;height:12px;border-radius:4px;background:color-mix(in srgb,var(--c) 22%,transparent)}
.ppx-cmp .mk{position:absolute;top:16px;transform:translateX(-50%);text-align:center;font-size:11.5px;font-weight:700;white-space:nowrap;color:var(--c)}
.ppx-cmp .mk i{display:block;width:12px;height:12px;border-radius:50%;margin:5px auto;border:3px solid var(--ppv-card);box-shadow:0 0 0 2px currentColor;background:currentColor}
.ppx-sy{display:flex;flex-direction:column;gap:12px}
.ppx-sr{display:grid;grid-template-columns:6px minmax(0,1fr) 190px 112px;gap:14px;align-items:center;border:1px solid var(--ppv-line);border-radius:12px;padding:16px 16px 16px 0;overflow:hidden;background:var(--ppv-card)}
.ppx-sr>i{align-self:stretch;background:var(--c);margin:-16px 0}
.ppx-sr .nm{font-weight:700;font-size:16px;color:var(--ppv-ink)}
.ppx-sr .ss{font-size:12px;color:var(--ppv-muted);margin-top:3px}
.ppx-sr .dt{text-align:right;font-size:14px;font-weight:700}.ppx-sr .dt.bad{color:var(--x-bad)}
.ppx-sr .dt small{display:block;font-weight:500;font-size:11.5px;color:var(--ppv-muted)}
.ppx-sy.dense{gap:7px}.ppx-sy.dense .ppx-sr{padding:9px 16px 9px 0}.ppx-sy.dense .ppx-sr>i{margin:-9px 0}.ppx-sy.dense .nm{font-size:14.5px}
.ppx-iss{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.ppx-iss span.ch{font-size:12.5px;border-radius:999px;padding:5px 12px;font-weight:600;background:color-mix(in srgb,var(--c) 12%,transparent);color:var(--c);border:1px solid color-mix(in srgb,var(--c) 35%,transparent)}
/* timeline */
.ppx-lg{display:inline-flex;align-items:center;font-size:12px;color:var(--ppv-muted)}
.ppx-lg i{display:inline-block;width:22px;height:9px;border-radius:5px;margin-right:6px}
.ppx-gt{display:grid;grid-template-columns:320px minmax(0,1fr);border:1px solid var(--ppv-line);border-radius:14px;overflow:hidden;background:var(--ppv-card)}
.ppx-gt .hd{height:44px;background:var(--ppv-tint);border-bottom:1px solid var(--ppv-line);font-size:11.5px;font-weight:700;color:var(--ppv-muted);display:flex;align-items:center;padding:0 16px;letter-spacing:.06em;text-transform:uppercase}
.ppx-gt .rw{border-bottom:1px solid var(--ppv-line);display:flex;align-items:center;gap:10px;padding:0 14px 0 16px}
.ppx-gt .rw:last-child{border-bottom:0}
.ppx-gt .rw b{display:block;font-size:13.5px;line-height:1.2;color:var(--ppv-ink);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ppx-gt .rw small{display:block;font-size:11.5px;color:var(--ppv-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ppx-gt .rw>div{min-width:0;flex:1}
.ppx-gt .rw.crit{box-shadow:inset 3px 0 0 var(--x-bad)}
.ppx-gt .ch{position:relative;border-left:1px solid var(--ppv-line)}
.ppx-gt .mo{position:absolute;top:0;height:44px;font-size:11.5px;font-weight:700;color:var(--ppv-muted);display:flex;align-items:center;padding-left:7px;border-left:1px solid var(--ppv-line);white-space:nowrap}
.ppx-gt .gl{position:absolute;top:44px;bottom:0;border-left:1px solid color-mix(in srgb,var(--ppv-line) 60%,transparent)}
.ppx-gt .br{position:absolute;height:16px;border-radius:8px;min-width:10px}
.ppx-gt .br.a{background:var(--x-ok)}
.ppx-gt .br.p{background:var(--x-pri)}
.ppx-gt .br.e{background:repeating-linear-gradient(90deg,color-mix(in srgb,var(--x-pri) 38%,transparent) 0 8px,color-mix(in srgb,var(--x-pri) 12%,transparent) 8px 14px);border:1px dashed var(--x-pri)}
.ppx-gt .br.cr{box-shadow:0 0 0 2px var(--x-bad)}
.ppx-gt .br.h{background:repeating-linear-gradient(45deg,color-mix(in srgb,var(--x-bad) 20%,transparent) 0 6px,color-mix(in srgb,var(--x-bad) 6%,transparent) 6px 12px);border-radius:6px}
.ppx-gt .dm{position:absolute;width:14px;height:14px;border-radius:50%;transform:translateX(-7px);background:var(--x-ok)}
.ppx-gt .dm.t{background:var(--ppv-navy);border-radius:3px;transform:translateX(-7px) rotate(45deg)}
.ppx-gt .vl{position:absolute;top:44px;bottom:0;width:0;z-index:2}
.ppx-gt .vl span{position:absolute;top:6px;transform:translateX(-50%);font-size:11px;font-weight:700;color:#fff;border-radius:6px;padding:2px 8px;white-space:nowrap}
.ppx-gt .vl.td{border-left:2px solid var(--x-bad)}.ppx-gt .vl.td span{background:var(--x-bad)}
.ppx-gt .vl.tg{border-left:2px dashed var(--ppv-navy)}.ppx-gt .vl.tg span{background:var(--ppv-navy);color:var(--ppv-card)}
.ppx-gt .vl.pe{border-left:2px dashed var(--x-bad)}.ppx-gt .vl.pe span{background:var(--ppv-card);color:var(--x-bad);border:1.5px solid var(--x-bad)}
/* agenda */
.ppx-ag{display:grid;grid-template-columns:minmax(0,1fr) 280px;gap:18px}
.ppx-wl{font-size:12.5px;font-weight:700;color:var(--ppv-navy);margin:0 0 8px}
.ppx-wk{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px}
.ppx-wk h5{margin:0 0 6px;font-size:12px;color:var(--ppv-muted);text-transform:uppercase;letter-spacing:.08em;display:flex;justify-content:space-between}
.ppx-wk h5 b{color:var(--ppv-navy);font-size:15px;letter-spacing:0}
.ppx-day{border-radius:12px;background:var(--ppv-tint);padding:8px;min-height:190px;display:flex;flex-direction:column;gap:6px}
.ppx-day.td{background:color-mix(in srgb,var(--x-pri) 9%,var(--ppv-card));box-shadow:inset 0 0 0 2px var(--x-pri)}
.ppx-ev{background:var(--ppv-card);border-radius:9px;padding:7px 9px;font-size:12px;font-weight:600;line-height:1.3;border-left:4px solid var(--c,#64748b);box-shadow:0 1px 2px rgba(15,34,53,.07);color:var(--ppv-ink);overflow-wrap:anywhere}
.ppx-ev small,.ppx-c .ppx-ev small{display:block;font-weight:500;color:var(--ppv-muted);font-size:11px;margin-top:2px;text-transform:none;letter-spacing:0}
.ppx-ev.done{opacity:.55;text-decoration:line-through}
.ppx-ev.cr{--c:var(--x-bad);background:color-mix(in srgb,var(--x-bad) 6%,var(--ppv-card))}
.ppx-ev.un{--c:var(--x-warn);background:color-mix(in srgb,var(--x-warn) 8%,var(--ppv-card));margin-bottom:6px}
.ppx-more{font-size:11.5px;color:var(--ppv-muted);padding:0 4px}
.ppx-ag h4{margin:0 0 8px;font-size:14px;color:var(--ppv-navy)}
/* early work */
.ppx-ew{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}
.ppx-ew .ppx-c{display:flex;flex-direction:column;gap:9px}
.ppx-ew .hh{display:flex;align-items:center;gap:8px}
.ppx-ew .hh strong{font-size:15px;color:var(--ppv-navy);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ppx-ew .hh .ppx-pill{font-size:11.5px;padding:4px 10px}
.ppx-two{display:grid;grid-template-columns:66px minmax(0,1fr) 46px;align-items:center;gap:4px 8px;font-size:12px;color:var(--ppv-muted)}
.ppx-two .ppx-pb{margin:0}.ppx-two em{font-style:normal;text-align:right;font-weight:700;color:var(--ppv-ink)}
.ppx-sc{display:block;width:100%;border-radius:8px;background:linear-gradient(color-mix(in srgb,var(--ppv-line) 70%,transparent) 1px,transparent 1px) 0 0/100% 25%}
.ppx-ax{display:flex;justify-content:space-between;font-size:11px;color:var(--ppv-muted);margin-top:-4px}
.ppx-ph{display:grid;place-items:center;text-align:center;border-radius:10px;background:var(--ppv-tint);font-size:12.5px;color:var(--ppv-muted);padding:10px}
.ppx-ew .ft{font-size:12px;color:var(--ppv-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
</style>`;

const PREP_VIEW_JS = String.raw`<script id="ppv-js">
(function(){
  if(window.pmoPrepView)return;
  var BL=['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
  var HR=['Sen','Sel','Rab','Kam','Jum','Sab','Min'];
  var DAY=864e5;
  function esc(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  function ok(s){return /^\d{4}-\d{2}-\d{2}$/.test(String(s||''))}
  function ms(s){return Date.parse(s+'T00:00:00Z')}
  function ymd(n){return new Date(n).toISOString().slice(0,10)}
  function add(s,n){return ymd(ms(s)+n*DAY)}
  function fd(s){if(!ok(s))return '';var m=s.split('-');return (+m[2])+' '+BL[+m[1]-1]}
  function fdy(s){if(!ok(s))return '';var m=s.split('-');return (+m[2])+' '+BL[+m[1]-1]+' '+m[0]}
  function dow(s){return (new Date(ms(s)).getUTCDay()+6)%7}  // 0 = Senin
  function mn(a,b){return !a?b:!b?a:(a<b?a:b)}
  function mx(a,b){return !a?b:!b?a:(a>b?a:b)}
  function stB(s){var c=s==='Selesai'?'ok':s==='Terhambat'?'bad':s==='Proses'?'warn':'mute';return '<span class="ppv-b '+c+'">'+esc(s)+'</span>'}

  /* ---------- timeline ---------- */
  function row(s,sub){
    var subs=s.subs||[];
    var r={name:s.name,sub:!!sub,status:s.status,critical:!!s.critical,pic:s.pic};
    if(!sub&&subs.length){
      subs.forEach(function(x){r.ps=mn(r.ps,x.planStart||x.planEnd);r.pe=mx(r.pe,x.planEnd);r.as=mn(r.as,x.actStart||(x.status==='Selesai'?x.actEnd:''));if(x.status==='Selesai')r.ae=mx(r.ae,x.actEnd)});
      if(s.status!=='Selesai')r.ae='';
      r.prog=s.progress.total?Math.round(s.progress.done/s.progress.total*100):0;
      r.progTxt=s.progress.done+'/'+s.progress.total;
    }else{
      r.ps=s.planStart||s.planEnd;r.pe=s.planEnd;r.as=s.actStart||(s.status==='Selesai'?s.actEnd:'');r.ae=s.status==='Selesai'?s.actEnd:'';
      r.prog=s.status==='Selesai'?100:0;r.progTxt=r.prog+'%';
    }
    r.est=s.status==='Selesai'?'':s.est||'';r.unsure=!!s.unsure&&s.status!=='Selesai';r.late=!!s.late;
    return r;
  }
  function rows(D){
    var R=[],p=D.prep||{},S=D.summary||{};
    if(p.tglPemenang)R.push({name:'Pemenang ditetapkan',ms:true,top:true,pe:p.tglPemenang,ae:p.tglPemenang,prog:100,progTxt:'100%',status:'Selesai'});
    if(p.tglKontrak)R.push({name:'Tanda tangan kontrak',ms:true,top:true,pe:p.tglKontrak,ae:p.tglKontrak,prog:100,progTxt:'100%',status:'Selesai'});
    (D.steps||[]).forEach(function(s){var r=row(s,false);r.top=true;R.push(r);(s.subs||[]).forEach(function(x){R.push(row(x,true))})});
    R.push({name:'Effective Date',ms:true,top:true,ed:true,pe:S.rencana||'',target:S.target,est:S.level==='siap'?'':S.perkiraan,ae:p.edAktual||'',unsure:!!S.sementara,
      prog:S.syaratTotal?Math.round(S.syaratDone/S.syaratTotal*100):0,progTxt:S.syaratDone+'/'+S.syaratTotal,status:p.edAktual?'Selesai':'',critical:false});
    return R;
  }
  function timeline(D,opts){
    opts=opts||{};var mode=opts.mode||'all';
    var R=rows(D),t=D.today,lo='',hi='';
    if(mode==='top')R=R.filter(function(r){return r.top});
    else if(mode==='crit')R=R.filter(function(r){return r.ms||r.critical});
    R.forEach(function(r){[r.ps,r.pe,r.as,r.ae,r.est,r.target].forEach(function(d){if(ok(d)){lo=mn(lo,d);hi=mx(hi,d)}})});
    if(!lo)return '<div class="ppv-empty">Belum ada tanggal untuk digambar. Isi rencana sub-syarat dulu.</div>';
    lo=mn(lo,t);hi=mx(hi,t);
    lo=add(lo,-dow(lo)-0);hi=add(hi,6-dow(hi)+1);   // mulai Senin, akhir setelah Minggu
    var span=Math.max(7,(ms(hi)-ms(lo))/DAY);
    function x(d){return ((ms(d)-ms(lo))/DAY/span*100).toFixed(3)+'%'}
    function w(a,b){return Math.max(.6,((ms(b)-ms(a))/DAY+1)/span*100).toFixed(3)+'%'}
    var ticks='',axis='',k=0;
    for(var d=lo;d<=hi;d=add(d,7)){ticks+='<span class="wk" style="left:'+x(d)+'"></span>';if(span<=120||k%2===0)axis+='<span style="left:'+x(d)+'">'+fd(d)+'</span>';k++}
    var today='<span class="td" style="left:'+x(t)+'" title="Hari ini"></span>';
    axis+='<span class="today" style="left:'+x(t)+'">Hari ini</span>';
    var leg='<div class="ppv-lg" style="margin:0 0 10px"><span><i style="background:var(--ppv-plan)"></i>Rencana</span><span><i style="background:var(--ppv-act)"></i>Realisasi</span><span><i style="border:2px dashed var(--ppv-act);height:9px"></i>Perkiraan</span><span><i style="background:#f59e0b;width:10px;height:10px;transform:rotate(45deg)"></i>Target ED</span><span><i style="background:#dc2626;width:2px;height:12px"></i>Hari ini</span></div>';
    var h='<div class="ppv">'+leg+'<div class="ppv-scroll"><div class="ppv-tl">'
      +'<div class="h">Tahapan</div><div class="h">Rencana</div><div class="h">Realisasi</div><div class="h">Progres</div><div class="h" style="display:block;padding:0"><div class="ppv-ax">'+axis+'</div></div>';
    R.forEach(function(r){
      var cls=(r.top?' top':'')+(r.critical?' crit':'');
      var bars=ticks+today;
      if(r.ms){
        if(r.pe)bars+='<span class="m p" style="left:'+x(r.pe)+'" title="Rencana '+esc(fdy(r.pe))+'"></span>';
        if(r.target)bars+='<span class="m t" style="left:'+x(r.target)+'" title="Target '+esc(fdy(r.target))+'"></span>';
        if(r.est)bars+='<span class="m e" style="left:'+x(r.est)+'" title="Perkiraan '+esc(fdy(r.est))+'"></span>';
        if(r.ae)bars+='<span class="m a" style="left:'+x(r.ae)+'" title="Realisasi '+esc(fdy(r.ae))+'"></span>';
      }else{
        if(r.pe)bars+='<span class="b p" style="left:'+x(r.ps||r.pe)+';width:'+w(r.ps||r.pe,r.pe)+'" title="Rencana '+esc(fd(r.ps)+(r.ps&&r.ps!==r.pe?' – ':'')+(r.ps!==r.pe?fd(r.pe):''))+'"></span>';
        if(r.as||r.ae){var a0=r.as||r.ae,a1=r.ae||(t>a0?t:a0);bars+='<span class="b a" style="left:'+x(a0)+';width:'+w(a0,a1)+'" title="Realisasi '+esc(fd(a0)+(a1!==a0?' – '+fd(a1):''))+'"></span>'}
        if(r.est&&r.status!=='Selesai'){var e0=r.ae?'':(r.as&&r.as<t?t:(r.as||mx(r.ps||r.est,t)));if(!e0||e0>r.est)e0=r.est;bars+='<span class="b e" style="left:'+x(e0)+';width:'+w(e0,r.est)+'" title="Perkiraan selesai '+esc(fd(r.est))+(r.unsure?' (belum pasti)':'')+'"></span>'}
      }
      var plan=r.ed?(r.pe?fd(r.pe)+'<small>rencana awal</small>':'')+(r.target?'<small>target '+fd(r.target)+'</small>':''):(r.pe?(r.ps&&r.ps!==r.pe?fd(r.ps)+' – '+fd(r.pe):fd(r.pe)):'—');
      var real=r.ae?fd(r.ae):r.as?'Berjalan<small>sejak '+fd(r.as)+'</small>':r.est?'–<small>perkiraan '+fd(r.est)+(r.unsure?', belum pasti':'')+'</small>':'–';
      h+='<div class="nm'+(r.sub?' sub':'')+cls+'">'+(r.sub?esc(r.name):'<b>'+esc(r.name)+'</b>')+(r.critical?' <span class="ppv-b crit">Kritis</span>':'')+'</div>'
        +'<div class="dt'+cls+'">'+plan+'</div><div class="dt'+cls+'">'+real+'</div>'
        +'<div class="pg'+cls+'"><i style="--w:'+(r.prog||0)+'%"></i>'+esc(r.progTxt||'')+'</div>'
        +'<div class="'+cls.trim()+'"><div class="ppv-tr">'+bars+'</div></div>';
    });
    h+='</div></div></div>';
    return h;
  }

  /* ---------- agenda ---------- */
  var DEF_CATS=[{key:'lap',name:'Lapangan & kontraktor',color:'#0891b2'},{key:'syarat',name:'Syarat ED',color:'#7c3aed'},{key:'tim',name:'Agenda tim',color:'#ea580c'},{key:'ed',name:'Effective Date',color:'#dc2626'}];
  function cats(D){var c=(D.agenda&&D.agenda.cats)||[];return DEF_CATS.map(function(d){var f=c.find(function(x){return x.key===d.key});return {key:d.key,name:(f&&f.name)||d.name,color:d.color}})}
  function agendaItems(D,o){
    o=o||{};var dated=[],undated=[],t=D.today,S=D.summary||{},p=D.prep||{};
    (D.steps||[]).forEach(function(s){
      var list=s.subs&&s.subs.length?s.subs:[s];
      list.forEach(function(x){
        var done=x.status==='Selesai',d=done?x.actEnd:(x.updEnd||x.planEnd);
        var it={title:x.name,sub:list===s.subs?s.name:'',cat:'syarat',kind:'step',id:x.id,done:done,critical:!!x.critical,late:!done&&!!d&&d<t,pic:x.pic};
        if(!done&&(x.updUnsure||!d)){it.note=x.updUnsure?'belum pasti':'belum ada tanggal';undated.push(it)}else if(d){it.date=d;dated.push(it)}
      });
    });
    if(p.tglPemenang)dated.push({title:'Pemenang ditetapkan',cat:'tim',kind:'phase',date:p.tglPemenang,done:true});
    if(p.tglKontrak)dated.push({title:'Tanda tangan kontrak',cat:'tim',kind:'phase',date:p.tglKontrak,done:true});
    if(S.target)dated.push({title:'Target Effective Date',cat:'ed',kind:'ed',date:S.target,done:!!p.edAktual});
    if(S.perkiraan&&S.perkiraan!==S.target&&S.level!=='siap')dated.push({title:'Perkiraan Effective Date'+(S.sementara?' (sementara)':''),cat:'ed',kind:'ed',date:S.perkiraan});
    ((D.agenda&&D.agenda.items)||[]).forEach(function(a){
      var it={title:a.title,cat:a.kategori,kind:'manual',id:a.id,pic:a.pic,note:a.note};
      if(a.unsure||!a.start){it.note=(a.note?a.note+' · ':'')+(a.unsure?'belum pasti':'belum ada tanggal');undated.push(it)}else{it.date=a.start;it.end=a.end&&a.end>a.start?a.end:'';dated.push(it)}
    });
    if(o.actions)((D.agenda&&D.agenda.actions)||[]).forEach(function(a){if(a.target)dated.push({title:'Tindak lanjut: '+a.title,sub:a.issue,cat:'syarat',kind:'action',issueId:a.issueId,date:a.target,late:a.target<t,pic:a.pic})});
    dated.sort(function(a,b){return a.date.localeCompare(b.date)});
    return {dated:dated,undated:undated};
  }
  function evHtml(e,C,day){
    var c=(C.find(function(x){return x.key===e.cat})||C[2]).color;
    var lbl=esc(e.title)+(e.sub?' · '+esc(e.sub):'')+(e.pic?' · '+esc(e.pic):'')+(day?' ('+day+')':'')+(e.note?' · '+esc(e.note):'');
    var data=e.kind==='manual'?' data-ag="'+e.id+'"':e.kind==='step'?' data-st="'+e.id+'"':e.kind==='action'?' data-is="'+e.issueId+'"':'';
    return '<button type="button" class="ppv-ev'+(data?' btn':'')+(e.done?' done':'')+(e.late?' late':'')+'" style="--c:'+c+'"'+data+' title="'+lbl.replace(/<[^>]+>/g,'')+'">'+(e.critical?'● ':'')+esc(e.title)+(day?' <small>('+day+')</small>':'')+'</button>';
  }
  /** o: {month:'YYYY-MM-01'} atau {from:'YYYY-MM-DD', weeks:n}; o.actions; o.list (tampilan daftar untuk ponsel). */
  function calendar(D,o){
    o=o||{};var C=cats(D),A=agendaItems(D,o),t=D.today,from,to,month='';
    if(o.cat){A.dated=A.dated.filter(function(e){return e.cat===o.cat});A.undated=A.undated.filter(function(e){return e.cat===o.cat})}
    if(o.from){from=add(o.from,-dow(o.from));to=add(from,(o.weeks||2)*7-1)}
    else{month=(o.month||t).slice(0,7);var first=month+'-01';from=add(first,-dow(first));var nm=new Date(ms(first));nm.setUTCMonth(nm.getUTCMonth()+1);var last=ymd(nm.getTime()-DAY);to=add(last,6-dow(last))}
    var byDay={};
    function put(d,e,day){(byDay[d]=byDay[d]||[]).push({e:e,day:day})}
    A.dated.forEach(function(e){
      var s=e.date,en=e.end||e.date;
      for(var d=s;d<=en;d=add(d,1)){
        if(d<from||d>to)continue;
        var w=dow(d);
        // Kegiatan satu hari di Sabtu/Minggu ditampilkan di Jumat sebelumnya; kegiatan beberapa hari cukup di hari kerjanya.
        if(w>=5){if(s===en){if(o.list)put(d,e,'');else{var fri=add(d,4-w);if(fri>=from&&fri<=to)put(fri,e,HR[w]+' '+(+d.slice(8)))}}continue}
        put(d,e,'');
      }
    });
    var legend='<div class="ppv-cats">'+C.map(function(c){return '<span><i style="background:'+c.color+'"></i>'+esc(c.name)+'</span>'}).join('')+'<span>● jalur kritis</span></div>';
    var und=A.undated.length?'<div class="ppv-undated"><h4>Perlu kepastian tanggal ('+A.undated.length+')</h4>'+A.undated.map(function(e){return evHtml(e,C,'')}).join('')+'</div>':'';
    if(o.list){
      var h='<div class="ppv"><div class="ppv-list">'+legend,any=false;
      for(var d=from;d<=to;d=add(d,1)){var L=byDay[d];if(!L||!L.length||(month&&d.slice(0,7)!==month))continue;any=true;h+='<div class="g'+(d===t?' today':'')+'">'+HR[dow(d)]+', '+fdy(d)+(d===t?' · hari ini':'')+'</div>'+L.map(function(x){return evHtml(x.e,C,x.day)}).join('')}
      if(!any)h+='<div class="ppv-empty">Tidak ada agenda pada periode ini.</div>';
      return h+und+'</div></div>';
    }
    var h2='<div class="ppv">'+legend+(und?'<div class="ppv-ag-split">':'')+'<div class="ppv-cal">'+['Senin','Selasa','Rabu','Kamis','Jumat'].map(function(x){return '<div class="dh">'+x+'</div>'}).join('');
    for(var d2=from;d2<=to;d2=add(d2,1)){
      if(dow(d2)>=5)continue;
      var out=month&&d2.slice(0,7)!==month;
      var L2=byDay[d2]||[];
      h2+='<div class="d'+(out?' out':'')+(d2===t?' today':'')+'"><span class="dn">'+(+d2.slice(8))+(d2.slice(8)==='01'||d2===from?' '+BL[+d2.slice(5,7)-1]:'')+'</span>'+L2.map(function(x){return evHtml(x.e,C,x.day)}).join('')+'</div>';
    }
    return h2+'</div>'+und+(und?'</div>':'')+'</div>';
  }

  /* ---------- slide ---------- */
  /* ---- Milestone untuk direksi: tercapai (hijau) · hari ini · menuju ED (kuning), plus 3 kartu ringkasan ---- */
  function msEvents(D){
    var t=D.today,p=D.prep||{},C=cats(D),ev=[];
    function push(d,n,s,o){if(!ok(d))return;o=o||{};ev.push({d:d,n:n,s:s||'',c:!!o.c,k:o.k||''})}
    if(p.tglPemenang)push(p.tglPemenang,'Pemenang tender ditetapkan','');
    if(p.tglKontrak)push(p.tglKontrak,'Penandatanganan kontrak',p.info||'');
    (D.steps||[]).forEach(function(s){
      var subs=s.subs||[];
      if(s.status==='Selesai'){
        var last=subs.reduce(function(m,x){return mx(m,x.actEnd)},s.actEnd||'');
        if(subs.length)subs.forEach(function(x){if(x.actEnd&&x.actEnd!==last)push(x.actEnd,x.name,s.name)});
        push(last,s.name+' terpenuhi','',{k:'syarat'});return;
      }
      if(subs.length)subs.forEach(function(x){
        if(x.status==='Selesai')push(x.actEnd,x.name,s.name);
        else if(!x.updUnsure)push(x.est||x.updEnd||x.planEnd,x.name,s.name,{c:x.critical});
      });
      else if(!s.updUnsure)push(s.est||s.updEnd||s.planEnd,s.name,'',{c:s.critical});
    });
    ((D.agenda&&D.agenda.items)||[]).forEach(function(a){
      if(a.unsure||!a.start)return;var cat=C.find(function(c){return c.key===a.kategori});
      push(a.end&&a.end<=t?a.end:a.start,a.title,cat?cat.name:'');
    });
    var past=ev.filter(function(e){return e.d<=t}),next=ev.filter(function(e){return e.d>t});
    function group(L){var m={},o=[];L.sort(function(a,b){return a.d.localeCompare(b.d)}).forEach(function(e){if(!m[e.d]){m[e.d]={d:e.d,items:[]};o.push(m[e.d])}m[e.d].items.push(e)});return o}
    return {past:group(past),next:group(next)};
  }
  function msLabel(g){
    var u=[],cnt={};g.items.forEach(function(e){if(!cnt[e.n]){cnt[e.n]=0;u.push(e)}cnt[e.n]++});
    var nm=function(e){return e.n+(cnt[e.n]>1?' ('+cnt[e.n]+'×)':'')};
    var n=u.slice(0,2).map(nm).join(' · ')+(u.length>2?' +'+(u.length-2)+' lainnya':'');
    var s=u.length===1?u[0].s:'';return {n:n,s:s,c:g.items.some(function(e){return e.c})}
  }
  function milestone(D,o){
    o=o||{};var s=D.summary||{},t=D.today,E=msEvents(D),maxP=o.maxPast||6,maxN=o.maxNext||5;
    var target=s.target,est=s.perkiraan;
    var nx=E.next.filter(function(g){return !target||g.d<=mx(target,est)});
    var hidP=Math.max(0,E.past.length-maxP),hidN=Math.max(0,nx.length-maxN);
    var P=E.past.slice(-maxP),N=nx.slice(0,maxN);
    var cols=[],k=0;
    P.forEach(function(g){cols.push({g:g,past:true})});
    cols.push({today:true});
    N.forEach(function(g){cols.push({g:g})});
    var late=s.slack!=null&&s.slack<0;
    if(target)cols.push({ed:true,d:target,late:late});
    var h='',idx=0,n=cols.length;
    cols.forEach(function(c,i){
      var cls=(i===0?' first':'')+(i===n-1?' last':'');
      if(c.today){h+='<div class="ppv-ms-today" style="grid-column:'+(i+1)+'"><span>Hari ini</span></div>';return}
      var up=idx%2===0;idx++;
      var nxs=!c.past;
      var L=c.ed?{n:'Effective Date',s:late?'Perkiraan '+fd(est)+(s.sementara?' (sementara)':''):(est&&est!==target?'Perkiraan '+fd(est):'Target'),c:false}:msLabel(c.g);
      var date=c.ed?c.d:c.g.d;
      var box='<div class="ppv-ms-box'+(nxs?' nx':'')+(L.c?' crit':'')+(c.ed?' ed':'')+'"><b>'+esc(L.n)+'</b>'+(L.s?'<small>'+esc(L.s)+'</small>':'')+'</div>';
      var dt='<div class="ppv-ms-d'+(nxs?' nx':'')+'">'+esc(fd(date))+'</div>';
      var top=up?box+'<div class="ppv-ms-tick"></div>'+dt:'';
      var bot=up?'':dt+'<div class="ppv-ms-tick"></div>'+box;
      var dot=c.ed?'<div class="ppv-ms-dot ed'+(late?' late':'')+'">ED</div>':c.past?'<div class="ppv-ms-dot">✓</div>':'<div class="ppv-ms-dot nx"></div>';
      var col='grid-column:'+(i+1);
      h+='<div class="ppv-ms-c top" style="'+col+'">'+top+'</div><div class="ppv-ms-mid'+(nxs?' nx':'')+cls+'" style="'+col+'">'+dot+'</div><div class="ppv-ms-c bot" style="'+col+'">'+bot+'</div>';
    });
    // daftar (ponsel)
    var li='';
    P.forEach(function(g){var L=msLabel(g);li+='<div class="ppv-ms-li"><b>'+esc(fd(g.d))+'</b><span>'+esc(L.n)+'</span>'+(L.s?'<small>'+esc(L.s)+'</small>':'')+'</div>'});
    li+='<div class="ppv-ms-li today">Hari ini · '+esc(fdy(t))+'</div>';
    N.forEach(function(g){var L=msLabel(g);li+='<div class="ppv-ms-li nx"><b>'+esc(fd(g.d))+'</b><span>'+esc(L.n)+(L.c?' <span class="ppv-b crit">Kritis</span>':'')+'</span>'+(L.s?'<small>'+esc(L.s)+'</small>':'')+'</div>'});
    if(target)li+='<div class="ppv-ms-li nx"><b>'+esc(fd(target))+'</b><span>Effective Date (target)</span>'+(est&&est!==target?'<small>Perkiraan '+esc(fd(est))+'</small>':'')+'</div>';
    // kartu ringkasan
    var doneN=E.past.reduce(function(m,g){return m+g.items.length},0);
    var lastDone=E.past.slice(-3).reverse().map(function(g){return msLabel(g).n});
    var run=[];(D.steps||[]).forEach(function(st){(st.subs&&st.subs.length?st.subs:[st]).forEach(function(x){if(x.status==='Proses'||x.status==='Terhambat')run.push(x.name+(x.status==='Terhambat'?' (terhambat)':''))})});
    (D.early||[]).forEach(function(e){if(e.status==='BERJALAN')run.unshift(e.name+' '+String(Math.round(e.actual*10)/10).replace('.',',')+'%'+(e.plan!=null?' (rencana '+String(Math.round(e.plan*10)/10).replace('.',',')+'%)':''))});
    var wk=add(t,7);((D.agenda&&D.agenda.items)||[]).forEach(function(a){if(!a.unsure&&a.start&&a.start<=wk&&(a.end||a.start)>=t)run.push(a.title)});
    var crit=s.critical||[];
    var lv=s.level==='siap'?'Semua syarat terpenuhi':s.slack==null?'Cadangan waktu belum bisa dihitung':s.slack>=0?'Cadangan '+s.slack+' hari':'Perkiraan lewat target '+(-s.slack)+' hari';
    var cards='<div class="ppv-ms-cards">'
      +'<div class="ppv-ms-card"><b>Sudah tercapai</b><p>'+(doneN?doneN+' milestone. Terakhir: '+esc(lastDone.join('; ')):'Belum ada milestone tercatat.')+'</p></div>'
      +'<div class="ppv-ms-card run"><b>Sedang berjalan</b><p>'+(run.length?esc(run.slice(0,4).join('; '))+(run.length>4?' +'+(run.length-4)+' lainnya':''):'Tidak ada kegiatan berjalan minggu ini.')+'</p></div>'
      +'<div class="ppv-ms-card ed'+(late?' bad':'')+'"><b>Menuju ED '+esc(fd(target)||'—')+'</b><p>'+esc(lv)+(s.sementara&&s.level!=='siap'?' (sementara, ada tanggal belum pasti)':'')+'. '+(crit.length?'Jalur kritis: '+esc(crit.join(', '))+'.':'')+' '+(s.syaratDone!=null?s.syaratDone+' dari '+s.syaratTotal+' syarat terpenuhi.':'')+'</p></div>'
      +'</div>';
    var more=(hidP||hidN)?'<p class="ppv-ms-more">'+[hidP?hidP+' milestone sebelumnya':'',hidN?hidN+' kegiatan berikutnya':''].filter(Boolean).join(' dan ')+' tidak ditampilkan; lengkapnya di tab Kesiapan dan Timeline.</p>':'';
    return '<div class="ppv ppv-ms">'+(o.head===false?'':'<div class="ppv-ms-head"><b>Milestone yang telah dicapai</b><i>Perjalanan proyek hingga '+esc(fdy(t))+' dan langkah menuju Effective Date</i></div>')
      +'<div class="ppv-ms-wrap"><div class="ppv-ms-trk" style="grid-template-columns:'+cols.map(function(c){return c.today?'44px':'minmax(112px,1fr)'}).join(' ')+'">'+h+'</div></div>'
      +'<div class="ppv-ms-list">'+li+'</div>'+more+cards+'</div>';
  }
  /* ---------- slide presentasi (desain 10 Des 2026; dipakai mode presentasi) ---------- */
  var LV={aman:['Aman','ok'],waspada:['Waspada','warn'],berisiko:['Berisiko','bad'],siap:['Siap efektif','ok'],unknown:['Belum bisa dihitung','mute']};
  function pct(a,b){return b?Math.round(a/b*100):0}
  function n1(v){return String(Math.round(Number(v||0)*10)/10).replace('.',',')}
  function slackTxt(S){return S.level==='siap'?'semua syarat terpenuhi':S.slack==null?'cadangan belum bisa dihitung':S.slack>=0?'cadangan '+S.slack+' hari':'perkiraan lewat '+(-S.slack)+' hari'}
  function pillX(cls,txt){return '<span class="ppx-pill '+cls+'"><i></i>'+txt+'</span>'}
  function lvPill(S){var lv=LV[S.level]||LV.unknown;return pillX(lv[1],esc(lv[0])+(S.level==='siap'||S.level==='unknown'||!S.level?'':' · '+esc(slackTxt(S))))}
  function leaf(D){var L=[];(D.steps||[]).forEach(function(s){(s.subs&&s.subs.length?s.subs:[s]).forEach(function(x){L.push(x)})});return L}
  function unsureN(D){return leaf(D).filter(function(x){return x.status!=='Selesai'&&x.updUnsure}).length}
  function openIssues(D,n){var seen={},o=[];(D.issues||[]).forEach(function(i){if(i.status==='Selesai'||seen[i.title])return;seen[i.title]=1;o.push(i)});return o.slice(0,n)}
  function runList(D){
    var t=D.today,run=[];
    leaf(D).forEach(function(x){if(x.status==='Proses'||x.status==='Terhambat')run.push(x.name+(x.status==='Terhambat'?' (terhambat)':''))});
    (D.early||[]).forEach(function(e){if(e.status==='BERJALAN')run.unshift('Early work '+e.name+' '+n1(e.actual)+'%'+(e.plan!=null?' (rencana '+n1(e.plan)+'%)':''))});
    var wk=add(t,7);((D.agenda&&D.agenda.items)||[]).forEach(function(a){if(!a.unsure&&a.start&&a.start<=wk&&(a.end||a.start)>=t)run.push(a.title)});
    var seen={};return run.filter(function(r){if(seen[r])return false;seen[r]=1;return true});
  }
  function ulX(L,empty,n){n=n||4;if(!L.length)return '<p style="margin:0;font-size:13px;color:var(--ppv-muted)">'+esc(empty)+'</p>';return '<ul>'+L.slice(0,n).map(function(x){return '<li>'+esc(x)+'</li>'}).join('')+(L.length>n?'<li>+'+(L.length-n)+' lainnya</li>':'')+'</ul>'}
  function hd(left,right){return '<div class="ppx-hd"><span>'+left+'</span>'+(right||'')+'</div>'}

  function sMilestone(D){
    var S=D.summary||{},t=D.today,E=msEvents(D),late=S.slack!=null&&S.slack<0,dt=S.daysToTarget,un=unsureN(D),crit=S.critical||[];
    var h=hd('Perjalanan proyek hingga '+esc(fdy(t))+' dan langkah menuju Effective Date',lvPill(S));
    h+='<div class="ppx-kp4">'
      +'<div class="ppx-c ppx-cd"><small>Target Effective Date</small><b>'+esc(fdy(S.target)||'—')+'</b><em>'+(dt==null?'':dt>0?dt+' hari lagi':dt===0?'hari ini':'lewat '+(-dt)+' hari')+' · posisi '+esc(fdy(t))+'</em></div>'
      +'<div class="ppx-c"><small>Perkiraan ED</small><b class="'+(late?'bad':S.slack!=null||S.level==='siap'?'ok':'')+'">'+esc(fdy(S.perkiraan)||'—')+'</b><em>'+(S.sementara?'sementara'+(un?' · '+un+' tanggal belum pasti':''):S.perkiraan?'tanggal lengkap':'belum bisa dihitung')+'</em></div>'
      +'<div class="ppx-c"><small>Syarat terpenuhi</small><b>'+(S.syaratDone||0)+' <span>/ '+(S.syaratTotal||0)+'</span></b><div class="ppx-pb"><i style="width:'+pct(S.syaratDone,S.syaratTotal)+'%"></i></div></div>'
      +'<div class="ppx-c"><small>Jalur kritis</small><p>'+(crit.length?crit.slice(0,3).map(esc).join('<br>'):esc(S.level==='siap'?'Semua syarat terpenuhi':'Tidak ada'))+'</p></div></div>';
    // jalur: 3 terakhir tercapai · hari ini · 3 berikutnya · target · perkiraan (bila lewat)
    var P=E.past.slice(-3),lim=S.target?mx(S.target,S.perkiraan):'';
    var N=E.next.filter(function(g){return !lim||g.d<=lim}).slice(0,3).map(function(g){return {k:'next',d:g.d,L:msLabel(g)}});
    if(S.target)N.push({k:'tgt',d:S.target,o:0});
    if(late&&ok(S.perkiraan))N.push({k:'est',d:S.perkiraan,o:1});
    N.sort(function(a,b){return a.d.localeCompare(b.d)||((a.o||0)-(b.o||0))});
    var nodes=P.map(function(g){return {k:'done',d:g.d,L:msLabel(g)}}).concat([{k:'today'}]).concat(N);
    var acc=0;nodes.forEach(function(n){var w=n.k==='today'?.5:1;n.c=acc+w/2;acc+=w});
    nodes.forEach(function(n){n.x=7+n.c/acc*86});
    var first=nodes[0],last=nodes[nodes.length-1],td=nodes.filter(function(n){return n.k==='today'})[0];
    var r='<div class="ppx-rail"><div class="ln" style="left:'+first.x+'%;width:'+(last.x-first.x)+'%"></div>';
    if(P.length)r+='<div class="fl" style="left:'+first.x+'%;width:'+(td.x-first.x)+'%"></div>';
    var tg=nodes.filter(function(n){return n.k==='tgt'})[0],es=nodes.filter(function(n){return n.k==='est'})[0];
    if(tg&&es)r+='<div class="gp" style="left:'+tg.x+'%;width:'+(es.x-tg.x)+'%"></div>';
    r+='<div class="td" style="left:'+td.x+'%"><span>Hari ini</span></div>';
    var up=true,num=0,nowSet=false;
    nodes.forEach(function(n){
      if(n.k==='today')return;
      var k=n.k,sym='',b=fd(n.d),nm='',sub='';
      if(k==='done'){sym='✓';nm=n.L.n;sub=n.L.s}
      else if(k==='next'){num++;if(!nowSet){k='now';nowSet=true;sym=''}else sym=String(num);nm=n.L.n;sub=n.L.c?'jalur kritis':(n.L.s||(k==='now'?'berikutnya':''));if(n.L.c)k+=' crit'}
      else if(k==='tgt'){sym='<u>★</u>';b=fdy(n.d);nm='Target ED';sub=!late&&S.perkiraan&&S.perkiraan!==S.target?'perkiraan '+fd(S.perkiraan):''}
      else if(k==='est'){sym='!';b=fdy(n.d);nm='Perkiraan ED';sub='+'+(-S.slack)+' hari dari target'+(S.sementara?' · sementara':'')}
      if(k.indexOf('now')===0)sym='<span style="width:10px;height:10px;border-radius:50%;background:#fff;display:block"></span>';
      r+='<div class="ppx-nd '+k+'" style="left:'+n.x+'%"><div class="lb '+(up?'up':'dn')+'"><b>'+esc(b)+'</b><span>'+esc(nm)+'</span>'+(sub?'<small>'+esc(sub)+'</small>':'')+'</div><i>'+sym+'</i></div>';
      up=!up;
    });
    h+=r+'</div>';
    var done=E.past.slice(-3).reverse().map(function(g){return msLabel(g).n+' · '+fd(g.d)});
    var att=[];
    if(crit.length)att.push('Jalur kritis: '+crit.join(', '));
    if(un)att.push(un+' tanggal sub-syarat belum pasti');
    openIssues(D,2).forEach(function(i){att.push('Isu: '+i.title)});
    att.push('Status: '+slackTxt(S)+(S.sementara&&S.level!=='siap'?' (sementara)':''));
    h+='<div class="ppx-3">'
      +'<div class="ppx-c" style="--c:var(--x-ok)"><h4>✓ Sudah tercapai</h4>'+ulX(done,'Belum ada milestone tercatat.',3)+'</div>'
      +'<div class="ppx-c" style="--c:var(--x-pri)"><h4>● Sedang berjalan</h4>'+ulX(runList(D),'Tidak ada kegiatan berjalan minggu ini.',4)+'</div>'
      +'<div class="ppx-c" style="--c:'+(late?'var(--x-bad)':'var(--x-warn)')+'"><h4>'+(late?'! Perlu perhatian':'→ Menuju ED '+esc(fd(S.target)||''))+'</h4>'+ulX(att,'',4)+'</div></div>';
    return h;
  }

  function sKesiapan(D){
    var S=D.summary||{},t=D.today,late=S.slack!=null&&S.slack<0,st=D.steps||[];
    var proc=st.filter(function(s){return s.status==='Proses'||s.status==='Terhambat'}).length,terh=st.filter(function(s){return s.status==='Terhambat'}).length;
    var tot=S.syaratTotal||0,dn=S.syaratDone||0,C=527.8,a=tot?dn/tot*C:0,b=tot?proc/tot*C:0;
    var h=hd('Syarat Effective Date · posisi '+esc(fdy(t)),pillX(late||terh?'bad':S.level==='siap'?'ok':'warn',dn+' dari '+tot+' syarat'+(terh?' · '+terh+' terhambat':'')));
    var ring='<div class="ppx-c"><small>Syarat terpenuhi</small><div class="ppx-ring"><svg width="190" height="190" viewBox="0 0 200 200"><circle cx="100" cy="100" r="84" fill="none" stroke="var(--x-soft)" stroke-width="18"/>'
      +(a?'<circle cx="100" cy="100" r="84" fill="none" stroke="var(--x-ok)" stroke-width="18" stroke-linecap="round" stroke-dasharray="'+a.toFixed(1)+' '+C+'" transform="rotate(-90 100 100)"/>':'')
      +(b?'<circle cx="100" cy="100" r="84" fill="none" stroke="var(--x-warn)" stroke-width="18" opacity=".55" stroke-dasharray="'+b.toFixed(1)+' '+C+'" stroke-dashoffset="'+(-(a+6)).toFixed(1)+'" transform="rotate(-90 100 100)"/>':'')
      +'</svg><div><div><b>'+dn+'/'+tot+'</b><em>'+(proc?proc+' sedang proses':tot-dn?(tot-dn)+' belum mulai':'lengkap')+'</em></div></div></div></div>';
    // target vs perkiraan
    var D3=[t,S.target,S.perkiraan].filter(ok),lo=D3.reduce(mn,''),hi=D3.reduce(mx,''),sp=Math.max(1,(ms(hi)-ms(lo))/DAY);
    function px(d){return (6+(ms(d)-ms(lo))/DAY/sp*88).toFixed(2)}
    var cmp='<div class="ppx-cmp"><div class="ax"></div>';
    if(ok(S.target)&&ok(S.perkiraan)&&S.target!==S.perkiraan){var l0=mn(S.target,S.perkiraan),l1=mx(S.target,S.perkiraan);cmp+='<div class="gp" style="--c:'+(late?'var(--x-bad)':'var(--x-ok)')+';left:'+px(l0)+'%;width:'+(px(l1)-px(l0)).toFixed(2)+'%"></div>'}
    cmp+='<div class="mk" style="--c:var(--ppv-muted);left:'+px(t)+'%">Hari ini<i></i>'+esc(fd(t))+'</div>';
    if(ok(S.target))cmp+='<div class="mk" style="--c:var(--ppv-navy);left:'+px(S.target)+'%">Target<i></i>'+esc(fd(S.target))+'</div>';
    if(ok(S.perkiraan)&&S.perkiraan!==S.target)cmp+='<div class="mk" style="--c:'+(late?'var(--x-bad)':'var(--x-ok)')+';left:'+px(S.perkiraan)+'%">Perkiraan<i></i>'+esc(fd(S.perkiraan))+'</div>';
    cmp+='</div>';
    var msg=S.level==='siap'?'Semua syarat terpenuhi':S.slack==null?'Perkiraan belum bisa dihitung':late?'Perkiraan lewat '+(-S.slack)+' hari dari target':'Cadangan '+S.slack+' hari sebelum target';
    var left='<div style="display:flex;flex-direction:column;gap:14px">'+ring+'<div class="ppx-c"><small>Target vs perkiraan</small>'+cmp
      +'<div style="font-size:13px;font-weight:700;margin-top:6px;color:'+(late?'var(--x-bad)':'var(--x-ok)')+'">'+esc(msg)+(S.sementara&&S.level!=='siap'?' <span style="font-weight:500;color:var(--ppv-muted)">(sementara)</span>':'')+'</div></div></div>';
    var rows=st.map(function(s){
      var done=s.status==='Selesai',subs=s.subs||[],open=subs.filter(function(x){return x.status!=='Selesai'});
      var c=done?'var(--x-ok)':s.critical?'var(--x-bad)':s.status==='Terhambat'?'#b45309':s.status==='Proses'?'var(--x-warn)':'var(--x-gray)';
      var tag=(s.critical&&!done?' <span class="ppx-tag bad">Kritis</span>':'')+(s.status==='Terhambat'?' <span class="ppx-tag warn">Terhambat</span>':'');
      var ss=done?(s.pic||'terpenuhi'):open.length?'Berikutnya: '+open[0].name+' · '+(open[0].updUnsure?'belum pasti':fd(open[0].updEnd||open[0].planEnd)||'belum ada tanggal'):(s.pic||'');
      var pg=subs.length?pct(s.progress.done,s.progress.total):done?100:0;
      var pt=subs.length?s.progress.done+' dari '+s.progress.total+' sub-syarat':done?'selesai':s.status==='Proses'?'berjalan':'belum mulai';
      var dd=done?'<div class="dt">'+esc(fd(s.actEnd)||'—')+'<small>realisasi</small></div>':s.est?'<div class="dt'+(s.critical&&late?' bad':'')+'">'+esc(fd(s.est))+'<small>'+(s.unsure?'sementara':'perkiraan')+'</small></div>':'<div class="dt">—<small>belum ada tanggal</small></div>';
      return '<div class="ppx-sr" style="--c:'+c+'"><i></i><div><div class="nm">'+esc(s.name)+tag+'</div><div class="ss">'+esc(ss)+'</div></div><div><div class="ppx-pb" style="margin:0"><i style="width:'+pg+'%"></i></div><div class="ss">'+esc(pt)+'</div></div>'+dd+'</div>';
    }).join('');
    var I=openIssues(D,3);
    var iss=I.length?'<div class="ppx-iss"><span class="ppx-k" style="margin-right:4px">Isu yang menahan</span>'+I.map(function(i){return '<span class="ch" style="--c:'+(i.severity==='Tinggi'?'var(--x-bad)':i.severity==='Sedang'?'var(--x-warn)':'var(--ppv-muted)')+'">'+esc(i.title)+' · '+esc(i.severity||'')+'</span>'}).join('')+'</div>':'';
    return h+'<div class="ppx-ks">'+left+'<div style="display:flex;flex-direction:column;gap:12px;min-width:0"><div class="ppx-sy'+(st.length>5?' dense':'')+'">'+(rows||'<div class="ppv-empty">Belum ada syarat Effective Date.</div>')+'</div>'+iss+'</div></div>';
  }

  function sTimeline(D){
    var S=D.summary||{},t=D.today,late=S.slack!=null&&S.slack<0,R=rows(D).filter(function(r){return r.top});
    var lo=t,hi=t;
    R.forEach(function(r){[r.ps,r.pe,r.as,r.ae,r.est,r.target].forEach(function(d){if(ok(d)){lo=mn(lo,d);hi=mx(hi,d)}})});
    if(ok(S.perkiraan))hi=mx(hi,S.perkiraan);
    lo=add(lo,-4);hi=add(hi,7);
    var sp=Math.max(14,(ms(hi)-ms(lo))/DAY);
    function x(d){return Math.max(0,Math.min(100,(ms(d)-ms(lo))/DAY/sp*100))}
    var rh=Math.max(38,Math.min(64,Math.floor(520/Math.max(1,R.length)))),top=Math.round(rh/2-8);
    var lgd='<span class="r"><span class="ppx-lg"><i style="background:var(--x-ok)"></i>Realisasi</span><span class="ppx-lg"><i style="background:var(--x-pri)"></i>Rencana</span><span class="ppx-lg"><i style="background:repeating-linear-gradient(90deg,color-mix(in srgb,var(--x-pri) 38%,transparent) 0 6px,transparent 6px 10px);border:1px dashed var(--x-pri)"></i>Perkiraan</span><span class="ppx-lg"><i style="box-shadow:0 0 0 2px var(--x-bad)"></i>Jalur kritis</span></span>';
    var h=hd('Syarat Effective Date dari kontrak sampai ED · posisi '+esc(fdy(t)),lgd);
    var L='<div><div class="hd">Syarat Effective Date</div>',G='';
    R.forEach(function(r,i){
      var done=r.status==='Selesai',tag,sub;
      if(r.ed){tag=S.level==='siap'?'<span class="ppx-tag ok">Siap</span>':late?'<span class="ppx-tag bad">+'+(-S.slack)+' hari</span>':S.slack!=null?'<span class="ppx-tag ok">cadangan '+S.slack+'</span>':'';sub=S.target?'target '+fdy(S.target):'';}
      else{
        tag=done?'<span class="ppx-tag ok">Selesai</span>':r.critical?'<span class="ppx-tag bad">Kritis</span>':r.status==='Terhambat'?'<span class="ppx-tag warn">Terhambat</span>':r.status==='Proses'?'<span class="ppx-tag warn">Proses</span>':'<span class="ppx-tag">Belum</span>';
        sub=r.ms?fd(r.ae||r.pe):(r.progTxt&&r.progTxt.indexOf('/')>0?r.progTxt+' sub-syarat':'')+(done?(r.progTxt&&r.progTxt.indexOf('/')>0?' · ':'')+fd(r.ae):r.est?(r.progTxt&&r.progTxt.indexOf('/')>0?' · ':'')+'perkiraan '+fd(r.est)+(r.unsure?' (sementara)':''):'');
      }
      L+='<div class="rw'+(r.critical&&!done?' crit':'')+'" style="height:'+rh+'px"><div><b title="'+esc(r.name)+'">'+esc(r.name)+'</b><small>'+esc(sub||'—')+'</small></div>'+tag+'</div>';
      var y=44+i*rh+top,cr=r.critical&&!done?' cr':'';
      function bar(c,a,b){if(!ok(a)||!ok(b))return;var l=x(a),w=Math.max(.8,x(add(b,1))-l);G+='<div class="br '+c+'" style="top:'+y+'px;left:'+l+'%;width:'+w+'%"></div>'}
      if(r.ed){
        if(late&&ok(S.target)&&ok(S.perkiraan))G+='<div class="br h" style="top:'+(y-6)+'px;height:28px;left:'+x(S.target)+'%;width:'+(x(S.perkiraan)-x(S.target))+'%"></div>';
        if(ok(r.ae))G+='<div class="dm" style="top:'+(y+1)+'px;left:'+x(r.ae)+'%"></div>';
        else if(ok(S.target))G+='<div class="dm t" style="top:'+(y+1)+'px;left:'+x(S.target)+'%"></div>';
        return;
      }
      if(r.ms){var d0=r.ae||r.pe;if(ok(d0))G+='<div class="dm" style="top:'+(y+1)+'px;left:'+x(d0)+'%"></div>';return}
      var a0=r.as||r.ae;
      if(a0){var a1=r.ae||(t>a0?t:a0);bar('a',a0,a1)}
      if(!done){
        var from=a0&&a0<t?add(t,1):mx(a0||r.ps||t,t);
        if(ok(r.est)&&r.est>=from)bar('e'+cr,from,r.est);
        else if(ok(r.pe)&&r.pe>=from)bar('p'+cr,mx(r.ps||from,from),r.pe);
      }
    });
    L+='</div>';
    // bulan
    var M='',m0=lo.slice(0,7)+'-01';
    M+='<div class="mo" style="left:0;border-left:0">'+BL[+lo.slice(5,7)-1]+(lo.slice(0,4)!==t.slice(0,4)?' '+lo.slice(0,4):'')+'</div>';
    for(var m=m0;;){var nm=new Date(ms(m));nm.setUTCMonth(nm.getUTCMonth()+1);m=ymd(nm.getTime());if(m>hi)break;var xl=x(m);if(xl>96)break;M+='<div class="mo" style="left:'+xl+'%">'+BL[+m.slice(5,7)-1]+(m.slice(5,7)==='01'?' '+m.slice(0,4):'')+'</div><div class="gl" style="left:'+xl+'%"></div>'}
    var V='<div class="vl td" style="left:'+x(t)+'%"><span>Hari ini</span></div>';
    if(ok(S.target))V+='<div class="vl tg" style="left:'+x(S.target)+'%"><span>Target ED</span></div>';
    if(ok(S.perkiraan)&&S.perkiraan!==S.target&&S.level!=='siap')V+='<div class="vl pe" style="left:'+x(S.perkiraan)+'%"><span>Perkiraan</span></div>';
    return h+'<div class="ppx-gt">'+L+'<div class="ch">'+M+G+V+'</div></div>';
  }

  function sAgenda(D){
    var t=D.today,C=cats(D),A=agendaItems(D,{}),from=add(t,-dow(t)),to=add(from,11);
    var byDay={},cnt=0,cr=0;
    A.dated.forEach(function(e){
      var s=e.date,en=e.end||s;if(en<from||s>to)return;
      var d=s<from?from:s,note='',w=dow(d);
      if(w>=5){var fri=add(d,4-w);if(fri<from){d=add(d,7-w);}else{note=HR[w]+' '+(+d.slice(8));d=fri}}
      if(d>to)return;
      if(en>s)note=fd(s)+'–'+fd(en);
      (byDay[d]=byDay[d]||[]).push({e:e,note:note});cnt++;if(e.critical&&!e.done)cr++;
    });
    function ev(e,note,un){
      var c=(C.find(function(x){return x.key===e.cat})||C[2]).color,cat=(C.find(function(x){return x.key===e.cat})||{}).name||'';
      var sm=e.critical&&!e.done?'Jalur kritis'+(e.sub?' · '+e.sub:''):(e.sub||e.pic||cat);
      if(un)sm=e.sub||e.note||cat;
      if(note)sm+=(sm?' · ':'')+note;
      return '<div class="ppx-ev'+(e.done?' done':'')+(e.critical&&!e.done&&!un?' cr':'')+(un?' un':'')+'" style="--c:'+c+'">'+esc(e.title)+(sm?'<small>'+esc(sm)+'</small>':'')+'</div>';
    }
    function week(w0,first){
      var g='<div class="ppx-wk">';
      for(var i=0;i<5;i++){var d=add(w0,i),L=byDay[d]||[];
        g+='<div><h5>'+HR[i]+' <b>'+(+d.slice(8))+'</b></h5><div class="ppx-day'+(d===t?' td':'')+'"'+(first?'':' style="min-height:170px"')+'>'+L.slice(0,4).map(function(x){return ev(x.e,x.note)}).join('')+(L.length>4?'<div class="ppx-more">+'+(L.length-4)+' lagi</div>':'')+'</div></div>'}
      return g+'</div>';
    }
    var w2=add(from,7);
    var leg='<span class="r">'+C.map(function(c){return '<span class="ppx-lg"><i style="background:'+c.color+';width:10px;height:10px;border-radius:3px"></i>'+esc(c.name)+'</span>'}).join('')+'</span>';
    var h=hd(cnt+' kegiatan dalam dua minggu'+(cr?' · '+cr+' di jalur kritis':''),leg);
    var U=A.undated;
    var side='<div class="ppx-c"><h4>Belum ada tanggal pasti</h4>'+(U.length?U.slice(0,5).map(function(e){return ev(e,'',true)}).join('')+(U.length>5?'<div class="ppx-more">+'+(U.length-5)+' lainnya di halaman Proyek Persiapan</div>':''):'<p style="margin:0;font-size:13px;color:var(--ppv-muted)">Semua kegiatan sudah bertanggal.</p>')+'</div>';
    return h+'<div class="ppx-ag"><div><div class="ppx-wl">Minggu ini · '+esc(fd(from).replace(/ \S+$/,(from.slice(5,7)!==add(from,4).slice(5,7)?' '+BL[+from.slice(5,7)-1]:'')))+'–'+esc(fd(add(from,4)))+'</div>'+week(from,true)
      +'<div class="ppx-wl" style="margin-top:14px">Minggu depan · '+esc(fd(w2).replace(/ \S+$/,(w2.slice(5,7)!==add(w2,4).slice(5,7)?' '+BL[+w2.slice(5,7)-1]:'')))+'–'+esc(fd(add(w2,4)))+'</div>'+week(w2,false)+'</div>'+side+'</div>';
  }

  function sEarly(D){
    var E=D.early||[];
    if(!E.length)return hd('Early work sebelum Effective Date','')+'<div class="ppv-empty">Belum ada paket early work. Paket ditambahkan di tab Early work halaman Proyek Persiapan.</div>';
    var withDev=E.filter(function(e){return e.deviation!=null}),avgDev=withDev.length?withDev.reduce(function(m,e){return m+e.deviation},0)/withDev.length:null;
    var avgA=E.reduce(function(m,e){return m+(+e.actual||0)},0)/E.length,withP=E.filter(function(e){return e.plan!=null}),avgP=withP.length?withP.reduce(function(m,e){return m+e.plan},0)/withP.length:null;
    var cntBy={};E.forEach(function(e){cntBy[e.statusLabel]=(cntBy[e.statusLabel]||0)+1});
    var perm=E.filter(function(e){return e.permitOk}).length;
    var lastE=E.filter(function(e){return e.lastEw}).sort(function(a,b){return (b.lastEw||0)-(a.lastEw||0)})[0];
    function dcls(v){return v==null?'mute':v>=0?'ok':v>-5?'warn':'bad'}
    var pill=avgDev==null?pillX('mute','Belum ada laporan mingguan'):pillX(dcls(avgDev),'Deviasi rata-rata '+(avgDev>0?'+':avgDev<0?'−':'')+n1(Math.abs(avgDev))+'%');
    var h=hd('Pekerjaan awal yang berjalan sebelum Effective Date',pill);
    h+='<div class="ppx-kp4" style="grid-template-columns:repeat(4,minmax(0,1fr))">'
      +'<div class="ppx-c"><small>Paket</small><b>'+E.length+'</b><em>'+esc(Object.keys(cntBy).map(function(k){return cntBy[k]+' '+k.toLowerCase()}).join(' · '))+'</em></div>'
      +'<div class="ppx-c"><small>Progres rata-rata</small><b>'+n1(avgA)+'%</b><em>'+(avgP==null?'rencana belum diisi':'rencana '+n1(avgP)+'%')+'</em></div>'
      +'<div class="ppx-c"><small>Izin mulai kerja</small><b>'+perm+' <span>/ '+E.length+'</span></b><em>'+(E.length-perm?(E.length-perm)+' paket belum lengkap':'semua paket lengkap')+'</em></div>'
      +'<div class="ppx-c"><small>Laporan terakhir</small><b>'+(lastE?'EW-'+lastE.lastEw:'—')+'</b><em>'+(lastE&&lastE.lastRange?esc(fd(lastE.lastRange.from)+'–'+fd(lastE.lastRange.to)):'belum ada laporan')+'</em></div></div>';
    var show=E.slice(0,6),big=show.length<=3,ch=big?190:92;
    h+='<div class="ppx-ew">'+show.map(function(e){
      var dv=e.deviation,bd=dv!=null?pillX(dcls(dv),(dv>0?'+':dv<0?'−':'')+n1(Math.abs(dv))+'%'):pillX('mute',esc(e.statusLabel));
      var two='<div class="ppx-two"><span>Rencana</span><div class="ppx-pb" style="--c:var(--x-pri)"><i style="width:'+Math.min(100,e.plan||0)+'%"></i></div><em>'+(e.plan==null?'—':n1(e.plan)+'%')+'</em>'
        +'<span>Realisasi</span><div class="ppx-pb" style="--c:var(--x-ok)"><i style="width:'+Math.min(100,e.actual||0)+'%"></i></div><em>'+n1(e.actual)+'%</em></div>';
      var A=e.actSeries||[],Pl=e.planSeries||[],chart;
      if(A.length||Pl.length){
        var mxEw=Math.max(4,e.ewNow||0,(A[A.length-1]||{}).ew||0,(Pl[Pl.length-1]||{}).ew||0);
        var X=function(w){return (w/mxEw*330+5).toFixed(1)},Y=function(p){return (96-Math.min(100,p||0)*0.9).toFixed(1)};
        var pp='5,96 '+Pl.map(function(r){return X(r.ew)+','+Y(r.pct)}).join(' '),ap='5,96 '+A.map(function(r){return X(r.ew)+','+Y(r.pct)}).join(' ');
        var col=dv==null?'var(--x-ok)':dv>=0?'var(--x-ok)':dv>-5?'var(--x-warn)':'var(--x-bad)';
        var step=mxEw<=6?1:Math.ceil(mxEw/5),ax='';for(var w=step;w<=mxEw;w+=step)ax+='<span>EW-'+w+'</span>';
        chart='<svg class="ppx-sc" viewBox="0 0 340 100" preserveAspectRatio="none" style="height:'+ch+'px">'+(Pl.length?'<polyline fill="none" stroke="var(--x-pri)" stroke-width="2.5" stroke-dasharray="6 5" vector-effect="non-scaling-stroke" points="'+pp+'"/>':'')+(A.length?'<polyline fill="none" stroke="'+col+'" stroke-width="3" vector-effect="non-scaling-stroke" points="'+ap+'"/>':'')+'</svg><div class="ppx-ax">'+ax+'</div>';
      }else chart='<div class="ppx-ph" style="height:'+ch+'px">'+esc((e.planStart?'Rencana mulai '+fd(e.planStart):'Jadwal belum diisi')+(e.permitOk?'':' · izin '+e.permitDone+'/'+e.permitTotal))+'</div>';
      var ft=[e.pelaksana,e.kendala||e.statusNote,(e.status!=='BERJALAN'?e.statusLabel:'')].filter(Boolean).join(' · ');
      return '<div class="ppx-c"><div class="hh"><strong title="'+esc(e.name)+'">'+esc(e.name)+'</strong>'+bd+'</div>'+two+chart+(ft?'<div class="ft" title="'+esc(ft)+'">'+esc(ft)+'</div>':'')+'</div>';
    }).join('')+'</div>';
    if(E.length>6)h+='<p class="ppv-ms-more">+'+(E.length-6)+' paket lain di tab Early work halaman Proyek Persiapan.</p>';
    return h;
  }
  function slide(kind,D){
    if(!D||!D.prep)return '<div class="ppv-empty">Proyek ini belum dipantau di Proyek Persiapan.</div>';
    var f=kind==='ptl'?sTimeline:kind==='pag'?sAgenda:kind==='pms'?sMilestone:kind==='pew'?sEarly:sKesiapan;
    // .tscroll + lebar minimum: mode presentasi (fit di AccountMenu) menolak lebar kartu yang membuat isi meluber,
    // sehingga di ponsel slide tetap ditampilkan utuh (diperkecil), bukan dipatah per kolom.
    return '<div class="tscroll"><div class="ppv ppx">'+f(D)+'</div></div>';
  }
  window.pmoPrepView={milestone:milestone,msEvents:msEvents,timeline:timeline,rows:rows,agendaItems:agendaItems,calendar:calendar,cats:cats,DEF_CATS:DEF_CATS,slide:slide,fd:fd,fdy:fdy,add:add,dow:dow};
})();
</script>`;

const HTML_PATCHES = [
  // Tersedia di semua halaman (dipakai halaman Proyek Persiapan dan slide di mode presentasi).
  { file: 'AccountMenu', find: '<script>\n/* ===== Akun KONTRAKTOR:', replace: PREP_VIEW_CSS + PREP_VIEW_JS + '\n<script>\n/* ===== Akun KONTRAKTOR:' },
];

module.exports = { PREP_VIEW_CSS, PREP_VIEW_JS, HTML_PATCHES };
