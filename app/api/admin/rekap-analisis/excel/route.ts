import { NextRequest, NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

function skorRata(indikator: { skor: number }[]): number | null {
  if (!indikator || indikator.length === 0) return null;
  const total = indikator.reduce((a, i) => a + i.skor, 0);
  return Number(((total / (indikator.length * 4)) * 100).toFixed(1));
}

function getKategori(nilai: number | null): string | null {
  if (nilai === null) return null;
  if (nilai >= 91) return "Sangat Baik";
  if (nilai >= 81) return "Baik";
  if (nilai >= 71) return "Cukup";
  return "Kurang";
}

type BorderStyle = Partial<ExcelJS.Borders>;

const THIN: BorderStyle = {
  top:    { style: "thin",   color: { argb: "FFCCCCCC" } },
  left:   { style: "thin",   color: { argb: "FFCCCCCC" } },
  bottom: { style: "thin",   color: { argb: "FFCCCCCC" } },
  right:  { style: "thin",   color: { argb: "FFCCCCCC" } },
};
const MED: BorderStyle = {
  top:    { style: "medium", color: { argb: "FF444444" } },
  left:   { style: "medium", color: { argb: "FF444444" } },
  bottom: { style: "medium", color: { argb: "FF444444" } },
  right:  { style: "medium", color: { argb: "FF444444" } },
};

function b(cell: ExcelJS.Cell, style: BorderStyle = THIN) {
  cell.border = style as ExcelJS.Borders;
}

function hdr(ws: ExcelJS.Worksheet, rowNum: number, values: string[], bg = "FF1E3A5F") {
  const row = ws.getRow(rowNum);
  row.height = 32;
  values.forEach((v, i) => {
    const cell = row.getCell(i + 1);
    cell.value = v;
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: bg } };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    b(cell, MED);
  });
}

