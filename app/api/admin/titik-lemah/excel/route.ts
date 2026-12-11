import { NextRequest, NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSettings } from "@/lib/settings";
import { komponenPraObservasi } from "@/lib/instrumen/pra-observasi";
import { komponenObservasi } from "@/lib/instrumen/observasi-kelas";
import { komponenPasca } from "@/lib/instrumen/pasca-supervisi";

export const dynamic = "force-dynamic";

type BS = Partial<ExcelJS.Borders>;
const THIN: BS = { top:{style:"thin",color:{argb:"FFDDDDDD"}}, left:{style:"thin",color:{argb:"FFDDDDDD"}}, bottom:{style:"thin",color:{argb:"FFDDDDDD"}}, right:{style:"thin",color:{argb:"FFDDDDDD"}} };
const MED:  BS = { top:{style:"medium",color:{argb:"FF444444"}}, left:{style:"medium",color:{argb:"FF444444"}}, bottom:{style:"medium",color:{argb:"FF444444"}}, right:{style:"medium",color:{argb:"FF444444"}} };
function b(cell: ExcelJS.Cell, s: BS = THIN) { cell.border = s as ExcelJS.Borders; }
function hdr(ws: ExcelJS.Worksheet, rowNum: number, vals: string[], bg="FF1E3A5F") {
  const row=ws.getRow(rowNum); row.height=30;
  vals.forEach((v,i)=>{ const c=row.getCell(i+1); c.value=v; c.font={bold:true,color:{argb:"FFFFFFFF"},size:9}; c.fill={type:"pattern",pattern:"solid",fgColor:{argb:bg}}; c.alignment={vertical:"middle",horizontal:"center",wrapText:true}; b(c,MED); });
}

const KAT_ARGB: Record<string,string> = { "Sangat Baik":"FF10b981","Baik":"FF5E72E4","Cukup":"FFf59e0b","Kurang":"FFef4444" };
const HEAT:     Record<string,string> = { "Sangat Baik":"FFCCE8D4","Baik":"FFCDD5F5","Cukup":"FFFEF3C7","Kurang":"FFFECDD3" };
const PRIO_ARGB: Record<string,string> = { KRITIS:"FFef4444", PERHATIAN:"FFf97316", BAIK:"FFf59e0b", SANGAT_BAIK:"FF10b981" };
const PRIO_HEAT: Record<string,string> = { KRITIS:"FFFECDD3", PERHATIAN:"FFFED7AA", BAIK:"FFFEF3C7", SANGAT_BAIK:"FFCCE8D4" };
const STAGE_LABEL: Record<string,string> = { pra:"Pra Observasi", obs:"Observasi Kelas", pasca:"Pasca Supervisi" };

function pct(total: number, count: number) { return count===0?null:Number(((total/(count*4))*100).toFixed(1)); }
function kat(v: number|null) { if (v===null) return null; return v>=91?"Sangat Baik":v>=81?"Baik":v>=71?"Cukup":"Kurang"; }
function prioritas(v: number|null) { if (v===null) return null; if (v<61) return "KRITIS"; if (v<71) return "PERHATIAN"; if (v<81) return "BAIK"; return "SANGAT_BAIK"; }

function buildIndikatorMap() {
  const map: Record<string,{stage:string;kompKode:string;kompJudul:string;no:number;deskripsi:string}> = {};
  for (const k of komponenPraObservasi) for (const i of k.indikator) map[`pra-${k.kode}-${i.no}`]={stage:"pra",kompKode:k.kode,kompJudul:k.judul,no:i.no,deskripsi:i.deskripsi};
  for (const k of komponenObservasi)    for (const i of k.indikator) map[`obs-${k.kode}-${i.no}`] ={stage:"obs",kompKode:k.kode,kompJudul:k.judul,no:i.no,deskripsi:i.deskripsi};
  for (const k of komponenPasca)        for (const i of k.indikator) map[`pasca-${k.kode}-${i.no}`]={stage:"pasca",kompKode:k.kode,kompJudul:k.judul,no:i.no,deskripsi:i.deskripsi};
  return map;
}

