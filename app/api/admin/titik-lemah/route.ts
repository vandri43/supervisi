import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSettings } from "@/lib/settings";
import { komponenPraObservasi } from "@/lib/instrumen/pra-observasi";
import { komponenObservasi } from "@/lib/instrumen/observasi-kelas";
import { komponenPasca } from "@/lib/instrumen/pasca-supervisi";

export const dynamic = "force-dynamic";

// ── Rekomendasi otomatis per komponen ──────────────────────────────────────
const REKOMENDASI: Record<string, string[]> = {
  // PRA
  "pra-A": [
    "Lakukan workshop penyusunan tujuan pembelajaran berbasis ABCD/SMART.",
    "Dampingi guru menelaah CP dan merumuskan TP yang terukur.",
    "Bagikan contoh TP berkualitas antar mapel melalui komunitas belajar.",
  ],
  "pra-B": [
    "IHT pengembangan bahan ajar kontekstual berbasis masalah nyata.",
    "Dorong integrasi literasi & numerasi dalam bahan ajar masing-masing mapel.",
    "Fasilitasi akses platform bahan ajar digital (PMM, Rumah Belajar).",
  ],
  "pra-C": [
    "Pelatihan model pembelajaran aktif: PBL, PjBL, dan Discovery Learning.",
    "Berbagi praktik baik pemilihan metode sesuai karakteristik materi.",
    "Coaching cara merancang aktivitas yang mendorong berpikir kritis.",
  ],
  "pra-D": [
    "Workshop perencanaan langkah pembelajaran Berkesadaran (Mindful Learning).",
    "Dampingi guru merancang apersepsi yang membangun motivasi dan kesadaran belajar.",
    "Review RPP/RPM bersama fokus pada kegiatan pendahuluan yang bermakna.",
  ],
  "pra-E": [
    "Coaching perencanaan pembelajaran bermakna dengan konteks otentik.",
    "Fasilitasi guru merancang kegiatan kolaboratif yang produktif.",
    "Workshop transfer of learning — bagaimana merancang tugas lintas konteks.",
  ],
  "pra-F": [
    "IHT menciptakan lingkungan belajar yang menyenangkan dan aman psikologis.",
    "Bagikan strategi variasi kegiatan untuk berbagai gaya belajar.",
    "Coaching rancangan pembelajaran berbasis permainan/gamifikasi.",
  ],
  "pra-G": [
    "Workshop integrasi literasi dalam pembelajaran mapel non-bahasa.",
    "Latih guru merancang tugas berbasis teks informasi dan produksi teks.",
    "Bagikan contoh kegiatan literasi terintegrasi dari PMM.",
  ],
  "pra-H": [
    "IHT integrasi numerasi lintas mapel — penggunaan data dan grafik.",
    "Coaching merancang pertanyaan berbasis data/statistik sesuai mapel.",
    "Kolaborasi guru matematika dengan guru mapel lain untuk integrasi numerasi.",
  ],
  "pra-I": [
    "Workshop asesmen formatif: teknik cek pemahaman dan umpan balik efektif.",
    "Latih guru merancang instrumen asesmen diagnostik di awal pembelajaran.",
    "Dampingi penyusunan rubrik asesmen formatif yang spesifik.",
  ],
  "pra-J": [
    "IHT penyusunan soal HOTS dan asesmen sumatif berbasis kompetensi.",
    "Coaching pengembangan rubrik penilaian yang jelas dan objektif.",
    "Review instrumen sumatif bersama untuk memastikan keselarasan dengan TP.",
  ],
  // OBSERVASI
  "obs-A": [
    "Coaching pembukaan pembelajaran yang efektif: apersepsi bermakna dan diagnostik awal.",
    "Latih guru menyampaikan tujuan pembelajaran secara eksplisit dan menarik.",
    "Berbagi strategi membangun motivasi belajar di awal sesi.",
  ],
  "obs-B": [
    "IHT penerapan pendekatan 3M (Memahami-Mengaplikasi-Merefleksi) dalam pembelajaran.",
    "Coaching teknik bertanya HOTS dan pemberian wait time yang efektif.",
    "Workshop umpan balik spesifik dan konstruktif kepada peserta didik.",
  ],
  "obs-C": [
    "Pelatihan pembelajaran berbasis masalah nyata/kontekstual (Meaningful Learning).",
    "Dampingi guru merancang kegiatan kolaborasi kelompok yang produktif.",
    "Coaching cara memfasilitasi peserta didik mengonstruksi pengetahuan sendiri.",
  ],
  "obs-D": [
    "Workshop penciptaan suasana kelas yang menyenangkan (Joyful Learning).",
    "Latih teknik apresiasi positif dan penguatan kepada peserta didik.",
    "IHT variasi metode dan media untuk pembelajaran yang menggembirakan.",
  ],
  "obs-E": [
    "IHT integrasi literasi dan numerasi dalam pembelajaran sehari-hari.",
    "Coaching penggunaan data, grafik, dan teks dalam berbagai mapel.",
    "Kolaborasi lintas guru untuk merancang kegiatan literasi-numerasi terintegrasi.",
  ],
  "obs-F": [
    "Workshop asesmen formatif di kelas: teknik, timing, dan tindak lanjutnya.",
    "Latih guru menyesuaikan langkah pembelajaran berdasarkan hasil asesmen.",
    "Coaching penutupan pembelajaran yang menguatkan dan bermakna.",
  ],
  // PASCA
  "pasca-3M": [
    "Coaching refleksi mendalam terhadap penerapan dimensi 3M dalam pembelajaran.",
    "Dampingi guru mengidentifikasi indikator keberhasilan transfer pengetahuan.",
    "Berbagi praktik terbaik pertanyaan HOTS yang mendorong pemahaman mendalam.",
  ],
  "pasca-BBM": [
    "IHT evaluasi dan penguatan penerapan prinsip BBM (Berkesadaran-Bermakna-Menggembirakan).",
    "Coaching cara menciptakan kolaborasi yang produktif dan suasana yang positif.",
    "Review bersama: aspek mana dari BBM yang sudah baik dan mana yang perlu ditingkatkan.",
  ],
  "pasca-AF": [
    "Workshop penguatan asesmen formatif: variasi teknik dan instrumen.",
    "Latih guru mendokumentasikan dan menggunakan data asesmen formatif.",
    "Coaching pelibatan peserta didik dalam peer/self-assessment.",
  ],
  "pasca-AS": [
    "IHT pengembangan instrumen asesmen sumatif berbasis HOTS.",
    "Dampingi guru menyusun rubrik penilaian yang dikomunikasikan ke peserta didik.",
    "Coaching analisis dan tindak lanjut hasil asesmen sumatif.",
  ],
  "pasca-RF": [
    "Coaching pasca observasi yang lebih terstruktur dan mendalam.",
    "Latih guru melakukan refleksi berbasis bukti (data asesmen, catatan observasi).",
    "Workshop penyusunan RTL (Rencana Tindak Lanjut) yang spesifik, terukur, dan realistis.",
  ],
};

