"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { useAuth } from "@/components/AuthProvider";
import { FlaticonIcon } from "@/components/FlaticonIcon";
import { usePatientData } from "@/components/PatientDataProvider";
import {
  CLINIC_PROCEDURES,
  DEFAULT_CLINIC_PROFESSIONAL,
  buildUpcomingAvailability,
  formatDateLabelPtBR,
} from "@/lib/clinic-catalog";
import { createPatientAppointment } from "@/lib/firebase/patient-service";
import type { Appointment, DayAvailability } from "@/lib/firebase/types";
import {
  EASE_EMPHASIZED,
  EASE_PRIMARY,
  TRANSITION_SPRING_PILL,
  errorShake,
  modalBackdrop,
  modalPanel,
} from "@/lib/motion";

export default function AgendarPage() {
  const { user, profile } = useAuth();
  const { appointments, addLocalAppointment } = usePatientData();

  const [selectedProcedureId, setSelectedProcedureId] = useState(
    CLINIC_PROCEDURES[0].id
  );
  const [notes, setNotes] = useState("");
  const [availability, setAvailability] = useState<DayAvailability[]>([]);
  const [selectedDayIndex, setSelectedDayIndex] = useState(0);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [confirmedAppointment, setConfirmedAppointment] =
    useState<Appointment | null>(null);

  const bookedSlots = useMemo(() => {
    const set = new Set<string>();
    for (const apt of appointments) {
      if (apt.status !== "cancelada" && apt.dateISO && apt.time) {
        set.add(`${apt.dateISO}|${apt.time}`);
      }
    }
    return set;
  }, [appointments]);

  useEffect(() => {
    const days = buildUpcomingAvailability(6, bookedSlots);
    setAvailability(days);

    setSelectedDayIndex((prevIndex) => {
      const safeIndex = prevIndex < days.length ? prevIndex : 0;
      const day = days[safeIndex];
      const hasAvailable =
        day?.morning.some((s) => s.available) ||
        day?.afternoon.some((s) => s.available);
      if (hasAvailable) return safeIndex;

      const firstOpenDay = days.findIndex(
        (d) =>
          d.morning.some((s) => s.available) ||
          d.afternoon.some((s) => s.available)
      );
      return firstOpenDay >= 0 ? firstOpenDay : 0;
    });
  }, [bookedSlots]);

  const currentDay = availability[selectedDayIndex] ?? null;

  useEffect(() => {
    if (!currentDay) {
      setSelectedTime(null);
      return;
    }

    setSelectedTime((prevTime) => {
      if (prevTime) {
        const stillOpen =
          currentDay.morning.some(
            (s) => s.time === prevTime && s.available
          ) ||
          currentDay.afternoon.some(
            (s) => s.time === prevTime && s.available
          );
        if (stillOpen) return prevTime;
      }

      return (
        currentDay.morning.find((s) => s.available)?.time ??
        currentDay.afternoon.find((s) => s.available)?.time ??
        null
      );
    });
  }, [currentDay]);

  const procedure =
    CLINIC_PROCEDURES.find((p) => p.id === selectedProcedureId) ??
    CLINIC_PROCEDURES[0];

  const handleSelectDay = (index: number) => {
    setSelectedDayIndex(index);
    setErrorMsg(null);
    const day = availability[index];
    if (!day) {
      setSelectedTime(null);
      return;
    }
    const firstAvailable =
      day.morning.find((s) => s.available)?.time ??
      day.afternoon.find((s) => s.available)?.time ??
      null;
    setSelectedTime(firstAvailable);
  };

  const handleConfirmBooking = async () => {
    if (!currentDay || !selectedTime) return;
    if (!user) {
      setErrorMsg("Faça login com sua conta para confirmar o agendamento.");
      setShakeKey((k) => k + 1);
      return;
    }

    setErrorMsg(null);
    setSubmitting(true);
    try {
      const created = await createPatientAppointment({
        patientId: user.uid,
        patientName: profile?.fullName || user.displayName || "Paciente",
        patientPhone: profile?.phone || "",
        professional: DEFAULT_CLINIC_PROFESSIONAL,
        procedure: procedure.name,
        category: procedure.category,
        dateISO: currentDay.dateISO,
        dateLabel: formatDateLabelPtBR(currentDay.dateISO),
        time: selectedTime,
        room: "Clínica Espaço Saúde",
        notes: notes.trim() || undefined,
      });

      addLocalAppointment(created);
      setConfirmedAppointment(created);
      setNotes("");
    } catch {
      setErrorMsg(
        "Não foi possível registrar seu agendamento agora. Tente novamente em instantes."
      );
      setShakeKey((k) => k + 1);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-600">
            Agendamento Online
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Escolha o melhor dia e horário
          </h1>
        </div>
        <span className="inline-flex items-center gap-1.5 self-start rounded-full bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700 sm:self-auto">
          <FlaticonIcon name="bell-ring" className="text-sm" />
          Solicitação enviada direto para a agenda da clínica
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Procedure & Attendance Info / Notes */}
        <div className="space-y-5 lg:col-span-5">
          <section className="rounded-[28px] border border-slate-200/80 bg-white p-5 shadow-sm">
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <FlaticonIcon name="syringe" className="text-base text-blue-600" />
              1. Tipo de atendimento
            </h2>
            <div className="mt-3 space-y-2.5">
              {CLINIC_PROCEDURES.map((proc) => {
                const active = proc.id === selectedProcedureId;
                return (
                  <button
                    key={proc.id}
                    type="button"
                    onClick={() => setSelectedProcedureId(proc.id)}
                    className={`w-full rounded-2xl border p-3.5 text-left transition ${
                      active
                        ? "border-blue-500 bg-blue-50/70 shadow-sm"
                        : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900">
                        {proc.name}
                      </span>
                      <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-slate-600 ring-1 ring-slate-200">
                        {proc.durationMinutes} min
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                      {proc.description}
                    </p>
                    {proc.recommendedReturnDays && (
                      <p className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-semibold text-blue-700">
                        <FlaticonIcon name="rotate-right" className="text-xs" />
                        Retorno sugerido em {proc.recommendedReturnDays} dias
                      </p>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="rounded-[28px] border border-slate-200/80 bg-white p-5 shadow-sm">
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <FlaticonIcon
                name="stethoscope"
                className="text-base text-blue-600"
              />
              2. Atendimento & Observações
            </h2>
            <div className="mt-3 flex items-center gap-3 rounded-2xl border border-blue-200 bg-blue-50/60 p-3.5">
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${DEFAULT_CLINIC_PROFESSIONAL.avatarBg} text-xs font-bold text-white shadow-sm`}
              >
                {DEFAULT_CLINIC_PROFESSIONAL.initials}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-slate-900">
                  {DEFAULT_CLINIC_PROFESSIONAL.name}
                </p>
                <p className="truncate text-[11px] text-slate-600">
                  {DEFAULT_CLINIC_PROFESSIONAL.specialty}
                </p>
                <p className="mt-0.5 text-[10px] text-slate-500">
                  A clínica confirmará o profissional e sala disponíveis.
                </p>
              </div>
            </div>

            <label className="mt-4 block">
              <span className="text-xs font-semibold text-slate-600">
                Motivo ou observação (opcional)
              </span>
              <textarea
                rows={3}
                maxLength={400}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ex: retorno de exames, sintomas recentes ou preferência de atendimento..."
                className="mt-1.5 w-full resize-none rounded-2xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10"
              />
            </label>
          </section>
        </div>

        {/* Right: Calendar Strip + Morning/Afternoon Slots */}
        <section className="flex flex-col justify-between rounded-[28px] border border-slate-200/80 bg-white p-6 shadow-sm lg:col-span-7">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-slate-400">
                  3. Data e horário
                </p>
                <h2 className="text-xl font-extrabold text-slate-900">
                  {currentDay?.monthLabel || "Carregando agenda..."}
                </h2>
              </div>
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-700">
                Próximos dias úteis
              </span>
            </div>

            {/* Ice-blue Weekly Date Strip */}
            <div className="mt-4 rounded-[24px] bg-[#dce8ff] p-3">
              {availability.length === 0 ? (
                <div className="grid grid-cols-6 gap-2">
                  {[0, 1, 2, 3, 4, 5].map((idx) => (
                    <div
                      key={idx}
                      className="h-[68px] animate-pulse rounded-2xl bg-white/60"
                    />
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-6 gap-2">
                  {availability.map((day, idx) => {
                    const active = idx === selectedDayIndex;
                    return (
                      <button
                        key={day.dateISO}
                        type="button"
                        onClick={() => handleSelectDay(idx)}
                        className={`relative flex flex-col items-center justify-center rounded-2xl py-3 transition-colors ${
                          active
                            ? "text-white"
                            : "text-slate-700 hover:bg-white/60"
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="calendar-day-pill"
                            transition={TRANSITION_SPRING_PILL}
                            className="absolute inset-0 rounded-2xl bg-[#3b71f7] shadow-md shadow-blue-600/30"
                          />
                        )}
                        <span className="relative z-10 text-[11px] font-medium opacity-85">
                          {day.weekdayShort}
                        </span>
                        <span className="relative z-10 mt-1 text-base font-extrabold">
                          {day.dayNumber}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Morning slots */}
            <div className="mt-6">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Manhã
              </h3>
              <div className="mt-3 grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                {(currentDay?.morning ?? []).map((slot) => {
                  const isSelected = selectedTime === slot.time;
                  return (
                    <motion.button
                      key={slot.time}
                      whileTap={slot.available ? { scale: 0.96 } : undefined}
                      type="button"
                      disabled={!slot.available}
                      onClick={() => setSelectedTime(slot.time)}
                      className={`rounded-2xl border py-2.5 text-xs font-bold transition ${
                        !slot.available
                          ? "cursor-not-allowed border-slate-100 bg-slate-50 text-slate-300 line-through"
                          : isSelected
                          ? "border-[#3b71f7] bg-[#3b71f7] text-white shadow-md shadow-blue-600/25"
                          : "border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50/50"
                      }`}
                    >
                      {slot.time}
                    </motion.button>
                  );
                })}
              </div>
            </div>

            {/* Afternoon slots */}
            <div className="mt-6">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Tarde
              </h3>
              {currentDay && currentDay.afternoon.length === 0 ? (
                <p className="mt-2 rounded-2xl bg-slate-50 p-3 text-xs text-slate-500">
                  Aos sábados a clínica atende apenas no período da manhã.
                </p>
              ) : (
                <div className="mt-3 grid grid-cols-3 gap-2.5 sm:grid-cols-4">
                  {(currentDay?.afternoon ?? []).map((slot) => {
                    const isSelected = selectedTime === slot.time;
                    return (
                      <motion.button
                        key={slot.time}
                        whileTap={slot.available ? { scale: 0.96 } : undefined}
                        type="button"
                        disabled={!slot.available}
                        onClick={() => setSelectedTime(slot.time)}
                        className={`rounded-2xl border py-2.5 text-xs font-bold transition ${
                          !slot.available
                            ? "cursor-not-allowed border-slate-100 bg-slate-50 text-slate-300 line-through"
                            : isSelected
                            ? "border-[#3b71f7] bg-[#3b71f7] text-white shadow-md shadow-blue-600/25"
                            : "border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:bg-blue-50/50"
                        }`}
                      >
                        {slot.time}
                      </motion.button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <AnimatePresence>
            {errorMsg && (
              <motion.div
                key={`err-${shakeKey}`}
                animate={errorShake}
                exit={{ opacity: 0 }}
                className="mt-5 flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700"
              >
                <FlaticonIcon name="exclamation" className="text-sm" />
                <span>{errorMsg}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Summary & Confirm Button */}
          <div className="mt-8 rounded-2xl border border-blue-100 bg-[#f5f8ff] p-4">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="text-xs">
                <p className="font-bold text-slate-900">{procedure.name}</p>
                <p className="mt-0.5 text-slate-600">
                  {DEFAULT_CLINIC_PROFESSIONAL.name}
                  {currentDay
                    ? ` • ${currentDay.weekdayShort}, ${currentDay.dayNumber} ${currentDay.monthLabel}`
                    : ""}
                  {selectedTime ? ` às ${selectedTime}` : ""}
                </p>
              </div>
              <motion.button
                whileTap={{ scale: 0.97 }}
                type="button"
                disabled={!selectedTime || !currentDay || submitting}
                onClick={() => void handleConfirmBooking()}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl bg-[#3b71f7] px-5 py-3 text-xs font-bold text-white shadow-lg shadow-blue-600/25 transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <FlaticonIcon name="calendar-check" className="text-sm" />
                <span>
                  {submitting ? "Salvando..." : "Confirmar Agendamento"}
                </span>
              </motion.button>
            </div>
          </div>
        </section>
      </div>

      {/* BOOKING CONFIRMED MODAL */}
      <AnimatePresence>
        {confirmedAppointment && (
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
              className="w-full max-w-md overflow-hidden rounded-[32px] bg-white shadow-2xl"
            >
              {/* Royal Blue Hero Header */}
              <div className="bg-gradient-to-br from-[#628df8] to-[#3b71f7] px-6 pb-12 pt-8 text-center text-white">
                <motion.div
                  initial={{ scale: 0.6, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.35, ease: EASE_EMPHASIZED }}
                  className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-white/20 backdrop-blur"
                >
                  <FlaticonIcon
                    name="check-circle"
                    className="text-4xl text-white"
                  />
                </motion.div>
                <h2 className="mt-4 text-2xl font-extrabold">
                  Solicitação Enviada!
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-blue-100">
                  Seu agendamento foi salvo no seu cronograma individual e já
                  está visível para confirmação da equipe da clínica.
                </p>
              </div>

              {/* Specialist & Date Card overlapping the blue block */}
              <div className="-mt-7 px-6 pb-6">
                <div className="rounded-3xl border border-slate-100 bg-white p-5 shadow-xl shadow-slate-900/5">
                  <div className="flex items-center gap-3.5">
                    <div
                      className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${DEFAULT_CLINIC_PROFESSIONAL.avatarBg} text-base font-bold text-white shadow-md`}
                    >
                      {DEFAULT_CLINIC_PROFESSIONAL.initials}
                    </div>
                    <div>
                      <p className="text-sm font-extrabold text-slate-900">
                        {confirmedAppointment.professional.name}
                      </p>
                      <p className="text-xs font-medium text-blue-600">
                        {confirmedAppointment.professional.specialty}
                      </p>
                      <p className="mt-1 text-[11px] leading-snug text-slate-500">
                        {confirmedAppointment.professional.bio}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center gap-3 rounded-2xl bg-[#f5f8ff] p-3.5">
                    <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-[#dce8ff] text-blue-800">
                      <span className="text-[10px] font-bold uppercase">
                        {confirmedAppointment.dateLabel.slice(0, 3)}
                      </span>
                      <span className="text-base font-extrabold leading-none">
                        {confirmedAppointment.dateISO.slice(8, 10)}
                      </span>
                    </div>
                    <div className="text-xs">
                      <p className="font-bold text-slate-900">
                        {confirmedAppointment.procedure}
                      </p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-slate-600">
                        <FlaticonIcon
                          name="clock"
                          className="text-xs text-blue-600"
                        />
                        {confirmedAppointment.dateLabel} •{" "}
                        {confirmedAppointment.time}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 flex flex-col gap-2">
                    <motion.button
                      whileTap={{ scale: 0.98 }}
                      transition={{ duration: 0.12, ease: EASE_PRIMARY }}
                      type="button"
                      onClick={() => setConfirmedAppointment(null)}
                      className="w-full rounded-2xl bg-[#3b71f7] py-3 text-sm font-bold text-white shadow-md shadow-blue-600/25 transition hover:bg-blue-700"
                    >
                      Concluir
                    </motion.button>
                    <Link
                      href="/paciente/cronograma"
                      className="w-full rounded-2xl py-2.5 text-center text-xs font-bold text-blue-700 transition hover:bg-blue-50"
                    >
                      Ver no meu Cronograma Individual
                    </Link>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
