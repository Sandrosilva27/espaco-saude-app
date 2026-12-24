"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { BrandLogo } from "@/components/BrandLogo";
import { AuthSplitCard, type AuthTab } from "@/components/AuthSplitCard";
import { useAuth } from "@/components/AuthProvider";
import { FlaticonIcon, type FlaticonIconName } from "@/components/FlaticonIcon";
import { HeroFeatureDock } from "@/components/HeroFeatureDock";
import { CardStack, CardStackItem } from "@/components/ui/card-stack";
import { InteractiveHoverButton } from "@/components/ui/interactive-hover-button";
import { RibbonBackground } from "@/components/ui/ribbon-background";
import { ShimmerButton } from "@/components/ui/shimmer-button";
import {
  EASE_EMPHASIZED,
  modalBackdrop,
  modalPanel,
} from "@/lib/motion";

const BENEFITS = [
  "Receba lembretes de consultas e retornos programados",
  "Acompanhe seu cronograma individual de procedimentos",
  "Complete sua ficha clínica digital com segurança",
  "Conecte-se à comunidade e avisos da Clínica Espaço Saúde",
];

const JOURNEY_CARDS: {
  step: string;
  title: string;
  subtitle: string;
  desc: string;
  icon: FlaticonIconName;
  gradient: string;
}[] = [
  {
    step: "Etapa 01",
    title: "Cadastro Rápido & Ficha Clínica LGPD",
    subtitle: "Identificação segura e consentimento transparente",
    desc: "Crie sua conta com nome completo, CPF, e-mail, telefone e nascimento. Depois complete tipo sanguíneo, alergias e medicamentos no seu ritmo.",
    icon: "shield-check",
    gradient: "from-[#0b1324] via-[#132242] to-[#1e3a8a]",
  },
  {
    step: "Etapa 02",
    title: "Agendamento Inteligente de Horários",
    subtitle: "Dias e períodos de manhã e tarde sempre atualizados",
    desc: "Escolha o procedimento, o profissional e o melhor horário livre em poucos toques, com confirmação imediata na tela.",
    icon: "calendar-check",
    gradient: "from-[#1e40af] via-[#2563eb] to-[#3b82f6]",
  },
  {
    step: "Etapa 03",
    title: "Cronograma Visual Individual",
    subtitle: "Linha do tempo clara de cada atendimento",
    desc: "Acompanhe consultas realizadas, procedimentos confirmados e datas futuras de retorno organizadas de forma individual e visual.",
    icon: "calendar-clock",
    gradient: "from-[#0f766e] via-[#0d9488] to-[#0284c7]",
  },
  {
    step: "Etapa 04",
    title: "Controle de Retornos & Alertas Duplos",
    subtitle: "Lembrete automático para paciente e dono da clínica",
    desc: "Ao concluir um procedimento, o administrador programa o retorno (15, 30, 60 ou 90 dias) e o sistema prepara avisos para ambas as pontas.",
    icon: "bell",
    gradient: "from-[#1e1b4b] via-[#312e81] to-[#2563eb]",
  },
];