// Rekomendasi per dimensi observasi
const REKOMENDASI_DIMENSI: Record<string, string[]> = {
  "BBM": [
    "IHT penerapan prinsip Berkesadaran-Bermakna-Menggembirakan secara terpadu.",
    "Coaching cara membangun motivasi intrinsik peserta didik di kelas.",
    "Berbagi praktik kelas: kegiatan kolaboratif yang produktif dan menyenangkan.",
  ],
  "3M": [
    "Workshop pendalaman 3M: strategi mendorong pemahaman mendalam vs. hafalan.",
    "Latih teknik pertanyaan Socratic dan wait time untuk mendorong berpikir tingkat tinggi.",
    "Coaching cara memfasilitasi refleksi peserta didik terhadap proses belajarnya.",
  ],
  "Literasi": [
    "IHT integrasi literasi lintas mapel: membaca kritis, menulis, dan berpikir berbasis teks.",
    "Bagikan bank soal/tugas berbasis teks dari PISA/AKM sebagai referensi.",
    "Coaching merancang pertanyaan pemantik berbasis bahan bacaan/informasi.",
  ],
  "Numerasi": [
    "Workshop numerasi lintas mapel: interpretasi data, grafik, dan penalaran kuantitatif.",
    "Kolaborasi guru matematika dengan guru mapel lain untuk integrasi numerasi.",
    "Coaching penggunaan data kontekstual dalam pembelajaran sehari-hari.",
  ],
  "Asesmen": [
    "IHT asesmen formatif dan sumatif: teknik, instrumen, dan tindak lanjut.",
    "Workshop cara menggunakan hasil asesmen untuk menyesuaikan pembelajaran.",
    "Coaching penyusunan rubrik penilaian yang jelas dan dikomunikasikan ke peserta didik.",
  ],
  "Umum": [
    "Penguatan pengelolaan kelas dan struktur pembelajaran yang terencana.",
    "Coaching penyampaian tujuan pembelajaran secara eksplisit dan menarik.",
    "Berbagi strategi membuka dan menutup pembelajaran yang efektif.",
  ],
};

function pct(total: number, count: number) {
  if (count === 0) return null;
  return Number(((total / (count * 4)) * 100).toFixed(1));
}

function kat(v: number | null): string | null {
  if (v === null) return null;
  if (v >= 91) return "Sangat Baik";
  if (v >= 81) return "Baik";
  if (v >= 71) return "Cukup";
  return "Kurang";
}