const KAT_ARGB: Record<string, string> = {
  "Sangat Baik": "FF2DCE89",
  "Baik":        "FF5E72E4",
  "Cukup":       "FFFB6340",
  "Kurang":      "FFF5365C",
};

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Silakan login" }, { status: 401 });
  if (session.user.role !== "ADMIN" && session.user.role !== "SUPERVISOR") {
    return NextResponse.json({ error: "Tidak diizinkan" }, { status: 403 });
  }

  const sp = req.nextUrl.searchParams;
  const settings = await getSettings();
  const ta       = sp.get("ta")       || settings.tahunAjaran;
  const semester = sp.get("semester") || settings.semester;
  const semLabel = semester === "GANJIL" ? "Gasal" : "Genap";

  // ── Ambil SEMUA guru aktif + siklus untuk TA/semester ini ──────────────
  const semuaGuru = await prisma.user.findMany({
    where: { role: "GURU", aktif: true },
    orderBy: { nama: "asc" },
    select: {
      id: true,
      nama: true,
      mapel: true,
      nip: true,
      siklusAsGuru: {
        where: { tahunAjaran: ta, semester: semester as "GANJIL" | "GENAP" },
        orderBy: { createdAt: "desc" },
        take: 1,
        include: {
          praObservasi:   { include: { indikator: { select: { skor: true } } } },
          observasiKelas: { include: { indikator: { select: { skor: true } } } },
          pascaSupervisi: { include: { indikator: { select: { skor: true } } } },
        },
      },
    },
  });

  const rekap = semuaGuru.map((g, idx) => {
    const s    = g.siklusAsGuru[0] ?? null;
    const pra  = s?.praObservasi   ? skorRata(s.praObservasi.indikator)   : null;
    const obs  = s?.observasiKelas ? skorRata(s.observasiKelas.indikator) : null;
    const pasca= s?.pascaSupervisi ? skorRata(s.pascaSupervisi.indikator) : null;
    const vals = [pra, obs, pasca].filter((v): v is number => v !== null);
    const nilaiAkhir = vals.length > 0 ? Number((vals.reduce((a, x) => a + x, 0) / vals.length).toFixed(1)) : null;
    return {
      no: idx + 1,
      nama: g.nama,
      mapel: s?.mapel ?? g.mapel ?? "",
      kelas: s?.kelas ?? "",
      pra,
      observasi: obs,
      pasca,
      nilaiAkhir,
      kategori: getKategori(nilaiAkhir),
    };
  });

  // ── Statistik ───────────────────────────────────────────────────────────
  const pArr = rekap.map(r => r.pra).filter((v): v is number => v !== null);
  const oArr = rekap.map(r => r.observasi).filter((v): v is number => v !== null);
  const qArr = rekap.map(r => r.pasca).filter((v): v is number => v !== null);
  const nArr = rekap.map(r => r.nilaiAkhir).filter((v): v is number => v !== null);

  const stat = (arr: number[]) => {
    if (arr.length === 0) return null;
    const rata = arr.reduce((a, x) => a + x, 0) / arr.length;
    return { maks: Math.max(...arr), min: Math.min(...arr), rata: Number(rata.toFixed(1)), kategori: getKategori(rata)! };
  };
  const ks = { pra: stat(pArr), obs: stat(oArr), pasca: stat(qArr), all: stat(nArr) };

  const dist = ["Sangat Baik", "Baik", "Cukup", "Kurang"].map(kat => ({
    kat,
    jml: rekap.filter(r => r.kategori === kat).length,
    pct: nArr.length > 0 ? Number(((rekap.filter(r => r.kategori === kat).length / nArr.length) * 100).toFixed(1)) : 0,
  }));

  const NAMA_SEKOLAH = "SMK NEGERI 1 KRAS KABUPATEN KEDIRI";

  // ════════════════════════════════════════════════════════════════════════
  // WORKBOOK
  // ════════════════════════════════════════════════════════════════════════
  const wb = new ExcelJS.Workbook();
  wb.creator = "Sistem Supervisi Guru";
  wb.created = new Date();

  // ─── SHEET 1: REKAP LENGKAP ────────────────────────────────────────────
  const ws = wb.addWorksheet("Rekap Analisis", {
    pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });
  ws.columns = [
    { key: "no",     width: 5  },
    { key: "nama",   width: 32 },
    { key: "mapel",  width: 22 },
    { key: "kelas",  width: 12 },
    { key: "pra",    width: 14 },
    { key: "obs",    width: 14 },
    { key: "pasca",  width: 14 },
    { key: "nilai",  width: 13 },
    { key: "kat",    width: 15 },
  ];
  const NC = 9; // jumlah kolom

  let r = 1;

  // ── Judul ──────────────────────────────────────────────────────────────
  const addTitle = (text: string, size: number, bold: boolean) => {
    ws.mergeCells(r, 1, r, NC);
    const cell = ws.getCell(r, 1);
    cell.value = text;
    cell.font = { bold, size, color: { argb: "FF000000" } };
    cell.alignment = { horizontal: "center", vertical: "middle" };
    ws.getRow(r).height = size + 10;
    r++;
  };

  addTitle("REKAP ANALISIS HASIL SUPERVISI PEMBELAJARAN", 14, true);
  addTitle(NAMA_SEKOLAH, 12, true);
  addTitle(`TAHUN PELAJARAN ${ta}`, 12, true);
  r++;

  // ── A. Identitas ───────────────────────────────────────────────────────
  ws.mergeCells(r, 1, r, NC);
  const aHead = ws.getCell(r, 1);
  aHead.value = "A.  IDENTITAS SUPERVISI";
  aHead.font = { bold: true, size: 11 };
  ws.getRow(r).height = 20;
  r++;

  const ident: [string, string][] = [
    ["1.  Semester",          semLabel],
    ["2.  Tahun Pelajaran",   ta],
    ["3.  Periode Supervisi", ".............................................."],
    ["4.  Penanggung Jawab",  "Kepala Sekolah"],
  ];
  for (const [lbl, val] of ident) {
    ws.mergeCells(r, 1, r, 2);
    ws.getCell(r, 1).value = lbl;
    ws.getCell(r, 1).font = { size: 10 };
    ws.getCell(r, 1).alignment = { indent: 2 };
    ws.mergeCells(r, 3, r, NC);
    ws.getCell(r, 3).value = ": " + val;
    ws.getCell(r, 3).font = { size: 10 };
    ws.getRow(r).height = 18;
    r++;
  }
  r++;

  // ── B. Rekapitulasi ────────────────────────────────────────────────────
  ws.mergeCells(r, 1, r, NC);
  const bHead = ws.getCell(r, 1);
  bHead.value = "B.  REKAPITULASI HASIL SUPERVISI SELURUH GURU";
  bHead.font = { bold: true, size: 11 };
  ws.getRow(r).height = 20;
  r++;

  hdr(ws, r, ["No.", "Nama Guru", "Mata Pelajaran", "Kelas/ Fase", "Pra Observasi", "Observasi Kelas", "Pasca Observasi", "Nilai Akhir", "Kategori"]);
  const hdrRow = r;
  r++;

  for (const row of rekap) {
    const dataRow = ws.getRow(r);
    const vals = [
      row.no, row.nama, row.mapel, row.kelas,
      row.pra !== null ? row.pra : "",
      row.observasi !== null ? row.observasi : "",
      row.pasca !== null ? row.pasca : "",
      row.nilaiAkhir !== null ? row.nilaiAkhir : "",
      row.kategori ?? "",
    ];
    vals.forEach((v, i) => {
      const cell = dataRow.getCell(i + 1);
      cell.value = v as ExcelJS.CellValue;
      cell.font = { size: 10 };
      cell.alignment = { vertical: "middle", horizontal: i <= 1 ? "left" : "center" };
      b(cell);
      if (i === 8 && row.kategori) {
        const argb = KAT_ARGB[row.kategori];
        if (argb) { cell.font = { bold: true, size: 10, color: { argb } }; }
      }
      if (i === 7 && row.nilaiAkhir !== null) cell.font = { bold: true, size: 10 };
    });
    // zebra stripe
    if (r % 2 === 0) {
      for (let c = 1; c <= NC; c++) {
        dataRow.getCell(c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF5F5F5" } };
      }
    }
    dataRow.height = 18;
    r++;
  }

  // baris rata-rata
  if (nArr.length > 0) {
    const avg = ws.getRow(r);
    ws.mergeCells(r, 1, r, 4);
    avg.getCell(1).value = "Rata-rata Keseluruhan";
    avg.getCell(1).font = { bold: true, size: 10, color: { argb: "FF1E3A5F" } };
    avg.getCell(1).alignment = { horizontal: "right", vertical: "middle" };
    [
      ks.pra?.rata   ?? "", ks.obs?.rata ?? "",
      ks.pasca?.rata ?? "", ks.all?.rata ?? "",
      ks.all?.kategori ?? "",
    ].forEach((v, i) => {
      const cell = avg.getCell(5 + i);
      cell.value = v as ExcelJS.CellValue;
      cell.font = { bold: true, size: 10, color: { argb: "FF1E3A5F" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE8EFFD" } };
      cell.alignment = { horizontal: "center", vertical: "middle" };
      b(cell, MED);
    });
    for (let c = 1; c <= 4; c++) {
      avg.getCell(c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE8EFFD" } };
      b(avg.getCell(c), MED);
    }
    avg.height = 20;
    r++;
  }

  ws.autoFilter = { from: { row: hdrRow, column: 1 }, to: { row: hdrRow, column: NC } };
  ws.views = [{ state: "frozen", ySplit: hdrRow }];
  r++;

  // ── C. Kriteria ────────────────────────────────────────────────────────
  ws.mergeCells(r, 1, r, NC);
  ws.getCell(r, 1).value = "C.  KRITERIA HASIL SUPERVISI";
  ws.getCell(r, 1).font = { bold: true, size: 11 };
  ws.getRow(r).height = 20;
  r++;

  hdr(ws, r, ["Rentang Nilai", "Kategori", "Rekomendasi"], "FF374151");
  ws.mergeCells(r, 3, r, NC);
  r++;

  const kriteria: [string, string, string][] = [
    ["91–100", "Sangat Baik", "Apresiasi dan pengimbasan praktik baik"],
    ["81–90",  "Baik",        "Penguatan dan pengembangan kompetensi"],
    ["71–80",  "Cukup",       "Pendampingan pada aspek yang belum optimal"],
    ["≤70",    "Kurang",      "Pembinaan dan supervisi lanjutan (coaching dan mentoring)"],
  ];
  for (const [ren, kat, rek] of kriteria) {
    const row = ws.getRow(r);
    row.getCell(1).value = ren; row.getCell(1).alignment = { horizontal: "center" };
    row.getCell(2).value = kat;
    const argb = KAT_ARGB[kat];
    if (argb) { row.getCell(2).font = { bold: true, color: { argb } }; }
    ws.mergeCells(r, 3, r, NC);
    row.getCell(3).value = rek; row.getCell(3).font = { size: 10 };
    for (let c = 1; c <= NC; c++) b(row.getCell(c));
    row.height = 18;
    r++;
  }
  r++;

  // ── D. Capaian per Komponen ────────────────────────────────────────────
  ws.mergeCells(r, 1, r, NC);
  ws.getCell(r, 1).value = "D.  REKAPITULASI CAPAIAN PER KOMPONEN";
  ws.getCell(r, 1).font = { bold: true, size: 11 };
  ws.getRow(r).height = 20;
  r++;

  hdr(ws, r, ["No.", "Komponen Supervisi", "Skor Maks", "Skor Min", "Rata-rata", "Kategori"], "FF374151");
  ws.mergeCells(r, 6, r, NC);
  r++;

  const komps: [string, typeof ks.pra][] = [
    ["Pra Observasi",  ks.pra],
    ["Observasi Kelas",ks.obs],
    ["Pasca Supervisi",ks.pasca],
  ];
  komps.forEach(([lbl, s], i) => {
    const row = ws.getRow(r);
    row.getCell(1).value = i + 1;
    row.getCell(2).value = lbl;
    row.getCell(3).value = s ? s.maks : "-";
    row.getCell(4).value = s ? s.min  : "-";
    row.getCell(5).value = s ? s.rata : "-";
    ws.mergeCells(r, 6, r, NC);
    row.getCell(6).value = s ? s.kategori : "-";
    if (s?.kategori) { const a = KAT_ARGB[s.kategori]; if (a) row.getCell(6).font = { bold: true, color: { argb: a } }; }
    for (let c = 1; c <= NC; c++) { row.getCell(c).alignment = { horizontal: c <= 2 ? "left" : "center", vertical: "middle" }; b(row.getCell(c)); }
    row.height = 18;
    r++;
  });
  {
    const row = ws.getRow(r);
    ws.mergeCells(r, 1, r, 2);
    row.getCell(1).value = "Rata-rata Keseluruhan"; row.getCell(1).font = { bold: true, size: 10 }; row.getCell(1).alignment = { horizontal: "right" };
    row.getCell(3).value = ks.all ? ks.all.maks : "-";
    row.getCell(4).value = ks.all ? ks.all.min  : "-";
    row.getCell(5).value = ks.all ? ks.all.rata : "-";
    ws.mergeCells(r, 6, r, NC);
    row.getCell(6).value = ks.all ? ks.all.kategori : "-";
    if (ks.all?.kategori) { const a = KAT_ARGB[ks.all.kategori]; if (a) row.getCell(6).font = { bold: true, color: { argb: a } }; }
    for (let c = 1; c <= NC; c++) { row.getCell(c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE8EFFD" } }; b(row.getCell(c), MED); row.getCell(c).alignment = { horizontal: "center", vertical: "middle" }; }
    row.height = 20; r++;
  }
  r++;

  // ── E. Distribusi Kategori ─────────────────────────────────────────────
  ws.mergeCells(r, 1, r, NC);
  ws.getCell(r, 1).value = "E.  REKAPITULASI KATEGORI HASIL SUPERVISI";
  ws.getCell(r, 1).font = { bold: true, size: 11 };
  ws.getRow(r).height = 20;
  r++;

  hdr(ws, r, ["No.", "Kategori", "Jumlah Guru", "Persentase"], "FF374151");
  ws.mergeCells(r, 4, r, NC);
  r++;

  dist.forEach((d, i) => {
    const row = ws.getRow(r);
    row.getCell(1).value = i + 1;
    row.getCell(2).value = d.kat;
    row.getCell(3).value = d.jml;
    ws.mergeCells(r, 4, r, NC);
    row.getCell(4).value = `${d.pct.toFixed(1)}%`;
    const argb = KAT_ARGB[d.kat];
    if (argb) row.getCell(2).font = { bold: true, color: { argb } };
    for (let c = 1; c <= NC; c++) { row.getCell(c).alignment = { horizontal: c <= 2 ? "left" : "center", vertical: "middle" }; b(row.getCell(c)); }
    row.height = 18; r++;
  });
  {
    const row = ws.getRow(r);
    ws.mergeCells(r, 1, r, 2); row.getCell(1).value = "Jumlah"; row.getCell(1).font = { bold: true }; row.getCell(1).alignment = { horizontal: "right" };
    row.getCell(3).value = dist.reduce((a, d) => a + d.jml, 0); row.getCell(3).font = { bold: true };
    ws.mergeCells(r, 4, r, NC); row.getCell(4).value = "100%"; row.getCell(4).font = { bold: true };
    for (let c = 1; c <= NC; c++) { row.getCell(c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE8EFFD" } }; b(row.getCell(c), MED); row.getCell(c).alignment = { horizontal: "center", vertical: "middle" }; }
    row.height = 20; r++;
  }
  r++;

  // ── Keterangan ─────────────────────────────────────────────────────────
  ws.mergeCells(r, 1, r, NC);
  ws.getCell(r, 1).value = "Keterangan: Nilai Akhir = (Pra Observasi + Observasi Kelas + Pasca Observasi) ÷ 3  |  Skor maksimal masing-masing komponen: 100";
  ws.getCell(r, 1).font = { italic: true, size: 9, color: { argb: "FF888888" } };
  r += 2;

  // ── Pengesahan ─────────────────────────────────────────────────────────
  ws.mergeCells(r, 1, r, NC);
  ws.getCell(r, 1).value = `Kras, ...................................... ${new Date().getFullYear()}`;
  ws.getCell(r, 1).font = { size: 10 };
  r += 2;
  ws.mergeCells(r, 1, r, 3); ws.getCell(r, 1).value = "Mengetahui, Kepala Sekolah"; ws.getCell(r, 1).font = { size: 10 }; ws.getCell(r, 1).alignment = { horizontal: "center" };
  ws.mergeCells(r, 7, r, NC); ws.getCell(r, 7).value = "Koordinator/Tim Supervisi"; ws.getCell(r, 7).font = { size: 10 }; ws.getCell(r, 7).alignment = { horizontal: "center" };
  r += 5;
  ws.mergeCells(r, 1, r, 3); ws.getCell(r, 1).value = "Jatmiko, M.Pd."; ws.getCell(r, 1).font = { bold: true, size: 10 }; ws.getCell(r, 1).alignment = { horizontal: "center" };
  ws.mergeCells(r, 7, r, NC); ws.getCell(r, 7).value = "........................................"; ws.getCell(r, 7).font = { size: 10 }; ws.getCell(r, 7).alignment = { horizontal: "center" };
  r++;
  ws.mergeCells(r, 1, r, 3); ws.getCell(r, 1).value = "NIP. ................................"; ws.getCell(r, 1).font = { size: 9, color: { argb: "FF666666" } }; ws.getCell(r, 1).alignment = { horizontal: "center" };
  ws.mergeCells(r, 7, r, NC); ws.getCell(r, 7).value = "NIP. ................................"; ws.getCell(r, 7).font = { size: 9, color: { argb: "FF666666" } }; ws.getCell(r, 7).alignment = { horizontal: "center" };

  // ─── SHEET 2: DATA NILAI (clean, sortable) ─────────────────────────────
  const ws2 = wb.addWorksheet("Data Nilai Guru", {
    pageSetup: { paperSize: 9, orientation: "landscape" },
  });
  ws2.columns = [
    { header: "No.",              key: "no",    width: 5  },
    { header: "Nama Guru",        key: "nama",  width: 32 },
    { header: "Mata Pelajaran",   key: "mapel", width: 22 },
    { header: "Kelas/Fase",       key: "kelas", width: 12 },
    { header: "Pra Observasi",    key: "pra",   width: 14 },
    { header: "Observasi Kelas",  key: "obs",   width: 14 },
    { header: "Pasca Observasi",  key: "pasca", width: 14 },
    { header: "Nilai Akhir",      key: "nilai", width: 13 },
    { header: "Kategori",         key: "kat",   width: 15 },
  ];
  const h2 = ws2.getRow(1);
  h2.height = 28;
  ws2.columns.forEach((_, i) => {
    const cell = h2.getCell(i + 1);
    cell.font = { bold: true, size: 10, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A5F" } };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    b(cell, MED);
  });
  ws2.views = [{ state: "frozen", ySplit: 1 }];
  ws2.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: 9 } };

  rekap.forEach((row) => {
    const added = ws2.addRow({
      no: row.no, nama: row.nama, mapel: row.mapel, kelas: row.kelas,
      pra:   row.pra   !== null ? row.pra   : "",
      obs:   row.observasi !== null ? row.observasi : "",
      pasca: row.pasca !== null ? row.pasca : "",
      nilai: row.nilaiAkhir !== null ? row.nilaiAkhir : "",
      kat:   row.kategori ?? "",
    });
    added.height = 18;
    added.eachCell((cell, ci) => {
      cell.font = { size: 10 };
      cell.alignment = { vertical: "middle", horizontal: ci <= 2 ? "left" : "center" };
      b(cell);
      if (ci === 9 && row.kategori) {
        const argb = KAT_ARGB[row.kategori];
        if (argb) cell.font = { bold: true, size: 10, color: { argb } };
      }
      if (ci === 8 && row.nilaiAkhir !== null) cell.font = { bold: true, size: 10 };
      if (added.number % 2 === 0) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF5F5F5" } };
    });
  });

  // ════════════════════════════════════════════════════════════════════════
  const semSlug   = semester === "GANJIL" ? "gasal" : "genap";
  const fileName  = `rekap-analisis-supervisi-${ta.replace("/", "-")}-${semSlug}.xlsx`;
  const buf       = await wb.xlsx.writeBuffer();

  return new NextResponse(buf as ArrayBuffer, {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${fileName}"`,
    },
  });
}
