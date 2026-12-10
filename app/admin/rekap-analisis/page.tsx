"use client";

import { useCallback, useEffect, useState, useRef } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { Loader2, Printer, FileSpreadsheet } from "lucide-react";

interface RekapRow {
  no: number;
  nama: string;
  mapel: string;
  kelas: string;
  pra: number | null;
  observasi: number | null;
  pasca: number | null;
  nilaiAkhir: number | null;
  kategori: string | null;
  status: string;
}

interface KomponenStat {
  maks: number;
  min: number;
  rata: number;
  kategori: string;
}

interface AnalisisData {
  rekap: RekapRow[];
  komponenStat: { pra: KomponenStat | null; observasi: KomponenStat | null; pasca: KomponenStat | null; keseluruhan: KomponenStat | null };
  distribusi: { kategori: string; jumlah: number; persen: number }[];
  taList: string[];
  taAktif: string;
  semesterAktif: string;
  sekolah: string;
  ta: string;
  semester: string;
}

const KATEGORI_COLOR: Record<string, string> = {
  "Sangat Baik": "bg-emerald-100 text-emerald-700",
  "Baik": "bg-blue-100 text-blue-700",
  "Cukup": "bg-orange-100 text-orange-700",
  "Kurang": "bg-red-100 text-red-700",
};

const KATEGORI_BORDER: Record<string, string> = {
  "Sangat Baik": "border-l-emerald-500",
  "Baik": "border-l-blue-500",
  "Cukup": "border-l-orange-500",
  "Kurang": "border-l-red-500",
};

const fmtVal = (v: number | null) => v !== null ? v.toFixed(1) : "—";

