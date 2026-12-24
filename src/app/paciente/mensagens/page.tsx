"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useAuth } from "@/components/AuthProvider";
import { usePatientData } from "@/components/PatientDataProvider";
import { FlaticonIcon } from "@/components/FlaticonIcon";
import {
  fetchPatientMessagesWithMeta,
  markPatientMessagesAsRead,
  sendPatientMessage,
} from "@/lib/firebase/patient-service";
import {
  isSoundMuted,
  playNotificationChime,
  setSoundMuted,
} from "@/lib/sound/notification-chime";
import type { ClinicMessage } from "@/lib/firebase/types";
import { EASE_EMPHASIZED, EASE_PRIMARY, errorShake } from "@/lib/motion";

const MAX_MESSAGE_LENGTH = 1000;
const POLL_INTERVAL_MS = 3_500;

const QUICK_SUGGESTIONS: { label: string; text: string }[] = [
  {
    label: "Quero remarcar minha consulta",
    text: "Olá! Gostaria de remarcar minha consulta.",
  },
  {
    label: "Dúvida sobre meu horário",
    text: "Olá! Tenho uma dúvida sobre o horário da minha consulta.",
  },
  {
    label: "Orientação sobre exame",
    text: "Olá! Preciso de orientação sobre um exame ou preparo.",
  },
  {
    label: "Confirmar agendamento",
    text: "Olá! Gostaria de confirmar meu agendamento.",
  },
];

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
  if (dayKey === "unknown") return "Conversa";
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

