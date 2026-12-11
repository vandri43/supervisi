"use client";

import { useCallback, useEffect, useState } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { Loader2, Search, ChevronDown, ChevronRight, Users, CheckCircle, Clock, FileText } from "lucide-react";
import Link from "next/link";

// ─── Tipe ──────────────────────────────────────────────────────────────────
interface SiklusRow {
  id: string;
  tahunAjaran: string;
  semester: string;
  kelas: string | null;
  mapel: string | null;
  topik: string | null;
  guru: string;
  supervisor: string;
  tanggal: string | null;
  status: string;
  nilaiAkhir: number | null;
  predikat: string | null;
  komponenNilai: { praObservasi: number | null; observasiKelas: number | null; pascaSupervisi: number | null };
  rtl: { id: string; aspek: string; rencana: string; status: string; deadline: string | null }[];
}

// ─── Helpers ───────────────────────────────────────────────────────────────
const KAT_STYLE: Record<string, { bg: string; text: string }> = {
  SANGAT_BAIK: { bg: "bg-emerald-100", text: "text-emerald-700" },
  BAIK:        { bg: "bg-blue-100",    text: "text-blue-700"    },
  CUKUP:       { bg: "bg-amber-100",   text: "text-amber-700"   },
  KURANG:      { bg: "bg-red-100",     text: "text-red-700"     },
};
const KAT_LABEL: Record<string, string> = {
  SANGAT_BAIK: "Sangat Baik", BAIK: "Baik", CUKUP: "Cukup", KURANG: "Kurang",
};
const STATUS_STYLE: Record<string, string> = {
  SELESAI: "bg-emerald-100 text-emerald-700",
  DRAFT:   "bg-gray-100 text-gray-500",
  BERJALAN:"bg-blue-100 text-blue-700",
};

function fmt(v: number | null) { return v !== null ? v.toFixed(1) : "—"; }

function fmtTgl(t: string | null) {
  if (!t) return "—";
  return new Date(t).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });
}

function NilaiBadge({ v }: { v: number | null }) {
  if (v === null) return <span className="text-gray-300 text-xs">—</span>;
  const color = v >= 91 ? "text-emerald-600" : v >= 81 ? "text-blue-600" : v >= 71 ? "text-amber-600" : "text-red-600";
  return <span className={`font-bold text-sm ${color}`}>{v.toFixed(1)}</span>;
}