export default function RekapAnalisisPage() {
  const [data, setData] = useState<AnalisisData | null>(null);
  const [loading, setLoading] = useState(true);
  const [filterTA, setFilterTA] = useState("");
  const [filterSemester, setFilterSemester] = useState("");
  const [initialized, setInitialized] = useState(false);
  const printRef = useRef<HTMLDivElement>(null);
  const [exporting, setExporting] = useState(false);

  const fetchData = useCallback(async (ta: string, sem: string) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (ta) params.set("ta", ta);
      if (sem) params.set("semester", sem);
      const res = await fetch(`/api/admin/rekap-analisis?${params}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setData(json);
      if (!initialized) {
        setFilterTA(json.taAktif ?? "");
        setFilterSemester(json.semesterAktif ?? "");
        setInitialized(true);
      }
    } catch { /* ignore */ } finally { setLoading(false); }
  }, [initialized]);

  useEffect(() => { fetchData(filterTA, filterSemester); }, [filterTA, filterSemester]);

  const handlePrint = () => window.print();

  const handleExportExcel = async () => {
    setExporting(true);
    try {
      const params = new URLSearchParams();
      if (filterTA) params.set("ta", filterTA);
      if (filterSemester) params.set("semester", filterSemester);
      const res = await fetch(`/api/admin/rekap-analisis/excel?${params}`);
      if (!res.ok) throw new Error("Gagal export");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const semSlug = filterSemester === "GANJIL" ? "gasal" : filterSemester === "GENAP" ? "genap" : "semua";
      a.href = url;
      a.download = `rekap-analisis-supervisi-${(filterTA || data?.ta || "").replace("/", "-")}-${semSlug}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      alert("Gagal mengunduh file Excel. Silakan coba lagi.");
    } finally {
      setExporting(false);
    }
  };

  if (loading) return (
    <DashboardLayout pageTitle="Rekap Analisis Supervisi" breadcrumbs={[{ label: "Admin" }, { label: "Rekap Analisis" }]}>
      <div className="flex items-center justify-center py-20 text-gray-400">
        <Loader2 className="w-6 h-6 animate-spin mr-2" /> Memuat data rekap...
      </div>
    </DashboardLayout>
  );

  const rekap = data?.rekap ?? [];
  const dist = data?.distribusi ?? [];
  const ks = data?.komponenStat;
  const semLabel = filterSemester === "GANJIL" ? "Gasal" : filterSemester === "GENAP" ? "Genap" : (data?.semester === "GANJIL" ? "Gasal" : "Genap");

  return (
    <DashboardLayout
      pageTitle="Rekap Analisis Supervisi"
      breadcrumbs={[{ label: "Admin" }, { label: "Rekap Analisis Supervisi" }]}
    >
      {/* Filter + Aksi */}
      <div className="flex items-center justify-between gap-4 mb-6 flex-wrap">
        <div className="flex items-center gap-3 flex-wrap">
          <select value={filterTA} onChange={(e) => setFilterTA(e.target.value)} className="form-select text-sm py-2 w-44">
            <option value="">Semua T.A</option>
            {(data?.taList ?? []).map((ta) => <option key={ta} value={ta}>T.A {ta}</option>)}
          </select>
          <select value={filterSemester} onChange={(e) => setFilterSemester(e.target.value)} className="form-select text-sm py-2 w-40">
            <option value="">Semua Semester</option>
            <option value="GANJIL">Semester Ganjil</option>
            <option value="GENAP">Semester Genap</option>
          </select>
        </div>
        <div className="flex items-center gap-2 print:hidden">
          <button
            onClick={handlePrint}
            className="btn bg-indigo-600 text-white hover:bg-indigo-700 flex items-center gap-2"
          >
            <Printer className="w-4 h-4" /> Cetak / PDF
          </button>
          <button
            onClick={handleExportExcel}
            disabled={exporting || loading}
            className="btn bg-emerald-600 text-white hover:bg-emerald-700 flex items-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {exporting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <FileSpreadsheet className="w-4 h-4" />
            )}
            {exporting ? "Mengunduh..." : "Export Excel"}
          </button>
        </div>
      </div>

      {/* Konten yang bisa dicetak */}
      <div ref={printRef} className="space-y-6 print:space-y-4">

        {/* HEADER */}
        <div className="card p-6 text-center border-2 border-gray-200 print:border-black">
          <h1 className="text-xl font-bold text-gray-800 uppercase tracking-wide">REKAP ANALISIS HASIL SUPERVISI PEMBELAJARAN</h1>
          <p className="text-base font-semibold text-gray-700 mt-1 uppercase">{data?.sekolah}</p>
          <p className="text-sm text-gray-500 mt-1">TAHUN PELAJARAN {filterTA || data?.ta}</p>
        </div>

        {/* A. IDENTITAS */}
        <div className="card p-6">
          <h2 className="font-bold text-gray-800 mb-4 text-sm uppercase tracking-wide border-b pb-2">A. Identitas Supervisi</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
            {[
              ["1. Semester", semLabel],
              ["2. Tahun Pelajaran", filterTA || data?.ta],
              ["3. Periode Supervisi", "Semester " + semLabel + " " + (filterTA || data?.ta)],
              ["4. Penanggung Jawab", "Kepala Sekolah"],
            ].map(([label, val]) => (
              <div key={label} className="flex gap-3">
                <span className="text-gray-500 w-44 flex-shrink-0">{label}</span>
                <span className="text-gray-700 font-medium">: {val}</span>
              </div>
            ))}
          </div>
        </div>

        {/* B. REKAPITULASI */}
        <div className="card p-6">
          <h2 className="font-bold text-gray-800 mb-4 text-sm uppercase tracking-wide border-b pb-2">B. Rekapitulasi Hasil Supervisi Seluruh Guru</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-gray-800 text-white">
                  <th className="border border-gray-600 px-2 py-2 text-center w-8">No.</th>
                  <th className="border border-gray-600 px-3 py-2 text-left min-w-[140px]">Nama Guru</th>
                  <th className="border border-gray-600 px-2 py-2 text-left min-w-[100px]">Mata Pelajaran</th>
                  <th className="border border-gray-600 px-2 py-2 text-center">Kelas/Fase</th>
                  <th className="border border-gray-600 px-2 py-2 text-center">Pra Observasi</th>
                  <th className="border border-gray-600 px-2 py-2 text-center">Observasi Kelas</th>
                  <th className="border border-gray-600 px-2 py-2 text-center">Pasca Observasi</th>
                  <th className="border border-gray-600 px-2 py-2 text-center font-bold">Nilai Akhir</th>
                  <th className="border border-gray-600 px-2 py-2 text-center">Kategori</th>
                </tr>
              </thead>
              <tbody>
                {rekap.length === 0 ? (
                  <tr><td colSpan={9} className="text-center py-8 text-gray-400 border border-gray-200">Belum ada data supervisi</td></tr>
                ) : rekap.map((r, i) => (
                  <tr key={r.nama + i} className={i % 2 === 0 ? "bg-white" : "bg-gray-50"}>
                    <td className="border border-gray-200 px-2 py-1.5 text-center text-gray-500">{r.no}</td>
                    <td className="border border-gray-200 px-3 py-1.5 font-medium text-gray-800">{r.nama}</td>
                    <td className="border border-gray-200 px-2 py-1.5 text-gray-600">{r.mapel}</td>
                    <td className="border border-gray-200 px-2 py-1.5 text-center text-gray-600">{r.kelas}</td>
                    <td className="border border-gray-200 px-2 py-1.5 text-center">{fmtVal(r.pra)}</td>
                    <td className="border border-gray-200 px-2 py-1.5 text-center">{fmtVal(r.observasi)}</td>
                    <td className="border border-gray-200 px-2 py-1.5 text-center">{fmtVal(r.pasca)}</td>
                    <td className="border border-gray-200 px-2 py-1.5 text-center font-bold text-gray-800">
                      {r.nilaiAkhir !== null ? r.nilaiAkhir.toFixed(1) : "—"}
                    </td>
                    <td className="border border-gray-200 px-2 py-1.5 text-center">
                      {r.kategori ? (
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${KATEGORI_COLOR[r.kategori] ?? "bg-gray-100 text-gray-600"}`}>
                          {r.kategori}
                        </span>
                      ) : <span className="text-gray-300">—</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
              {rekap.length > 0 && (
                <tfoot>
                  <tr className="bg-indigo-50 font-semibold">
                    <td colSpan={4} className="border border-gray-200 px-3 py-1.5 text-right text-gray-600 text-xs">Rata-rata</td>
                    <td className="border border-gray-200 px-2 py-1.5 text-center text-indigo-700">{fmtVal(ks?.pra?.rata ?? null)}</td>
                    <td className="border border-gray-200 px-2 py-1.5 text-center text-indigo-700">{fmtVal(ks?.observasi?.rata ?? null)}</td>
                    <td className="border border-gray-200 px-2 py-1.5 text-center text-indigo-700">{fmtVal(ks?.pasca?.rata ?? null)}</td>
                    <td className="border border-gray-200 px-2 py-1.5 text-center text-indigo-700 font-bold">{fmtVal(ks?.keseluruhan?.rata ?? null)}</td>
                    <td className="border border-gray-200 px-2 py-1.5 text-center">
                      {ks?.keseluruhan?.kategori && (
                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${KATEGORI_COLOR[ks.keseluruhan.kategori] ?? ""}`}>
                          {ks.keseluruhan.kategori}
                        </span>
                      )}
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
          <p className="text-[11px] text-gray-400 mt-3">
            Keterangan: Nilai Akhir = (Pra Observasi + Observasi Kelas + Pasca Observasi) ÷ 3 · Skor maksimal masing-masing komponen: 100
          </p>
        </div>

        {/* C. KRITERIA */}
        <div className="card p-6">
          <h2 className="font-bold text-gray-800 mb-4 text-sm uppercase tracking-wide border-b pb-2">C. Kriteria Hasil Supervisi</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-gray-100">
                  <th className="border border-gray-200 px-4 py-2 text-left">Rentang Nilai</th>
                  <th className="border border-gray-200 px-4 py-2 text-left">Kategori</th>
                  <th className="border border-gray-200 px-4 py-2 text-left">Rekomendasi</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ["91–100", "Sangat Baik", "Apresiasi dan pengimbasan praktik baik"],
                  ["81–90", "Baik", "Penguatan dan pengembangan kompetensi"],
                  ["71–80", "Cukup", "Pendampingan pada aspek yang belum optimal"],
                  ["≤70", "Kurang", "Pembinaan dan supervisi lanjutan (coaching dan mentoring)"],
                ].map(([rentang, kat, rek]) => (
                  <tr key={kat}>
                    <td className="border border-gray-200 px-4 py-2 text-center font-semibold">{rentang}</td>
                    <td className="border border-gray-200 px-4 py-2">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${KATEGORI_COLOR[kat] ?? ""}`}>{kat}</span>
                    </td>
                    <td className="border border-gray-200 px-4 py-2 text-gray-600 text-xs">{rek}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* D. CAPAIAN PER KOMPONEN */}
        <div className="card p-6">
          <h2 className="font-bold text-gray-800 mb-4 text-sm uppercase tracking-wide border-b pb-2">D. Rekapitulasi Capaian per Komponen</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="bg-gray-100">
                  <th className="border border-gray-200 px-3 py-2 text-center w-10">No.</th>
                  <th className="border border-gray-200 px-4 py-2 text-left">Komponen Supervisi</th>
                  <th className="border border-gray-200 px-3 py-2 text-center">Skor Maks</th>
                  <th className="border border-gray-200 px-3 py-2 text-center">Skor Min</th>
                  <th className="border border-gray-200 px-3 py-2 text-center">Rata-rata</th>
                  <th className="border border-gray-200 px-3 py-2 text-center">Kategori</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ["1", "Pra Observasi", ks?.pra],
                  ["2", "Observasi Kelas", ks?.observasi],
                  ["3", "Pasca Supervisi", ks?.pasca],
                ].map(([no, label, stat]) => (
                  <tr key={label as string}>
                    <td className="border border-gray-200 px-3 py-2 text-center text-gray-500">{no}</td>
                    <td className="border border-gray-200 px-4 py-2 font-medium text-gray-700">{label}</td>
                    <td className="border border-gray-200 px-3 py-2 text-center text-emerald-600 font-semibold">
                      {stat ? (stat as NonNullable<typeof ks.pra>).maks.toFixed(1) : "—"}
                    </td>
                    <td className="border border-gray-200 px-3 py-2 text-center text-red-500 font-semibold">
                      {stat ? (stat as NonNullable<typeof ks.pra>).min.toFixed(1) : "—"}
                    </td>
                    <td className="border border-gray-200 px-3 py-2 text-center font-bold text-gray-800">
                      {stat ? (stat as NonNullable<typeof ks.pra>).rata.toFixed(1) : "—"}
                    </td>
                    <td className="border border-gray-200 px-3 py-2 text-center">
                      {stat ? (
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${KATEGORI_COLOR[(stat as NonNullable<typeof ks.pra>).kategori] ?? ""}`}>
                          {(stat as NonNullable<typeof ks.pra>).kategori}
                        </span>
                      ) : "—"}
                    </td>
                  </tr>
                ))}
                <tr className="bg-indigo-50 font-bold">
                  <td colSpan={2} className="border border-gray-200 px-4 py-2 text-right text-gray-700">Rata-rata Keseluruhan</td>
                  <td className="border border-gray-200 px-3 py-2 text-center text-emerald-600">{ks?.keseluruhan ? ks.keseluruhan.maks.toFixed(1) : "—"}</td>
                  <td className="border border-gray-200 px-3 py-2 text-center text-red-500">{ks?.keseluruhan ? ks.keseluruhan.min.toFixed(1) : "—"}</td>
                  <td className="border border-gray-200 px-3 py-2 text-center text-indigo-700">{ks?.keseluruhan ? ks.keseluruhan.rata.toFixed(1) : "—"}</td>
                  <td className="border border-gray-200 px-3 py-2 text-center">
                    {ks?.keseluruhan && (
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${KATEGORI_COLOR[ks.keseluruhan.kategori] ?? ""}`}>
                        {ks.keseluruhan.kategori}
                      </span>
                    )}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* E. DISTRIBUSI KATEGORI */}
        <div className="card p-6">
          <h2 className="font-bold text-gray-800 mb-4 text-sm uppercase tracking-wide border-b pb-2">E. Rekapitulasi Kategori Hasil Supervisi</h2>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="bg-gray-100">
                    <th className="border border-gray-200 px-3 py-2 text-center w-10">No.</th>
                    <th className="border border-gray-200 px-4 py-2 text-left">Kategori</th>
                    <th className="border border-gray-200 px-3 py-2 text-center">Jumlah Guru</th>
                    <th className="border border-gray-200 px-3 py-2 text-center">Persentase</th>
                  </tr>
                </thead>
                <tbody>
                  {dist.map((d, i) => (
                    <tr key={d.kategori}>
                      <td className="border border-gray-200 px-3 py-2 text-center text-gray-500">{i + 1}</td>
                      <td className="border border-gray-200 px-4 py-2">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${KATEGORI_COLOR[d.kategori] ?? ""}`}>{d.kategori}</span>
                      </td>
                      <td className="border border-gray-200 px-3 py-2 text-center font-bold text-gray-700">{d.jumlah}</td>
                      <td className="border border-gray-200 px-3 py-2 text-center text-gray-600">{d.persen.toFixed(1)}%</td>
                    </tr>
                  ))}
                  <tr className="bg-gray-50 font-bold">
                    <td colSpan={2} className="border border-gray-200 px-4 py-2 text-right text-gray-700">Jumlah</td>
                    <td className="border border-gray-200 px-3 py-2 text-center text-indigo-700">
                      {dist.reduce((a, d) => a + d.jumlah, 0)}
                    </td>
                    <td className="border border-gray-200 px-3 py-2 text-center">100%</td>
                  </tr>
                </tbody>
              </table>
            </div>
            {/* Visual bar distribusi */}
            <div className="space-y-3">
              {dist.map((d) => (
                <div key={d.kategori}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-gray-600 font-medium">{d.kategori}</span>
                    <span className="text-gray-500">{d.jumlah} guru ({d.persen.toFixed(1)}%)</span>
                  </div>
                  <div className="h-6 rounded-lg bg-gray-100 overflow-hidden">
                    <div
                      className={`h-full rounded-lg flex items-center justify-end pr-2 text-[11px] font-bold text-white transition-all ${
                        d.kategori === "Sangat Baik" ? "bg-emerald-500" :
                        d.kategori === "Baik" ? "bg-blue-500" :
                        d.kategori === "Cukup" ? "bg-orange-400" : "bg-red-500"
                      }`}
                      style={{ width: `${Math.max(d.persen, 2)}%` }}
                    >
                      {d.persen > 10 ? `${d.persen.toFixed(0)}%` : ""}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* F. ANALISIS KEKUATAN */}
        <div className="card p-6">
          <h2 className="font-bold text-gray-800 mb-4 text-sm uppercase tracking-wide border-b pb-2">F. Analisis Kekuatan dan Area Pengembangan</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-gray-100">
                  <th className="border border-gray-200 px-2 py-2 w-8 text-center">No.</th>
                  <th className="border border-gray-200 px-3 py-2 text-left min-w-[100px]">Aspek</th>
                  <th className="border border-gray-200 px-3 py-2 text-left">Kekuatan / Capaian Positif</th>
                  <th className="border border-gray-200 px-3 py-2 text-left">Area Pengembangan</th>
                  <th className="border border-gray-200 px-3 py-2 text-left">Rekomendasi</th>
                </tr>
              </thead>
              <tbody>
                {[
                  {
                    no: 1, aspek: "Pra Observasi",
                    kekuatan: ["Guru telah memahami CP dan tujuan pembelajaran yang akan dicapai.", "Guru mampu menentukan materi dan metode sesuai karakteristik mata pelajaran.", "Guru menunjukkan kesiapan dalam melaksanakan pembelajaran."],
                    area: ["Pemetaan kemampuan awal murid belum optimal.", "Perencanaan pembelajaran belum sepenuhnya mengakomodasi perbedaan kebutuhan belajar murid.", "Instrumen asesmen belum dirancang secara lengkap."],
                    rekomendasi: ["Menguatkan pemahaman guru dalam menganalisis CP dan merumuskan tujuan pembelajaran.", "Mengembangkan pembelajaran yang memperhatikan kesiapan dan kebutuhan murid.", "Menyiapkan instrumen asesmen yang sesuai dengan tujuan pembelajaran."],
                  },
                  {
                    no: 2, aspek: "Observasi Kelas",
                    kekuatan: ["Guru membuka dan menutup pembelajaran dengan baik.", "Penguasaan materi dan pengelolaan kelas cukup baik.", "Guru menggunakan media pembelajaran yang relevan.", "Komunikasi antara guru dan murid terjalin positif."],
                    area: ["Partisipasi murid belum merata.", "Pembelajaran belum sepenuhnya mendorong kemampuan berpikir kritis dan kreatif.", "Pemanfaatan teknologi dan sumber belajar kontekstual masih dapat ditingkatkan.", "Umpan balik terhadap proses belajar murid belum optimal."],
                    rekomendasi: ["Menerapkan model pembelajaran aktif dan kolaboratif.", "Memberikan pertanyaan pemantik yang mendorong kemampuan berpikir tingkat tinggi.", "Mengoptimalkan media digital dan sumber belajar nyata.", "Memberikan umpan balik yang spesifik dan membangun."],
                  },
                  {
                    no: 3, aspek: "Pasca Observasi",
                    kekuatan: ["Guru mampu menyampaikan pengalaman selama proses pembelajaran.", "Guru dapat menerima masukan dari supervisor.", "Guru menunjukkan komitmen untuk meningkatkan kualitas pembelajaran."],
                    area: ["Analisis keberhasilan pembelajaran belum didukung data asesmen secara optimal.", "Refleksi belum menggali penyebab kendala pembelajaran secara mendalam.", "Tindak lanjut belum dilengkapi target dan waktu pencapaian yang jelas."],
                    rekomendasi: ["Membiasakan refleksi berdasarkan bukti pembelajaran.", "Mengidentifikasi akar permasalahan dan alternatif solusi.", "Menyusun RTL dengan target, indikator keberhasilan, dan jadwal pelaksanaan yang jelas."],
                  },
                ].map((row) => (
                  <tr key={row.no} className={`align-top ${row.no % 2 === 0 ? "bg-gray-50" : "bg-white"}`}>
                    <td className="border border-gray-200 px-2 py-2 text-center text-gray-500">{row.no}</td>
                    <td className="border border-gray-200 px-3 py-2 font-semibold text-gray-700">{row.aspek}</td>
                    <td className="border border-gray-200 px-3 py-2">
                      <ol className="list-decimal list-inside space-y-1">
                        {row.kekuatan.map((k, i) => <li key={i} className="text-gray-600">{k}</li>)}
                      </ol>
                    </td>
                    <td className="border border-gray-200 px-3 py-2">
                      <ol className="list-decimal list-inside space-y-1">
                        {row.area.map((a, i) => <li key={i} className="text-gray-600">{a}</li>)}
                      </ol>
                    </td>
                    <td className="border border-gray-200 px-3 py-2">
                      <ol className="list-decimal list-inside space-y-1">
                        {row.rekomendasi.map((r, i) => <li key={i} className="text-gray-600">{r}</li>)}
                      </ol>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* G. RTL */}
        <div className="card p-6">
          <h2 className="font-bold text-gray-800 mb-4 text-sm uppercase tracking-wide border-b pb-2">H. Rencana Tindak Lanjut Hasil Supervisi</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-gray-100">
                  <th className="border border-gray-200 px-2 py-2 w-8 text-center">No.</th>
                  <th className="border border-gray-200 px-3 py-2 text-left">Permasalahan / Area Pengembangan</th>
                  <th className="border border-gray-200 px-3 py-2 text-left">Bentuk Tindak Lanjut</th>
                  <th className="border border-gray-200 px-3 py-2 text-left">Sasaran</th>
                  <th className="border border-gray-200 px-3 py-2 text-left">Waktu</th>
                  <th className="border border-gray-200 px-3 py-2 text-left">Indikator Keberhasilan</th>
                </tr>
              </thead>
              <tbody>
                {[
                  { masalah: "Perencanaan pembelajaran belum sepenuhnya memperhatikan kebutuhan dan kemampuan awal murid.", tl: "Coaching individu dan pendampingan penyusunan modul ajar.", sasaran: "Guru yang disupervisi", waktu: "Minggu ke-1 setelah supervisi", indikator: "Guru mampu menyusun perencanaan pembelajaran yang memuat tujuan jelas, pemetaan kemampuan awal murid, dan strategi sesuai kebutuhan." },
                  { masalah: "Pembelajaran masih didominasi aktivitas guru sehingga keterlibatan murid belum merata.", tl: "Diskusi dan berbagi praktik baik melalui komunitas belajar.", sasaran: "Guru yang disupervisi", waktu: "Minggu ke-2 setelah supervisi", indikator: "Guru menerapkan strategi pembelajaran aktif dan kolaboratif serta memberikan kesempatan kepada seluruh murid untuk berpartisipasi." },
                  { masalah: "Penerapan asesmen formatif dan pemberian umpan balik belum optimal.", tl: "Workshop/penguatan asesmen pembelajaran dan pendampingan penyusunan instrumen.", sasaran: "Guru yang disupervisi", waktu: "Minggu ke-2 atau ke-3", indikator: "Guru mampu menggunakan instrumen asesmen formatif, memberikan umpan balik konstruktif, dan memanfaatkan hasil asesmen." },
                  { masalah: "Refleksi pembelajaran belum didasarkan pada bukti ketercapaian tujuan pembelajaran.", tl: "Coaching pasca observasi dan pendampingan refleksi.", sasaran: "Guru yang disupervisi", waktu: "Setelah kegiatan supervisi", indikator: "Guru mampu melakukan refleksi berdasarkan hasil observasi dan asesmen serta menyusun rencana perbaikan yang spesifik dan terukur." },
                  { masalah: "Belum optimalnya pemanfaatan media pembelajaran digital dan sumber belajar kontekstual.", tl: "IHT atau berbagi praktik baik pemanfaatan teknologi pembelajaran.", sasaran: "Guru yang membutuhkan penguatan", waktu: "Bulan berikutnya", indikator: "Guru mampu menggunakan minimal satu media atau sumber belajar digital yang relevan untuk mendukung pencapaian tujuan pembelajaran." },
                ].map((r, i) => (
                  <tr key={i} className={i % 2 === 0 ? "bg-white align-top" : "bg-gray-50 align-top"}>
                    <td className="border border-gray-200 px-2 py-2 text-center text-gray-500">{i + 1}</td>
                    <td className="border border-gray-200 px-3 py-2 text-gray-600">{r.masalah}</td>
                    <td className="border border-gray-200 px-3 py-2 text-gray-600">{r.tl}</td>
                    <td className="border border-gray-200 px-3 py-2 text-gray-600">{r.sasaran}</td>
                    <td className="border border-gray-200 px-3 py-2 text-gray-600 whitespace-nowrap">{r.waktu}</td>
                    <td className="border border-gray-200 px-3 py-2 text-gray-600">{r.indikator}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* I. KESIMPULAN */}
        <div className="card p-6">
          <h2 className="font-bold text-gray-800 mb-4 text-sm uppercase tracking-wide border-b pb-2">I. Kesimpulan Hasil Supervisi</h2>
          <div className="text-sm text-gray-600 space-y-2">
            {[
              `Secara umum, pelaksanaan pembelajaran di ${data?.sekolah ?? "sekolah"} menunjukkan capaian rata-rata ${fmtVal(ks?.keseluruhan?.rata ?? null)} dengan kategori ${ks?.keseluruhan?.kategori ?? "—"}.`,
              `Aspek yang telah dilaksanakan dengan baik adalah perencanaan pembelajaran, penguasaan materi, dan komunikasi antara guru dan murid.`,
              `Aspek yang masih perlu ditingkatkan adalah asesmen formatif, pembelajaran berpusat pada murid, dan pemanfaatan teknologi pembelajaran.`,
              `Upaya tindak lanjut yang perlu dilakukan meliputi coaching individu, workshop asesmen, dan supervisi lanjutan bagi guru yang memerlukan pembinaan.`,
              `Hasil supervisi akan digunakan sebagai dasar penyusunan program peningkatan kompetensi guru dan peningkatan mutu pembelajaran.`,
            ].map((p, i) => (
              <p key={i}>{i + 1}. {p}</p>
            ))}
          </div>
        </div>

        {/* J. PENGESAHAN */}
        <div className="card p-6">
          <h2 className="font-bold text-gray-800 mb-6 text-sm uppercase tracking-wide border-b pb-2">J. Pengesahan</h2>
          <div className="text-sm text-gray-600 mb-6">
            Kras, ................... {new Date().getFullYear()}
          </div>
          <div className="grid grid-cols-2 gap-8">
            <div className="text-center">
              <p className="text-sm font-medium text-gray-700 mb-16">Mengetahui, Kepala Sekolah</p>
              <div className="border-b border-gray-400 mx-8 mb-1"></div>
              <p className="text-sm font-semibold text-gray-800">Jatmiko, M.Pd.</p>
              <p className="text-xs text-gray-500">NIP. ................................</p>
            </div>
            <div className="text-center">
              <p className="text-sm font-medium text-gray-700 mb-16">Koordinator/Tim Supervisi</p>
              <div className="border-b border-gray-400 mx-8 mb-1"></div>
              <p className="text-sm font-semibold text-gray-800">........................................</p>
              <p className="text-xs text-gray-500">NIP. ................................</p>
            </div>
          </div>
        </div>

      </div>

      {/* Print styles */}
      <style>{`
        @media print {
          nav, aside, header, .print\\:hidden { display: none !important; }
          body { background: white !important; }
          .card { box-shadow: none !important; border: 1px solid #e5e7eb !important; break-inside: avoid; }
          table { font-size: 10px !important; }
          th, td { padding: 4px 6px !important; }
        }
      `}</style>
    </DashboardLayout>
  );
}
