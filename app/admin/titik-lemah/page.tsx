"use client";

import { useCallback, useEffect, useState } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import {
  Loader2, AlertTriangle, Zap, TrendingUp, ChevronDown, ChevronUp, Users, FileSpreadsheet,
} from "lucide-react";

// ─── Tipe ──────────────────────────────────────────────────────────────────
interface IndikatorLemah {
  key: string; stage: string; kompKode: string; kompJudul: string;
  no: number; deskripsi: string; nilai: number | null; kategori: string | null;
  prioritas: "KRITIS" | "PERHATIAN" | "CUKUP" | "BAIK" | "SANGAT_BAIK" | null;
  jumlahGuru: number; jumlahLemah: number; pctLemah: number; guruLemah: string[];
}
interface KomponenItem {
  key: string; stage: string; label: string; nilai: number | null;
  kategori: string | null; prioritas: string | null; rekomendasi: string[];
}
interface DimensiItem {
  dimensi: string; nilai: number | null; kategori: string | null;
  prioritas: string | null; rekomendasi: string[];
}
interface Ringkasan {
  totalGuru: number; rataAll: number | null;
  jumlahKritis: number; jumlahPerhatian: number;
  komponenKritis: KomponenItem[];
}
interface TitikLemahData {
  indikatorLemah: IndikatorLemah[];
  komponen: KomponenItem[];
  dimensi: DimensiItem[];
  ringkasan: Ringkasan;
  taList: string[]; taAktif: string; semesterAktif: string; ta: string; semester: string;
}

// ─── Helpers ───────────────────────────────────────────────────────────────
const PRIORITAS_STYLE: Record<string, { bg: string; text: string; badge: string; bar: string }> = {
  KRITIS:      { bg: "bg-red-50 border-red-200",        text: "text-red-700",     badge: "bg-red-100 text-red-700 border-red-300",           bar: "#ef4444" },
  PERHATIAN:   { bg: "bg-orange-50 border-orange-200",  text: "text-orange-700",  badge: "bg-orange-100 text-orange-700 border-orange-300",   bar: "#f97316" },
  CUKUP:       { bg: "bg-amber-50 border-amber-200",    text: "text-amber-700",   badge: "bg-amber-100 text-amber-700 border-amber-300",      bar: "#f59e0b" },
  BAIK:        { bg: "bg-blue-50 border-blue-200",      text: "text-blue-700",    badge: "bg-blue-100 text-blue-700 border-blue-300",         bar: "#3b82f6" },
  SANGAT_BAIK: { bg: "bg-emerald-50 border-emerald-200",text: "text-emerald-700", badge: "bg-emerald-100 text-emerald-700 border-emerald-300",bar: "#10b981" },
};

function prioritasLabel(p: string | null): string {
  if (p === "KRITIS")      return "🔴 KRITIS";
  if (p === "PERHATIAN")   return "🟠 PERHATIAN";
  if (p === "CUKUP")       return "🟡 CUKUP";
  if (p === "BAIK")        return "🔵 BAIK";
  if (p === "SANGAT_BAIK") return "🟢 SANGAT BAIK";
  return "";
}

const STAGE_LABEL: Record<string, string> = {
  pra: "Pra Observasi", obs: "Observasi Kelas", pasca: "Pasca Supervisi",
};
const STAGE_COLOR: Record<string, string> = {
  pra: "bg-violet-100 text-violet-700", obs: "bg-sky-100 text-sky-700", pasca: "bg-teal-100 text-teal-700",
};

function fmt(v: number | null) { return v !== null ? v.toFixed(1) : "—"; }

function Bar({ nilai, bar }: { nilai: number | null; bar: string }) {
  return (
    <div className="flex items-center gap-2 mt-1">
      <div className="flex-1 h-2.5 rounded-full bg-gray-100 overflow-hidden">
        <div className="h-full rounded-full transition-all" style={{ width: `${nilai ?? 0}%`, backgroundColor: bar }} />
      </div>
      <span className="text-xs font-bold w-10 text-right" style={{ color: bar }}>{fmt(nilai)}</span>
    </div>
  );
}

