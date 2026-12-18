"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { FlaticonIcon } from "@/components/FlaticonIcon";
import { CLINIC_MESSAGES, PREVIEW_PATIENT } from "@/lib/preview-data";
import type { ClinicMessage } from "@/lib/firebase/types";
import { EASE_EMPHASIZED } from "@/lib/motion";

export default function MensagensPage() {
  const [messages, setMessages] = useState<ClinicMessage[]>(CLINIC_MESSAGES);
  const [draft, setDraft] = useState("");

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed) return;

    const nextMsg: ClinicMessage = {
      id: `msg-${Date.now()}`,
      sender: "patient",
      senderName: PREVIEW_PATIENT.fullName,
      timestamp: "Agora",
      text: trimmed,
      read: false,
    };
    setMessages((prev) => [...prev, nextMsg]);
    setDraft("");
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
          <FlaticonIcon name="shield-check" className="text-xs text-emerald-600" />
          Canal protegido
        </span>
      </div>

      {/* Chat Bubbles */}
      <div className="flex-1 space-y-4 overflow-y-auto bg-[#fafcff] p-5">
        {messages.map((msg) => {
          const isPatient = msg.sender === "patient";
          return (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, ease: EASE_EMPHASIZED }}
              className={`flex flex-col ${isPatient ? "items-end" : "items-start"}`}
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
        })}
      </div>

      {/* Composer */}
      <form
        onSubmit={handleSend}
        className="flex items-center gap-2.5 border-t border-slate-100 bg-white p-3.5"
      >
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Escreva uma mensagem para a clínica ou profissional..."
          className="flex-1 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10"
        />
        <motion.button
          whileTap={{ scale: 0.94 }}
          type="submit"
          aria-label="Enviar mensagem"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#3b71f7] text-white shadow-md shadow-blue-600/25 transition hover:bg-blue-700"
        >
          <FlaticonIcon name="paper-plane" className="text-base" />
        </motion.button>
      </form>
    </div>
  );
}
