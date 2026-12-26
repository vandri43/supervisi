"use client";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from "recharts";

interface GuruStat {
  label: string;
  nilai: number | null;
  predikat: string | null;
}

interface DistribusiItem {
  predikat: string;
  label: string;
  jumlah: number;
}

interface GrafikLoginProps {
  perGuru: GuruStat[];
  distribusi: DistribusiItem[];
  rataTahap: { pra: number | null; observasi: number | null; pasca: number | null };
}

const WARNA_PREDIKAT: Record<string, string> = {
  SANGAT_BAIK: "#10b981",
  BAIK: "#6366f1",
  CUKUP: "#f59e0b",
  KURANG: "#f43f5e",
};

export default function GrafikLogin({ perGuru }: GrafikLoginProps) {
  return (
    <div>
      <div className="h-64">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={perGuru} margin={{ top: 8, right: 8, left: -18, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(100,116,139,0.18)" vertical={false} />
            <XAxis
              dataKey="label"
              tick={false}
              axisLine={{ stroke: "rgba(100,116,139,0.35)" }}
              tickLine={false}
            />
          <YAxis
            domain={[0, 100]}
            tick={{ fontSize: 11, fill: "#64748b" }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            cursor={{ fill: "rgba(99,102,241,0.08)" }}
            contentStyle={{
              background: "#ffffff",
              border: "1px solid #e2e8f0",
              borderRadius: 10,
              color: "#1e293b",
              fontSize: 12,
              boxShadow: "0 8px 24px rgba(99,102,241,0.15)",
            }}
            labelStyle={{ color: "#1e293b", fontWeight: 600 }}
            formatter={(value) => [`${value ?? 0} / 100`, "Nilai"]}
          />
          <Bar dataKey="nilai" radius={[6, 6, 0, 0]} maxBarSize={40}>
            {perGuru.map((g) => (
              <Cell key={g.label} fill={WARNA_PREDIKAT[g.predikat ?? ""] ?? "#6366f1"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
    <p className="text-slate-400 text-[11px] text-center mt-1">
      {perGuru.length} guru · arahkan kursor ke batang untuk melihat nilai
    </p>
  </div>
  );
}
