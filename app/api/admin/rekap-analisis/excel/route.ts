import { NextRequest, NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

const KATEGORI_COLOR: Record<string, string> = {
  "Sangat Baik": "FF2DCE89",
  "Baik": "FF5E72E4",
  "Cukup": "FFFB6340",
  "Kurang": "FFF5365C",
};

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

function stat(arr: number[]) {
  if (arr.length === 0) return null;
  const rata = arr.reduce((a, b) => a + b, 0) / arr.length;
  return {
    maks: Math.max(...arr),
    min: Math.min(...arr),
    rata: Number(rata.toFixed(1)),
    kategori: getKategori(rata)!,
  };
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function cellStyle(ws: ExcelJS.Worksheet, row: number, col: number, opts: Partial<ExcelJS.Style>) {
  const cell = ws.getCell(row, col);
  if (opts.font) cell.font = { ...cell.font, ...opts.font };
  if (opts.fill) cell.fill = opts.fill;
  if (opts.alignment) cell.alignment = opts.alignment;
  if (opts.border) cell.border = opts.border;
}

const THIN_BORDER: ExcelJS.Borders = {
  top: { style: "thin", color: { argb: "FFCCCCCC" } },
  left: { style: "thin", color: { argb: "FFCCCCCC" } },
  bottom: { style: "thin", color: { argb: "FFCCCCCC" } },
  right: { style: "thin", color: { argb: "FFCCCCCC" } },
};

const MED_BORDER: ExcelJS.Borders = {
  top: { style: "medium", color: { argb: "FF444444" } },
  left: { style: "medium", color: { argb: "FF444444" } },
  bottom: { style: "medium", color: { argb: "FF444444" } },
  right: { style: "medium", color: { argb: "FF444444" } },
};

function applyBorder(cell: ExcelJS.Cell, border = THIN_BORDER) {
  cell.border = border;
}

function headerRow(ws: ExcelJS.Worksheet, rowNum: number, values: string[], bgArgb = "FF1E3A5F") {
  const row = ws.getRow(rowNum);
  values.forEach((v, i) => {
    const cell = row.getCell(i + 1);
    cell.value = v;
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: bgArgb } };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    applyBorder(cell, MED_BORDER);
  });
  row.height = 32;
}

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Silakan login" }, { status: 401 });
  if (session.user.role !== "ADMIN" && session.user.role !== "SUPERVISOR") {
    return NextResponse.json({ error: "Tidak diizinkan" }, { status: 403 });
  }

  const sp = req.nextUrl.searchParams;
  const settings = await getSettings();
  const ta = sp.get("ta") || settings.tahunAjaran;
  const semester = sp.get("semester") || settings.semester;
  const semLabel = semester === "GANJIL" ? "Gasal" : "Genap";

  // ── Ambil data siklus ──────────────────────────────────────────────────────
  const siklus = await prisma.siklus.findMany({
    where: { tahunAjaran: ta, semester: semester as "GANJIL" | "GENAP" },
    orderBy: { createdAt: "desc" },
    include: {
      guru: { select: { nama: true, mapel: true } },
      praObservasi: { include: { indikator: { select: { skor: true } } } },
      observasiKelas: { include: { indikator: { select: { skor: true } } } },
      pascaSupervisi: { include: { indikator: { select: { skor: true } } } },
    },
  });

  // Deduplicat per guru
  const latestPerGuru = new Map<string, typeof siklus[0]>();
  for (const s of siklus) {
    const key = `${s.guruId}-${s.tahunAjaran}-${s.semester}`;
    if (!latestPerGuru.has(key)) latestPerGuru.set(key, s);
  }
  const siklusFiltered = Array.from(latestPerGuru.values());

  const rekap = siklusFiltered.map((s, idx) => {
    const pra = s.praObservasi ? skorRata(s.praObservasi.indikator) : null;
    const obs = s.observasiKelas ? skorRata(s.observasiKelas.indikator) : null;
    const pasca = s.pascaSupervisi ? skorRata(s.pascaSupervisi.indikator) : null;
    const tahapAda = [pra, obs, pasca].filter((v): v is number => v !== null);
    const nilaiAkhir = tahapAda.length > 0
      ? Number((tahapAda.reduce((a, b) => a + b, 0) / tahapAda.length).toFixed(1))
      : null;
    return {
      no: idx + 1,
      nama: s.guru.nama,
      mapel: s.mapel ?? s.guru.mapel ?? "-",
      kelas: s.kelas ?? "-",
      pra,
      observasi: obs,
      pasca,
      nilaiAkhir,
      kategori: getKategori(nilaiAkhir),
      status: s.status,
    };
  });

  const praArr = rekap.map((r) => r.pra).filter((v): v is number => v !== null);
  const obsArr = rekap.map((r) => r.observasi).filter((v): v is number => v !== null);
  const pascaArr = rekap.map((r) => r.pasca).filter((v): v is number => v !== null);
  const nilaiArr = rekap.map((r) => r.nilaiAkhir).filter((v): v is number => v !== null);
  const ks = {
    pra: stat(praArr),
    observasi: stat(obsArr),
    pasca: stat(pascaArr),
    keseluruhan: stat(nilaiArr),
  };
  const distribusi = ["Sangat Baik", "Baik", "Cukup", "Kurang"].map((kat) => ({
    kategori: kat,
    jumlah: rekap.filter((r) => r.kategori === kat).length,
    persen: nilaiArr.length > 0
      ? Number(((rekap.filter((r) => r.kategori === kat).length / nilaiArr.length) * 100).toFixed(1))
      : 0,
  }));

  const NAMA_SEKOLAH = "SMK NEGERI 1 KRAS KABUPATEN KEDIRI";

  // ══════════════════════════════════════════════════════════════════════
  // WORKBOOK
  // ══════════════════════════════════════════════════════════════════════
  const wb = new ExcelJS.Workbook();
  wb.creator = "Sistem Supervisi Guru";
  wb.created = new Date();

  // ─── SHEET 1 : REKAP UTAMA ────────────────────────────────────────────
  const ws = wb.addWorksheet("Rekap Analisis", { pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
  ws.columns = [
    { key: "no",        width: 5 },
    { key: "nama",      width: 30 },
    { key: "mapel",     width: 20 },
    { key: "kelas",     width: 12 },
    { key: "pra",       width: 14 },
    { key: "observasi", width: 14 },
    { key: "pasca",     width: 14 },
    { key: "nilaiAkhir",width: 13 },
    { key: "kategori",  width: 15 },
    { key: "status",    width: 12 },
  ];

  let row = 1;

  // ── Judul ──
  ws.mergeCells(row, 1, row, 10);
  const judulCell = ws.getCell(row, 1);
  judulCell.value = "REKAP ANALISIS HASIL SUPERVISI PEMBELAJARAN";
  judulCell.font = { bold: true, size: 14, color: { argb: "FF1E3A5F" } };
  judulCell.alignment = { horizontal: "center", vertical: "middle" };
  ws.getRow(row).height = 28;
  row++;

  ws.mergeCells(row, 1, row, 10);
  const namaCell = ws.getCell(row, 1);
  namaCell.value = NAMA_SEKOLAH;
  namaCell.font = { bold: true, size: 12, color: { argb: "FF1E3A5F" } };
  namaCell.alignment = { horizontal: "center", vertical: "middle" };
  ws.getRow(row).height = 22;
  row++;

  ws.mergeCells(row, 1, row, 10);
  const taCell = ws.getCell(row, 1);
  taCell.value = `TAHUN PELAJARAN ${ta} — SEMESTER ${semLabel.toUpperCase()}`;
  taCell.font = { size: 11, color: { argb: "FF555555" } };
  taCell.alignment = { horizontal: "center", vertical: "middle" };
  ws.getRow(row).height = 20;
  row += 2;

  // ── A. Identitas ──
  ws.mergeCells(row, 1, row, 10);
  const idA = ws.getCell(row, 1);
  idA.value = "A. IDENTITAS SUPERVISI";
  idA.font = { bold: true, size: 10, color: { argb: "FFFFFFFF" } };
  idA.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A5F" } };
  idA.alignment = { vertical: "middle" };
  ws.getRow(row).height = 22;
  row++;

  const identitas = [
    ["1. Semester", semLabel],
    ["2. Tahun Pelajaran", ta],
    ["3. Periode Supervisi", `Semester ${semLabel} ${ta}`],
    ["4. Penanggung Jawab", "Kepala Sekolah"],
  ];
  for (const [lbl, val] of identitas) {
    ws.mergeCells(row, 1, row, 2);
    ws.getCell(row, 1).value = lbl;
    ws.getCell(row, 1).font = { size: 10 };
    ws.mergeCells(row, 3, row, 10);
    ws.getCell(row, 3).value = ": " + val;
    ws.getCell(row, 3).font = { bold: true, size: 10 };
    row++;
  }
  row++;

  // ── B. Rekapitulasi ──
  ws.mergeCells(row, 1, row, 10);
  const idB = ws.getCell(row, 1);
  idB.value = "B. REKAPITULASI HASIL SUPERVISI SELURUH GURU";
  idB.font = { bold: true, size: 10, color: { argb: "FFFFFFFF" } };
  idB.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A5F" } };
  idB.alignment = { vertical: "middle" };
  ws.getRow(row).height = 22;
  row++;

  headerRow(ws, row, ["No.", "Nama Guru", "Mata Pelajaran", "Kelas/Fase", "Pra Observasi", "Observasi Kelas", "Pasca Observasi", "Nilai Akhir", "Kategori", "Status"]);
  const headerRowNum = row;
  row++;

  for (const r of rekap) {
    const dataRow = ws.getRow(row);
    const vals = [r.no, r.nama, r.mapel, r.kelas,
      r.pra !== null ? r.pra : "-",
      r.observasi !== null ? r.observasi : "-",
      r.pasca !== null ? r.pasca : "-",
      r.nilaiAkhir !== null ? r.nilaiAkhir : "-",
      r.kategori ?? "-",
      r.status === "SELESAI" ? "Selesai" : "Berjalan",
    ];
    vals.forEach((v, i) => {
      const cell = dataRow.getCell(i + 1);
      cell.value = v;
      cell.font = { size: 10 };
      cell.alignment = { vertical: "middle", horizontal: i <= 1 ? "left" : "center", wrapText: true };
      applyBorder(cell);
      // warna kategori
      if (i === 8 && r.kategori) {
        const argb = KATEGORI_COLOR[r.kategori];
        if (argb) {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: argb + "30" } };
          cell.font = { bold: true, size: 10, color: { argb } };
        }
      }
      if (i === 7 && r.nilaiAkhir !== null) {
        cell.font = { bold: true, size: 11 };
      }
    });
    dataRow.height = 18;
    row++;
  }

  // Baris rata-rata
  if (rekap.length > 0) {
    const avgRow = ws.getRow(row);
    const avgVals = ["", "Rata-rata", "", "",
      ks.pra ? ks.pra.rata : "-",
      ks.observasi ? ks.observasi.rata : "-",
      ks.pasca ? ks.pasca.rata : "-",
      ks.keseluruhan ? ks.keseluruhan.rata : "-",
      ks.keseluruhan?.kategori ?? "-",
      "",
    ];
    avgVals.forEach((v, i) => {
      const cell = avgRow.getCell(i + 1);
      cell.value = v;
      cell.font = { bold: true, size: 10, color: { argb: "FF1E3A5F" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE8EFFD" } };
      cell.alignment = { vertical: "middle", horizontal: "center" };
      applyBorder(cell, MED_BORDER);
    });
    ws.mergeCells(row, 1, row, 3);
    ws.getCell(row, 1).value = "Rata-rata Keseluruhan";
    ws.getCell(row, 1).alignment = { horizontal: "right" };
    avgRow.height = 20;
    row++;
  }

  ws.autoFilter = { from: { row: headerRowNum, column: 1 }, to: { row: headerRowNum, column: 10 } };
  ws.views = [{ state: "frozen", ySplit: headerRowNum }];
  row++;

  // ── C. Kriteria ──
  ws.mergeCells(row, 1, row, 10);
  const idC = ws.getCell(row, 1);
  idC.value = "C. KRITERIA HASIL SUPERVISI";
  idC.font = { bold: true, size: 10, color: { argb: "FFFFFFFF" } };
  idC.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A5F" } };
  idC.alignment = { vertical: "middle" };
  ws.getRow(row).height = 22;
  row++;

  headerRow(ws, row, ["Rentang Nilai", "Kategori", "Rekomendasi"], "FF374151");
  ws.mergeCells(row, 3, row, 10);
  row++;

  const kriteria = [
    ["91–100", "Sangat Baik", "Apresiasi dan pengimbasan praktik baik"],
    ["81–90", "Baik", "Penguatan dan pengembangan kompetensi"],
    ["71–80", "Cukup", "Pendampingan pada aspek yang belum optimal"],
    ["≤70", "Kurang", "Pembinaan dan supervisi lanjutan (coaching dan mentoring)"],
  ];
  for (const [ren, kat, rek] of kriteria) {
    const r = ws.getRow(row);
    r.getCell(1).value = ren;
    r.getCell(1).alignment = { horizontal: "center" };
    r.getCell(2).value = kat;
    const argb = KATEGORI_COLOR[kat as string];
    if (argb) {
      r.getCell(2).font = { bold: true, color: { argb } };
      r.getCell(2).fill = { type: "pattern", pattern: "solid", fgColor: { argb: argb + "20" } };
    }
    ws.mergeCells(row, 3, row, 10);
    r.getCell(3).value = rek;
    r.getCell(3).font = { size: 10 };
    for (let c = 1; c <= 10; c++) applyBorder(r.getCell(c));
    r.height = 18;
    row++;
  }
  row++;

  // ── D. Capaian per Komponen ──
  ws.mergeCells(row, 1, row, 10);
  const idD = ws.getCell(row, 1);
  idD.value = "D. REKAPITULASI CAPAIAN PER KOMPONEN";
  idD.font = { bold: true, size: 10, color: { argb: "FFFFFFFF" } };
  idD.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A5F" } };
  idD.alignment = { vertical: "middle" };
  ws.getRow(row).height = 22;
  row++;

  headerRow(ws, row, ["No.", "Komponen Supervisi", "Skor Maks", "Skor Min", "Rata-rata Skor", "Kategori"], "FF374151");
  ws.mergeCells(row, 2, row, 2);
  ws.mergeCells(row, 6, row, 10);
  row++;

  const komps: [string, typeof ks.pra][] = [
    ["Pra Observasi", ks.pra],
    ["Observasi Kelas", ks.observasi],
    ["Pasca Supervisi", ks.pasca],
  ];
  komps.forEach(([label, s], i) => {
    const r = ws.getRow(row);
    r.getCell(1).value = i + 1;
    ws.mergeCells(row, 2, row, 2);
    r.getCell(2).value = label;
    r.getCell(3).value = s ? s.maks : "-";
    r.getCell(4).value = s ? s.min : "-";
    r.getCell(5).value = s ? s.rata : "-";
    ws.mergeCells(row, 6, row, 10);
    r.getCell(6).value = s ? s.kategori : "-";
    if (s?.kategori) {
      const argb = KATEGORI_COLOR[s.kategori];
      if (argb) r.getCell(6).font = { bold: true, color: { argb } };
    }
    for (let c = 1; c <= 10; c++) { r.getCell(c).alignment = { horizontal: "center", vertical: "middle" }; applyBorder(r.getCell(c)); }
    r.getCell(2).alignment = { horizontal: "left" };
    r.height = 18;
    row++;
  });
  // baris keseluruhan
  {
    const r = ws.getRow(row);
    ws.mergeCells(row, 1, row, 2);
    r.getCell(1).value = "Rata-rata Keseluruhan";
    r.getCell(1).font = { bold: true, size: 10 };
    r.getCell(1).alignment = { horizontal: "right" };
    r.getCell(3).value = ks.keseluruhan ? ks.keseluruhan.maks : "-";
    r.getCell(4).value = ks.keseluruhan ? ks.keseluruhan.min : "-";
    r.getCell(5).value = ks.keseluruhan ? ks.keseluruhan.rata : "-";
    ws.mergeCells(row, 6, row, 10);
    r.getCell(6).value = ks.keseluruhan ? ks.keseluruhan.kategori : "-";
    if (ks.keseluruhan?.kategori) {
      const argb = KATEGORI_COLOR[ks.keseluruhan.kategori];
      if (argb) r.getCell(6).font = { bold: true, color: { argb } };
    }
    for (let c = 1; c <= 10; c++) {
      r.getCell(c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE8EFFD" } };
      applyBorder(r.getCell(c), MED_BORDER);
      r.getCell(c).alignment = { horizontal: "center", vertical: "middle" };
    }
    r.height = 20;
    row++;
  }
  row++;

  // ── E. Distribusi Kategori ──
  ws.mergeCells(row, 1, row, 10);
  const idE = ws.getCell(row, 1);
  idE.value = "E. REKAPITULASI KATEGORI HASIL SUPERVISI";
  idE.font = { bold: true, size: 10, color: { argb: "FFFFFFFF" } };
  idE.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A5F" } };
  idE.alignment = { vertical: "middle" };
  ws.getRow(row).height = 22;
  row++;

  headerRow(ws, row, ["No.", "Kategori", "Jumlah Guru", "Persentase"], "FF374151");
  ws.mergeCells(row, 2, row, 2);
  ws.mergeCells(row, 4, row, 10);
  row++;

  distribusi.forEach((d, i) => {
    const r = ws.getRow(row);
    r.getCell(1).value = i + 1;
    ws.mergeCells(row, 2, row, 2);
    r.getCell(2).value = d.kategori;
    const argb = KATEGORI_COLOR[d.kategori];
    if (argb) r.getCell(2).font = { bold: true, color: { argb } };
    r.getCell(3).value = d.jumlah;
    ws.mergeCells(row, 4, row, 10);
    r.getCell(4).value = `${d.persen.toFixed(1)}%`;
    for (let c = 1; c <= 10; c++) { r.getCell(c).alignment = { horizontal: "center", vertical: "middle" }; applyBorder(r.getCell(c)); }
    r.getCell(2).alignment = { horizontal: "left" };
    r.height = 18;
    row++;
  });
  // total
  {
    const r = ws.getRow(row);
    ws.mergeCells(row, 1, row, 2);
    r.getCell(1).value = "Jumlah";
    r.getCell(1).font = { bold: true };
    r.getCell(1).alignment = { horizontal: "right" };
    r.getCell(3).value = distribusi.reduce((a, d) => a + d.jumlah, 0);
    r.getCell(3).font = { bold: true };
    ws.mergeCells(row, 4, row, 10);
    r.getCell(4).value = "100%";
    r.getCell(4).font = { bold: true };
    for (let c = 1; c <= 10; c++) {
      r.getCell(c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE8EFFD" } };
      applyBorder(r.getCell(c), MED_BORDER);
      r.getCell(c).alignment = { horizontal: "center", vertical: "middle" };
    }
    r.height = 20;
    row++;
  }
  row++;

  // ── Keterangan ──
  ws.mergeCells(row, 1, row, 10);
  ws.getCell(row, 1).value =
    "Keterangan: Nilai Akhir = (Pra Observasi + Observasi Kelas + Pasca Observasi) ÷ 3  |  Skor maksimal masing-masing komponen: 100";
  ws.getCell(row, 1).font = { italic: true, size: 9, color: { argb: "FF888888" } };
  row += 2;

  // ── Pengesahan ──
  ws.mergeCells(row, 1, row, 10);
  ws.getCell(row, 1).value = `Kras, ...................................... ${new Date().getFullYear()}`;
  ws.getCell(row, 1).font = { size: 10 };
  row += 2;
  ws.mergeCells(row, 1, row, 4);
  ws.getCell(row, 1).value = "Mengetahui, Kepala Sekolah";
  ws.getCell(row, 1).font = { size: 10 };
  ws.getCell(row, 1).alignment = { horizontal: "center" };
  ws.mergeCells(row, 7, row, 10);
  ws.getCell(row, 7).value = "Koordinator/Tim Supervisi";
  ws.getCell(row, 7).font = { size: 10 };
  ws.getCell(row, 7).alignment = { horizontal: "center" };
  row += 5;
  ws.mergeCells(row, 1, row, 4);
  ws.getCell(row, 1).value = "Jatmiko, M.Pd.";
  ws.getCell(row, 1).font = { bold: true, size: 10 };
  ws.getCell(row, 1).alignment = { horizontal: "center" };
  ws.mergeCells(row, 7, row, 10);
  ws.getCell(row, 7).value = "........................................";
  ws.getCell(row, 7).font = { size: 10 };
  ws.getCell(row, 7).alignment = { horizontal: "center" };
  row++;
  ws.mergeCells(row, 1, row, 4);
  ws.getCell(row, 1).value = "NIP. ................................";
  ws.getCell(row, 1).font = { size: 10, color: { argb: "FF888888" } };
  ws.getCell(row, 1).alignment = { horizontal: "center" };
  ws.mergeCells(row, 7, row, 10);
  ws.getCell(row, 7).value = "NIP. ................................";
  ws.getCell(row, 7).font = { size: 10, color: { argb: "FF888888" } };
  ws.getCell(row, 7).alignment = { horizontal: "center" };

  // ─── SHEET 2 : DATA MENTAH ────────────────────────────────────────────
  const wsRaw = wb.addWorksheet("Data Nilai Guru", { pageSetup: { paperSize: 9, orientation: "landscape" } });
  wsRaw.columns = [
    { header: "No.",             key: "no",         width: 5  },
    { header: "Nama Guru",       key: "nama",        width: 32 },
    { header: "Mata Pelajaran",  key: "mapel",       width: 20 },
    { header: "Kelas/Fase",      key: "kelas",       width: 12 },
    { header: "Pra Observasi",   key: "pra",         width: 14 },
    { header: "Observasi Kelas", key: "observasi",   width: 14 },
    { header: "Pasca Observasi", key: "pasca",       width: 14 },
    { header: "Nilai Akhir",     key: "nilaiAkhir",  width: 13 },
    { header: "Kategori",        key: "kategori",    width: 15 },
    { header: "Status",          key: "status",      width: 12 },
  ];
  const h2 = wsRaw.getRow(1);
  h2.height = 28;
  wsRaw.columns.forEach((_, i) => {
    const cell = h2.getCell(i + 1);
    cell.font = { bold: true, size: 10, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A5F" } };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    applyBorder(cell, MED_BORDER);
  });
  wsRaw.views = [{ state: "frozen", ySplit: 1 }];
  wsRaw.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: 10 } };

  rekap.forEach((r) => {
    const addedRow = wsRaw.addRow({
      no: r.no,
      nama: r.nama,
      mapel: r.mapel,
      kelas: r.kelas,
      pra: r.pra ?? "-",
      observasi: r.observasi ?? "-",
      pasca: r.pasca ?? "-",
      nilaiAkhir: r.nilaiAkhir ?? "-",
      kategori: r.kategori ?? "-",
      status: r.status === "SELESAI" ? "Selesai" : "Berjalan",
    });
    addedRow.height = 18;
    addedRow.eachCell((cell, colNum) => {
      cell.font = { size: 10 };
      cell.alignment = { vertical: "middle", horizontal: colNum <= 2 ? "left" : "center" };
      applyBorder(cell);
      if (colNum === 9 && r.kategori) {
        const argb = KATEGORI_COLOR[r.kategori];
        if (argb) {
          cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: argb + "25" } };
          cell.font = { bold: true, size: 10, color: { argb } };
        }
      }
      if (colNum === 8 && r.nilaiAkhir !== null) cell.font = { bold: true, size: 11 };
    });
  });
  // footer rata-rata
  if (rekap.length > 0) {
    const fRow = wsRaw.addRow({
      no: "",
      nama: "Rata-rata",
      mapel: "",
      kelas: "",
      pra: ks.pra ? ks.pra.rata : "-",
      observasi: ks.observasi ? ks.observasi.rata : "-",
      pasca: ks.pasca ? ks.pasca.rata : "-",
      nilaiAkhir: ks.keseluruhan ? ks.keseluruhan.rata : "-",
      kategori: ks.keseluruhan?.kategori ?? "-",
      status: "",
    });
    fRow.height = 20;
    fRow.eachCell((cell) => {
      cell.font = { bold: true, size: 10, color: { argb: "FF1E3A5F" } };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE8EFFD" } };
      cell.alignment = { vertical: "middle", horizontal: "center" };
      applyBorder(cell, MED_BORDER);
    });
  }

  // ─── SHEET 3 : STATISTIK ──────────────────────────────────────────────
  const wsStat = wb.addWorksheet("Statistik", { pageSetup: { paperSize: 9 } });
  wsStat.columns = [
    { key: "a", width: 28 },
    { key: "b", width: 16 },
    { key: "c", width: 16 },
    { key: "d", width: 16 },
    { key: "e", width: 16 },
  ];

  let sr = 1;
  // judul
  wsStat.mergeCells(sr, 1, sr, 5);
  const sjc = wsStat.getCell(sr, 1);
  sjc.value = "STATISTIK HASIL SUPERVISI PEMBELAJARAN";
  sjc.font = { bold: true, size: 13, color: { argb: "FF1E3A5F" } };
  sjc.alignment = { horizontal: "center", vertical: "middle" };
  wsStat.getRow(sr).height = 26;
  sr++;
  wsStat.mergeCells(sr, 1, sr, 5);
  wsStat.getCell(sr, 1).value = `${NAMA_SEKOLAH} — TP ${ta} Semester ${semLabel}`;
  wsStat.getCell(sr, 1).font = { size: 10, color: { argb: "FF555555" } };
  wsStat.getCell(sr, 1).alignment = { horizontal: "center" };
  sr += 2;

  // Capaian per Komponen
  headerRow(wsStat, sr, ["Komponen", "Skor Maks", "Skor Min", "Rata-rata", "Kategori"], "FF1E3A5F");
  sr++;
  const kompsData: [string, typeof ks.pra][] = [
    ["Pra Observasi", ks.pra],
    ["Observasi Kelas", ks.observasi],
    ["Pasca Supervisi", ks.pasca],
    ["Keseluruhan", ks.keseluruhan],
  ];
  kompsData.forEach(([label, s]) => {
    const r = wsStat.getRow(sr);
    r.getCell(1).value = label;
    r.getCell(2).value = s ? s.maks : "-";
    r.getCell(3).value = s ? s.min : "-";
    r.getCell(4).value = s ? s.rata : "-";
    r.getCell(5).value = s ? s.kategori : "-";
    if (s?.kategori) {
      const argb = KATEGORI_COLOR[s.kategori];
      if (argb) r.getCell(5).font = { bold: true, color: { argb } };
    }
    for (let c = 1; c <= 5; c++) {
      r.getCell(c).alignment = { horizontal: c === 1 ? "left" : "center", vertical: "middle" };
      applyBorder(r.getCell(c));
      r.getCell(c).font = r.getCell(c).font || { size: 10 };
    }
    r.height = 18;
    sr++;
  });
  sr++;

  // Distribusi kategori
  headerRow(wsStat, sr, ["Kategori", "Jumlah Guru", "Persentase (%)", "Visual", ""], "FF374151");
  sr++;
  distribusi.forEach((d) => {
    const r = wsStat.getRow(sr);
    r.getCell(1).value = d.kategori;
    r.getCell(2).value = d.jumlah;
    r.getCell(3).value = d.persen;
    // mini bar visual
    const bar = "█".repeat(Math.round(d.persen / 5));
    r.getCell(4).value = bar;
    const argb = KATEGORI_COLOR[d.kategori];
    if (argb) {
      r.getCell(1).font = { bold: true, color: { argb } };
      r.getCell(4).font = { color: { argb }, size: 8 };
    }
    for (let c = 1; c <= 5; c++) { applyBorder(r.getCell(c)); r.getCell(c).alignment = { horizontal: c === 1 ? "left" : "center", vertical: "middle" }; }
    r.height = 18;
    sr++;
  });

  // ════════════════════════════════════
  // Output
  // ════════════════════════════════════
  const semSlug = semester === "GANJIL" ? "gasal" : "genap";
  const fileName = `rekap-analisis-supervisi-${ta.replace("/", "-")}-${semSlug}.xlsx`;
  const buf = await wb.xlsx.writeBuffer();

  return new NextResponse(buf as ArrayBuffer, {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${fileName}"`,
    },
  });
}