export default function LandingPage() {
  const [authModalTab, setAuthModalTab] = useState<AuthTab | null>(null);
  const { isAuthenticated, isAdmin, loading: authLoading, logout } = useAuth();

  useEffect(() => {
    if (authLoading || isAuthenticated) return;
    const param = new URLSearchParams(window.location.search).get("auth");
    if (param === "login" || param === "register") {
      setAuthModalTab(param);
    }
  }, [authLoading, isAuthenticated]);

  return (
    <div className="min-h-screen bg-[#f5f8ff] text-slate-900">
      {/* DARK HERO com RibbonBackground WebGL na paleta oficial da Clínica Espaço Saúde */}
      <section className="relative overflow-hidden bg-[#041226] text-white">
        {/* Inspira UI RibbonBackground (WebGL Shader) */}
        <RibbonBackground
          className="inset-0 h-full"
          backgroundColor="#041226"
          colors={["#042147", "#06366b", "#085b9c", "#0088c7", "#00c2e0"]}
          enableShadows={true}
          angle={-14}
          speed={0.65}
        />
        {/* Subtle readability scrim */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#041226]/60 via-[#041226]/30 to-[#041226]/85"
        />

        {/* Navbar: Entrar e Cadastrar lado a lado */}
        <header className="relative z-10 mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-5 sm:px-6">
          <BrandLogo variant="dark" />
          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-300 md:flex">
            <a href="#inicio" className="text-white transition hover:text-sky-400">
              Início
            </a>
            <a href="#funcionalidades" className="transition hover:text-white">
              Funcionalidades
            </a>
            <a href="#como-funciona" className="transition hover:text-white">
              Como Funciona
            </a>
            <Link href="/privacidade" className="transition hover:text-white">
              LGPD & Privacidade
            </Link>
          </nav>

          <div className="flex shrink-0 items-center gap-2.5">
            {isAuthenticated ? (
              <>
                <Link
                  href={isAdmin ? "/admin" : "/paciente"}
                  className="inline-flex items-center gap-2 rounded-full border border-sky-400/35 bg-gradient-to-r from-blue-600 to-sky-500 px-4 py-2 text-xs font-bold text-white shadow-lg shadow-blue-600/30 transition hover:brightness-110 sm:px-5 sm:py-2.5"
                >
                  <FlaticonIcon name={isAdmin ? "dashboard" : "user"} className="text-xs" />
                  <span>{isAdmin ? "Painel da Clínica" : "Minha Área"}</span>
                </Link>
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="rounded-full border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-md transition hover:bg-white/20 sm:px-4 sm:py-2.5"
                >
                  Sair
                </button>
              </>
            ) : (
              <>
                <InteractiveHoverButton
                  text="Entrar"
                  onClick={() => setAuthModalTab("login")}
                  className="border-white/20 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-md hover:border-sky-300/70 hover:shadow-lg hover:shadow-sky-500/20 sm:px-5 sm:py-2.5"
                  dotClassName="bg-sky-400"
                  hoverContentClassName="text-[#070d1c] font-bold"
                />

                <InteractiveHoverButton
                  text="Cadastrar"
                  onClick={() => setAuthModalTab("register")}
                  className="border-sky-400/35 bg-gradient-to-r from-blue-600 to-sky-500 px-3.5 py-2 text-xs font-bold text-white shadow-lg shadow-blue-600/30 hover:border-white/80 hover:shadow-xl hover:shadow-sky-500/30 sm:px-5 sm:py-2.5"
                  dotClassName="bg-white"
                  hoverContentClassName="text-blue-700 font-bold"
                />
              </>
            )}
          </div>
        </header>

        {/* Hero Content: Clean centered editorial headline */}
        <div
          id="inicio"
          className="relative z-10 mx-auto max-w-4xl px-6 pb-16 pt-10 text-center lg:pb-24 lg:pt-16"
        >
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: EASE_EMPHASIZED }}
            className="flex flex-col items-center"
          >
            <h1 className="text-4xl font-extrabold leading-[1.1] tracking-tight sm:text-5xl lg:text-[58px]">
              Sua saúde em dia, com{" "}
              <span className="bg-gradient-to-r from-[#16cef0] to-[#0ea5e9] bg-clip-text text-transparent">
                lembretes automáticos!
              </span>
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
              Agende suas consultas na{" "}
              <strong className="text-white">Clínica Espaço Saúde</strong>, acompanhe seu
              cronograma visual de procedimentos e retornos — cuidando de você e da sua família em
              um só lugar.
            </p>

            {/* Quick action buttons */}
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              {isAuthenticated ? (
                <Link
                  href={isAdmin ? "/admin" : "/paciente"}
                  className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-blue-600 to-sky-500 px-6 py-3.5 text-sm font-bold text-white shadow-xl shadow-blue-600/30 transition hover:brightness-110 active:scale-[0.98]"
                >
                  <span>{isAdmin ? "Acessar Painel da Clínica" : "Acessar Minha Área"}</span>
                  <FlaticonIcon name="arrow-small-right" className="text-lg" />
                </Link>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => setAuthModalTab("register")}
                    className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-blue-600 to-sky-500 px-6 py-3.5 text-sm font-bold text-white shadow-xl shadow-blue-600/30 transition hover:brightness-110 active:scale-[0.98]"
                  >
                    <span>Criar Minha Conta</span>
                    <FlaticonIcon name="arrow-small-right" className="text-lg" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setAuthModalTab("login")}
                    className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-5 py-3.5 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/10 active:scale-[0.98]"
                  >
                    <FlaticonIcon name="user" className="text-sm text-sky-400" />
                    <span>Já tenho conta</span>
                  </button>
                </>
              )}
            </div>
          </motion.div>
        </div>

        {/* Bottom Interactive Feature Dock (Inspira UI Dock port) */}
        <HeroFeatureDock />
      </section>

      {/* LIGHT SECTION: Benefits + Sticky Scroll CardStack Showcase */}
      <section id="como-funciona" className="mx-auto max-w-7xl px-6 py-20">
        <div className="mx-auto max-w-3xl text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-100 px-3.5 py-1 text-xs font-bold text-blue-700">
            <FlaticonIcon name="hand-holding-heart" className="text-sm" />
            Mais praticidade para você
          </span>
          <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            Tudo que você precisa,{" "}
            <span className="text-blue-600">na palma da sua mão.</span>
          </h2>
          <p className="mt-3 text-base leading-relaxed text-slate-600">
            Desenvolvido para eliminar esquecimentos de retornos e aproximar pacientes e equipe
            clínica com uma experiência leve, moderna e intuitiva.
          </p>

          <div className="mt-8 grid gap-3 text-left sm:grid-cols-2">
            {BENEFITS.map((benefit) => (
              <div
                key={benefit}
                className="flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 text-sm font-medium text-slate-700 shadow-xs"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white">
                  <FlaticonIcon name="check" className="text-[11px]" />
                </span>
                <span>{benefit}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Sticky Scroll CardStack Showcase */}
        <div className="mt-20">
          <div className="mx-auto max-w-2xl text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-100 px-3.5 py-1 text-xs font-bold text-blue-700">
              <FlaticonIcon name="apps" className="text-xs" />
              Jornada Completa em 4 Etapas
            </span>
            <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Role para explorar cada etapa da{" "}
              <span className="text-[#0099cc]">Clínica Espaço Saúde</span>
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              Cards interativos empilháveis durante a rolagem — da primeira ficha ao retorno
              programado.
            </p>
          </div>

          <CardStack
            totalCards={JOURNEY_CARDS.length}
            scaleMultiplier={0}
            className="mx-auto mt-10 max-w-3xl space-y-24 pb-0"
          >
            {JOURNEY_CARDS.map((card, idx) => (
              <CardStackItem
                key={card.step}
                index={idx}
                topPosition="96px"
              >
                <div
                  className={`relative flex h-[290px] flex-col justify-between overflow-hidden rounded-[32px] bg-gradient-to-br ${card.gradient} p-6 text-white shadow-2xl shadow-blue-950/25 ring-1 ring-white/15 sm:h-[260px] sm:p-9`}
                >
                  <div className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-white/10 blur-2xl" />

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-bold backdrop-blur">
                      <FlaticonIcon name={card.icon} className="text-sm" />
                      {card.step}
                    </span>
                    <span className="text-[11px] font-semibold text-white/75 sm:text-xs">
                      {card.subtitle}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-xl font-extrabold leading-tight tracking-tight sm:text-3xl">
                      {card.title}
                    </h3>
                    <p className="mt-2.5 max-w-xl text-xs leading-relaxed text-white/85 sm:mt-3 sm:text-sm">
                      {card.desc}
                    </p>
                  </div>
                </div>
              </CardStackItem>
            ))}
          </CardStack>
        </div>

        {/* Bottom Dark Banner */}
        <div className="mt-16 overflow-hidden rounded-[32px] bg-gradient-to-r from-[#0b1324] via-[#132242] to-[#0b1324] p-8 text-white shadow-2xl shadow-blue-950/20 sm:p-12">
          <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div className="max-w-xl">
              <h3 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                Tecnologia a favor da{" "}
                <span className="text-sky-400">sua saúde!</span>
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                Uma clínica mais conectada, cuidando de você em todas as etapas do atendimento — da
                primeira avaliação até o acompanhamento de cada retorno.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setAuthModalTab("register")}
                className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-blue-500 to-sky-400 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-sky-500/25 transition hover:brightness-110 active:scale-[0.98]"
              >
                <span>Criar Minha Conta</span>
                <FlaticonIcon name="arrow-small-right" className="text-lg" />
              </button>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200/80 bg-white py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-6 text-xs text-slate-500 lg:flex-row">
          <BrandLogo variant="light" />

          <div className="flex flex-wrap items-center justify-center gap-3">
            <ShimmerButton
              href="https://wa.me/5598984874087"
              target="_blank"
              rel="noopener noreferrer"
              ariaLabel="Falar no WhatsApp da Clínica Espaço Saúde"
              background="linear-gradient(135deg, #064e3b 0%, #047857 100%)"
              shimmerColor="#6ee7b7"
              shimmerSize="0.1em"
              shimmerDuration="2.8s"
              className="shadow-md shadow-emerald-900/20"
            >
              <svg
                viewBox="0 0 24 24"
                fill="currentColor"
                className="h-4 w-4 text-emerald-300"
                aria-hidden="true"
              >
                <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91C2.13 13.66 2.59 15.36 3.45 16.86L2.05 22L7.3 20.62C8.75 21.41 10.38 21.83 12.04 21.83C17.5 21.83 21.95 17.38 21.95 11.92C21.95 9.27 20.92 6.78 19.05 4.91C17.18 3.04 14.69 2 12.04 2ZM12.05 20.15C10.57 20.15 9.11 19.75 7.84 19L7.54 18.82L4.42 19.64L5.25 16.6L5.05 16.29C4.23 14.98 3.8 13.47 3.8 11.91C3.8 7.37 7.5 3.67 12.05 3.67C14.25 3.67 16.32 4.53 17.87 6.09C19.43 7.64 20.28 9.71 20.28 11.92C20.28 16.46 16.58 20.15 12.05 20.15ZM16.57 13.99C16.32 13.87 15.11 13.27 14.88 13.19C14.66 13.11 14.49 13.07 14.33 13.31C14.16 13.56 13.69 14.12 13.54 14.28C13.4 14.45 13.25 14.47 13 14.34C12.76 14.22 11.96 13.96 11.01 13.11C10.27 12.45 9.77 11.64 9.63 11.39C9.49 11.15 9.61 11.02 9.74 10.89C9.85 10.78 9.99 10.6 10.11 10.46C10.23 10.31 10.27 10.21 10.36 10.05C10.44 9.88 10.4 9.74 10.34 9.62C10.27 9.49 9.78 8.28 9.57 7.78C9.37 7.3 9.17 7.37 9.02 7.36H8.55C8.38 7.36 8.12 7.42 7.89 7.67C7.66 7.92 7.03 8.51 7.03 9.72C7.03 10.93 7.91 12.1 8.03 12.26C8.16 12.43 9.77 14.91 12.24 15.98C12.83 16.23 13.29 16.39 13.64 16.5C14.23 16.69 14.77 16.66 15.2 16.6C15.67 16.53 16.65 16.01 16.86 15.43C17.06 14.86 17.06 14.36 17 14.26C16.94 14.15 16.82 14.11 16.57 13.99Z" />
              </svg>
              <span>WhatsApp</span>
            </ShimmerButton>

            <ShimmerButton
              href="https://www.instagram.com/espacosaudetutoia/"
              target="_blank"
              rel="noopener noreferrer"
              ariaLabel="Acessar Instagram da Clínica Espaço Saúde"
              background="linear-gradient(135deg, #3b0764 0%, #831843 55%, #be185d 100%)"
              shimmerColor="#f9a8d4"
              shimmerSize="0.1em"
              shimmerDuration="2.8s"
              className="shadow-md shadow-pink-900/20"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-4 w-4 text-pink-200"
                aria-hidden="true"
              >
                <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" />
                <circle cx="12" cy="12" r="4.2" />
                <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
              </svg>
              <span>Instagram</span>
            </ShimmerButton>
          </div>

          <div className="flex flex-col items-center gap-1.5 text-center lg:items-end lg:text-right">
            <p>© 2026 Clínica Espaço Saúde • CNPJ 44.833.202/0001-09 — Cuidando de você e da sua família.</p>
            <Link href="/privacidade" className="font-semibold text-[#0099cc] hover:underline">
              Política de Privacidade (LGPD)
            </Link>
          </div>
        </div>
      </footer>

      {/* Modal de Entrar / Cadastrar acionado pelos botões do topo */}
      <AnimatePresence>
        {authModalTab && (
          <motion.div
            variants={modalBackdrop}
            initial="hidden"
            animate="visible"
            exit="exit"
            onClick={() => setAuthModalTab(null)}
            className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/65 p-4 backdrop-blur-sm"
          >
            <motion.div
              variants={modalPanel}
              initial="hidden"
              animate="visible"
              exit="exit"
              onClick={(e) => e.stopPropagation()}
              className="my-auto w-full max-w-md"
            >
              <AuthSplitCard
                initialTab={authModalTab}
                onClose={() => setAuthModalTab(null)}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
