"use client";

import React from "react";
import Link from "next/link";
import { AuthSplitCard } from "@/components/AuthSplitCard";
import { BrandLogo } from "@/components/BrandLogo";
import { FlaticonIcon } from "@/components/FlaticonIcon";

export function AdminLoginGate() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#041226] px-4 py-12 text-white">
      <div className="mb-6 flex flex-col items-center gap-3">
        <BrandLogo variant="dark" />
        <p className="text-xs text-slate-400">
          Área restrita à equipe autorizada da Clínica Espaço Saúde
        </p>
      </div>

      <div className="w-full max-w-md">
        <AuthSplitCard initialTab="login" mode="admin-gate" />
      </div>

      <Link
        href="/"
        className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 transition hover:text-white"
      >
        <FlaticonIcon name="arrow-left" className="text-xs" />
        <span>Voltar ao início</span>
      </Link>
    </div>
  );
}
