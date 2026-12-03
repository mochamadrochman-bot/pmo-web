'use strict';

/**
 * Generator narasi mengalir & cetak PDF dwibahasa (ID / EN) untuk Project Execution Plan (PEP).
 * Disisipkan ke pep.html sebagai skrip klien melalui pep.js (tanpa API AI berbayar).
 */
function pepPdfClientScript() {
  const LBL = {
    id: {
      org: 'PMO Infrastruktur & Process Plant · PT Petrokimia Gresik',
      title: 'PROJECT EXECUTION PLAN',
      draftWm: 'DRAF',
      draftTag: 'DRAF (pratinjau, belum disahkan)',
      approvedTag: 'DISAHKAN',
      contractor: 'Kontraktor Pelaksana',
      contractVal: 'Nilai Kontrak',
      period: 'Periode Kontrak',
      rev: 'Revisi PEP',
      status: 'Status Dokumen',
      approvalTitle: 'Lembar Pengesahan',
      prepBy: 'Disusun oleh',
      prepRole: 'PIC / Input Proyek',
      apprBy: 'Disetujui oleh',
      apprRole: 'PM Proyek',
      dateLbl: 'Tanggal',
      revHistTitle: 'Riwayat Revisi',
      revCol: 'Rev',
      statCol: 'Status',
      reasonCol: 'Alasan',
      subCol: 'Diajukan',
      appCol: 'Disahkan',
      initIssue: 'Penerbitan awal',
      tocTitle: 'Daftar Isi',
      tocOverview: 'Pendahuluan Umum & Ringkasan Proyek',
      babPrefix: 'Bab',
      babUpper: 'BAB',
      lampPrefix: 'Lampiran',
      lampUpper: 'LAMPIRAN',
      sumTitle: 'Ringkasan Proyek',
      projLbl: 'Proyek',
      umPph: 'Uang muka / PPh',
      bondTkdn: 'Jaminan pelaksanaan / TKDN',
      slaRev: 'SLA review dokumen',
      daysWord: 'hari',
      notifWord: 'notifikasi',
      reporting: 'Pelaporan',
      monthlyDay: 'Laporan bulanan tgl',
      workDays: 'hari kerja',
      ptTarget: 'Target performance test',
      tonUnit: 'ton',
      pmOwner: 'PM Proyek (Pemilik)',
      overviewTitle: 'Pendahuluan & Ringkasan Proyek',
      overviewSub: 'Pendahuluan Umum',
      secOverview: 'Pengantar',
      secKetentuan: 'Ketentuan & Prosedur Pelaksanaan',
      secCatatan: 'Catatan Penyesuaian Proyek',
      secData: 'Data Rencana',
      wbsL3Note: 'Ringkasan WBS (Level 1–3: fase & disiplin) · rincian lengkap Level 1–7 disajikan pada Lampiran A',
      wbsCode: 'Kode',
      wbsDesc: 'Uraian Pekerjaan',
      wbsEmpty: 'WBS belum tersedia.',
      wbsSnap: 'snapshot beku',
      wbsLive: 'dari baseline aktif',
      wbsFoot: 'Bobot = Weight Factor (% terhadap proyek)',
      appA: 'Work Breakdown Structure (WBS) Lengkap L1–L7',
      appB: 'Jadwal Bayar Bulanan',
      appC: 'Register PEP (Risiko, Interface, K3, Perubahan, Mutu)',
      appD: 'Dokumen Kontrak Acuan',
      appE: 'Daftar Lengkap Aktivitas Lintasan Kritis',
      regType: 'Jenis',
      regNo: 'No',
      regTitle: 'Judul',
      regPic: 'PIC',
      regDue: 'Target',
      regStat: 'Status',
      regEmpty: 'Belum ada item register.',
      docTitle: 'Judul Dokumen',
      docNo: 'Nomor Dokumen',
      docEmpty: 'Belum ada dokumen kategori KONTRAK di Document Control.',
      cpmSrc: 'Master Schedule Rev',
      cpmFloat: 'aktivitas float ≤ 0',
      cpmFirst: 'ditampilkan',
      cpmSorted: 'pertama, urut tanggal',
      cpmSortedAll: 'urut tanggal',
      cpmNote: 'Ringkasan jalur penentu disajikan pada Bab 02.',
      cpmCode: 'Kode',
      cpmAct: 'Aktivitas',
      cpmDur: 'Durasi',
      cpmStart: 'Rencana Mulai',
      cpmEnd: 'Rencana Selesai',
      cpmTf: 'Float',
      cpmHk: 'hk',
      cpmMs: 'milestone',
      pageWord: 'Halaman',
      ofWord: 'dari',
      enFallbackNote: '',
    },
    en: {
      org: 'Infrastructure & Process Plant PMO · PT Petrokimia Gresik',
      title: 'PROJECT EXECUTION PLAN',
      draftWm: 'DRAFT',
      draftTag: 'DRAFT (preview, not yet approved)',
      approvedTag: 'APPROVED',
      contractor: 'EPC Contractor',
      contractVal: 'Contract Value',
      period: 'Contract Period',
      rev: 'PEP Revision',
      status: 'Document Status',
      approvalTitle: 'Approval & Sign-Off Sheet',
      prepBy: 'Prepared by',
      prepRole: 'Project PIC / Control',
      apprBy: 'Approved by',
      apprRole: 'Owner Project Manager',
      dateLbl: 'Date',
      revHistTitle: 'Revision History',
      revCol: 'Rev',
      statCol: 'Status',
      reasonCol: 'Reason',
      subCol: 'Submitted',
      appCol: 'Approved',
      initIssue: 'Initial issue',
      tocTitle: 'Table of Contents',
      tocOverview: 'General Project Overview & Executive Summary',
      babPrefix: 'Chapter',
      babUpper: 'CHAPTER',
      lampPrefix: 'Appendix',
      lampUpper: 'APPENDIX',
      sumTitle: 'Project Executive Summary',
      projLbl: 'Project',
      umPph: 'Advance payment / WHT (PPh)',
      bondTkdn: 'Performance bond / TKDN bond',
      slaRev: 'Document review SLA',
      daysWord: 'days',
      notifWord: 'notification',
      reporting: 'Reporting',
      monthlyDay: 'Monthly report by day',
      workDays: 'working days',
      ptTarget: 'Performance test target',
      tonUnit: 'tons',
      pmOwner: 'Project Manager (Owner)',
      overviewTitle: 'General Overview & Project Summary',
      overviewSub: 'General Introduction',
      secOverview: 'Overview',
      secKetentuan: 'Provisions & Execution Procedures',
      secCatatan: 'Project-Specific Notes',
      secData: 'Baseline Plan Data',
      wbsL3Note: 'WBS Summary (Level 1–3: phases & disciplines) · complete Level 1–7 breakdown is provided in Appendix A',
      wbsCode: 'Code',
      wbsDesc: 'Work Description',
      wbsEmpty: 'WBS data is not yet available.',
      wbsSnap: 'frozen snapshot',
      wbsLive: 'from active baseline',
      wbsFoot: 'Weight = Weight Factor (% of total project)',
      appA: 'Complete Work Breakdown Structure (WBS) L1–L7',
      appB: 'Monthly Payment Schedule',
      appC: 'PEP Registers (Risk, Interface, HSE, Change, Quality)',
      appD: 'Contract Reference Documents',
      appE: 'Complete Critical Path Activity Listing',
      regType: 'Type',
      regNo: 'No.',
      regTitle: 'Title',
      regPic: 'PIC',
      regDue: 'Target Date',
      regStat: 'Status',
      regEmpty: 'No register items recorded.',
      docTitle: 'Document Title',
      docNo: 'Document Number',
      docEmpty: 'No KONTRAK category documents recorded in Document Control.',
      cpmSrc: 'Master Schedule Rev',
      cpmFloat: 'activities with total float ≤ 0',
      cpmFirst: 'showing first',
      cpmSorted: 'sorted by date',
      cpmSortedAll: 'sorted by date',
      cpmNote: 'Driving critical path summary is presented in Chapter 02.',
      cpmCode: 'Code',
      cpmAct: 'Activity',
      cpmDur: 'Duration',
      cpmStart: 'Planned Start',
      cpmEnd: 'Planned Finish',
      cpmTf: 'Float',
      cpmHk: 'wd',
      cpmMs: 'milestone',
      pageWord: 'Page',
      ofWord: 'of',
      enFallbackNote: '[Original Indonesian contract clause — optional English translation has not been entered]',
    },
  };

  function tr(lang, id, en) {
    return lang === 'en' ? en : id;
  }

  function fmtDateLocale(v, lang) {
    if (!v) return '—';
    const s = String(v).trim();
    const mId = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
    const mEn = ['January','February','March','April','May','June','July','August','September','October','November','December'];
    const M = lang === 'en' ? mEn : mId;
    const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (iso) {
      const y = iso[1], mo = parseInt(iso[2], 10) - 1, d = parseInt(iso[3], 10);
      if (mo >= 0 && mo < 12) return lang === 'en' ? (M[mo] + ' ' + d + ', ' + y) : (d + ' ' + M[mo] + ' ' + y);
    }
    const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (dmy) {
      const d = parseInt(dmy[1], 10), mo = parseInt(dmy[2], 10) - 1, y = dmy[3];
      if (mo >= 0 && mo < 12) return lang === 'en' ? (M[mo] + ' ' + d + ', ' + y) : (d + ' ' + M[mo] + ' ' + y);
    }
    const t = new Date(s);
    if (isNaN(t.getTime())) return s;
    return t.toLocaleDateString(lang === 'en' ? 'en-US' : 'id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  function fmtPeriod(a, b, lang) {
    const da = fmtDateLocale(a, lang), db = fmtDateLocale(b, lang);
    if (da === '—' && db === '—') return '—';
    return lang === 'en' ? (da + ' – ' + db) : (da + ' s.d. ' + db);
  }

  function countRegs(registers, jenis) {
    return (registers || []).filter(function (r) { return r.jenis === jenis; }).length;
  }

  function buildContext(d, wbs, helpers, lang) {
    const k = d.kontrak || {};
    const live = d.live || {};
    const p = live.profile || {};
    const w = live.weekly || {};
    const ms = live.ms || {};
    const rows = helpers.pepPlanRows(d);
    const org = k.org || {};
    const own = org.owner || {};
    const ctr = org.contractor || {};
    const ownPm = (own.pm && own.pm.nama) ? String(own.pm.nama).trim() : '';
    const ctrPm = (ctr.pm && ctr.pm.nama) ? String(ctr.pm.nama).trim() : '';
    const bMap = {};
    (d.bobot || []).forEach(function (x) {
      bMap[x.bidang] = (bMap[x.bidang] || 0) + Number(x.bobot || 0);
    });
    const wb = w.bobot || {};
    const bobotE = wb.E != null ? wb.E : bMap.E;
    const bobotP = wb.P != null ? wb.P : bMap.P;
    const bobotC = wb.C != null ? wb.C : bMap.C;
    const bobotCom = wb.COM != null ? wb.COM : bMap.COM;
    const cpmBase = (ms.cpm && ms.cpm.baseline) || null;
    const cpmSummary = cpmBase && (cpmBase.segs || []).length ? cpmBase : (ms.cpm || null);
    return {
      d, k, live, p, w, ms, rows, wbs,
      title: d.projectName || d.projectId || '—',
      contractor: p.contractor || '—',
      contractStr: p.contract ? helpers.fmtRpFull(p.contract, lang) : '—',
      start: fmtDateLocale(p.startDate, lang),
      finish: fmtDateLocale(p.finishDate, lang),
      durM: rows.length || 0,
      bobotE, bobotP, bobotC, bobotCom,
      ownPm, ctrPm,
      ownMgrCount: (Array.isArray(own.managers) ? own.managers : []).filter(function (m) { return String(m.nama || '').trim(); }).length,
      ctrMgrCount: (Array.isArray(ctr.managers) ? ctr.managers : []).filter(function (m) { return String(m.nama || '').trim(); }).length,
      cpmSummary,
      fmtNum: function (v, dec) { return helpers.fmtNum(v, dec, lang); },
      esc: helpers.esc,
    };
  }

  function buildGeneralOverview(ctx, lang) {
    const f = ctx.fmtNum;
    const bTxt = [
      ctx.bobotE != null ? 'Engineering ' + f(ctx.bobotE) + '%' : '',
      ctx.bobotP != null ? 'Procurement ' + f(ctx.bobotP) + '%' : '',
      ctx.bobotC != null ? 'Construction ' + f(ctx.bobotC) + '%' : '',
      ctx.bobotCom != null ? 'Commissioning ' + f(ctx.bobotCom) + '%' : '',
    ].filter(Boolean).join(', ');
    const durStr = ctx.durM ? (lang === 'en' ? ctx.durM + ' months' : ctx.durM + ' bulan') : (lang === 'en' ? 'the contracted schedule' : 'durasi kontrak yang ditetapkan');

    if (lang === 'en') {
      return '<p>This Project Execution Plan (PEP) establishes the unified governance, baseline controls, and operational procedures for executing the <b>' + ctx.esc(ctx.title) + '</b> project at PT Petrokimia Gresik, implemented in collaboration with <b>' + ctx.esc(ctx.contractor) + '</b>. With a contract value of <b>' + ctx.esc(ctx.contractStr) + '</b> over a planned execution period from <b>' + ctx.esc(ctx.start) + '</b> to <b>' + ctx.esc(ctx.finish) + '</b> (' + ctx.esc(durStr) + '), this document serves as the single authoritative reference aligning Owner and Contractor teams from Engineering through Commissioning and Handover.</p>' +
        '<p>To ensure disciplined execution, the project scope is structured into fifteen (15) core chapters organized across five integrated management pillars: (1) <b>Baseline & Core Controls</b> (Chapters 01–04), linking the Work Breakdown Structure, integrated schedule, budget/payment plan, and progress weighting' + (bTxt ? ' (' + ctx.esc(bTxt) + ')' : '') + '; (2) <b>Organization & Document Governance</b> (Chapters 05–06 & 13); (3) <b>Risk, Procurement, Quality & HSE</b> (Chapters 07–10); (4) <b>Interface & Reporting</b> (Chapters 11–12); and (5) <b>Change Management & Close-Out</b> (Chapters 14–15).</p>' +
        '<p>' + (ctx.d.doc.isFrozen
          ? 'This PEP Revision ' + ctx.esc(ctx.d.doc.rev) + ' has been formally approved and frozen as the official project baseline. All plan figures presented in Chapters 01 through 15 reflect the sanctioned baseline without actual execution distortion.'
          : 'This document is currently issued as a working Draft (Revision ' + ctx.esc(ctx.d.doc.rev) + ') for internal alignment and verification prior to formal approval and baseline freeze.') + '</p>';
    }

    return '<p>Dokumen Project Execution Plan (PEP) ini merupakan pedoman tata kelola terpadu, acuan baseline pengendalian, serta prosedur operasional pelaksanaan proyek <b>' + ctx.esc(ctx.title) + '</b> di lingkungan PT Petrokimia Gresik bersama Kontraktor Pelaksana <b>' + ctx.esc(ctx.contractor) + '</b>. Dengan nilai kontrak sebesar <b>' + ctx.esc(ctx.contractStr) + '</b> dan periode pelaksanaan rencana mulai <b>' + ctx.esc(ctx.start) + '</b> sampai dengan <b>' + ctx.esc(ctx.finish) + '</b> (' + ctx.esc(durStr) + '), dokumen ini menjadi rujukan tunggal bagi Tim Pemilik dan Tim Kontraktor sejak tahap Engineering hingga Commissioning dan Serah Terima.</p>' +
      '<p>Agar pengendalian berjalan terstruktur dan saling terhubung, seluruh rencana pelaksanaan disusun ke dalam lima belas (15) bab yang terbagi atas lima klaster utama: (1) <b>Baseline & Pengendalian Inti</b> (Bab 01–04) yang menyatukan WBS, jadwal terpadu, anggaran/termin, dan metode pengukuran kemajuan' + (bTxt ? ' (' + ctx.esc(bTxt) + ')' : '') + '; (2) <b>Organisasi & Tata Kelola Dokumen</b> (Bab 05–06 & 13); (3) <b>Risiko, Pengadaan, Mutu & K3L</b> (Bab 07–10); (4) <b>Interface & Pelaporan</b> (Bab 11–12); serta (5) <b>Manajemen Perubahan & Penutupan Proyek</b> (Bab 14–15).</p>' +
      '<p>' + (ctx.d.doc.isFrozen
        ? 'Dokumen PEP Revisi ' + ctx.esc(ctx.d.doc.rev) + ' ini telah disahkan dan dibekukan sebagai baseline resmi proyek. Seluruh angka dan tabel pada Bab 01 hingga Bab 15 merepresentasikan rencana induk yang telah disetujui.'
        : 'Dokumen ini diterbitkan sebagai Pratinjau Draf (Revisi ' + ctx.esc(ctx.d.doc.rev) + ') untuk penyelarasan dan verifikasi sebelum pengesahan serta pembekuan baseline resmi.') + '</p>';
  }

  function clusterIntro(clId, lang) {
    const map = {
      C1: {
        id: 'Klaster pertama ini membentuk fondasi pengendalian proyek (*Project Control Baseline*): menguraikan lingkup ke dalam paket kerja terukur (Bab 01), menyusunnya ke dalam lini masa & lintasan kritis (Bab 02), mengonversinya menjadi rencana anggaran serta termin pembayaran (Bab 03), dan menetapkan aturan baku pengukuran progres fisik (Bab 04).',
        en: 'This first cluster establishes the core Project Control Baseline: decomposing scope into measurable work packages (Chapter 01), sequencing them into the master schedule and critical path (Chapter 02), translating progress into budget and payment milestones (Chapter 03), and defining objective physical progress measurement rules (Chapter 04).',
      },
      C2: {
        id: 'Klaster ini menetapkan siapa yang bertanggung jawab atas pelaksanaan (Bab 05) serta bagaimana dokumen teknis direview, disetujui (Bab 06), diberi nomor, dan diarsipkan (Bab 13) agar tidak terjadi hambatan persetujuan maupun kehilangan jejak dokumen selama proyek berlangsung.',
        en: 'This cluster defines project accountability and leadership (Chapter 05) alongside formal governance for reviewing and approving engineering deliverables (Chapter 06) and controlling project documentation and numbering (Chapter 13).',
      },
      C3: {
        id: 'Klaster ketiga memastikan seluruh aspek pengamanan eksekusi berjalan beriringan: mitigasi risiko sejak dini (Bab 07), pengendalian pengadaan dan TKDN (Bab 08), penjaminan mutu konstruksi dan pengujian (Bab 09), serta penerapan standar keselamatan kerja dan lingkungan K3L (Bab 10).',
        en: 'This third cluster safeguards project execution across four operational pillars: proactive risk mitigation (Chapter 07), procurement and local content control (Chapter 08), quality assurance and inspection management (Chapter 09), and Health, Safety & Environment (HSE) compliance (Chapter 10).',
      },
      C4: {
        id: 'Klaster ini mengatur titik temu fisik maupun operasional antara proyek baru dengan fasilitas pabrik eksisting (Bab 11) serta mekanisme komunikasi formal dan pelaporan berkala kepada manajemen (Bab 12).',
        en: 'This cluster governs physical and operational interfaces between new project facilities and existing plant operations (Chapter 11), supported by structured progress reporting and coordination meetings (Chapter 12).',
      },
      C5: {
        id: 'Klaster penutup mengatur tata kelola perubahan yang terkendali apabila terjadi penyesuaian lingkup/jadwal/biaya selama pelaksanaan (Bab 14), hingga proses pengujian akhir, serah terima fasilitas, dan penutupan proyek secara administratif maupun teknis (Bab 15).',
        en: 'The closing cluster establishes formal change control procedures for any scope, schedule, or cost adjustments during execution (Chapter 14), culminating in performance testing, handover, and formal project close-out (Chapter 15).',
      },
    };
    const item = map[clId];
    return item ? (lang === 'en' ? item.en : item.id) : '';
  }

  function babNarrative(no, ctx, lang) {
    const f = ctx.fmtNum;
    const esc = ctx.esc;
    const k = ctx.k;
    const live = ctx.live;
    const epcTotal = (live.epc && live.epc.totalItems) || 0;
    const engTotal = (live.eng && live.eng.totalDocs) || 0;
    const actCount = (ctx.ms && ctx.ms.actCount) || 0;
    const critCount = (ctx.ms && ctx.ms.criticalCount) || 0;
    const segCount = (ctx.cpmSummary && ctx.cpmSummary.segs) ? ctx.cpmSummary.segs.length : 0;
    const bondsCount = (live.docs && live.docs.bonds) ? live.docs.bonds.length : 0;
    const procCount = (live.epc && live.epc.procCount) || 0;
    const vendCount = (live.epc && live.epc.procVendors) ? live.epc.procVendors.length : 0;

    if (lang === 'en') {
      switch (no) {
        case 1: return {
          intro: '<p>Before establishing detailed schedules and cost baselines for <b>' + esc(ctx.title) + '</b>, the entire EPC scope of work is decomposed hierarchically through a standardized Work Breakdown Structure (WBS). By structuring <b>' + f(epcTotal, 0) + '</b> EPCC baseline items and <b>' + f(engTotal, 0) + '</b> engineering deliverables under consistent discipline and facility codes, every work package has a clear weight factor and single point of accountability.</p>',
          dataLead: 'The summary below outlines the baseline item distribution across Engineering, Procurement, Construction, and Commissioning, followed by the Level 1–3 WBS hierarchy (full Level 1–7 breakdown is provided in Appendix A).',
          bridge: 'Each work package defined in this WBS serves directly as the structural backbone for activity sequencing and critical path scheduling in <b>Chapter 02 (Project Schedule)</b>, as well as the cost and progress weighting structure in <b>Chapters 03 and 04</b>.',
        };
        case 2: return {
          intro: '<p>The integrated Project Schedule translates the WBS work packages into a time-phased execution plan spanning from <b>' + esc(ctx.start) + '</b> to <b>' + esc(ctx.finish) + '</b>' + (ctx.durM ? ' (' + ctx.durM + ' monthly cut-off periods)' : '') + '. ' + (actCount ? 'Based on the imported Master Schedule comprising <b>' + f(actCount, 0) + '</b> activities (' + f(critCount, 0) + ' critical activities' + (segCount ? ', consolidated into <b>' + segCount + '</b> driving critical segments' : '') + '), project controls focus closely on maintaining zero slippage along the driving critical path.' : 'Schedule control tracks monthly planned S-curve milestones against contractual completion targets.') + '</p>',
          dataLead: 'The indicators, planned S-curve, cut-off milestone table, and driving critical path summary below establish the official time baseline (detailed activity list is attached in Appendix E).',
          bridge: 'Planned physical progress milestones across each monthly cut-off directly govern the invoicing and payment schedule detailed in <b>Chapter 03 (Cost Control & Budgeting)</b>.',
        };
        case 3: return {
          intro: '<p>Cost Control and Budgeting align the contractual price of <b>' + esc(ctx.contractStr) + '</b> with planned monthly cash-out, down payment amortization (' + esc(k.um_pct != null ? k.um_pct + '%' : 'per contract') + '), tax deductions (PPh ' + esc(k.pph_pct != null ? k.pph_pct + '%' : 'per regulation') + '), and financial security instruments. Currently, <b>' + bondsCount + '</b> bond/insurance policy records are tracked to ensure continuous coverage throughout execution.</p>',
          dataLead: 'The financial baseline below summarizes contract budget parameters, planned monthly billing projections (complete table in Appendix B), and active bond/insurance coverage.',
          bridge: 'Because contractor billing eligibility relies on verified physical achievement, the objective weighting and cut-off rules for progress measurement are defined next in <b>Chapter 04</b>.',
        };
        case 4: return {
          intro: '<p>Progress Measurement establishes an auditable, single-source calculation method across all four EPC phases so that Owner and Contractor share identical progress figures during weekly and monthly reviews. This prevents subjective claims and ensures earned value directly reflects actual field and engineering completion.</p>',
          dataLead: 'The comparison table below confirms alignment between contractual phase weightings and active dashboard baseline weightings.',
          bridge: 'With Scope (Ch. 01), Schedule (Ch. 02), Cost (Ch. 03), and Progress Rules (Ch. 04) established, <b>Cluster 2 (starting with Chapter 05)</b> defines the project organization responsible for executing this baseline.',
        };
        case 5: return {
          intro: '<p>Clear lines of authority and communication between Owner (PT Petrokimia Gresik) and Contractor (<b>' + esc(ctx.contractor) + '</b>) are essential for timely decision-making across home-office engineering and site construction. ' + (ctx.ownPm ? 'Owner execution is led by <b>' + esc(ctx.ownPm) + '</b> supported by ' + ctx.ownMgrCount + ' functional managers.' : 'Key Owner and Contractor leadership roles are designated below to anchor cross-functional coordination.') + '</p>',
          dataLead: 'The organization charts below map the designated Project Managers and functional leads for both Owner and Contractor teams.',
          bridge: 'The authorities established in this organization structure directly govern engineering document sign-off responsibilities in <b>Chapter 06</b> and document control workflows in <b>Chapter 13</b>.',
        };
        case 6: return {
          intro: '<p>Timely engineering review and approval prevent downstream procurement and construction bottlenecks. All <b>' + f(engTotal, 0) + '</b> engineering deliverables follow a standardized IFR → IFA → IFC workflow with a contractual Owner review SLA of <b>' + esc(k.review_days || 7) + ' calendar days</b> plus a <b>' + esc(k.review_notif_days || 3) + '-day</b> notification window.</p>',
          dataLead: 'The workflow diagram and SLA metrics below summarize the mandatory review cycle from contractor submission to IFC release.',
          bridge: 'Approved engineering deliverables and formal transmittals are archived and numbered under the Document Control standards defined in <b>Chapter 13</b>, while procurement requisitions feed into <b>Chapter 08</b>.',
        };
        case 7: return {
          intro: '<p>Proactive Risk Management identifies technical, schedule, commercial, and interface threats before they impact project objectives. Using a standardized 5×5 Likelihood-by-Impact matrix, each identified risk is assigned a Risk Owner and concrete mitigation plan.</p>',
          dataLead: 'The Risk Register and 5×5 matrix below capture currently identified project risks and their severity ratings (full register in Appendix C).',
          bridge: 'Supply-chain and vendor-related risks identified here are actively monitored through procurement expediting in <b>Chapter 08</b>, while site safety risks link directly to <b>Chapter 10</b>.',
        };
        case 8: return {
          intro: '<p>Procurement and Vendor Control manage <b>' + f(procCount, 0) + '</b> procurement items across <b>' + f(vendCount, 0) + '</b> tracked vendors, covering inquiry, technical/commercial evaluation, FAT, shipping (FOB/MOS), and customs/receiving. Compliance with domestic content (TKDN) commitments is safeguarded by a <b>' + esc((k.jaminan_tkdn_pct || 5) + '%') + '</b> TKDN bond.</p>',
          dataLead: 'The metrics and vendor summary below outline key supply sources and procurement control parameters.',
          bridge: 'All fabricated equipment and materials procured under this chapter must pass inspection and quality verification as governed by <b>Chapter 09 (Quality Management)</b> prior to site installation.',
        };
        case 9: return {
          intro: '<p>Quality Management ensures that all engineering, fabricated equipment, and field construction meet applicable codes, project specifications, and Owner inspection witness requirements. Non-conformances and Punch List items (Category A/B/C) are tracked rigorously to closure before Mechanical Completion.</p>',
          dataLead: 'The quality metrics and punch/quality register below summarize QA/QC documentation and inspection tracking.',
          bridge: 'Quality inspection and testing activities at site are executed hand-in-hand with strict safety and permit-to-work controls defined in <b>Chapter 10 (HSE)</b>.',
        };
        case 10: return {
          intro: '<p>Health, Safety, and Environment (HSE) holds the highest priority across all engineering, fabrication, and site activities, targeting zero fatalities and zero lost-time incidents. Execution adheres to the project HSE Plan' + (k.hse_plan_title ? ' (<b>' + esc(k.hse_plan_title) + '</b>)' : '') + ' and contractual environmental/safety regulations.</p>',
          dataLead: 'The HSE reference and compliance checklist below track mandatory safety programs, P2K3, JSA/HIRADC, and environmental reporting.',
          bridge: 'Safe execution within or adjacent to operating plant areas requires tight battery-limit coordination as detailed next in <b>Chapter 11 (Interface Management)</b>.',
        };
        case 11: return {
          intro: '<p>Interface Management defines clear physical and operational boundaries (battery limits) between the new project facilities and existing PT Petrokimia Gresik plant operations, including Owner-supplied utilities, tie-in windows, and SIMOPS precautions.</p>',
          dataLead: 'The Interface Register below documents key battery-limit items, responsible parties, and target coordination dates.',
          bridge: 'Interface resolutions, tie-in approvals, and cross-team action items are formally tracked through periodic meetings and reports in <b>Chapter 12</b>.',
        };
        case 12: return {
          intro: '<p>Structured Project Reporting provides management with accurate, timely visibility into physical progress, cost performance, critical issues, and corrective actions. Weekly progress reports are issued continuously, while monthly reports are submitted no later than day <b>' + esc(k.monthly_report_day || 5) + '</b> and Minutes of Meeting (MoM) within <b>' + esc(k.mom_days || 3) + ' working days</b>.</p>',
          dataLead: 'The reporting parameters below define mandatory submission cut-offs and meeting governance rhythms.',
          bridge: 'All formal reports, MoMs, and official correspondence generated under this rhythm are controlled and indexed under <b>Chapter 13 (Documentation & Data Control)</b>.',
        };
        case 13: return {
          intro: '<p>Documentation and Data Control ensure that all <b>' + f((live.docs && live.docs.total) || 0, 0) + '</b> registered project documents, drawings, and correspondence follow standardized numbering, transmittal tracking, and centralized digital archiving with OCR searchability.</p>',
          dataLead: 'The indicators below summarize total registered documents, contract reference files, and OCR-indexed files available for project control.',
          bridge: 'Whenever formal correspondence or engineering reviews result in scope, schedule, or cost adjustments, they are processed through <b>Chapter 14 (Change Management)</b>.',
        };
        case 14: return {
          intro: '<p>Change Management protects the project baseline by ensuring that no scope, schedule, or cost modification is executed without formal evaluation and authorization (CN → CP → CO). Contractor change proposals are evaluated within <b>' + esc(k.co_eval_days || 7) + ' working days</b>, and approved Change Orders trigger a new PEP revision.</p>',
          dataLead: 'The workflow, contract addenda history, and Change Log below record all baseline adjustments.',
          bridge: 'Once all authorized changes are integrated and field works reach completion, the project transitions into its final phase in <b>Chapter 15 (Handover & Close-Out)</b>.',
        };
        case 15: return {
          intro: '<p>Handover and Project Close-Out govern the systematic transition from construction to plant operation through Mechanical Completion, Pre-Commissioning, Commissioning, and Performance Testing (minimum <b>' + esc(k.pt_min_ton || 1000) + ' tons</b> over <b>' + esc(k.pt_days || 3) + ' consecutive days</b>), followed by PHO, Maintenance Bond period, FHO, and Lessons Learned.</p>',
          dataLead: 'The close-out parameters below define performance test acceptance criteria, warranty/maintenance periods, and final handover milestones.',
          bridge: 'This concluding chapter completes the end-to-end execution lifecycle of <b>' + esc(ctx.title) + '</b>, linking back to the baseline commitments established in <b>Chapters 01–04</b>.',
        };
      }
    }

    switch (no) {
      case 1: return {
        intro: '<p>Sebelum menyusun jadwal rinci dan anggaran proyek <b>' + esc(ctx.title) + '</b>, seluruh lingkup pekerjaan EPC diuraikan secara hierarkis ke dalam Work Breakdown Structure (WBS). Dengan memetakan <b>' + f(epcTotal, 0) + '</b> item baseline EPCC serta <b>' + f(engTotal, 0) + '</b> dokumen engineering ke dalam kode disiplin dan fasilitas yang seragam, setiap paket kerja memiliki bobot dan penanggung jawab yang terukur.</p>',
        dataLead: 'Ringkasan di bawah ini menampilkan sebaran item baseline per bidang (Engineering, Procurement, Construction, Commissioning) beserta hierarki WBS Level 1–3 (rincian lengkap Level 1–7 disajikan pada Lampiran A).',
        bridge: 'Setiap paket kerja pada WBS ini menjadi tulang punggung penyusunan urutan aktivitas dan lintasan kritis pada <b>Bab 02 (Jadwal Proyek)</b> serta dasar pembobotan biaya dan progres pada <b>Bab 03 dan Bab 04</b>.',
      };
      case 2: return {
        intro: '<p>Jadwal Proyek terintegrasi menerjemahkan paket kerja WBS ke dalam lini masa pelaksanaan dari <b>' + esc(ctx.start) + '</b> hingga <b>' + esc(ctx.finish) + '</b>' + (ctx.durM ? ' (' + ctx.durM + ' periode cut-off bulanan)' : '') + '. ' + (actCount ? 'Berdasarkan Master Schedule yang memuat <b>' + f(actCount, 0) + '</b> aktivitas (' + f(critCount, 0) + ' aktivitas kritis' + (segCount ? ', dirangkum menjadi <b>' + segCount + '</b> segmen jalur penentu' : '') + '), pengendalian jadwal difokuskan agar tidak terjadi pergeseran pada jalur penentu tersebut.' : 'Pengendalian jadwal memantau kesesuaian kurva S rencana terhadap target penyelesaian kontrak.') + '</p>',
        dataLead: 'Indikator jadwal, grafik kurva S rencana, tabel milestone cut-off bulanan, dan ringkasan jalur penentu berikut menjadi baseline waktu resmi proyek (daftar aktivitas lengkap pada Lampiran E).',
        bridge: 'Pencapaian milestone progres fisik pada setiap cut-off bulanan menjadi dasar langsung bagi rencana penagihan dan pembayaran pada <b>Bab 03 (Pengendalian Biaya & Anggaran)</b>.',
      };
      case 3: return {
        intro: '<p>Pengendalian Biaya & Anggaran menyelaraskan nilai kontrak sebesar <b>' + esc(ctx.contractStr) + '</b> dengan proyeksi arus kas bulanan, amortisasi uang muka (' + esc(k.um_pct != null ? k.um_pct + '%' : 'sesuai kontrak') + '), pemotongan PPh (' + esc(k.pph_pct != null ? k.pph_pct + '%' : 'sesuai ketentuan') + '), serta instrumen jaminan. Saat ini tercatat <b>' + bondsCount + '</b> dokumen jaminan/asuransi untuk menjaga perlindungan finansial proyek.</p>',
        dataLead: 'Data rencana di bawah merangkum parameter anggaran kontrak, proyeksi tagihan bulanan (tabel lengkap pada Lampiran B), dan daftar jaminan serta asuransi aktif.',
        bridge: 'Karena kelayakan penagihan termin bergantung pada capaian fisik yang terverifikasi, kaidah objektif perhitungan progres diatur pada <b>Bab 04 (Metode Pengukuran Kemajuan)</b>.',
      };
      case 4: return {
        intro: '<p>Metode Pengukuran Kemajuan menetapkan rumus perhitungan progres fisik yang seragam dan dapat diaudit pada keempat bidang EPC, sehingga Tim Pemilik dan Kontraktor menggunakan satu sumber angka yang sama dalam rapat mingguan maupun bulanan.</p>',
        dataLead: 'Tabel perbandingan di bawah memastikan keselarasan antara bobot kontrak dan bobot baseline aktif pada dashboard.',
        bridge: 'Setelah fondasi Lingkup (Bab 01), Jadwal (Bab 02), Biaya (Bab 03), dan Aturan Progres (Bab 04) ditetapkan, <b>Klaster 2 (mulai Bab 05)</b> menetapkan struktur organisasi yang bertanggung jawab mengeksekusi baseline tersebut.',
      };
      case 5: return {
        intro: '<p>Kejelasan struktur organisasi dan garis koordinasi antara PT Petrokimia Gresik (Pemilik) dan <b>' + esc(ctx.contractor) + '</b> (Kontraktor) menjadi kunci kelancaran pengambilan keputusan di kantor pusat maupun lokasi proyek. ' + (ctx.ownPm ? 'Tim Pemilik dipimpin oleh <b>' + esc(ctx.ownPm) + '</b> dengan dukungan ' + ctx.ownMgrCount + ' pejabat manajer bidang.' : 'Susunan pejabat kunci Pemilik dan Kontraktor ditetapkan sebagai pusat koordinasi lintas disiplin.') + '</p>',
        dataLead: 'Bagan organisasi berikut menampilkan penanggung jawab utama (PM Proyek) beserta jajaran manajer bidang dari sisi Pemilik maupun Kontraktor.',
        bridge: 'Wewenang yang ditetapkan pada struktur organisasi ini secara langsung mengatur kewenangan persetujuan dokumen teknis pada <b>Bab 06</b> dan tata kelola arsip pada <b>Bab 13</b>.',
      };
      case 6: return {
        intro: '<p>Proses Review & Approval Dokumen yang tepat waktu mencegah keterlambatan pengadaan dan konstruksi di lapangan. Seluruh <b>' + f(engTotal, 0) + '</b> dokumen engineering mengikuti alur IFR → IFA → IFC dengan batas waktu telaah Pemilik selama <b>' + esc(k.review_days || 7) + ' hari kalender</b> ditambah masa notifikasi <b>' + esc(k.review_notif_days || 3) + ' hari</b>.</p>',
        dataLead: 'Diagram alur dan metrik SLA di bawah merangkum siklus review wajib mulai dari pengajuan kontraktor hingga status siap konstruksi (IFC).',
        bridge: 'Dokumen yang telah disetujui dan surat pengantarnya dikelola penomoran serta pengarsipannya sesuai standar <b>Bab 13 (Dokumentasi & Manajemen Data)</b>, sementara spesifikasi pengadaan berlanjut ke <b>Bab 08</b>.',
      };
      case 7: return {
        intro: '<p>Manajemen Risiko bertujuan mengidentifikasi potensi ancaman teknis, jadwal, biaya, maupun interface sebelum berdampak pada sasaran proyek. Melalui Matriks Risiko 5×5 (Likelihood × Impact), setiap risiko ditetapkan pemiliknya (*Risk Owner*) beserta rencana mitigasinya.</p>',
        dataLead: 'Matriks 5×5 dan tabel Risk Register di bawah memuat daftar risiko yang teridentifikasi beserta tingkat keparahannya (rekap lengkap pada Lampiran C).',
        bridge: 'Risiko rantai pasok dan vendor dipantau lebih lanjut melalui pengendalian pengadaan pada <b>Bab 08</b>, sedangkan risiko keselamatan kerja ditangani pada <b>Bab 10</b>.',
      };
      case 8: return {
        intro: '<p>Pengendalian Pengadaan & Pemasok mengelola <b>' + f(procCount, 0) + '</b> item pengadaan dari <b>' + f(vendCount, 0) + '</b> vendor terdata, mencakup proses *inquiry*, evaluasi teknis/komersial, FAT, pengiriman (FOB/MOS), hingga penerimaan di lokasi. Komitmen kandungan lokal dijaga melalui Jaminan TKDN sebesar <b>' + esc((k.jaminan_tkdn_pct || 5) + '%') + '</b>.</p>',
        dataLead: 'Metrik dan daftar pemasok di bawah merangkum cakupan pengadaan serta parameter pengendalian komitmen TKDN.',
        bridge: 'Seluruh peralatan dan material yang dipasok wajib melewati verifikasi inspeksi dan pengendalian mutu pada <b>Bab 09 (Manajemen Mutu)</b> sebelum dipasang di lapangan.',
      };
      case 9: return {
        intro: '<p>Manajemen Mutu (QA/QC) menjamin seluruh pekerjaan enjiniring, fabrikasi peralatan, dan konstruksi memenuhi standar kode, spesifikasi teknis, serta persetujuan inspeksi Pemilik. Temuan ketidaksesuaian dan *Punch List* (Kategori A/B/C) dikendalikan hingga tuntas sebelum *Mechanical Completion*.</p>',
        dataLead: 'Ringkasan dokumen mutu (ITP/PHDS) dan register catatan mutu di bawah menjadi acuan pengawasan kualitas proyek.',
        bridge: 'Seluruh aktivitas inspeksi dan pengujian di lapangan dijalankan selaras dengan prosedur keselamatan kerja dan izin kerja pada <b>Bab 10 (K3 & Lingkungan)</b>.',
      };
      case 10: return {
        intro: '<p>Aspek Keselamatan, Kesehatan Kerja, dan Lingkungan (K3L) menempati prioritas tertinggi dalam seluruh tahapan proyek dengan target nihil kecelakaan fatal (*zero fatality*) dan nihil *lost time injury*. Pelaksanaan mengacu pada dokumen HSE Plan' + (k.hse_plan_title ? ' (<b>' + esc(k.hse_plan_title) + '</b>)' : '') + ' serta persyaratan K3L kontrak.</p>',
        dataLead: 'Acuan HSE Plan dan checklist kepatuhan K3L di bawah memantau pemenuhan P2K3, JSA/HIRADC, HAZOP/HAZID, PSSR, serta pelaporan lingkungan.',
        bridge: 'Pelaksanaan pekerjaan yang bersinggungan dengan area pabrik aktif memerlukan koordinasi batas lingkup yang ketat sebagaimana diatur pada <b>Bab 11 (Pengelolaan Interface & Koordinasi)</b>.',
      };
      case 11: return {
        intro: '<p>Pengelolaan Interface & Koordinasi menetapkan batas tanggung jawab fisik maupun operasional (*battery limit*) antara fasilitas proyek baru dan pabrik eksisting PT Petrokimia Gresik, termasuk penyediaan utilitas oleh Pemilik, jadwal *tie-in*, serta pengendalian operasi simultan (SIMOPS).</p>',
        dataLead: 'Interface Register di bawah mencatat daftar titik antarmuka utama, pihak penanggung jawab, serta target penyelesaiannya.',
        bridge: 'Hasil koordinasi *interface* dan tindak lanjut kesepakatan lapangan dilaporkan secara berkala melalui mekanisme rapat dan pelaporan pada <b>Bab 12</b>.',
      };
      case 12: return {
        intro: '<p>Pelaporan Proyek memastikan manajemen memperoleh gambaran akurat mengenai progres fisik, kinerja biaya, kendala kritis, dan rencana tindak lanjut. Laporan mingguan diterbitkan rutin setiap minggu, laporan bulanan paling lambat tanggal <b>' + esc(k.monthly_report_day || 5) + '</b>, dan risalah rapat (MoM) diterbitkan maksimal <b>' + esc(k.mom_days || 3) + ' hari kerja</b>.</p>',
        dataLead: 'Parameter pelaporan di bawah menetapkan jadwal batas waktu resmi penyampaian laporan dan risalah rapat proyek.',
        bridge: 'Seluruh laporan resmi, MoM, dan korespondensi yang diterbitkan dikelola penomoran dan pengarsipannya mengikuti standar <b>Bab 13 (Dokumentasi & Manajemen Data)</b>.',
      };
      case 13: return {
        intro: '<p>Dokumentasi & Manajemen Data menjamin seluruh <b>' + f((live.docs && live.docs.total) || 0, 0) + '</b> dokumen proyek, gambar teknik, dan surat-menyurat mengikuti format penomoran baku, pelacakan *transmittal*, serta pengarsipan terpusat yang terindeks untuk pencarian cepat.</p>',
        dataLead: 'Indikator di bawah menampilkan jumlah register dokumen, dokumen kontrak acuan, serta dokumen yang telah terindeks OCR pada sistem.',
        bridge: 'Apabila korespondensi atau hasil telaah teknis memunculkan penyesuaian lingkup, waktu, atau biaya, prosesnya ditangani melalui mekanisme <b>Bab 14 (Manajemen Perubahan)</b>.',
      };
      case 14: return {
        intro: '<p>Rencana Manajemen Perubahan (CCB) menjaga keutuhan baseline proyek dengan memastikan setiap perubahan lingkup, jadwal, atau biaya diproses secara formal melalui alur CN → CP → CO. Evaluasi usulan perubahan dibatasi maksimal <b>' + esc(k.co_eval_days || 7) + ' hari kerja</b>, dan setiap Change Order yang sah membuka revisi PEP berikutnya.</p>',
        dataLead: 'Alur perubahan, riwayat addendum kontrak, dan Change Log di bawah merekam seluruh penyesuaian baseline yang pernah diproses.',
        bridge: 'Setelah seluruh perubahan sah terintegrasi dan pekerjaan fisik rampung, proyek memasuki tahap akhir pada <b>Bab 15 (Handover & Penutupan Proyek)</b>.',
      };
      case 15: return {
        intro: '<p>Handover & Penutupan Proyek mengatur transisi fasilitas dari tahap konstruksi menuju operasi komersial melalui *Mechanical Completion*, *Pre-Commissioning*, *Commissioning*, dan *Performance Test* (target minimal <b>' + esc(k.pt_min_ton || 1000) + ' ton</b> selama <b>' + esc(k.pt_days || 3) + ' hari berturut-turut</b>), dilanjutkan PHO, masa pemeliharaan, FHO, serta penyusunan *Lessons Learned*.</p>',
        dataLead: 'Parameter serah terima di bawah merangkum kriteria uji kinerja, masa berlaku jaminan pemeliharaan, dan tonggak penutupan proyek.',
        bridge: 'Bab penutup ini melengkapi siklus hidup pelaksanaan proyek <b>' + esc(ctx.title) + '</b> secara utuh, terhubung kembali dengan komitmen baseline pada <b>Bab 01–04</b>.',
      };
    }
    return { intro: '', dataLead: '', bridge: '' };
  }

  function pickKetentuan(b, lang, noteFallback) {
    if (lang === 'en') {
      if (b.ketentuanEn && String(b.ketentuanEn).trim()) return { text: b.ketentuanEn, fallback: false };
      if (b.isDefaultText && b.defEn) return { text: b.defEn, fallback: false };
      return { text: b.ketentuan, fallback: !!noteFallback };
    }
    return { text: b.ketentuan, fallback: false };
  }

  function buildPrintHtml(opts) {
    const d = opts.DATA;
    const wbs = opts.wbs;
    const lang = opts.lang === 'en' ? 'en' : 'id';
    const L = LBL[lang];
    const esc = opts.esc;
    const k = d.kontrak || {};
    const p = (d.live && d.live.profile) || {};
    const frozen = d.doc && d.doc.isFrozen;
    const org = (k.org && k.org.owner) || {};
    const pm = org.pm || {};
    const title = d.projectName || d.projectId;
    const ctx = buildContext(d, wbs, opts, lang);

    const kv = function (rows) {
      return '<table class="pr-kv">' + rows.map(function (r) {
        return '<tr><th>' + esc(r[0]) + '</th><td>' + r[1] + '</td></tr>';
      }).join('') + '</table>';
    };

    const babs = d.babs || [];
    const clMap = {};
    (d.clusters || []).forEach(function (c) { clMap[c.id] = c; });

    const lampiran = [
      ['A', L.appA],
      ['B', L.appB],
      ['C', L.appC],
      ['D', L.appD],
    ];
    const cpAll = (d.live && d.live.ms && d.live.ms.cpm) || null;
    if (cpAll && (cpAll.chain || []).length) lampiran.push(['E', L.appE]);

    let h = '<div id="prRuler" style="position:absolute;visibility:hidden;height:263mm;width:1px;pointer-events:none"></div>';
    if (!frozen) h += '<div class="pr-wm">' + esc(L.draftWm) + '</div>';

    // 1. Sampul + Lembar Pengesahan + Riwayat Revisi (1 halaman utuh)
    const sign = function (role, name, jab, tgl) {
      return '<td><div class="pr-sg-r">' + esc(role) + '</div><div class="pr-sg-sp"></div>' +
        '<div class="pr-sg-n">' + esc(name || '……………………………') + '</div>' +
        '<div class="pr-sg-j">' + esc(jab) + '</div>' +
        '<div class="pr-sg-d">' + esc(L.dateLbl) + ': ' + esc(tgl) + '</div></td>';
    };
    h += '<section class="pr-cover-page">' +
      '<div class="pr-org">' + esc(L.org) + '</div>' +
      '<div class="pr-ttl">' + esc(L.title) + '</div><div class="pr-prj">' + esc(title) + '</div>' +
      kv([
        [L.contractor, esc(p.contractor || '—')],
        [L.contractVal, esc(p.contract ? opts.fmtRpFull(p.contract, lang) : '—') + (p.contractNote ? '<br><small>' + esc(p.contractNote) + '</small>' : '')],
        [L.period, esc(fmtPeriod(p.startDate, p.finishDate, lang))],
        [L.rev, 'Rev ' + esc(d.doc.rev)],
        [L.status, frozen ? esc(L.approvedTag) + ' · ' + esc(fmtDateLocale(d.doc.approvedAt, lang)) : esc(L.draftTag)],
      ]) +
      '<div class="pr-cover-foot">' +
      '<h3 class="pr-subh">' + esc(L.approvalTitle) + '</h3><table class="pr-sg"><tr>' +
      sign(L.prepBy, d.doc.submittedByName, L.prepRole, d.doc.submittedAt ? fmtDateLocale(d.doc.submittedAt, lang) : '—') +
      sign(L.apprBy, String(pm.nama || '').trim(), pm.jabatan || L.apprRole, frozen ? fmtDateLocale(d.doc.approvedAt, lang) : '—') +
      '</tr></table>' +
      '<h3 class="pr-subh">' + esc(L.revHistTitle) + '</h3><table class="pep-tbl"><thead><tr>' +
      '<th>' + esc(L.revCol) + '</th><th>' + esc(L.statCol) + '</th><th>' + esc(L.reasonCol) + '</th><th>' + esc(L.subCol) + '</th><th>' + esc(L.appCol) + '</th>' +
      '</tr></thead><tbody>' +
      (d.revs || []).slice().sort(function (a, b) { return a.rev - b.rev; }).map(function (r) {
        return '<tr><td>' + r.rev + '</td><td>' + esc(r.status) + '</td><td>' + esc(r.alasan || (r.rev === 0 ? L.initIssue : '—')) + '</td><td>' + esc(r.submittedAt ? fmtDateLocale(r.submittedAt, lang) : '—') + '</td><td>' + esc(r.approvedAt ? fmtDateLocale(r.approvedAt, lang) : '—') + '</td></tr>';
      }).join('') + '</tbody></table></div></section>';

    // 2. Daftar Isi (format formal dengan garis titik-titik & nomor halaman)
    const tocRow = function (id, label) {
      return '<li><span class="pr-toc-t">' + esc(label) + '</span><span class="pr-toc-dot"></span><span class="pr-toc-p" data-toc-ref="' + esc(id) + '">—</span></li>';
    };
    h += '<section class="pr-page pr-toc-page"><h2>' + esc(L.tocTitle) + '</h2><ul class="pr-toc">' +
      tocRow('overview', L.tocOverview) +
      babs.map(function (b) {
        const bTitle = lang === 'en' ? (b.titleEn || b.title) : b.title;
        return tocRow('bab-' + b.no, L.babPrefix + ' ' + String(b.no).padStart(2, '0') + ' · ' + bTitle);
      }).join('') +
      '</ul><ul class="pr-toc pr-toc-app">' +
      lampiran.map(function (l) { return tocRow('lamp-' + l[0], L.lampPrefix + ' ' + l[0] + ' · ' + l[1]); }).join('') +
      '</ul></section>';

    // 3. Pendahuluan Umum + Ringkasan Proyek (1 bagian terpadu)
    h += '<section class="pr-page pr-overview" data-toc-id="overview"><div class="pr-bab-no">' + esc(L.overviewSub) + '</div>' +
      '<h2>' + esc(L.overviewTitle) + '</h2><div class="pr-narr">' + buildGeneralOverview(ctx, lang) + '</div>' +
      '<h3 style="margin-top:16px">' + esc(L.sumTitle) + '</h3>' +
      kv([
        [L.projLbl, esc(title)],
        [L.contractor, esc(p.contractor || '—')],
        [L.contractVal, esc(p.contract ? opts.fmtRpFull(p.contract, lang) : '—')],
        [L.period, esc(fmtPeriod(p.startDate, p.finishDate, lang))],
        [L.umPph, esc((opts.pepHas(k.um_pct) ? k.um_pct + '%' : '—') + ' / ' + (opts.pepHas(k.pph_pct) ? k.pph_pct + '%' : '—'))],
        [L.bondTkdn, esc((opts.pepHas(k.jaminan_pelaksanaan_pct) ? k.jaminan_pelaksanaan_pct + '%' : '—') + ' / ' + (k.jaminan_tkdn_pct || 5) + '%')],
        [L.slaRev, esc((k.review_days || 7) + ' ' + L.daysWord + ' + ' + L.notifWord + ' ' + (k.review_notif_days || 3) + ' ' + L.daysWord)],
        [L.reporting, esc(L.monthlyDay + ' ' + (k.monthly_report_day || 5) + ' · MoM ≤ ' + (k.mom_days || 3) + ' ' + L.workDays)],
        [L.ptTarget, esc((k.pt_min_ton || 1000) + ' ' + L.tonUnit + ' · ' + (k.pt_days || 3) + ' ' + L.daysWord)],
        [L.pmOwner, esc(String(pm.nama || '').trim() || '—')],
      ]) + '</section>';

    // 4. Bab 01-15 (bersih tanpa card klaster, tanpa "Sumber:", tanpa box AI)
    babs.forEach(function (b) {
      const bTitle = lang === 'en' ? (b.titleEn || b.title) : b.title;
      const nar = babNarrative(b.no, ctx, lang);
      const ket = pickKetentuan(b, lang, L.enFallbackNote);

      let body = opts.renderRencanaHtml(b.no, lang);
      if (b.no === 1 && wbs && wbs.root) {
        body += '<h3>' + esc(L.wbsL3Note) + '</h3>' + opts.wbsPrintRows(wbs.root, 3, false, lang);
      }

      h += '<section class="pr-page pr-bab" data-toc-id="bab-' + b.no + '">' +
        '<div class="pr-bab-no">' + esc(L.babUpper) + ' ' + String(b.no).padStart(2, '0') + '</div>' +
        '<h2>' + esc(bTitle) + '</h2>' +
        '<h3>' + esc(L.secOverview) + '</h3><div class="pr-narr">' + nar.intro + '</div>' +
        '<h3>' + esc(L.secKetentuan) + '</h3>' +
        (ket.fallback ? '<div class="pr-lang-note">' + esc(L.enFallbackNote) + '</div>' : '') +
        '<p class="pr-ket">' + esc(ket.text) + '</p>' +
        (b.catatan ? '<p class="pr-cat"><b>' + esc(L.secCatatan) + ':</b> ' + esc(b.catatan) + '</p>' : '') +
        '<h3>' + esc(L.secData) + '</h3>' +
        (nar.dataLead ? '<p class="pr-lead">' + esc(nar.dataLead) + '</p>' : '') +
        body +
        (nar.bridge ? '<p class="pr-bridge-txt">' + nar.bridge + '</p>' : '') +
        '</section>';
    });

    // 5. Lampiran A-E
    h += '<section class="pr-page pr-wbs" data-toc-id="lamp-A"><div class="pr-bab-no">' + esc(L.lampUpper) + ' A</div><h2>' + esc(L.appA) + '</h2>' +
      (wbs && wbs.root ? '<div class="pr-src">' + esc(L.wbsFoot) + '</div>' + opts.wbsPrintRows(wbs.root, 7, true, lang) : '<p>' + esc(L.wbsEmpty) + '</p>') + '</section>';
    h += '<section class="pr-page" data-toc-id="lamp-B"><div class="pr-bab-no">' + esc(L.lampUpper) + ' B</div><h2>' + esc(L.appB) + '</h2>' + opts.pepPayTable(d, lang) + '</section>';

    const reg = d.registers || [];
    h += '<section class="pr-page" data-toc-id="lamp-C"><div class="pr-bab-no">' + esc(L.lampUpper) + ' C</div><h2>' + esc(L.appC) + '</h2>' +
      (reg.length ? '<table class="pep-tbl"><thead><tr><th>' + esc(L.regType) + '</th><th>' + esc(L.regNo) + '</th><th>' + esc(L.regTitle) + '</th><th>' + esc(L.regPic) + '</th><th>' + esc(L.regDue) + '</th><th>' + esc(L.regStat) + '</th></tr></thead><tbody>' +
        reg.map(function (r) { return '<tr><td>' + esc(r.jenis) + '</td><td>' + esc(r.no || '—') + '</td><td>' + esc(r.judul || '—') + '</td><td>' + esc(r.pic || '—') + '</td><td>' + esc(r.due ? fmtDateLocale(r.due, lang) : '—') + '</td><td>' + esc(r.status || '—') + '</td></tr>'; }).join('') + '</tbody></table>'
        : '<p>' + esc(L.regEmpty) + '</p>') + '</section>';

    const kd = (d.live && d.live.docs && d.live.docs.kontrakDocs) || [];
    h += '<section class="pr-page" data-toc-id="lamp-D"><div class="pr-bab-no">' + esc(L.lampUpper) + ' D</div><h2>' + esc(L.appD) + '</h2>' +
      (kd.length ? '<table class="pep-tbl"><thead><tr><th>No</th><th>' + esc(L.docTitle) + '</th><th>' + esc(L.docNo) + '</th></tr></thead><tbody>' +
        kd.map(function (x, i) { return '<tr><td>' + (i + 1) + '</td><td>' + esc(x.judul) + '</td><td>' + esc(x.nomor || '—') + '</td></tr>'; }).join('') + '</tbody></table>'
        : '<p>' + esc(L.docEmpty) + '</p>') + '</section>';

    if (cpAll && (cpAll.chain || []).length) {
      const cpr = function (x, i) {
        return '<tr><td class="n">' + (i + 1) + '</td><td class="c">' + esc(x.kode) + '</td><td>' + esc(x.nama) + (x.wbs2 ? '<div class="pep-cpm-w">' + esc(x.wbs2) + '</div>' : '') + '</td><td class="n">' + (x.tipe === 'T' ? x.dur + ' ' + L.cpmHk : L.cpmMs) + '</td><td>' + esc(opts.pepD(x.rencMulai, lang)) + '</td><td>' + esc(opts.pepD(x.rencSelesai, lang)) + '</td><td class="n">' + (x.tf == null ? '—' : x.tf) + '</td></tr>';
      };
      h += '<section class="pr-page" data-toc-id="lamp-E"><div class="pr-bab-no">' + esc(L.lampUpper) + ' E</div><h2>' + esc(L.appE) + '</h2>' +
        '<div class="pr-src">' + esc(L.cpmSrc) + ' ' + esc(cpAll.rev.no) + ' · ' + opts.fmtNum(cpAll.chainTotal, 0, lang) + ' ' + esc(L.cpmFloat) +
        (cpAll.chainTotal > cpAll.chain.length ? ' (' + esc(L.cpmFirst) + ' ' + opts.fmtNum(cpAll.chain.length, 0, lang) + ' ' + esc(L.cpmSorted) + ')' : ', ' + esc(L.cpmSortedAll)) +
        '. ' + esc(L.cpmNote) + '</div>' +
        '<table class="pep-tbl pep-cpm-t"><thead><tr><th class="n">No</th><th>' + esc(L.cpmCode) + '</th><th>' + esc(L.cpmAct) + '</th><th class="n">' + esc(L.cpmDur) + '</th><th>' + esc(L.cpmStart) + '</th><th>' + esc(L.cpmEnd) + '</th><th class="n">' + esc(L.cpmTf) + '</th></tr></thead><tbody>' + cpAll.chain.map(cpr).join('') + '</tbody></table></section>';
    }

    const hdr = title + ' · PEP Rev ' + d.doc.rev + ' (' + lang.toUpperCase() + ') · ' + (frozen ? L.approvedTag + ' ' + fmtDateLocale(d.doc.approvedAt, lang) : L.draftWm);
    const css = '@page{size:A4 portrait;margin:22mm 20mm 20mm 22mm;@top-left{content:' + opts.pepCssStr(hdr) + ';font:9px Arial,sans-serif;color:#000}@bottom-right{content:' + opts.pepCssStr(L.pageWord + ' ') + ' counter(page) ' + opts.pepCssStr(' ' + L.ofWord + ' ') + ' counter(pages);font:9px Arial,sans-serif;color:#000}}' +
      '@page wbs{size:A3 landscape;margin:15mm 15mm 15mm 15mm}' +
      ':root{color-scheme:light;--line:#000;--tint:#f4f6fa;--card:#fff;--ink:#000;--muted:#000;--pri:#000;--pri-ink:#000;--navy:#000;--pep-ok:#000;--pep-ok-bg:#f4f6fa;--pep-warn:#000;--pep-warn-bg:#f4f6fa;--pep-bad:#000;--pep-bad-bg:#f4f6fa}' +
      'html,body{display:block!important;background:#fff!important;color:#000!important;margin:0!important;padding:0!important;height:auto!important;overflow:visible!important}' +
      'body,body *:not(.pr-wm){font-family:Arial,Helvetica,sans-serif!important;color:#000!important}' +
      'body{font:11px/1.6 Arial,Helvetica,sans-serif!important}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
      'button,.pep-noprint,.pep-btn{display:none!important}' +
      '.pr-page{break-before:page}' +
      '.pr-cover-page{padding-top:4mm;display:flex;flex-direction:column;min-height:248mm}' +
      '.pr-cover-foot{margin-top:auto;padding-top:16px}' +
      '.pr-org{font-size:11px;letter-spacing:.04em;text-transform:uppercase}.pr-ttl{font-size:26px;font-weight:800;margin:8px 0 4px;text-transform:uppercase!important}.pr-prj{font-size:17px;font-weight:700;margin-bottom:14px;text-transform:uppercase!important}' +
      '.pr-subh{font-size:12.5px;font-weight:700;margin:14px 0 6px;text-transform:uppercase!important;letter-spacing:.03em}' +
      '.pr-kv{border-collapse:collapse;width:100%;font-size:11px}.pr-kv th{text-align:left;width:36%;padding:5px 8px;background:#f4f6fa;border:1px solid #000!important}.pr-kv td{padding:5px 8px;border:1px solid #000!important}' +
      '.pr-bab-no{font-size:16px!important;font-weight:700!important;letter-spacing:.06em;text-align:center!important;text-transform:uppercase!important;margin:0 0 4px}' +
      'h2{font-size:18px!important;font-weight:700!important;margin:0 0 14px;text-transform:uppercase!important}.pr-page>h2{text-align:center!important}' +
      'h3{font-size:12.5px!important;font-weight:700!important;margin:14px 0 6px;text-transform:uppercase!important;letter-spacing:.03em}' +
      'h4,.pep-cpm-h,.pep-cpm-h2{font-size:11.5px!important;font-weight:700!important;margin:12px 0 5px;text-transform:uppercase!important}' +
      '.pr-src{font-size:10px;margin-bottom:8px;text-align:justify}' +
      'section.pr-page p,.pr-narr p,.pr-ket,.pr-lead,.pr-bridge-txt,.pr-cat{margin:0 0 8px;text-align:justify!important;line-height:1.6}' +
      '.pr-lead{font-size:11px}' +
      '.pr-bridge-txt{margin:10px 0 0}' +
      '.pr-lang-note{font-size:10px;background:#f4f6fa;border:1px solid #000;padding:4px 8px;border-radius:4px;margin-bottom:6px;display:inline-block}' +
      '.pr-ket{white-space:pre-line;margin:0 0 8px}.pr-cat{margin:8px 0 0}' +
      '.pr-sg{width:100%;border-collapse:collapse;margin:6px 0 12px}.pr-sg td{width:50%;border:1px solid #000!important;padding:10px;vertical-align:top;text-align:center}.pr-sg-r{font-weight:700;font-size:11px}.pr-sg-sp{height:48px}.pr-sg-n{font-weight:700;text-decoration:underline;font-size:11px}.pr-sg-j,.pr-sg-d{font-size:10px}' +
      '.pr-toc,.pr-toc-app{margin:8px 0 0;padding-left:0;list-style:none;font-size:11.5px;line-height:1.95}.pr-toc-app{margin-top:14px;padding-top:10px;border-top:1px solid #000!important}' +
      '.pr-toc li{display:flex;align-items:baseline;gap:6px}.pr-toc-t{flex:0 0 auto}.pr-toc-dot{flex:1 1 auto;border-bottom:1px dotted #000!important;margin:0 4px}.pr-toc-p{flex:0 0 auto;font-weight:700;min-width:24px;text-align:right}' +
      '.pep-krow{display:grid!important;grid-template-columns:repeat(3,1fr)!important;gap:6px!important}.pep-kpi{padding:6px 8px!important;break-inside:avoid;border:1px solid #000!important}' +
      '.pep-tbl{font-size:10px!important;border-collapse:collapse!important}.pep-tbl th,.pep-tbl td{padding:4px 6px!important;border:1px solid #000!important}' +
      '.pep-tbl tr,.pr-wbs-t tr{break-inside:avoid}div[style*="max-height"],.pep-cpm-sc{max-height:none!important;overflow:visible!important;border:0!important}.pep-pchart{break-inside:avoid;border:1px solid #000!important}' +
      '.pr-wbs{page:wbs}.pr-wbs-t{width:100%;border-collapse:collapse;font-size:9.5px;table-layout:fixed}.pr-wbs-t th,.pr-wbs-t td{border:1px solid #000!important;padding:2px 4px;vertical-align:top;overflow-wrap:anywhere}.pr-wbs-t th{background:#e5e7eb;font-size:9px;text-transform:uppercase}.pr-wbs-t th.cd{width:78px}.pr-wbs-t th.wf{width:58px}.pr-wbs-t.full{font-size:7.6px;line-height:1.2}.pr-wbs-t.full th,.pr-wbs-t.full td{padding:0 3px}.pr-wbs-t.full th.cd{width:74px}.pr-wbs-t.full th.wf{width:50px}.pr-wbs-t thead{display:table-header-group}.pr-wbs-t td.n{text-align:right;white-space:nowrap}.pr-wbs-t td.c{white-space:nowrap}' +
      '.pr-wbs-t tr.l1 td{background:#d1d5db!important;color:#000!important;font-weight:700}.pr-wbs-t tr.l2 td{background:#e5e7eb;font-weight:700}.pr-wbs-t tr.l3 td{background:#f3f4f6;font-weight:700}.pr-wbs-t tr.l4 td{background:#f9fafb;font-weight:600}.pr-wbs-t tr.l5 td{font-weight:600}.pr-wbs-t tr.l7 td{font-size:9px}.pr-wbs-t.full tr.l7 td{font-size:7.2px}' +
      '.pr-wm{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:50;font:800 150px/1 Arial,sans-serif;color:rgba(220,38,38,.10);transform:rotate(-32deg)}';

    return '<!doctype html><' + 'html lang="' + lang + '"><' + 'head><meta charset="utf-8"><title>' + esc('PEP ' + title + ' Rev ' + d.doc.rev + (frozen ? '' : ' (' + L.draftWm + ')')) + '</title>' +
      '<' + 'style>' + opts.styles + '\n' + css + opts.pepEnd('style') + opts.pepEnd('head') + '<' + 'body>' + h + opts.pepEnd('body') + opts.pepEnd('html');
  }

  function fillTocPages(doc) {
    try {
      const ruler = doc.getElementById('prRuler');
      const pgH = (ruler && ruler.offsetHeight) ? ruler.offsetHeight : 990;
      const secs = doc.querySelectorAll('section');
      let curPage = 1;
      Array.prototype.forEach.call(secs, function (sec) {
        const id = sec.getAttribute('data-toc-id');
        if (id) {
          const ref = doc.querySelector('[data-toc-ref="' + id + '"]');
          if (ref) ref.textContent = String(curPage);
        }
        const span = Math.max(1, Math.ceil((sec.scrollHeight || 1) / pgH));
        curPage += span;
      });
    } catch (e) {}
  }

  window.pepPdf = { tr, fmtDateLocale, fillTocPages, buildPrintHtml };
}

module.exports = {
  PEP_PDF_JS: '(' + pepPdfClientScript.toString() + ')();',
};
