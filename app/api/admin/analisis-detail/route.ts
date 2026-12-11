import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSettings } from "@/lib/settings";
import { komponenPraObservasi } from "@/lib/instrumen/pra-observasi";
import { komponenObservasi } from "@/lib/instrumen/observasi-kelas";
import { komponenPasca } from "@/lib/instrumen/pasca-supervisi";

export const dynamic = "force-dynamic";

function pct(total: number, count: number) {
  if (count === 0) return null;
  return Number(((total / (count * 4)) * 100).toFixed(1));
}

function kat(v: number | null) {
  if (v === null) return null;
  if (v >= 91) return "Sangat Baik";
  if (v >= 81) return "Baik";
  if (v >= 71) return "Cukup";
  return "Kurang";
}

// Label komponen statis untuk referensi
const LABEL_PRA: Record<string, string> = Object.fromEntries(
  komponenPraObservasi.map((k) => [k.kode, `${k.kode}. ${k.judul}`])
);
const LABEL_OBS: Record<string, string> = Object.fromEntries(
  komponenObservasi.map((k) => [k.kode, `${k.kode}. ${k.judul}`])
);
const LABEL_PASCA: Record<string, string> = Object.fromEntries(
  komponenPasca.map((k) => [k.kode, `${k.kode} – ${k.judul}`])
);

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

  // Ambil semua guru aktif + siklus lengkap untuk TA/semester ini
  const semuaGuru = await prisma.user.findMany({
    where: { role: "GURU", aktif: true },
    orderBy: { nama: "asc" },
    select: {
      id: true,
      nama: true,
      mapel: true,
      siklusAsGuru: {
        where: { tahunAjaran: ta, semester: semester as "GANJIL" | "GENAP" },
        orderBy: { createdAt: "desc" },
        take: 1,
        include: {
          praObservasi: {
            include: {
              indikator: { select: { komponen: true, nomorIndikator: true, skor: true, deskripsi: true } },
              konferensi: { select: { nomorPertanyaan: true, pertanyaan: true, jawaban: true }, orderBy: { nomorPertanyaan: "asc" } },
            },
          },
          observasiKelas: {
            include: {
              indikator: { select: { komponen: true, nomorIndikator: true, dimensi: true, skor: true, deskripsi: true } },
            },
          },
          pascaSupervisi: {
            include: {
              indikator: { select: { komponen: true, nomorIndikator: true, skor: true, deskripsi: true } },
              rtl: { select: { aspek: true, temuan: true, rencana: true, target: true, statusMonitoring: true } },
            },
          },
        },
      },
    },
  });

  // ── Per guru: hitung skor per komponen tiap tahap ───────────────────────
  const guruDetail = semuaGuru.map((g) => {
    const s = g.siklusAsGuru[0] ?? null;

    // Pra: group by komponen
    const praKomp: Record<string, { total: number; count: number; label: string }> = {};
    if (s?.praObservasi?.indikator) {
      for (const ind of s.praObservasi.indikator) {
        if (!praKomp[ind.komponen]) praKomp[ind.komponen] = { total: 0, count: 0, label: LABEL_PRA[ind.komponen] ?? ind.komponen };
        praKomp[ind.komponen].total += ind.skor;
        praKomp[ind.komponen].count += 1;
      }
    }

    // Observasi: group by komponen + group by dimensi
    const obsKomp: Record<string, { total: number; count: number; label: string }> = {};
    const obsDimensi: Record<string, { total: number; count: number }> = {};
    if (s?.observasiKelas?.indikator) {
      for (const ind of s.observasiKelas.indikator) {
        if (!obsKomp[ind.komponen]) obsKomp[ind.komponen] = { total: 0, count: 0, label: LABEL_OBS[ind.komponen] ?? ind.komponen };
        obsKomp[ind.komponen].total += ind.skor;
        obsKomp[ind.komponen].count += 1;
        const dim = ind.dimensi ?? "Umum";
        if (!obsDimensi[dim]) obsDimensi[dim] = { total: 0, count: 0 };
        obsDimensi[dim].total += ind.skor;
        obsDimensi[dim].count += 1;
      }
    }

    // Pasca: group by komponen
    const pascaKomp: Record<string, { total: number; count: number; label: string }> = {};
    if (s?.pascaSupervisi?.indikator) {
      for (const ind of s.pascaSupervisi.indikator) {
        if (!pascaKomp[ind.komponen]) pascaKomp[ind.komponen] = { total: 0, count: 0, label: LABEL_PASCA[ind.komponen] ?? ind.komponen };
        pascaKomp[ind.komponen].total += ind.skor;
        pascaKomp[ind.komponen].count += 1;
      }
    }

    const toArr = (rec: Record<string, { total: number; count: number; label: string }>) =>
      Object.entries(rec).map(([kode, v]) => ({
        kode,
        label: v.label,
        nilai: pct(v.total, v.count),
        kategori: kat(pct(v.total, v.count)),
      })).sort((a, b) => a.kode.localeCompare(b.kode));

    const dimArr = Object.entries(obsDimensi).map(([dim, v]) => ({
      dimensi: dim,
      nilai: pct(v.total, v.count),
    }));

    // Nilai keseluruhan per tahap
    const nilaiPra  = s?.praObservasi?.indikator.length
      ? pct(s.praObservasi.indikator.reduce((a, i) => a + i.skor, 0), s.praObservasi.indikator.length)
      : null;
    const nilaiObs  = s?.observasiKelas?.indikator.length
      ? pct(s.observasiKelas.indikator.reduce((a, i) => a + i.skor, 0), s.observasiKelas.indikator.length)
      : null;
    const nilaiPasca = s?.pascaSupervisi?.indikator.length
      ? pct(s.pascaSupervisi.indikator.reduce((a, i) => a + i.skor, 0), s.pascaSupervisi.indikator.length)
      : null;

    const vals = [nilaiPra, nilaiObs, nilaiPasca].filter((v): v is number => v !== null);
    const nilaiAkhir = vals.length > 0 ? Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1)) : null;

    return {
      id: g.id,
      nama: g.nama,
      mapel: s?.mapel ?? g.mapel ?? "-",
      kelas: s?.kelas ?? "-",
      nilaiPra,
      nilaiObs,
      nilaiPasca,
      nilaiAkhir,
      kategori: kat(nilaiAkhir),
      punya: !!s,
      praKomp: toArr(praKomp),
      obsKomp: toArr(obsKomp),
      obsDimensi: dimArr,
      pascaKomp: toArr(pascaKomp),
      rtl: s?.pascaSupervisi?.rtl ?? [],
      konferensi: s?.praObservasi?.konferensi ?? [],
    };
  });

  // ── Agregat semua guru: rata-rata per komponen (untuk heatmap) ──────────
  // Kumpulkan semua kode komponen yang muncul
  const praKodeSemua = new Set<string>();
  const obsKodeSemua = new Set<string>();
  const pascaKodeSemua = new Set<string>();
  const dimensiSemua = new Set<string>();

  for (const g of guruDetail) {
    g.praKomp.forEach((k) => praKodeSemua.add(k.kode));
    g.obsKomp.forEach((k) => obsKodeSemua.add(k.kode));
    g.pascaKomp.forEach((k) => pascaKodeSemua.add(k.kode));
    g.obsDimensi.forEach((d) => dimensiSemua.add(d.dimensi));
  }

  const agregat = (kodeSet: Set<string>, field: "praKomp" | "obsKomp" | "pascaKomp") => {
    return Array.from(kodeSet).sort().map((kode) => {
      const vals = guruDetail
        .flatMap((g) => g[field].filter((k) => k.kode === kode))
        .map((k) => k.nilai)
        .filter((v): v is number => v !== null);
      const rata = vals.length > 0 ? Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1)) : null;
      // Ambil label dari data yang ada
      const label = guruDetail.flatMap((g) => g[field]).find((k) => k.kode === kode)?.label ?? kode;
      return { kode, label, rata, kategori: kat(rata), jumlahGuru: vals.length };
    }).sort((a, b) => (a.rata ?? 999) - (b.rata ?? 999)); // urutkan dari yang paling lemah
  };

  const agregatDimensi = Array.from(dimensiSemua).sort().map((dim) => {
    const vals = guruDetail
      .flatMap((g) => g.obsDimensi.filter((d) => d.dimensi === dim))
      .map((d) => d.nilai)
      .filter((v): v is number => v !== null);
    const rata = vals.length > 0 ? Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1)) : null;
    return { dimensi: dim, rata, kategori: kat(rata) };
  }).sort((a, b) => (a.rata ?? 999) - (b.rata ?? 999));

  // ── daftar TA untuk filter ─────────────────────────────────────────────
  const taRows = await prisma.siklus.findMany({ distinct: ["tahunAjaran"], select: { tahunAjaran: true } });
  const taSet = new Set(taRows.map((t) => t.tahunAjaran));
  taSet.add(settings.tahunAjaran);
  const taList = Array.from(taSet).sort().reverse();

  return NextResponse.json({
    guru: guruDetail,
    agregatPra: agregat(praKodeSemua, "praKomp"),
    agregatObs: agregat(obsKodeSemua, "obsKomp"),
    agregatPasca: agregat(pascaKodeSemua, "pascaKomp"),
    agregatDimensi,
    taList,
    taAktif: settings.tahunAjaran,
    semesterAktif: settings.semester,
    ta,
    semester,
  });
}
