'use strict';

/**
 * Modul 5 · Buat Laporan Bulanan (4 Des 2026).
 *
 * 1. Bulan pada cover template mengikuti bulan laporan.
 *    Template Word diunggah sekali (mis. cover bertuliskan "Oktober" / "2026"); saat Word dibuat untuk November,
 *    teks bulan di bagian SEBELUM Bab 1 (cover + daftar isi) diganti bulan laporan:
 *      - nama bulan (Januari…Desember, juga nama Inggris) di teks mana pun → bulan laporan (huruf besar/kecil diikuti);
 *      - "Bulan TTTT" dalam satu potongan teks → bulan & tahun laporan;
 *      - potongan teks yang isinya hanya tahun (mis. "2026" besar di cover) → tahun laporan.
 *    Header & footer seluruh dokumen: hanya pola "Bulan TTTT" yang diganti.
 *    Bab 1 (latar belakang) tidak disentuh, agar tanggal kontrak dsb. tidak ikut berubah.
 * 2. Tabel Project Milestone: bulan yang statusnya diisi "Selesai" / "Proyek Sudah Selesai" di Input Progress
 *    Bulanan (PROGRESS_MILESTONE_MONTHLY) ditulis "Tercapai", walaupun progres kumulatif bulan itu sedikit di bawah
 *    plan. Bulan tanpa status tetap memakai perbandingan aktual vs plan (aturan lama).
 */

const GS_PATCHES = [
  {
    file: 'MonthlyDocApi',
    find: "      if (k <= mk) st = ac === null ? 'Belum ada realisasi' : pl !== null && ac + 0.005 >= pl ? 'Tercapai' : 'Belum tercapai';\n",
    replace: "      if (k <= mk) st = ac === null ? 'Belum ada realisasi' : pl !== null && ac + 0.005 >= pl ? 'Tercapai' : 'Belum tercapai';\n" +
      "      if (k <= mk && /^(selesai|proyek sudah selesai)$/i.test(String(monthText_(db, p.id, 'PROGRESS_MILESTONE_MONTHLY', mm) || '').trim())) st = 'Tercapai';\n",
  },
];

const PERIOD_JS = String.raw`
/** Ganti bulan/tahun template dengan bulan laporan (lihat src/gas/monthly-doc-fix.js). mode 'cover' | 'hf'. */
function lbPeriodFix(xml,key,mode){
  const mm=/^(\d{4})-(\d{2})$/.exec(String(key||''));if(!mm||!xml)return xml;
  const Y=mm[1],I=Number(mm[2])-1;
  const ID=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'],
    EN=['January','February','March','April','May','June','July','August','September','October','November','December'];
  const isEn=w=>EN.some(x=>x.toLowerCase()===w.toLowerCase())&&!ID.some(x=>x.toLowerCase()===w.toLowerCase());
  const caseOf=(src,t)=>src===src.toUpperCase()?t.toUpperCase():src[0]===src[0].toLowerCase()?t.toLowerCase():t;
  const mon=w=>caseOf(w,isEn(w)?EN[I]:ID[I]);
  const names=ID.concat(EN.filter(x=>ID.indexOf(x)<0)).join('|');
  const reMY=new RegExp('(^|[^A-Za-z])('+names+')(\\s+)(20\\d\\d)(?!\\d)','gi'),reM=new RegExp('(^|[^A-Za-z])('+names+')(?![A-Za-z])','gi');
  return xml.replace(/(<w:t(?:\s[^>]*)?>)([^<]*)(<\/w:t>)/g,function(all,a,t,b){
    let s=t.replace(reMY,(x,p,w,sp)=>p+mon(w)+sp+Y);
    if(mode==='cover'){s=s.replace(reM,(x,p,w)=>p+mon(w));if(/^\s*20\d\d\s*$/.test(s))s=s.replace(/20\d\d/,Y);}
    return a+s+b;});
}
async function lbPeriodHF(zip,key){
  const files=Object.keys(zip.files).filter(k=>/^word\/(header|footer)\d*\.xml$/.test(k));
  for(const f of files){const x=await zip.file(f).async('string'),y=lbPeriodFix(x,key,'hf');if(y!==x)zip.file(f,y);}
}
`;

const HTML_PATCHES = [
  {
    // posisi Bab 1 (awal bab pertama) agar bagian cover + daftar isi bisa dibedakan dari isi Bab 1
    file: 'MonthlyDoc',
    find: '  return {doc:doc,bodyS:bodyS,cut:cut,fin:fin2,finalSect:finalSect,',
    replace: '  return {ch0s:ch0?ch0.s:cut,doc:doc,bodyS:bodyS,cut:cut,fin:fin2,finalSect:finalSect,',
  },
  {
    file: 'MonthlyDoc',
    find: '  doc=doc.slice(0,A.cut+off)+out+doc.slice(A.fin+off);',
    replace: "  {const c0=Math.min(A.cut,A.ch0s==null?A.cut:A.ch0s)+off,pk=(typeof D!=='undefined'&&D&&D.period)||'';doc=lbPeriodFix(doc.slice(0,c0),pk,'cover')+doc.slice(c0,A.cut+off)+out+doc.slice(A.fin+off);}",
  },
  {
    file: 'MonthlyDoc',
    find: '    const res=await lbBuildDocx(zip,A,B);\n',
    replace: '    const res=await lbBuildDocx(zip,A,B);\n    try{await lbPeriodHF(zip,D.period)}catch(e){console.warn(\'lbPeriodHF\',e)}\n',
  },
  {
    file: 'MonthlyDoc',
    find: '/** Susun dokumen akhir: isi template s.d. Bab 1 + Bab baru.',
    replace: PERIOD_JS + '/** Susun dokumen akhir: isi template s.d. Bab 1 + Bab baru.',
  },
];

module.exports = { GS_PATCHES, HTML_PATCHES };