// ─── Kartu Indikator Terlemah ──────────────────────────────────────────────
function KartuIndikator({ item, rank }: { item: IndikatorLemah; rank: number }) {
  const [open, setOpen] = useState(false);
  const p = item.prioritas ? PRIORITAS_STYLE[item.prioritas] : PRIORITAS_STYLE.BAIK;

  return (
    <div className={`rounded-xl border p-4 ${p.bg} transition-all`}>
      <div className="flex items-start gap-3">
        {/* Rank */}
        <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-sm flex-shrink-0 ${p.badge}`}>
          {rank}
        </div>
        <div className="flex-1 min-w-0">
          {/* Header */}
          <div className="flex items-start justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${STAGE_COLOR[item.stage]}`}>
                {STAGE_LABEL[item.stage]}
              </span>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 font-medium">
                {item.kompKode} · Ind. {item.no}
              </span>
              {item.prioritas && (
                <span className={`text-[11px] px-2 py-0.5 rounded-full border font-bold ${p.badge}`}>
                  {prioritasLabel(item.prioritas)}
                </span>
              )}
            </div>
            <span className={`text-lg font-black ${p.text}`}>{fmt(item.nilai)}</span>
          </div>

          {/* Deskripsi */}
          <p className="text-sm font-semibold text-gray-800 mt-1.5 leading-snug">{item.deskripsi}</p>
          <p className="text-xs text-gray-500 mt-0.5">{item.kompJudul}</p>

          {/* Bar */}
          <Bar nilai={item.nilai} bar={p.bar} />

          {/* Statistik guru lemah */}
          <div className="flex items-center gap-4 mt-2">
            <div className="flex items-center gap-1 text-xs text-gray-500">
              <Users className="w-3 h-3" />
              <span>{item.jumlahLemah} dari {item.jumlahGuru} guru skor ≤ 50%</span>
              {item.jumlahGuru > 0 && (
                <span className={`ml-1 font-bold ${item.pctLemah >= 50 ? "text-red-600" : item.pctLemah >= 30 ? "text-orange-600" : "text-gray-600"}`}>
                  ({item.pctLemah}%)
                </span>
              )}
            </div>
            {item.guruLemah.length > 0 && (
              <button
                onClick={() => setOpen(v => !v)}
                className="text-xs text-gray-500 hover:text-gray-700 flex items-center gap-0.5"
              >
                {open ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                Lihat guru
              </button>
            )}
          </div>

          {/* Daftar guru lemah */}
          {open && item.guruLemah.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {item.guruLemah.map((nama, i) => (
                <span key={i} className="text-[11px] bg-white border rounded-full px-2 py-0.5 text-gray-700">
                  {nama.split(",")[0]}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Kartu Rekomendasi Komponen ────────────────────────────────────────────
function KartuRekomendasi({ item, rank }: { item: KomponenItem; rank: number }) {
  const p = item.prioritas ? PRIORITAS_STYLE[item.prioritas] ?? PRIORITAS_STYLE.BAIK : PRIORITAS_STYLE.BAIK;

  return (
    <div className={`rounded-xl border p-4 ${p.bg}`}>
      <div className="flex items-start gap-3">
        <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-sm flex-shrink-0 ${p.badge}`}>{rank}</div>
        <div className="flex-1">
          <div className="flex items-start justify-between gap-2 flex-wrap mb-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${STAGE_COLOR[item.stage]}`}>
                {STAGE_LABEL[item.stage]}
              </span>
              {item.prioritas && (
                <span className={`text-[11px] px-2 py-0.5 rounded-full border font-bold ${p.badge}`}>
                  {prioritasLabel(item.prioritas)}
                </span>
              )}
            </div>
            <span className={`text-lg font-black ${p.text}`}>{fmt(item.nilai)}</span>
          </div>
          <p className="text-sm font-bold text-gray-800 leading-snug">{item.label}</p>
          <Bar nilai={item.nilai} bar={p.bar} />

          {/* Rekomendasi */}
          <div className="mt-3">
            <p className="text-xs font-bold text-gray-600 mb-1.5 flex items-center gap-1">
              <Zap className="w-3 h-3 text-amber-500" /> Rekomendasi Tindak Lanjut:
            </p>
            <ol className="space-y-1">
              {item.rekomendasi.map((r, i) => (
                <li key={i} className="text-xs text-gray-700 flex gap-2">
                  <span className={`font-bold flex-shrink-0 ${p.text}`}>{i + 1}.</span>
                  <span>{r}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── HALAMAN UTAMA ─────────────────────────────────────────────────────────
export default function TitikLemahPage() {
  const [data, setData] = useState<TitikLemahData | null>(null);
  const [loading, setLoading] = useState(true);
  const [filterTA, setFilterTA] = useState("");
  const [filterSemester, setFilterSemester] = useState("");
  const [initialized, setInitialized] = useState(false);
  const [tab, setTab] = useState<"ringkasan" | "indikator" | "komponen" | "dimensi">("ringkasan");
  const [filterStage, setFilterStage] = useState<"semua" | "pra" | "obs" | "pasca">("semua");
  const [exporting, setExporting] = useState(false);

  const handleExport = async () => {
    setExporting(true);
    try {
      const p = new URLSearchParams();
      if (filterTA) p.set("ta", filterTA);
      if (filterSemester) p.set("semester", filterSemester);
      const res = await fetch(`/api/admin/titik-lemah/excel?${p}`);
      if (!res.ok) throw new Error("Gagal");
      const blob = await res.blob();
      const url  = URL.createObjectURL(blob);
      const a    = document.createElement("a");
      a.href = url;
      a.download = `titik-lemah-supervisi-${(filterTA||data?.ta||"").replace("/","-")}-${filterSemester==="GANJIL"?"gasal":"genap"}.xlsx`;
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
      const res = await fetch(`/api/admin/titik-lemah?${p}`);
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

  const r   = data?.ringkasan;
  const semLabel = filterSemester === "GANJIL" ? "Gasal" : filterSemester === "GENAP" ? "Genap" : (data?.semester === "GANJIL" ? "Gasal" : "Genap");

  const indFiltered = (data?.indikatorLemah ?? []).filter(i => filterStage === "semua" || i.stage === filterStage);
  const kompFiltered = (data?.komponen ?? []).filter(k => filterStage === "semua" || k.stage === filterStage);

  return (
    <DashboardLayout
      pageTitle="Titik Lemah & Rekomendasi"
      breadcrumbs={[{ label: "Admin" }, { label: "Titik Lemah & Rekomendasi" }]}
    >
      {/* Filter */}
      <div className="flex items-center justify-between gap-4 mb-6 flex-wrap">
        <div className="flex items-center gap-3 flex-wrap">
          <select value={filterTA} onChange={e => setFilterTA(e.target.value)} className="form-select text-sm py-2 w-44">
            <option value="">Semua T.A</option>
            {(data?.taList ?? []).map(ta => <option key={ta} value={ta}>T.A {ta}</option>)}
          </select>
          <select value={filterSemester} onChange={e => setFilterSemester(e.target.value)} className="form-select text-sm py-2 w-40">
            <option value="">Semua Semester</option>
            <option value="GANJIL">Semester Ganjil</option>
            <option value="GENAP">Semester Genap</option>
          </select>
        </div>
        <div className="text-xs text-gray-500 bg-gray-100 px-3 py-1.5 rounded-lg">
          T.A {filterTA || data?.ta} · Semester {semLabel} · {r?.totalGuru ?? 0} guru tersupervisi
        </div>
        <button onClick={handleExport} disabled={exporting||loading}
          className="btn bg-emerald-600 text-white hover:bg-emerald-700 flex items-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed">
          {exporting ? <Loader2 className="w-4 h-4 animate-spin"/> : <FileSpreadsheet className="w-4 h-4"/>}
          {exporting ? "Mengunduh..." : "Export Excel"}
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20 text-gray-400">
          <Loader2 className="w-6 h-6 animate-spin mr-2" /> Menganalisis data...
        </div>
      ) : !data || r?.totalGuru === 0 ? (
        <div className="card p-12 text-center">
          <AlertTriangle className="w-10 h-10 text-gray-200 mx-auto mb-3" />
          <p className="text-gray-500 font-semibold">Belum ada data supervisi untuk dianalisis</p>
          <p className="text-gray-400 text-sm mt-1">Lengkapi data siklus supervisi terlebih dahulu.</p>
        </div>
      ) : (
        <>
          {/* Tab */}
          <div className="flex gap-1 mb-6 border-b border-gray-200 overflow-x-auto">
            {([
              ["ringkasan",  "🎯 Ringkasan Eksekutif"],
              ["indikator",  "🔬 Per Indikator"],
              ["komponen",   "📋 Per Komponen + Rekomendasi"],
              ["dimensi",    "🧭 Per Dimensi + Rekomendasi"],
            ] as const).map(([key, lbl]) => (
              <button key={key} onClick={() => setTab(key)}
                className={`px-4 py-2.5 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${tab === key ? "border-indigo-600 text-indigo-600" : "border-transparent text-gray-500 hover:text-gray-700"}`}>
                {lbl}
              </button>
            ))}
          </div>

          {/* ═══ RINGKASAN EKSEKUTIF ════════════════════════════════════ */}
          {tab === "ringkasan" && (
            <div className="space-y-6">
              {/* Stat cards */}
              <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
                {[
                  { label: "Guru Tersupervisi",    val: r!.totalGuru,       sub: "Siklus selesai dianalisis",       icon: <Users className="w-5 h-5" />,          color: "bg-indigo-500" },
                  { label: "Rata-rata Keseluruhan", val: fmt(r!.rataAll),    sub: "Semua tahap & komponen",          icon: <TrendingUp className="w-5 h-5" />,      color: r!.rataAll && r!.rataAll >= 81 ? "bg-blue-500" : "bg-amber-500" },
                  { label: "Komponen KRITIS",       val: r!.jumlahKritis,    sub: "Nilai < 61 — butuh intervensi",   icon: <AlertTriangle className="w-5 h-5" />,   color: "bg-red-500" },
                  { label: "Perlu Perhatian",       val: r!.jumlahPerhatian, sub: "Nilai 61–70 — perlu penguatan",  icon: <Zap className="w-5 h-5" />,             color: "bg-orange-500" },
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

              {/* Komponen kritis */}
              {r!.komponenKritis.length > 0 && (
                <div className="card p-5">
                  <h3 className="font-bold text-gray-800 text-sm mb-1 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-red-500" /> Komponen Prioritas Utama (Nilai Terendah)
                  </h3>
                  <p className="text-xs text-gray-400 mb-4">Area yang membutuhkan intervensi segera berdasarkan rata-rata skor seluruh guru.</p>
                  <div className="space-y-3">
                    {r!.komponenKritis.map((k, i) => {
                      const p = PRIORITAS_STYLE[k.prioritas ?? "BAIK"] ?? PRIORITAS_STYLE.BAIK;
                      return (
                        <div key={i} className={`rounded-lg border p-3 ${p.bg}`}>
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1 flex-wrap">
                                <span className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${STAGE_COLOR[k.stage]}`}>{STAGE_LABEL[k.stage]}</span>
                                <span className={`text-[11px] px-2 py-0.5 rounded-full border font-bold ${p.badge}`}>
                                  {prioritasLabel(k.prioritas)}
                                </span>
                              </div>
                              <p className="text-sm font-bold text-gray-800">{k.label}</p>
                              <Bar nilai={k.nilai} bar={p.bar} />
                            </div>
                            <span className={`text-xl font-black flex-shrink-0 ${p.text}`}>{fmt(k.nilai)}</span>
                          </div>
                          <div className="mt-2 pt-2 border-t border-white/60">
                            <p className="text-[11px] font-semibold text-gray-600 mb-1">Rekomendasi utama:</p>
                            <p className="text-xs text-gray-700">→ {k.rekomendasi[0]}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Semua komponen ringkas */}
              <div className="card p-5">
                <h3 className="font-bold text-gray-800 text-sm mb-4">Peta Nilai Semua Komponen</h3>
                <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
                  {(["pra", "obs", "pasca"] as const).map(stage => {
                    const items = data!.komponen.filter(k => k.stage === stage);
                    return (
                      <div key={stage}>
                        <h4 className={`text-xs font-bold mb-2 px-2 py-1 rounded-lg inline-block ${STAGE_COLOR[stage]}`}>{STAGE_LABEL[stage]}</h4>
                        <div className="space-y-2">
                          {items.map(k => {
                            const p2 = PRIORITAS_STYLE[k.prioritas ?? "BAIK"] ?? PRIORITAS_STYLE.BAIK;
                            return (
                              <div key={k.key} className={`rounded-lg border px-3 py-2 ${p2.bg}`}>
                                <div className="flex justify-between text-xs mb-0.5">
                                  <span className="text-gray-700 font-medium truncate pr-2 max-w-[80%]" title={k.label}>{k.label}</span>
                                  <span className={`font-bold flex-shrink-0 ${p2.text}`}>{fmt(k.nilai)}</span>
                                </div>
                                <Bar nilai={k.nilai} bar={p2.bar} />
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ═══ PER INDIKATOR ══════════════════════════════════════════ */}
          {tab === "indikator" && (
            <div className="space-y-5">
              <div className="flex items-center gap-3 flex-wrap">
                <p className="text-sm text-gray-600 font-medium">20 indikator dengan nilai terendah dari seluruh guru.</p>
                <div className="flex gap-1">
                  {(["semua", "pra", "obs", "pasca"] as const).map(s => (
                    <button key={s} onClick={() => setFilterStage(s)}
                      className={`text-xs px-3 py-1 rounded-full font-medium transition-colors ${filterStage === s ? "bg-indigo-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
                      {s === "semua" ? "Semua" : STAGE_LABEL[s]}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                {indFiltered.map((item, i) => (
                  <KartuIndikator key={item.key} item={item} rank={i + 1} />
                ))}
                {indFiltered.length === 0 && (
                  <div className="col-span-2 text-center py-10 text-gray-400 text-sm">Belum ada data indikator untuk filter ini.</div>
                )}
              </div>
            </div>
          )}

          {/* ═══ PER KOMPONEN + REKOMENDASI ═════════════════════════════ */}
          {tab === "komponen" && (
            <div className="space-y-5">
              <div className="flex items-center gap-3 flex-wrap">
                <p className="text-sm text-gray-600 font-medium">Urut dari nilai terendah. Tiap komponen dilengkapi rekomendasi tindak lanjut konkret.</p>
                <div className="flex gap-1">
                  {(["semua", "pra", "obs", "pasca"] as const).map(s => (
                    <button key={s} onClick={() => setFilterStage(s)}
                      className={`text-xs px-3 py-1 rounded-full font-medium transition-colors ${filterStage === s ? "bg-indigo-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}>
                      {s === "semua" ? "Semua" : STAGE_LABEL[s]}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                {kompFiltered.map((item, i) => (
                  <KartuRekomendasi key={item.key} item={item} rank={i + 1} />
                ))}
                {kompFiltered.length === 0 && (
                  <div className="col-span-2 text-center py-10 text-gray-400 text-sm">Belum ada data untuk filter ini.</div>
                )}
              </div>
            </div>
          )}

          {/* ═══ PER DIMENSI ════════════════════════════════════════════ */}
          {tab === "dimensi" && (
            <div className="space-y-5">
              <p className="text-sm text-gray-600">Analisis dimensi khusus untuk Observasi Kelas (BBM · 3M · Literasi · Numerasi · Asesmen · Umum). Urut dari nilai terendah.</p>
              {(data?.dimensi ?? []).length === 0 ? (
                <div className="card p-10 text-center text-gray-400 text-sm">Belum ada data observasi kelas.</div>
              ) : (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                  {(data?.dimensi ?? []).map((item, i) => {
                    const p = PRIORITAS_STYLE[item.prioritas ?? "BAIK"] ?? PRIORITAS_STYLE.BAIK;
                    return (
                      <div key={item.dimensi} className={`rounded-xl border p-4 ${p.bg}`}>
                        <div className="flex items-start gap-3">
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-sm flex-shrink-0 ${p.badge}`}>{i + 1}</div>
                          <div className="flex-1">
                            <div className="flex items-start justify-between gap-2 flex-wrap mb-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-sm font-black text-gray-800">{item.dimensi}</span>
                                {item.prioritas && (
                                  <span className={`text-[11px] px-2 py-0.5 rounded-full border font-bold ${p.badge}`}>
                                    {prioritasLabel(item.prioritas)}
                                  </span>
                                )}
                              </div>
                              <span className={`text-xl font-black flex-shrink-0 ${p.text}`}>{fmt(item.nilai)}</span>
                            </div>
                            <Bar nilai={item.nilai} bar={p.bar} />
                            <div className="mt-3">
                              <p className="text-xs font-bold text-gray-600 mb-1.5 flex items-center gap-1">
                                <Zap className="w-3 h-3 text-amber-500" /> Rekomendasi Tindak Lanjut:
                              </p>
                              <ol className="space-y-1">
                                {item.rekomendasi.map((r2, j) => (
                                  <li key={j} className="text-xs text-gray-700 flex gap-2">
                                    <span className={`font-bold flex-shrink-0 ${p.text}`}>{j + 1}.</span>
                                    <span>{r2}</span>
                                  </li>
                                ))}
                              </ol>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </DashboardLayout>
  );
}
