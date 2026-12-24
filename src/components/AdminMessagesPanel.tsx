"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { FlaticonIcon } from "@/components/FlaticonIcon";
import type {
  AdminMessageThread,
  ClinicMessage,
  PatientProfile,
} from "@/lib/firebase/types";
import { EASE_EMPHASIZED, EASE_PRIMARY, errorShake } from "@/lib/motion";

const MAX_MESSAGE_LENGTH = 1000;
const POLL_INTERVAL_MS = 15_000;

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
];

interface AdminMessagesPanelProps {
  patients: PatientProfile[];
  initialPatientId?: string | null;
  onUnreadCountChange?: (count: number) => void;
  onOpenPatientChart?: (patientId: string) => void;
  onToast?: (text: string, type?: "ok" | "err") => void;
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

export function AdminMessagesPanel({
  patients,
  initialPatientId,
  onUnreadCountChange,
  onOpenPatientChart,
  onToast,
}: AdminMessagesPanelProps) {
  const [threads, setThreads] = useState<AdminMessageThread[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(
    initialPatientId ?? null
  );
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"todas" | "nao_lidas">("todas");
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [patientPickerSearch, setPatientPickerSearch] = useState("");
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);

  const endOfMessagesRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const markingReadSetRef = useRef<Set<string>>(new Set());

  const updateUnreadTotal = useCallback(
    (list: AdminMessageThread[]) => {
      const total = list.reduce((sum, t) => sum + t.unreadCount, 0);
      onUnreadCountChange?.(total);
    },
    [onUnreadCountChange]
  );

  const fetchThreads = useCallback(
    async (options?: { silent?: boolean; manual?: boolean }) => {
      if (options?.manual) {
        setRefreshing(true);
      } else if (!options?.silent) {
        setLoading(true);
      }

      try {
        const res = await fetch("/api/admin/messages", { cache: "no-store" });
        if (!res.ok) {
          if (!options?.silent) {
            onToast?.("Não foi possível carregar as mensagens.", "err");
          }
          return;
        }
        const data = (await res.json()) as {
          threads?: AdminMessageThread[];
          totalUnread?: number;
        };
        const list = Array.isArray(data.threads) ? data.threads : [];
        setThreads(list);
        if (typeof data.totalUnread === "number") {
          onUnreadCountChange?.(data.totalUnread);
        } else {
          updateUnreadTotal(list);
        }
      } catch {
        if (!options?.silent) {
          onToast?.("Falha de conexão ao carregar mensagens.", "err");
        }
      } finally {
        if (options?.manual) {
          setRefreshing(false);
        } else if (!options?.silent) {
          setLoading(false);
        }
      }
    },
    [onToast, onUnreadCountChange, updateUnreadTotal]
  );

  useEffect(() => {
    void fetchThreads();
  }, [fetchThreads]);

  useEffect(() => {
    if (initialPatientId) {
      setSelectedPatientId(initialPatientId);
      setNewChatOpen(false);
    }
  }, [initialPatientId]);

  useEffect(() => {
    const poll = () => {
      if (document.visibilityState === "visible") {
        void fetchThreads({ silent: true });
      }
    };

    const intervalId = window.setInterval(poll, POLL_INTERVAL_MS);
    document.addEventListener("visibilitychange", poll);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", poll);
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

  const markThreadAsRead = useCallback(
    async (patientId: string) => {
      if (markingReadSetRef.current.has(patientId)) return;
      markingReadSetRef.current.add(patientId);

      try {
        const res = await fetch("/api/admin/messages", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ patientId }),
        });

        if (res.ok) {
          setThreads((prev) => {
            const next = prev.map((thread) =>
              thread.patientId === patientId
                ? {
                    ...thread,
                    unreadCount: 0,
                    messages: thread.messages.map((m) =>
                      m.sender === "patient" && !m.read
                        ? { ...m, read: true }
                        : m
                    ),
                  }
                : thread
            );
            updateUnreadTotal(next);
            return next;
          });
        }
      } finally {
        markingReadSetRef.current.delete(patientId);
      }
    },
    [updateUnreadTotal]
  );

