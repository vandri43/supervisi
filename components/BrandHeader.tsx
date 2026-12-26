"use client";

import { useEffect, useState } from "react";
import { ClipboardList } from "lucide-react";

interface Brand {
  appName: string;
  appTagline: string;
  logoUrl: string | null;
}

export default function BrandHeader({
  large = true,
  variant = "dark",
  layout = "stack",
}: {
  large?: boolean;
  variant?: "dark" | "light";
  layout?: "stack" | "row";
}) {
  const [brand, setBrand] = useState<Brand>({
    appName: "Supervisi Guru",
    appTagline: "Sistem Supervisi Pembelajaran Mendalam",
    logoUrl: null,
  });

  useEffect(() => {
    fetch("/api/settings")
      .then((r) => r.json())
      .then((data: Brand) => setBrand(data))
      .catch(() => {});
  }, []);

  const terang = variant === "light";

  if (layout === "row") {
    return (
      <div className="flex items-center gap-3 text-left">
        {brand.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={brand.logoUrl}
            alt={brand.appName}
            className="w-11 h-11 rounded-xl object-cover flex-shrink-0 shadow-md shadow-indigo-200"
          />
        ) : (
          <div
            className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 shadow-md shadow-indigo-200"
            style={{ background: "linear-gradient(135deg, #6366f1 0%, #a855f7 50%, #ec4899 100%)" }}
          >
            <ClipboardList className="w-5 h-5 text-white" />
          </div>
        )}
        <div className="min-w-0">
          <h1 className={`${terang ? "text-slate-800" : "text-white"} font-bold text-lg leading-tight truncate`}>{brand.appName}</h1>
          <p className={`${terang ? "text-slate-500" : "text-white/50"} text-xs mt-0.5 truncate`}>{brand.appTagline}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="text-center mb-8">
      {brand.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={brand.logoUrl}
          alt={brand.appName}
          className={`${large ? "w-16 h-16" : "w-9 h-9"} rounded-2xl object-cover mx-auto ${large ? "mb-4" : ""} shadow-xl`}
        />
      ) : (
        <div
          className={`${large ? "w-16 h-16" : "w-9 h-9"} rounded-2xl flex items-center justify-center mx-auto ${large ? "mb-4" : ""} shadow-xl`}
          style={{ background: "linear-gradient(135deg, #6366f1 0%, #a855f7 50%, #ec4899 100%)" }}
        >
          <ClipboardList className={`${large ? "w-8 h-8" : "w-5 h-5"} text-white`} />
        </div>
      )}
      <h1 className={`${terang ? "text-slate-800" : "text-white"} font-bold ${large ? "text-2xl" : "text-sm"}`}>{brand.appName}</h1>
      {large && <p className={`${terang ? "text-slate-500" : "text-white/50"} text-sm mt-1`}>{brand.appTagline}</p>}
    </div>
  );
}
