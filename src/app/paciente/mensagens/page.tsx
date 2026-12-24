"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useAuth } from "@/components/AuthProvider";
import { FlaticonIcon } from "@/components/FlaticonIcon";
import {
  fetchPatientMessages,
  sendPatientMessage,
} from "@/lib/firebase/patient-service";
import type { ClinicMessage } from "@/lib/firebase/types";
import { EASE_EMPHASIZED, errorShake } from "@/lib/motion";

export default function MensagensPage() {
  const { user, profile, loading: authLoading } = useAuth();
  const [messages, setMessages] = useState<ClinicMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);

  useEffect(() => {
    if (authLoading) return;
    if (!user?.uid) {
      setMessages([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    fetchPatientMessages(user.uid)
      .then((list) => {
        if (!cancelled) setMessages(list);
      })
      .catch(() => {
        if (!cancelled) setMessages([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [authLoading, user?.uid]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || sending) return;

    if (!user) {
      setErrorMsg("Faça login para enviar mensagens à clínica.");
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
    } catch {
      setErrorMsg(
        "Não foi possível enviar sua mensagem agora. Tente novamente."
      );
      setShakeKey((k) => k + 1);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex h-[calc(100vh-210px)] min-h-[520px] flex-col overflow-hidden rounded-[28px] border border-slate-200/80 bg-white shadow-sm">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/brand/emblem.png"
            alt="Clínica Espaço Saúde"
            width={40}
            height={40}
            className="h-10 w-10 rounded-full shadow-sm"
          />
          <div>
            <h1 className="text-sm font-extrabold text-slate-900">
              Equipe Clínica Espaço Saúde
            </h1>
            <p className="text-[11px] font-semibold text-emerald-600">
              Cuidando de você e da sua família
            </p>
          </div>
        </div>
        <span className="hidden items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-slate-600 sm:inline-flex">
          <FlaticonIcon
            name="shield-check"
            className="text-xs text-emerald-600"
          />
          Canal protegido
        </span>
      </div>

      {/* Chat Area */}
      <div className="flex flex-1 flex-col space-y-4 overflow-y-auto bg-[#fafcff] p-5">
        {loading ? (
          <div className="my-auto flex flex-col items-center gap-2 text-slate-400">
            <div className="h-7 w-7 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
            <p className="text-xs font-medium">Carregando mensagens...</p>
          </div>
        ) : messages.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.28, ease: EASE_EMPHASIZED }}
            className="my-auto flex flex-col items-center px-6 text-center"
          >
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
              <FlaticonIcon name="comment-medical" className="text-2xl" />
            </div>
            <h2 className="mt-4 text-sm font-extrabold text-slate-900">
              Nenhuma mensagem ainda.
            </h2>
            <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-500">
              Envie uma dúvida ou recado para a equipe da Clínica Espaço Saúde.
            </p>
          </motion.div>
        ) : (
          messages.map((msg) => {
            const isPatient = msg.sender === "patient";
            return (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24, ease: EASE_EMPHASIZED }}
                className={`flex flex-col ${
                  isPatient ? "items-end" : "items-start"
                }`}
              >
                <span className="mb-1 px-1 text-[11px] font-semibold text-slate-400">
                  {msg.senderName} • {msg.timestamp}
                </span>
                <div
                  className={`max-w-[85%] rounded-3xl px-4 py-3 text-sm leading-relaxed shadow-xs sm:max-w-lg ${
                    isPatient
                      ? "rounded-br-md bg-[#d7f5e8] text-slate-800"
                      : "rounded-bl-md bg-[#e3edff] text-slate-800"
                  }`}
                >
                  <p>{msg.text}</p>
                  {isPatient && (
                    <div className="mt-1 flex justify-end text-emerald-700">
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
      </div>

      <AnimatePresence>
        {errorMsg && (
          <motion.div
            key={`err-${shakeKey}`}
            animate={errorShake}
            exit={{ opacity: 0 }}
            className="flex items-center gap-2 border-t border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700"
          >
            <FlaticonIcon name="exclamation" className="text-xs" />
            <span>{errorMsg}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Composer */}
      <form
        onSubmit={(e) => void handleSend(e)}
        className="flex items-center gap-2.5 border-t border-slate-100 bg-white p-3.5"
      >
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          disabled={sending}
          placeholder="Escreva uma mensagem para a clínica ou profissional..."
          className="flex-1 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10 disabled:opacity-60"
        />
        <motion.button
          whileTap={{ scale: 0.94 }}
          type="submit"
          disabled={sending || !draft.trim()}
          aria-label="Enviar mensagem"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#3b71f7] text-white shadow-md shadow-blue-600/25 transition hover:bg-blue-700 disabled:opacity-50"
        >
          <FlaticonIcon name="paper-plane" className="text-base" />
        </motion.button>
      </form>
    </div>
  );
}
