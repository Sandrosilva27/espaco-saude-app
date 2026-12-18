"use client";

import React from "react";

interface BrandLogoProps {
  variant?: "dark" | "light";
  compact?: boolean;
}

export function BrandLogo({ variant = "dark", compact = false }: BrandLogoProps) {
  const isDark = variant === "dark";

  return (
    <div className="inline-flex items-center gap-3 select-none">
      {/* Emblema oficial circular da Clínica Espaço Saúde */}
      <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full shadow-lg shadow-[#042a5e]/30 ring-1 ring-white/15">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/brand/emblem.png"
          alt="Clínica Espaço Saúde"
          width={44}
          height={44}
          className="h-11 w-11 rounded-full object-cover"
        />
      </div>

      {!compact && (
        <div className="flex flex-col leading-none">
          <span
            className={`text-[9px] font-semibold uppercase tracking-[0.26em] ${
              isDark ? "text-slate-300" : "text-slate-500"
            }`}
          >
            Clínica
          </span>
          <span className="mt-0.5 text-[18px] font-extrabold tracking-tight">
            <span className={isDark ? "text-[#16cef0]" : "text-[#0099cc]"}>espaço</span>{" "}
            <span className={isDark ? "text-white" : "text-[#042a5e]"}>saúde</span>
          </span>
          <span
            className={`mt-1 text-[10px] font-medium tracking-wide ${
              isDark ? "text-slate-300/90" : "text-slate-500"
            }`}
          >
            Cuidando de você e da sua família
          </span>
        </div>
      )}
    </div>
  );
}
