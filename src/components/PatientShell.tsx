"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useScroll,
} from "framer-motion";
import { useAuth } from "@/components/AuthProvider";
import { usePatientData } from "@/components/PatientDataProvider";
import { BrandLogo } from "@/components/BrandLogo";
import { FlaticonIcon, type FlaticonIconName } from "@/components/FlaticonIcon";
import { isFirebaseConfigured } from "@/lib/firebase/config";
import { EASE_EMPHASIZED, EASE_EXIT, TRANSITION_SPRING_PILL } from "@/lib/motion";

const PATIENT_NAV: {
  href: string;
  label: string;
  icon: FlaticonIconName;
  exact: boolean;
}[] = [
  { href: "/paciente", label: "Início", icon: "house-chimney-heart", exact: true },
  { href: "/paciente/agendar", label: "Agenda", icon: "calendar-heart", exact: false },
  { href: "/paciente/cronograma", label: "Cronograma", icon: "list-timeline", exact: false },
  { href: "/paciente/mensagens", label: "Mensagens", icon: "comment-medical", exact: false },
  { href: "/paciente/perfil", label: "Perfil", icon: "clipboard-user", exact: false },
];

export function PatientShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, profile, loading, isAdmin, logout } = useAuth();
  const {
    appointments,
    unreadMessagesCount,
    incomingMessageNotification,
    dismissIncomingNotification,
  } = usePatientData();
  const configured = isFirebaseConfigured();
  const [notifOpen, setNotifOpen] = useState(false);
  const [dockVisible, setDockVisible] = useState(true);
  const { scrollY } = useScroll();
  const lastScrollY = useRef(0);

  useEffect(() => {
    if (configured && !loading && !user) {
      router.replace("/?auth=login");
    }
  }, [configured, loading, user, router]);

  useEffect(() => {
    setDockVisible(true);
    lastScrollY.current = window.scrollY || 0;
  }, [pathname]);

  useEffect(() => {
    if (!incomingMessageNotification) return;
    if (pathname.startsWith("/paciente/mensagens")) {
      dismissIncomingNotification();
      return;
    }

    const timerId = window.setTimeout(() => {
      dismissIncomingNotification();
    }, 12_000);

    return () => window.clearTimeout(timerId);
  }, [incomingMessageNotification, pathname, dismissIncomingNotification]);

  useMotionValueEvent(scrollY, "change", (latest) => {
    if (latest <= 24) {
      setDockVisible(true);
      lastScrollY.current = latest;
      return;
    }

    const delta = latest - lastScrollY.current;
    if (delta > 8) {
      setDockVisible(false);
      lastScrollY.current = latest;
    } else if (delta < -6) {
      setDockVisible(true);
      lastScrollY.current = latest;
    }
  });

  if (configured && (loading || !user)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f5f8ff] px-6 text-slate-700">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="h-9 w-9 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
          <p className="text-sm font-semibold">
            {loading ? "Carregando sua área..." : "Redirecionando para o login..."}
          </p>
        </div>
      </div>
    );
  }

  const displayName =
    profile?.fullName || user?.displayName || "Paciente";
  const firstName = displayName.split(" ")[0];
  const shortName = displayName.split(" ").slice(0, 2).join(" ");
  const initials =
    profile?.avatarInitials ||
    displayName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") ||
    "ES";

  const upcomingAppointments = appointments.filter(
    (a) =>
      a.status === "confirmada" ||
      a.status === "aguardando" ||
      a.status === "retorno_pendente"
  );
  const upcomingCount = upcomingAppointments.length;

  return (
    <div className="min-h-screen bg-[#f5f8ff] pb-24 lg:pb-10">
      <div className="mx-auto flex max-w-7xl lg:gap-8 lg:px-6 lg:pt-6">
        {/* Desktop Sidebar */}
        <aside className="hidden w-64 shrink-0 lg:block">
          <div className="sticky top-16 rounded-[28px] border border-slate-200/80 bg-white p-5 shadow-lg shadow-blue-950/5">
            <Link href="/" className="block">
              <BrandLogo variant="light" />
            </Link>

            <div className="mt-6 flex items-center gap-3 rounded-2xl bg-[#f5f8ff] p-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-sky-500 text-xs font-bold text-white shadow-sm">
                {initials}
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-slate-900">{shortName}</p>
                <p className="truncate text-[11px] text-slate-500">
                  {isAdmin ? "Administrador • Visão Paciente" : "Paciente"}
                </p>
              </div>
            </div>

            <nav className="mt-6 space-y-1.5" aria-label="Menu do paciente">
              {PATIENT_NAV.map((item) => {
                const isActive = item.exact
                  ? pathname === item.href
                  : pathname.startsWith(item.href);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`relative flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                      isActive
                        ? "text-white"
                        : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="patient-desktop-nav"
                        transition={TRANSITION_SPRING_PILL}
                        className="absolute inset-0 -z-10 rounded-2xl bg-[#3b71f7] shadow-md shadow-blue-600/25"
                      />
                    )}
                    <FlaticonIcon
                      name={item.icon}
                      variant={isActive ? "sr" : "rr"}
                      className="text-base"
                    />
                    <span className="flex-1">{item.label}</span>
                    <AnimatePresence>
                      {item.href === "/paciente/mensagens" &&
                        unreadMessagesCount > 0 && (
                          <motion.span
                            key="desktop-unread-badge"
                            initial={{ opacity: 0, scale: 0.7 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.7 }}
                            transition={{ duration: 0.2, ease: EASE_EMPHASIZED }}
                            aria-label={`${unreadMessagesCount} mensagens não lidas`}
                            className={`inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                              isActive
                                ? "bg-white text-blue-700"
                                : "bg-rose-500 text-white shadow-sm shadow-rose-500/30"
                            }`}
                          >
                            {unreadMessagesCount > 99 ? "99+" : unreadMessagesCount}
                          </motion.span>
                        )}
                    </AnimatePresence>
                  </Link>
                );
              })}
            </nav>

            <div className="mt-6 space-y-2">
              {isAdmin && (
                <Link
                  href="/admin"
                  className="flex w-full items-center justify-center gap-2 rounded-2xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs font-bold text-blue-700 transition hover:bg-blue-100"
                >
                  <FlaticonIcon name="dashboard" className="text-sm" />
                  <span>Voltar ao Painel Admin</span>
                </Link>
              )}

              {configured && user && (
                <button
                  type="button"
                  onClick={async () => {
                    await logout();
                    router.replace("/");
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-bold text-slate-600 transition hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200"
                >
                  <FlaticonIcon name="arrow-left" className="text-xs" />
                  <span>Sair da conta</span>
                </button>
              )}
            </div>
          </div>
        </aside>

        {/* Main Content Area */}
        <div className="min-w-0 flex-1 px-4 pt-4 sm:px-6 lg:px-0 lg:pt-0">
          {/* Mobile / Compact Top Header */}
          <header className="mb-5 flex items-center justify-between rounded-3xl border border-slate-200/70 bg-white/90 px-4 py-3 shadow-sm backdrop-blur-md">
            <div className="flex items-center gap-3">
              <Link
                href="/paciente/perfil"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-[#3b71f7] to-sky-500 text-xs font-bold text-white shadow-sm lg:hidden"
                aria-label="Perfil do paciente"
              >
                {initials}
              </Link>
              <div className="lg:hidden">
                <BrandLogo variant="light" compact />
              </div>
              <div className="hidden lg:block">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Portal do Paciente
                </p>
                <p className="text-sm font-bold text-slate-900">
                  Olá, {firstName}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {isAdmin && (
                <Link
                  href="/admin"
                  className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 transition hover:bg-blue-100 lg:hidden"
                >
                  <FlaticonIcon name="dashboard" className="text-xs" />
                  <span>Admin</span>
                </Link>
              )}

              <Link
                href="/paciente/agendar"
                className="hidden items-center gap-1.5 rounded-full bg-[#3b71f7] px-4 py-2 text-xs font-bold text-white shadow-sm shadow-blue-600/25 transition hover:bg-blue-700 sm:inline-flex"
              >
                <FlaticonIcon name="calendar-plus" className="text-sm" />
                <span>Nova Consulta</span>
              </Link>

              {configured && user && (
                <button
                  type="button"
                  onClick={async () => {
                    await logout();
                    router.replace("/");
                  }}
                  aria-label="Sair da conta"
                  className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-rose-50 hover:text-rose-700 lg:hidden"
                >
                  <span>Sair</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label="Abrir central de lembretes"
                className="relative flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50 active:scale-95"
              >
                <FlaticonIcon name="bell" variant="sr" className="text-base text-[#3b71f7]" />
                {upcomingCount > 0 && (
                  <span className="absolute right-2 top-2 flex h-2.5 w-2.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-sky-400 opacity-75" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-blue-600" />
                  </span>
                )}
              </button>
            </div>
          </header>

          {/* Main page children */}
          <main>{children}</main>
        </div>
      </div>

      {/* Mobile Floating White Bottom Bar with discreet blue border (retracts on scroll down, returns on scroll up) */}
      <motion.nav
        aria-label="Navegação principal mobile"
        initial={false}
        animate={
          dockVisible
            ? {
                y: 0,
                scale: 1,
                opacity: 1,
                transition: { duration: 0.36, ease: EASE_EMPHASIZED },
              }
            : {
                y: 112,
                scale: 0.92,
                opacity: 0,
                transition: { duration: 0.24, ease: EASE_EXIT },
              }
        }
        className={`fixed bottom-3 left-3 right-3 z-40 mx-auto max-w-md overflow-hidden rounded-[30px] border-[1.5px] border-[#1d4ed8]/65 bg-white/95 px-2 pb-2.5 pt-2 text-[#0f295c] shadow-[0_14px_34px_-10px_rgba(29,78,216,0.28),0_2px_10px_rgba(15,23,42,0.06)] backdrop-blur-xl lg:hidden ${
          dockVisible ? "pointer-events-auto" : "pointer-events-none"
        }`}
      >
        {/* Subtle top edge highlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-blue-100/90 to-transparent"
        />

        <div className="relative grid grid-cols-5 items-stretch">
          {PATIENT_NAV.map((item, idx) => {
            const isActive = item.exact
              ? pathname === item.href
              : pathname.startsWith(item.href);
            const nextItem = PATIENT_NAV[idx + 1];
            const isNextActive = nextItem
              ? nextItem.exact
                ? pathname === nextItem.href
                : pathname.startsWith(nextItem.href)
              : false;
            const showDivider = idx < PATIENT_NAV.length - 1 && !isActive && !isNextActive;

            return (
              <div
                key={item.href}
                className={`relative flex ${
                  showDivider ? "border-r border-slate-200/80" : ""
                }`}
              >
                <Link
                  href={item.href}
                  className={`relative flex w-full flex-col items-center justify-center rounded-[22px] py-2 text-[10px] font-bold transition-colors ${
                    isActive
                      ? "text-white"
                      : "text-[#0f295c] hover:text-[#1d4ed8]"
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="patient-mobile-pill"
                      transition={TRANSITION_SPRING_PILL}
                      className="absolute inset-0 -z-10 rounded-[22px] bg-gradient-to-b from-[#1a63f6] to-[#0b40c6] shadow-[0_6px_16px_-4px_rgba(26,99,246,0.5)]"
                    />
                  )}
                  <motion.span
                    animate={{ scale: isActive ? 1.08 : 1, y: isActive ? -1 : 0 }}
                    transition={TRANSITION_SPRING_PILL}
                    className="relative inline-flex"
                  >
                    <FlaticonIcon
                      name={item.icon}
                      variant={isActive ? "sr" : "rr"}
                      className="text-[19px]"
                    />
                    <AnimatePresence>
                      {item.href === "/paciente/mensagens" &&
                        unreadMessagesCount > 0 && (
                          <motion.span
                            key="mobile-unread-badge"
                            initial={{ opacity: 0, scale: 0.6 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.6 }}
                            transition={{ duration: 0.18, ease: EASE_EMPHASIZED }}
                            aria-label={`${unreadMessagesCount} mensagens não lidas`}
                            className={`absolute -right-2.5 -top-1.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-extrabold leading-none text-white ring-2 ${
                              isActive ? "ring-blue-600" : "ring-white"
                            }`}
                          >
                            {unreadMessagesCount > 9 ? "9+" : unreadMessagesCount}
                          </motion.span>
                        )}
                    </AnimatePresence>
                  </motion.span>
                  <span className="mt-1">{item.label}</span>
                </Link>
              </div>
            );
          })}
        </div>

        {/* Sleek centered blue accent indicator */}
        <div
          aria-hidden="true"
          className="mx-auto mt-1.5 h-[3.5px] w-10 rounded-full bg-[#1a63f6]/85"
        />
      </motion.nav>

      {/* Floating Live Clinic Reply Banner (elderly-friendly high contrast) */}
      <AnimatePresence>
        {incomingMessageNotification &&
          !pathname.startsWith("/paciente/mensagens") && (
            <motion.div
              key={incomingMessageNotification.id}
              initial={{ opacity: 0, y: -18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -14, scale: 0.96 }}
              transition={{ duration: 0.28, ease: EASE_EMPHASIZED }}
              role="status"
              className="fixed left-4 right-4 top-4 z-50 mx-auto max-w-md rounded-3xl border-2 border-blue-200 bg-white p-4 shadow-2xl shadow-blue-950/20 sm:left-auto sm:right-5 sm:top-5"
            >
              <div className="flex items-start gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/brand/emblem.png"
                  alt="Clínica Espaço Saúde"
                  width={44}
                  height={44}
                  className="h-11 w-11 shrink-0 rounded-full shadow-sm"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-extrabold uppercase tracking-wider text-blue-700">
                    Nova resposta da Clínica
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-sm font-medium leading-snug text-slate-800">
                    {incomingMessageNotification.text}
                  </p>
                  <div className="mt-3 flex items-center gap-2">
                    <Link
                      href="/paciente/mensagens"
                      onClick={dismissIncomingNotification}
                      className="inline-flex items-center gap-1.5 rounded-2xl bg-[#3b71f7] px-4 py-2 text-xs font-extrabold text-white shadow-sm transition hover:bg-blue-700"
                    >
                      <FlaticonIcon name="comment-medical" className="text-xs" />
                      <span>Ver mensagem</span>
                    </Link>
                    <button
                      type="button"
                      onClick={dismissIncomingNotification}
                      className="rounded-2xl px-3 py-2 text-xs font-bold text-slate-500 transition hover:bg-slate-100"
                    >
                      Fechar
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={dismissIncomingNotification}
                  aria-label="Fechar aviso de mensagem"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200"
                >
                  <FlaticonIcon name="cross-small" className="text-sm" />
                </button>
              </div>
            </motion.div>
          )}
      </AnimatePresence>

      {/* Reminders Drawer */}
      <AnimatePresence>
        {notifOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setNotifOpen(false)}
              className="fixed inset-0 z-50 bg-slate-900/30 backdrop-blur-[2px]"
            />
            <motion.aside
              initial={{ opacity: 0, x: 40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 40 }}
              transition={{ duration: 0.28, ease: EASE_EMPHASIZED }}
              className="fixed bottom-4 right-4 top-16 z-50 w-[calc(100%-2rem)] max-w-sm overflow-y-auto rounded-3xl border border-slate-200 bg-white p-5 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Lembretes & Retornos</h2>
                  <p className="text-xs text-slate-500">Alertas automáticos da sua agenda</p>
                </div>
                <button
                  type="button"
                  onClick={() => setNotifOpen(false)}
                  aria-label="Fechar lembretes"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
                >
                  <FlaticonIcon name="cross-small" className="text-base" />
                </button>
              </div>

              <div className="mt-4 space-y-3">
                {upcomingAppointments.length > 0 ? (
                  upcomingAppointments.map((apt) => (
                    <div
                      key={apt.id}
                      className="rounded-2xl border border-blue-100 bg-blue-50/60 p-3.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-blue-700">{apt.procedure}</span>
                        <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-blue-600">
                          {apt.time}
                        </span>
                      </div>
                      <p className="mt-1 text-slate-600">{apt.dateLabel}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {apt.professional?.name || "Equipe Clínica Espaço Saúde"}
                      </p>
                      <div className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-emerald-700">
                        <FlaticonIcon name="clock" className="text-xs" />
                        <span>Lembrete programado (paciente + clínica)</span>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/80 p-5 text-center">
                    <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
                      <FlaticonIcon name="bell" className="text-lg" />
                    </div>
                    <p className="mt-3 text-xs font-bold text-slate-800">
                      Nenhum lembrete ou retorno ativo no momento
                    </p>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                      Quando você agendar uma consulta ou tiver um retorno programado, os avisos aparecerão aqui.
                    </p>
                    <Link
                      href="/paciente/agendar"
                      onClick={() => setNotifOpen(false)}
                      className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#3b71f7] px-3.5 py-2 text-xs font-bold text-white shadow-sm shadow-blue-600/20 transition hover:bg-blue-700"
                    >
                      <FlaticonIcon name="calendar-plus" className="text-xs" />
                      <span>Agendar consulta</span>
                    </Link>
                  </div>
                )}
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