// Prioritas tindak lanjut berdasarkan nilai — sesuai rubrik sekolah
function prioritas(v: number | null): "KRITIS" | "PERHATIAN" | "CUKUP" | "BAIK" | "SANGAT_BAIK" | null {
  if (v === null) return null;
  if (v < 61)  return "KRITIS";
  if (v < 71)  return "PERHATIAN";
  if (v < 81)  return "CUKUP";
  if (v < 91)  return "BAIK";
  return "SANGAT_BAIK";
}

// Bangun peta indikator dari definisi statis
function buildIndikatorMap() {
  const map: Record<string, { stage: string; kompKode: string; kompJudul: string; no: number; deskripsi: string }> = {};
  for (const k of komponenPraObservasi) {
    for (const i of k.indikator) {
      map[`pra-${k.kode}-${i.no}`] = { stage: "pra", kompKode: k.kode, kompJudul: k.judul, no: i.no, deskripsi: i.deskripsi };
    }
  }
  for (const k of komponenObservasi) {
    for (const i of k.indikator) {
      map[`obs-${k.kode}-${i.no}`] = { stage: "obs", kompKode: k.kode, kompJudul: k.judul, no: i.no, deskripsi: i.deskripsi };
    }
  }
  for (const k of komponenPasca) {
    for (const i of k.indikator) {
      map[`pasca-${k.kode}-${i.no}`] = { stage: "pasca", kompKode: k.kode, kompJudul: k.judul, no: i.no, deskripsi: i.deskripsi };
    }
  }
  return map;
}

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

  const indMap = buildIndikatorMap();

  // ── Ambil semua siklus dengan indikator lengkap ────────────────────────
  const siklus = await prisma.siklus.findMany({
    where: { tahunAjaran: ta, semester: semester as "GANJIL" | "GENAP" },
    include: {
      guru: { select: { nama: true, mapel: true } },
      praObservasi: {
        include: { indikator: { select: { komponen: true, nomorIndikator: true, skor: true } } },
      },
      observasiKelas: {
        include: { indikator: { select: { komponen: true, nomorIndikator: true, dimensi: true, skor: true } } },
      },
      pascaSupervisi: {
        include: { indikator: { select: { komponen: true, nomorIndikator: true, skor: true } } },
      },
    },
  });

  // Dedup per guru — ambil siklus terbaru
  const latestMap = new Map<string, typeof siklus[0]>();
  for (const s of siklus) {
    const key = `${s.guruId}-${s.tahunAjaran}-${s.semester}`;
    if (!latestMap.has(key)) latestMap.set(key, s);
  }
  const siklusList = Array.from(latestMap.values());
  const totalGuru  = siklusList.length;

  // ── Agregat skor per indikator ─────────────────────────────────────────
  // key = "pra-A-1", "obs-B-3", "pasca-RF-2", dll.
  const agg: Record<string, { total: number; count: number; guruLemah: string[] }> = {};

  for (const s of siklusList) {
    // Pra
    for (const ind of s.praObservasi?.indikator ?? []) {
      const key = `pra-${ind.komponen}-${ind.nomorIndikator}`;
      if (!agg[key]) agg[key] = { total: 0, count: 0, guruLemah: [] };
      agg[key].total += ind.skor;
      agg[key].count += 1;
      if (ind.skor <= 2) agg[key].guruLemah.push(s.guru.nama); // skor ≤ 2 dari 4 = perlu perhatian
    }
    // Obs
    for (const ind of s.observasiKelas?.indikator ?? []) {
      const key = `obs-${ind.komponen}-${ind.nomorIndikator}`;
      if (!agg[key]) agg[key] = { total: 0, count: 0, guruLemah: [] };
      agg[key].total += ind.skor;
      agg[key].count += 1;
      if (ind.skor <= 2) agg[key].guruLemah.push(s.guru.nama);
    }
    // Pasca
    for (const ind of s.pascaSupervisi?.indikator ?? []) {
      const key = `pasca-${ind.komponen}-${ind.nomorIndikator}`;
      if (!agg[key]) agg[key] = { total: 0, count: 0, guruLemah: [] };
      agg[key].total += ind.skor;
      agg[key].count += 1;
      if (ind.skor <= 2) agg[key].guruLemah.push(s.guru.nama);
    }
  }

  // ── Agregat per komponen (dengan rekomendasi) ──────────────────────────
  const kompAgg: Record<string, { total: number; count: number; stage: string; label: string }> = {};
  for (const [key, val] of Object.entries(agg)) {
    // key = "pra-A-1" → kompKey = "pra-A"
    const parts   = key.split("-");
    const stage   = parts[0];
    const kompKode = parts.slice(1, -1).join("-"); // handle "pasca-3M-1" → "3M"
    const kompKey = `${stage}-${kompKode}`;
    if (!kompAgg[kompKey]) {
      const info = indMap[key];
      kompAgg[kompKey] = { total: 0, count: 0, stage, label: info?.kompJudul ?? kompKode };
    }
    kompAgg[kompKey].total += val.total;
    kompAgg[kompKey].count += val.count;
  }

  // ── Agregat per dimensi observasi ─────────────────────────────────────
  const dimAgg: Record<string, { total: number; count: number }> = {};
  for (const s of siklusList) {
    for (const ind of s.observasiKelas?.indikator ?? []) {
      const dim = ind.dimensi ?? "Umum";
      if (!dimAgg[dim]) dimAgg[dim] = { total: 0, count: 0 };
      dimAgg[dim].total += ind.skor;
      dimAgg[dim].count += 1;
    }
  }

  // ── Susun titik terlemah per indikator (top 15 terendah) ───────────────
  const indikatorRanked = Object.entries(agg)
    .filter(([, v]) => v.count > 0)
    .map(([key, v]) => {
      const info = indMap[key];
      const nilai = pct(v.total, v.count);
      return {
        key,
        stage: info?.stage ?? key.split("-")[0],
        kompKode: info?.kompKode ?? "",
        kompJudul: info?.kompJudul ?? "",
        no: info?.no ?? 0,
        deskripsi: info?.deskripsi ?? key,
        nilai,
        kategori: kat(nilai),
        prioritas: prioritas(nilai),
        jumlahGuru: v.count,
        jumlahLemah: v.guruLemah.length,
        pctLemah: v.count > 0 ? Number(((v.guruLemah.length / v.count) * 100).toFixed(0)) : 0,
        guruLemah: Array.from(new Set(v.guruLemah)).slice(0, 10), // dedup, maks 10
      };
    })
    .sort((a, b) => (a.nilai ?? 999) - (b.nilai ?? 999))
    .slice(0, 20); // top 20 indikator terlemah

  // ── Susun komponen dengan nilai + rekomendasi ──────────────────────────
  const komponenHasil = Object.entries(kompAgg)
    .filter(([, v]) => v.count > 0)
    .map(([key, v]) => {
      const nilai = pct(v.total, v.count);
      return {
        key,
        stage: v.stage,
        label: v.label,
        nilai,
        kategori: kat(nilai),
        prioritas: prioritas(nilai),
        rekomendasi: REKOMENDASI[key] ?? ["Lakukan coaching dan pendampingan pada komponen ini."],
      };
    })
    .sort((a, b) => (a.nilai ?? 999) - (b.nilai ?? 999));

  // ── Dimensi dengan rekomendasi ─────────────────────────────────────────
  const dimensiHasil = Object.entries(dimAgg)
    .filter(([, v]) => v.count > 0)
    .map(([dim, v]) => {
      const nilai = pct(v.total, v.count);
      return {
        dimensi: dim,
        nilai,
        kategori: kat(nilai),
        prioritas: prioritas(nilai),
        rekomendasi: REKOMENDASI_DIMENSI[dim] ?? ["Lakukan penguatan pada dimensi ini."],
      };
    })
    .sort((a, b) => (a.nilai ?? 999) - (b.nilai ?? 999));

  // ── Ringkasan eksekutif ────────────────────────────────────────────────
  const semua = komponenHasil.map(k => k.nilai).filter((v): v is number => v !== null);
  const rataAll = semua.length > 0 ? semua.reduce((a, b) => a + b, 0) / semua.length : null;
  const kritis  = komponenHasil.filter(k => k.prioritas === "KRITIS");
  const perhatian = komponenHasil.filter(k => k.prioritas === "PERHATIAN");

  // ── daftar TA ─────────────────────────────────────────────────────────
  const taRows = await prisma.siklus.findMany({ distinct: ["tahunAjaran"], select: { tahunAjaran: true } });
  const taSet  = new Set(taRows.map(t => t.tahunAjaran));
  taSet.add(settings.tahunAjaran);

  return NextResponse.json({
    indikatorLemah: indikatorRanked,
    komponen: komponenHasil,
    dimensi: dimensiHasil,
    ringkasan: {
      totalGuru,
      rataAll: rataAll ? Number(rataAll.toFixed(1)) : null,
      jumlahKritis: kritis.length,
      jumlahPerhatian: perhatian.length,
      komponenKritis: kritis.slice(0, 5),
    },
    taList: Array.from(taSet).sort().reverse(),
    taAktif: settings.tahunAjaran,
    semesterAktif: settings.semester,
    ta,
    semester,
  });
}
