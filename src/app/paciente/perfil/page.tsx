"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { FlaticonIcon } from "@/components/FlaticonIcon";
import { PREVIEW_PATIENT } from "@/lib/preview-data";
import { formatCPF, formatPhoneBR } from "@/lib/validators";
import { EASE_PRIMARY } from "@/lib/motion";

export default function PerfilPage() {
  const [profile, setProfile] = useState(PREVIEW_PATIENT);
  const [savedToast, setSavedToast] = useState(false);

  const completionPct = useMemo(() => {
    const fields = [
      profile.fullName,
      profile.cpf,
      profile.email,
      profile.phone,
      profile.birthDate,
      profile.bloodType,
      profile.allergies,
      profile.medications,
      profile.healthPlan,
      profile.emergencyContactName,
      profile.emergencyContactPhone,
      profile.address,
    ];
    const filled = fields.filter((v) => Boolean(v && v.trim().length > 0)).length;
    return Math.round((filled / fields.length) * 100);
  }, [profile]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 3000);
  };

  return (
    <div className="space-y-6">
      {/* Header + Live Ficha Completion Progress */}
      <section className="rounded-[28px] border border-slate-200/80 bg-white p-6 shadow-sm">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-gradient-to-br from-[#3b71f7] to-sky-500 text-xl font-extrabold text-white shadow-lg shadow-blue-600/25">
              {profile.avatarInitials}
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-slate-900">{profile.fullName}</h1>
              <p className="text-xs text-slate-500">
                CPF {profile.cpf} • {profile.email}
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

      <form onSubmit={handleSave} className="grid gap-6 lg:grid-cols-12">
        {/* Left: Basic + Clinical Ficha */}
        <div className="space-y-6 lg:col-span-8">
          <section className="rounded-[28px] border border-slate-200/80 bg-white p-6 shadow-sm">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
              <FlaticonIcon name="user" className="text-base text-blue-600" />
              Dados Cadastrais (Cadastro Inicial)
            </h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <span className="text-xs font-semibold text-slate-600">Nome completo</span>
                <input
                  type="text"
                  value={profile.fullName}
                  onChange={(e) => setProfile({ ...profile, fullName: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:bg-white"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-600">CPF</span>
                <input
                  type="text"
                  value={profile.cpf}
                  onChange={(e) => setProfile({ ...profile, cpf: formatCPF(e.target.value) })}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:bg-white"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-600">Data de nascimento</span>
                <input
                  type="date"
                  value={profile.birthDate}
                  onChange={(e) => setProfile({ ...profile, birthDate: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:bg-white"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-600">E-mail</span>
                <input
                  type="email"
                  value={profile.email}
                  onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:bg-white"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-600">Telefone / WhatsApp</span>
                <input
                  type="tel"
                  value={profile.phone}
                  onChange={(e) =>
                    setProfile({ ...profile, phone: formatPhoneBR(e.target.value) })
                  }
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
                <span className="text-xs font-semibold text-slate-600">Tipo sanguíneo</span>
                <select
                  value={profile.bloodType ?? ""}
                  onChange={(e) => setProfile({ ...profile, bloodType: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:bg-white"
                >
                  <option value="">Selecionar</option>
                  {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((bt) => (
                    <option key={bt} value={bt}>
                      {bt}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-600">Convênio / Atendimento</span>
                <input
                  type="text"
                  value={profile.healthPlan ?? ""}
                  onChange={(e) => setProfile({ ...profile, healthPlan: e.target.value })}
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
                  value={profile.allergies ?? ""}
                  onChange={(e) => setProfile({ ...profile, allergies: e.target.value })}
                  placeholder="Ex: Dipirona, glúten, látex..."
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:bg-white"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-600">Medicamentos em uso</span>
                <input
                  type="text"
                  value={profile.medications ?? ""}
                  onChange={(e) => setProfile({ ...profile, medications: e.target.value })}
                  placeholder="Ex: Vitamina D3, uso contínuo..."
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:bg-white"
                />
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-600">Contato de emergência</span>
                <input
                  type="text"
                  value={profile.emergencyContactName ?? ""}
                  onChange={(e) =>
                    setProfile({ ...profile, emergencyContactName: e.target.value })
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
                  value={profile.emergencyContactPhone ?? ""}
                  onChange={(e) =>
                    setProfile({
                      ...profile,
                      emergencyContactPhone: formatPhoneBR(e.target.value),
                    })
                  }
                  placeholder="(11) 99999-9999"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:bg-white"
                />
              </label>

              <label className="block sm:col-span-2">
                <span className="text-xs font-semibold text-slate-600">Endereço residencial</span>
                <input
                  type="text"
                  value={profile.address ?? ""}
                  onChange={(e) => setProfile({ ...profile, address: e.target.value })}
                  placeholder="Rua, número, bairro, cidade - UF"
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm outline-none transition focus:border-blue-500 focus:bg-white"
                />
              </label>
            </div>

            <div className="mt-6 flex items-center justify-between gap-4">
              <AnimatePresence>
                {savedToast && (
                  <motion.span
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0 }}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600"
                  >
                    <FlaticonIcon name="check-circle" className="text-sm" />
                    Ficha atualizada na prévia!
                  </motion.span>
                )}
              </AnimatePresence>

              <motion.button
                whileTap={{ scale: 0.97 }}
                type="submit"
                className="ml-auto inline-flex items-center gap-2 rounded-2xl bg-[#3b71f7] px-5 py-3 text-xs font-bold text-white shadow-md shadow-blue-600/25 transition hover:bg-blue-700"
              >
                <FlaticonIcon name="disk" className="text-sm" />
                <span>Salvar Ficha</span>
              </motion.button>
            </div>
          </section>
        </div>

        {/* Right: Push Web (Phase 2) + LGPD Art. 18 Rights */}
        <div className="space-y-5 lg:col-span-4">
          <section className="rounded-[28px] border border-blue-100 bg-blue-50/70 p-5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-blue-600 text-white">
                <FlaticonIcon name="bell-ring" className="text-lg" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">Notificações Push Web</h3>
                <span className="text-[11px] font-bold text-blue-700">
                  Configuração na etapa final
                </span>
              </div>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-slate-600">
              Assim que o Firebase Cloud Messaging (FCM) for ativado, você poderá habilitar avisos
              direto no navegador para nunca perder uma consulta ou retorno.
            </p>
            <div className="mt-4 rounded-2xl bg-white/80 px-3.5 py-2.5 text-[11px] font-semibold text-slate-500">
              Status atual: Aguardando integração Firebase
            </div>
          </section>

          <section className="rounded-[28px] border border-slate-200/80 bg-white p-5 shadow-sm">
            <h3 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
              <FlaticonIcon name="shield-check" className="text-base text-emerald-600" />
              Privacidade & LGPD (Art. 18)
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-slate-500">
              Seus dados de saúde são dados sensíveis protegidos pela Lei nº 13.709/2018. Você tem
              controle total sobre eles.
            </p>
            <div className="mt-4 space-y-2">
              <Link
                href="/privacidade"
                className="flex w-full items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <span>Ler Política de Privacidade</span>
                <FlaticonIcon name="shield-check" className="text-sm text-blue-600" />
              </Link>
              <button
                type="button"
                onClick={() => setSavedToast(true)}
                className="flex w-full items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <span>Solicitar cópia dos meus dados</span>
                <FlaticonIcon name="download" className="text-sm text-slate-400" />
              </button>
            </div>
          </section>
        </div>
      </form>
    </div>
  );
}
