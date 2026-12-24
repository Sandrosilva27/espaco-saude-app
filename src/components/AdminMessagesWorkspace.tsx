"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { AdminPatientChartModal } from "@/components/AdminPatientChartModal";
import { BrandLogo } from "@/components/BrandLogo";
import { FlaticonIcon } from "@/components/FlaticonIcon";
import {
  isSoundMuted,
  playNotificationChime,
  setSoundMuted,
} from "@/lib/sound/notification-chime";
import type {
  AdminMessageThread,
  Appointment,
  ClinicMessage,
  PatientProfile,
  UnreadMessageSummary,
} from "@/lib/firebase/types";
import { EASE_EMPHASIZED, EASE_PRIMARY, errorShake } from "@/lib/motion";

const MAX_MESSAGE_LENGTH = 1000;
const LIVE_POLL_INTERVAL_MS = 3_500;
const BASE_TITLE = "Central de Mensagens • Clínica Espaço Saúde";

const QUICK_REPLIES: { label: string; text: string }[] = [
  {
    label: "Recebemos sua mensagem",
    text: "Olá! Recebemos sua mensagem e já estamos verificando para você.",
  },
  {
    label: "Horário confirmado",
    text: "Seu horário está confirmado! Aguardamos você na Clínica Espaço Saúde.",
  },
  {
    label: "Opções para remarcar",
    text: "Podemos remarcar sim! Qual dia e período (manhã ou tarde) ficam melhores para você?",
  },
  {
    label: "Preparo de exame",
    text: "Vamos te orientar certinho! Pode nos informar qual é o exame agendado?",
  },
];

interface AdminMessagesWorkspaceProps {
  initialPatients: PatientProfile[];
  initialAppointments: Appointment[];
  initialPatientId?: string | null;
  adminUser: {
    uid: string;
    email: string | null;
    displayName: string | null;
  };
}

function buildInitials(name: string): string {
  const cleaned = name.trim();
  if (!cleaned) return "PA";
  return (
    cleaned
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "PA"
  );
}

function formatDayKey(ms?: number): string {
  if (!ms || !Number.isFinite(ms)) return "unknown";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(ms));
}

function formatDayLabel(dayKey: string): string {
  if (dayKey === "unknown") return "Mensagens";
  const todayKey = formatDayKey(Date.now());
  const yesterdayKey = formatDayKey(Date.now() - 86_400_000);
  if (dayKey === todayKey) return "Hoje";
  if (dayKey === yesterdayKey) return "Ontem";
  const [y, m, d] = dayKey.split("-");
  return y && m && d ? `${d}/${m}/${y}` : dayKey;
}

function formatBubbleTime(msg: ClinicMessage): string {
  if (msg.createdAtMs && Number.isFinite(msg.createdAtMs)) {
    return new Intl.DateTimeFormat("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "America/Sao_Paulo",
    }).format(new Date(msg.createdAtMs));
  }
  const parts = msg.timestamp.split(",");
  return (parts[parts.length - 1] ?? msg.timestamp).trim();
}

