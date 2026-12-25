"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { useAuth } from "@/components/AuthProvider";
import { AdminPatientChartModal } from "@/components/AdminPatientChartModal";
import { FlaticonIcon, type FlaticonIconName } from "@/components/FlaticonIcon";
import { calculateProfileCompletion } from "@/lib/clinic-catalog";
import {
  isSoundMuted,
  playNotificationChime,
  setSoundMuted,
} from "@/lib/sound/notification-chime";
import type {
  Appointment,
  AppointmentStatus,
  PatientProfile,
  UnreadMessageSummary,
} from "@/lib/firebase/types";
import { maskCPF, onlyDigits } from "@/lib/validators";
import {
  EASE_EMPHASIZED,
  TRANSITION_SPRING_PILL,
  cardEntrance,
  modalBackdrop,
  modalPanel,
  staggerContainer,
} from "@/lib/motion";

const SUMMARY_POLL_INTERVAL_MS = 5_000;
const BASE_ADMIN_TITLE = "Painel Admin • Clínica Espaço Saúde";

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

interface AdminDashboardClientProps {
  initialAppointments: Appointment[];
  initialPatients?: PatientProfile[];
  initialPatientsCount: number;
  initialUnreadMessagesCount?: number;
  adminUser: {
    uid: string;
    email: string | null;
    displayName: string | null;
  };
}

