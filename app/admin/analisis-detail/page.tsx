"use client";

import { useCallback, useEffect, useState } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { Loader2, ChevronDown, ChevronRight, AlertTriangle, TrendingUp, Users, BarChart2, FileSpreadsheet } from "lucide-react";

// ─── Tipe ──────────────────────────────────────────────────────────────────
interface KomponenSkor { kode: string; label: string; nilai: number | null; kategori: string | null }
interface DimensiSkor  { dimensi: string; nilai: number | null }
interface RtlItem      { aspek: string; temuan: string; rencana: string; target: string | null; statusMonitoring: string }
interface Konferensi   { nomorPertanyaan: number; pertanyaan: string; jawaban: string | null }

interface GuruDetail {
  id: string; nama: string; mapel: string; kelas: string;
  nilaiPra: number | null; nilaiObs: number | null; nilaiPasca: number | null; nilaiAkhir: number | null;
  kategori: string | null; punya: boolean;
  praKomp: KomponenSkor[]; obsKomp: KomponenSkor[]; obsDimensi: DimensiSkor[]; pascaKomp: KomponenSkor[];
  rtl: RtlItem[]; konferensi: Konferensi[];
}

interface AgregatItem { kode: string; label: string; rata: number | null; kategori: string | null; jumlahGuru: number }
interface AgregatDimensi { dimensi: string; rata: number | null; kategori: string | null }

interface AnalisisData {
  guru: GuruDetail[];
  agregatPra: AgregatItem[];
  agregatObs: AgregatItem[];
  agregatPasca: AgregatItem[];
  agregatDimensi: AgregatDimensi[];
  taList: string[]; taAktif: string; semesterAktif: string; ta: string; semester: string;
}

// ─── Helpers ───────────────────────────────────────────────────────────────
const KAT_BG: Record<string, string> = {
  "Sangat Baik": "bg-emerald-100 text-emerald-700 border-emerald-200",
  "Baik":        "bg-blue-100 text-blue-700 border-blue-200",
  "Cukup":       "bg-amber-100 text-amber-700 border-amber-200",
  "Kurang":      "bg-red-100 text-red-700 border-red-200",
};

// Warna heatmap berdasarkan nilai 0–100
function heatBg(nilai: number | null): string {
  if (nilai === null) return "#F3F4F6";
  if (nilai >= 91) return "#10b981";
  if (nilai >= 81) return "#60a5fa";
  if (nilai >= 71) return "#fbbf24";
  if (nilai >= 61) return "#fb923c";
  return "#ef4444";
}

function fmt(v: number | null) { return v !== null ? v.toFixed(1) : "—"; }

function ProgressBar({ nilai }: { nilai: number | null }) {
  const pct = nilai ?? 0;
  const color = nilai === null ? "bg-gray-200" : nilai >= 91 ? "bg-emerald-500" : nilai >= 81 ? "bg-blue-500" : nilai >= 71 ? "bg-amber-500" : "bg-red-500";
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-2 rounded-full bg-gray-100 overflow-hidden">
        <div className={`h-full rounded-full ${color} transition-all`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs font-semibold w-10 text-right text-gray-700">{fmt(nilai)}</span>
    </div>
  );
}