// ─── Baris siklus (expand) ─────────────────────────────────────────────────
function BarisRow({ s, no }: { s: SiklusRow; no: number }) {
  const [open, setOpen] = useState(false);
  const ks = s.predikat ? KAT_STYLE[s.predikat] : null;

  return (
    <>
      <tr
        className="hover:bg-gray-50 cursor-pointer"
        onClick={() => setOpen(v => !v)}
      >
        <td className="border border-gray-200 px-3 py-2 text-center text-xs text-gray-500">{no}</td>
        <td className="border border-gray-200 px-3 py-2">
          <div className="flex items-center gap-1">
            {open ? <ChevronDown className="w-3 h-3 text-gray-400 flex-shrink-0" /> : <ChevronRight className="w-3 h-3 text-gray-400 flex-shrink-0" />}
            <div>
              <p className="font-semibold text-gray-800 text-xs">{s.guru}</p>
              <p className="text-gray-400 text-[10px]">{s.mapel ?? "-"}</p>
            </div>
          </div>
        </td>
        <td className="border border-gray-200 px-3 py-2 text-xs text-gray-600">{s.kelas ?? "-"}</td>
        <td className="border border-gray-200 px-3 py-2 text-xs text-gray-600 max-w-[180px]">
          <p className="truncate" title={s.topik ?? ""}>{s.topik ?? "-"}</p>
        </td>
        <td className="border border-gray-200 px-2 py-2 text-center"><NilaiBadge v={s.komponenNilai.praObservasi} /></td>
        <td className="border border-gray-200 px-2 py-2 text-center"><NilaiBadge v={s.komponenNilai.observasiKelas} /></td>
        <td className="border border-gray-200 px-2 py-2 text-center"><NilaiBadge v={s.komponenNilai.pascaSupervisi} /></td>
        <td className="border border-gray-200 px-2 py-2 text-center">
          <NilaiBadge v={s.nilaiAkhir} />
        </td>
        <td className="border border-gray-200 px-2 py-2 text-center">
          {ks && s.predikat ? (
            <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${ks.bg} ${ks.text}`}>
              {KAT_LABEL[s.predikat]}
            </span>
          ) : <span className="text-gray-300 text-xs">—</span>}
        </td>
        <td className="border border-gray-200 px-2 py-2 text-center">
          <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${STATUS_STYLE[s.status] ?? "bg-gray-100 text-gray-500"}`}>
            {s.status === "SELESAI" ? "Selesai" : s.status === "DRAFT" ? "Draft" : "Berjalan"}
          </span>
        </td>
        <td className="border border-gray-200 px-2 py-2 text-center text-xs text-gray-500">{fmtTgl(s.tanggal)}</td>
        <td className="border border-gray-200 px-2 py-2 text-center text-xs text-gray-500">{s.supervisor}</td>
      </tr>

      {/* Detail expand */}
      {open && (
        <tr>
          <td colSpan={12} className="border border-gray-200 bg-gray-50 p-4">
            <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
              {/* Nilai per tahap */}
              <div className="bg-white rounded-lg border p-3">
                <h5 className="text-xs font-bold text-gray-700 mb-3">Nilai per Tahap</h5>
                {[
                  ["Pra Observasi", s.komponenNilai.praObservasi],
                  ["Observasi Kelas", s.komponenNilai.observasiKelas],
                  ["Pasca Supervisi", s.komponenNilai.pascaSupervisi],
                ].map(([lbl, val]) => {
                  const v = val as number | null;
                  const color = v === null ? "#e5e7eb" : v >= 91 ? "#10b981" : v >= 81 ? "#3b82f6" : v >= 71 ? "#f59e0b" : "#ef4444";
                  return (
                    <div key={lbl as string} className="mb-2">
                      <div className="flex justify-between text-xs mb-0.5">
                        <span className="text-gray-600">{lbl}</span>
                        <span className="font-bold" style={{ color }}>{fmt(v)}</span>
                      </div>
                      <div className="h-2 rounded-full bg-gray-100 overflow-hidden">
                        <div className="h-full rounded-full" style={{ width: `${v ?? 0}%`, backgroundColor: color }} />
                      </div>
                    </div>
                  );
                })}
                <div className="mt-3 pt-2 border-t flex justify-between items-center">
                  <span className="text-xs font-bold text-gray-700">Nilai Akhir</span>
                  <div className="flex items-center gap-2">
                    <NilaiBadge v={s.nilaiAkhir} />
                    {ks && s.predikat && <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${ks.bg} ${ks.text}`}>{KAT_LABEL[s.predikat]}</span>}
                  </div>
                </div>
              </div>

              {/* Info siklus */}
              <div className="bg-white rounded-lg border p-3">
                <h5 className="text-xs font-bold text-gray-700 mb-3">Informasi Siklus</h5>
                <div className="space-y-1.5 text-xs">
                  {[
                    ["Guru", s.guru],
                    ["Mata Pelajaran", s.mapel ?? "-"],
                    ["Kelas", s.kelas ?? "-"],
                    ["Topik", s.topik ?? "-"],
                    ["Supervisor", s.supervisor],
                    ["Tahun Ajaran", `${s.tahunAjaran} · ${s.semester === "GANJIL" ? "Gasal" : "Genap"}`],
                    ["Tanggal", fmtTgl(s.tanggal)],
                  ].map(([k, v]) => (
                    <div key={k} className="flex gap-2">
                      <span className="text-gray-400 w-28 flex-shrink-0">{k}</span>
                      <span className="text-gray-700 font-medium">{v}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-3">
                  <Link href={`/supervisor/siklus/${s.id}`} className="text-xs text-indigo-600 hover:underline font-medium">
                    Buka Detail Siklus →
                  </Link>
                </div>
              </div>

              {/* RTL */}
              <div className="bg-white rounded-lg border p-3">
                <h5 className="text-xs font-bold text-gray-700 mb-3">Rencana Tindak Lanjut ({s.rtl.length})</h5>
                {s.rtl.length === 0 ? (
                  <p className="text-xs text-gray-400">Belum ada RTL</p>
                ) : (
                  <div className="space-y-2">
                    {s.rtl.slice(0, 3).map((r) => (
                      <div key={r.id} className="text-xs bg-gray-50 rounded p-2 border">
                        <p className="font-semibold text-gray-700 truncate">{r.aspek}</p>
                        <p className="text-gray-500 text-[11px] mt-0.5 truncate">{r.rencana}</p>
                        <div className="flex items-center justify-between mt-1">
                          <span className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${r.status === "SELESAI" ? "bg-emerald-100 text-emerald-700" : r.status === "PROSES" ? "bg-blue-100 text-blue-700" : "bg-gray-100 text-gray-500"}`}>
                            {r.status}
                          </span>
                          {r.deadline && <span className="text-[10px] text-gray-400">{fmtTgl(r.deadline)}</span>}
                        </div>
                      </div>
                    ))}
                    {s.rtl.length > 3 && <p className="text-[10px] text-gray-400 text-center">+{s.rtl.length - 3} lainnya</p>}
                  </div>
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
export default function HasilSupervisiAdminPage() {
  const [data, setData] = useState<SiklusRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterTA, setFilterTA] = useState("");
  const [filterSemester, setFilterSemester] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [filterPredikat, setFilterPredikat] = useState("");
  const [search, setSearch] = useState("");
  const [taList, setTaList] = useState<string[]>([]);
  const [initialized, setInitialized] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/guru/hasil?all=1");
      const json = await res.json();
      if (!res.ok) throw new Error();
      setData(json);
      if (!initialized) {
        // Ambil TA unik dari data
        const taSet = Array.from(new Set((json as SiklusRow[]).map(s => s.tahunAjaran))).sort().reverse();
        setTaList(taSet as string[]);
        if (taSet.length > 0) setFilterTA(taSet[0] as string);
        setInitialized(true);
      }
    } catch { /* ignore */ } finally { setLoading(false); }
  }, [initialized]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { fetchData(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Filter + search
  const filtered = data.filter(s => {
    if (filterTA && s.tahunAjaran !== filterTA) return false;
    if (filterSemester && s.semester !== filterSemester) return false;
    if (filterStatus && s.status !== filterStatus) return false;
    if (filterPredikat && s.predikat !== filterPredikat) return false;
    if (search) {
      const q = search.toLowerCase();
      return s.guru.toLowerCase().includes(q) || (s.mapel ?? "").toLowerCase().includes(q) || (s.topik ?? "").toLowerCase().includes(q);
    }
    return true;
  });

  const selesai   = filtered.filter(s => s.status === "SELESAI").length;
  const nilaiArr  = filtered.map(s => s.nilaiAkhir).filter((v): v is number => v !== null);
  const rataAll   = nilaiArr.length > 0 ? nilaiArr.reduce((a, b) => a + b, 0) / nilaiArr.length : null;

  return (
    <DashboardLayout
      pageTitle="Hasil Supervisi Semua Guru"
      breadcrumbs={[{ label: "Admin" }, { label: "Hasil Supervisi" }]}
    >
      {/* Stat cards */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        {[
          { label: "Total Siklus",      val: filtered.length,         icon: <FileText className="w-5 h-5" />,      color: "bg-indigo-500" },
          { label: "Selesai",           val: selesai,                  icon: <CheckCircle className="w-5 h-5" />,   color: "bg-emerald-500" },
          { label: "Belum Selesai",     val: filtered.length - selesai,icon: <Clock className="w-5 h-5" />,         color: "bg-amber-500"   },
          { label: "Rata-rata Nilai",   val: rataAll ? rataAll.toFixed(1) : "—", icon: <Users className="w-5 h-5" />, color: rataAll && rataAll >= 81 ? "bg-blue-500" : "bg-orange-500" },
        ].map((s, i) => (
          <div key={i} className="card p-4 flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl ${s.color} text-white flex items-center justify-center flex-shrink-0`}>{s.icon}</div>
            <div>
              <p className="text-xs text-gray-500">{s.label}</p>
              <p className="text-2xl font-bold text-gray-800">{s.val}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Filter */}
      <div className="card p-4 mb-4">
        <div className="flex flex-wrap gap-3 items-center">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text" placeholder="Cari nama guru, mapel, topik..."
              value={search} onChange={e => setSearch(e.target.value)}
              className="form-input pl-9 py-2 text-sm w-full"
            />
          </div>
          <select value={filterTA} onChange={e => setFilterTA(e.target.value)} className="form-select text-sm py-2 w-40">
            <option value="">Semua T.A</option>
            {taList.map(ta => <option key={ta} value={ta}>T.A {ta}</option>)}
          </select>
          <select value={filterSemester} onChange={e => setFilterSemester(e.target.value)} className="form-select text-sm py-2 w-40">
            <option value="">Semua Semester</option>
            <option value="GANJIL">Ganjil</option>
            <option value="GENAP">Genap</option>
          </select>
          <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} className="form-select text-sm py-2 w-36">
            <option value="">Semua Status</option>
            <option value="SELESAI">Selesai</option>
            <option value="DRAFT">Draft</option>
            <option value="BERJALAN">Berjalan</option>
          </select>
          <select value={filterPredikat} onChange={e => setFilterPredikat(e.target.value)} className="form-select text-sm py-2 w-40">
            <option value="">Semua Kategori</option>
            <option value="SANGAT_BAIK">Sangat Baik</option>
            <option value="BAIK">Baik</option>
            <option value="CUKUP">Cukup</option>
            <option value="KURANG">Kurang</option>
          </select>
          {(search || filterStatus || filterPredikat) && (
            <button onClick={() => { setSearch(""); setFilterStatus(""); setFilterPredikat(""); }} className="text-xs text-gray-500 hover:text-red-500">
              Reset filter
            </button>
          )}
        </div>
      </div>

      {/* Tabel */}
      {loading ? (
        <div className="flex items-center justify-center py-20 text-gray-400">
          <Loader2 className="w-6 h-6 animate-spin mr-2" /> Memuat data...
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="card-header flex justify-between items-center">
            <div>
              <h3 className="font-bold text-gray-800 text-sm">Daftar Siklus Supervisi</h3>
              <p className="text-gray-400 text-xs">Klik baris untuk lihat detail — {filtered.length} siklus ditampilkan</p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-gray-800 text-white">
                  <th className="border border-gray-700 px-2 py-2 w-8">No.</th>
                  <th className="border border-gray-700 px-3 py-2 text-left min-w-[160px]">Guru</th>
                  <th className="border border-gray-700 px-2 py-2 text-center w-20">Kelas</th>
                  <th className="border border-gray-700 px-3 py-2 text-left min-w-[160px]">Topik</th>
                  <th className="border border-gray-700 px-2 py-2 text-center w-20">Pra Obs</th>
                  <th className="border border-gray-700 px-2 py-2 text-center w-20">Obs Kelas</th>
                  <th className="border border-gray-700 px-2 py-2 text-center w-20">Pasca Sup</th>
                  <th className="border border-gray-700 px-2 py-2 text-center w-20">Nilai Akhir</th>
                  <th className="border border-gray-700 px-2 py-2 text-center w-24">Kategori</th>
                  <th className="border border-gray-700 px-2 py-2 text-center w-20">Status</th>
                  <th className="border border-gray-700 px-2 py-2 text-center w-24">Tanggal</th>
                  <th className="border border-gray-700 px-2 py-2 text-center min-w-[100px]">Supervisor</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr><td colSpan={12} className="text-center py-10 text-gray-400">Tidak ada data untuk filter ini</td></tr>
                ) : filtered.map((s, i) => (
                  <BarisRow key={s.id} s={s} no={i + 1} />
                ))}
              </tbody>
            </table>
          </div>
          {filtered.length > 0 && (
            <div className="px-4 py-2 border-t border-gray-100 text-xs text-gray-400 text-right">
              Menampilkan {filtered.length} dari {data.length} siklus
            </div>
          )}
        </div>
      )}
    </DashboardLayout>
  );
}
