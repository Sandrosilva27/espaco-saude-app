"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { FlaticonIcon } from "@/components/FlaticonIcon";
import { calculateProfileCompletion } from "@/lib/clinic-catalog";
import type {
  Appointment,
  AppointmentStatus,
  PatientProfile,
} from "@/lib/firebase/types";
import { onlyDigits } from "@/lib/validators";
import {
  EASE_PRIMARY,
  errorShake,
  modalBackdrop,
  modalPanel,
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

interface AdminPatientChartModalProps {
  patient: PatientProfile | null;
  appointments: Appointment[];
  onClose: () => void;
  onPatientUpdated: (updated: PatientProfile) => void;
  onConfirmAppointment?: (appointmentId: string) => void;
  onOpenReturnModal?: (appointment: Appointment) => void;
  onOpenMessages?: (patientId: string) => void;
  busyAppointmentId?: string | null;
}

function formatBirthDateWithAge(birthDate?: string): string {
  if (!birthDate || !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
    return "Não informada";
  }
  const [year, month, day] = birthDate.split("-");
  const birth = new Date(Number(year), Number(month) - 1, Number(day));
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age -= 1;
  }
  const formatted = `${day}/${month}/${year}`;
  return age >= 0 && age < 130 ? `${formatted} (${age} anos)` : formatted;
}

function formatDateTimePtBR(iso?: string): string {
  if (!iso) return "Não registrado";
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return "Não registrado";
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(parsed);
}