  // Marca automaticamente mensagens do paciente como lidas ao abrir a conversa
  useEffect(() => {
    if (!activeThread || activeThread.unreadCount === 0) return;
    void markThreadAsRead(activeThread.patientId);
  }, [activeThread, markThreadAsRead]);

  // Auto-scroll para o final ao trocar conversa ou adicionar mensagem
  const activeMessagesCount = activeThread?.messages.length ?? 0;
  useEffect(() => {
    if (!selectedPatientId) return;
    endOfMessagesRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, [selectedPatientId, activeMessagesCount]);

  const filteredThreads = useMemo(() => {
    const q = search.trim().toLowerCase();
    return threads.filter((t) => {
      if (filter === "nao_lidas" && t.unreadCount === 0) return false;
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

  const totalUnread = useMemo(
    () => threads.reduce((sum, t) => sum + t.unreadCount, 0),
    [threads]
  );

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
        const msg =
          payload.error || "Não foi possível enviar sua resposta agora.";
        setErrorMsg(msg);
        setShakeKey((k) => k + 1);
        onToast?.(msg, "err");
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
        updateUnreadTotal(next);
        return next;
      });

      setDraft("");
      textareaRef.current?.focus();
    } catch {
      const msg = "Erro de conexão ao enviar resposta.";
      setErrorMsg(msg);
      setShakeKey((k) => k + 1);
      onToast?.(msg, "err");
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
    <section className="overflow-hidden rounded-[28px] border border-slate-200/80 bg-white shadow-sm">
      <div className="grid min-h-[600px] lg:h-[680px] lg:grid-cols-12">
        {/* Left Pane: Conversations List */}
        <div
          className={`flex flex-col border-slate-200/80 lg:col-span-4 lg:border-r ${
            selectedPatientId ? "hidden lg:flex" : "flex"
          }`}
        >
          <div className="border-b border-slate-100 p-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  Mensagens dos Pacientes
                </h2>
                <p className="text-xs text-slate-500">
                  {totalUnread > 0
                    ? `${totalUnread} ${totalUnread === 1 ? "mensagem não lida" : "mensagens não lidas"}`
                    : "Todas as conversas em dia"}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={refreshing}
                  onClick={() => void fetchThreads({ manual: true })}
                  aria-label="Atualizar conversas"
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-blue-700 disabled:opacity-50"
                >
                  <FlaticonIcon
                    name="refresh"
                    className={`text-xs ${refreshing ? "animate-spin text-blue-600" : ""}`}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNewChatOpen((open) => !open);
                    setPatientPickerSearch("");
                  }}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-bold transition ${
                    newChatOpen
                      ? "bg-slate-900 text-white"
                      : "bg-blue-600 text-white shadow-xs hover:bg-blue-700"
                  }`}
                >
                  <FlaticonIcon
                    name={newChatOpen ? "cross-small" : "comment-medical"}
                    className="text-xs"
                  />
                  <span>{newChatOpen ? "Fechar" : "Nova conversa"}</span>
                </button>
              </div>
            </div>

            {!newChatOpen ? (
              <>
                <div className="relative mt-3">
                  <FlaticonIcon
                    name="search"
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400"
                  />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Buscar paciente ou mensagem..."
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10"
                  />
                </div>

                <div className="mt-2.5 flex items-center gap-1.5">
                  {(
                    [
                      { id: "todas", label: `Todas (${threads.length})` },
                      { id: "nao_lidas", label: `Não lidas (${totalUnread})` },
                    ] as const
                  ).map((item) => {
                    const active = filter === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setFilter(item.id)}
                        className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                          active
                            ? "bg-blue-600 text-white shadow-2xs"
                            : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <div className="mt-3">
                <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-blue-700">
                  Selecione um paciente para conversar
                </p>
                <div className="relative">
                  <FlaticonIcon
                    name="search"
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400"
                  />
                  <input
                    type="text"
                    value={patientPickerSearch}
                    onChange={(e) => setPatientPickerSearch(e.target.value)}
                    placeholder="Buscar por nome, telefone ou e-mail..."
                    className="w-full rounded-xl border border-blue-200 bg-blue-50/40 py-2 pl-9 pr-3 text-xs text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="flex-1 divide-y divide-slate-100 overflow-y-auto">
            {newChatOpen ? (
              filteredPatientsForPicker.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  Nenhum paciente encontrado para iniciar conversa.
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
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-sky-500 text-xs font-bold text-white">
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
              <div className="flex flex-col items-center justify-center gap-2 py-16 text-slate-400">
                <div className="h-7 w-7 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
                <p className="text-xs font-medium">Carregando conversas...</p>
              </div>
            ) : filteredThreads.length === 0 ? (
              <div className="flex flex-col items-center px-6 py-16 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                  <FlaticonIcon name="comment-medical" className="text-xl" />
                </div>
                <p className="mt-3 text-sm font-bold text-slate-800">
                  {filter === "nao_lidas"
                    ? "Nenhuma mensagem não lida"
                    : "Nenhuma conversa encontrada"}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {filter === "nao_lidas"
                    ? "Você já respondeu ou leu todas as mensagens recentes."
                    : "Quando um paciente enviar uma mensagem no app, ela aparecerá aqui."}
                </p>
              </div>
            ) : (
              filteredThreads.map((thread) => {
                const active = selectedPatientId === thread.patientId;
                return (
                  <button
                    key={thread.patientId}
                    type="button"
                    onClick={() => setSelectedPatientId(thread.patientId)}
                    className={`flex w-full items-start gap-3 px-4 py-3.5 text-left transition ${
                      active
                        ? "bg-blue-50/90 ring-1 ring-inset ring-blue-200/70"
                        : "hover:bg-slate-50"
                    }`}
                  >
                    <div
                      className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-xs font-bold shadow-2xs ${
                        active
                          ? "bg-blue-600 text-white"
                          : "bg-gradient-to-br from-slate-700 to-slate-900 text-white"
                      }`}
                    >
                      {thread.patientInitials}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-bold text-slate-900">
                          {thread.patientName}
                        </p>
                        <span className="shrink-0 text-[10px] font-semibold text-slate-400">
                          {thread.lastMessageTimestamp}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between gap-2">
                        <p
                          className={`truncate text-xs ${
                            thread.unreadCount > 0
                              ? "font-bold text-slate-800"
                              : "text-slate-500"
                          }`}
                        >
                          {thread.lastMessageSender === "clinic" ? "Você: " : ""}
                          {thread.lastMessageText}
                        </p>
                        {thread.unreadCount > 0 && (
                          <span className="inline-flex min-w-[20px] shrink-0 items-center justify-center rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                            {thread.unreadCount}
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Pane: Active Conversation */}
        <div
          className={`flex flex-col bg-[#fafcff] lg:col-span-8 ${
            selectedPatientId ? "flex" : "hidden lg:flex"
          }`}
        >
          {activeThread ? (
            <>
              {/* Thread Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/80 bg-white px-4 py-3.5 sm:px-5">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => setSelectedPatientId(null)}
                    aria-label="Voltar para a lista de conversas"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 lg:hidden"
                  >
                    <FlaticonIcon name="arrow-left" className="text-sm" />
                  </button>
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-sky-500 text-xs font-bold text-white shadow-xs">
                    {activeThread.patientInitials}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold text-slate-900">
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
                  <span className="hidden items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-800 ring-1 ring-emerald-200/70 sm:inline-flex">
                    <FlaticonIcon
                      name="shield-check"
                      className="text-xs text-emerald-600"
                    />
                    Canal criptografado
                  </span>
                  {onOpenPatientChart && (
                    <button
                      type="button"
                      onClick={() => onOpenPatientChart(activeThread.patientId)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
                    >
                      <FlaticonIcon name="clipboard-user" className="text-xs" />
                      <span>Ver ficha</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Messages List */}
              <div className="flex flex-1 flex-col space-y-4 overflow-y-auto p-4 sm:p-5">
                {activeThread.messages.length === 0 ? (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25, ease: EASE_EMPHASIZED }}
                    className="my-auto flex flex-col items-center px-6 text-center"
                  >
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
                      <FlaticonIcon name="comment-medical" className="text-2xl" />
                    </div>
                    <p className="mt-3 text-sm font-extrabold text-slate-900">
                      Inicie o atendimento com {activeThread.patientName.split(" ")[0]}
                    </p>
                    <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-500">
                      Envie uma mensagem segura diretamente para o aplicativo do
                      paciente. Ela será armazenada com criptografia AES-256-GCM.
                    </p>
                  </motion.div>
                ) : (
                  activeThread.messages.map((msg) => {
                    const isClinic = msg.sender === "clinic";
                    return (
                      <motion.div
                        key={msg.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.22, ease: EASE_EMPHASIZED }}
                        className={`flex flex-col ${
                          isClinic ? "items-end" : "items-start"
                        }`}
                      >
                        <span className="mb-1 px-1.5 text-[11px] font-semibold text-slate-500">
                          {isClinic ? msg.senderName : activeThread.patientName} •{" "}
                          {msg.timestamp}
                        </span>
                        <div
                          className={`max-w-[85%] rounded-3xl px-4 py-3 text-sm leading-relaxed shadow-xs sm:max-w-lg ${
                            isClinic
                              ? "rounded-br-md bg-[#3b71f7] text-white"
                              : "rounded-bl-md bg-white text-slate-900 ring-1 ring-slate-200/80"
                          }`}
                        >
                          <p className="whitespace-pre-wrap break-words">
                            {msg.text}
                          </p>
                          {isClinic && (
                            <div className="mt-1.5 flex items-center justify-end gap-1 text-[10px] font-semibold text-blue-100">
                              <span>
                                {msg.read ? "Lida pelo paciente" : "Enviada"}
                              </span>
                              <FlaticonIcon
                                name={msg.read ? "check-double" : "check"}
                                className="text-xs"
                              />
                            </div>
                          )}
                        </div>
                      </motion.div>
                    );
                  })
                )}
                <div ref={endOfMessagesRef} />
              </div>

