"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Dock, DockIcon, DockSeparator } from "@/components/ui/dock";
import { FlaticonIcon } from "@/components/FlaticonIcon";
import { EASE_EMPHASIZED } from "@/lib/motion";

interface FeatureItem {
  id: string;
  title: string;
  shortLabel: string;
  desc: string;
  href: string;
  cta: string;
  glassActiveBg: string;
  glassActiveBorder: string;
  glassGlow: string;
  iconIdleColor: string;
  dotColor: string;
  icon: React.ReactNode;
}

const FEATURES: FeatureItem[] = [
  {
    id: "agendamento",
    title: "Agendamento Online",
    shortLabel: "Agenda",
    desc: "Escolha dias e horários livres de manhã ou tarde no celular ou computador, com confirmação instantânea.",
    href: "/paciente/agendar",
    cta: "Abrir Agendamento",
    glassActiveBg: "bg-sky-400/[0.16]",
    glassActiveBorder: "border-sky-300/45",
    glassGlow: "bg-sky-400/30",
    iconIdleColor: "text-sky-300/90",
    dotColor: "bg-sky-400",
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className="relative z-10 h-[19px] w-[19px] transition-colors duration-200"
        aria-hidden="true"
      >
        <rect x="3" y="5" width="18" height="16" rx="4" stroke="currentColor" strokeWidth="1.85" />
        <path d="M3 10H21" stroke="currentColor" strokeWidth="1.85" />
        <path d="M8 3V6.5M16 3V6.5" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" />
        <path
          d="M9 15.2L11.2 17.3L15.4 13.2"
          stroke="currentColor"
          strokeWidth="1.85"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
  {
    id: "notificacoes",
    title: "Notificações Push",
    shortLabel: "Alertas",
    desc: "Lembretes automáticos antes de cada consulta e retorno, avisando tanto o paciente quanto o gestor da clínica.",
    href: "/paciente",
    cta: "Ver Lembretes",
    glassActiveBg: "bg-blue-400/[0.16]",
    glassActiveBorder: "border-blue-300/45",
    glassGlow: "bg-blue-400/30",
    iconIdleColor: "text-blue-300/90",
    dotColor: "bg-blue-400",
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className="relative z-10 h-[19px] w-[19px] transition-colors duration-200"
        aria-hidden="true"
      >
        <path
          d="M18 10C18 6.686 15.314 4 12 4C8.686 4 6 6.686 6 10C6 13.5 4.5 15.2 3.8 16.2C3.4 16.8 3.8 17.6 4.5 17.6H19.5C20.2 17.6 20.6 16.8 20.2 16.2C19.5 15.2 18 13.5 18 10Z"
          stroke="currentColor"
          strokeWidth="1.85"
          strokeLinejoin="round"
        />
        <path
          d="M9.6 20C10.2 20.9 11.05 21.4 12 21.4C12.95 21.4 13.8 20.9 14.4 20"
          stroke="currentColor"
          strokeWidth="1.85"
          strokeLinecap="round"
        />
        <circle cx="18.2" cy="5.8" r="2.2" fill="currentColor" />
      </svg>
    ),
  },
  {
    id: "cronograma",
    title: "Cronograma Visual",
    shortLabel: "Cronograma",
    desc: "Linha do tempo individual com histórico de procedimentos, consultas confirmadas e datas de retorno.",
    href: "/paciente/cronograma",
    cta: "Ver Cronograma",
    glassActiveBg: "bg-indigo-400/[0.16]",
    glassActiveBorder: "border-indigo-300/45",
    glassGlow: "bg-indigo-400/30",
    iconIdleColor: "text-indigo-300/90",
    dotColor: "bg-indigo-400",
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className="relative z-10 h-[19px] w-[19px] transition-colors duration-200"
        aria-hidden="true"
      >
        <circle cx="6" cy="6" r="2.2" fill="currentColor" />
        <circle cx="6" cy="12" r="2.2" stroke="currentColor" strokeWidth="1.85" />
        <circle cx="6" cy="18" r="2.2" fill="currentColor" />
        <path d="M6 8.2V9.8M6 14.2V15.8" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" />
        <path
          d="M11.5 6H20M11.5 12H18M11.5 18H20"
          stroke="currentColor"
          strokeWidth="1.85"
          strokeLinecap="round"
        />
      </svg>
    ),
  },
  {
    id: "seguranca",
    title: "Seus Dados Seguros",
    shortLabel: "LGPD",
    desc: "Proteção reforçada de dados pessoais e dados sensíveis de saúde em conformidade com a LGPD.",
    href: "/privacidade",
    cta: "Política LGPD",
    glassActiveBg: "bg-emerald-400/[0.16]",
    glassActiveBorder: "border-emerald-300/45",
    glassGlow: "bg-emerald-400/30",
    iconIdleColor: "text-emerald-300/90",
    dotColor: "bg-emerald-400",
    icon: (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className="relative z-10 h-[19px] w-[19px] transition-colors duration-200"
        aria-hidden="true"
      >
        <path
          d="M12 3L5 6.1V11.5C5 16.1 8 20.1 12 21.4C16 20.1 19 16.1 19 11.5V6.1L12 3Z"
          stroke="currentColor"
          strokeWidth="1.85"
          strokeLinejoin="round"
        />
        <path
          d="M9.2 12.1L11.2 14.1L15.2 10.1"
          stroke="currentColor"
          strokeWidth="1.85"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    ),
  },
];

