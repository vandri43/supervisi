import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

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

  // Ambil semua siklus beserta indikator untuk hitung nilai
  const siklus = await prisma.siklus.findMany({
    where: { tahunAjaran: ta, semester: semester as "GANJIL" | "GENAP" },
    orderBy: { createdAt: "desc" },
    include: {
      guru: { select: { nama: true, mapel: true } },
      supervisor: { select: { nama: true } },
      sekolah: { select: { nama: true } },
      praObservasi: { include: { indikator: { select: { skor: true } } } },
      observasiKelas: { include: { indikator: { select: { skor: true, dimensi: true, komponen: true } } } },
      pascaSupervisi: { include: { indikator: { select: { skor: true } } } },
    },
  });

  const skorRata = (indikator: { skor: number }[]) => {
    if (!indikator || indikator.length === 0) return null;
    const total = indikator.reduce((a, i) => a + i.skor, 0);
    return Number(((total / (indikator.length * 4)) * 100).toFixed(1));
  };

  // Deduplicat per guru — ambil terbaru
  const latestPerGuru = new Map<string, typeof siklus[0]>();
  for (const s of siklus) {
    const key = `${s.guruId}-${s.tahunAjaran}-${s.semester}`;
    if (!latestPerGuru.has(key)) latestPerGuru.set(key, s);
  }
  const siklusFiltered = Array.from(latestPerGuru.values());

  // Hitung nilai per guru
  const rekap = siklusFiltered.map((s, idx) => {
    const pra = s.praObservasi ? skorRata(s.praObservasi.indikator) : null;
    const obs = s.observasiKelas ? skorRata(s.observasiKelas.indikator) : null;
    const pasca = s.pascaSupervisi ? skorRata(s.pascaSupervisi.indikator) : null;
    const tahapAda = [pra, obs, pasca].filter((v): v is number => v !== null);
    const nilaiAkhir = tahapAda.length > 0
      ? Number((tahapAda.reduce((a, b) => a + b, 0) / tahapAda.length).toFixed(1))
      : null;
    const kategori = nilaiAkhir === null ? null :
      nilaiAkhir >= 91 ? "Sangat Baik" :
      nilaiAkhir >= 81 ? "Baik" :
      nilaiAkhir >= 71 ? "Cukup" : "Kurang";
    return {
      no: idx + 1,
      nama: s.guru.nama,
      mapel: s.mapel ?? s.guru.mapel ?? "-",
      kelas: s.kelas ?? "-",
      pra,
      observasi: obs,
      pasca,
      nilaiAkhir,
      kategori,
      status: s.status,
    };
  });

  // Rekapitulasi per komponen
  const praArr = rekap.map((r) => r.pra).filter((v): v is number => v !== null);
  const obsArr = rekap.map((r) => r.observasi).filter((v): v is number => v !== null);
  const pascaArr = rekap.map((r) => r.pasca).filter((v): v is number => v !== null);
  const nilaiArr = rekap.map((r) => r.nilaiAkhir).filter((v): v is number => v !== null);

  const stat = (arr: number[]) => arr.length === 0 ? null : {
    maks: Number(Math.max(...arr).toFixed(1)),
    min: Number(Math.min(...arr).toFixed(1)),
    rata: Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(1)),
    kategori: (() => {
      const r = Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(1));
      return r >= 91 ? "Sangat Baik" : r >= 81 ? "Baik" : r >= 71 ? "Cukup" : "Kurang";
    })(),
  };

  const komponenStat = {
    pra: stat(praArr),
    observasi: stat(obsArr),
    pasca: stat(pascaArr),
    keseluruhan: stat(nilaiArr),
  };

  // Distribusi kategori
  const distribusi = ["Sangat Baik", "Baik", "Cukup", "Kurang"].map((kat) => {
    const jumlah = rekap.filter((r) => r.kategori === kat).length;
    const total = rekap.filter((r) => r.nilaiAkhir !== null).length;
    return {
      kategori: kat,
      jumlah,
      persen: total > 0 ? Number(((jumlah / total) * 100).toFixed(1)) : 0,
    };
  });

  // Data settings untuk header
  const [taRows] = await Promise.all([
    prisma.siklus.findMany({ distinct: ["tahunAjaran"], select: { tahunAjaran: true } }),
  ]);
  const taSet = new Set<string>(taRows.map((t) => t.tahunAjaran));
  taSet.add(settings.tahunAjaran);
  const taList = Array.from(taSet).sort().reverse();

  return NextResponse.json({
    rekap,
    komponenStat,
    distribusi,
    taList,
    taAktif: settings.tahunAjaran,
    semesterAktif: settings.semester,
    sekolah: "SMK Negeri 1 Kras Kabupaten Kediri",
    ta,
    semester,
  });
}
