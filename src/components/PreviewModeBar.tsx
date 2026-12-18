"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { FlaticonIcon, type FlaticonIconName } from "@/components/FlaticonIcon";
import { TRANSITION_SPRING_PILL } from "@/lib/motion";
import { isFirebaseConfigured } from "@/lib/firebase/config";

const NAV_ROUTES: { href: string; label: string; icon: FlaticonIconName }[] = [
  { href: "/", label: "Início / Acesso", icon: "home" },
  { href: "/paciente", label: "App Paciente", icon: "user" },
  { href: "/admin", label: "Painel Admin", icon: "dashboard" },
  { href: "/privacidade", label: "LGPD", icon: "shield-check" },
];

export function PreviewModeBar() {
  const pathname = usePathname();

  if (isFirebaseConfigured()) {
    return null;
  }

  return (
    <div className="sticky top-0 z-50 border-b border-slate-200/70 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs">
        <div className="flex items-center gap-2 text-slate-600">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 font-semibold text-amber-700 ring-1 ring-amber-200">
            <FlaticonIcon name="eye" className="text-[13px]" />
            Modo Prévia (sem login)
          </span>
          <span className="hidden text-slate-500 sm:inline">
            Navegação livre entre telas até conectar o Firebase Auth/Firestore
          </span>
        </div>

        <nav className="flex items-center gap-1 overflow-x-auto" aria-label="Navegação de prévia">
          {NAV_ROUTES.map((item) => {
            const isActive =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`relative inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-medium transition-colors ${
                  isActive
                    ? "text-white"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="preview-bar-pill"
                    transition={TRANSITION_SPRING_PILL}
                    className="absolute inset-0 -z-10 rounded-full bg-blue-600 shadow-sm shadow-blue-600/30"
                  />
                )}
                <FlaticonIcon
                  name={item.icon}
                  variant={isActive ? "sr" : "rr"}
                  className="text-[13px]"
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
