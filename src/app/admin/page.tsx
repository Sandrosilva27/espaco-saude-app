"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { AuthSplitCard } from "@/components/AuthSplitCard";
import { useAuth } from "@/components/AuthProvider";
import { BrandLogo } from "@/components/BrandLogo";
import { FlaticonIcon, type FlaticonIconName } from "@/components/FlaticonIcon";
import { ADMIN_DAILY_APPOINTMENTS } from "@/lib/preview-data";
import type { Appointment, AppointmentStatus } from "@/lib/firebase/types";
import {
  TRANSITION_SPRING_PILL,
  cardEntrance,
  modalBackdrop,
  modalPanel,
  staggerContainer,
} from "@/lib/motion";

const STATUS_BADGES: Record<AppointmentStatus, { label: string; cls: string }> = {
  confirmada: { label: "Confirmada", cls: "bg-blue-50 text-blue-700 ring-blue-200" },
  aguardando: { label: "Aguardando", cls: "bg-sky-50 text-sky-700 ring-sky-200" },
  retorno_pendente: {
    label: "Retorno Pendente",
    cls: "bg-amber-50 text-amber-800 ring-amber-200",
  },
  realizada: { label: "Realizada", cls: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  cancelada: { label: "Cancelada", cls: "bg-rose-50 text-rose-700 ring-rose-200" },
};

function AdminDashboardContent() {
  const router = useRouter();
  const { user, profile, logout } = useAuth();
  const [appointments, setAppointments] = useState<Appointment[]>(ADMIN_DAILY_APPOINTMENTS);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"todos" | AppointmentStatus>("todos");
  const [returnModalTarget, setReturnModalTarget] = useState<Appointment | null>(null);
  const [returnDays, setReturnDays] = useState<number>(30);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const filtered = useMemo(() => {
    return appointments.filter((apt) => {
      const matchesStatus = statusFilter === "todos" || apt.status === statusFilter;
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        apt.patientName.toLowerCase().includes(q) ||
        apt.procedure.toLowerCase().includes(q) ||
        apt.professional.name.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [appointments, search, statusFilter]);

  const kpis = useMemo(() => {
    const total = appointments.length;
    const returnsPending = appointments.filter((a) => a.status === "retorno_pendente").length;
    const confirmed = appointments.filter((a) => a.status === "confirmada").length;
    const reminders = appointments.filter((a) => a.reminderScheduled).length;
    return { total, returnsPending, confirmed, reminders };
  }, [appointments]);

  const handleConfirm = (id: string) => {
    setAppointments((prev) =>
      prev.map((a) =>
        a.id === id ? { ...a, status: "confirmada", reminderScheduled: true } : a
      )
    );
    showToast("Marcação confirmada e lembrete duplo ativado (paciente + admin).");
  };

  const handleScheduleReturn = () => {
    if (!returnModalTarget) return;
    const baseDate = new Date(returnModalTarget.dateISO + "T12:00:00");
    baseDate.setDate(baseDate.getDate() + returnDays);
    const dueISO = baseDate.toISOString().slice(0, 10);
    const dueLabel = dueISO.split("-").reverse().join("/");

    const newReturn: Appointment = {
      id: `ret-${Date.now()}`,
      patientId: returnModalTarget.patientId,
      patientName: returnModalTarget.patientName,
      patientPhone: returnModalTarget.patientPhone,
      professional: returnModalTarget.professional,
      procedure: `Retorno (${returnDays} dias) — ${returnModalTarget.procedure}`,
      category: "retorno",
      dateISO: dueISO,
      dateLabel: `Retorno previsto • ${dueLabel}`,
      time: returnModalTarget.time,
      status: "retorno_pendente",
      room: returnModalTarget.room,
      returnDueDate: dueISO,
      reminderScheduled: true,
      notes: `Retorno programado automaticamente pelo administrador após conclusão em ${returnModalTarget.dateLabel}.`,
    };

    setAppointments((prev) => [
      newReturn,
      ...prev.map((a) =>
        a.id === returnModalTarget.id
          ? { ...a, status: "realizada" as AppointmentStatus, returnDueDate: dueISO }
          : a
      ),
    ]);
    setReturnModalTarget(null);
    showToast(`Atendimento concluído e retorno programado para ${dueLabel}.`);
  };

  const kpiCards: {
    label: string;
    value: number;
    sub: string;
    icon: FlaticonIconName;
    accent: string;
  }[] = [
    {
      label: "Marcações na Agenda",
      value: kpis.total,
      sub: `${kpis.confirmed} confirmadas`,
      icon: "calendar-check",
      accent: "bg-blue-50 text-blue-600",
    },
    {
      label: "Retornos Pendentes",
      value: kpis.returnsPending,
      sub: "Acompanhamento prioritário",
      icon: "rotate-right",
      accent: "bg-amber-50 text-amber-600",
    },
    {
      label: "Alertas Programados",
      value: kpis.reminders,
      sub: "Notifica paciente + admin",
      icon: "bell-ring",
      accent: "bg-sky-50 text-sky-600",
    },
    {
      label: "Pacientes Ativos (Prévia)",
      value: 4,
      sub: "Base pronta para Firestore",
      icon: "users",
      accent: "bg-emerald-50 text-emerald-600",
    },
  ];

  return (
    <div className="min-h-screen bg-[#f5f8ff] pb-16">
      {/* Executive Dark Header */}
      <header className="bg-[#0b1324] pb-16 pt-8 text-white">
        <div className="mx-auto max-w-7xl px-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <Link href="/">
                <BrandLogo variant="dark" />
              </Link>
              <span className="hidden rounded-full border border-sky-400/30 bg-sky-500/15 px-3 py-1 text-xs font-bold text-sky-300 sm:inline-flex">
                Painel do Administrador • Dono da Clínica
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <span className="hidden rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 md:inline-flex">
                {profile?.fullName || user?.email}
              </span>
              <Link
                href="/paciente"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
              >
                <span>Ver visão do Paciente</span>
                <FlaticonIcon name="arrow-up-right" className="text-xs" />
              </Link>
              <button
                type="button"
                onClick={async () => {
                  await logout();
                  router.replace("/");
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/30 bg-rose-500/15 px-4 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/25"
              >
                <span>Sair</span>
              </button>
            </div>
          </div>

          <div className="mt-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                Controle Central de Marcações e Retornos
              </h1>
              <p className="mt-1.5 max-w-2xl text-sm text-slate-300">
                Gerencie a agenda da clínica, confirme procedimentos e programe retornos com
                lembretes automáticos para o paciente e para a gestão.
              </p>
            </div>
            <div className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/5 px-4 py-2.5 text-xs text-slate-200">
              <FlaticonIcon name="shield-check" className="text-base text-emerald-400" />
              <span>Acesso restrito por perfil Admin no Firebase Auth</span>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto -mt-10 max-w-7xl space-y-6 px-6">
        {/* Toast feedback */}
        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-800 shadow-lg"
            >
              <FlaticonIcon name="check-circle" className="text-base text-emerald-600" />
              <span>{toast}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* KPI Cards */}
        <motion.section
          variants={staggerContainer}
          initial="hidden"
          animate="visible"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {kpiCards.map((kpi) => (
            <motion.div
              key={kpi.label}
              variants={cardEntrance}
              className="rounded-[24px] border border-slate-200/80 bg-white p-5 shadow-md shadow-blue-950/5"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500">{kpi.label}</span>
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-2xl ${kpi.accent}`}
                >
                  <FlaticonIcon name={kpi.icon} className="text-lg" />
                </div>
              </div>
              <p className="mt-3 text-3xl font-extrabold text-slate-900">{kpi.value}</p>
              <p className="mt-1 text-xs text-slate-500">{kpi.sub}</p>
            </motion.div>
          ))}
        </motion.section>

        {/* Main Grid: Appointments Control + Admin Return Alerts */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Appointments & Returns Manager */}
          <section className="rounded-[28px] border border-slate-200/80 bg-white p-6 shadow-sm lg:col-span-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="text-lg font-extrabold text-slate-900">
                  Agenda & Controle de Retornos
                </h2>
                <p className="text-xs text-slate-500">
                  Confirme consultas ou finalize procedimentos programando o próximo retorno.
                </p>
              </div>

              <div className="relative w-full sm:w-64">
                <FlaticonIcon
                  name="search"
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400"
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar paciente ou procedimento..."
                  className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs outline-none transition focus:border-blue-500 focus:bg-white"
                />
              </div>
            </div>

            {/* Filter pills */}
            <div className="mt-4 flex flex-wrap gap-2">
              {(
                [
                  { id: "todos", label: "Todos" },
                  { id: "retorno_pendente", label: "Retornos Pendentes" },
                  { id: "aguardando", label: "Aguardando" },
                  { id: "confirmada", label: "Confirmadas" },
                  { id: "realizada", label: "Realizadas" },
                ] as const
              ).map((f) => {
                const active = statusFilter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setStatusFilter(f.id)}
                    className={`relative rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                      active
                        ? "text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="admin-filter-pill"
                        transition={TRANSITION_SPRING_PILL}
                        className="absolute inset-0 -z-10 rounded-full bg-[#3b71f7]"
                      />
                    )}
                    {f.label}
                  </button>
                );
              })}
            </div>

            {/* List */}
            <div className="mt-5 space-y-3">
              {filtered.map((apt) => {
                const badge = STATUS_BADGES[apt.status];
                return (
                  <div
                    key={apt.id}
                    className="rounded-2xl border border-slate-200/80 bg-[#fafcff] p-4 transition hover:border-blue-200 hover:bg-white"
                  >
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-extrabold text-slate-900">
                            {apt.patientName}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ring-1 ${badge.cls}`}
                          >
                            {badge.label}
                          </span>
                        </div>
                        <p className="mt-1 text-xs font-semibold text-blue-700">
                          {apt.procedure}
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                          <span className="inline-flex items-center gap-1.5">
                            <FlaticonIcon name="clock" className="text-xs" />
                            {apt.dateLabel} às {apt.time}
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <FlaticonIcon name="phone-call" className="text-xs" />
                            {apt.patientPhone}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {(apt.status === "aguardando" || apt.status === "retorno_pendente") && (
                          <button
                            type="button"
                            onClick={() => handleConfirm(apt.id)}
                            className="rounded-xl bg-blue-600 px-3 py-2 text-[11px] font-bold text-white shadow-xs transition hover:bg-blue-700 active:scale-95"
                          >
                            Confirmar
                          </button>
                        )}
                        {apt.status !== "realizada" && (
                          <button
                            type="button"
                            onClick={() => {
                              setReturnModalTarget(apt);
                              setReturnDays(30);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-bold text-emerald-700 transition hover:bg-emerald-100 active:scale-95"
                          >
                            <FlaticonIcon name="rotate-right" className="text-xs" />
                            Concluir & Retorno
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              {filtered.length === 0 && (
                <p className="rounded-2xl bg-slate-50 py-10 text-center text-xs text-slate-500">
                  Nenhuma marcação encontrada para o filtro selecionado.
                </p>
              )}
            </div>
          </section>

          {/* Right: Admin Automatic Return Alerts Panel */}
          <aside className="space-y-5 lg:col-span-4">
            <section className="rounded-[28px] border border-slate-200/80 bg-white p-5 shadow-sm">
              <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
                <FlaticonIcon name="bell-ring" className="text-base text-blue-600" />
                Alertas Automáticos do Gestor
              </h3>
              <p className="mt-1 text-xs text-slate-500">
                Fila de avisos que serão disparados ao paciente e ao dono da clínica.
              </p>

              <div className="mt-4 space-y-3">
                {appointments
                  .filter((a) => a.reminderScheduled && a.status !== "realizada")
                  .slice(0, 4)
                  .map((apt) => (
                    <div
                      key={`alert-${apt.id}`}
                      className="rounded-2xl border border-blue-100 bg-blue-50/50 p-3.5 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-900">{apt.patientName}</span>
                        <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-blue-700">
                          {apt.time}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-600">{apt.procedure}</p>
                      <p className="mt-1.5 text-[10px] font-semibold text-emerald-700">
                        ✓ Lembrete 24h antes (Paciente + Admin)
                      </p>
                    </div>
                  ))}
              </div>
            </section>

            <section className="rounded-[28px] bg-gradient-to-br from-[#0b1324] to-[#16274a] p-5 text-white shadow-lg">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/20 px-2.5 py-1 text-[10px] font-bold text-sky-300">
                Fase Final • Firebase & Push Web
              </span>
              <h3 className="mt-3 text-sm font-extrabold">Infraestrutura Pronta para Nuvem</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                Arquitetura preparada para conectar Auth, Firestore, Hosting e Push Web (FCM):
              </p>
              <div className="mt-4 grid grid-cols-2 gap-2.5 text-[11px]">
                {(
                  [
                    { icon: "shield-check", label: "Auth & LGPD", color: "text-emerald-300" },
                    { icon: "file-medical-alt", label: "Firestore DB", color: "text-sky-300" },
                    { icon: "bell-ring", label: "Alertas Push", color: "text-amber-300" },
                    { icon: "hospital", label: "Web Hosting", color: "text-blue-300" },
                  ] as const
                ).map((svc) => (
                  <div
                    key={svc.label}
                    className="flex items-center gap-2 rounded-xl bg-white/10 px-2.5 py-2 font-semibold text-slate-100"
                  >
                    <FlaticonIcon name={svc.icon} className={`text-sm ${svc.color}`} />
                    <span>{svc.label}</span>
                  </div>
                ))}
              </div>
            </section>
          </aside>
        </div>
      </main>

      {/* Modal: Concluir Procedimento & Programar Retorno */}
      <AnimatePresence>
        {returnModalTarget && (
          <motion.div
            variants={modalBackdrop}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
          >
            <motion.div
              variants={modalPanel}
              initial="hidden"
              animate="visible"
              exit="exit"
              className="w-full max-w-md rounded-[28px] bg-white p-6 shadow-2xl"
            >
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
                    Controle de Retorno
                  </span>
                  <h3 className="mt-0.5 text-lg font-extrabold text-slate-900">
                    Programar retorno automático
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setReturnModalTarget(null)}
                  aria-label="Fechar modal"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200"
                >
                  <FlaticonIcon name="cross-small" className="text-base" />
                </button>
              </div>

              <div className="mt-4 rounded-2xl bg-[#f5f8ff] p-3.5 text-xs">
                <p className="font-bold text-slate-900">{returnModalTarget.patientName}</p>
                <p className="text-slate-600">{returnModalTarget.procedure}</p>
              </div>

              <p className="mt-4 text-xs font-bold text-slate-700">
                Em quantos dias o paciente deve retornar?
              </p>
              <div className="mt-2.5 grid grid-cols-4 gap-2">
                {[15, 30, 60, 90].map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => setReturnDays(days)}
                    className={`rounded-2xl border py-2.5 text-xs font-bold transition ${
                      returnDays === days
                        ? "border-blue-600 bg-blue-600 text-white shadow-sm"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {days} dias
                  </button>
                ))}
              </div>

              <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
                Ao confirmar, o atendimento atual será marcado como <strong>Realizado</strong> e um
                novo retorno será inserido automaticamente no cronograma do paciente com alerta
                duplo (paciente + administrador).
              </p>

              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReturnModalTarget(null)}
                  className="rounded-2xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleScheduleReturn}
                  className="rounded-2xl bg-[#3b71f7] px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-blue-600/25 hover:bg-blue-700"
                >
                  Salvar Retorno
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function AdminDashboardPage() {
  const router = useRouter();
  const { user, role, loading } = useAuth();

  useEffect(() => {
    if (!loading && user && role !== "admin") {
      router.replace("/paciente");
    }
  }, [loading, user, role, router]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#041226] px-6 text-white">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="h-9 w-9 animate-spin rounded-full border-2 border-sky-400 border-t-transparent" />
          <p className="text-sm font-semibold text-slate-200">Verificando sessão...</p>
        </div>
      </div>
    );
  }

  if (!user) {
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

  if (role !== "admin") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#041226] px-6 text-white">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="h-9 w-9 animate-spin rounded-full border-2 border-sky-400 border-t-transparent" />
          <p className="text-sm font-semibold text-slate-200">Redirecionando...</p>
        </div>
      </div>
    );
  }

  return <AdminDashboardContent />;
}