export function AdminPatientChartModal({
  patient,
  appointments,
  onClose,
  onPatientUpdated,
  onConfirmAppointment,
  onOpenReturnModal,
  onOpenMessages,
  busyAppointmentId,
}: AdminPatientChartModalProps) {
  const [notesDraft, setNotesDraft] = useState("");
  const [savingNotes, setSavingNotes] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [shakeKey, setShakeKey] = useState(0);

  useEffect(() => {
    setNotesDraft(patient?.notes ?? "");
    setFeedback(null);
  }, [patient?.id, patient?.notes]);

  useEffect(() => {
    if (!patient) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [patient, onClose]);

  const patientAppointments = useMemo(() => {
    if (!patient) return [];
    return appointments
      .filter((apt) => apt.patientId === patient.id)
      .sort((a, b) =>
        `${b.dateISO || ""} ${b.time || ""}`.localeCompare(
          `${a.dateISO || ""} ${a.time || ""}`
        )
      );
  }, [appointments, patient]);

  const completionPct = useMemo(
    () => calculateProfileCompletion(patient),
    [patient]
  );

  const handleSaveNotes = async () => {
    if (!patient || savingNotes) return;
    setSavingNotes(true);
    setFeedback(null);

    try {
      const res = await fetch(
        `/api/admin/patients/${encodeURIComponent(patient.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ notes: notesDraft }),
        }
      );

      const payload = (await res.json().catch(() => ({}))) as {
        patient?: PatientProfile;
        error?: string;
      };

      if (!res.ok || !payload.patient) {
        setFeedback({
          type: "err",
          text: payload.error || "Não foi possível salvar as anotações agora.",
        });
        setShakeKey((k) => k + 1);
        return;
      }

      onPatientUpdated(payload.patient);
      setFeedback({ type: "ok", text: "Anotações salvas na ficha." });
    } catch {
      setFeedback({
        type: "err",
        text: "Sem conexão no momento. Tente novamente.",
      });
      setShakeKey((k) => k + 1);
    } finally {
      setSavingNotes(false);
    }
  };

  const phoneDigits = patient ? onlyDigits(patient.phone || "") : "";
  const whatsappHref =
    phoneDigits.length >= 10
      ? `https://wa.me/${phoneDigits.startsWith("55") ? phoneDigits : `55${phoneDigits}`}`
      : null;
  const telHref = phoneDigits.length >= 10 ? `tel:+55${phoneDigits}` : null;
  const mailHref = patient?.email ? `mailto:${patient.email}` : null;
  const hasAllergies = Boolean(patient?.allergies && patient.allergies.trim());

  return (
    <AnimatePresence>
      {patient && (
        <motion.div
          variants={modalBackdrop}
          initial="hidden"
          animate="visible"
          exit="exit"
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-3 backdrop-blur-sm sm:p-5"
        >
          <motion.div
            variants={modalPanel}
            initial="hidden"
            animate="visible"
            exit="exit"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={`Ficha clínica de ${patient.fullName}`}
            className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-[30px] bg-white shadow-2xl"
          >
            {/* Header */}
            <div className="bg-gradient-to-br from-[#0b1324] via-[#132242] to-[#1e3a8a] px-6 py-5 text-white">
              <div className="flex items-start justify-between gap-4">
                <div className="flex min-w-0 items-center gap-4">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-lg font-extrabold text-white ring-1 ring-white/25 backdrop-blur">
                    {patient.avatarInitials || "ES"}
                  </div>
                  <div className="min-w-0">
                    <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-sky-200">
                      Ficha do Paciente
                    </span>
                    <h2 className="mt-1 truncate text-lg font-extrabold sm:text-xl">
                      {patient.fullName}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-300">
                      {patient.cpf ? `CPF ${patient.cpf}` : "CPF não informado"}
                      {" • "}
                      {formatBirthDateWithAge(patient.birthDate)}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Fechar ficha do paciente"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
                >
                  <FlaticonIcon name="cross-small" className="text-base" />
                </button>
              </div>

              <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                {/* Completion bar */}
                <div className="w-full sm:max-w-xs">
                  <div className="flex items-center justify-between text-[11px] font-semibold">
                    <span className="text-slate-300">Completude da ficha</span>
                    <span className="text-sky-300">{completionPct}%</span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/15">
                    <motion.div
                      initial={false}
                      animate={{ width: `${completionPct}%` }}
                      transition={{ duration: 0.35, ease: EASE_PRIMARY }}
                      className="h-full rounded-full bg-gradient-to-r from-sky-400 to-emerald-400"
                    />
                  </div>
                </div>

                {/* Quick Contact Actions */}
                <div className="flex flex-wrap items-center gap-2">
                  {onOpenMessages && (
                    <button
                      type="button"
                      onClick={() => onOpenMessages(patient.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-blue-500/25 px-3 py-1.5 text-xs font-bold text-sky-100 ring-1 ring-sky-400/40 transition hover:bg-blue-500/40"
                    >
                      <FlaticonIcon name="comment-medical" className="text-xs" />
                      <span>Mensagem no App</span>
                    </button>
                  )}
                  {whatsappHref && (
                    <a
                      href={whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500/20 px-3 py-1.5 text-xs font-bold text-emerald-200 ring-1 ring-emerald-400/30 transition hover:bg-emerald-500/30"
                    >
                      <FlaticonIcon name="comment-medical" className="text-xs" />
                      <span>WhatsApp</span>
                    </a>
                  )}
                  {telHref && (
                    <a
                      href={telHref}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-bold text-white ring-1 ring-white/20 transition hover:bg-white/20"
                    >
                      <FlaticonIcon name="phone-call" className="text-xs" />
                      <span>Ligar</span>
                    </a>
                  )}
                  {mailHref && (
                    <a
                      href={mailHref}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-bold text-white ring-1 ring-white/20 transition hover:bg-white/20"
                    >
                      <FlaticonIcon name="envelope" className="text-xs" />
                      <span>E-mail</span>
                    </a>
                  )}
                </div>
              </div>
            </div>

            {/* Scrollable Content */}
            <div className="flex-1 space-y-5 overflow-y-auto bg-[#f5f8ff] p-5 sm:p-6">
              {/* Allergy Alert Banner */}
              <div
                className={`flex items-start gap-3 rounded-2xl border p-4 text-xs ${
                  hasAllergies
                    ? "border-rose-200 bg-rose-50 text-rose-800"
                    : "border-slate-200/80 bg-white text-slate-600"
                }`}
              >
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    hasAllergies
                      ? "bg-rose-100 text-rose-600"
                      : "bg-slate-100 text-slate-400"
                  }`}
                >
                  <FlaticonIcon
                    name={hasAllergies ? "exclamation" : "shield-check"}
                    className="text-base"
                  />
                </div>
                <div>
                  <p className="font-bold">
                    {hasAllergies
                      ? "Alergias / Intolerâncias Informadas"
                      : "Alergias / Intolerâncias"}
                  </p>
                  <p className="mt-0.5 leading-relaxed">
                    {hasAllergies
                      ? patient.allergies
                      : "Nenhuma alergia informada"}
                  </p>
                </div>
              </div>

              {/* Dados Cadastrais + Ficha Clínica */}
              <div className="grid gap-4 md:grid-cols-2">
                <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                  <h3 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    <FlaticonIcon name="user" className="text-sm text-blue-600" />
                    Dados Cadastrais
                  </h3>
                  <dl className="mt-3 space-y-2.5 text-xs">
                    <div>
                      <dt className="text-[11px] font-medium text-slate-400">
                        CPF
                      </dt>
                      <dd className="font-semibold text-slate-900">
                        {patient.cpf || "Não informado"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-medium text-slate-400">
                        E-mail
                      </dt>
                      <dd className="break-all font-semibold text-slate-900">
                        {patient.email || "Não informado"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-medium text-slate-400">
                        Telefone / WhatsApp
                      </dt>
                      <dd className="font-semibold text-slate-900">
                        {patient.phone || "Não informado"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-medium text-slate-400">
                        Nascimento
                      </dt>
                      <dd className="font-semibold text-slate-900">
                        {formatBirthDateWithAge(patient.birthDate)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-medium text-slate-400">
                        Endereço residencial
                      </dt>
                      <dd className="font-semibold text-slate-900">
                        {patient.address || "Não informado"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-medium text-slate-400">
                        Cadastrado em
                      </dt>
                      <dd className="font-semibold text-slate-900">
                        {formatDateTimePtBR(patient.createdAt)}
                      </dd>
                    </div>
                  </dl>
                </section>

                <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                  <h3 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    <FlaticonIcon name="pulse" className="text-sm text-rose-500" />
                    Ficha Clínica
                  </h3>
                  <dl className="mt-3 space-y-2.5 text-xs">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <dt className="text-[11px] font-medium text-slate-400">
                          Tipo sanguíneo
                        </dt>
                        <dd className="mt-0.5 inline-flex rounded-full bg-rose-50 px-2.5 py-0.5 font-bold text-rose-700">
                          {patient.bloodType || "Não informado"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[11px] font-medium text-slate-400">
                          Convênio
                        </dt>
                        <dd className="mt-0.5 font-semibold text-slate-900">
                          {patient.healthPlan || "Não informado"}
                        </dd>
                      </div>
                    </div>
                    <div>
                      <dt className="text-[11px] font-medium text-slate-400">
                        Medicamentos em uso
                      </dt>
                      <dd className="font-semibold text-slate-900">
                        {patient.medications || "Nenhum informado"}
                      </dd>
                    </div>
                    <div className="border-t border-slate-100 pt-2.5">
                      <dt className="text-[11px] font-medium text-slate-400">
                        Contato de emergência
                      </dt>
                      <dd className="font-semibold text-slate-900">
                        {patient.emergencyContactName || "Não informado"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[11px] font-medium text-slate-400">
                        Telefone de emergência
                      </dt>
                      <dd className="font-semibold text-slate-900">
                        {patient.emergencyContactPhone || "Não informado"}
                      </dd>
                    </div>
                  </dl>
                </section>
              </div>

              {/* Anotações da Clínica */}
              <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    <FlaticonIcon name="edit" className="text-sm text-blue-600" />
                    Anotações da Clínica
                  </h3>
                  <span className="text-[11px] text-slate-400">
                    {notesDraft.length}/2000
                  </span>
                </div>
                <textarea
                  rows={3}
                  maxLength={2000}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="Registre observações clínicas, orientações internas ou preferências do paciente..."
                  className="mt-3 w-full resize-y rounded-2xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs leading-relaxed text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10"
                />
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <AnimatePresence mode="wait">
                    {feedback && (
                      <motion.span
                        key={
                          feedback.type === "err"
                            ? `err-${shakeKey}`
                            : feedback.text
                        }
                        initial={{ opacity: 0, x: -6 }}
                        animate={
                          feedback.type === "err"
                            ? { opacity: 1, ...errorShake }
                            : { opacity: 1, x: 0 }
                        }
                        exit={{ opacity: 0 }}
                        className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                          feedback.type === "err"
                            ? "text-rose-600"
                            : "text-emerald-600"
                        }`}
                      >
                        <FlaticonIcon
                          name={
                            feedback.type === "err"
                              ? "exclamation"
                              : "check-circle"
                          }
                          className="text-sm"
                        />
                        {feedback.text}
                      </motion.span>
                    )}
                  </AnimatePresence>

                  <button
                    type="button"
                    disabled={savingNotes}
                    onClick={() => void handleSaveNotes()}
                    className="ml-auto inline-flex items-center gap-1.5 rounded-xl bg-[#3b71f7] px-4 py-2 text-xs font-bold text-white shadow-sm shadow-blue-600/20 transition hover:bg-blue-700 disabled:opacity-60"
                  >
                    <FlaticonIcon name="disk" className="text-xs" />
                    <span>{savingNotes ? "Salvando..." : "Salvar Anotações"}</span>
                  </button>
                </div>
              </section>

              {/* Histórico de Atendimentos */}
              <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-500">
                    <FlaticonIcon
                      name="calendar-clock"
                      className="text-sm text-blue-600"
                    />
                    Histórico de Atendimentos ({patientAppointments.length})
                  </h3>
                </div>

                {patientAppointments.length === 0 ? (
                  <p className="mt-3 rounded-xl bg-slate-50 px-4 py-6 text-center text-xs text-slate-500">
                    Nenhum atendimento registrado para este paciente.
                  </p>
                ) : (
                  <div className="mt-3 space-y-2.5">
                    {patientAppointments.map((apt) => {
                      const badge =
                        STATUS_BADGES[apt.status] ?? STATUS_BADGES.aguardando;
                      const isBusy = busyAppointmentId === apt.id;
                      return (
                        <div
                          key={apt.id}
                          className="rounded-xl border border-slate-200/80 bg-[#fafcff] p-3.5 text-xs"
                        >
                          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-bold text-slate-900">
                                  {apt.procedure}
                                </span>
                                <span
                                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ring-1 ${badge.cls}`}
                                >
                                  {badge.label}
                                </span>
                              </div>
                              <p className="mt-1 text-[11px] text-slate-500">
                                {apt.dateLabel} às {apt.time}
                                {apt.room ? ` • ${apt.room}` : ""}
                              </p>
                              {apt.notes && (
                                <p className="mt-1.5 rounded-lg bg-white px-2.5 py-1.5 text-[11px] text-slate-600 ring-1 ring-slate-100">
                                  {apt.notes}
                                </p>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                              {onConfirmAppointment &&
                                (apt.status === "aguardando" ||
                                  apt.status === "retorno_pendente") && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => onConfirmAppointment(apt.id)}
                                    className="rounded-lg bg-blue-600 px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-blue-700 disabled:opacity-60"
                                  >
                                    {isBusy ? "Salvando..." : "Confirmar"}
                                  </button>
                                )}
                              {onOpenReturnModal &&
                                apt.status !== "realizada" && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => onOpenReturnModal(apt)}
                                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-60"
                                  >
                                    <FlaticonIcon
                                      name="rotate-right"
                                      className="text-[11px]"
                                    />
                                    <span>Concluir & Retorno</span>
                                  </button>
                                )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Consentimento LGPD */}
              <section className="rounded-2xl border border-emerald-200/70 bg-emerald-50/50 p-4 text-xs text-emerald-950">
                <h3 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-emerald-800">
                  <FlaticonIcon
                    name="shield-check"
                    className="text-sm text-emerald-600"
                  />
                  Consentimento LGPD
                </h3>
                <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                  <p className="flex items-center gap-1.5">
                    <FlaticonIcon
                      name={
                        patient.lgpdConsent.acceptedTerms
                          ? "check-circle"
                          : "exclamation"
                      }
                      className="text-sm text-emerald-600"
                    />
                    <span>
                      Termos de uso:{" "}
                      <strong>
                        {patient.lgpdConsent.acceptedTerms
                          ? "Aceito"
                          : "Pendente"}
                      </strong>
                    </span>
                  </p>
                  <p className="flex items-center gap-1.5">
                    <FlaticonIcon
                      name={
                        patient.lgpdConsent.acceptedHealthDataProcessing
                          ? "check-circle"
                          : "exclamation"
                      }
                      className="text-sm text-emerald-600"
                    />
                    <span>
                      Dados de saúde:{" "}
                      <strong>
                        {patient.lgpdConsent.acceptedHealthDataProcessing
                          ? "Autorizado"
                          : "Pendente"}
                      </strong>
                    </span>
                  </p>
                  <p className="text-[11px] text-emerald-900/80">
                    Versão da política:{" "}
                    <strong>{patient.lgpdConsent.policyVersion}</strong>
                  </p>
                  <p className="text-[11px] text-emerald-900/80">
                    Registrado em:{" "}
                    <strong>
                      {formatDateTimePtBR(patient.lgpdConsent.consentedAt)}
                    </strong>
                  </p>
                </div>
              </section>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