export default function MensagensPage() {
  const { user, profile, loading: authLoading } = useAuth();
  const { clearUnreadMessages } = usePatientData();
  const [messages, setMessages] = useState<ClinicMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [muted, setMuted] = useState(false);
  const [hasNewBelow, setHasNewBelow] = useState(false);

  const chatScrollRef = useRef<HTMLDivElement>(null);
  const endOfMessagesRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const inFlightRef = useRef(false);
  const initializedRef = useRef(false);
  const knownClinicMsgIdsRef = useRef<Set<string>>(new Set());
  const markingReadRef = useRef(false);
  const isNearBottomRef = useRef(true);
  const previousCountRef = useRef(0);

  useEffect(() => {
    setMuted(isSoundMuted());
  }, []);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = "smooth") => {
    endOfMessagesRef.current?.scrollIntoView({ behavior, block: "end" });
    setHasNewBelow(false);
    isNearBottomRef.current = true;
  }, []);

  const loadMessages = useCallback(
    async (uid: string, options?: { silent?: boolean; manual?: boolean }) => {
      if (inFlightRef.current && options?.silent) return;
      inFlightRef.current = true;

      if (options?.manual) {
        setRefreshing(true);
      } else if (!options?.silent) {
        setLoading(true);
      }

      try {
        const { messages: list, unreadCount } =
          await fetchPatientMessagesWithMeta(uid);

        const currentClinicIds = new Set<string>();
        let receivedNewClinicReply = false;

        for (const msg of list) {
          if (msg.sender === "clinic") {
            currentClinicIds.add(msg.id);
            if (
              initializedRef.current &&
              !knownClinicMsgIdsRef.current.has(msg.id)
            ) {
              receivedNewClinicReply = true;
            }
          }
        }

        if (!initializedRef.current) {
          initializedRef.current = true;
          knownClinicMsgIdsRef.current = currentClinicIds;
        } else {
          for (const id of currentClinicIds) {
            knownClinicMsgIdsRef.current.add(id);
          }

          if (receivedNewClinicReply) {
            playNotificationChime();
            if (!isNearBottomRef.current) {
              setHasNewBelow(true);
            }
          }
        }

        setMessages(list);

        if (unreadCount > 0 && !markingReadRef.current) {
          markingReadRef.current = true;
          void markPatientMessagesAsRead()
            .then(() => {
              clearUnreadMessages();
              setMessages((prev) =>
                prev.map((m) =>
                  m.sender === "clinic" && !m.read ? { ...m, read: true } : m
                )
              );
            })
            .finally(() => {
              markingReadRef.current = false;
            });
        } else if (unreadCount === 0) {
          clearUnreadMessages();
        }
      } catch {
        if (!options?.silent) {
          setMessages([]);
        }
      } finally {
        inFlightRef.current = false;
        if (options?.manual) {
          setRefreshing(false);
        } else if (!options?.silent) {
          setLoading(false);
        }
      }
    },
    [clearUnreadMessages]
  );

  useEffect(() => {
    if (authLoading) return;
    if (!user?.uid) {
      setMessages([]);
      setLoading(false);
      return;
    }

    void loadMessages(user.uid);
  }, [authLoading, user?.uid, loadMessages]);

  // Atualização ao vivo (3.5s) enquanto a página está visível
  useEffect(() => {
    if (authLoading || !user?.uid) return;
    const uid = user.uid;

    const poll = () => {
      if (document.visibilityState === "visible") {
        void loadMessages(uid, { silent: true });
      }
    };

    const intervalId = window.setInterval(poll, POLL_INTERVAL_MS);
    document.addEventListener("visibilitychange", poll);
    window.addEventListener("focus", poll);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", poll);
      window.removeEventListener("focus", poll);
    };
  }, [authLoading, user?.uid, loadMessages]);

  // Rola suavemente para a última mensagem ao carregar ou receber novas (se perto do fim)
  useEffect(() => {
    if (loading) return;
    if (previousCountRef.current === 0) {
      scrollToBottom("auto");
    } else if (isNearBottomRef.current) {
      scrollToBottom("smooth");
    }
    previousCountRef.current = messages.length;
  }, [messages.length, loading, scrollToBottom]);

  const handleChatScroll = () => {
    const el = chatScrollRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    const near = distance < 140;
    isNearBottomRef.current = near;
    if (near) setHasNewBelow(false);
  };

  const groupedMessages = useMemo(() => {
    const groups: { dayKey: string; label: string; items: ClinicMessage[] }[] =
      [];
    for (const msg of messages) {
      const dayKey = formatDayKey(msg.createdAtMs);
      const last = groups[groups.length - 1];
      if (last && last.dayKey === dayKey) {
        last.items.push(msg);
      } else {
        groups.push({ dayKey, label: formatDayLabel(dayKey), items: [msg] });
      }
    }
    return groups;
  }, [messages]);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    setSoundMuted(next);
    if (!next) {
      playNotificationChime();
    }
  };

  const handleApplySuggestion = (text: string) => {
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

  const submitMessage = async () => {
    const trimmed = draft.trim();
    if (!trimmed || sending) return;

    if (!user) {
      setErrorMsg("Faça login para enviar mensagens à clínica.");
      setShakeKey((k) => k + 1);
      return;
    }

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
      const senderName = profile?.fullName || user.displayName || "Paciente";
      const sent = await sendPatientMessage(user.uid, senderName, trimmed);
      setMessages((prev) => [...prev, sent]);
      setDraft("");
      window.requestAnimationFrame(() => {
        scrollToBottom("smooth");
        textareaRef.current?.focus();
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Não foi possível enviar sua mensagem agora. Tente novamente."
      );
      setShakeKey((k) => k + 1);
    } finally {
      setSending(false);
    }
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    void submitMessage();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void submitMessage();
    }
  };

  return (
    <div className="relative flex h-[calc(100vh-190px)] min-h-[560px] flex-col overflow-hidden rounded-[28px] border border-slate-200/80 bg-white shadow-sm">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
        <div className="flex min-w-0 items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/emblem.png"
            alt="Clínica Espaço Saúde"
            width={44}
            height={44}
            className="h-11 w-11 shrink-0 rounded-full shadow-sm"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-base font-extrabold text-slate-900">
                Equipe Clínica Espaço Saúde
              </h1>
              <span className="hidden shrink-0 items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200/70 sm:inline-flex">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
                </span>
                Ao vivo
              </span>
            </div>
            <p className="text-xs font-semibold text-emerald-700">
              Atendimento direto pelo aplicativo
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <span className="hidden items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-[11px] font-bold text-emerald-800 ring-1 ring-emerald-200/70 md:inline-flex">
            <FlaticonIcon
              name="shield-check"
              className="text-xs text-emerald-600"
            />
            Canal protegido
          </span>

          <motion.button
            whileTap={{ scale: 0.94 }}
            type="button"
            onClick={handleToggleMute}
            aria-label={muted ? "Ativar som de mensagens" : "Silenciar som de mensagens"}
            title={muted ? "Ativar som de mensagens" : "Silenciar som de mensagens"}
            className={`flex h-10 w-10 items-center justify-center rounded-full border transition ${
              muted
                ? "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-blue-700"
            }`}
          >
            <FlaticonIcon
              name={muted ? "volume-mute" : "volume"}
              className="text-sm"
            />
          </motion.button>

          <motion.button
            whileTap={{ scale: 0.94 }}
            type="button"
            disabled={refreshing || !user?.uid}
            onClick={() => {
              if (user?.uid) {
                void loadMessages(user.uid, { manual: true });
              }
            }}
            aria-label="Atualizar mensagens"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-blue-700 disabled:opacity-50"
          >
            <FlaticonIcon
              name="refresh"
              className={`text-sm ${refreshing ? "animate-spin text-blue-600" : ""}`}
            />
          </motion.button>
        </div>
      </div>

      {/* Info Banner (Emergência + Segurança) */}
      <div className="flex items-start gap-2.5 border-b border-sky-100 bg-sky-50/80 px-5 py-2.5 text-xs leading-relaxed text-sky-900">
        <FlaticonIcon
          name="info"
          className="mt-0.5 shrink-0 text-sm text-sky-600"
        />
        <p>
          <strong>Canal protegido</strong> para dúvidas e agendamentos. As
          respostas chegam automaticamente aqui nesta tela. Em caso de emergência
          médica, ligue para o <strong>SAMU (192)</strong>.
        </p>
      </div>

      {/* Chat Area */}
      <div
        ref={chatScrollRef}
        onScroll={handleChatScroll}
        style={{
          backgroundImage:
            "radial-gradient(rgba(59, 113, 247, 0.06) 1px, transparent 1px)",
          backgroundSize: "20px 20px",
        }}
        className="flex flex-1 flex-col overflow-y-auto bg-[#f6f9ff] p-4 sm:p-5"
      >
        {loading ? (
          <div className="my-auto flex flex-col items-center gap-2.5 text-slate-500">
            <div className="h-8 w-8 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
            <p className="text-sm font-medium">Carregando suas mensagens...</p>
          </div>
        ) : messages.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: EASE_EMPHASIZED }}
            className="my-auto flex flex-col items-center px-6 text-center"
          >
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 shadow-xs">
              <FlaticonIcon name="comment-medical" className="text-3xl" />
            </div>
            <h2 className="mt-4 text-base font-extrabold text-slate-900">
              Você ainda não enviou mensagens
            </h2>
            <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-slate-600">
              Toque em uma das opções abaixo ou escreva sua dúvida para falar
              direto com a equipe da clínica, sem precisar abrir outro aplicativo.
            </p>
          </motion.div>
        ) : (
          <div className="flex flex-col space-y-5">
            {groupedMessages.map((group) => (
              <div key={group.dayKey} className="space-y-3">
                <div className="flex justify-center">
                  <span className="rounded-full border border-slate-200/80 bg-white/95 px-3.5 py-1 text-[11px] font-bold text-slate-600 shadow-2xs">
                    {group.label}
                  </span>
                </div>

                {group.items.map((msg) => {
                  const isPatient = msg.sender === "patient";
                  return (
                    <motion.div
                      key={msg.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.22, ease: EASE_EMPHASIZED }}
                      className={`flex flex-col ${
                        isPatient ? "items-end" : "items-start"
                      }`}
                    >
                      <span className="mb-1 px-1.5 text-xs font-semibold text-slate-500">
                        {isPatient ? "Você" : msg.senderName}
                      </span>
                      <div
                        className={`max-w-[88%] rounded-3xl px-4 py-3 text-[15px] leading-relaxed shadow-xs sm:max-w-lg ${
                          isPatient
                            ? "rounded-br-md bg-[#d7f5e8] text-slate-900 ring-1 ring-emerald-200/70"
                            : "rounded-bl-md bg-white text-slate-900 ring-1 ring-slate-200/90"
                        }`}
                      >
                        <p className="whitespace-pre-wrap break-words">
                          {msg.text}
                        </p>
                        <div
                          className={`mt-1.5 flex items-center justify-end gap-1.5 text-[11px] font-semibold ${
                            isPatient ? "text-emerald-800" : "text-slate-400"
                          }`}
                        >
                          <span>{formatBubbleTime(msg)}</span>
                          {isPatient && (
                            <>
                              <span>•</span>
                              <span>
                                {msg.read ? "Lida pela clínica" : "Enviada"}
                              </span>
                              <FlaticonIcon
                                name={msg.read ? "check-double" : "check"}
                                className="text-xs"
                              />
                            </>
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

      {/* Floating Scroll to New Reply Button */}
      <AnimatePresence>
        {hasNewBelow && (
          <motion.button
            initial={{ opacity: 0, y: 12, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.94 }}
            transition={{ duration: 0.2, ease: EASE_EMPHASIZED }}
            type="button"
            onClick={() => scrollToBottom("smooth")}
            className="absolute bottom-40 right-5 z-10 inline-flex items-center gap-1.5 rounded-full bg-[#3b71f7] px-4 py-2 text-xs font-extrabold text-white shadow-lg shadow-blue-600/30 transition hover:bg-blue-700"
          >
            <span>↓ Nova resposta</span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Feedback de erro */}
      <AnimatePresence>
        {errorMsg && (
          <motion.div
            key={`err-${shakeKey}`}
            animate={errorShake}
            exit={{ opacity: 0 }}
            role="alert"
            className="flex items-center gap-2 border-t border-rose-200 bg-rose-50 px-5 py-2.5 text-xs font-semibold text-rose-800"
          >
            <FlaticonIcon name="exclamation" className="shrink-0 text-sm" />
            <span>{errorMsg}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Sugestões rápidas de 1 toque (acessibilidade) */}
      <div className="border-t border-slate-100 bg-slate-50/70 px-4 pt-3 pb-2">
        <p className="mb-2 px-1 text-[11px] font-bold uppercase tracking-wider text-slate-500">
          Mensagens rápidas (toque para preencher)
        </p>
        <div className="flex flex-wrap gap-2">
          {QUICK_SUGGESTIONS.map((item) => (
            <motion.button
              key={item.label}
              whileTap={{ scale: 0.97 }}
              transition={{ duration: 0.14, ease: EASE_PRIMARY }}
              type="button"
              disabled={sending}
              onClick={() => handleApplySuggestion(item.text)}
              className="rounded-2xl border border-blue-200/80 bg-white px-3.5 py-2 text-xs font-bold text-blue-800 shadow-2xs transition hover:border-blue-300 hover:bg-blue-50 disabled:opacity-50"
            >
              {item.label}
            </motion.button>
          ))}
        </div>
      </div>

      {/* Composer */}
      <form
        onSubmit={handleSend}
        className="border-t border-slate-100 bg-white p-3.5 sm:p-4"
      >
        <div className="flex items-end gap-2.5">
          <div className="min-w-0 flex-1">
            <label htmlFor="patient-message-input" className="sr-only">
              Escreva sua mensagem para a clínica
            </label>
            <textarea
              id="patient-message-input"
              ref={textareaRef}
              rows={2}
              maxLength={MAX_MESSAGE_LENGTH}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={sending}
              placeholder="Escreva sua mensagem aqui..."
              className="block max-h-32 min-h-[48px] w-full resize-none rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3 text-base leading-snug text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10 disabled:opacity-60"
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
            className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-2xl bg-[#3b71f7] px-5 py-3 text-sm font-bold text-white shadow-md shadow-blue-600/25 transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <FlaticonIcon name="paper-plane" className="text-base" />
            <span>{sending ? "Enviando..." : "Enviar"}</span>
          </motion.button>
        </div>
      </form>
    </div>
  );
}