export function HeroFeatureDock() {
  const [activeId, setActiveId] = useState<string>(FEATURES[0].id);
  const activeFeature = FEATURES.find((f) => f.id === activeId) ?? FEATURES[0];

  return (
    <div
      id="funcionalidades"
      className="relative z-10 border-t border-white/10 bg-[#041226]/85 px-4 py-8 sm:px-6 sm:py-10"
    >
      <div className="mx-auto flex max-w-3xl flex-col items-center">
        {/* Base sólida e fosca atrás; botões flutuantes com Expo Liquid Glass */}
        <Dock
          magnification={46}
          baseSize={40}
          distance={110}
          direction="middle"
          className="h-[64px] gap-3 rounded-[22px] border-white/[0.07] bg-[#051023] px-4 sm:gap-4 sm:px-5"
        >
          {FEATURES.map((item, idx) => {
            const isActive = item.id === activeId;
            return (
              <React.Fragment key={item.id}>
                <div className="relative flex items-center justify-center">
                  <DockIcon
                    ariaLabel={item.title}
                    active={isActive}
                    onMouseEnter={() => setActiveId(item.id)}
                    onClick={() => setActiveId(item.id)}
                    className={`group overflow-hidden border backdrop-blur-xl backdrop-saturate-150 transition-colors duration-200 ${
                      isActive
                        ? `${item.glassActiveBorder} ${item.glassActiveBg} text-white shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.42),inset_0_-1px_0.5px_rgba(255,255,255,0.08),0_8px_18px_-4px_rgba(0,0,0,0.6)]`
                        : `border-white/[0.14] bg-white/[0.07] ${item.iconIdleColor} shadow-[inset_0_1px_0.5px_rgba(255,255,255,0.26),inset_0_-1px_0.5px_rgba(255,255,255,0.05),0_6px_14px_-4px_rgba(0,0,0,0.5)] hover:border-white/25 hover:bg-white/[0.11] hover:text-white`
                    }`}
                  >
                    {/* Reflexo especular diagonal sutil de vidro líquido */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-[inherit] bg-[linear-gradient(135deg,rgba(255,255,255,0.22)_0%,rgba(255,255,255,0.03)_42%,rgba(255,255,255,0.08)_100%)]"
                    />
                    {/* Brilho cromático refratado interno */}
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute -bottom-2 left-1/2 h-5 w-7 -translate-x-1/2 rounded-full blur-md transition-opacity duration-200 ${item.glassGlow} ${
                        isActive ? "opacity-90" : "opacity-0 group-hover:opacity-50"
                      }`}
                    />
                    {item.icon}
                  </DockIcon>

                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute -bottom-[9px] left-1/2 h-[3px] w-3.5 -translate-x-1/2 rounded-full transition-all duration-200 ${
                      isActive ? `${item.dotColor} scale-100 opacity-100` : "scale-50 opacity-0"
                    }`}
                  />
                </div>
                {idx === 1 && <DockSeparator className="bg-white/[0.09]" />}
              </React.Fragment>
            );
          })}
        </Dock>

        {/* Labels clicáveis abaixo do dock — pílula ativa em Liquid Glass sutil */}
        <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2">
          {FEATURES.map((item) => {
            const isActive = item.id === activeId;
            return (
              <button
                key={`label-${item.id}`}
                type="button"
                onClick={() => setActiveId(item.id)}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-all duration-200 ${
                  isActive
                    ? "border border-white/20 bg-white/[0.1] text-white backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]"
                    : "border border-transparent text-slate-400 hover:text-slate-200"
                }`}
              >
                {item.title}
              </button>
            );
          })}
        </div>

        {/* Card de detalhe sólido fosco com botão CTA flutuante em Liquid Glass */}
        <motion.div
          key={activeFeature.id}
          initial={{ opacity: 0.4, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.16, ease: EASE_EMPHASIZED }}
          className="mt-5 flex w-full max-w-2xl flex-col items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#06142c] px-5 py-4 text-center sm:flex-row sm:text-left"
        >
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-white">{activeFeature.title}</h3>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-300">
              {activeFeature.desc}
            </p>
          </div>
          <Link
            href={activeFeature.href}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/20 bg-white/[0.1] px-4 py-2 text-xs font-bold text-white backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.25)] transition hover:bg-white/[0.16] active:scale-[0.97]"
          >
            <span>{activeFeature.cta}</span>
            <FlaticonIcon name="arrow-small-right" className="text-base" />
          </Link>
        </motion.div>
      </div>
    </div>
  );
}
