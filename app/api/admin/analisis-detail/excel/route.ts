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

// ── Helpers ────────────────────────────────────────────────────────────────
type BS = Partial<ExcelJS.Borders>;
const THIN: BS = { top:{style:"thin",color:{argb:"FFDDDDDD"}}, left:{style:"thin",color:{argb:"FFDDDDDD"}}, bottom:{style:"thin",color:{argb:"FFDDDDDD"}}, right:{style:"thin",color:{argb:"FFDDDDDD"}} };
const MED:  BS = { top:{style:"medium",color:{argb:"FF444444"}}, left:{style:"medium",color:{argb:"FF444444"}}, bottom:{style:"medium",color:{argb:"FF444444"}}, right:{style:"medium",color:{argb:"FF444444"}} };

function b(cell: ExcelJS.Cell, s: BS = THIN) { cell.border = s as ExcelJS.Borders; }

function hdr(ws: ExcelJS.Worksheet, rowNum: number, vals: string[], bg = "FF1E3A5F") {
  const row = ws.getRow(rowNum); row.height = 30;
  vals.forEach((v, i) => {
    const c = row.getCell(i+1);
    c.value = v; c.font = {bold:true, color:{argb:"FFFFFFFF"}, size:9};
    c.fill = {type:"pattern", pattern:"solid", fgColor:{argb:bg}};
    c.alignment = {vertical:"middle", horizontal:"center", wrapText:true};
    b(c, MED);
  });
}

const KAT_ARGB: Record<string,string> = { "Sangat Baik":"FF10b981","Baik":"FF5E72E4","Cukup":"FFf59e0b","Kurang":"FFef4444" };
const HEAT: Record<string,string>     = { "Sangat Baik":"FFCCE8D4","Baik":"FFCDD5F5","Cukup":"FFFEF3C7","Kurang":"FFFECDD3" };
const STAGE_LABEL: Record<string,string> = { pra:"Pra Observasi", obs:"Observasi Kelas", pasca:"Pasca Supervisi" };

function pct(total: number, count: number) {
  if (count === 0) return null;
  return Number(((total / (count * 4)) * 100).toFixed(1));
}
function kat(v: number | null) {
  if (v === null) return null;
  return v >= 91 ? "Sangat Baik" : v >= 81 ? "Baik" : v >= 71 ? "Cukup" : "Kurang";
}