              {/* Error feedback */}
              <AnimatePresence>
                {errorMsg && (
                  <motion.div
                    key={`admin-err-${shakeKey}`}
                    animate={errorShake}
                    exit={{ opacity: 0 }}
                    role="alert"
                    className="flex items-center gap-2 border-t border-rose-200 bg-rose-50 px-5 py-2 text-xs font-semibold text-rose-800"
                  >
                    <FlaticonIcon name="exclamation" className="text-xs" />
                    <span>{errorMsg}</span>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Quick replies */}
              <div className="border-t border-slate-100 bg-slate-50/80 px-4 pt-2.5 pb-2">
                <div className="flex flex-wrap gap-1.5">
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

              {/* Reply Composer */}
              <form
                onSubmit={handleSubmit}
                className="border-t border-slate-200/70 bg-white p-3.5 sm:p-4"
              >
                <div className="flex items-end gap-2.5">
                  <div className="min-w-0 flex-1">
                    <label htmlFor="admin-reply-input" className="sr-only">
                      Escreva sua resposta ao paciente
                    </label>
                    <textarea
                      id="admin-reply-input"
                      ref={textareaRef}
                      rows={2}
                      maxLength={MAX_MESSAGE_LENGTH}
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      onKeyDown={handleKeyDown}
                      disabled={sending}
                      placeholder="Escreva uma resposta para o paciente..."
                      className="block max-h-32 min-h-[46px] w-full resize-none rounded-2xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10 disabled:opacity-60"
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
                    className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-2xl bg-[#3b71f7] px-5 py-2.5 text-xs font-bold text-white shadow-md shadow-blue-600/25 transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <FlaticonIcon name="paper-plane" className="text-sm" />
                    <span>{sending ? "Enviando..." : "Enviar resposta"}</span>
                  </motion.button>
                </div>
              </form>
            </>
          ) : (
            <div className="my-auto flex flex-col items-center px-6 py-16 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 shadow-xs">
                <FlaticonIcon name="comment-medical" className="text-3xl" />
              </div>
              <h3 className="mt-4 text-base font-extrabold text-slate-900">
                Central Segura de Mensagens
              </h3>
              <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-slate-500">
                Selecione uma conversa à esquerda ou clique em{" "}
                <strong>Nova conversa</strong> para responder pacientes sem sair
                do aplicativo.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
