'use strict';

/**
 * Kamus istilah (10 Des 2026, masukan tim proyek): ikon (i) di samping istilah sulit, klik → arti + cara membaca,
 * dan panel "Kamus istilah" (cari). Dipasang di AccountMenu sehingga tersedia di semua halaman.
 *   window.pmoGloss.scan(root)   pasang ikon di label pendek yang cocok (dipanggil otomatis saat halaman berubah)
 *   window.pmoGloss.kamus(id)    buka panel kamus (opsional langsung ke istilah id)
 * Aturan pemasangan: hanya label pendek (≤ 48 huruf, elemen tanpa anak), tidak di dalam kalimat narasi,
 * tombol/tautan, menu, sidebar, mode presentasi, ringkasan milestone, atau slide; satu ikon per istilah per bagian.
 * Isi istilah: daftar G di bawah (draf disetujui pemilik 10 Des, lihat doc proyek claude/kamus-istilah.md).
 * Prefix CSS: gl-.
 */

const GLOSS_JS = String.raw`<style id="gl-css">
.gl-i{display:inline-grid;place-items:center;width:15px;height:15px;margin-left:5px;border-radius:50%;border:1.5px solid currentColor;font:italic 700 10px/1 Georgia,serif;opacity:.55;cursor:pointer;vertical-align:1px;background:none;color:inherit;padding:0;text-transform:none;letter-spacing:0;flex:none;box-sizing:border-box;min-width:0;min-height:0;box-shadow:none}
.gl-i:hover,.gl-i:focus-visible{opacity:1;color:var(--pri,#0f5fa8);outline:none}
.gl-pop{position:fixed;z-index:2147483000;width:330px;max-width:calc(100vw - 24px);background:var(--card,#fff);color:var(--ink,#132b43);border:1px solid var(--line,#e0e8f0);border-radius:14px;box-shadow:0 18px 50px rgba(7,30,55,.25);padding:14px 16px 12px;font:14px/1.5 Inter,"Segoe UI",system-ui,sans-serif;text-transform:none;letter-spacing:0;text-align:left}
.gl-pop h4{margin:0 26px 6px 0;font-size:15px;color:var(--navy,#073b63);line-height:1.3;text-transform:none;letter-spacing:0}
.gl-pop p{margin:0 0 8px}
.gl-pop .c{background:var(--tint,#f4f8fc);border-radius:9px;padding:8px 10px;font-size:13px}
.gl-pop .c b{display:block;font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:var(--muted,#5b7085);margin-bottom:2px}
.gl-pop .x{position:absolute;right:10px;top:8px;border:0;background:none;font-size:20px;line-height:1;color:var(--muted,#5b7085);cursor:pointer;padding:2px 4px}
.gl-pop .ft{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:10px;font-size:12px;color:var(--muted,#5b7085)}
.gl-pop .ft button{border:0;background:none;color:var(--pri,#0f5fa8);font-weight:700;cursor:pointer;font-size:12.5px;padding:0}
@media (max-width:640px){.gl-pop{left:8px!important;right:8px;top:auto!important;bottom:8px;width:auto;border-radius:18px;padding:18px 18px 14px}}
.gl-k{position:fixed;inset:0;z-index:2147482999;background:rgba(5,20,38,.45);display:flex;justify-content:flex-end}
.gl-k>div{position:relative;width:440px;max-width:100%;height:100%;background:var(--card,#fff);color:var(--ink,#132b43);display:flex;flex-direction:column;font:14px/1.5 Inter,"Segoe UI",system-ui,sans-serif;box-shadow:-20px 0 50px rgba(0,0,0,.2);text-align:left}
.gl-k header{padding:18px 20px 12px;border-bottom:1px solid var(--line,#e0e8f0)}
.gl-k header h3{margin:0 0 4px;font-size:18px;color:var(--navy,#073b63)}
.gl-k header p{margin:0 0 10px;font-size:12.5px;color:var(--muted,#5b7085)}
.gl-k header input{width:100%;box-sizing:border-box;border:1px solid var(--line,#e0e8f0);border-radius:10px;padding:9px 12px;font:inherit;background:var(--bg,#f4f7fb);color:inherit}
.gl-k .bd{overflow:auto;padding:6px 20px 24px;flex:1}
.gl-k h5{margin:16px 0 6px;font-size:11.5px;text-transform:uppercase;letter-spacing:.08em;color:var(--muted,#5b7085)}
.gl-k details{border:1px solid var(--line,#e0e8f0);border-radius:10px;margin-bottom:6px;padding:8px 12px}
.gl-k details[open]{border-color:var(--pri,#0f5fa8)}
.gl-k summary{cursor:pointer;font-weight:700;color:var(--navy,#073b63)}
.gl-k details p{margin:6px 0 0;font-size:13.5px}.gl-k details .c{margin-top:6px;font-size:13px;color:var(--muted,#5b7085)}
.gl-k .x{position:absolute;right:14px;top:12px;border:0;background:none;font-size:24px;line-height:1;color:var(--muted,#5b7085);cursor:pointer}
.gl-k .no{color:var(--muted,#5b7085);padding:20px 0}
.gl-menu{display:flex!important;align-items:center;gap:8px}
@media print{.gl-i,.gl-pop,.gl-k{display:none!important}}
</style>
<script id="gl-js">
(function(){
if(window.pmoGloss)return;
var G=[
 // ---- Kinerja & progres ----
 {id:'spi',g:'Kinerja & progres',k:/^SPI( rata-rata)?$/i,t:'SPI · Schedule Performance Index',d:'Angka yang menunjukkan apakah pekerjaan berjalan sesuai jadwal. Dihitung dari progres aktual dibagi progres rencana.',c:'1,00 = tepat jadwal · di atas 1 = lebih cepat · di bawah 1 = terlambat. Contoh: aktual 10%, rencana 20% → SPI 0,50 (baru separuh dari yang direncanakan).'},
 {id:'cpi',g:'Kinerja & progres',k:/^CPI$/i,t:'CPI · Cost Performance Index',d:'Angka yang menunjukkan apakah uang yang sudah keluar sebanding dengan pekerjaan yang sudah jadi. Dihitung dari nilai pekerjaan yang tercapai (progres fisik × nilai investasi) dibagi biaya yang sudah dibayarkan.',c:'1,00 = sebanding · di atas 1 = pekerjaan lebih banyak dari uang yang keluar · di bawah 1 = uang keluar lebih cepat dari pekerjaannya.'},
 {id:'dev',g:'Kinerja & progres',k:/^deviasi( mingguan)?$|^HSE deviasi$/i,t:'Deviasi',d:'Selisih progres aktual dikurangi progres rencana, dalam poin persen.',c:'Positif (+) = lebih cepat dari rencana · negatif (−) = terlambat. Contoh: aktual 13,68% dan rencana 12,00% → deviasi +1,68 poin.'},
 {id:'poin',g:'Kinerja & progres',k:/^poin$|^pp$/i,t:'Poin (pp, poin persen)',d:'Satuan untuk selisih dua angka persen. Dipakai supaya tidak tertukar dengan "persen dari".',c:'Dari 12% ke 14% naik 2 poin (bukan naik 2%).'},
 {id:'stat',g:'Kinerja & progres',k:/^(on track|at risk|critical)$|^status progres$/i,t:'On track · At risk · Critical',d:'Status proyek atau bidang berdasarkan deviasi progres.',c:'On track = deviasi 0 atau lebih · At risk = terlambat 0 sampai 2 poin · Critical = terlambat lebih dari 2 poin.'},
 {id:'plan',g:'Kinerja & progres',k:/^(plan|rencana|progres plan|plan kumulatif)$/i,t:'Plan · Rencana',d:'Persentase pekerjaan yang seharusnya sudah selesai sampai minggu itu menurut jadwal (baseline).'},
 {id:'akt',g:'Kinerja & progres',k:/^(aktual|progres aktual|aktual kumulatif)$/i,t:'Aktual · Realisasi',d:'Persentase pekerjaan yang benar-benar sudah selesai sampai minggu itu, dari laporan tim proyek.'},
 {id:'kum',g:'Kinerja & progres',k:/^kumulatif$/i,t:'Kumulatif',d:'Dijumlahkan sejak awal proyek sampai periode itu, bukan hanya minggu ini.'},
 {id:'kurvas',g:'Kinerja & progres',k:/^kurva s( kumulatif)?$/i,t:'Kurva S',d:'Grafik progres kumulatif rencana dan aktual dari minggu ke minggu. Bentuknya seperti huruf S: lambat di awal, cepat di tengah, melambat di akhir.',c:'Garis aktual di bawah garis rencana berarti proyek terlambat.'},
 {id:'week',g:'Kinerja & progres',k:/^(week|periode pelaporan|pilih week|week realisasi)$/i,t:'Week (W1, W2, …)',d:'Minggu ke-berapa proyek, dihitung sejak Effective Date. Week 1 = minggu pertama setelah kontrak efektif.',c:'W8 = minggu kedelapan proyek.'},
 {id:'cutoff',g:'Kinerja & progres',k:/^cut-?off( bulanan)?$/i,t:'Cut-off',d:'Batas tanggal data yang dipakai untuk laporan. Untuk laporan bulanan dipakai satu minggu tertentu (week cut-off) sebagai posisi bulan itu.',c:'"Cut-off November = W6" artinya angka progres November diambil dari Week 6.'},
 {id:'time',g:'Kinerja & progres',k:/^(time used|waktu terpakai)$/i,t:'Waktu terpakai (Time used)',d:'Berapa persen durasi proyek yang sudah berjalan, dihitung dari tanggal mulai sampai hari ini.',c:'Bandingkan dengan progres aktual: waktu terpakai 21,6% sementara progres 13,7% berarti pekerjaan lebih lambat dari waktu yang berjalan.'},
 // ---- Jadwal & perencanaan ----
 {id:'base',g:'Jadwal & perencanaan',k:/^baseline( aktif)?$/i,t:'Baseline',d:'Jadwal dan rencana awal yang sudah disepakati dan dijadikan patokan pembanding. Bila jadwal direvisi, versi lama tetap disimpan (Rev 0, Rev 1, …).'},
 {id:'bobot',g:'Jadwal & perencanaan',k:/^bobot( bidang)?$/i,t:'Bobot',d:'Porsi suatu bidang atau pekerjaan terhadap keseluruhan proyek. Jumlah semua bobot = 100%.',c:'Construction bobot 55% artinya pekerjaan konstruksi menyumbang 55% dari progres proyek.'},
 {id:'ms',g:'Jadwal & perencanaan',k:/^milestone$|^target milestone$/i,t:'Milestone',d:'Tonggak capaian penting dalam proyek, misalnya kontrak ditandatangani, alat utama tiba, atau mulai uji coba.'},
 {id:'la',g:'Jadwal & perencanaan',k:/^3 month look ahead$/i,t:'3 Month Look Ahead',d:'Daftar pekerjaan utama yang direncanakan dalam tiga bulan ke depan, untuk melihat apa yang harus dikejar.'},
 {id:'cp',g:'Jadwal & perencanaan',k:/^(jalur kritis|lintasan kritis|critical path)$/i,t:'Jalur kritis (Critical path)',d:'Rangkaian pekerjaan yang tidak punya waktu longgar. Bila salah satunya mundur, tanggal selesai proyek ikut mundur.',c:'Ditandai merah di halaman. Pekerjaan di jalur kritis paling perlu dipantau.'},
 {id:'wbs',g:'Jadwal & perencanaan',k:/^(group )?WBS$/i,t:'WBS · Work Breakdown Structure',d:'Pemecahan seluruh lingkup proyek menjadi bagian-bagian kerja yang lebih kecil dan bertingkat, supaya mudah direncanakan dan dipantau.'},
 {id:'pep',g:'Jadwal & perencanaan',k:/^(PEP|project execution plan( \(PEP\))?)$/i,t:'PEP · Project Execution Plan',d:'Dokumen rencana pelaksanaan proyek: lingkup, jadwal, biaya, organisasi, risiko, mutu, K3, dan pelaporan.'},
 // ---- Bidang EPCC ----
 {id:'epcc',g:'Bidang EPCC',k:/^EPCC( control)?$/i,t:'EPCC',d:'Singkatan empat bidang pekerjaan proyek: Engineering (desain), Procurement (pengadaan), Construction (pembangunan), Commissioning (uji coba sampai siap operasi).'},
 {id:'eng',g:'Bidang EPCC',k:/^engineering$/i,t:'Engineering',d:'Pekerjaan desain dan gambar teknik (perhitungan, gambar, spesifikasi) sebelum barang dibeli dan dibangun.'},
 {id:'proc',g:'Bidang EPCC',k:/^procurement$/i,t:'Procurement',d:'Pengadaan material dan peralatan: pemesanan ke vendor, pembuatan di pabrik vendor, pengiriman, sampai tiba di lokasi.'},
 {id:'cons',g:'Bidang EPCC',k:/^construction$/i,t:'Construction',d:'Pekerjaan pembangunan di lapangan: sipil, struktur, pemasangan alat, pipa, listrik, dan instrumen.'},
 {id:'com',g:'Bidang EPCC',k:/^commissioning$/i,t:'Commissioning',d:'Tahap pengujian sistem yang sudah terpasang sampai pabrik siap dioperasikan.'},
 {id:'ifc',g:'Bidang EPCC',k:/^(IFR|IFA|IFC|IFI)$/i,t:'IFR · IFA · IFC · IFI',d:'Tahap status dokumen desain. IFR (Issued for Review) = dikirim untuk diperiksa · IFA (Issued for Approval) = dikirim untuk disetujui · IFC (Issued for Construction) = sudah final, boleh dipakai membangun · IFI (Issued for Information) = diterbitkan sebagai informasi/acuan.'},
 {id:'edl',g:'Bidang EPCC',k:/^(EDL|daftar dokumen engineering)$/i,t:'EDL · Engineering Document List',d:'Daftar induk seluruh dokumen dan gambar desain Engineering yang harus diterbitkan kontraktor beserta bobot dan jadwal tahap IFR/IFA/IFC/IFI.'},
 {id:'transm',g:'Bidang EPCC',k:/^transmittal$/i,t:'Transmittal',d:'Surat pengantar resmi setiap pengiriman dokumen teknis antara kontraktor dan pemilik proyek, bernomor unik sebagai jejak arsip.'},
 {id:'po',g:'Bidang EPCC',k:/^(PO|tgl PO)$/i,t:'PO · Purchase Order',d:'Surat pesanan resmi ke vendor untuk membeli barang atau jasa.'},
 {id:'loa',g:'Bidang EPCC',k:/^(LOA|letter of award)$/i,t:'LOA · Letter of Award',d:'Surat penunjukan resmi kepada pemenang tender (kontraktor/vendor) sebelum atau bersamaan dengan penandatanganan kontrak.'},
 {id:'loe',g:'Bidang EPCC',k:/^(LOE|level of effort)$/i,t:'LOE · Level of Effort',d:'Pekerjaan pendukung yang berjalan sepanjang durasi proyek (misalnya manajemen proyek atau pengawasan). Tidak menentukan tanggal selesai proyek sehingga tidak dihitung di jalur kritis (CPM).'},
 {id:'fob',g:'Bidang EPCC',k:/^FOB( selesai| rencana| aktual| \/ on board)?$/i,t:'FOB · Free On Board',d:'Tahap pengiriman barang impor saat peralatan sudah selesai dimuat ke atas kapal di pelabuhan negara asal untuk dikirim ke Indonesia.'},
 {id:'eta',g:'Bidang EPCC',k:/^ETA( rencana| perkiraan| aktual.*| bergeser| pelabuhan.*| bandara.*)?$/i,t:'ETA · Estimated Time of Arrival',d:'Perkiraan tanggal kapal atau pesawat pengiriman barang tiba di pelabuhan/bandara tujuan.'},
 {id:'etdatd',g:'Bidang EPCC',k:/^(ETD|ATD|ATA|ETD \/ ATD|tgl on board \/ ETD|ATD \(berangkat aktual\)|tiba \(ATA\)|ATA \(tiba aktual\))$/i,t:'ETD · ATD · ATA',d:'Jadwal keberangkatan dan kedatangan pengiriman barang impor: ETD (Estimated Time of Departure) = perkiraan berangkat · ATD (Actual Time of Departure) = tanggal berangkat aktual · ATA (Actual Time of Arrival) = tanggal tiba aktual di pelabuhan/bandara.'},
 {id:'blawb',g:'Bidang EPCC',k:/^(B\/L|AWB|bill of lading|air waybill|nomor B\/L|nomor AWB)$/i,t:'B/L · AWB · Dokumen Pengiriman',d:'Bukti pengiriman barang impor resmi dari perusahaan pelayaran atau kargo: B/L (Bill of Lading) untuk jalur laut, AWB (Air Waybill) untuk jalur udara.'},
 {id:'polpod',g:'Bidang EPCC',k:/^(POL|POD|pelabuhan muat \(POL\)|pelabuhan bongkar \(POD\))$/i,t:'POL · POD · Pelabuhan Muat & Bongkar',d:'POL (Port of Loading) = pelabuhan asal tempat barang dimuat ke kapal · POD (Port of Discharge) = pelabuhan tujuan tempat barang dibongkar.'},
 {id:'clear',g:'Bidang EPCC',k:/^(clearance|di pelabuhan \/ clearance|customs clearance)$/i,t:'Clearance (Kepabeanan)',d:'Proses pengurusan bea cukai (termasuk PIB dan pengeluaran kontainer) di pelabuhan tujuan sebelum barang diangkut ke lokasi proyek.'},
 {id:'lle',g:'Bidang EPCC',k:/^(LLE|long lead( equipment| item)?s?)$/i,t:'LLE · Long Lead Equipment',d:'Peralatan utama pabrik yang waktu pembuatan dan pengirimannya paling lama (umumnya impor, PO sampai MOS lebih dari 4 bulan), sehingga jadwalnya sangat menentukan penyelesaian proyek.'},
 {id:'lnlk',g:'Bidang EPCC',k:/^(impor \(LN\)|lokal \(LK\)|LN|LK)$/i,t:'LN (Impor) · LK (Lokal)',d:'Pengelompokan asal pengadaan barang: LN = Luar Negeri (impor, melewati tahap FAT, FOB, dan MOS), LK = Dalam Negeri (lokal).'},
 {id:'prmr',g:'Bidang EPCC',k:/^(PR|MR|material requisition|purchase requisition)$/i,t:'PR / MR · Purchase / Material Requisition',d:'Dokumen permintaan pembelian material atau peralatan yang diterbitkan tim Engineering kepada tim Procurement beserta spesifikasi teknisnya.'},
 {id:'rfq',g:'Bidang EPCC',k:/^(RFQ|TBE|CBE)$/i,t:'RFQ · TBE · CBE',d:'Tahap lelang pengadaan ke vendor: RFQ (permintaan penawaran harga), TBE (evaluasi kesesuaian teknis), dan CBE (evaluasi perbandingan harga) sebelum PO diterbitkan.'},
 {id:'fat',g:'Bidang EPCC',k:/^FAT( selesai| rencana| aktual)?$/i,t:'FAT · Factory Acceptance Test',d:'Uji alat di pabrik vendor sebelum dikirim, disaksikan pemilik proyek.'},
 {id:'sat',g:'Bidang EPCC',k:/^SAT$/i,t:'SAT · Site Acceptance Test',d:'Pengujian peralatan di lokasi proyek setelah terpasang untuk memastikan berfungsi sesuai spesifikasi (lanjutan dari FAT).'},
 {id:'mos',g:'Bidang EPCC',k:/^(MOS( rencana.*| perkiraan| aktual.*)?|perkiraan MOS|item tiba di site \(MOS\))$/i,t:'MOS · Material On Site',d:'Barang sudah tiba di lokasi proyek dan siap dipasang.'},
 {id:'itp',g:'Bidang EPCC',k:/^ITP$/i,t:'ITP · Inspection and Test Plan',d:'Dokumen rencana titik pemeriksaan dan pengujian mutu yang harus dilalui selama fabrikasi dan konstruksi.'},
 {id:'boq',g:'Bidang EPCC',k:/^(BOQ|MTO)$/i,t:'BOQ / MTO · Daftar Volume Material',d:'BOQ (Bill of Quantities) dan MTO (Material Take-Off) adalah daftar rincian jenis dan jumlah material/pekerjaan yang dihitung dari gambar desain.'},
 {id:'qaqc',g:'Bidang EPCC',k:/^(QA\/QC|QA|QC)$/i,t:'QA / QC · Penjaminan & Pengendalian Mutu',d:'QA (Quality Assurance) memastikan prosedur kerja sesuai standar; QC (Quality Control) memeriksa hasil fisik/inspeksi agar bebas cacat.'},
 {id:'mc',g:'Bidang EPCC',k:/^(MC|mechanical completion)$/i,t:'MC · Mechanical Completion',d:'Tahap saat seluruh peralatan, pipa, listrik, dan instrumen selesai dipasang secara fisik sesuai gambar dan siap masuk tahap Commissioning.'},
 {id:'pssr',g:'Bidang EPCC',k:/^PSSR$/i,t:'PSSR · Pre-Startup Safety Review',d:'Pemeriksaan keselamatan menyeluruh bersama tim K3 dan operasi sebelum pabrik diizinkan dinyalakan pertama kali.'},
 {id:'rfsu',g:'Bidang EPCC',k:/^RFSU$/i,t:'RFSU · Ready for Start-Up',d:'Pabrik telah menyelesaikan seluruh pengujian Commissioning dan PSSR sehingga siap dioperasikan.'},
 {id:'phofho',g:'Bidang EPCC',k:/^(PHO|FHO)$/i,t:'PHO · FHO · Serah Terima Proyek',d:'PHO (Provisional Hand Over) = serah terima pertama saat proyek selesai dan masuk masa pemeliharaan; FHO (Final Hand Over) = serah terima akhir setelah masa pemeliharaan selesai.'},
 {id:'cpm',g:'Jadwal & perencanaan',k:/^(CPM|jadwal CPM|perkiraan selesai \(CPM\))$/i,t:'CPM · Critical Path Method',d:'Metode perhitungan jadwal proyek untuk menemukan lintasan kritis dan waktu longgar (float) setiap aktivitas.'},
 {id:'float',g:'Jadwal & perencanaan',k:/^(float|float grup|total float)$/i,t:'Float (Waktu Longgar)',d:'Jumlah hari atau minggu suatu pekerjaan boleh bergeser tanpa memundurkan tanggal selesai proyek.',c:'Float 0 = berada di jalur kritis, tidak boleh terlambat.'},
 {id:'punch',g:'Bidang EPCC',k:/^punch list( terbuka)?$/i,t:'Punch list',d:'Daftar kekurangan kecil yang harus diperbaiki sebelum pekerjaan diserahterimakan. Kategori A wajib selesai sebelum operasi, B dan C boleh menyusul.'},
 {id:'tkdn',g:'Bidang EPCC',k:/^TKDN$/i,t:'TKDN · Tingkat Komponen Dalam Negeri',d:'Persentase nilai barang dan jasa buatan dalam negeri di proyek, sesuai kewajiban dari pemerintah.'},
 // ---- Keuangan ----
 {id:'rkap',g:'Keuangan',k:/^(RKAP( \d{4})?|serapan RKAP( \d{4})?|pencapaian RKAP( \d{4})?)$/i,t:'RKAP · Rencana Kerja dan Anggaran Perusahaan',d:'Anggaran tahunan perusahaan yang disetujui untuk proyek. Serapan RKAP = berapa persen anggaran tahun ini yang sudah terpakai.',c:'Serapan 80% s.d. November artinya 80% anggaran tahun ini sudah terealisasi.'},
 {id:'inv',g:'Keuangan',k:/^nilai investasi$/i,t:'Nilai investasi',d:'Total anggaran proyek menurut studi kelayakan (FS): nilai kontrak ditambah biaya pemilik seperti biaya pengelolaan proyek dan bunga pinjaman.'},
 {id:'kontrak',g:'Keuangan',k:/^nilai kontrak$/i,t:'Nilai kontrak',d:'Nilai pekerjaan yang disepakati dengan kontraktor dalam kontrak (termasuk addendum bila ada).'},
 {id:'termin',g:'Keuangan',k:/^(termin terbayar|% termin|termin)$/i,t:'Termin',d:'Pembayaran ke kontraktor secara bertahap sesuai kemajuan pekerjaan. Termin terbayar = berapa persen nilai kontrak yang sudah dibayar.'},
 {id:'selisih',g:'Keuangan',k:/^selisih fisik ?− ?termin$/i,t:'Selisih fisik − termin',d:'Progres fisik dikurangi persentase termin terbayar.',c:'Positif = pembayaran masih di bawah pekerjaan yang sudah jadi (aman) · negatif = pembayaran mendahului pekerjaan.'},
 {id:'fs',g:'Keuangan',k:/^FS$/i,t:'FS · Feasibility Study',d:'Studi kelayakan proyek. Angka FS adalah anggaran per pos yang disetujui saat proyek diputuskan.'},
 {id:'idc',g:'Keuangan',k:/^IDC$/i,t:'IDC · Interest During Construction',d:'Bunga pinjaman (kredit investasi) yang dibayar selama masa pembangunan.'},
 {id:'pmc',g:'Keuangan',k:/^PM cost$/i,t:'PM cost · Project Management cost',d:'Biaya pemilik untuk mengelola proyek, misalnya konsultan pengawas dan tim proyek.'},
 {id:'plantc',g:'Keuangan',k:/^plant cost$/i,t:'Plant cost',d:'Biaya pembangunan pabrik yang dibayarkan ke kontraktor (termin).'},
 // ---- K3 ----
 {id:'hse',g:'K3 (HSE)',k:/^(HSE|HSE performance.*|HSE plan|HSE aktual|K3)$/i,t:'HSE · K3',d:'Health, Safety and Environment = Keselamatan dan Kesehatan Kerja serta Lingkungan (K3L).'},
 {id:'fatal',g:'K3 (HSE)',k:/^fatality$/i,t:'Fatality',d:'Jumlah kecelakaan kerja yang menyebabkan korban meninggal.'},
 {id:'ltifr',g:'K3 (HSE)',k:/^LTIFR$/i,t:'LTIFR · Lost Time Injury Frequency Rate',d:'Jumlah kecelakaan yang membuat pekerja tidak bisa bekerja (hilang hari kerja) untuk setiap 1 juta jam kerja.',c:'Makin kecil makin baik. 0 = tidak ada kecelakaan hilang hari kerja.'},
 {id:'smh',g:'K3 (HSE)',k:/^safe man ?hours$/i,t:'Safe man hours',d:'Total jam kerja seluruh pekerja tanpa kecelakaan yang menghilangkan hari kerja.'},
 {id:'mp',g:'K3 (HSE)',k:/^man ?power$/i,t:'Man power',d:'Jumlah seluruh pekerja di proyek pada minggu itu (kontraktor utama dan subkontraktor).'},
 {id:'smwt',g:'K3 (HSE)',k:/^SMWT$/i,t:'SMWT · Safety Management Walk Through',d:'Inspeksi keselamatan di lapangan yang dilakukan langsung oleh manajemen.',chk:1},
 {id:'stalk',g:'K3 (HSE)',k:/^safety talk$/i,t:'Safety talk',d:'Pengarahan singkat keselamatan kerja kepada pekerja sebelum mulai bekerja.'},
 // ---- Proyek Persiapan ----
 {id:'ed',g:'Proyek Persiapan',k:/^(effective date|target efektif|target effective date|ED)$/i,t:'Effective Date (ED)',d:'Tanggal kontrak mulai berlaku penuh, setelah semua syarat (jaminan, asuransi, dan lain-lain) terpenuhi. Sejak tanggal ini proyek resmi berjalan dan dihitung Week 1.'},
 {id:'perk',g:'Proyek Persiapan',k:/^(perkiraan efektif|perkiraan ED)$/i,t:'Perkiraan Effective Date',d:'Tanggal ED yang paling mungkin tercapai, dihitung sistem dari tanggal syarat yang belum selesai.',c:'"Sementara" berarti masih ada tanggal yang belum pasti, jadi perkiraan bisa berubah.'},
 {id:'slack',g:'Proyek Persiapan',k:/^cadangan waktu$/i,t:'Cadangan waktu',d:'Selisih hari antara target ED dan perkiraan ED.',c:'Aman = cadangan 5 hari atau lebih · Waspada = 0–4 hari · Berisiko = perkiraan sudah lewat target.'},
 {id:'syarat',g:'Proyek Persiapan',k:/^(syarat efektif|syarat effective date|syarat terpenuhi)$/i,t:'Syarat Effective Date',d:'Hal yang harus dipenuhi sebelum kontrak bisa efektif, misalnya jaminan pelaksanaan, jaminan uang muka, dan asuransi. Tiap syarat bisa punya sub-syarat (langkah-langkahnya).'},
 {id:'pbond',g:'Proyek Persiapan',k:/^performance bond( \(jaminan pelaksanaan\))?$/i,t:'Performance Bond (jaminan pelaksanaan)',d:'Jaminan dari bank atau asuransi yang diserahkan kontraktor, bahwa pekerjaan akan diselesaikan sesuai kontrak.'},
 {id:'apb',g:'Proyek Persiapan',k:/^(advance payment bond( \(jaminan uang muka\))?|APB)$/i,t:'Advance Payment Bond (jaminan uang muka)',d:'Jaminan dari kontraktor bahwa uang muka yang dibayarkan pemilik akan dikembalikan bila kontraktor tidak bekerja.'},
 {id:'cover',g:'Proyek Persiapan',k:/^asuransi \(minimal cover note\)$/i,t:'Cover note asuransi',d:'Surat sementara dari perusahaan asuransi yang menyatakan proyek sudah dijamin, sambil menunggu polis resmi terbit.'},
 {id:'cwa',g:'Proyek Persiapan',k:/^collateral warranty agreement$/i,t:'Collateral Warranty Agreement (CWA)',d:'Perjanjian jaminan tambahan dari pihak ketiga (misalnya pemberi lisensi teknologi atau induk perusahaan kontraktor) kepada pemilik proyek.'},
 {id:'ew',g:'Proyek Persiapan',k:/^early work$/i,t:'Early work',d:'Pekerjaan awal yang boleh dimulai sebelum Effective Date, misalnya penyelidikan tanah atau persiapan lahan. Progresnya dilaporkan per minggu early work (EW-1, EW-2, …).'},
 {id:'izin',g:'Proyek Persiapan',k:/^izin mulai( kerja)?$/i,t:'Izin mulai',d:'Empat pemeriksaan sebelum early work boleh dimulai: rencana K3 dan izin kerja, akses lokasi, alat sudah diinspeksi, dan titik kerja disetujui.'},
];
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
var pop=null,lastBtn=null;
function close(){if(pop){pop.remove();pop=null;if(lastBtn)try{lastBtn.setAttribute('aria-expanded','false')}catch(e){}}}
function byId(id){for(var i=0;i<G.length;i++)if(G[i].id===id)return G[i];return null}
function open(x,btn){
  close();pop=document.createElement('div');pop.className='gl-pop';pop.setAttribute('role','dialog');pop.setAttribute('aria-label',x.t);
  pop.innerHTML='<button type="button" class="x" aria-label="Tutup">×</button><h4>'+esc(x.t)+'</h4><p>'+esc(x.d)+'</p>'+(x.c?'<div class="c"><b>Cara membaca</b>'+esc(x.c)+'</div>':'')+'<div class="ft"><span>'+esc(x.g)+'</span><button type="button">Kamus istilah →</button></div>';
  document.body.appendChild(pop);lastBtn=btn;btn.setAttribute('aria-expanded','true');
  var r=btn.getBoundingClientRect(),w=pop.offsetWidth,h=pop.offsetHeight;
  var L=Math.min(window.innerWidth-w-12,Math.max(12,r.left-20)),T=r.bottom+8;if(T+h>window.innerHeight-12)T=Math.max(12,r.top-h-8);
  pop.style.left=L+'px';pop.style.top=T+'px';
  pop.querySelector('.x').onclick=function(){close();try{btn.focus()}catch(e){}};
  pop.querySelector('.ft button').onclick=function(){close();kamus(x.id)};
  pop.querySelector('.x').focus();
}
function kamus(focus){
  close();var old=document.querySelector('.gl-k');if(old)old.remove();
  var k=document.createElement('div');k.className='gl-k';k.setAttribute('role','dialog');k.setAttribute('aria-label','Kamus istilah');
  var groups=[];G.forEach(function(x){if(groups.indexOf(x.g)<0)groups.push(x.g)});
  function list(q){q=(q||'').toLowerCase().trim();var h=groups.map(function(g){var L=G.filter(function(x){return x.g===g&&(!q||(x.t+' '+x.d+' '+(x.c||'')).toLowerCase().indexOf(q)>=0)});if(!L.length)return '';return '<h5>'+esc(g)+'</h5>'+L.map(function(x){return '<details data-id="'+x.id+'"'+(x.id===focus||(q&&L.length<=3)?' open':'')+'><summary>'+esc(x.t)+'</summary><p>'+esc(x.d)+'</p>'+(x.c?'<div class="c">'+esc(x.c)+'</div>':'')+'</details>'}).join('')}).join('');return h||'<div class="no">Istilah tidak ditemukan.</div>'}
  k.innerHTML='<div><button type="button" class="x" aria-label="Tutup">×</button><header><h3>Kamus istilah</h3><p>Arti istilah yang dipakai di dashboard. Klik ikon (i) di halaman untuk melihat satu istilah.</p><input type="search" placeholder="Cari istilah, mis. SPI, termin, LTIFR" aria-label="Cari istilah"></header><div class="bd">'+list('')+'</div></div>';
  document.body.appendChild(k);
  var bd=k.querySelector('.bd'),inp=k.querySelector('input');inp.oninput=function(){bd.innerHTML=list(inp.value)};
  function shut(){k.remove();document.removeEventListener('keydown',esc2,true)}
  function esc2(e){if(e.key==='Escape'){e.stopPropagation();shut()}}
  document.addEventListener('keydown',esc2,true);
  k.querySelector('.x').onclick=shut;k.onclick=function(e){if(e.target===k)shut()};
  if(focus){var el=bd.querySelector('[data-id="'+focus+'"]');if(el)el.scrollIntoView({block:'center'})}else if(window.innerWidth>640)inp.focus();
}
function find(txt){txt=String(txt||'').replace(/\s+/g,' ').trim();if(!txt||txt.length>48)return null;for(var i=0;i<G.length;i++)if(G[i].k.test(txt))return G[i];return null}
var SKIP='script,style,button,a,input,select,textarea,option,[contenteditable],.gl-pop,.gl-k,nav,aside,.side,.sidebar,.pp-slide,.pp-card,.pq-box,.px-mg,.pjx-im,.ppx,.ppv-ms,.pmo-qs-dialog,.acm-pop,.account-menu,#accountMenu,.m-sheet,.aic-pan,.pmo-pbar,svg,.tiles,.mobile-nav';
var INLINE={B:1,STRONG:1,SPAN:1,EM:1,I:1,SMALL:1,U:1,MARK:1};
function own(el){var n=0;for(var c=el.firstElementChild;c;c=c.nextElementSibling){if(c.tagName==='BR'||c.classList.contains('gl-i'))continue;n++}return n}
function scan(root){
  root=root||document.body;if(!root||!root.querySelectorAll)return;
  var L=root.querySelectorAll('th,dt,h2,h3,h4,h5,h6,label,legend,span,div,b,strong,small,p,td,em');
  for(var i=0;i<L.length;i++){var el=L[i];
    if(el.dataset.gl){if(el.querySelector('.gl-i'))continue;delete el.dataset.gl} // teks label ditulis ulang halaman: pasang lagi
    if(own(el))continue;
    var t=el.textContent;if(!t||t.length>60)continue;
    var x=find(t);if(!x)continue;
    if(el.closest(SKIP))continue;
    var par=el.parentElement;if(INLINE[el.tagName]&&par&&par.textContent.length>90)continue; // istilah di tengah kalimat narasi
    var sec=el.closest('section,article,table,.card,[id]')||document.body;
    if(sec.querySelector('[data-gl="'+x.id+'"]'))continue;
    el.dataset.gl=x.id;
    var b=document.createElement('button');b.type='button';b.className='gl-i';b.textContent='i';b.title='Arti '+x.t;b.setAttribute('aria-label','Arti '+x.t);b.setAttribute('aria-haspopup','dialog');b.setAttribute('aria-expanded','false');
    (function(x,b){b.addEventListener('click',function(e){e.preventDefault();e.stopPropagation();if(pop&&lastBtn===b){close();return}open(x,b)})})(x,b);
    el.appendChild(b);
  }
  menu();
}
// Tombol "Kamus istilah" di menu akun (sebelum Keluar)
function menu(){
  ['logoutButton','acmOut'].forEach(function(id){var out=document.getElementById(id);if(!out||!out.parentNode||out.parentNode.querySelector('.gl-menu'))return;
    var b=document.createElement('button');b.type='button';b.className=out.className+' gl-menu';b.removeAttribute('id');
    b.innerHTML='<span class="gl-i" aria-hidden="true" style="margin:0 2px 0 0;opacity:.8">i</span><span>Kamus istilah</span>';
    b.onclick=function(e){e.preventDefault();e.stopPropagation();kamus()};out.parentNode.insertBefore(b,out)});
}
// Ctrl K: Kamus istilah dan tiap istilah bisa dicari
function hookNav(){
  var f=window.pmoNavExtra;if(f&&f.__gl)return;
  var g=function(add,used){if(f)try{f(add,used)}catch(e){}
    add('Kamus istilah','Bantuan',document.body,function(){kamus()},'kamus istilah','arti istilah glosarium singkatan');
    G.forEach(function(x){add(x.t,'Kamus istilah',document.body,function(){kamus(x.id)},'gl-'+x.id,x.d)})};
  g.__gl=1;window.pmoNavExtra=g;
}
var tm=0;
function later(){if(tm)return;tm=setTimeout(function(){tm=0;try{scan()}catch(e){}},500)}
function start(){
  hookNav();scan();
  try{new MutationObserver(function(ms){for(var i=0;i<ms.length;i++){var a=ms[i].addedNodes;for(var j=0;j<a.length;j++){var n=a[j];if(n.nodeType===1&&!(n.classList&&(n.classList.contains('gl-i')||n.classList.contains('gl-pop')||n.classList.contains('gl-k')))){later();return}if(n.nodeType===3){later();return}}}}).observe(document.body,{childList:true,subtree:true,characterData:false})}catch(e){}
  document.addEventListener('keydown',function(e){if((e.ctrlKey||e.metaKey)&&(e.key==='k'||e.key==='K'))hookNav()},true);
}
document.addEventListener('click',function(e){if(pop&&!pop.contains(e.target))close()});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&pop)close()});
window.addEventListener('resize',close);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
window.pmoGloss={scan:scan,kamus:kamus,open:function(id,el){var x=byId(id);if(x&&el)open(x,el)},G:G};
})();
</script>`;

const HTML_PATCHES = [
  // Tersedia di semua halaman yang memuat menu akun.
  { file: 'AccountMenu', find: '<script>\n/* ===== Akun KONTRAKTOR:', replace: GLOSS_JS + '\n<script>\n/* ===== Akun KONTRAKTOR:' },
];

module.exports = { GLOSS_JS, HTML_PATCHES };