export function AdminMessagesWorkspace({
  initialPatients,
  initialAppointments,
  initialPatientId,
  adminUser,
}: AdminMessagesWorkspaceProps) {
  const [patients, setPatients] = useState<PatientProfile[]>(initialPatients);
  const [threads, setThreads] = useState<AdminMessageThread[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(
    initialPatientId ?? null
  );
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"todas" | "nao_lidas" | "aguardando">(
    "todas"
  );
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [patientPickerSearch, setPatientPickerSearch] = useState("");
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [muted, setMuted] = useState(false);
  const [incomingAlert, setIncomingAlert] =
    useState<UnreadMessageSummary | null>(null);
  const [hasNewBelow, setHasNewBelow] = useState(false);
  const [chartPatientId, setChartPatientId] = useState<string | null>(null);

  const chatScrollRef = useRef<HTMLDivElement>(null);
  const endOfMessagesRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const inFlightRef = useRef(false);
  const initializedRef = useRef(false);
  const knownPatientMsgIdsRef = useRef<Set<string>>(new Set());
  const markingReadSetRef = useRef<Set<string>>(new Set());
  const isNearBottomRef = useRef(true);
  const selectedPatientIdRef = useRef<string | null>(selectedPatientId);
  const alertTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setMuted(isSoundMuted());
  }, []);

  useEffect(() => {
    selectedPatientIdRef.current = selectedPatientId;
  }, [selectedPatientId]);

  const totalUnread = useMemo(
    () => threads.reduce((sum, t) => sum + t.unreadCount, 0),
    [threads]
  );

  // Atualiza título da aba do navegador com contador ao vivo
  useEffect(() => {
    document.title =
      totalUnread > 0 ? `(${totalUnread}) ${BASE_TITLE}` : BASE_TITLE;
    return () => {
      document.title = "Clínica Espaço Saúde — Cuidando de você e da sua família";
    };
  }, [totalUnread]);

  const showIncomingAlert = useCallback((summary: UnreadMessageSummary) => {
    setIncomingAlert(summary);
    if (alertTimerRef.current) {
      window.clearTimeout(alertTimerRef.current);
    }
    alertTimerRef.current = window.setTimeout(() => {
      setIncomingAlert(null);
    }, 9_000);
  }, []);

  useEffect(() => {
    return () => {
      if (alertTimerRef.current) {
        window.clearTimeout(alertTimerRef.current);
      }
    };
  }, []);

  const fetchThreads = useCallback(
    async (options?: { silent?: boolean; manual?: boolean }) => {
      if (inFlightRef.current && options?.silent) return;
      inFlightRef.current = true;

      if (options?.manual) {
        setRefreshing(true);
      } else if (!options?.silent) {
        setLoading(true);
      }

      try {
        const res = await fetch("/api/admin/messages", { cache: "no-store" });
        if (!res.ok) return;

        const data = (await res.json()) as {
          threads?: AdminMessageThread[];
        };
        const list = Array.isArray(data.threads) ? data.threads : [];

        // Detecta mensagens novas de pacientes desde a última sincronização
        const newestIncoming: UnreadMessageSummary[] = [];
        const currentIds = new Set<string>();

        for (const thread of list) {
          for (const msg of thread.messages) {
            if (msg.sender === "patient") {
              currentIds.add(msg.id);
              if (
                initializedRef.current &&
                !knownPatientMsgIdsRef.current.has(msg.id)
              ) {
                newestIncoming.push({
                  id: msg.id,
                  patientId: thread.patientId,
                  patientName: thread.patientName,
                  text: msg.text,
                  timestamp: msg.timestamp,
                  createdAtMs: msg.createdAtMs ?? Date.now(),
                });
              }
            }
          }
        }

        if (!initializedRef.current) {
          initializedRef.current = true;
          knownPatientMsgIdsRef.current = currentIds;
        } else {
          for (const id of currentIds) {
            knownPatientMsgIdsRef.current.add(id);
          }

          if (newestIncoming.length > 0) {
            newestIncoming.sort((a, b) => b.createdAtMs - a.createdAtMs);
            const latest = newestIncoming[0];
            playNotificationChime();

            if (latest.patientId !== selectedPatientIdRef.current) {
              showIncomingAlert(latest);
            } else if (!isNearBottomRef.current) {
              setHasNewBelow(true);
            }
          }
        }

        setThreads(list);
      } finally {
        inFlightRef.current = false;
        if (options?.manual) {
          setRefreshing(false);
        } else if (!options?.silent) {
          setLoading(false);
        }
      }
    },
    [showIncomingAlert]
  );

  useEffect(() => {
    void fetchThreads();
  }, [fetchThreads]);

  // Sincronização em tempo quase real (3.5s) enquanto a janela está visível
  useEffect(() => {
    const poll = () => {
      if (document.visibilityState === "visible") {
        void fetchThreads({ silent: true });
      }
    };

    const intervalId = window.setInterval(poll, LIVE_POLL_INTERVAL_MS);
    document.addEventListener("visibilitychange", poll);
    window.addEventListener("focus", poll);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", poll);
      window.removeEventListener("focus", poll);
    };
  }, [fetchThreads]);

  const activeThread = useMemo<AdminMessageThread | null>(() => {
    if (!selectedPatientId) return null;
    const found = threads.find((t) => t.patientId === selectedPatientId);
    if (found) return found;

    const patient = patients.find((p) => p.id === selectedPatientId);
    if (!patient) return null;

    return {
      patientId: patient.id,
      patientName: patient.fullName,
      patientInitials: patient.avatarInitials || buildInitials(patient.fullName),
      patientPhone: patient.phone || "",
      patientEmail: patient.email || "",
      unreadCount: 0,
      lastMessageText: "",
      lastMessageTimestamp: "",
      lastMessageSender: "clinic",
      lastMessageAtMs: 0,
      messages: [],
    };
  }, [selectedPatientId, threads, patients]);

  const chartPatient = useMemo(
    () => patients.find((p) => p.id === chartPatientId) ?? null,
    [patients, chartPatientId]
  );

  const markThreadAsRead = useCallback(async (patientId: string) => {
    if (markingReadSetRef.current.has(patientId)) return;
    markingReadSetRef.current.add(patientId);

    try {
      const res = await fetch("/api/admin/messages", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ patientId }),
      });

      if (res.ok) {
        setThreads((prev) =>
          prev.map((thread) =>
            thread.patientId === patientId
              ? {
                  ...thread,
                  unreadCount: 0,
                  messages: thread.messages.map((m) =>
                    m.sender === "patient" && !m.read ? { ...m, read: true } : m
                  ),
                }
              : thread
          )
        );
      }
    } finally {
      markingReadSetRef.current.delete(patientId);
    }
  }, []);

  useEffect(() => {
    if (!activeThread || activeThread.unreadCount === 0) return;
    void markThreadAsRead(activeThread.patientId);
  }, [activeThread, markThreadAsRead]);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = "smooth") => {
    endOfMessagesRef.current?.scrollIntoView({ behavior, block: "end" });
    setHasNewBelow(false);
    isNearBottomRef.current = true;
  }, []);

  // Rola para o final ao trocar conversa
  useEffect(() => {
    if (!selectedPatientId) return;
    window.requestAnimationFrame(() => scrollToBottom("auto"));
    setIncomingAlert((prev) =>
      prev?.patientId === selectedPatientId ? null : prev
    );
  }, [selectedPatientId, scrollToBottom]);

  // Rola suavemente quando chegam mensagens na conversa aberta (se usuário estiver perto do fim)
  const activeMessagesCount = activeThread?.messages.length ?? 0;
  useEffect(() => {
    if (!selectedPatientId || activeMessagesCount === 0) return;
    if (isNearBottomRef.current) {
      scrollToBottom("smooth");
    }
  }, [selectedPatientId, activeMessagesCount, scrollToBottom]);

  const handleChatScroll = () => {
    const el = chatScrollRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    const near = distance < 140;
    isNearBottomRef.current = near;
    if (near) setHasNewBelow(false);
  };

  const waitingCount = useMemo(
    () => threads.filter((t) => t.lastMessageSender === "patient").length,
    [threads]
  );

  const filteredThreads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return threads.filter((t) => {
      if (filter === "nao_lidas" && t.unreadCount === 0) return false;
      if (filter === "aguardando" && t.lastMessageSender !== "patient")
        return false;
      if (!q) return true;
      return (
        t.patientName.toLowerCase().includes(q) ||
        t.patientEmail.toLowerCase().includes(q) ||
        t.patientPhone.toLowerCase().includes(q) ||
        t.lastMessageText.toLowerCase().includes(q)
      );
    });
  }, [threads, search, filter]);

  const filteredPatientsForPicker = useMemo(() => {
    const q = patientPickerSearch.trim().toLowerCase();
    return patients.filter((p) => {
      if (!q) return true;
      return (
        p.fullName.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        p.phone.toLowerCase().includes(q)
      );
    });
  }, [patients, patientPickerSearch]);

  const groupedMessages = useMemo(() => {
    const list = activeThread?.messages ?? [];
    const groups: { dayKey: string; label: string; items: ClinicMessage[] }[] =
      [];

    for (const msg of list) {
      const dayKey = formatDayKey(msg.createdAtMs);
      const last = groups[groups.length - 1];
      if (last && last.dayKey === dayKey) {
        last.items.push(msg);
      } else {
        groups.push({ dayKey, label: formatDayLabel(dayKey), items: [msg] });
      }
    }
    return groups;
  }, [activeThread?.messages]);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    setSoundMuted(next);
    if (!next) {
      playNotificationChime();
    }
  };

  const handleApplyQuickReply = (text: string) => {
    setDraft(text);
    setErrorMsg(null);
    window.requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(text.length, text.length);
      }
    });
  };

  const handleSendReply = async () => {
    if (!activeThread || sending) return;
    const trimmed = draft.trim();
    if (!trimmed) return;

    if (trimmed.length > MAX_MESSAGE_LENGTH) {
      setErrorMsg(
        `A mensagem deve ter no máximo ${MAX_MESSAGE_LENGTH} caracteres.`
      );
      setShakeKey((k) => k + 1);
      return;
    }

    setErrorMsg(null);
    setSending(true);
    try {
      const res = await fetch("/api/admin/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientId: activeThread.patientId,
          text: trimmed,
        }),
      });

      const payload = (await res.json().catch(() => ({}))) as {
        message?: ClinicMessage;
        error?: string;
      };

      if (!res.ok || !payload.message) {
        setErrorMsg(
          payload.error || "Não foi possível enviar sua resposta agora."
        );
        setShakeKey((k) => k + 1);
        return;
      }

      const sent = payload.message;
      setThreads((prev) => {
        const exists = prev.some((t) => t.patientId === activeThread.patientId);
        let next: AdminMessageThread[];

        if (exists) {
          next = prev.map((t) => {
            if (t.patientId !== activeThread.patientId) return t;
            return {
              ...t,
              unreadCount: 0,
              lastMessageText: sent.text,
              lastMessageTimestamp: sent.timestamp,
              lastMessageSender: "clinic",
              lastMessageAtMs: sent.createdAtMs ?? Date.now(),
              messages: [
                ...t.messages.map((m) =>
                  m.sender === "patient" && !m.read ? { ...m, read: true } : m
                ),
                sent,
              ],
            };
          });
        } else {
          next = [
            {
              ...activeThread,
              unreadCount: 0,
              lastMessageText: sent.text,
              lastMessageTimestamp: sent.timestamp,
              lastMessageSender: "clinic",
              lastMessageAtMs: sent.createdAtMs ?? Date.now(),
              messages: [sent],
            },
            ...prev,
          ];
        }

        next.sort((a, b) => b.lastMessageAtMs - a.lastMessageAtMs);
        return next;
      });

      setDraft("");
      window.requestAnimationFrame(() => {
        scrollToBottom("smooth");
        textareaRef.current?.focus();
      });
    } catch {
      setErrorMsg("Erro de conexão ao enviar resposta.");
      setShakeKey((k) => k + 1);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void handleSendReply();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void handleSendReply();
    }
  };

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[#edf3fa]">
      {/* Compact Dark Top Bar */}
      <header className="z-20 flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#0b1324] px-4 py-2.5 text-white shadow-sm sm:px-5">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/admin"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-bold text-white transition hover:bg-white/20"
          >
            <FlaticonIcon name="arrow-left" className="text-xs" />
            <span className="hidden sm:inline">Voltar ao Painel</span>
            <span className="sm:hidden">Painel</span>
          </Link>

          <div className="hidden md:block">
            <BrandLogo variant="dark" compact />
          </div>

          <div className="hidden h-5 w-px bg-white/15 md:block" />

          <div className="flex items-center gap-2 min-w-0">
            <h1 className="truncate text-sm font-extrabold sm:text-base">
              Central de Mensagens
            </h1>
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
              </span>
              Ao vivo
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {totalUnread > 0 && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500 px-3 py-1 text-[11px] font-extrabold text-white shadow-sm shadow-rose-500/30">
              <span>{totalUnread}</span>
              <span className="hidden sm:inline">
                {totalUnread === 1 ? "não lida" : "não lidas"}
              </span>
            </span>
          )}

          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={muted ? "Ativar som de notificações" : "Silenciar notificações"}
            title={muted ? "Ativar som de notificações" : "Silenciar notificações"}
            className={`flex h-9 w-9 items-center justify-center rounded-xl border transition ${
              muted
                ? "border-amber-400/30 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
                : "border-white/15 bg-white/10 text-white hover:bg-white/20"
            }`}
          >
            <FlaticonIcon
              name={muted ? "volume-mute" : "volume"}
              className="text-sm"
            />
          </button>

          <button
            type="button"
            disabled={refreshing}
            onClick={() => void fetchThreads({ manual: true })}
            aria-label="Atualizar conversas agora"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white transition hover:bg-white/20 disabled:opacity-50"
          >
            <FlaticonIcon
              name="refresh"
              className={`text-xs ${refreshing ? "animate-spin" : ""}`}
            />
          </button>

          <span className="hidden rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[11px] font-medium text-slate-300 lg:inline-flex">
            {adminUser.displayName || adminUser.email}
          </span>
        </div>
      </header>

      {/* Floating Live Incoming Message Toast */}
      <AnimatePresence>
        {incomingAlert && (
          <motion.div
            key={incomingAlert.id}
            initial={{ opacity: 0, y: -16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.96 }}
            transition={{ duration: 0.24, ease: EASE_EMPHASIZED }}
            role="status"
            className="fixed right-4 top-16 z-50 w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-emerald-200 bg-white p-3.5 shadow-2xl shadow-slate-900/20"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white shadow-sm">
                <FlaticonIcon name="comment-medical" className="text-base" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">
                  Nova mensagem recebida
                </p>
                <p className="truncate text-sm font-extrabold text-slate-900">
                  {incomingAlert.patientName}
                </p>
                <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">
                  {incomingAlert.text}
                </p>
                <div className="mt-2.5 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedPatientId(incomingAlert.patientId);
                      setNewChatOpen(false);
                      setIncomingAlert(null);
                    }}
                    className="inline-flex items-center gap-1 rounded-xl bg-[#3b71f7] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-blue-700"
                  >
                    <span>Abrir conversa</span>
                    <FlaticonIcon name="arrow-small-right" className="text-sm" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setIncomingAlert(null)}
                    className="rounded-xl px-2.5 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-100"
                  >
                    Fechar
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Split Workspace (WhatsApp Web Layout) */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left Sidebar: Queue of Conversations */}
        <aside
          className={`flex w-full shrink-0 flex-col border-r border-slate-200/90 bg-white md:w-[350px] lg:w-[390px] xl:w-[410px] ${
            selectedPatientId ? "hidden md:flex" : "flex"
          }`}
        >
          <div className="border-b border-slate-100 p-3.5 sm:p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-extrabold text-slate-900">
                  Conversas
                </h2>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">
                  {threads.length}
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  setNewChatOpen((open) => !open);
                  setPatientPickerSearch("");
                }}
                className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-bold transition ${
                  newChatOpen
                    ? "bg-slate-900 text-white"
                    : "bg-[#3b71f7] text-white shadow-sm shadow-blue-600/20 hover:bg-blue-700"
                }`}
              >
                <FlaticonIcon
                  name={newChatOpen ? "cross-small" : "comment-medical"}
                  className="text-xs"
                />
                <span>{newChatOpen ? "Fechar" : "+ Nova conversa"}</span>
              </button>
            </div>

            {!newChatOpen ? (
              <>
                <div className="relative mt-3">
                  <FlaticonIcon
                    name="search"
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400"
                  />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Buscar paciente, telefone ou mensagem..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-xs text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10"
                  />
                </div>

                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: "todas", label: `Todas (${threads.length})` },
                      { id: "nao_lidas", label: `Não lidas (${totalUnread})` },
                      { id: "aguardando", label: `Aguardando (${waitingCount})` },
                    ] as const
                  ).map((chip) => {
                    const active = filter === chip.id;
                    return (
                      <button
                        key={chip.id}
                        type="button"
                        onClick={() => setFilter(chip.id)}
                        className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                          active
                            ? chip.id === "nao_lidas" && totalUnread > 0
                              ? "bg-rose-500 text-white shadow-2xs"
                              : "bg-blue-600 text-white shadow-2xs"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                        }`}
                      >
                        {chip.label}
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="mt-3">
                <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-blue-700">
                  Escolha um paciente para iniciar
                </p>
                <div className="relative">
                  <FlaticonIcon
                    name="search"
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-xs text-slate-400"
                  />
                  <input
                    type="text"
                    value={patientPickerSearch}
                    onChange={(e) => setPatientPickerSearch(e.target.value)}
                    placeholder="Buscar por nome, telefone ou e-mail..."
                    className="w-full rounded-xl border border-blue-200 bg-blue-50/40 py-2.5 pl-9 pr-3 text-xs text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="flex-1 divide-y divide-slate-100 overflow-y-auto">
            {newChatOpen ? (
              filteredPatientsForPicker.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  Nenhum paciente encontrado.
                </div>
              ) : (
                filteredPatientsForPicker.map((patient) => (
                  <button
                    key={patient.id}
                    type="button"
                    onClick={() => {
                      setSelectedPatientId(patient.id);
                      setNewChatOpen(false);
                    }}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-blue-50/70"
                  >
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-sky-500 text-xs font-bold text-white shadow-xs">
                      {patient.avatarInitials || buildInitials(patient.fullName)}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-slate-900">
                        {patient.fullName}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {patient.phone || patient.email}
                      </p>
                    </div>
                    <FlaticonIcon
                      name="comment-alt"
                      className="shrink-0 text-sm text-blue-600"
                    />
                  </button>
                ))
              )
            ) : loading ? (
              <div className="flex flex-col items-center justify-center gap-2.5 py-20 text-slate-400">
                <div className="h-7 w-7 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
                <p className="text-xs font-medium">Carregando fila...</p>
              </div>
            ) : filteredThreads.length === 0 ? (
              <div className="flex flex-col items-center px-6 py-20 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                  <FlaticonIcon name="comment-medical" className="text-xl" />
                </div>
                <p className="mt-3 text-sm font-bold text-slate-800">
                  {filter === "nao_lidas"
                    ? "Tudo lido por aqui"
                    : filter === "aguardando"
                    ? "Nenhum paciente aguardando"
                    : "Nenhuma conversa ainda"}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Clique em <strong>+ Nova conversa</strong> para enviar a primeira
                  mensagem a um paciente.
                </p>
              </div>
            ) : (
              filteredThreads.map((thread) => {
                const active = selectedPatientId === thread.patientId;
                const lastMsg = thread.messages[thread.messages.length - 1];
                const isUnread = thread.unreadCount > 0;
                const isWaiting =
                  thread.lastMessageSender === "patient" && !isUnread;

                return (
                  <button
                    key={thread.patientId}
                    type="button"
                    onClick={() => setSelectedPatientId(thread.patientId)}
                    className={`flex w-full items-center gap-3 border-l-4 px-4 py-3.5 text-left transition ${
                      active
                        ? "border-[#3b71f7] bg-blue-50/90"
                        : isUnread
                        ? "border-emerald-500 bg-emerald-50/40 hover:bg-emerald-50/70"
                        : "border-transparent hover:bg-slate-50"
                    }`}
                  >
                    <div className="relative shrink-0">
                      <div
                        className={`flex h-12 w-12 items-center justify-center rounded-full text-sm font-bold shadow-xs ${
                          active
                            ? "bg-[#3b71f7] text-white"
                            : "bg-gradient-to-br from-slate-700 to-slate-900 text-white"
                        }`}
                      >
                        {thread.patientInitials}
                      </div>
                      {isUnread && (
                        <span className="absolute -right-0.5 -top-0.5 h-3.5 w-3.5 rounded-full bg-emerald-500 ring-2 ring-white" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p
                          className={`truncate text-sm ${
                            isUnread
                              ? "font-extrabold text-slate-950"
                              : "font-bold text-slate-900"
                          }`}
                        >
                          {thread.patientName}
                        </p>
                        <span
                          className={`shrink-0 text-[11px] font-semibold ${
                            isUnread ? "text-emerald-700" : "text-slate-400"
                          }`}
                        >
                          {lastMsg ? formatBubbleTime(lastMsg) : ""}
                        </span>
                      </div>

                      <div className="mt-1 flex items-center justify-between gap-2">
                        <p
                          className={`flex min-w-0 items-center gap-1 truncate text-xs ${
                            isUnread
                              ? "font-semibold text-slate-800"
                              : "text-slate-500"
                          }`}
                        >
                          {thread.lastMessageSender === "clinic" && lastMsg && (
                            <FlaticonIcon
                              name={lastMsg.read ? "check-double" : "check"}
                              className={`shrink-0 text-xs ${
                                lastMsg.read ? "text-sky-500" : "text-slate-400"
                              }`}
                            />
                          )}
                          <span className="truncate">
                            {thread.lastMessageText}
                          </span>
                        </p>

                        {isUnread ? (
                          <span className="inline-flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full bg-emerald-500 px-1.5 text-[10px] font-extrabold text-white shadow-2xs">
                            {thread.unreadCount > 99 ? "99+" : thread.unreadCount}
                          </span>
                        ) : isWaiting ? (
                          <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                            Aguardando
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right Pane: Full-Height WhatsApp-style Chat Canvas */}
        <main
          className={`relative flex min-w-0 flex-1 flex-col ${
            selectedPatientId ? "flex" : "hidden md:flex"
          }`}
        >
          {activeThread ? (
            <>
              {/* Active Patient Header */}
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200/90 bg-white px-4 py-3 shadow-2xs sm:px-5">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => setSelectedPatientId(null)}
                    aria-label="Voltar para a lista de conversas"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50 md:hidden"
                  >
                    <FlaticonIcon name="arrow-left" className="text-sm" />
                  </button>
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-sky-500 text-xs font-bold text-white shadow-xs">
                    {activeThread.patientInitials}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold text-slate-900 sm:text-base">
                      {activeThread.patientName}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {activeThread.patientPhone ||
                        activeThread.patientEmail ||
                        "Paciente cadastrado"}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="hidden items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-800 ring-1 ring-emerald-200/70 lg:inline-flex">
                    <FlaticonIcon
                      name="shield-check"
                      className="text-xs text-emerald-600"
                    />
                    AES-256 protegido
                  </span>
                  <button
                    type="button"
                    onClick={() => setChartPatientId(activeThread.patientId)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                  >
                    <FlaticonIcon name="clipboard-user" className="text-xs" />
                    <span>Ver ficha clínica</span>
                  </button>
                </div>
              </div>

              {/* Chat Wallpaper Canvas */}
              <div
                ref={chatScrollRef}
                onScroll={handleChatScroll}
                style={{
                  backgroundImage:
                    "radial-gradient(rgba(59, 113, 247, 0.085) 1px, transparent 1px)",
                  backgroundSize: "20px 20px",
                }}
                className="flex flex-1 flex-col overflow-y-auto bg-[#eef4fb] px-3 py-5 sm:px-6 lg:px-10"
              >
                {activeThread.messages.length === 0 ? (
                  <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.26, ease: EASE_EMPHASIZED }}
                    className="m-auto max-w-sm rounded-3xl border border-slate-200/80 bg-white/95 p-6 text-center shadow-sm"
                  >
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
                      <FlaticonIcon name="comment-medical" className="text-2xl" />
                    </div>
                    <h3 className="mt-3 text-base font-extrabold text-slate-900">
                      Inicie a conversa com{" "}
                      {activeThread.patientName.split(" ")[0]}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                      Sua mensagem chegará direto no aplicativo do paciente em
                      instantes, protegida com criptografia AES-256-GCM.
                    </p>
                  </motion.div>
                ) : (
                  <div className="mx-auto flex w-full max-w-4xl flex-col space-y-5">
                    {groupedMessages.map((group) => (
                      <div key={group.dayKey} className="space-y-2.5">
                        <div className="flex justify-center">
                          <span className="rounded-full border border-slate-200/80 bg-white/95 px-3.5 py-1 text-[11px] font-bold text-slate-600 shadow-2xs">
                            {group.label}
                          </span>
                        </div>

                        {group.items.map((msg) => {
                          const isClinic = msg.sender === "clinic";
                          return (
                            <motion.div
                              key={msg.id}
                              initial={{ opacity: 0, y: 8 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{
                                duration: 0.2,
                                ease: EASE_EMPHASIZED,
                              }}
                              className={`flex ${
                                isClinic ? "justify-end" : "justify-start"
                              }`}
                            >
                              <div
                                className={`max-w-[85%] rounded-2xl px-4 py-2.5 shadow-xs sm:max-w-[70%] ${
                                  isClinic
                                    ? "rounded-tr-sm bg-[#2563eb] text-white"
                                    : "rounded-tl-sm border border-slate-200/80 bg-white text-slate-900"
                                }`}
                              >
                                {!isClinic && (
                                  <p className="mb-0.5 text-[11px] font-bold text-blue-700">
                                    {activeThread.patientName}
                                  </p>
                                )}
                                <p className="whitespace-pre-wrap break-words text-[14.5px] leading-relaxed">
                                  {msg.text}
                                </p>
                                <div
                                  className={`mt-1 flex items-center justify-end gap-1 text-[10px] font-semibold ${
                                    isClinic ? "text-blue-100" : "text-slate-400"
                                  }`}
                                >
                                  <span>{formatBubbleTime(msg)}</span>
                                  {isClinic && (
                                    <FlaticonIcon
                                      name={msg.read ? "check-double" : "check"}
                                      className={`text-xs ${
                                        msg.read
                                          ? "text-sky-200"
                                          : "text-blue-200/80"
                                      }`}
                                    />
                                  )}
                                </div>
                              </div>
                            </motion.div>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                )}
                <div ref={endOfMessagesRef} />
              </div>

              {/* Floating New Message Scroll Button */}
              <AnimatePresence>
                {hasNewBelow && (
                  <motion.button
                    initial={{ opacity: 0, y: 12, scale: 0.94 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 10, scale: 0.94 }}
                    transition={{ duration: 0.2, ease: EASE_EMPHASIZED }}
                    type="button"
                    onClick={() => scrollToBottom("smooth")}
                    className="absolute bottom-36 right-6 z-10 inline-flex items-center gap-1.5 rounded-full bg-emerald-500 px-4 py-2 text-xs font-extrabold text-white shadow-lg shadow-emerald-600/30 transition hover:bg-emerald-600"
                  >
                    <span>↓ Nova mensagem</span>
                  </motion.button>
                )}
              </AnimatePresence>

              {/* Error feedback */}
              <AnimatePresence>
                {errorMsg && (
                  <motion.div
                    key={`ws-err-${shakeKey}`}
                    animate={errorShake}
                    exit={{ opacity: 0 }}
                    role="alert"
                    className="flex shrink-0 items-center gap-2 border-t border-rose-200 bg-rose-50 px-5 py-2 text-xs font-semibold text-rose-800"
                  >
                    <FlaticonIcon name="exclamation" className="text-xs" />
                    <span>{errorMsg}</span>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Quick replies bar */}
              <div className="shrink-0 border-t border-slate-200/70 bg-slate-50/90 px-4 pt-2.5 pb-1.5 sm:px-6">
                <div className="mx-auto flex max-w-4xl flex-wrap gap-1.5">
                  {QUICK_REPLIES.map((item) => (
                    <motion.button
                      key={item.label}
                      whileTap={{ scale: 0.97 }}
                      transition={{ duration: 0.14, ease: EASE_PRIMARY }}
                      type="button"
                      disabled={sending}
                      onClick={() => handleApplyQuickReply(item.text)}
                      className="rounded-xl border border-blue-200/80 bg-white px-3 py-1.5 text-[11px] font-bold text-blue-800 transition hover:bg-blue-50 disabled:opacity-50"
                    >
                      {item.label}
                    </motion.button>
                  ))}
                </div>
              </div>

              {/* Sticky Composer */}
              <form
                onSubmit={handleSubmit}
                className="shrink-0 border-t border-slate-200/70 bg-white px-4 py-3 sm:px-6"
              >
                <div className="mx-auto flex max-w-4xl items-end gap-2.5">
                  <div className="min-w-0 flex-1">
                    <label htmlFor="workspace-reply-input" className="sr-only">
                      Escreva sua resposta ao paciente
                    </label>
                    <textarea
                      id="workspace-reply-input"
                      ref={textareaRef}
                      rows={1}
                      maxLength={MAX_MESSAGE_LENGTH}
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      onKeyDown={handleKeyDown}
                      disabled={sending}
                      placeholder="Digite uma mensagem... (Enter envia, Shift+Enter quebra linha)"
                      className="block max-h-32 min-h-[46px] w-full resize-none rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10 disabled:opacity-60"
                    />
                    {draft.length > 800 && (
                      <p className="mt-1 px-1 text-right text-[11px] font-semibold text-slate-500">
                        {draft.length}/{MAX_MESSAGE_LENGTH} caracteres
                      </p>
                    )}
                  </div>
                  <motion.button
                    whileTap={{ scale: 0.96 }}
                    type="submit"
                    disabled={sending || !draft.trim()}
                    className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-2xl bg-[#2563eb] px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-blue-600/25 transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <FlaticonIcon name="paper-plane" className="text-sm" />
                    <span>{sending ? "Enviando..." : "Enviar"}</span>
                  </motion.button>
                </div>
              </form>
            </>
          ) : (
            <div
              style={{
                backgroundImage:
                  "radial-gradient(rgba(59, 113, 247, 0.08) 1px, transparent 1px)",
                backgroundSize: "20px 20px",
              }}
              className="flex flex-1 flex-col items-center justify-center bg-[#eef4fb] px-6 text-center"
            >
              <div className="max-w-md rounded-[28px] border border-slate-200/80 bg-white/95 p-8 shadow-sm">
                <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
                  <FlaticonIcon name="comment-medical" className="text-3xl" />
                </div>
                <h2 className="mt-4 text-lg font-extrabold text-slate-900">
                  Central de Atendimento da Clínica
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-500">
                  Selecione uma conversa na fila ao lado para responder ao vivo ou
                  inicie uma nova conversa com qualquer paciente cadastrado.
                </p>
                <div className="mt-5 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3.5 py-1.5 text-xs font-bold text-emerald-800 ring-1 ring-emerald-200/70">
                  <FlaticonIcon
                    name="shield-check"
                    className="text-sm text-emerald-600"
                  />
                  <span>Mensagens protegidas com AES-256-GCM</span>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Embedded Patient Chart Modal */}
      <AdminPatientChartModal
        patient={chartPatient}
        appointments={initialAppointments}
        onClose={() => setChartPatientId(null)}
        onPatientUpdated={(updated) => {
          setPatients((prev) =>
            prev.map((p) => (p.id === updated.id ? updated : p))
          );
        }}
        onOpenMessages={(pid) => {
          setChartPatientId(null);
          setSelectedPatientId(pid);
        }}
      />
    </div>
  );
}
