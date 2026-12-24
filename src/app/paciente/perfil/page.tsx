"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { useAuth } from "@/components/AuthProvider";
import { FlaticonIcon } from "@/components/FlaticonIcon";
import { usePatientData } from "@/components/PatientDataProvider";
import { calculateProfileCompletion } from "@/lib/clinic-catalog";
import { savePatientProfile } from "@/lib/firebase/patient-service";
import type { PatientProfile } from "@/lib/firebase/types";
import { formatCPF, formatPhoneBR } from "@/lib/validators";
import { EASE_PRIMARY, errorShake } from "@/lib/motion";

function createEmptyProfile(uid = "", email = ""): PatientProfile {
  return {
    id: uid,
    role: "patient",
    fullName: "",
    cpf: "",
    email,
    phone: "",
    birthDate: "",
    avatarInitials: "ES",
    bloodType: "",
    allergies: "",
    medications: "",
    healthPlan: "",
    emergencyContactName: "",
    emergencyContactPhone: "",
    address: "",
    notes: "",
    lgpdConsent: {
      acceptedTerms: true,
      acceptedHealthDataProcessing: true,
      acceptedPushNotifications: false,
      consentedAt: new Date().toISOString(),
      policyVersion: "2026.1",
    },
  };
}

export default function PerfilPage() {
  const { user, profile, refreshSession } = useAuth();
  const { appointments } = usePatientData();

  const [formProfile, setFormProfile] = useState<PatientProfile>(() =>
    profile ? { ...createEmptyProfile(profile.id, profile.email), ...profile } : createEmptyProfile()
  );
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );
  const [shakeKey, setShakeKey] = useState(0);

  useEffect(() => {
    if (profile) {
      setFormProfile({
        ...createEmptyProfile(profile.id, profile.email),
        ...profile,
      });
    } else if (user) {
      setFormProfile(createEmptyProfile(user.uid, user.email ?? ""));
    }
  }, [profile, user]);

  const showToast = (text: string, type: "ok" | "err" = "ok") => {
    setToast({ type, text });
    if (type === "err") setShakeKey((k) => k + 1);
    setTimeout(() => {
      setToast((current) => (current?.text === text ? null : current));
    }, 3500);
  };

  const completionPct = useMemo(
    () => calculateProfileCompletion(formProfile),
    [formProfile]
  );

  const initials = useMemo(() => {
    const source = (formProfile.fullName || user?.displayName || "").trim();
    if (!source) return "ES";
    const parts = source.split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }, [formProfile.fullName, user?.displayName]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      showToast("Faça login para salvar sua ficha clínica.", "err");
      return;
    }

    setSaving(true);
    try {
      await savePatientProfile(user.uid, {
        ...formProfile,
        id: user.uid,
        avatarInitials: initials,
      });
      await refreshSession();
      showToast("Ficha clínica salva com sucesso!");
    } catch {
      showToast(
        "Não foi possível salvar sua ficha agora. Tente novamente.",
        "err"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadData = () => {
    const exportPayload = {
      exportedAt: new Date().toISOString(),
      source: "Clínica Espaço Saúde — Portabilidade LGPD (Art. 18)",
      profile: formProfile,
      appointments,
    };

    const blob = new Blob([JSON.stringify(exportPayload, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "meus-dados-espacosaude.json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast("Cópia dos seus dados baixada em JSON.");
  };

  return (
    <div className="space-y-6">
      {/* Header + Live Ficha Completion Progress */}
      <section className="rounded-[28px] border border-slate-200/80 bg-white p-6 shadow-sm">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-[#3b71f7] to-sky-500 text-xl font-extrabold text-white shadow-lg shadow-blue-600/25">
              {initials}
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-slate-900">
                {formProfile.fullName || user?.displayName || "Seu Perfil"}
              </h1>
              <p className="text-xs text-slate-500">
                {formProfile.cpf ? `CPF ${formProfile.cpf} • ` : ""}
                {formProfile.email || user?.email || ""}
              </p>
            </div>
          </div>

          <div className="w-full sm:w-64">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-slate-600">Completude da Ficha</span>
              <span className="text-blue-600">{completionPct}%</span>
            </div>
            <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-blue-100">
              <motion.div
                initial={false}
                animate={{ width: `${completionPct}%` }}
                transition={{ duration: 0.4, ease: EASE_PRIMARY }}
                className="h-full rounded-full bg-gradient-to-r from-blue-600 to-sky-400"
              />
            </div>
            <p className="mt-1 text-[11px] text-slate-400">
              Complete os dados clínicos abaixo para agilizar seus atendimentos.
            </p>
          </div>
        </div>
      </section>

      <form
        onSubmit={(e) => void handleSave(e)}
        className="grid gap-6 lg:grid-cols-12"
      >
        {/* Left: Basic + Clinical Ficha */}
        <div className="space-y-6 lg:col-span-8">
          <section className="rounded-[28px] border border-slate-200/80 bg-white p-6 shadow-sm">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
              <FlaticonIcon name="user" className="text-base text-blue-600" />
              Dados Cadastrais (Cadastro Inicial)
            </h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <span className="text-xs font-semibold text-slate-600">
                  Nome completo
                </span>
                <input
                  type="text"
                  value={formProfile.fullName}
                  onChange={(e) =>
                    setFormProfile({ ...formProfile, fullName: e.target.value })
                  }
                  placeholder="Seu nome completo"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:bg-white"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-600">CPF</span>
                <input
                  type="text"
                  value={formProfile.cpf}
                  onChange={(e) =>
                    setFormProfile({
                      ...formProfile,
                      cpf: formatCPF(e.target.value),
                    })
                  }
                  placeholder="000.000.000-00"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:bg-white"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-600">
                  Data de nascimento
                </span>
                <input
                  type="date"
                  value={formProfile.birthDate}
                  onChange={(e) =>
                    setFormProfile({
                      ...formProfile,
                      birthDate: e.target.value,
                    })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:bg-white"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-600">
                  E-mail
                </span>
                <input
                  type="email"
                  value={formProfile.email}
                  onChange={(e) =>
                    setFormProfile({ ...formProfile, email: e.target.value })
                  }
                  placeholder="seu@email.com"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:bg-white"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-600">
                  Telefone / WhatsApp
                </span>
                <input
                  type="tel"
                  value={formProfile.phone}
                  onChange={(e) =>
                    setFormProfile({
                      ...formProfile,
                      phone: formatPhoneBR(e.target.value),
                    })
                  }
                  placeholder="(00) 00000-0000"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:bg-white"
                />
              </label>
            </div>
          </section>

          <section className="rounded-[28px] border border-slate-200/80 bg-white p-6 shadow-sm">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
              <FlaticonIcon name="pulse" className="text-base text-rose-500" />
              Completar Ficha Clínica (Opcional, recomendado)
            </h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs font-semibold text-slate-600">
                  Tipo sanguíneo
                </span>
                <select
                  value={formProfile.bloodType ?? ""}
                  onChange={(e) =>
                    setFormProfile({
                      ...formProfile,
                      bloodType: e.target.value,
                    })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:bg-white"
                >
                  <option value="">Selecionar</option>
                  {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map(
                    (bt) => (
                      <option key={bt} value={bt}>
                        {bt}
                      </option>
                    )
                  )}
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-600">
                  Convênio / Atendimento
                </span>
                <input
                  type="text"
                  value={formProfile.healthPlan ?? ""}
                  onChange={(e) =>
                    setFormProfile({
                      ...formProfile,
                      healthPlan: e.target.value,
                    })
                  }
                  placeholder="Ex: Particular, Unimed, Bradesco..."
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:bg-white"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-600">
                  Alergias ou Intolerâncias
                </span>
                <input
                  type="text"
                  value={formProfile.allergies ?? ""}
                  onChange={(e) =>
                    setFormProfile({
                      ...formProfile,
                      allergies: e.target.value,
                    })
                  }
                  placeholder="Ex: Dipirona, glúten, látex..."
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:bg-white"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-600">
                  Medicamentos em uso
                </span>
                <input
                  type="text"
                  value={formProfile.medications ?? ""}
                  onChange={(e) =>
                    setFormProfile({
                      ...formProfile,
                      medications: e.target.value,
                    })
                  }
                  placeholder="Ex: Uso contínuo, suplementos..."
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:bg-white"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-600">
                  Contato de emergência
                </span>
                <input
                  type="text"
                  value={formProfile.emergencyContactName ?? ""}
                  onChange={(e) =>
                    setFormProfile({
                      ...formProfile,
                      emergencyContactName: e.target.value,
                    })
                  }
                  placeholder="Nome de familiar ou responsável"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:bg-white"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-600">
                  Telefone de emergência
                </span>
                <input
                  type="tel"
                  value={formProfile.emergencyContactPhone ?? ""}
                  onChange={(e) =>
                    setFormProfile({
                      ...formProfile,
                      emergencyContactPhone: formatPhoneBR(e.target.value),
                    })
                  }
                  placeholder="(00) 00000-0000"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:bg-white"
                />
              </label>

              <label className="block sm:col-span-2">
                <span className="text-xs font-semibold text-slate-600">
                  Endereço residencial
                </span>
                <input
                  type="text"
                  value={formProfile.address ?? ""}
                  onChange={(e) =>
                    setFormProfile({ ...formProfile, address: e.target.value })
                  }
                  placeholder="Rua, número, bairro, cidade - UF"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:bg-white"
                />
              </label>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
              <AnimatePresence mode="wait">
                {toast && (
                  <motion.span
                    key={toast.type === "err" ? `err-${shakeKey}` : toast.text}
                    initial={{ opacity: 0, x: -8 }}
                    animate={
                      toast.type === "err"
                        ? { opacity: 1, ...errorShake }
                        : { opacity: 1, x: 0 }
                    }
                    exit={{ opacity: 0 }}
                    className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                      toast.type === "err"
                        ? "text-rose-600"
                        : "text-emerald-600"
                    }`}
                  >
                    <FlaticonIcon
                      name={
                        toast.type === "err" ? "exclamation" : "check-circle"
                      }
                      className="text-sm"
                    />
                    {toast.text}
                  </motion.span>
                )}
              </AnimatePresence>

              <motion.button
                whileTap={{ scale: 0.97 }}
                type="submit"
                disabled={saving}
                className="ml-auto inline-flex items-center gap-2 rounded-2xl bg-[#3b71f7] px-5 py-3 text-xs font-bold text-white shadow-md shadow-blue-600/25 transition hover:bg-blue-700 disabled:opacity-60"
              >
                <FlaticonIcon name="disk" className="text-sm" />
                <span>{saving ? "Salvando..." : "Salvar Ficha"}</span>
              </motion.button>
            </div>
          </section>
        </div>

        {/* Right: LGPD Art. 18 Rights */}
        <div className="space-y-5 lg:col-span-4">
          <section className="rounded-[28px] border border-slate-200/80 bg-white p-5 shadow-sm">
            <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
              <FlaticonIcon
                name="shield-check"
                className="text-base text-emerald-600"
              />
              Privacidade & LGPD (Art. 18)
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-500">
              Seus dados de saúde são dados sensíveis protegidos pela Lei nº
              13.709/2018. Você tem controle total sobre eles.
            </p>
            <div className="mt-4 space-y-2">
              <Link
                href="/privacidade"
                className="flex w-full items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <span>Ler Política de Privacidade</span>
                <FlaticonIcon
                  name="shield-check"
                  className="text-sm text-blue-600"
                />
              </Link>
              <button
                type="button"
                onClick={handleDownloadData}
                className="flex w-full items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <span>Solicitar cópia dos meus dados</span>
                <FlaticonIcon
                  name="download"
                  className="text-sm text-slate-400"
                />
              </button>
            </div>
          </section>
        </div>
      </form>
    </div>
  );
}
