"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { FlaticonIcon } from "@/components/FlaticonIcon";
import { PREVIEW_APPOINTMENTS } from "@/lib/preview-data";
import type { AppointmentStatus } from "@/lib/firebase/types";
import {
  TRANSITION_SPRING_PILL,
  cardEntrance,
  staggerContainer,
} from "@/lib/motion";

const FILTERS: { id: "todos" | AppointmentStatus; label: string }[] = [
  { id: "todos", label: "Todos" },
  { id: "confirmada", label: "Confirmadas" },
  { id: "retorno_pendente", label: "Retornos" },
  { id: "realizada", label: "Realizadas" },
];

const STATUS_META: Record<
  AppointmentStatus,
  { label: string; badge: string; dot: string }
> = {
  confirmada: {
    label: "Confirmada",
    badge: "bg-blue-50 text-blue-700 ring-blue-200",
    dot: "bg-blue-600",
  },
  aguardando: {
    label: "Aguardando",
    badge: "bg-sky-50 text-sky-700 ring-sky-200",
    dot: "bg-sky-500",
  },
  retorno_pendente: {
    label: "Retorno Programado",
    badge: "bg-amber-50 text-amber-800 ring-amber-200",
    dot: "bg-amber-500",
  },
  realizada: {
    label: "Realizada",
    badge: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    dot: "bg-emerald-500",
  },
  cancelada: {
    label: "Cancelada",
    badge: "bg-rose-50 text-rose-700 ring-rose-200",
    dot: "bg-rose-500",
  },
};

export default function CronogramaPage() {
  const [filter, setFilter] = useState<"todos" | AppointmentStatus>("todos");
  const [appointments, setAppointments] = useState(PREVIEW_APPOINTMENTS);

  const visibleList =
    filter === "todos"
      ? appointments
      : appointments.filter((a) => a.status === filter);

  const confirmReturn = (id: string) => {
    setAppointments((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, status: "confirmada", reminderScheduled: true } : item
      )
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
            Cronograma Individual
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Suas marcações e retornos
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Linha do tempo visual com todas as consultas realizadas, confirmadas e retornos futuros.
          </p>
        </div>

        <Link
          href="/paciente/agendar"
          className="inline-flex items-center justify-center gap-2 self-start rounded-2xl bg-[#3b71f7] px-4 py-2.5 text-xs font-bold text-white shadow-md shadow-blue-600/25 transition hover:bg-blue-700 sm:self-auto"
        >
          <FlaticonIcon name="calendar-plus" className="text-sm" />
          <span>Agendar novo horário</span>
        </Link>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {FILTERS.map((f) => {
          const active = filter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`relative rounded-full px-4 py-2 text-xs font-bold transition-colors ${
                active
                  ? "text-white"
                  : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="timeline-filter-pill"
                  transition={TRANSITION_SPRING_PILL}
                  className="absolute inset-0 -z-10 rounded-full bg-[#3b71f7] shadow-sm shadow-blue-600/30"
                />
              )}
              {f.label}
            </button>
          );
        })}
      </div>

      {/* Visual Timeline */}
      <motion.div
        variants={staggerContainer}
        initial="hidden"
        animate="visible"
        className="relative space-y-5 pl-6 before:absolute before:bottom-4 before:left-[11px] before:top-4 before:w-0.5 before:bg-gradient-to-b before:from-blue-400 before:via-sky-200 before:to-emerald-200"
      >
        {visibleList.map((apt) => {
          const meta = STATUS_META[apt.status];
          return (
            <motion.article
              key={apt.id}
              variants={cardEntrance}
              className="relative rounded-[26px] border border-slate-200/80 bg-white p-5 shadow-sm transition hover:shadow-md"
            >
              {/* Timeline dot */}
              <span className="absolute -left-[25px] top-6 flex h-5 w-5 items-center justify-center rounded-full bg-white ring-4 ring-[#f5f8ff]">
                <span className={`h-2.5 w-2.5 rounded-full ${meta.dot}`} />
              </span>

              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold ring-1 ${meta.badge}`}
                    >
                      {meta.label}
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                      <FlaticonIcon name="calendar-check" className="text-xs text-blue-500" />
                      {apt.dateLabel} às {apt.time}
                    </span>
                  </div>

                  <h2 className="mt-2 text-base font-extrabold text-slate-900">
                    {apt.procedure}
                  </h2>
                  <p className="mt-0.5 text-xs font-medium text-slate-600">
                    {apt.professional.name} • {apt.professional.specialty}
                  </p>
                </div>

                {apt.status === "retorno_pendente" && (
                  <motion.button
                    whileTap={{ scale: 0.96 }}
                    type="button"
                    onClick={() => confirmReturn(apt.id)}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-2xl bg-amber-500 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-amber-600"
                  >
                    <FlaticonIcon name="check-circle" className="text-sm" />
                    Confirmar Retorno
                  </motion.button>
                )}
              </div>

              {apt.notes && (
                <p className="mt-3 rounded-2xl bg-[#f5f8ff] p-3 text-xs leading-relaxed text-slate-600">
                  {apt.notes}
                </p>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <FlaticonIcon name="marker" className="text-xs text-slate-400" />
                  {apt.room}
                </span>

                {apt.returnDueDate && (
                  <span className="inline-flex items-center gap-1.5 font-semibold text-blue-700">
                    <FlaticonIcon name="rotate-right" className="text-xs" />
                    Próximo retorno previsto: {apt.returnDueDate.split("-").reverse().join("/")}
                  </span>
                )}

                {apt.reminderScheduled && (
                  <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                    <FlaticonIcon name="bell-ring" className="text-xs" />
                    Lembrete automático ativo (você + clínica)
                  </span>
                )}

                {!apt.reminderScheduled && apt.status === "realizada" && (
                  <span className="inline-flex items-center gap-1.5 text-slate-400">
                    <FlaticonIcon name="clock" className="text-xs" />
                    Atendimento concluído
                  </span>
                )}
              </div>
            </motion.article>
          );
        })}
      </motion.div>
    </div>
  );
}