export function AdminDashboardClient({
  initialAppointments,
  initialPatients = [],
  initialPatientsCount,
  initialUnreadMessagesCount = 0,
  adminUser,
}: AdminDashboardClientProps) {
  const router = useRouter();
  const { logout } = useAuth();
  const [appointments, setAppointments] = useState<Appointment[]>(initialAppointments);
  const [patients, setPatients] = useState<PatientProfile[]>(initialPatients);
  const [patientsCount, setPatientsCount] = useState<number>(initialPatientsCount);
  const [unreadMessagesCount, setUnreadMessagesCount] = useState<number>(
    initialUnreadMessagesCount
  );
  const [liveMessageAlert, setLiveMessageAlert] =
    useState<UnreadMessageSummary | null>(null);
  const [muted, setMuted] = useState(false);
  const [activeTab, setActiveTab] = useState<"agenda" | "pacientes">("agenda");
  const summaryInFlightRef = useRef(false);
  const summaryInitializedRef = useRef(false);
  const lastSeenUnreadIdRef = useRef<string | null>(null);
  const alertTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setMuted(isSoundMuted());
  }, []);

  useEffect(() => {
    document.title =
      unreadMessagesCount > 0
        ? `(${unreadMessagesCount}) ${BASE_ADMIN_TITLE}`
        : BASE_ADMIN_TITLE;
    return () => {
      document.title = "Clínica Espaço Saúde — Cuidando de você e da sua família";
    };
  }, [unreadMessagesCount]);

  const pollMessageSummary = useCallback(async () => {
    if (summaryInFlightRef.current) return;
    summaryInFlightRef.current = true;
    try {
      const res = await fetch("/api/admin/messages?summary=1", {
        cache: "no-store",
      });
      if (!res.ok) return;

      const data = (await res.json()) as {
        totalUnread?: number;
        latestUnread?: UnreadMessageSummary | null;
      };

      if (typeof data.totalUnread === "number") {
        setUnreadMessagesCount(data.totalUnread);
      }

      const latest = data.latestUnread ?? null;
      if (!summaryInitializedRef.current) {
        summaryInitializedRef.current = true;
        lastSeenUnreadIdRef.current = latest?.id ?? null;
        return;
      }

      if (latest && latest.id !== lastSeenUnreadIdRef.current) {
        lastSeenUnreadIdRef.current = latest.id;
        setLiveMessageAlert(latest);
        playNotificationChime();
        if (alertTimerRef.current) {
          window.clearTimeout(alertTimerRef.current);
        }
        alertTimerRef.current = window.setTimeout(() => {
          setLiveMessageAlert(null);
        }, 10_000);
      } else if (!latest) {
        lastSeenUnreadIdRef.current = null;
      }
    } finally {
      summaryInFlightRef.current = false;
    }
  }, []);

  useEffect(() => {
    void pollMessageSummary();

    const poll = () => {
      if (document.visibilityState === "visible") {
        void pollMessageSummary();
      }
    };

    const intervalId = window.setInterval(poll, SUMMARY_POLL_INTERVAL_MS);
    document.addEventListener("visibilitychange", poll);
    window.addEventListener("focus", poll);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", poll);
      window.removeEventListener("focus", poll);
      if (alertTimerRef.current) {
        window.clearTimeout(alertTimerRef.current);
      }
    };
  }, [pollMessageSummary]);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    setSoundMuted(next);
    if (!next) {
      playNotificationChime();
    }
  };
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"todos" | AppointmentStatus>("todos");
  const [patientSearch, setPatientSearch] = useState("");
  const [patientFilter, setPatientFilter] = useState<
    "todos" | "completa" | "incompleta" | "alergias"
  >("todos");
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(null);
  const [returnModalTarget, setReturnModalTarget] = useState<Appointment | null>(null);
  const [returnDays, setReturnDays] = useState<number>(30);
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const selectedPatient = useMemo(
    () => patients.find((p) => p.id === selectedPatientId) ?? null,
    [patients, selectedPatientId]
  );

  const showToast = (text: string, type: "ok" | "err" = "ok") => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3500);
  };

  const filtered = useMemo(() => {
    return appointments.filter((apt) => {
      const matchesStatus = statusFilter === "todos" || apt.status === statusFilter;
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        apt.patientName?.toLowerCase().includes(q) ||
        apt.procedure?.toLowerCase().includes(q) ||
        apt.professional?.name?.toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [appointments, search, statusFilter]);

  const appointmentCountByPatient = useMemo(() => {
    const map = new Map<string, number>();
    for (const apt of appointments) {
      if (apt.patientId) {
        map.set(apt.patientId, (map.get(apt.patientId) ?? 0) + 1);
      }
    }
    return map;
  }, [appointments]);

  const filteredPatients = useMemo(() => {
    const q = patientSearch.trim().toLowerCase();
    const qDigits = onlyDigits(patientSearch);

    return patients.filter((patient) => {
      const completion = calculateProfileCompletion(patient);
      const hasAllergy = Boolean(patient.allergies && patient.allergies.trim());

      const matchesFilter =
        patientFilter === "todos" ||
        (patientFilter === "completa" && completion >= 80) ||
        (patientFilter === "incompleta" && completion < 80) ||
        (patientFilter === "alergias" && hasAllergy);

      if (!matchesFilter) return false;
      if (!q) return true;

      const cpfDigits = onlyDigits(patient.cpf || "");
      const phoneDigits = onlyDigits(patient.phone || "");

      return (
        patient.fullName.toLowerCase().includes(q) ||
        patient.email.toLowerCase().includes(q) ||
        (patient.healthPlan?.toLowerCase().includes(q) ?? false) ||
        (patient.allergies?.toLowerCase().includes(q) ?? false) ||
        (qDigits.length > 0 && cpfDigits.includes(qDigits)) ||
        (qDigits.length > 0 && phoneDigits.includes(qDigits))
      );
    });
  }, [patients, patientSearch, patientFilter]);

  const kpis = useMemo(() => {
    const total = appointments.length;
    const returnsPending = appointments.filter((a) => a.status === "retorno_pendente").length;
    const confirmed = appointments.filter((a) => a.status === "confirmada").length;
    const reminders = appointments.filter((a) => a.reminderScheduled).length;
    return { total, returnsPending, confirmed, reminders };
  }, [appointments]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const [appointmentsRes, patientsRes, messagesRes] = await Promise.all([
        fetch("/api/admin/appointments", { cache: "no-store" }),
        fetch("/api/admin/patients", { cache: "no-store" }),
        fetch("/api/admin/messages?summary=1", { cache: "no-store" }),
      ]);

      if (!appointmentsRes.ok) {
        const err = (await appointmentsRes.json().catch(() => ({}))) as {
          error?: string;
        };
        showToast(err.error || "Não foi possível atualizar a agenda.", "err");
        return;
      }

      const appointmentsData = (await appointmentsRes.json()) as {
        appointments: Appointment[];
        patientsCount: number;
      };
      setAppointments(appointmentsData.appointments);
      setPatientsCount(appointmentsData.patientsCount);

      if (patientsRes.ok) {
        const patientsData = (await patientsRes.json()) as {
          patients: PatientProfile[];
        };
        setPatients(patientsData.patients);
        setPatientsCount(patientsData.patients.length);
      }

      if (messagesRes.ok) {
        const messagesData = (await messagesRes.json()) as {
          totalUnread?: number;
        };
        if (typeof messagesData.totalUnread === "number") {
          setUnreadMessagesCount(messagesData.totalUnread);
        }
      }

      showToast("Agenda, pacientes e mensagens atualizados.");
    } catch {
      showToast("Falha de conexão ao atualizar dados.", "err");
    } finally {
      setRefreshing(false);
    }
  };

  const handlePatientUpdated = (updated: PatientProfile) => {
    setPatients((prev) =>
      prev.map((p) => (p.id === updated.id ? updated : p))
    );
  };

  const handleConfirm = async (id: string) => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/appointments/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "confirm" }),
      });

      const payload = (await res.json().catch(() => ({}))) as {
        appointment?: Appointment;
        error?: string;
      };

      if (!res.ok || !payload.appointment) {
        showToast(payload.error || "Falha ao confirmar marcação.", "err");
        return;
      }

      setAppointments((prev) =>
        prev.map((a) => (a.id === id ? payload.appointment! : a))
      );
      showToast("Marcação confirmada e lembrete ativado.");
    } catch {
      showToast("Erro de rede ao confirmar marcação.", "err");
    } finally {
      setBusyId(null);
    }
  };

  const handleScheduleReturn = async () => {
    if (!returnModalTarget) return;
    setBusyId(returnModalTarget.id);
    try {
      const res = await fetch(
        `/api/admin/appointments/${encodeURIComponent(returnModalTarget.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "complete_and_return",
            returnDays,
          }),
        }
      );

      const payload = (await res.json().catch(() => ({}))) as {
        updatedAppointment?: Appointment;
        newReturnAppointment?: Appointment;
        error?: string;
      };

      if (!res.ok || !payload.updatedAppointment || !payload.newReturnAppointment) {
        showToast(payload.error || "Não foi possível salvar o retorno.", "err");
        return;
      }

      setAppointments((prev) => [
        payload.newReturnAppointment!,
        ...prev.map((a) =>
          a.id === returnModalTarget.id ? payload.updatedAppointment! : a
        ),
      ]);
      const dueLabel =
        payload.newReturnAppointment.returnDueDate
          ?.split("-")
          .reverse()
          .join("/") ?? "";
      setReturnModalTarget(null);
      showToast(`Atendimento concluído e retorno salvo para ${dueLabel}.`);
    } catch {
      showToast("Erro de rede ao programar retorno.", "err");
    } finally {
      setBusyId(null);
    }
  };

  const kpiCards: {
    label: string;
    value: number;
    sub: string;
    icon: FlaticonIconName;
    barColor: string;
    iconColor: string;
    washBg: string;
    watermarkColor: string;
    chevronBg: string;
    highlight?: boolean;
    onClick?: () => void;
  }[] = [
    {
      label: "Marcações na Agenda",
      value: kpis.total,
      sub: `${kpis.confirmed} confirmadas`,
      icon: "calendar-check",
      barColor: "bg-[#3b71f7]",
      iconColor: "text-[#2563eb]",
      washBg: "bg-blue-50/90",
      watermarkColor: "text-blue-500/20",
      chevronBg: "bg-blue-100/90 text-blue-600",
      onClick: () => setActiveTab("agenda"),
    },
    {
      label: "Retornos Pendentes",
      value: kpis.returnsPending,
      sub: "Acompanhamento prioritário",
      icon: "rotate-right",
      barColor: "bg-amber-500",
      iconColor: "text-amber-500",
      washBg: "bg-amber-50/90",
      watermarkColor: "text-amber-500/20",
      chevronBg: "bg-amber-100/90 text-amber-600",
      onClick: () => {
        setActiveTab("agenda");
        setStatusFilter("retorno_pendente");
      },
    },
    {
      label: "Mensagens no App",
      value: unreadMessagesCount,
      sub:
        unreadMessagesCount > 0
          ? "Novas mensagens aguardando resposta"
          : "Abrir fila de conversas",
      icon: "comment-medical",
      barColor: unreadMessagesCount > 0 ? "bg-rose-500" : "bg-sky-500",
      iconColor: unreadMessagesCount > 0 ? "text-rose-500" : "text-sky-600",
      washBg: unreadMessagesCount > 0 ? "bg-rose-50/90" : "bg-sky-50/90",
      watermarkColor:
        unreadMessagesCount > 0 ? "text-rose-500/20" : "text-sky-500/20",
      chevronBg:
        unreadMessagesCount > 0
          ? "bg-rose-100/90 text-rose-600"
          : "bg-sky-100/90 text-sky-600",
      highlight: unreadMessagesCount > 0,
      onClick: () => router.push("/admin/mensagens"),
    },
    {
      label: "Pacientes Cadastrados",
      value: patientsCount,
      sub: "Toque para ver fichas",
      icon: "users",
      barColor: "bg-emerald-500",
      iconColor: "text-emerald-600",
      washBg: "bg-emerald-50/90",
      watermarkColor: "text-emerald-500/20",
      chevronBg: "bg-emerald-100/90 text-emerald-600",
      onClick: () => setActiveTab("pacientes"),
    },
  ];

  return (
    <div className="min-h-screen bg-[#f5f8ff] pb-16">
      {/* Executive Dark-Navy Hero Canvas */}
      <header className="relative overflow-hidden bg-gradient-to-b from-[#060d1b] via-[#081226] to-[#0a162e] pb-10 pt-6 text-white">
        {/* Ambient background glows */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-blue-600/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 top-48 h-64 w-64 rounded-full bg-sky-500/10 blur-3xl"
        />

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6">
          {/* Top Brand Banner Card */}
          <div className="relative flex items-center justify-between gap-4 overflow-hidden rounded-[24px] border border-white/12 bg-gradient-to-r from-[#0d1930] via-[#0e1c36] to-[#0d2859] px-4 py-3.5 shadow-lg shadow-black/30 sm:px-5">
            {/* Decorative soft right blue glow wave */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-10 -right-6 h-32 w-56 rounded-full bg-gradient-to-tl from-[#1b6ef3]/35 via-sky-400/15 to-transparent blur-2xl"
            />

            <Link
              href="/"
              className="relative flex min-w-0 items-center gap-3.5 transition hover:opacity-95"
            >
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-slate-200 to-slate-400 p-[2px] shadow-md shadow-black/30">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/brand/emblem.png"
                  alt="Clínica Espaço Saúde"
                  width={44}
                  height={44}
                  className="h-full w-full rounded-full object-cover"
                />
              </div>
              <div className="h-10 w-px shrink-0 bg-white/15" />
              <div className="min-w-0 leading-tight">
                <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-300">
                  Clínica
                </p>
                <p className="truncate text-lg font-extrabold tracking-tight sm:text-xl">
                  <span className="text-[#22b8ff]">espaço</span>{" "}
                  <span className="text-white">saúde</span>
                </p>
                <p className="truncate text-[11px] font-medium text-slate-300/90">
                  Cuidando de você e da sua família
                </p>
              </div>
            </Link>

            <div className="relative flex shrink-0 items-center gap-2">
              <span className="hidden rounded-full border border-white/12 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-slate-200 md:inline-flex">
                {adminUser.displayName || adminUser.email}
              </span>
              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={muted ? "Ativar som de notificações" : "Silenciar notificações"}
                title={muted ? "Ativar som de notificações" : "Silenciar notificações"}
                className={`flex h-9 w-9 items-center justify-center rounded-full border transition ${
                  muted
                    ? "border-amber-400/35 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
                    : "border-white/15 bg-white/10 text-white hover:bg-white/20"
                }`}
              >
                <FlaticonIcon
                  name={muted ? "volume-mute" : "volume"}
                  className="text-sm"
                />
              </button>
            </div>
          </div>

          {/* 2x2 Action Pill Buttons Grid (4-col on desktop) */}
          <div className="mt-4 grid grid-cols-2 gap-2.5 lg:grid-cols-4 lg:gap-3">
            <Link
              href="/admin/mensagens"
              className="group relative flex items-center justify-between gap-2 rounded-full bg-gradient-to-r from-[#1b74ff] via-[#1260f5] to-[#0a48e6] px-4 py-3 text-xs font-extrabold text-white shadow-[0_8px_24px_-4px_rgba(27,116,255,0.55)] ring-1 ring-sky-300/40 transition hover:brightness-110 active:scale-[0.98]"
            >
              <span className="flex min-w-0 items-center gap-2">
                <FlaticonIcon name="comment-medical" className="shrink-0 text-sm" />
                <span className="truncate">Central de Mensagens</span>
                {unreadMessagesCount > 0 && (
                  <span className="inline-flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full bg-rose-500 px-1.5 text-[10px] font-extrabold text-white ring-2 ring-white/90">
                    {unreadMessagesCount > 99 ? "99+" : unreadMessagesCount}
                  </span>
                )}
              </span>
              <FlaticonIcon
                name="arrow-small-right"
                className="shrink-0 text-sm opacity-90 transition-transform group-hover:translate-x-0.5"
              />
            </Link>

            <button
              type="button"
              disabled={refreshing}
              onClick={handleRefresh}
              className="group flex items-center justify-between gap-2 rounded-full border border-white/12 bg-[#111c33]/90 px-4 py-3 text-xs font-bold text-white transition hover:bg-[#182848] active:scale-[0.98] disabled:opacity-60"
            >
              <span className="flex min-w-0 items-center gap-2">
                <FlaticonIcon
                  name="refresh"
                  className={`shrink-0 text-sm text-sky-300 ${refreshing ? "animate-spin" : ""}`}
                />
                <span className="truncate">
                  {refreshing ? "Atualizando..." : "Atualizar"}
                </span>
              </span>
              <FlaticonIcon
                name="arrow-small-right"
                className="shrink-0 text-sm text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-white"
              />
            </button>

            <Link
              href="/paciente"
              className="group flex items-center justify-between gap-2 rounded-full border border-white/12 bg-[#111c33]/90 px-4 py-3 text-xs font-bold text-white transition hover:bg-[#182848] active:scale-[0.98]"
            >
              <span className="flex min-w-0 items-center gap-2">
                <FlaticonIcon name="eye" className="shrink-0 text-sm text-slate-200" />
                <span className="truncate">Ver visão do Paciente</span>
              </span>
              <FlaticonIcon
                name="arrow-up-right"
                className="shrink-0 text-sm text-slate-300 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
              />
            </Link>

            <button
              type="button"
              onClick={async () => {
                await logout();
                router.replace("/");
                router.refresh();
              }}
              className="group flex items-center justify-between gap-2 rounded-full border border-rose-400/25 bg-gradient-to-r from-[#3a1224] to-[#2a0e1d] px-4 py-3 text-xs font-bold text-rose-100 transition hover:brightness-115 active:scale-[0.98]"
            >
              <span className="flex min-w-0 items-center gap-2">
                <FlaticonIcon
                  name="log-out"
                  className="shrink-0 text-sm text-rose-300"
                />
                <span className="truncate">Sair</span>
              </span>
              <FlaticonIcon
                name="arrow-small-right"
                className="shrink-0 text-sm text-rose-300/80 transition-transform group-hover:translate-x-0.5"
              />
            </button>
          </div>

          {/* Hero Title + Subtitle */}
          <div className="mt-7">
            <h1 className="text-[28px] font-extrabold leading-[1.14] tracking-tight text-white sm:text-3xl lg:text-4xl">
              Controle Central de Marcações e Retornos
            </h1>
            <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-[15px]">
              Gerencie a agenda da clínica, confirme procedimentos e programe retornos com
              lembretes automáticos para o paciente e para a gestão.
            </p>
          </div>

          {/* Full-Width Emerald-Glow Security Status Bar */}
          <div className="relative mt-5 flex items-center justify-between overflow-hidden rounded-full border border-white/12 bg-[#0d182d]/90 px-4 py-3 text-xs font-medium text-slate-200 shadow-inner shadow-black/20">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -left-4 top-1/2 h-16 w-28 -translate-y-1/2 rounded-full bg-emerald-500/25 blur-xl"
            />
            <div className="relative flex items-center gap-2.5">
              <FlaticonIcon
                name="shield-check"
                className="text-base text-emerald-400"
              />
              <span className="font-semibold text-white">Acesso seguro ativo</span>
            </div>
            <span className="relative hidden text-[11px] text-emerald-300/90 sm:inline">
              Sessão protegida • AES-256-GCM
            </span>
          </div>

          {/* Redesigned High-Contrast White KPI Cards inside dark canvas */}
          <motion.section
            variants={staggerContainer}
            initial="hidden"
            animate="visible"
            className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
          >
            {kpiCards.map((kpi) => {
              const clickable = Boolean(kpi.onClick);
              return (
                <motion.div
                  key={kpi.label}
                  variants={cardEntrance}
                  onClick={kpi.onClick}
                  role={clickable ? "button" : undefined}
                  tabIndex={clickable ? 0 : undefined}
                  onKeyDown={
                    clickable
                      ? (e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            kpi.onClick?.();
                          }
                        }
                      : undefined
                  }
                  className={`group relative overflow-hidden rounded-[26px] bg-white p-5 shadow-xl shadow-black/25 transition ${
                    kpi.highlight ? "ring-2 ring-rose-400/80" : ""
                  } ${
                    clickable
                      ? "cursor-pointer hover:-translate-y-0.5 hover:shadow-2xl active:scale-[0.99]"
                      : ""
                  }`}
                >
                  {/* Right curved pastel wash + watermark icon */}
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute -right-4 bottom-0 top-0 flex w-28 items-center justify-center rounded-l-[56px] ${kpi.washBg}`}
                  >
                    <FlaticonIcon
                      name={kpi.icon}
                      className={`-translate-x-2 text-5xl ${kpi.watermarkColor}`}
                    />
                  </div>

                  {kpi.highlight && (
                    <span className="absolute right-4 top-3.5 z-10 flex h-2.5 w-2.5">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-rose-400 opacity-75" />
                      <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-rose-500" />
                    </span>
                  )}

                  <div className="relative z-10 flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-stretch gap-3">
                      <span
                        aria-hidden="true"
                        className={`w-1 shrink-0 rounded-full ${kpi.barColor}`}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <FlaticonIcon
                            name={kpi.icon}
                            className={`shrink-0 text-sm ${kpi.iconColor}`}
                          />
                          <span className="truncate text-xs font-extrabold text-slate-900">
                            {kpi.label}
                          </span>
                        </div>
                        <p className="mt-2 text-4xl font-extrabold leading-none tracking-tight text-slate-950">
                          {kpi.value}
                        </p>
                        <p
                          className={`mt-1.5 truncate text-xs ${
                            kpi.highlight
                              ? "font-bold text-rose-600"
                              : "font-medium text-slate-500"
                          }`}
                        >
                          {kpi.sub}
                        </p>
                      </div>
                    </div>

                    {clickable && (
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-transform group-hover:translate-x-0.5 ${kpi.chevronBg}`}
                      >
                        <FlaticonIcon
                          name="arrow-small-right"
                          className="text-base"
                        />
                      </span>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </motion.section>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 pt-6 sm:px-6">
        {/* Toast feedback */}
        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className={`flex items-center gap-2 rounded-2xl border px-4 py-3 text-xs font-bold shadow-lg ${
                toast.type === "err"
                  ? "border-rose-200 bg-rose-50 text-rose-800"
                  : "border-emerald-200 bg-emerald-50 text-emerald-800"
              }`}
            >
              <FlaticonIcon
                name={toast.type === "err" ? "exclamation" : "check-circle"}
                className={`text-base ${
                  toast.type === "err" ? "text-rose-600" : "text-emerald-600"
                }`}
              />
              <span>{toast.text}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Primary Tab Switcher + Dedicated Messages CTA */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-xs">
            {(
              [
                {
                  id: "agenda",
                  label: "Agenda & Retornos",
                  icon: "calendar-check",
                  count: appointments.length,
                },
                {
                  id: "pacientes",
                  label: "Pacientes",
                  icon: "users",
                  count: patients.length,
                },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative z-10 inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors ${
                    active
                      ? "text-white"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="admin-main-tab"
                      transition={TRANSITION_SPRING_PILL}
                      className="absolute inset-0 -z-10 rounded-xl bg-[#3b71f7] shadow-sm shadow-blue-600/25"
                    />
                  )}
                  <FlaticonIcon name={tab.icon} className="text-sm" />
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <Link
            href="/admin/mensagens"
            className={`inline-flex items-center gap-2 rounded-2xl border px-4 py-2.5 text-xs font-extrabold shadow-sm transition active:scale-[0.98] ${
              unreadMessagesCount > 0
                ? "border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100"
                : "border-blue-200 bg-white text-blue-700 hover:border-blue-300 hover:bg-blue-50"
            }`}
          >
            <FlaticonIcon name="comment-medical" className="text-sm" />
            <span>Abrir Mensagens (Tela Cheia)</span>
            {unreadMessagesCount > 0 && (
              <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-500 px-1.5 text-[10px] font-extrabold text-white">
                {unreadMessagesCount}
              </span>
            )}
            <FlaticonIcon name="arrow-up-right" className="text-xs" />
          </Link>
        </div>

        {/* Main Content: Agenda/Patients + Side Panel */}
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Appointments OR Patients */}
          {activeTab === "agenda" ? (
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
                const badge = STATUS_BADGES[apt.status] ?? STATUS_BADGES.aguardando;
                const isBusy = busyId === apt.id;
                const hasPatientChart = patients.some((p) => p.id === apt.patientId);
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
                          {apt.patientPhone && (
                            <span className="inline-flex items-center gap-1.5">
                              <FlaticonIcon name="phone-call" className="text-xs" />
                              {apt.patientPhone}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {hasPatientChart && (
                          <button
                            type="button"
                            onClick={() => setSelectedPatientId(apt.patientId)}
                            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-[11px] font-bold text-slate-700 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
                          >
                            <FlaticonIcon name="file-medical" className="text-xs" />
                            <span>Ver Ficha</span>
                          </button>
                        )}
                        {(apt.status === "aguardando" || apt.status === "retorno_pendente") && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleConfirm(apt.id)}
                            className="rounded-xl bg-blue-600 px-3 py-2 text-[11px] font-bold text-white shadow-xs transition hover:bg-blue-700 active:scale-95 disabled:opacity-60"
                          >
                            {isBusy ? "Salvando..." : "Confirmar"}
                          </button>
                        )}
                        {apt.status !== "realizada" && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              setReturnModalTarget(apt);
                              setReturnDays(30);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-bold text-emerald-700 transition hover:bg-emerald-100 active:scale-95 disabled:opacity-60"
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
                <div className="rounded-2xl bg-slate-50 px-4 py-10 text-center text-xs text-slate-500">
                  {appointments.length === 0
                    ? "Nenhum agendamento registrado ainda."
                    : "Nenhuma marcação encontrada para o filtro selecionado."}
                </div>
              )}
            </div>
          </section>
          ) : (
            <section className="rounded-[28px] border border-slate-200/80 bg-white p-6 shadow-sm lg:col-span-8">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div>
                  <h2 className="text-lg font-extrabold text-slate-900">
                    Pacientes Cadastrados
                  </h2>
                  <p className="text-xs text-slate-500">
                    Pesquise por nome, CPF, e-mail, telefone, convênio ou alergias e abra a ficha completa.
                  </p>
                </div>

                <div className="relative w-full sm:w-72">
                  <FlaticonIcon
                    name="search"
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400"
                  />
                  <input
                    type="text"
                    value={patientSearch}
                    onChange={(e) => setPatientSearch(e.target.value)}
                    placeholder="Buscar nome, CPF, e-mail ou telefone..."
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs outline-none transition focus:border-blue-500 focus:bg-white"
                  />
                </div>
              </div>

              {/* Patient Filter Pills */}
              <div className="mt-4 flex flex-wrap gap-2">
                {(
                  [
                    { id: "todos", label: "Todos" },
                    { id: "completa", label: "Ficha Completa" },
                    { id: "incompleta", label: "Ficha Incompleta" },
                    { id: "alergias", label: "Com Alergias" },
                  ] as const
                ).map((f) => {
                  const active = patientFilter === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setPatientFilter(f.id)}
                      className={`relative rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                        active
                          ? "text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="admin-patient-filter"
                          transition={TRANSITION_SPRING_PILL}
                          className="absolute inset-0 -z-10 rounded-full bg-[#3b71f7]"
                        />
                      )}
                      {f.label}
                    </button>
                  );
                })}
              </div>

              {/* Patients List */}
              <div className="mt-5 space-y-3">
                {filteredPatients.map((patient) => {
                  const completion = calculateProfileCompletion(patient);
                  const aptCount = appointmentCountByPatient.get(patient.id) ?? 0;
                  const hasAllergy = Boolean(patient.allergies && patient.allergies.trim());

                  return (
                    <div
                      key={patient.id}
                      onClick={() => setSelectedPatientId(patient.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedPatientId(patient.id);
                        }
                      }}
                      className="cursor-pointer rounded-2xl border border-slate-200/80 bg-[#fafcff] p-4 transition hover:border-blue-200 hover:bg-white hover:shadow-xs"
                    >
                      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                        <div className="flex min-w-0 items-start gap-3.5">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#3b71f7] to-sky-500 text-xs font-extrabold text-white shadow-xs">
                            {patient.avatarInitials || "ES"}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="truncate text-sm font-extrabold text-slate-900">
                                {patient.fullName}
                              </span>
                              {patient.bloodType && (
                                <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700 ring-1 ring-rose-200">
                                  {patient.bloodType}
                                </span>
                              )}
                              {patient.healthPlan && (
                                <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700 ring-1 ring-blue-200">
                                  {patient.healthPlan}
                                </span>
                              )}
                              {hasAllergy && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-800 ring-1 ring-amber-200">
                                  <FlaticonIcon name="exclamation" className="text-[10px]" />
                                  Alergia
                                </span>
                              )}
                            </div>

                            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                              {patient.cpf && (
                                <span className="inline-flex items-center gap-1">
                                  <FlaticonIcon name="id-badge" className="text-xs text-slate-400" />
                                  {maskCPF(patient.cpf)}
                                </span>
                              )}
                              {patient.phone && (
                                <span className="inline-flex items-center gap-1">
                                  <FlaticonIcon name="phone-call" className="text-xs text-slate-400" />
                                  {patient.phone}
                                </span>
                              )}
                              {patient.email && (
                                <span className="inline-flex items-center gap-1 break-all">
                                  <FlaticonIcon name="envelope" className="text-xs text-slate-400" />
                                  {patient.email}
                                </span>
                              )}
                            </div>

                            <div className="mt-2.5 flex flex-wrap items-center gap-4 text-[11px]">
                              <div className="flex items-center gap-2">
                                <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-200">
                                  <div
                                    className={`h-full rounded-full ${
                                      completion >= 80
                                        ? "bg-emerald-500"
                                        : "bg-[#3b71f7]"
                                    }`}
                                    style={{ width: `${completion}%` }}
                                  />
                                </div>
                                <span className="font-semibold text-slate-600">
                                  Ficha {completion}%
                                </span>
                              </div>
                              <span className="font-semibold text-slate-500">
                                {aptCount}{" "}
                                {aptCount === 1 ? "atendimento" : "atendimentos"}
                              </span>
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedPatientId(patient.id);
                          }}
                          className="inline-flex shrink-0 items-center justify-center gap-1.5 self-start rounded-xl bg-[#3b71f7] px-3.5 py-2 text-[11px] font-bold text-white shadow-xs transition hover:bg-blue-700 sm:self-center"
                        >
                          <FlaticonIcon name="file-medical" className="text-xs" />
                          <span>Ver Ficha</span>
                        </button>
                      </div>
                    </div>
                  );
                })}

                {filteredPatients.length === 0 && (
                  <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-12 text-center">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
                      <FlaticonIcon name="users" className="text-xl" />
                    </div>
                    <p className="mt-3 text-xs font-bold text-slate-800">
                      {patients.length === 0
                        ? "Nenhum paciente cadastrado ainda"
                        : "Nenhum paciente encontrado"}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500">
                      {patients.length === 0
                        ? "Assim que novos pacientes criarem conta, as fichas aparecerão aqui."
                        : "Tente buscar por outro termo ou limpar os filtros selecionados."}
                    </p>
                  </div>
                )}
              </div>
            </section>
          )}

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

                {appointments.filter((a) => a.reminderScheduled && a.status !== "realizada")
                  .length === 0 && (
                  <p className="rounded-2xl bg-slate-50 p-4 text-center text-xs text-slate-500">
                    Nenhum alerta pendente no momento.
                  </p>
                )}
              </div>
            </section>

            <section className="rounded-[28px] bg-gradient-to-br from-[#0b1324] to-[#16274a] p-5 text-white shadow-lg">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-2.5 py-1 text-[10px] font-bold text-emerald-300">
                Gestão Clínica
              </span>
              <h3 className="mt-3 text-sm font-extrabold">Clínica Espaço Saúde</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                Acompanhe atendimentos, retornos programados e lembretes da clínica com total
                proteção e privacidade LGPD.
              </p>
              <div className="mt-4 grid grid-cols-2 gap-2.5 text-[11px]">
                {(
                  [
                    { icon: "shield-check", label: "Privacidade LGPD", color: "text-emerald-300" },
                    { icon: "calendar-check", label: "Agenda Central", color: "text-sky-300" },
                    { icon: "bell-ring", label: "Retornos & Alertas", color: "text-amber-300" },
                    { icon: "hospital", label: "Equipe Clínica", color: "text-blue-300" },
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

      {/* Floating Live Incoming Patient Message Alert */}
      <AnimatePresence>
        {liveMessageAlert && (
          <motion.div
            key={liveMessageAlert.id}
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.96 }}
            transition={{ duration: 0.26, ease: EASE_EMPHASIZED }}
            role="status"
            className="fixed bottom-5 right-5 z-50 w-[calc(100%-2.5rem)] max-w-sm rounded-3xl border border-emerald-200 bg-white p-4 shadow-2xl shadow-slate-900/20"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-500 text-white shadow-sm">
                <FlaticonIcon name="comment-medical" className="text-lg" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">
                  Nova mensagem de paciente
                </p>
                <p className="truncate text-sm font-extrabold text-slate-900">
                  {liveMessageAlert.patientName}
                </p>
                <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">
                  {liveMessageAlert.text}
                </p>
                <div className="mt-3 flex items-center gap-2">
                  <Link
                    href={`/admin/mensagens?paciente=${encodeURIComponent(liveMessageAlert.patientId)}`}
                    onClick={() => setLiveMessageAlert(null)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563eb] px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-blue-700"
                  >
                    <span>Responder agora</span>
                    <FlaticonIcon name="arrow-small-right" className="text-sm" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => setLiveMessageAlert(null)}
                    className="rounded-xl px-2.5 py-2 text-xs font-semibold text-slate-500 hover:bg-slate-100"
                  >
                    Dispensar
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal: Ficha Completa do Paciente */}
      <AdminPatientChartModal
        patient={selectedPatient}
        appointments={appointments}
        onClose={() => setSelectedPatientId(null)}
        onPatientUpdated={handlePatientUpdated}
        onConfirmAppointment={(id) => void handleConfirm(id)}
        onOpenReturnModal={(apt) => {
          setSelectedPatientId(null);
          setReturnModalTarget(apt);
          setReturnDays(30);
        }}
        onOpenMessages={(patientId) => {
          setSelectedPatientId(null);
          router.push(`/admin/mensagens?paciente=${encodeURIComponent(patientId)}`);
        }}
        busyAppointmentId={busyId}
      />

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
                  <h3 className="mt-1 text-lg font-extrabold text-slate-900">
                    Concluir & Programar Retorno
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setReturnModalTarget(null)}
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
                Ao confirmar, o atendimento atual será marcado como <strong>Realizado</strong> e
                um novo retorno será inserido automaticamente no cronograma do paciente com alerta
                duplo.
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
                  disabled={busyId === returnModalTarget.id}
                  onClick={handleScheduleReturn}
                  className="rounded-2xl bg-[#3b71f7] px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-blue-600/25 hover:bg-blue-700 disabled:opacity-60"
                >
                  {busyId === returnModalTarget.id ? "Salvando..." : "Salvar Retorno"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