const REKOMENDASI: Record<string,string[]> = {
  "pra-A":["Workshop penyusunan tujuan pembelajaran berbasis ABCD/SMART.","Dampingi guru menelaah CP dan merumuskan TP yang terukur.","Bagikan contoh TP berkualitas antar mapel melalui komunitas belajar."],
  "pra-B":["IHT pengembangan bahan ajar kontekstual berbasis masalah nyata.","Dorong integrasi literasi & numerasi dalam bahan ajar masing-masing mapel.","Fasilitasi akses platform bahan ajar digital (PMM, Rumah Belajar)."],
  "pra-C":["Pelatihan model pembelajaran aktif: PBL, PjBL, dan Discovery Learning.","Berbagi praktik baik pemilihan metode sesuai karakteristik materi.","Coaching cara merancang aktivitas yang mendorong berpikir kritis."],
  "pra-D":["Workshop perencanaan langkah pembelajaran Berkesadaran (Mindful Learning).","Dampingi guru merancang apersepsi yang membangun motivasi dan kesadaran belajar.","Review RPP/RPM bersama fokus pada kegiatan pendahuluan yang bermakna."],
  "pra-E":["Coaching perencanaan pembelajaran bermakna dengan konteks otentik.","Fasilitasi guru merancang kegiatan kolaboratif yang produktif.","Workshop transfer of learning — bagaimana merancang tugas lintas konteks."],
  "pra-F":["IHT menciptakan lingkungan belajar yang menyenangkan dan aman psikologis.","Bagikan strategi variasi kegiatan untuk berbagai gaya belajar.","Coaching rancangan pembelajaran berbasis permainan/gamifikasi."],
  "pra-G":["Workshop integrasi literasi dalam pembelajaran mapel non-bahasa.","Latih guru merancang tugas berbasis teks informasi dan produksi teks.","Bagikan contoh kegiatan literasi terintegrasi dari PMM."],
  "pra-H":["IHT integrasi numerasi lintas mapel — penggunaan data dan grafik.","Coaching merancang pertanyaan berbasis data/statistik sesuai mapel.","Kolaborasi guru matematika dengan guru mapel lain untuk integrasi numerasi."],
  "pra-I":["Workshop asesmen formatif: teknik cek pemahaman dan umpan balik efektif.","Latih guru merancang instrumen asesmen diagnostik di awal pembelajaran.","Dampingi penyusunan rubrik asesmen formatif yang spesifik."],
  "pra-J":["IHT penyusunan soal HOTS dan asesmen sumatif berbasis kompetensi.","Coaching pengembangan rubrik penilaian yang jelas dan objektif.","Review instrumen sumatif bersama untuk memastikan keselarasan dengan TP."],
  "obs-A":["Coaching pembukaan pembelajaran yang efektif: apersepsi bermakna dan diagnostik awal.","Latih guru menyampaikan tujuan pembelajaran secara eksplisit dan menarik.","Berbagi strategi membangun motivasi belajar di awal sesi."],
  "obs-B":["IHT penerapan pendekatan 3M (Memahami-Mengaplikasi-Merefleksi) dalam pembelajaran.","Coaching teknik bertanya HOTS dan pemberian wait time yang efektif.","Workshop umpan balik spesifik dan konstruktif kepada peserta didik."],
  "obs-C":["Pelatihan pembelajaran berbasis masalah nyata/kontekstual (Meaningful Learning).","Dampingi guru merancang kegiatan kolaborasi kelompok yang produktif.","Coaching cara memfasilitasi peserta didik mengonstruksi pengetahuan sendiri."],
  "obs-D":["Workshop penciptaan suasana kelas yang menyenangkan (Joyful Learning).","Latih teknik apresiasi positif dan penguatan kepada peserta didik.","IHT variasi metode dan media untuk pembelajaran yang menggembirakan."],
  "obs-E":["IHT integrasi literasi dan numerasi dalam pembelajaran sehari-hari.","Coaching penggunaan data, grafik, dan teks dalam berbagai mapel.","Kolaborasi lintas guru untuk merancang kegiatan literasi-numerasi terintegrasi."],
  "obs-F":["Workshop asesmen formatif di kelas: teknik, timing, dan tindak lanjutnya.","Latih guru menyesuaikan langkah pembelajaran berdasarkan hasil asesmen.","Coaching penutupan pembelajaran yang menguatkan dan bermakna."],
  "pasca-3M":["Coaching refleksi mendalam terhadap penerapan dimensi 3M dalam pembelajaran.","Dampingi guru mengidentifikasi indikator keberhasilan transfer pengetahuan.","Berbagi praktik terbaik pertanyaan HOTS yang mendorong pemahaman mendalam."],
  "pasca-BBM":["IHT evaluasi dan penguatan penerapan prinsip BBM.","Coaching cara menciptakan kolaborasi yang produktif dan suasana yang positif.","Review bersama: aspek mana dari BBM yang sudah baik dan mana yang perlu ditingkatkan."],
  "pasca-AF":["Workshop penguatan asesmen formatif: variasi teknik dan instrumen.","Latih guru mendokumentasikan dan menggunakan data asesmen formatif.","Coaching pelibatan peserta didik dalam peer/self-assessment."],
  "pasca-AS":["IHT pengembangan instrumen asesmen sumatif berbasis HOTS.","Dampingi guru menyusun rubrik penilaian yang dikomunikasikan ke peserta didik.","Coaching analisis dan tindak lanjut hasil asesmen sumatif."],
  "pasca-RF":["Coaching pasca observasi yang lebih terstruktur dan mendalam.","Latih guru melakukan refleksi berbasis bukti (data asesmen, catatan observasi).","Workshop penyusunan RTL yang spesifik, terukur, dan realistis."],
};
const REC_DIMENSI: Record<string,string[]> = {
  "BBM":["IHT penerapan prinsip BBM secara terpadu.","Coaching cara membangun motivasi intrinsik peserta didik di kelas.","Berbagi praktik kelas: kegiatan kolaboratif yang produktif dan menyenangkan."],
  "3M":["Workshop pendalaman 3M: strategi mendorong pemahaman mendalam vs. hafalan.","Latih teknik pertanyaan Socratic dan wait time untuk mendorong berpikir tingkat tinggi.","Coaching cara memfasilitasi refleksi peserta didik terhadap proses belajarnya."],
  "Literasi":["IHT integrasi literasi lintas mapel: membaca kritis, menulis, dan berpikir berbasis teks.","Bagikan bank soal/tugas berbasis teks dari PISA/AKM sebagai referensi.","Coaching merancang pertanyaan pemantik berbasis bahan bacaan/informasi."],
  "Numerasi":["Workshop numerasi lintas mapel: interpretasi data, grafik, dan penalaran kuantitatif.","Kolaborasi guru matematika dengan guru mapel lain untuk integrasi numerasi.","Coaching penggunaan data kontekstual dalam pembelajaran sehari-hari."],
  "Asesmen":["IHT asesmen formatif dan sumatif: teknik, instrumen, dan tindak lanjut.","Workshop cara menggunakan hasil asesmen untuk menyesuaikan pembelajaran.","Coaching penyusunan rubrik penilaian yang jelas dan dikomunikasikan ke peserta didik."],
  "Umum":["Penguatan pengelolaan kelas dan struktur pembelajaran yang terencana.","Coaching penyampaian tujuan pembelajaran secara eksplisit dan menarik.","Berbagi strategi membuka dan menutup pembelajaran yang efektif."],
};

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({error:"Silakan login"},{status:401});
  if (session.user.role!=="ADMIN" && session.user.role!=="SUPERVISOR") return NextResponse.json({error:"Tidak diizinkan"},{status:403});

  const sp = req.nextUrl.searchParams;
  const settings = await getSettings();
  const ta       = sp.get("ta")       || settings.tahunAjaran;
  const semester = sp.get("semester") || settings.semester;
  const semLabel = semester==="GANJIL"?"Gasal":"Genap";
  const SEKOLAH  = "SMK NEGERI 1 KRAS KABUPATEN KEDIRI";

  const indMap = buildIndikatorMap();

  const siklus = await prisma.siklus.findMany({
    where:{tahunAjaran:ta, semester:semester as "GANJIL"|"GENAP"},
    include:{ guru:{select:{nama:true,mapel:true}},
      praObservasi:   {include:{indikator:{select:{komponen:true,nomorIndikator:true,skor:true}}}},
      observasiKelas: {include:{indikator:{select:{komponen:true,nomorIndikator:true,dimensi:true,skor:true}}}},
      pascaSupervisi: {include:{indikator:{select:{komponen:true,nomorIndikator:true,skor:true}}}},
    },
  });

  const latestMap = new Map<string,typeof siklus[0]>();
  for (const s of siklus) { const key=`${s.guruId}-${s.tahunAjaran}-${s.semester}`; if (!latestMap.has(key)) latestMap.set(key,s); }
  const siklusList = Array.from(latestMap.values());
  const totalGuru  = siklusList.length;

  // Agregat per indikator
  const agg: Record<string,{total:number;count:number;guruLemah:string[]}> = {};
  for (const s of siklusList) {
    for (const ind of s.praObservasi?.indikator??[])   { const key=`pra-${ind.komponen}-${ind.nomorIndikator}`;  if (!agg[key]) agg[key]={total:0,count:0,guruLemah:[]}; agg[key].total+=ind.skor; agg[key].count++; if (ind.skor<=2) agg[key].guruLemah.push(s.guru.nama); }
    for (const ind of s.observasiKelas?.indikator??[]) { const key=`obs-${ind.komponen}-${ind.nomorIndikator}`;  if (!agg[key]) agg[key]={total:0,count:0,guruLemah:[]}; agg[key].total+=ind.skor; agg[key].count++; if (ind.skor<=2) agg[key].guruLemah.push(s.guru.nama); }
    for (const ind of s.pascaSupervisi?.indikator??[]) { const key=`pasca-${ind.komponen}-${ind.nomorIndikator}`;if (!agg[key]) agg[key]={total:0,count:0,guruLemah:[]}; agg[key].total+=ind.skor; agg[key].count++; if (ind.skor<=2) agg[key].guruLemah.push(s.guru.nama); }
  }

  // Agregat per komponen
  const kompAgg: Record<string,{total:number;count:number;stage:string;label:string}> = {};
  for (const [key,val] of Object.entries(agg)) {
    const parts=key.split("-"); const stage=parts[0]; const kompKode=parts.slice(1,-1).join("-"); const kompKey=`${stage}-${kompKode}`;
    if (!kompAgg[kompKey]) { const info=indMap[key]; kompAgg[kompKey]={total:0,count:0,stage,label:info?.kompJudul??kompKode}; }
    kompAgg[kompKey].total+=val.total; kompAgg[kompKey].count+=val.count;
  }
  const komponen = Object.entries(kompAgg).filter(([,v])=>v.count>0).map(([key,v])=>{
    const nilai=pct(v.total,v.count);
    return {key,stage:v.stage,label:v.label,nilai,kategori:kat(nilai),prioritas:prioritas(nilai),rekomendasi:REKOMENDASI[key]??["Lakukan coaching dan pendampingan pada komponen ini."]};
  }).sort((a,b)=>(a.nilai??999)-(b.nilai??999));

  // Agregat per dimensi
  const dimAgg: Record<string,{total:number;count:number}> = {};
  for (const s of siklusList) for (const ind of s.observasiKelas?.indikator??[]) {
    const dim=ind.dimensi??"Umum"; if (!dimAgg[dim]) dimAgg[dim]={total:0,count:0}; dimAgg[dim].total+=ind.skor; dimAgg[dim].count++;
  }
  const dimensi = Object.entries(dimAgg).filter(([,v])=>v.count>0).map(([dim,v])=>{
    const nilai=pct(v.total,v.count);
    return {dimensi:dim,nilai,kategori:kat(nilai),prioritas:prioritas(nilai),rekomendasi:REC_DIMENSI[dim]??["Lakukan penguatan pada dimensi ini."]};
  }).sort((a,b)=>(a.nilai??999)-(b.nilai??999));

  // Top-20 indikator terlemah
  const indikatorLemah = Object.entries(agg).filter(([,v])=>v.count>0).map(([key,v])=>{
    const info=indMap[key]; const nilai=pct(v.total,v.count);
    return {key,stage:info?.stage??key.split("-")[0],kompKode:info?.kompKode??"",kompJudul:info?.kompJudul??"",no:info?.no??0,deskripsi:info?.deskripsi??key,nilai,kategori:kat(nilai),prioritas:prioritas(nilai),jumlahGuru:v.count,jumlahLemah:v.guruLemah.length,pctLemah:v.count>0?Number(((v.guruLemah.length/v.count)*100).toFixed(0)):0,guruLemah:Array.from(new Set(v.guruLemah)).slice(0,10)};
  }).sort((a,b)=>(a.nilai??999)-(b.nilai??999)).slice(0,20);

  const semua = komponen.map(k=>k.nilai).filter((v): v is number => v!==null);
  const rataAll = semua.length>0 ? Number((semua.reduce((a,b)=>a+b,0)/semua.length).toFixed(1)) : null;

  // ── WORKBOOK ──────────────────────────────────────────────────────────
  const wb = new ExcelJS.Workbook(); wb.creator="Sistem Supervisi Guru"; wb.created=new Date();

  // ═══════════════════════════════════════════════════════════════════════
  // SHEET 1 — RINGKASAN EKSEKUTIF
  // ═══════════════════════════════════════════════════════════════════════
  const ws1 = wb.addWorksheet("Ringkasan Eksekutif");
  ws1.columns=[{key:"a",width:5},{key:"b",width:30},{key:"c",width:14},{key:"d",width:16},{key:"e",width:16}];
  let r=1;
  ws1.mergeCells(r,1,r,5); const jc1=ws1.getCell(r,1); jc1.value="ANALISIS TITIK LEMAH SUPERVISI PEMBELAJARAN"; jc1.font={bold:true,size:13}; jc1.alignment={horizontal:"center"}; ws1.getRow(r).height=24; r++;
  ws1.mergeCells(r,1,r,5); const jc2=ws1.getCell(r,1); jc2.value=`${SEKOLAH} · TP ${ta} · Semester ${semLabel}`; jc2.font={size:10,color:{argb:"FF555555"}}; jc2.alignment={horizontal:"center"}; ws1.getRow(r).height=18; r+=2;

  // Ringkasan angka
  const kritis    = komponen.filter(k=>k.prioritas==="KRITIS").length;
  const perhatian = komponen.filter(k=>k.prioritas==="PERHATIAN").length;
  for (const [lbl,val,color] of [
    ["Total Guru Tersupervisi", String(totalGuru),       "FF1E3A5F"],
    ["Rata-rata Keseluruhan",   String(rataAll??"-"),    rataAll&&rataAll>=81?"FF10b981":"FFf59e0b"],
    ["Komponen KRITIS (< 61)",  String(kritis),          "FFef4444"],
    ["Perlu Perhatian (61–70)", String(perhatian),       "FFf97316"],
  ] as [string,string,string][]) {
    ws1.mergeCells(r,1,r,2); ws1.getCell(r,1).value=lbl; ws1.getCell(r,1).font={bold:true,size:10}; ws1.getCell(r,1).alignment={horizontal:"right"};
    ws1.mergeCells(r,3,r,5); ws1.getCell(r,3).value=val; ws1.getCell(r,3).font={bold:true,size:14,color:{argb:color}}; ws1.getCell(r,3).alignment={horizontal:"center"};
    ws1.getRow(r).height=22; r++;
  }
  r++;

  // Komponen kritis (top 5)
  ws1.mergeCells(r,1,r,5); ws1.getCell(r,1).value="KOMPONEN PRIORITAS UTAMA (Nilai Terendah)"; ws1.getCell(r,1).font={bold:true,size:10,color:{argb:"FFFFFFFF"}}; ws1.getCell(r,1).fill={type:"pattern",pattern:"solid",fgColor:{argb:"FFef4444"}}; ws1.getCell(r,1).alignment={horizontal:"center"}; ws1.getRow(r).height=20; r++;
  hdr(ws1,r,["No.","Komponen","Tahap","Rata-rata","Prioritas"],"FF374151"); r++;
  komponen.slice(0,10).forEach((k,i)=>{
    const row=ws1.getRow(r); row.getCell(1).value=i+1; row.getCell(2).value=k.label; row.getCell(3).value=STAGE_LABEL[k.stage]; row.getCell(4).value=k.nilai??"-"; row.getCell(5).value=k.prioritas??"";
    if (k.prioritas) { const argb=PRIO_ARGB[k.prioritas]; if (argb) { row.getCell(4).font={bold:true,size:9,color:{argb}}; row.getCell(5).font={bold:true,size:9,color:{argb}}; row.getCell(5).fill={type:"pattern",pattern:"solid",fgColor:{argb:PRIO_HEAT[k.prioritas]??"FFFFFF"}}; } }
    for (let ci=1;ci<=5;ci++) { row.getCell(ci).font=row.getCell(ci).font||{size:9}; row.getCell(ci).alignment={vertical:"middle",horizontal:ci===2?"left":"center",wrapText:true}; b(row.getCell(ci)); }
    row.height=18; r++;
  });

  // ═══════════════════════════════════════════════════════════════════════
  // SHEET 2 — TOP 20 INDIKATOR TERLEMAH
  // ═══════════════════════════════════════════════════════════════════════
  const ws2 = wb.addWorksheet("Top 20 Indikator Terlemah");
  ws2.columns=[{key:"rank",width:5},{key:"stage",width:16},{key:"kode",width:9},{key:"ind",width:5},{key:"desc",width:70},{key:"komp",width:35},{key:"nilai",width:11},{key:"kat",width:14},{key:"prio",width:14},{key:"jml",width:9},{key:"lemah",width:9},{key:"pct",width:9},{key:"guru",width:50}];
  hdr(ws2,1,["No.","Tahap","Komponen","Ind.","Deskripsi Indikator","Judul Komponen","Nilai","Kategori","Prioritas","Jml Guru","Guru Lemah","% Lemah","Nama Guru Lemah"],"FF7f1d1d");
  let r2=2;
  indikatorLemah.forEach((item,i)=>{
    const row=ws2.getRow(r2);
    [i+1, STAGE_LABEL[item.stage], item.kompKode, item.no, item.deskripsi, item.kompJudul, item.nilai??"-", item.kategori??"", item.prioritas??"", item.jumlahGuru, item.jumlahLemah, item.pctLemah+"%", item.guruLemah.join(", ")].forEach((v,ci)=>{
      const cell=row.getCell(ci+1); cell.value=v as ExcelJS.CellValue; cell.font={size:9}; cell.alignment={vertical:"middle",horizontal:ci===4||ci===5||ci===12?"left":"center",wrapText:true}; b(cell);
    });
    if (item.prioritas) { const argb=PRIO_ARGB[item.prioritas]; if (argb) { row.getCell(7).font={bold:true,size:9,color:{argb}}; row.getCell(9).font={bold:true,size:9,color:{argb}}; row.getCell(9).fill={type:"pattern",pattern:"solid",fgColor:{argb:PRIO_HEAT[item.prioritas]??"FFFFFF"}}; } }
    if (item.pctLemah>=50) row.getCell(12).font={bold:true,size:9,color:{argb:"FFef4444"}};
    row.height=42; r2++;
  });
  ws2.views=[{state:"frozen",ySplit:1}];

  // ═══════════════════════════════════════════════════════════════════════
  // SHEET 3 — PER KOMPONEN + REKOMENDASI
  // ═══════════════════════════════════════════════════════════════════════
  const ws3 = wb.addWorksheet("Komponen + Rekomendasi");
  ws3.columns=[{key:"rank",width:5},{key:"stage",width:16},{key:"label",width:52},{key:"nilai",width:11},{key:"kat",width:14},{key:"prio",width:14},{key:"r1",width:55},{key:"r2",width:55},{key:"r3",width:55}];
  hdr(ws3,1,["No.","Tahap","Komponen","Nilai","Kategori","Prioritas","Rekomendasi 1","Rekomendasi 2","Rekomendasi 3"],"FF1e3a5f");
  let r3=2;
  komponen.forEach((k,i)=>{
    const row=ws3.getRow(r3);
    [i+1, STAGE_LABEL[k.stage], k.label, k.nilai??"-", k.kategori??"", k.prioritas??"", k.rekomendasi[0]??"", k.rekomendasi[1]??"", k.rekomendasi[2]??""].forEach((v,ci)=>{
      const cell=row.getCell(ci+1); cell.value=v as ExcelJS.CellValue; cell.font={size:9}; cell.alignment={vertical:"middle",horizontal:ci===2||ci>=6?"left":"center",wrapText:true}; b(cell);
    });
    if (k.prioritas) { const argb=PRIO_ARGB[k.prioritas]; if (argb) { row.getCell(4).font={bold:true,size:9,color:{argb}}; row.getCell(6).font={bold:true,size:9,color:{argb}}; row.getCell(6).fill={type:"pattern",pattern:"solid",fgColor:{argb:PRIO_HEAT[k.prioritas]??"FFFFFF"}}; } }
    // highlight rekomendasi bila kritis/perhatian
    if (k.prioritas==="KRITIS"||k.prioritas==="PERHATIAN") { for (let ci=7;ci<=9;ci++) { row.getCell(ci).fill={type:"pattern",pattern:"solid",fgColor:{argb:"FFFFFBF4"}}; } }
    row.height=48; r3++;
  });
  ws3.views=[{state:"frozen",ySplit:1}];

  // ═══════════════════════════════════════════════════════════════════════
  // SHEET 4 — PER DIMENSI + REKOMENDASI
  // ═══════════════════════════════════════════════════════════════════════
  const ws4 = wb.addWorksheet("Dimensi + Rekomendasi");
  ws4.columns=[{key:"rank",width:5},{key:"dim",width:16},{key:"nilai",width:11},{key:"kat",width:14},{key:"prio",width:14},{key:"r1",width:55},{key:"r2",width:55},{key:"r3",width:55}];
  hdr(ws4,1,["No.","Dimensi","Nilai","Kategori","Prioritas","Rekomendasi 1","Rekomendasi 2","Rekomendasi 3"],"FF064e3b");
  let r4=2;
  dimensi.forEach((d,i)=>{
    const row=ws4.getRow(r4);
    [i+1, d.dimensi, d.nilai??"-", d.kategori??"", d.prioritas??"", d.rekomendasi[0]??"", d.rekomendasi[1]??"", d.rekomendasi[2]??""].forEach((v,ci)=>{
      const cell=row.getCell(ci+1); cell.value=v as ExcelJS.CellValue; cell.font={size:9}; cell.alignment={vertical:"middle",horizontal:ci>=5?"left":"center",wrapText:true}; b(cell);
    });
    if (d.prioritas) { const argb=PRIO_ARGB[d.prioritas]; if (argb) { row.getCell(3).font={bold:true,size:9,color:{argb}}; row.getCell(5).font={bold:true,size:9,color:{argb}}; row.getCell(5).fill={type:"pattern",pattern:"solid",fgColor:{argb:PRIO_HEAT[d.prioritas]??"FFFFFF"}}; } }
    row.height=48; r4++;
  });
  ws4.views=[{state:"frozen",ySplit:1}];

  // ── Output ────────────────────────────────────────────────────────────
  const semSlug   = semester==="GANJIL"?"gasal":"genap";
  const fileName  = `titik-lemah-supervisi-${ta.replace("/","-")}-${semSlug}.xlsx`;
  const buf       = await wb.xlsx.writeBuffer();
  return new NextResponse(buf as ArrayBuffer, {status:200, headers:{
    "Content-Type":"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "Content-Disposition":`attachment; filename="${fileName}"`,
  }});
}