const LABEL_PRA  = Object.fromEntries(komponenPraObservasi.map(k => [k.kode, `${k.kode}. ${k.judul}`]));
const LABEL_OBS  = Object.fromEntries(komponenObservasi.map(k => [k.kode, `${k.kode}. ${k.judul}`]));
const LABEL_PASCA= Object.fromEntries(komponenPasca.map(k => [k.kode, `${k.kode} – ${k.judul}`]));

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({error:"Silakan login"},{status:401});
  if (session.user.role !== "ADMIN" && session.user.role !== "SUPERVISOR")
    return NextResponse.json({error:"Tidak diizinkan"},{status:403});

  const sp = req.nextUrl.searchParams;
  const settings = await getSettings();
  const ta       = sp.get("ta")       || settings.tahunAjaran;
  const semester = sp.get("semester") || settings.semester;
  const semLabel = semester === "GANJIL" ? "Gasal" : "Genap";
  const SEKOLAH  = "SMK NEGERI 1 KRAS KABUPATEN KEDIRI";

  // ── Data ──────────────────────────────────────────────────────────────
  const semuaGuru = await prisma.user.findMany({
    where: { role:"GURU", aktif:true }, orderBy: { nama:"asc" },
    select: { id:true, nama:true, mapel:true,
      siklusAsGuru: { where:{tahunAjaran:ta, semester:semester as "GANJIL"|"GENAP"}, orderBy:{createdAt:"desc"}, take:1,
        include: {
          praObservasi:   { include:{ indikator:{select:{komponen:true,nomorIndikator:true,skor:true}},
                                      konferensi:{select:{nomorPertanyaan:true,pertanyaan:true,jawaban:true}, orderBy:{nomorPertanyaan:"asc"}} } },
          observasiKelas: { include:{ indikator:{select:{komponen:true,nomorIndikator:true,dimensi:true,skor:true}} } },
          pascaSupervisi: { include:{ indikator:{select:{komponen:true,nomorIndikator:true,skor:true}},
                                      rtl:{select:{aspek:true,temuan:true,rencana:true,target:true,statusMonitoring:true}} } },
        },
      },
    },
  });

  // Hitung per guru
  type KompRow = {kode:string; label:string; nilai:number|null; kategori:string|null};
  type DimRow  = {dimensi:string; nilai:number|null};
  type GuruRow = {nama:string; mapel:string; kelas:string; nilaiPra:number|null; nilaiObs:number|null; nilaiPasca:number|null; nilaiAkhir:number|null; kategori:string|null; punya:boolean; praKomp:KompRow[]; obsKomp:KompRow[]; obsDimensi:DimRow[]; pascaKomp:KompRow[]; konferensi:{no:number;pertanyaan:string;jawaban:string|null}[]; rtl:{aspek:string;temuan:string;rencana:string;target:string|null;status:string}[]};

  const guruRows: GuruRow[] = semuaGuru.map(g => {
    const s = g.siklusAsGuru[0] ?? null;
    const grpKomp = (inds:{komponen:string;skor:number}[], lblMap:Record<string,string>) => {
      const acc: Record<string,{t:number;c:number}> = {};
      for (const i of inds) { if (!acc[i.komponen]) acc[i.komponen]={t:0,c:0}; acc[i.komponen].t+=i.skor; acc[i.komponen].c++; }
      return Object.entries(acc).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>({kode:k, label:lblMap[k]??k, nilai:pct(v.t,v.c), kategori:kat(pct(v.t,v.c))}));
    };
    const grpDim = (inds:{dimensi:string|null;skor:number}[]) => {
      const acc: Record<string,{t:number;c:number}> = {};
      for (const i of inds) { const d=i.dimensi??"Umum"; if (!acc[d]) acc[d]={t:0,c:0}; acc[d].t+=i.skor; acc[d].c++; }
      return Object.entries(acc).map(([d,v])=>({dimensi:d, nilai:pct(v.t,v.c)}));
    };
    const sumPct = (inds:{skor:number}[]) => inds.length ? pct(inds.reduce((a,i)=>a+i.skor,0), inds.length) : null;
    const nP = sumPct(s?.praObservasi?.indikator??[]);
    const nO = sumPct(s?.observasiKelas?.indikator??[]);
    const nQ = sumPct(s?.pascaSupervisi?.indikator??[]);
    const vs = [nP,nO,nQ].filter((v): v is number => v!==null);
    const nA = vs.length ? Number((vs.reduce((a,b)=>a+b,0)/vs.length).toFixed(1)) : null;
    return {
      nama:g.nama, mapel:s?.mapel??g.mapel??"-", kelas:s?.kelas??"-",
      nilaiPra:nP, nilaiObs:nO, nilaiPasca:nQ, nilaiAkhir:nA, kategori:kat(nA), punya:!!s,
      praKomp:  grpKomp(s?.praObservasi?.indikator??[], LABEL_PRA),
      obsKomp:  grpKomp(s?.observasiKelas?.indikator??[], LABEL_OBS),
      obsDimensi: grpDim(s?.observasiKelas?.indikator??[]),
      pascaKomp:grpKomp(s?.pascaSupervisi?.indikator??[], LABEL_PASCA),
      konferensi: (s?.praObservasi?.konferensi??[]).map(k=>({no:k.nomorPertanyaan, pertanyaan:k.pertanyaan, jawaban:k.jawaban})),
      rtl: (s?.pascaSupervisi?.rtl??[]).map(r=>({aspek:r.aspek,temuan:r.temuan,rencana:r.rencana,target:r.target,status:r.statusMonitoring})),
    };
  });

  // Agregat per komponen
  const makeAggregat = (field:"praKomp"|"obsKomp"|"pascaKomp") => {
    const acc: Record<string,{t:number;c:number;label:string}> = {};
    for (const g of guruRows) for (const k of g[field]) {
      if (!acc[k.kode]) acc[k.kode]={t:0,c:0,label:k.label};
      if (k.nilai!==null) { acc[k.kode].t+=k.nilai; acc[k.kode].c++; }
    }
    return Object.entries(acc).sort(([a],[b])=>a.localeCompare(b)).map(([kode,v])=>{
      const rata = v.c>0 ? Number((v.t/v.c).toFixed(1)) : null;
      return {kode, label:v.label, rata, kategori:kat(rata)};
    }).sort((a,b)=>(a.rata??999)-(b.rata??999));
  };
  const aggPra   = makeAggregat("praKomp");
  const aggObs   = makeAggregat("obsKomp");
  const aggPasca = makeAggregat("pascaKomp");

  // ── WORKBOOK ──────────────────────────────────────────────────────────
  const wb = new ExcelJS.Workbook();
  wb.creator = "Sistem Supervisi Guru"; wb.created = new Date();

  // ═══════════════════════════════════════════════════════════════════════
  // SHEET 1 — RINGKASAN PER GURU (nilai per tahap + komponen)
  // ═══════════════════════════════════════════════════════════════════════
  const ws1 = wb.addWorksheet("Ringkasan Per Guru", {pageSetup:{paperSize:9,orientation:"landscape",fitToPage:true,fitToWidth:1}});

  // Susun kolom dinamis (pra, obs, pasca per komponen)
  const praKodes   = aggPra.map(a=>a.kode);
  const obsKodes   = aggObs.map(a=>a.kode);
  const pascaKodes = aggPasca.map(a=>a.kode);
  const NC1 = 4 + praKodes.length + 1 + obsKodes.length + 1 + pascaKodes.length + 2;

  ws1.columns = [
    {key:"no",   width:4}, {key:"nama",  width:30}, {key:"mapel", width:18}, {key:"kelas", width:10},
    ...praKodes.map(k=>({key:`pra_${k}`, width:9})),   {key:"nilaipra",   width:10},
    ...obsKodes.map(k=>({key:`obs_${k}`, width:9})),   {key:"nilaiobs",   width:10},
    ...pascaKodes.map(k=>({key:`pasca_${k}`, width:9})),{key:"nilaiakhir", width:10}, {key:"kategori", width:14},
  ];

  let r = 1;
  // Judul
  ws1.mergeCells(r,1,r,NC1); const jc=ws1.getCell(r,1); jc.value="ANALISIS DETAIL SUPERVISI PEMBELAJARAN — "+SEKOLAH; jc.font={bold:true,size:12}; jc.alignment={horizontal:"center"}; ws1.getRow(r).height=22; r++;
  ws1.mergeCells(r,1,r,NC1); const jc2=ws1.getCell(r,1); jc2.value=`Tahun Pelajaran ${ta} · Semester ${semLabel}`; jc2.font={size:10,color:{argb:"FF555555"}}; jc2.alignment={horizontal:"center"}; ws1.getRow(r).height=18; r+=2;

  // Header grup
  let col=5;
  ws1.mergeCells(r,col,r,col+praKodes.length); ws1.getCell(r,col).value="PRA OBSERVASI (Telaah RPP/RPM)"; ws1.getCell(r,col).fill={type:"pattern",pattern:"solid",fgColor:{argb:"FFede9fe"}}; ws1.getCell(r,col).font={bold:true,size:9,color:{argb:"FF5b21b6"}}; ws1.getCell(r,col).alignment={horizontal:"center"};
  col += praKodes.length+1;
  ws1.mergeCells(r,col,r,col+obsKodes.length); ws1.getCell(r,col).value="OBSERVASI KELAS"; ws1.getCell(r,col).fill={type:"pattern",pattern:"solid",fgColor:{argb:"FFe0f2fe"}}; ws1.getCell(r,col).font={bold:true,size:9,color:{argb:"FF0369a1"}}; ws1.getCell(r,col).alignment={horizontal:"center"};
  col += obsKodes.length+1;
  ws1.mergeCells(r,col,r,col+pascaKodes.length+1); ws1.getCell(r,col).value="PASCA SUPERVISI"; ws1.getCell(r,col).fill={type:"pattern",pattern:"solid",fgColor:{argb:"FFccfbf1"}}; ws1.getCell(r,col).font={bold:true,size:9,color:{argb:"FF047857"}}; ws1.getCell(r,col).alignment={horizontal:"center"};
  ws1.getRow(r).height=20; r++;

  // Header detail
  const hdrVals = ["No.","Nama Guru","Mata Pelajaran","Kelas",
    ...praKodes, "Nilai Pra",
    ...obsKodes, "Nilai Obs",
    ...pascaKodes, "Nilai Akhir", "Kategori"];
  hdr(ws1, r, hdrVals, "FF374151");
  const hdrRow1 = r; r++;

  // Baris data guru
  guruRows.forEach((g, idx) => {
    const row = ws1.getRow(r);
    const vals: (string|number|null)[] = [idx+1, g.nama, g.mapel, g.kelas];
    for (const kode of praKodes) vals.push(g.praKomp.find(k=>k.kode===kode)?.nilai??null);
    vals.push(g.nilaiPra);
    for (const kode of obsKodes) vals.push(g.obsKomp.find(k=>k.kode===kode)?.nilai??null);
    vals.push(g.nilaiObs);
    for (const kode of pascaKodes) vals.push(g.pascaKomp.find(k=>k.kode===kode)?.nilai??null);
    vals.push(g.nilaiAkhir);
    vals.push(g.kategori??"");

    vals.forEach((v,ci) => {
      const cell = row.getCell(ci+1);
      cell.value = v as ExcelJS.CellValue;
      cell.font  = {size:9};
      cell.alignment = {vertical:"middle", horizontal:ci<4?"left":"center"};
      b(cell);
      // Warna nilai akhir & kategori
      const isNilaiAkhir = ci === vals.length-2;
      const isKat        = ci === vals.length-1;
      if (isNilaiAkhir && g.nilaiAkhir!==null) {
        const argb = KAT_ARGB[g.kategori??""]; if (argb) { cell.font={bold:true,size:9,color:{argb}}; cell.fill={type:"pattern",pattern:"solid",fgColor:{argb:argb+"22"}}; }
      }
      if (isKat && g.kategori) {
        const argb = KAT_ARGB[g.kategori]; if (argb) { cell.font={bold:true,size:9,color:{argb}}; cell.fill={type:"pattern",pattern:"solid",fgColor:{argb:HEAT[g.kategori]??"FFFFFF"}}; }
      }
      // Zebra
      if (!isNilaiAkhir && !isKat && idx%2===1 && cell.fill?.type !== "pattern") cell.fill={type:"pattern",pattern:"solid",fgColor:{argb:"FFF8F8F8"}};
    });
    row.height=16; r++;
  });

  // Baris rata-rata
  const avgRow = ws1.getRow(r);
  ws1.mergeCells(r,1,r,4); avgRow.getCell(1).value="RATA-RATA KELAS"; avgRow.getCell(1).font={bold:true,size:9}; avgRow.getCell(1).alignment={horizontal:"right"};
  let ci2=5;
  for (const a of aggPra)   { const c=avgRow.getCell(ci2++); c.value=a.rata??null; c.font={bold:true,size:9,color:{argb:KAT_ARGB[a.kategori??""]}};  c.fill={type:"pattern",pattern:"solid",fgColor:{argb:"FFE8EFFD"}}; b(c,MED); }
  ci2++; // skip nilai pra
  for (const a of aggObs)   { const c=avgRow.getCell(ci2++); c.value=a.rata??null; c.font={bold:true,size:9,color:{argb:KAT_ARGB[a.kategori??""]}};  c.fill={type:"pattern",pattern:"solid",fgColor:{argb:"FFE8EFFD"}}; b(c,MED); }
  ci2++;
  for (const a of aggPasca) { const c=avgRow.getCell(ci2++); c.value=a.rata??null; c.font={bold:true,size:9,color:{argb:KAT_ARGB[a.kategori??""]}};  c.fill={type:"pattern",pattern:"solid",fgColor:{argb:"FFE8EFFD"}}; b(c,MED); }
  for (let i=1;i<=NC1;i++) { avgRow.getCell(i).fill=avgRow.getCell(i).fill??{type:"pattern",pattern:"solid",fgColor:{argb:"FFE8EFFD"}}; b(avgRow.getCell(i),MED); }
  avgRow.height=18; r++;

  ws1.autoFilter={from:{row:hdrRow1,column:1},to:{row:hdrRow1,column:NC1}};
  ws1.views=[{state:"frozen",ySplit:hdrRow1,xSplit:4}];

  // ═══════════════════════════════════════════════════════════════════════
  // SHEET 2 — AGREGAT PER KOMPONEN (heatmap teks)
  // ═══════════════════════════════════════════════════════════════════════
  const ws2 = wb.addWorksheet("Agregat Komponen");
  ws2.columns = [{key:"stage",width:18},{key:"kode",width:8},{key:"label",width:52},{key:"rata",width:12},{key:"kat",width:16}];
  hdr(ws2, 1, ["Tahap","Kode","Komponen","Rata-rata","Kategori"]);
  let r2=2;
  for (const [stage, items] of [["pra",aggPra],["obs",aggObs],["pasca",aggPasca]] as [string, typeof aggPra][]) {
    for (const item of items) {
      const row = ws2.getRow(r2);
      row.getCell(1).value = STAGE_LABEL[stage];
      row.getCell(2).value = item.kode;
      row.getCell(3).value = item.label;
      row.getCell(4).value = item.rata??null;
      row.getCell(5).value = item.kategori??"";
      if (item.kategori) { const argb=KAT_ARGB[item.kategori]; if (argb) { row.getCell(4).font={bold:true,color:{argb}}; row.getCell(5).font={bold:true,color:{argb}}; row.getCell(5).fill={type:"pattern",pattern:"solid",fgColor:{argb:HEAT[item.kategori]??"FFFFFF"}}; } }
      for (let ci=1;ci<=5;ci++) { row.getCell(ci).font=row.getCell(ci).font||{size:9}; row.getCell(ci).alignment={vertical:"middle",horizontal:ci===3?"left":"center",wrapText:true}; b(row.getCell(ci)); }
      row.height=18; r2++;
    }
  }
  ws2.views=[{state:"frozen",ySplit:1}];

  // ═══════════════════════════════════════════════════════════════════════
  // SHEET 3 — AGREGAT PER DIMENSI
  // ═══════════════════════════════════════════════════════════════════════
  const ws3 = wb.addWorksheet("Agregat Dimensi");
  ws3.columns = [{key:"dim",width:18},{key:"rata",width:12},{key:"kat",width:16}];
  hdr(ws3,1,["Dimensi","Rata-rata Nilai","Kategori"]);
  const dimAcc: Record<string,{t:number;c:number}> = {};
  for (const g of guruRows) for (const d of g.obsDimensi) {
    if (!dimAcc[d.dimensi]) dimAcc[d.dimensi]={t:0,c:0};
    if (d.nilai!==null) { dimAcc[d.dimensi].t+=d.nilai; dimAcc[d.dimensi].c++; }
  }
  let r3=2;
  for (const [dim,v] of Object.entries(dimAcc).sort(([,a],[,bb])=>(a.c>0?a.t/a.c:999)-(bb.c>0?bb.t/bb.c:999))) {
    const rata = v.c>0 ? Number((v.t/v.c).toFixed(1)) : null;
    const k3 = kat(rata);
    const row = ws3.getRow(r3);
    row.getCell(1).value=dim; row.getCell(2).value=rata; row.getCell(3).value=k3??"";
    if (k3) { const argb=KAT_ARGB[k3]; if (argb) { row.getCell(2).font={bold:true,color:{argb}}; row.getCell(3).font={bold:true,color:{argb}}; row.getCell(3).fill={type:"pattern",pattern:"solid",fgColor:{argb:HEAT[k3]??"FFFFFF"}}; } }
    for (let ci=1;ci<=3;ci++) { row.getCell(ci).alignment={horizontal:"center",vertical:"middle"}; b(row.getCell(ci)); }
    row.getCell(1).alignment={horizontal:"left"}; row.height=18; r3++;
  }

  // ═══════════════════════════════════════════════════════════════════════
  // SHEET 4 — KONFERENSI PRA OBSERVASI
  // ═══════════════════════════════════════════════════════════════════════
  const ws4 = wb.addWorksheet("Konferensi Pra Obs");
  ws4.columns = [{key:"nama",width:28},{key:"mapel",width:18},{key:"no",width:5},{key:"tanya",width:65},{key:"jawab",width:65}];
  hdr(ws4,1,["Nama Guru","Mata Pelajaran","No.","Pertanyaan","Jawaban"]);
  let r4=2;
  for (const g of guruRows.filter(g=>g.punya && g.konferensi.length>0)) {
    for (const kf of g.konferensi) {
      const row=ws4.getRow(r4);
      row.getCell(1).value=g.nama; row.getCell(2).value=g.mapel; row.getCell(3).value=kf.no;
      row.getCell(4).value=kf.pertanyaan; row.getCell(5).value=kf.jawaban??"(belum dijawab)";
      for (let ci=1;ci<=5;ci++) { row.getCell(ci).font={size:9}; row.getCell(ci).alignment={vertical:"middle",wrapText:true}; b(row.getCell(ci)); }
      row.height=36; r4++;
    }
  }
  ws4.views=[{state:"frozen",ySplit:1}];

  // ═══════════════════════════════════════════════════════════════════════
  // SHEET 5 — RTL (Rencana Tindak Lanjut)
  // ═══════════════════════════════════════════════════════════════════════
  const ws5 = wb.addWorksheet("Rencana Tindak Lanjut");
  ws5.columns = [{key:"nama",width:28},{key:"mapel",width:16},{key:"aspek",width:24},{key:"temuan",width:45},{key:"rencana",width:45},{key:"target",width:20},{key:"status",width:14}];
  hdr(ws5,1,["Nama Guru","Mapel","Aspek","Temuan","Rencana Tindak Lanjut","Target","Status"]);
  let r5=2;
  for (const g of guruRows.filter(g=>g.punya && g.rtl.length>0)) {
    for (const rtl of g.rtl) {
      const row=ws5.getRow(r5);
      row.getCell(1).value=g.nama; row.getCell(2).value=g.mapel; row.getCell(3).value=rtl.aspek;
      row.getCell(4).value=rtl.temuan; row.getCell(5).value=rtl.rencana; row.getCell(6).value=rtl.target??"";
      row.getCell(7).value=rtl.status;
      const statusColor = rtl.status==="SELESAI"?"FF10b981" : rtl.status==="PROSES"?"FF5E72E4" : "FF9ca3af";
      row.getCell(7).font={bold:true,size:9,color:{argb:statusColor}};
      for (let ci=1;ci<=7;ci++) { row.getCell(ci).font=row.getCell(ci).font||{size:9}; row.getCell(ci).alignment={vertical:"middle",wrapText:true}; b(row.getCell(ci)); }
      row.height=36; r5++;
    }
  }
  ws5.views=[{state:"frozen",ySplit:1}];

  // ── Output ────────────────────────────────────────────────────────────
  const semSlug   = semester==="GANJIL"?"gasal":"genap";
  const fileName  = `analisis-detail-supervisi-${ta.replace("/","-")}-${semSlug}.xlsx`;
  const buf       = await wb.xlsx.writeBuffer();
  return new NextResponse(buf as ArrayBuffer, {status:200, headers:{
    "Content-Type":"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "Content-Disposition":`attachment; filename="${fileName}"`,
  }});
}
