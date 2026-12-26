"use client";

import { useEffect, useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import dynamic from "next/dynamic";
import { Eye, EyeOff, Loader2, ShieldCheck, BarChart3, ClipboardCheck, Camera, Film, X, FileBadge, ExternalLink, ChevronLeft, ChevronRight, GraduationCap, Award, Lightbulb, Users, Target, TrendingUp, CheckCircle2 } from "lucide-react";
import BrandHeader from "@/components/BrandHeader";

const ChartLazy = dynamic(() => import("@/components/GrafikLogin"), {
  loading: () => <div className="h-52 animate-pulse rounded-lg bg-indigo-100/70" />,
  ssr: false,
});

interface GuruStat {
  label: string;
  mapel: string | null;
  pra: number | null;
  observasi: number | null;
  pasca: number | null;
  nilai: number | null;
  predikat: string | null;
}

interface Statistik {
  ada: boolean;
  perGuru: GuruStat[];
  agregat: {
    rataRata: number | null;
    tertinggi: number | null;
    terendah: number | null;
    jumlahGuru: number;
    jumlahSiklus: number;
    rataRataTahap: { pra: number | null; observasi: number | null; pasca: number | null };
    distribusiPredikat: { predikat: string; label: string; jumlah: number }[];
  } | null;
}

interface GaleriItem {
  id: string;
  url: string;
  provider: string | null;
  providerId: string | null;
  tipe: "foto" | "video" | "link";
  sumber: "pengawas" | "guru";
  topik: string | null;
}

interface SkItem {
  id: string;
  judul: string;
  tipe: "pdf" | "gambar";
  url: string;
  keterangan: string | null;
}

function GaleriThumb({ item, besar = false, onClick }: { item: GaleriItem; besar?: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`group relative w-full rounded-xl overflow-hidden border-2 border-white bg-indigo-50 block ${besar ? "aspect-[16/9] lg:aspect-[4/3]" : "aspect-[4/3]"}`}
      style={{ boxShadow: "0 6px 24px rgba(99,102,241,0.18)" }}
    >
      {item.tipe === "link" && item.provider === "YOUTUBE" && item.providerId ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`https://i.ytimg.com/vi/${item.providerId}/hqdefault.jpg`} alt={item.topik ?? ""} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="w-11 h-11 rounded-full bg-white/90 flex items-center justify-center shadow-xl group-hover:scale-110 transition-transform">
              <Film className="w-5 h-5 text-rose-500 ml-0.5" />
            </span>
          </span>
        </>
      ) : item.tipe === "link" ? (
        <div className="w-full h-full flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-violet-100 to-sky-100">
          <Film className="w-7 h-7 text-violet-400" />
          <span className="text-[11px] text-slate-500">{item.provider === "GDRIVE" ? "Google Drive" : "Link"}</span>
        </div>
      ) : item.tipe === "video" ? (
        <>
          <video src={item.url} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" preload="metadata" muted playsInline />
          <span className="absolute inset-0 flex items-center justify-center">
            <span className="w-10 h-10 rounded-full bg-white/90 flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
              <Film className="w-4 h-4 text-rose-500 ml-0.5" />
            </span>
          </span>
        </>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={item.url} alt={item.topik ?? "Dokumentasi"} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
      )}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-3 pt-6 pb-2">
        {item.topik && (
          <p className={`text-white font-medium truncate ${besar ? "text-sm" : "text-[11px]"}`}>{item.topik}</p>
        )}
        <div className="flex items-center gap-1.5 mt-0.5">
          <span className={`text-white/80 ${besar ? "text-xs" : "text-[10px]"}`}>
            {item.tipe === "video" ? "🎬 Video" : item.tipe === "link" ? "🔗 Link" : "📷 Foto"}
          </span>
          <span className="text-white/50 text-[9px]">·</span>
          <span className={`text-white/70 ${besar ? "text-xs" : "text-[10px]"}`}>
            {item.sumber === "pengawas" ? "Supervisor" : "Guru"}
          </span>
        </div>
      </div>
    </button>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [stat, setStat] = useState<Statistik | null>(null);
  const [statLoaded, setStatLoaded] = useState(false);
  const [galeri, setGaleri] = useState<GaleriItem[]>([]);
  const [galeriLoaded, setGaleriLoaded] = useState(false);
  const [galeriLihat, setGaleriLihat] = useState<GaleriItem | null>(null);
  const [filterTopik, setFilterTopik] = useState<string | null>(null);
  const [skList, setSkList] = useState<SkItem[]>([]);
  const [skLoaded, setSkLoaded] = useState(false);
  const [skLihat, setSkLihat] = useState<SkItem | null>(null);

  useEffect(() => {
    fetch("/api/public/statistik")
      .then((r) => r.json())
      .then((data: Statistik) => setStat(data))
      .catch(() => {})
      .finally(() => setStatLoaded(true));
    fetch("/api/public/galeri")
      .then((r) => r.json())
      .then((data: { ada: boolean; items: GaleriItem[] }) => setGaleri(data.ada ? data.items : []))
      .catch(() => {})
      .finally(() => setGaleriLoaded(true));
    fetch("/api/public/sk")
      .then((r) => r.json())
      .then((data: { ada: boolean; items: SkItem[] }) => setSkList(data.ada ? data.items : []))
      .catch(() => {})
      .finally(() => setSkLoaded(true));
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const res = await signIn("credentials", { email, password, redirect: false });
    setLoading(false);
    if (res?.error) {
      setError(res.error);
    } else {
      router.push("/dashboard");
      router.refresh();
    }
  }

  const perGuru = (stat?.perGuru ?? []).filter((g) => g.nilai !== null);
  const agregat = stat?.ada ? stat.agregat : null;
  const distribusi = agregat?.distribusiPredikat ?? [];
  const topikList = Array.from(new Set(galeri.map((g) => g.topik).filter(Boolean))) as string[];
  const tampilGaleri = filterTopik ? galeri.filter((g) => g.topik === filterTopik) : galeri;

  return (
    <div
      className="relative min-h-screen px-4 py-10 overflow-hidden"
      style={{ background: "linear-gradient(135deg, #e0f2fe 0%, #fef3c7 50%, #fce7f3 100%)" }}
    >
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-32 -left-24 w-[28rem] h-[28rem] rounded-full opacity-60 blur-3xl"
          style={{ background: "radial-gradient(circle, #93c5fd, transparent 70%)" }} />
        <div className="absolute top-1/4 -right-32 w-[26rem] h-[26rem] rounded-full opacity-50 blur-3xl"
          style={{ background: "radial-gradient(circle, #f9a8d4, transparent 70%)" }} />
        <div className="absolute -bottom-32 left-1/3 w-[26rem] h-[26rem] rounded-full opacity-50 blur-3xl"
          style={{ background: "radial-gradient(circle, #86efac, transparent 70%)" }} />
        <div className="absolute top-1/2 left-10 w-64 h-64 rounded-full opacity-40 blur-3xl"
          style={{ background: "radial-gradient(circle, #fde68a, transparent 70%)" }} />
      </div>

      <div className="relative w-full max-w-7xl mx-auto">

        {/* Header + tombol masuk */}
        <div className="flex items-center justify-between mb-8 flex-wrap gap-4 rounded-2xl bg-white/70 backdrop-blur-sm border border-white px-5 py-4 shadow-lg shadow-indigo-200/30">
          <BrandHeader variant="light" layout="row" />
          <button
            onClick={() => setShowLoginModal(true)}
            className="btn-primary px-6 py-2.5 rounded-xl text-sm font-semibold shadow-lg shadow-indigo-300/60 flex items-center gap-2 flex-shrink-0"
          >
            <ShieldCheck className="w-4 h-4" />
            Masuk ke Sistem
          </button>
        </div>

        {/* ── STATISTIK ── */}
        <section className="rounded-3xl bg-white/85 backdrop-blur-sm border border-white p-6 lg:p-8 shadow-xl shadow-indigo-200/40 mb-6" aria-label="Hasil supervisi guru">
          <div className="flex items-center justify-between gap-4 mb-6 flex-wrap">
            <div>
              <h2 className="text-slate-800 text-lg font-bold flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-indigo-500" /> Hasil Supervisi Guru
              </h2>
              <p className="text-slate-500 text-xs mt-1">Rekap nilai hasil supervisi · identitas guru disamarkan</p>
            </div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-700 bg-emerald-100 border border-emerald-200 rounded-full px-3 py-1">
              <ShieldCheck className="w-3.5 h-3.5" /> Nama Disamarkan
            </span>
          </div>

          {!statLoaded ? (
            <div className="h-64 flex items-center justify-center text-slate-500 text-sm">
              <Loader2 className="w-5 h-5 animate-spin mr-2" /> Memuat data supervisi...
            </div>
          ) : !stat?.ada || perGuru.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-center text-slate-500 text-sm px-4">
              <ClipboardCheck className="w-10 h-10 mb-3 text-slate-300" />
              Belum ada hasil supervisi yang dipublikasikan.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                {[
                  { label: "Rata-rata Nilai", value: agregat?.rataRata != null ? agregat.rataRata.toFixed(1) : "—", sub: "dari 100", color: "from-indigo-100 to-sky-50", border: "border-indigo-200", text: "text-indigo-600" },
                  { label: "Guru Disupervisi", value: String(agregat?.jumlahGuru ?? 0), sub: "orang", color: "from-emerald-100 to-teal-50", border: "border-emerald-200", text: "text-emerald-600" },
                  { label: "Nilai Tertinggi", value: agregat?.tertinggi != null ? agregat.tertinggi.toFixed(0) : "—", sub: "dari 100", color: "from-amber-100 to-yellow-50", border: "border-amber-200", text: "text-amber-600" },
                  { label: "Nilai Terendah", value: agregat?.terendah != null ? agregat.terendah.toFixed(0) : "—", sub: "dari 100", color: "from-rose-100 to-pink-50", border: "border-rose-200", text: "text-rose-600" },
                ].map((k) => (
                  <div key={k.label} className={`rounded-xl bg-gradient-to-br ${k.color} border ${k.border} p-4 text-center`}>
                    <p className={`text-3xl font-bold ${k.text} leading-tight`}>{k.value}</p>
                    <p className="text-slate-400 text-[11px] mt-0.5">{k.sub}</p>
                    <p className="text-slate-600 text-xs font-medium mt-1">{k.label}</p>
                  </div>
                ))}
              </div>

              <div className="grid lg:grid-cols-3 gap-5">
                <div className="lg:col-span-2 rounded-xl bg-indigo-50/60 border border-indigo-100 p-5">
                  <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
                    <p className="text-slate-700 text-sm font-semibold">Nilai per Guru (Anonim)</p>
                    <div className="flex items-center gap-3 text-[11px]">
                      {[["#10b981","Sangat Baik"],["#6366f1","Baik"],["#f59e0b","Cukup"],["#f43f5e","Kurang"]].map(([c,l]) => (
                        <span key={l} className="flex items-center gap-1 text-slate-500">
                          <span className="w-2.5 h-2.5 rounded-full" style={{ background: c }} />{l}
                        </span>
                      ))}
                    </div>
                  </div>
                  <ChartLazy
                    perGuru={perGuru.map((g) => ({ label: g.label, nilai: g.nilai, predikat: g.predikat }))}
                    distribusi={distribusi}
                    rataTahap={{ pra: agregat?.rataRataTahap.pra ?? null, observasi: agregat?.rataRataTahap.observasi ?? null, pasca: agregat?.rataRataTahap.pasca ?? null }}
                  />
                </div>

                <div className="space-y-4">
                  <div className="rounded-xl bg-violet-50/70 border border-violet-100 p-4">
                    <p className="text-slate-700 text-sm font-semibold mb-3">Distribusi Predikat</p>
                    <div className="space-y-2.5">
                      {[
                        { p: "SANGAT_BAIK", label: "Sangat Baik", color: "#10b981" },
                        { p: "BAIK", label: "Baik", color: "#6366f1" },
                        { p: "CUKUP", label: "Cukup", color: "#f59e0b" },
                        { p: "KURANG", label: "Kurang", color: "#f43f5e" },
                      ].map(({ p, label, color }) => {
                        const d = distribusi.find((x) => x.predikat === p);
                        const jumlah = d?.jumlah ?? 0;
                        const total = distribusi.reduce((a, x) => a + x.jumlah, 0);
                        const pct = total > 0 ? (jumlah / total) * 100 : 0;
                        return (
                          <div key={p}>
                            <div className="flex items-center justify-between text-xs mb-1">
                              <span className="flex items-center gap-1.5 text-slate-600">
                                <span className="w-2 h-2 rounded-full" style={{ background: color }} />{label}
                              </span>
                              <span className="text-slate-800 font-semibold">{jumlah} guru</span>
                            </div>
                            <div className="h-2 rounded-full bg-white overflow-hidden">
                              <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="rounded-xl bg-sky-50/70 border border-sky-100 p-4">
                    <p className="text-slate-700 text-sm font-semibold mb-3">Rata-rata per Tahap</p>
                    <div className="space-y-3">
                      {([
                        ["Pra Observasi", agregat?.rataRataTahap.pra, "#6366f1"],
                        ["Observasi Kelas", agregat?.rataRataTahap.observasi, "#10b981"],
                        ["Pasca Supervisi", agregat?.rataRataTahap.pasca, "#f59e0b"],
                      ] as [string, number | null | undefined, string][]).map(([tahap, nilai, color]) => (
                        <div key={tahap}>
                          <div className="flex justify-between text-xs mb-1">
                            <span className="text-slate-600">{tahap}</span>
                            <span className="text-slate-800 font-bold">{nilai != null ? nilai.toFixed(1) : "—"}</span>
                          </div>
                          <div className="h-2.5 rounded-full bg-white overflow-hidden">
                            <div className="h-full rounded-full" style={{ width: `${nilai ?? 0}%`, background: `linear-gradient(90deg, ${color}, ${color}99)` }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </section>

        {/* ── GALERI ── */}
        {!galeriLoaded ? (
          <section className="mt-6 rounded-3xl bg-white/85 backdrop-blur-sm border border-white p-6 lg:p-8 shadow-xl shadow-indigo-200/40">
            <div className="h-56 flex items-center justify-center text-slate-500 text-sm">
              <Loader2 className="w-5 h-5 animate-spin mr-2" /> Memuat dokumentasi...
            </div>
          </section>
        ) : galeri.length > 0 && (
          <section className="mt-6 rounded-3xl overflow-hidden shadow-xl shadow-indigo-200/40 bg-white/85 backdrop-blur-sm border border-white">
            <div className="px-6 lg:px-8 pt-5 pb-4 flex items-center justify-between gap-4 flex-wrap border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="relative">
                  <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: "linear-gradient(135deg,#34d399,#22d3ee)" }}>
                    <Camera className="w-4 h-4 text-white" />
                  </div>
                  <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-white animate-pulse" />
                </div>
                <div>
                  <h2 className="text-slate-800 font-bold text-sm lg:text-base">Perjalanan Observasi Kelas</h2>
                  <p className="text-slate-500 text-[11px]">Dokumentasi nyata kegiatan supervisi pembelajaran di sekolah</p>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-wrap text-[11px]">
                <span className="inline-flex items-center gap-1 text-emerald-700 bg-emerald-100 border border-emerald-200 rounded-full px-2.5 py-1">
                  <Camera className="w-3 h-3" /> {galeri.filter((g) => g.tipe === "foto").length} Foto
                </span>
                {galeri.filter((g) => g.tipe !== "foto").length > 0 && (
                  <span className="inline-flex items-center gap-1 text-sky-700 bg-sky-100 border border-sky-200 rounded-full px-2.5 py-1">
                    <Film className="w-3 h-3" /> {galeri.filter((g) => g.tipe !== "foto").length} Video/Link
                  </span>
                )}
                <span className="inline-flex items-center gap-1 text-violet-700 bg-violet-100 border border-violet-200 rounded-full px-2.5 py-1">
                  📁 {topikList.length} Topik
                </span>
              </div>
            </div>

            <div className="p-4 lg:p-5">
              {/* Grid foto */}
              {tampilGaleri.length === 1 ? (
                <GaleriThumb item={tampilGaleri[0]} besar onClick={() => setGaleriLihat(tampilGaleri[0])} />
              ) : tampilGaleri.length <= 3 ? (
                <div className={`grid gap-3 ${tampilGaleri.length === 2 ? "grid-cols-2" : "grid-cols-3"}`}>
                  {tampilGaleri.map((g) => <GaleriThumb key={g.id} item={g} onClick={() => setGaleriLihat(g)} />)}
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-5 gap-3">
                  <div className="lg:col-span-3">
                    <GaleriThumb item={tampilGaleri[0]} besar onClick={() => setGaleriLihat(tampilGaleri[0])} />
                  </div>
                  <div className="lg:col-span-2 grid grid-cols-2 gap-3">
                    {tampilGaleri.slice(1, 9).map((g, idx) => (
                      <div key={g.id} className="relative">
                        <GaleriThumb item={g} onClick={() => setGaleriLihat(g)} />
                        {idx === 7 && tampilGaleri.length > 9 && (
                          <button
                            onClick={() => setGaleriLihat(tampilGaleri[9])}
                            className="absolute inset-0 rounded-xl bg-indigo-700/60 backdrop-blur-sm flex flex-col items-center justify-center gap-1 hover:bg-indigo-700/50 transition-colors"
                          >
                            <span className="text-white text-2xl font-bold">+{tampilGaleri.length - 9}</span>
                            <span className="text-white/80 text-xs">foto lainnya</span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Strip topik */}
              {topikList.length > 0 && (
                <div className="mt-4">
                  <div className="flex items-center gap-1.5 mb-2">
                    <span className="text-slate-500 text-[11px]">Topik ({topikList.length}):</span>
                    <span className="text-slate-400 text-[10px]">← geser untuk melihat semua →</span>
                  </div>
                  <div className="flex items-center gap-2 overflow-x-auto pb-2" style={{ scrollbarWidth: "thin", scrollbarColor: "rgba(99,102,241,0.3) transparent" }}>
                    <button
                      onClick={() => setFilterTopik(null)}
                      className={`flex-shrink-0 text-[11px] rounded-full px-3 py-1.5 border transition-all font-medium ${filterTopik === null ? "bg-indigo-100 border-indigo-300 text-indigo-700" : "bg-white border-slate-200 text-slate-500 hover:bg-indigo-50 hover:text-indigo-700"}`}
                    >
                      🗂 Semua ({galeri.length})
                    </button>
                    {topikList.map((t) => {
                      const jumlah = galeri.filter((g) => g.topik === t).length;
                      return (
                        <button
                          key={t}
                          onClick={() => {
                            const next = t === filterTopik ? null : t;
                            setFilterTopik(next);
                            if (next) {
                              const foto = galeri.find((g) => g.topik === t);
                              if (foto) setGaleriLihat(foto);
                            }
                          }}
                          className={`flex-shrink-0 text-[11px] rounded-full px-3 py-1.5 border transition-all whitespace-nowrap ${filterTopik === t ? "bg-indigo-100 border-indigo-300 text-indigo-700 font-medium" : "bg-white border-slate-200 text-slate-500 hover:bg-indigo-50 hover:text-indigo-700"}`}
                        >
                          📷 {t} <span className="opacity-60">({jumlah})</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="px-6 lg:px-8 py-3 border-t border-slate-100 flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              <p className="text-slate-400 text-[11px]">Dokumentasi kegiatan supervisi guru sebagai bukti otentik peningkatan mutu pembelajaran</p>
            </div>
          </section>
        )}

        {/* ── PROFESIONALITAS & MANFAAT SUPERVISI ── */}
        <section
          className="mt-6 rounded-3xl overflow-hidden shadow-xl shadow-indigo-200/40 p-6 lg:p-8 bg-white/85 backdrop-blur-sm border border-white"
          aria-label="Profesionalitas guru dan manfaat supervisi"
        >
          <div className="flex items-start gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 shadow-md shadow-indigo-200" style={{ background: "linear-gradient(135deg,#6366f1,#a855f7)" }}>
              <GraduationCap className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-slate-800 text-base lg:text-lg font-bold">Profesionalitas Guru &amp; Manfaat Supervisi</h2>
              <p className="text-slate-500 text-xs lg:text-sm mt-1 max-w-3xl leading-relaxed">
                Supervisi bukan penilaian untuk menghakimi. Supervisi adalah pendampingan profesional yang membantu guru tumbuh, memperbaiki praktik pembelajaran, dan meningkatkan mutu pendidikan secara berkelanjutan.
              </p>
            </div>
          </div>

          {/* Profesionalitas guru */}
          <div className="mb-6">
            <h3 className="text-slate-700 text-sm font-semibold flex items-center gap-2 mb-3">
              <Award className="w-4 h-4 text-amber-500" /> Profesionalitas Guru yang Dibangun
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                { icon: Lightbulb, judul: "Kompetensi Pedagogik", teks: "Merancang dan melaksanakan pembelajaran yang aktif, bermakna, dan sesuai kebutuhan siswa.", warna: "text-emerald-700", border: "border-emerald-200", latar: "from-emerald-50 to-teal-50", ikon: "bg-emerald-100 text-emerald-600" },
                { icon: Target, judul: "Kompetensi Profesional", teks: "Menguasai materi ajar dan terus mengembangkan diri mengikuti perkembangan ilmu dan teknologi.", warna: "text-indigo-700", border: "border-indigo-200", latar: "from-indigo-50 to-violet-50", ikon: "bg-indigo-100 text-indigo-600" },
                { icon: ShieldCheck, judul: "Kompetensi Kepribadian", teks: "Menjadi teladan yang jujur, disiplin, dan bertanggung jawab bagi siswa serta rekan guru.", warna: "text-amber-700", border: "border-amber-200", latar: "from-amber-50 to-orange-50", ikon: "bg-amber-100 text-amber-600" },
                { icon: Users, judul: "Kompetensi Sosial", teks: "Berkomunikasi baik dengan siswa, orang tua, dan rekan kerja untuk membangun kerja sama yang sehat.", warna: "text-sky-700", border: "border-sky-200", latar: "from-sky-50 to-cyan-50", ikon: "bg-sky-100 text-sky-600" },
              ].map((k) => (
                <div key={k.judul} className={`rounded-xl bg-gradient-to-br ${k.latar} border ${k.border} p-4`}>
                  <span className={`w-8 h-8 rounded-lg flex items-center justify-center mb-3 ${k.ikon}`}>
                    <k.icon className="w-4 h-4" />
                  </span>
                  <p className={`text-sm font-semibold ${k.warna}`}>{k.judul}</p>
                  <p className="text-slate-600 text-xs leading-relaxed mt-1.5">{k.teks}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Manfaat supervisi */}
          <div>
            <h3 className="text-slate-700 text-sm font-semibold flex items-center gap-2 mb-3">
              <TrendingUp className="w-4 h-4 text-emerald-500" /> Keuntungan Supervisi
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {[
                {
                  judul: "Bagi Guru",
                  warna: "text-emerald-700",
                  latar: "bg-emerald-50 border-emerald-200",
                  poin: [
                    "Umpan balik objektif atas proses pembelajaran",
                    "Strategi mengajar menjadi lebih variatif",
                    "Percaya diri dan termotivasi untuk berkembang",
                  ],
                },
                {
                  judul: "Bagi Siswa",
                  warna: "text-sky-700",
                  latar: "bg-sky-50 border-sky-200",
                  poin: [
                    "Pembelajaran lebih bermutu dan menyenangkan",
                    "Hasil belajar siswa meningkat",
                    "Kebutuhan belajar siswa lebih terlayani",
                  ],
                },
                {
                  judul: "Bagi Sekolah",
                  warna: "text-amber-700",
                  latar: "bg-amber-50 border-amber-200",
                  poin: [
                    "Budaya mutu dan kolaborasi tumbuh",
                    "Data menjadi dasar pembinaan guru",
                    "Mutu pendidikan meningkat berkelanjutan",
                  ],
                },
              ].map((m) => (
                <div key={m.judul} className={`rounded-xl border ${m.latar} p-4`}>
                  <p className={`text-sm font-semibold mb-3 ${m.warna}`}>{m.judul}</p>
                  <ul className="space-y-2">
                    {m.poin.map((p) => (
                      <li key={p} className="flex items-start gap-2 text-slate-600 text-xs leading-relaxed">
                        <CheckCircle2 className={`w-3.5 h-3.5 mt-0.5 flex-shrink-0 ${m.warna}`} />
                        <span>{p}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          {/* Alur supervisi */}
          <div className="mt-6 rounded-xl border border-indigo-100 bg-gradient-to-br from-indigo-50 via-sky-50 to-pink-50 p-4">
            <p className="text-slate-700 text-xs font-semibold mb-3">Tahapan Supervisi yang Berpihak pada Guru</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                { no: "1", judul: "Pra Observasi", teks: "Guru dan supervisor menyepakati fokus dan jadwal supervisi.", latar: "linear-gradient(135deg,#6366f1,#a855f7)" },
                { no: "2", judul: "Observasi Kelas", teks: "Supervisor mengamati pembelajaran secara objektif dan dokumentatif.", latar: "linear-gradient(135deg,#10b981,#06b6d4)" },
                { no: "3", judul: "Pasca Supervisi", teks: "Umpan balik dibahas bersama sebagai dasar perbaikan berikutnya.", latar: "linear-gradient(135deg,#f59e0b,#f97316)" },
              ].map((t) => (
                <div key={t.no} className="flex items-start gap-3">
                  <span className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-bold text-white shadow-sm" style={{ background: t.latar }}>
                    {t.no}
                  </span>
                  <div>
                    <p className="text-slate-800 text-xs font-semibold">{t.judul}</p>
                    <p className="text-slate-500 text-[11px] leading-relaxed mt-0.5">{t.teks}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── DOKUMEN SK ── */}
        {!skLoaded ? null : skList.length > 0 && (
          <section className="mt-6 rounded-3xl bg-white/85 backdrop-blur-sm border border-white p-6 lg:p-8 shadow-xl shadow-indigo-200/40" aria-label="Dokumen SK">
            <div className="flex items-start justify-between gap-4 mb-5 flex-wrap">
              <div>
                <h2 className="text-slate-800 text-lg font-bold flex items-center gap-2">
                  <FileBadge className="w-5 h-5 text-amber-500" /> Dokumen SK (Surat Keputusan)
                </h2>
                <p className="text-slate-500 text-xs mt-1">SK resmi sekolah — klik untuk melihat</p>
              </div>
              <span className="inline-flex items-center gap-1 text-indigo-700 bg-indigo-100 border border-indigo-200 rounded-full px-3 py-1 text-[11px]">
                <FileBadge className="w-3 h-3" /> {skList.length} Dokumen
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {skList.map((s) => (
                <button key={s.id} onClick={() => setSkLihat(s)} className="group flex items-center gap-3 p-3 rounded-xl border border-slate-200 bg-white hover:bg-amber-50 hover:border-amber-200 transition-colors text-left">
                  {s.tipe === "gambar" ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={s.url} alt={s.judul} loading="lazy" className="w-12 h-12 rounded-lg object-cover flex-shrink-0 border border-slate-200" />
                  ) : (
                    <span className="w-12 h-12 rounded-lg flex items-center justify-center flex-shrink-0 bg-rose-100 border border-rose-200">
                      <FileBadge className="w-6 h-6 text-rose-500" />
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-slate-800 truncate">{s.judul}</span>
                    <span className="block text-[11px] text-slate-500 truncate">{s.tipe === "pdf" ? "PDF" : "Gambar"}{s.keterangan ? ` · ${s.keterangan}` : ""}</span>
                  </span>
                  <ExternalLink className="w-4 h-4 text-slate-300 group-hover:text-indigo-500 flex-shrink-0" />
                </button>
              ))}
            </div>
          </section>
        )}

        <p className="text-center text-slate-500 text-xs mt-6">
          © {new Date().getFullYear()} Sistem Supervisi Guru
        </p>
      </div>

      {/* ── LIGHTBOX GALERI ── */}
      {galeriLihat && (() => {
        const idx = tampilGaleri.findIndex((g) => g.id === galeriLihat.id);
        const idxAktual = idx >= 0 ? idx : 0;
        const prevItem = tampilGaleri[(idxAktual - 1 + tampilGaleri.length) % tampilGaleri.length];
        const nextItem = tampilGaleri[(idxAktual + 1) % tampilGaleri.length];
        return (
          <div className="fixed inset-0 z-[70] bg-slate-900/95 flex items-center justify-center p-4" onClick={() => setGaleriLihat(null)}>
            <div className="max-w-4xl w-full relative" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between gap-3 mb-3">
                <div className="min-w-0">
                  <p className="text-white text-sm font-medium truncate">
                    {galeriLihat.tipe === "video" ? "🎬 Video" : "📷 Foto"}{galeriLihat.topik ? ` — ${galeriLihat.topik}` : ""}
                  </p>
                  <p className="text-white/60 text-xs">{idxAktual + 1} / {tampilGaleri.length} · {galeriLihat.sumber === "pengawas" ? "Supervisor" : "Guru"}</p>
                </div>
                <button onClick={() => setGaleriLihat(null)} className="btn btn-sm bg-white/15 text-white hover:bg-white/25 flex-shrink-0">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {galeriLihat.tipe === "link" && galeriLihat.provider === "YOUTUBE" && galeriLihat.providerId ? (
                <div className="aspect-video w-full rounded-xl overflow-hidden bg-black">
                  <iframe src={`https://www.youtube.com/embed/${galeriLihat.providerId}`} title={galeriLihat.topik ?? "Video"} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen className="w-full h-full" />
                </div>
              ) : galeriLihat.tipe === "link" && galeriLihat.provider === "GDRIVE" && galeriLihat.providerId ? (
                <div className="aspect-video w-full rounded-xl overflow-hidden bg-black">
                  <iframe src={`https://drive.google.com/file/d/${galeriLihat.providerId}/preview`} title={galeriLihat.topik ?? "Drive"} allow="autoplay" allowFullScreen className="w-full h-full" />
                </div>
              ) : galeriLihat.tipe === "link" ? (
                <div className="p-8 text-center bg-white/10 rounded-xl">
                  <p className="text-white/80 text-sm mb-3">Pratinjau tidak tersedia.</p>
                  <a href={galeriLihat.url} target="_blank" rel="noopener noreferrer" className="btn-primary inline-flex">Buka Link</a>
                </div>
              ) : galeriLihat.tipe === "video" ? (
                <video src={galeriLihat.url} controls autoPlay playsInline className="w-full max-h-[75vh] rounded-xl bg-black" />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={galeriLihat.url} alt={galeriLihat.topik ?? "Foto"} className="w-full max-h-[75vh] object-contain rounded-xl" />
              )}

              {tampilGaleri.length > 1 && (
                <>
                  <button onClick={() => setGaleriLihat(prevItem)} className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-14 w-10 h-10 rounded-full bg-white/15 hover:bg-white/30 flex items-center justify-center transition-colors">
                    <ChevronLeft className="w-5 h-5 text-white" />
                  </button>
                  <button onClick={() => setGaleriLihat(nextItem)} className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-14 w-10 h-10 rounded-full bg-white/15 hover:bg-white/30 flex items-center justify-center transition-colors">
                    <ChevronRight className="w-5 h-5 text-white" />
                  </button>
                </>
              )}

              {tampilGaleri.length > 1 && (
                <div className="mt-3 flex items-center justify-center gap-2 overflow-x-auto pb-1">
                  {tampilGaleri.map((g, i) => (
                    <button key={g.id} onClick={() => setGaleriLihat(g)}
                      className={`flex-shrink-0 w-12 h-9 rounded-lg overflow-hidden border-2 transition-all ${i === idxAktual ? "border-emerald-400 scale-110" : "border-white/20 opacity-50 hover:opacity-80"}`}>
                      {g.tipe === "foto" ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={g.url} alt="" className="w-full h-full object-cover" loading="lazy" />
                      ) : g.tipe === "link" && g.provider === "YOUTUBE" && g.providerId ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={`https://i.ytimg.com/vi/${g.providerId}/default.jpg`} alt="" className="w-full h-full object-cover" loading="lazy" />
                      ) : (
                        <div className="w-full h-full bg-white/10 flex items-center justify-center">
                          <Film className="w-3 h-3 text-white/60" />
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* ── LIGHTBOX SK ── */}
      {skLihat && (
        <div className="fixed inset-0 z-[70] bg-slate-900/90 flex items-center justify-center p-4" onClick={() => setSkLihat(null)}>
          <div className="max-w-4xl w-full" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between gap-3 mb-2">
              <div className="min-w-0">
                <p className="text-white text-sm font-medium truncate">{skLihat.tipe === "pdf" ? "PDF" : "Gambar"} — {skLihat.judul}</p>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <a href={skLihat.url} target="_blank" rel="noopener noreferrer" className="btn btn-sm bg-white/15 text-white hover:bg-white/25">Tab Baru</a>
                <button onClick={() => setSkLihat(null)} className="btn btn-sm bg-white/15 text-white hover:bg-white/25"><X className="w-4 h-4" /></button>
              </div>
            </div>
            {skLihat.tipe === "pdf" ? (
              <div className="w-full rounded-xl overflow-hidden bg-white" style={{ height: "80vh" }}>
                <object data={skLihat.url} type="application/pdf" className="w-full h-full">
                  <div className="p-8 text-center bg-white rounded-xl">
                    <p className="text-slate-600 text-sm mb-3">Pratinjau PDF tidak didukung browser ini.</p>
                    <a href={skLihat.url} target="_blank" rel="noopener noreferrer" className="btn-primary inline-flex">Buka di Tab Baru</a>
                  </div>
                </object>
              </div>
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={skLihat.url} alt={skLihat.judul} className="w-full max-h-[80vh] object-contain rounded-xl" />
            )}
          </div>
        </div>
      )}

      {/* ── MODAL LOGIN ── */}
      {showLoginModal && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4" style={{ background: "rgba(30,41,59,0.45)", backdropFilter: "blur(6px)" }} onClick={() => setShowLoginModal(false)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-8 relative" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => setShowLoginModal(false)} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 p-1 rounded-lg hover:bg-gray-100">
              <X className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: "linear-gradient(135deg, #5e72e4, #825ee4)" }}>
                <ShieldCheck className="w-5 h-5 text-white" />
              </div>
              <div>
                <h2 className="text-gray-800 text-lg font-bold leading-tight">Selamat Datang</h2>
                <p className="text-gray-400 text-xs">Masuk ke Sistem Supervisi Guru</p>
              </div>
            </div>
            {error && (
              <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 mb-4 text-sm text-red-600">{error}</div>
            )}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="form-label">Email</label>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@email.com" className="form-input" required autoFocus />
              </div>
              <div>
                <label className="form-label">Password</label>
                <div className="relative">
                  <input type={showPass ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" className="form-input pr-10" required />
                  <button type="button" onClick={() => setShowPass(!showPass)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                    {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <button type="submit" disabled={loading} className="w-full btn-primary py-3 rounded-xl flex items-center justify-center gap-2 mt-2 text-sm font-semibold">
                {loading ? <><Loader2 className="w-4 h-4 animate-spin" />Memproses...</> : "Masuk"}
              </button>
            </form>
            <div className="mt-4 text-right">
              <Link href="/forgot-password" className="text-xs text-indigo-600 hover:text-indigo-800 font-medium">Lupa password?</Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
