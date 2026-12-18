"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { FlaticonIcon, type FlaticonIconName } from "@/components/FlaticonIcon";
import {
  CLINIC_FEED_POSTS,
  PREVIEW_APPOINTMENTS,
  PREVIEW_PATIENT,
} from "@/lib/preview-data";
import { cardEntrance, pressable, staggerContainer } from "@/lib/motion";

export default function PatientDashboardPage() {
  const [posts, setPosts] = useState(CLINIC_FEED_POSTS);

  const nextAppointment = PREVIEW_APPOINTMENTS.find((a) => a.status === "confirmada");
  const pendingReturn = PREVIEW_APPOINTMENTS.find((a) => a.status === "retorno_pendente");
  const completedCount = PREVIEW_APPOINTMENTS.filter((a) => a.status === "realizada").length;
  const totalCount = PREVIEW_APPOINTMENTS.length;
  const progressPct = Math.round((completedCount / totalCount) * 100);

  const toggleLike = (id: string) => {
    setPosts((prev) =>
      prev.map((post) =>
        post.id === id
          ? {
              ...post,
              likedByMe: !post.likedByMe,
              likesCount: post.likedByMe ? post.likesCount - 1 : post.likesCount + 1,
            }
          : post
      )
    );
  };

  const toggleSave = (id: string) => {
    setPosts((prev) =>
      prev.map((post) =>
        post.id === id ? { ...post, savedByMe: !post.savedByMe } : post
      )
    );
  };

  const quickActions: {
    href: string;
    title: string;
    desc: string;
    icon: FlaticonIconName;
    accent: string;
  }[] = [
    {
      href: "/paciente/agendar",
      title: "Agendar Consulta",
      desc: "Veja dias e horários livres",
      icon: "calendar-plus",
      accent: "bg-blue-50 text-blue-600",
    },
    {
      href: "/paciente/cronograma",
      title: "Cronograma Visual",
      desc: "Suas marcações e retornos",
      icon: "calendar-clock",
      accent: "bg-emerald-50 text-emerald-600",
    },
    {
      href: "/paciente/perfil",
      title: "Minha Ficha",
      desc: "Alergias, dados e LGPD",
      icon: "file-medical",
      accent: "bg-indigo-50 text-indigo-600",
    },
  ];

  return (
    <motion.div
      variants={staggerContainer}
      initial="hidden"
      animate="visible"
      className="space-y-6"
    >
      {/* Top Row: Ring Progress Card + Next Appointment Hero */}
      <div className="grid gap-5 md:grid-cols-12">
        {/* Next Appointment Card */}
        {nextAppointment && (
          <motion.section
            variants={cardEntrance}
            className="relative overflow-hidden rounded-[28px] bg-gradient-to-br from-[#3b71f7] via-[#2f64eb] to-[#1e40af] p-6 text-white shadow-xl shadow-blue-700/20 md:col-span-7"
          >
            <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-sky-300/20 blur-2xl" />

            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur">
                <span className="h-2 w-2 rounded-full bg-emerald-300" />
                Próxima Marcação Confirmada
              </span>
              <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-bold">
                {nextAppointment.time}
              </span>
            </div>

            <h1 className="mt-4 text-2xl font-extrabold tracking-tight">
              {nextAppointment.procedure}
            </h1>
            <p className="mt-1 text-sm text-blue-100">{nextAppointment.dateLabel}</p>

            <div className="mt-5 flex flex-wrap items-center gap-4 text-xs text-blue-100">
              <span className="inline-flex items-center gap-1.5">
                <FlaticonIcon name="user-md" className="text-sm text-emerald-300" />
                {nextAppointment.professional.name}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <FlaticonIcon name="marker" className="text-sm text-sky-300" />
                {nextAppointment.room}
              </span>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                href="/paciente/cronograma"
                className="inline-flex items-center gap-2 rounded-2xl bg-white px-4 py-2.5 text-xs font-bold text-blue-700 shadow-sm transition hover:bg-blue-50 active:scale-[0.97]"
              >
                <span>Ver meu cronograma</span>
                <FlaticonIcon name="arrow-small-right" className="text-base" />
              </Link>
              <Link
                href="/paciente/agendar"
                className="inline-flex items-center gap-2 rounded-2xl border border-white/25 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-white/20"
              >
                <span>Agendar outro horário</span>
              </Link>
            </div>
          </motion.section>
        )}

        {/* Care Plan / Activity Ring Card */}
        <motion.section
          variants={cardEntrance}
          className="flex flex-col justify-between rounded-[28px] border border-slate-200/80 bg-white p-6 shadow-sm md:col-span-5"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Resumo de Saúde
              </p>
              <h2 className="mt-0.5 text-lg font-bold text-slate-900">
                {PREVIEW_PATIENT.fullName.split(" ")[0]}, seu plano
              </h2>
            </div>
            <span className="rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700">
              Tipo {PREVIEW_PATIENT.bloodType}
            </span>
          </div>

          <div className="my-5 flex items-center gap-5">
            {/* Circular Progress Ring */}
            <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
              <svg className="h-24 w-24 -rotate-90" viewBox="0 0 100 100">
                <circle
                  cx="50"
                  cy="50"
                  r="40"
                  fill="none"
                  stroke="#eaf1ff"
                  strokeWidth="10"
                />
                <motion.circle
                  cx="50"
                  cy="50"
                  r="40"
                  fill="none"
                  stroke="#3b71f7"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={251.2}
                  initial={{ strokeDashoffset: 251.2 }}
                  animate={{ strokeDashoffset: 251.2 - (251.2 * progressPct) / 100 }}
                  transition={{ duration: 0.9, ease: [0.2, 0, 0, 1] }}
                />
              </svg>
              <div className="absolute text-center">
                <p className="text-lg font-extrabold text-slate-900">{progressPct}%</p>
                <p className="text-[10px] font-semibold text-slate-400">Concluído</p>
              </div>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                <span className="text-slate-600">
                  <strong className="text-slate-900">{completedCount}</strong> atendimentos realizados
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-blue-600" />
                <span className="text-slate-600">
                  <strong className="text-slate-900">1</strong> retorno confirmado
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                <span className="text-slate-600">
                  <strong className="text-slate-900">{pendingReturn ? 1 : 0}</strong> retorno programado
                </span>
              </div>
            </div>
          </div>

          <Link
            href="/paciente/perfil"
            className="flex items-center justify-between rounded-2xl bg-[#f5f8ff] px-3.5 py-2.5 text-xs font-semibold text-blue-700 transition hover:bg-blue-100/70"
          >
            <span>Completar ficha clínica (55% preenchida)</span>
            <FlaticonIcon name="arrow-small-right" className="text-base" />
          </Link>
        </motion.section>
      </div>

      {/* Quick Action Cards */}
      <motion.section variants={cardEntrance} className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {quickActions.map((item) => (
          <motion.div key={item.href} {...pressable}>
            <Link
              href={item.href}
              className="flex items-center gap-4 rounded-[24px] border border-slate-200/80 bg-white p-4 shadow-sm transition hover:border-blue-200 hover:shadow-md"
            >
              <div
                className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${item.accent}`}
              >
                <FlaticonIcon name={item.icon} className="text-xl" />
              </div>
              <div>
                <p className="text-sm font-bold text-slate-900">{item.title}</p>
                <p className="text-xs text-slate-500">{item.desc}</p>
              </div>
            </Link>
          </motion.div>
        ))}
      </motion.section>

      {/* Pending Return Alert Banner */}
      {pendingReturn && (
        <motion.section
          variants={cardEntrance}
          className="flex flex-col items-start justify-between gap-4 rounded-[24px] border border-amber-200/80 bg-amber-50/70 p-5 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
              <FlaticonIcon name="bell-ring" className="text-lg" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-amber-800">
                Retorno Programado em Aberto
              </p>
              <p className="mt-0.5 text-sm font-bold text-slate-900">
                {pendingReturn.procedure} • {pendingReturn.dateLabel} às {pendingReturn.time}
              </p>
              <p className="text-xs text-slate-600">
                {pendingReturn.professional.name} — {pendingReturn.notes}
              </p>
            </div>
          </div>
          <Link
            href="/paciente/cronograma"
            className="shrink-0 rounded-2xl bg-amber-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-amber-700"
          >
            Confirmar Retorno
          </Link>
        </motion.section>
      )}

      {/* Clinic Social Feed */}
      <motion.section variants={cardEntrance} className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
              <FlaticonIcon name="sparkles" className="text-lg text-blue-600" />
              Comunidade & Avisos da Clínica
            </h2>
            <p className="text-xs text-slate-500">
              Atualizações dos profissionais, horários especiais e dicas de saúde
            </p>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          {posts.map((post) => (
            <article
              key={post.id}
              className="flex flex-col justify-between rounded-[26px] border border-slate-200/80 bg-white p-5 shadow-sm transition hover:shadow-md"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-sky-500 text-xs font-bold text-white">
                      {post.authorInitials}
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-900">{post.authorName}</p>
                      <p className="text-[11px] text-slate-400">
                        {post.authorRole} • {post.publishedAt}
                      </p>
                    </div>
                  </div>
                </div>

                <span className="mt-3.5 inline-block rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700">
                  {post.tag}
                </span>

                <h3 className="mt-2.5 text-sm font-bold leading-snug text-slate-900">
                  {post.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{post.content}</p>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                <motion.button
                  whileTap={{ scale: 0.9 }}
                  type="button"
                  onClick={() => toggleLike(post.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold transition ${
                    post.likedByMe
                      ? "bg-rose-50 text-rose-600"
                      : "text-slate-500 hover:bg-slate-100"
                  }`}
                >
                  <FlaticonIcon
                    name="heart"
                    variant={post.likedByMe ? "sr" : "rr"}
                    className="text-sm"
                  />
                  <span>{post.likesCount}</span>
                </motion.button>

                <div className="flex items-center gap-1">
                  <motion.button
                    whileTap={{ scale: 0.9 }}
                    type="button"
                    onClick={() => toggleSave(post.id)}
                    aria-label="Salvar publicação"
                    className={`rounded-xl p-1.5 transition ${
                      post.savedByMe
                        ? "bg-blue-50 text-blue-600"
                        : "text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                    }`}
                  >
                    <FlaticonIcon
                      name="bookmark"
                      variant={post.savedByMe ? "sr" : "rr"}
                      className="text-sm"
                    />
                  </motion.button>
                  <Link
                    href="/paciente/agendar"
                    className="inline-flex items-center gap-1 rounded-xl bg-blue-50 px-2.5 py-1.5 text-[11px] font-bold text-blue-700 hover:bg-blue-100"
                  >
                    <FlaticonIcon name="calendar-check" className="text-xs" />
                    Agendar
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      </motion.section>
    </motion.div>
  );
}