function Badge({ kat }: { kat: string | null }) {
  if (!kat) return <span className="text-gray-300 text-xs">—</span>;
  return <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${KAT_BG[kat] ?? "bg-gray-100 text-gray-500"}`}>{kat}</span>;
}

// ─── Kartu Komponen Terlemah ───────────────────────────────────────────────
function KartuLemah({ items, judul, icon }: { items: AgregatItem[]; judul: string; icon: React.ReactNode }) {
  const lemah = items.filter((i) => i.rata !== null).slice(0, 5);
  return (
    <div className="card">
      <div className="card-header flex items-center gap-2">
        {icon}
        <div>
          <h3 className="font-bold text-gray-800 text-sm">{judul}</h3>
          <p className="text-gray-400 text-xs">5 komponen nilai terendah</p>
        </div>
      </div>
      <div className="card-body space-y-3">
        {lemah.length === 0 ? (
          <p className="text-xs text-gray-400 text-center py-4">Belum ada data</p>
        ) : lemah.map((item) => (
          <div key={item.kode}>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-gray-600 font-medium truncate pr-2 max-w-[70%]" title={item.label}>
                {item.label}
              </span>
              <Badge kat={item.kategori} />
            </div>
            <ProgressBar nilai={item.rata} />
            <p className="text-[10px] text-gray-400 mt-0.5">{item.jumlahGuru} guru tersupervisi</p>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Heatmap Guru × Komponen ──────────────────────────────────────────────
function HeatmapTable({
  guru, komponen, getVal, judul,
}: {
  guru: GuruDetail[];
  komponen: AgregatItem[];
  getVal: (g: GuruDetail, kode: string) => number | null;
  judul: string;
}) {
  const aktif = guru.filter((g) => g.punya);
  if (aktif.length === 0 || komponen.length === 0) return (
    <p className="text-xs text-gray-400 text-center py-6">Belum ada data supervisi</p>
  );
  return (
    <div>
      <h4 className="text-xs font-bold text-gray-700 mb-2 uppercase tracking-wide">{judul}</h4>
      <div className="overflow-x-auto">
        <table className="text-[11px] border-collapse w-full min-w-max">
          <thead>
            <tr>
              <th className="text-left px-2 py-1.5 font-semibold text-gray-600 bg-gray-50 border border-gray-200 sticky left-0 z-10 min-w-[140px]">Guru</th>
              {komponen.map((k) => (
                <th key={k.kode} className="px-1 py-1.5 font-semibold text-gray-600 bg-gray-50 border border-gray-200 min-w-[52px] text-center" title={k.label}>
                  {k.kode}
                </th>
              ))}
              <th className="px-2 py-1.5 font-semibold text-gray-600 bg-gray-50 border border-gray-200 min-w-[56px] text-center">Rata</th>
            </tr>
          </thead>
          <tbody>
            {aktif.map((g) => {
              const vals = komponen.map((k) => getVal(g, k.kode));
              const ada  = vals.filter((v): v is number => v !== null);
              const rata = ada.length > 0 ? ada.reduce((a, b) => a + b, 0) / ada.length : null;
              return (
                <tr key={g.id} className="hover:bg-gray-50">
                  <td className="px-2 py-1 border border-gray-200 font-medium text-gray-700 sticky left-0 bg-white z-10 max-w-[140px]">
                    <p className="truncate">{g.nama.split(",")[0]}</p>
                    <p className="text-[10px] text-gray-400 truncate">{g.mapel}</p>
                  </td>
                  {vals.map((v, i) => (
                    <td
                      key={i}
                      className="border border-white text-center font-semibold"
                      style={{ backgroundColor: heatBg(v), color: v !== null ? "white" : "#9ca3af" }}
                      title={komponen[i].label + ": " + fmt(v)}
                    >
                      {fmt(v)}
                    </td>
                  ))}
                  <td className="px-2 py-1 border border-gray-200 text-center font-bold" style={{ backgroundColor: heatBg(rata), color: rata !== null ? "white" : "#9ca3af" }}>
                    {fmt(rata)}
                  </td>
                </tr>
              );
            })}
            {/* Baris rata-rata agregat */}
            <tr className="bg-gray-800">
              <td className="px-2 py-1 border border-gray-700 font-bold text-white text-xs sticky left-0 bg-gray-800 z-10">Rata-rata</td>
              {komponen.map((k) => (
                <td key={k.kode} className="border border-gray-700 text-center text-white font-bold text-xs"
                    style={{ backgroundColor: heatBg(k.rata) }}>
                  {fmt(k.rata)}
                </td>
              ))}
              <td className="border border-gray-700 text-center text-white font-bold text-xs bg-gray-700" />
            </tr>
          </tbody>
        </table>
      </div>
      {/* Legenda */}
      <div className="flex gap-3 mt-2 flex-wrap">
        {[["≥91", "#10b981", "Sangat Baik"], ["81–90", "#60a5fa", "Baik"], ["71–80", "#fbbf24", "Cukup"], ["61–70", "#fb923c", "Perlu Perhatian"], ["<61", "#ef4444", "Kurang"]].map(([r, c, l]) => (
          <div key={l} className="flex items-center gap-1">
            <div className="w-3 h-3 rounded-sm" style={{ backgroundColor: c }} />
            <span className="text-[10px] text-gray-500">{r} ({l})</span>
          </div>
        ))}
        <div className="flex items-center gap-1"><div className="w-3 h-3 rounded-sm bg-gray-200 border" /><span className="text-[10px] text-gray-400">Belum disupervisi</span></div>
      </div>
    </div>
  );
}

// ─── Baris Detail Guru (expand/collapse) ──────────────────────────────────
function BarisGuru({ g }: { g: GuruDetail }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <tr className={`hover:bg-gray-50 cursor-pointer ${!g.punya ? "opacity-50" : ""}`} onClick={() => g.punya && setOpen((v) => !v)}>
        <td className="border border-gray-200 px-3 py-2">
          <div className="flex items-center gap-1">
            {g.punya ? (open ? <ChevronDown className="w-3 h-3 text-gray-400" /> : <ChevronRight className="w-3 h-3 text-gray-400" />) : null}
            <div>
              <p className="font-semibold text-gray-800 text-xs">{g.nama}</p>
              <p className="text-gray-400 text-[10px]">{g.mapel}</p>
            </div>
          </div>
        </td>
        <td className="border border-gray-200 px-2 py-2 text-center text-xs">{fmt(g.nilaiPra)}</td>
        <td className="border border-gray-200 px-2 py-2 text-center text-xs">{fmt(g.nilaiObs)}</td>
        <td className="border border-gray-200 px-2 py-2 text-center text-xs">{fmt(g.nilaiPasca)}</td>
        <td className="border border-gray-200 px-2 py-2 text-center">
          <span className={`text-sm font-bold ${g.nilaiAkhir !== null ? (g.nilaiAkhir >= 81 ? "text-blue-600" : g.nilaiAkhir >= 71 ? "text-amber-600" : "text-red-600") : "text-gray-300"}`}>
            {fmt(g.nilaiAkhir)}
          </span>
        </td>
        <td className="border border-gray-200 px-2 py-2 text-center"><Badge kat={g.kategori} /></td>
      </tr>
      {open && g.punya && (
        <tr>
          <td colSpan={6} className="border border-gray-200 bg-gray-50 p-4">
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
              {/* Pra */}
              <div className="bg-white rounded-lg border p-3">
                <h5 className="text-xs font-bold text-gray-700 mb-2 pb-1 border-b">📋 Pra Observasi — Komponen</h5>
                <div className="space-y-1.5">
                  {g.praKomp.length === 0 ? <p className="text-xs text-gray-400">Belum ada data</p> :
                    g.praKomp.map((k) => (
                      <div key={k.kode}>
                        <div className="flex justify-between text-[11px] mb-0.5">
                          <span className="text-gray-600 truncate pr-1 max-w-[75%]" title={k.label}>{k.label}</span>
                          <span className={`font-semibold ${k.nilai && k.nilai < 71 ? "text-red-600" : "text-gray-700"}`}>{fmt(k.nilai)}</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-gray-100 overflow-hidden">
                          <div className="h-full rounded-full transition-all" style={{ width: `${k.nilai ?? 0}%`, backgroundColor: heatBg(k.nilai) }} />
                        </div>
                      </div>
                    ))
                  }
                </div>
                {g.konferensi.length > 0 && (
                  <details className="mt-3">
                    <summary className="text-[11px] font-semibold text-gray-600 cursor-pointer">💬 Konferensi Awal ({g.konferensi.length} pertanyaan)</summary>
                    <div className="mt-2 space-y-2">
                      {g.konferensi.map((kf) => (
                        <div key={kf.nomorPertanyaan} className="text-[11px]">
                          <p className="text-gray-600 font-medium">{kf.nomorPertanyaan}. {kf.pertanyaan}</p>
                          <p className="text-gray-500 ml-3 mt-0.5 italic">{kf.jawaban || <span className="text-gray-300">Belum dijawab</span>}</p>
                        </div>
                      ))}
                    </div>
                  </details>
                )}
              </div>

              {/* Observasi */}
              <div className="bg-white rounded-lg border p-3">
                <h5 className="text-xs font-bold text-gray-700 mb-2 pb-1 border-b">👁 Observasi Kelas — Komponen & Dimensi</h5>
                <div className="space-y-1.5 mb-3">
                  {g.obsKomp.length === 0 ? <p className="text-xs text-gray-400">Belum ada data</p> :
                    g.obsKomp.map((k) => (
                      <div key={k.kode}>
                        <div className="flex justify-between text-[11px] mb-0.5">
                          <span className="text-gray-600 truncate pr-1 max-w-[75%]" title={k.label}>{k.label}</span>
                          <span className={`font-semibold ${k.nilai && k.nilai < 71 ? "text-red-600" : "text-gray-700"}`}>{fmt(k.nilai)}</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-gray-100 overflow-hidden">
                          <div className="h-full rounded-full" style={{ width: `${k.nilai ?? 0}%`, backgroundColor: heatBg(k.nilai) }} />
                        </div>
                      </div>
                    ))
                  }
                </div>
                {g.obsDimensi.length > 0 && (
                  <>
                    <p className="text-[11px] font-semibold text-gray-500 mb-1">Per Dimensi:</p>
                    <div className="grid grid-cols-2 gap-1">
                      {g.obsDimensi.map((d) => (
                        <div key={d.dimensi} className="text-[11px] flex justify-between items-center px-2 py-1 rounded" style={{ backgroundColor: heatBg(d.nilai) + "22", border: `1px solid ${heatBg(d.nilai)}44` }}>
                          <span className="font-medium text-gray-700">{d.dimensi}</span>
                          <span className="font-bold" style={{ color: heatBg(d.nilai) }}>{fmt(d.nilai)}</span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>

              {/* Pasca */}
              <div className="bg-white rounded-lg border p-3">
                <h5 className="text-xs font-bold text-gray-700 mb-2 pb-1 border-b">🔍 Pasca Supervisi — Komponen & RTL</h5>
                <div className="space-y-1.5 mb-3">
                  {g.pascaKomp.length === 0 ? <p className="text-xs text-gray-400">Belum ada data</p> :
                    g.pascaKomp.map((k) => (
                      <div key={k.kode}>
                        <div className="flex justify-between text-[11px] mb-0.5">
                          <span className="text-gray-600 truncate pr-1 max-w-[75%]" title={k.label}>{k.label}</span>
                          <span className={`font-semibold ${k.nilai && k.nilai < 71 ? "text-red-600" : "text-gray-700"}`}>{fmt(k.nilai)}</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-gray-100 overflow-hidden">
                          <div className="h-full rounded-full" style={{ width: `${k.nilai ?? 0}%`, backgroundColor: heatBg(k.nilai) }} />
                        </div>
                      </div>
                    ))
                  }
                </div>
                {g.rtl.length > 0 && (
                  <details className="mt-2">
                    <summary className="text-[11px] font-semibold text-gray-600 cursor-pointer">📌 RTL ({g.rtl.length} item)</summary>
                    <div className="mt-2 space-y-2">
                      {g.rtl.map((r, i) => (
                        <div key={i} className="text-[11px] bg-gray-50 rounded p-2 border">
                          <p className="font-semibold text-gray-700">{r.aspek}</p>
                          <p className="text-gray-500">Temuan: {r.temuan}</p>
                          <p className="text-gray-600">→ {r.rencana}</p>
                          <span className={`inline-block mt-1 px-1.5 py-0.5 rounded text-[10px] font-semibold ${r.statusMonitoring === "SELESAI" ? "bg-emerald-100 text-emerald-700" : r.statusMonitoring === "PROSES" ? "bg-blue-100 text-blue-700" : "bg-gray-100 text-gray-500"}`}>
                            {r.statusMonitoring}
                          </span>
                        </div>
                      ))}
                    </div>
                  </details>
                )}
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

// ─── HALAMAN UTAMA ─────────────────────────────────────────────────────────
export default function AnalisisDetailPage() {
  const [data, setData] = useState<AnalisisData | null>(null);
  const [loading, setLoading] = useState(true);
  const [filterTA, setFilterTA] = useState("");
  const [filterSemester, setFilterSemester] = useState("");
  const [initialized, setInitialized] = useState(false);
  const [tab, setTab] = useState<"ringkasan" | "pra" | "obs" | "pasca" | "guru">("ringkasan");
  const [exporting, setExporting] = useState(false);

  const handleExport = async () => {
    setExporting(true);
    try {
      const p = new URLSearchParams();
      if (filterTA) p.set("ta", filterTA);
      if (filterSemester) p.set("semester", filterSemester);
      const res = await fetch(`/api/admin/analisis-detail/excel?${p}`);
      if (!res.ok) throw new Error("Gagal");
      const blob = await res.blob();
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement("a");
      a.href = url;
      a.download = `analisis-detail-supervisi-${(filterTA||data?.ta||"").replace("/","-")}-${filterSemester==="GANJIL"?"gasal":"genap"}.xlsx`;
      a.click(); URL.revokeObjectURL(url);
    } catch { alert("Gagal mengunduh. Coba lagi."); }
    finally { setExporting(false); }
  };

  const fetchData = useCallback(async (ta: string, sem: string) => {
    setLoading(true);
    try {
      const p = new URLSearchParams();
      if (ta) p.set("ta", ta);
      if (sem) p.set("semester", sem);
      const res = await fetch(`/api/admin/analisis-detail?${p}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setData(json);
      if (!initialized) {
        setFilterTA(json.taAktif ?? "");
        setFilterSemester(json.semesterAktif ?? "");
        setInitialized(true);
      }
    } catch { /* ignore */ } finally { setLoading(false); }
  }, [initialized]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { fetchData(filterTA, filterSemester); }, [filterTA, filterSemester]); // eslint-disable-line react-hooks/exhaustive-deps

  const guruAktif = data?.guru.filter((g) => g.punya) ?? [];
  const totalGuru = data?.guru.length ?? 0;

  const semLabel = filterSemester === "GANJIL" ? "Gasal" : filterSemester === "GENAP" ? "Genap" : (data?.semester === "GANJIL" ? "Gasal" : "Genap");

  return (
    <DashboardLayout
      pageTitle="Analisis Detail Supervisi"
      breadcrumbs={[{ label: "Admin" }, { label: "Analisis Detail" }]}
    >
      {/* ── Filter ── */}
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
        <div className="text-xs text-gray-500 bg-gray-100 px-3 py-1.5 rounded-lg">
          T.A {filterTA || data?.ta} · Semester {semLabel} · {guruAktif.length}/{totalGuru} guru tersupervisi
        </div>
        <button onClick={handleExport} disabled={exporting||loading}
          className="btn bg-emerald-600 text-white hover:bg-emerald-700 flex items-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed print:hidden">
          {exporting ? <Loader2 className="w-4 h-4 animate-spin"/> : <FileSpreadsheet className="w-4 h-4"/>}
          {exporting ? "Mengunduh..." : "Export Excel"}
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20 text-gray-400">
          <Loader2 className="w-6 h-6 animate-spin mr-2" /> Memuat analisis...
        </div>
      ) : (
        <>
          {/* ── Tab ── */}
          <div className="flex gap-1 mb-6 border-b border-gray-200 overflow-x-auto">
            {([
              ["ringkasan", "📊 Ringkasan"],
              ["pra",       "📋 Pra Observasi"],
              ["obs",       "👁 Observasi Kelas"],
              ["pasca",     "🔍 Pasca Supervisi"],
              ["guru",      "👩‍🏫 Per Guru"],
            ] as const).map(([key, lbl]) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={`px-4 py-2.5 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${tab === key ? "border-indigo-600 text-indigo-600" : "border-transparent text-gray-500 hover:text-gray-700"}`}
              >
                {lbl}
              </button>
            ))}
          </div>

          {/* ═══════════════════════════════════════════════════════════════
              TAB: RINGKASAN
          ═══════════════════════════════════════════════════════════════ */}
          {tab === "ringkasan" && (
            <div className="space-y-6">
              {/* Stat cards */}
              <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
                {[
                  { label: "Total Guru", val: totalGuru, sub: "Aktif di sekolah", icon: <Users className="w-5 h-5" />, color: "bg-indigo-500" },
                  { label: "Sudah Supervisi", val: guruAktif.length, sub: `${((guruAktif.length / Math.max(totalGuru, 1)) * 100).toFixed(0)}% dari total guru`, icon: <BarChart2 className="w-5 h-5" />, color: "bg-emerald-500" },
                  { label: "Perlu Perhatian", val: data?.guru.filter(g => g.nilaiAkhir !== null && g.nilaiAkhir < 71).length ?? 0, sub: "Nilai akhir < 71", icon: <AlertTriangle className="w-5 h-5" />, color: "bg-amber-500" },
                  { label: "Sangat Baik", val: data?.guru.filter(g => g.kategori === "Sangat Baik").length ?? 0, sub: "Nilai akhir ≥ 91", icon: <TrendingUp className="w-5 h-5" />, color: "bg-blue-500" },
                ].map((s, i) => (
                  <div key={i} className="card p-4 flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-xl ${s.color} text-white flex items-center justify-center flex-shrink-0`}>{s.icon}</div>
                    <div>
                      <p className="text-xs text-gray-500">{s.label}</p>
                      <p className="text-2xl font-bold text-gray-800">{s.val}</p>
                      <p className="text-[10px] text-gray-400">{s.sub}</p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Dimensi Observasi (radar-style bar) */}
              {(data?.agregatDimensi.length ?? 0) > 0 && (
                <div className="card p-5">
                  <h3 className="font-bold text-gray-800 text-sm mb-4">Rata-rata Nilai per Dimensi Observasi</h3>
                  <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
                    {data!.agregatDimensi.map((d) => (
                      <div key={d.dimensi} className="text-center">
                        <div className="relative w-16 h-16 mx-auto mb-2">
                          <svg viewBox="0 0 36 36" className="w-16 h-16 -rotate-90">
                            <circle cx="18" cy="18" r="15.9" fill="none" stroke="#f3f4f6" strokeWidth="3" />
                            <circle cx="18" cy="18" r="15.9" fill="none"
                              stroke={heatBg(d.rata)} strokeWidth="3"
                              strokeDasharray={`${(d.rata ?? 0) * 0.999} 100`}
                              strokeLinecap="round" />
                          </svg>
                          <div className="absolute inset-0 flex items-center justify-center">
                            <span className="text-xs font-bold text-gray-700">{fmt(d.rata)}</span>
                          </div>
                        </div>
                        <p className="text-xs font-semibold text-gray-700">{d.dimensi}</p>
                        <Badge kat={d.kategori} />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Kartu 3 komponen terlemah */}
              <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
                <KartuLemah items={data?.agregatPra ?? []} judul="Pra Observasi — Komponen Terlemah" icon={<span className="text-lg">📋</span>} />
                <KartuLemah items={data?.agregatObs ?? []} judul="Observasi Kelas — Komponen Terlemah" icon={<span className="text-lg">👁</span>} />
                <KartuLemah items={data?.agregatPasca ?? []} judul="Pasca Supervisi — Komponen Terlemah" icon={<span className="text-lg">🔍</span>} />
              </div>
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════════════
              TAB: PRA OBSERVASI
          ═══════════════════════════════════════════════════════════════ */}
          {tab === "pra" && (
            <div className="space-y-6">
              <div className="card p-5">
                <h3 className="font-bold text-gray-800 text-sm mb-1">Rata-rata Nilai per Komponen — Pra Observasi (Telaah RPP/RPM & Konferensi)</h3>
                <p className="text-xs text-gray-400 mb-4">10 komponen · 45 indikator · skor maks 180. Urut dari nilai terendah.</p>
                <div className="space-y-3">
                  {(data?.agregatPra ?? []).map((k) => (
                    <div key={k.kode} className="flex items-center gap-3">
                      <span className="text-xs font-bold text-gray-500 w-6 text-right">{k.kode}</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between text-xs mb-0.5">
                          <span className="text-gray-600 truncate pr-2">{k.label}</span>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            <Badge kat={k.kategori} />
                            <span className="font-bold text-gray-700 w-10 text-right">{fmt(k.rata)}</span>
                          </div>
                        </div>
                        <div className="h-3 rounded-full bg-gray-100 overflow-hidden">
                          <div className="h-full rounded-full transition-all" style={{ width: `${k.rata ?? 0}%`, backgroundColor: heatBg(k.rata) }} />
                        </div>
                        <p className="text-[10px] text-gray-400 mt-0.5">{k.jumlahGuru} guru tersupervisi</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="card p-5">
                <h3 className="font-bold text-gray-800 text-sm mb-3">Heatmap Guru × Komponen Pra Observasi</h3>
                <HeatmapTable
                  guru={data?.guru ?? []}
                  komponen={data?.agregatPra ?? []}
                  getVal={(g, kode) => g.praKomp.find((k) => k.kode === kode)?.nilai ?? null}
                  judul="Tiap sel = nilai 0–100 per komponen"
                />
              </div>
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════════════
              TAB: OBSERVASI KELAS
          ═══════════════════════════════════════════════════════════════ */}
          {tab === "obs" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                <div className="card p-5">
                  <h3 className="font-bold text-gray-800 text-sm mb-1">Rata-rata per Komponen — Observasi Kelas</h3>
                  <p className="text-xs text-gray-400 mb-4">6 komponen · 44 indikator · skor maks 176.</p>
                  <div className="space-y-3">
                    {(data?.agregatObs ?? []).map((k) => (
                      <div key={k.kode} className="flex items-center gap-3">
                        <span className="text-xs font-bold text-gray-500 w-6 text-right">{k.kode}</span>
                        <div className="flex-1 min-w-0">
                          <div className="flex justify-between text-xs mb-0.5">
                            <span className="text-gray-600 truncate pr-2">{k.label}</span>
                            <div className="flex items-center gap-2 flex-shrink-0">
                              <Badge kat={k.kategori} />
                              <span className="font-bold text-gray-700 w-10 text-right">{fmt(k.rata)}</span>
                            </div>
                          </div>
                          <div className="h-3 rounded-full bg-gray-100 overflow-hidden">
                            <div className="h-full rounded-full" style={{ width: `${k.rata ?? 0}%`, backgroundColor: heatBg(k.rata) }} />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="card p-5">
                  <h3 className="font-bold text-gray-800 text-sm mb-1">Rata-rata per Dimensi</h3>
                  <p className="text-xs text-gray-400 mb-4">BBM · 3M · Literasi · Numerasi · Asesmen · Umum</p>
                  <div className="space-y-3">
                    {(data?.agregatDimensi ?? []).map((d) => (
                      <div key={d.dimensi} className="flex items-center gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex justify-between text-xs mb-0.5">
                            <span className="font-semibold text-gray-700">{d.dimensi}</span>
                            <div className="flex items-center gap-2">
                              <Badge kat={d.kategori} />
                              <span className="font-bold text-gray-700 w-10 text-right">{fmt(d.rata)}</span>
                            </div>
                          </div>
                          <div className="h-4 rounded-full bg-gray-100 overflow-hidden">
                            <div className="h-full rounded-full flex items-center justify-end pr-2 text-[10px] font-bold text-white"
                              style={{ width: `${d.rata ?? 0}%`, backgroundColor: heatBg(d.rata) }}>
                              {(d.rata ?? 0) > 15 ? fmt(d.rata) : ""}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <div className="card p-5">
                <h3 className="font-bold text-gray-800 text-sm mb-3">Heatmap Guru × Komponen Observasi Kelas</h3>
                <HeatmapTable
                  guru={data?.guru ?? []}
                  komponen={data?.agregatObs ?? []}
                  getVal={(g, kode) => g.obsKomp.find((k) => k.kode === kode)?.nilai ?? null}
                  judul="Tiap sel = nilai 0–100 per komponen"
                />
              </div>
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════════════
              TAB: PASCA SUPERVISI
          ═══════════════════════════════════════════════════════════════ */}
          {tab === "pasca" && (
            <div className="space-y-6">
              <div className="card p-5">
                <h3 className="font-bold text-gray-800 text-sm mb-1">Rata-rata per Komponen — Pasca Supervisi (Refleksi, Umpan Balik & RTL)</h3>
                <p className="text-xs text-gray-400 mb-4">5 komponen · 27 indikator · skor maks 108.</p>
                <div className="space-y-3">
                  {(data?.agregatPasca ?? []).map((k) => (
                    <div key={k.kode} className="flex items-center gap-3">
                      <span className="text-xs font-bold text-gray-500 w-10 text-right">{k.kode}</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between text-xs mb-0.5">
                          <span className="text-gray-600 truncate pr-2">{k.label}</span>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            <Badge kat={k.kategori} />
                            <span className="font-bold text-gray-700 w-10 text-right">{fmt(k.rata)}</span>
                          </div>
                        </div>
                        <div className="h-3 rounded-full bg-gray-100 overflow-hidden">
                          <div className="h-full rounded-full" style={{ width: `${k.rata ?? 0}%`, backgroundColor: heatBg(k.rata) }} />
                        </div>
                        <p className="text-[10px] text-gray-400 mt-0.5">{k.jumlahGuru} guru tersupervisi</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="card p-5">
                <h3 className="font-bold text-gray-800 text-sm mb-3">Heatmap Guru × Komponen Pasca Supervisi</h3>
                <HeatmapTable
                  guru={data?.guru ?? []}
                  komponen={data?.agregatPasca ?? []}
                  getVal={(g, kode) => g.pascaKomp.find((k) => k.kode === kode)?.nilai ?? null}
                  judul="Tiap sel = nilai 0–100 per komponen"
                />
              </div>
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════════════
              TAB: PER GURU
          ═══════════════════════════════════════════════════════════════ */}
          {tab === "guru" && (
            <div className="card">
              <div className="card-header">
                <h3 className="font-bold text-gray-800 text-sm">Detail Nilai Per Guru</h3>
                <p className="text-gray-400 text-xs">Klik baris untuk lihat detail komponen, konferensi, dan RTL</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-gray-800 text-white">
                      <th className="border border-gray-700 px-3 py-2 text-left min-w-[160px]">Guru</th>
                      <th className="border border-gray-700 px-2 py-2 text-center w-24">Pra Obs</th>
                      <th className="border border-gray-700 px-2 py-2 text-center w-24">Obs Kelas</th>
                      <th className="border border-gray-700 px-2 py-2 text-center w-24">Pasca Sup</th>
                      <th className="border border-gray-700 px-2 py-2 text-center w-24">Nilai Akhir</th>
                      <th className="border border-gray-700 px-2 py-2 text-center w-28">Kategori</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(data?.guru ?? []).map((g) => <BarisGuru key={g.id} g={g} />)}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </DashboardLayout>
  );
}
