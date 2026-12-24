"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { FlaticonIcon } from "@/components/FlaticonIcon";
import { TurnstileWidget } from "@/components/TurnstileWidget";
import { useAuth } from "@/components/AuthProvider";
import {
  EASE_EMPHASIZED,
  EASE_PRIMARY,
  TRANSITION_SPRING_PILL,
  errorShake,
} from "@/lib/motion";
import { formatCPF, formatPhoneBR, isValidCPF, isValidEmail } from "@/lib/validators";
import { isFirebaseConfigured } from "@/lib/firebase/config";
import {
  mapFirebaseAuthError,
  registerPatient,
  sendPasswordReset,
  signInWithEmail,
  signOutUser,
} from "@/lib/firebase/auth-service";
import type { UserRole } from "@/lib/firebase/types";

export type AuthTab = "login" | "register";
export type AuthCardMode = "unified" | "admin-gate";

interface AuthSplitCardProps {
  initialTab?: AuthTab;
  mode?: AuthCardMode;
  onClose?: () => void;
}

interface SessionApiResponse {
  authenticated?: boolean;
  role?: UserRole;
  redirectTo?: string;
  error?: string;
}

export function AuthSplitCard({
  initialTab = "login",
  mode = "unified",
  onClose,
}: AuthSplitCardProps) {
  const router = useRouter();
  const { refreshSession } = useAuth();
  const isAdminGate = mode === "admin-gate";

  const [tab, setTab] = useState<AuthTab>(isAdminGate ? "login" : initialTab);
  const [showPassword, setShowPassword] = useState(false);
  const turnstileSiteKey =
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() || "";
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);

  useEffect(() => {
    setTab(isAdminGate ? "login" : initialTab);
    setErrorMsg(null);
    setStatusMessage(null);
    setTurnstileToken("");
  }, [initialTab, isAdminGate]);

  // Login form state (zero hardcoded credentials)
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");

  // Register form state
  const [fullName, setFullName] = useState("");
  const [cpf, setCpf] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [password, setPassword] = useState("");
  const [lgpdAccepted, setLgpdAccepted] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [resettingPassword, setResettingPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [shakeKey, setShakeKey] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const triggerError = (msg: string) => {
    setStatusMessage(null);
    setErrorMsg(msg);
    setShakeKey((k) => k + 1);
  };

  const establishServerSession = async (
    idToken: string,
    turnstileAction: "login" | "signup"
  ): Promise<SessionApiResponse> => {
    const res = await fetch("/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        idToken,
        turnstileToken,
        turnstileAction,
      }),
    });

    const payload = (await res.json().catch(() => ({}))) as SessionApiResponse;
    if (!res.ok) {
      throw new Error(
        payload.error ||
          "Não foi possível concluir o acesso. Tente novamente em instantes."
      );
    }
    return payload;
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMessage(null);

    if (!isValidEmail(loginEmail)) {
      triggerError("Informe um e-mail válido para continuar.");
      return;
    }
    if (loginPassword.length < 6) {
      triggerError("Digite sua senha (mínimo de 6 caracteres).");
      return;
    }

    if (!isFirebaseConfigured()) {
      triggerError("Serviço de acesso temporariamente indisponível. Tente novamente em instantes.");
      return;
    }

    if (turnstileSiteKey && !turnstileToken) {
      triggerError("Conclua a verificação de segurança antes de continuar.");
      return;
    }

    setSubmitting(true);
    try {
      const { user } = await signInWithEmail(loginEmail, loginPassword);
      const idToken = await user.getIdToken(true);

      let sessionData: SessionApiResponse;
      try {
        sessionData = await establishServerSession(idToken, "login");
      } catch (serverError) {
        await signOutUser();
        triggerError(
          serverError instanceof Error
            ? serverError.message
            : "Não foi possível concluir o acesso. Tente novamente."
        );
        return;
      }

      const confirmedRole = sessionData.role;
      const redirectTo =
        sessionData.redirectTo ||
        (confirmedRole === "admin" ? "/admin" : "/paciente");

      await refreshSession();

      if (isAdminGate && confirmedRole !== "admin") {
        triggerError(
          "Esta conta não possui permissão de administrador. Redirecionando para a área do paciente..."
        );
        setTimeout(() => {
          router.replace("/paciente");
          router.refresh();
        }, 1200);
        return;
      }

      onClose?.();
      router.push(redirectTo);
      router.refresh();
    } catch (error) {
      triggerError(mapFirebaseAuthError(error));
    } finally {
      setSubmitting(false);
      if (turnstileSiteKey) {
        setTurnstileResetKey((k) => k + 1);
        setTurnstileToken("");
      }
    }
  };

  const handleForgotPassword = async () => {
    setErrorMsg(null);
    setStatusMessage(null);

    if (!isValidEmail(loginEmail)) {
      triggerError("Digite seu e-mail acima antes de solicitar a redefinição de senha.");
      return;
    }

    if (!isFirebaseConfigured()) {
      triggerError("Serviço de acesso temporariamente indisponível. Tente novamente em instantes.");
      return;
    }

    setResettingPassword(true);
    try {
      await sendPasswordReset(loginEmail);
      setStatusMessage(
        "Se o e-mail estiver cadastrado, você receberá um link para redefinir sua senha em instantes."
      );
    } catch (error) {
      triggerError(mapFirebaseAuthError(error));
    } finally {
      setResettingPassword(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setStatusMessage(null);

    if (fullName.trim().split(" ").length < 2) {
      triggerError("Informe seu nome completo (nome e sobrenome).");
      return;
    }
    if (!isValidCPF(cpf)) {
      triggerError("CPF inválido. Verifique os 11 dígitos informados.");
      return;
    }
    if (!isValidEmail(email)) {
      triggerError("Informe um endereço de e-mail válido.");
      return;
    }
    if (phone.replace(/\D/g, "").length < 10) {
      triggerError("Informe um telefone celular válido com DDD.");
      return;
    }
    if (!birthDate) {
      triggerError("Informe sua data de nascimento.");
      return;
    }
    if (password.length < 6) {
      triggerError("Crie uma senha segura com pelo menos 6 caracteres.");
      return;
    }
    if (!lgpdAccepted) {
      triggerError("É necessário aceitar o consentimento LGPD para prosseguir.");
      return;
    }

    if (!isFirebaseConfigured()) {
      triggerError("Serviço de acesso temporariamente indisponível. Tente novamente em instantes.");
      return;
    }

    if (turnstileSiteKey && !turnstileToken) {
      triggerError("Conclua a verificação de segurança antes de continuar.");
      return;
    }

    setSubmitting(true);
    try {
      const { user } = await registerPatient({
        fullName,
        cpf,
        email,
        phone,
        birthDate,
        password,
      });

      const idToken = await user.getIdToken(true);
      try {
        await establishServerSession(idToken, "signup");
      } catch (serverError) {
        await signOutUser();
        triggerError(
          serverError instanceof Error
            ? serverError.message
            : "Sua conta foi criada. Faça login para continuar."
        );
        return;
      }

      await fetch("/api/patient/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          cpf,
          email: email.trim(),
          phone,
          birthDate,
          lgpdConsent: {
            acceptedTerms: true,
            acceptedHealthDataProcessing: true,
            acceptedPushNotifications: false,
            consentedAt: new Date().toISOString(),
            policyVersion: "2026.1",
          },
        }),
      }).catch(() => null);

      await refreshSession();
      onClose?.();
      router.push("/paciente");
      router.refresh();
    } catch (error) {
      triggerError(mapFirebaseAuthError(error));
    } finally {
      setSubmitting(false);
      if (turnstileSiteKey) {
        setTurnstileResetKey((k) => k + 1);
        setTurnstileToken("");
      }
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.32, ease: EASE_EMPHASIZED }}
      className="relative w-full rounded-[28px] border border-white/15 bg-white p-6 text-slate-900 shadow-2xl shadow-blue-950/40 sm:p-7"
    >
      {(onClose || isAdminGate) && (
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/brand/emblem.png"
              alt="Clínica Espaço Saúde"
              width={36}
              height={36}
              className="h-9 w-9 rounded-full shadow-sm"
            />
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#0099cc]">
                Clínica Espaço Saúde
              </p>
              <p className="text-sm font-extrabold text-slate-900">
                {isAdminGate
                  ? "Acesso Restrito • Gestão da Clínica"
                  : tab === "login"
                  ? "Acesse sua conta"
                  : "Crie seu cadastro"}
              </p>
            </div>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar janela de acesso"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition hover:bg-slate-200 hover:text-slate-700"
            >
              <FlaticonIcon name="cross-small" className="text-base" />
            </button>
          )}
        </div>
      )}

      {/* Top Tabs: Entrar / Cadastrar (oculto no modo admin-gate) */}
      {!isAdminGate && (
        <div className="relative grid grid-cols-2 rounded-2xl bg-slate-100 p-1">
          {(
            [
              { id: "login", label: "Entrar" },
              { id: "register", label: "Cadastrar" },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  setErrorMsg(null);
                  setStatusMessage(null);
                  setTurnstileToken("");
                }}
                className={`relative z-10 rounded-xl py-2.5 text-sm font-bold transition-colors ${
                  active ? "text-slate-900" : "text-slate-500 hover:text-slate-700"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="auth-split-tab"
                    transition={TRANSITION_SPRING_PILL}
                    className="absolute inset-0 -z-10 rounded-xl bg-white shadow-sm"
                  />
                )}
                {item.label}
              </button>
            );
          })}
        </div>
      )}

      {/* Feedback messages */}
      <AnimatePresence mode="wait">
        {errorMsg && (
          <motion.div
            key={`err-${shakeKey}`}
            animate={errorShake}
            className="mt-4 flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
          >
            <FlaticonIcon name="exclamation" className="mt-0.5 text-sm" />
            <span>{errorMsg}</span>
          </motion.div>
        )}

        {statusMessage && (
          <motion.div
            key="ok-msg"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24, ease: EASE_PRIMARY }}
            className="mt-4 flex items-start gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800"
          >
            <FlaticonIcon name="check-circle" className="mt-0.5 text-sm text-emerald-600" />
            <span>{statusMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence mode="wait">
        {tab === "login" ? (
          <motion.form
            key="login-form"
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 10 }}
            transition={{ duration: 0.22, ease: EASE_PRIMARY }}
            onSubmit={handleLoginSubmit}
            className="mt-5 space-y-4"
            noValidate
          >
            <div className="space-y-3">
              <label className="block">
                <span className="text-xs font-semibold text-slate-700">E-mail</span>
                <div className="relative mt-1">
                  <FlaticonIcon
                    name="envelope"
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-slate-400"
                  />
                  <input
                    type="email"
                    autoComplete="email"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="voce@exemplo.com"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-4 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10"
                  />
                </div>
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-700">Senha</span>
                <div className="relative mt-1">
                  <FlaticonIcon
                    name="lock"
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-slate-400"
                  />
                  <input
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Digite sua senha"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-10 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label="Alternar visibilidade da senha"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    <FlaticonIcon
                      name={showPassword ? "eye-crossed" : "eye"}
                      className="text-sm"
                    />
                  </button>
                </div>
              </label>

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={resettingPassword}
                  onClick={handleForgotPassword}
                  className="text-xs font-semibold text-blue-600 transition hover:text-blue-700 hover:underline disabled:opacity-50"
                >
                  {resettingPassword ? "Enviando link..." : "Esqueci minha senha"}
                </button>
              </div>
            </div>

            {turnstileSiteKey && (
              <TurnstileWidget
                siteKey={turnstileSiteKey}
                action="login"
                resetKey={turnstileResetKey}
                onToken={setTurnstileToken}
              />
            )}

            <motion.button
              whileTap={{ scale: 0.98 }}
              type="submit"
              disabled={submitting || (Boolean(turnstileSiteKey) && !turnstileToken)}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 to-sky-500 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/25 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-70"
            >
              <span>{submitting ? "Entrando..." : "Entrar"}</span>
              {!submitting && <FlaticonIcon name="arrow-small-right" className="text-lg" />}
            </motion.button>
          </motion.form>
        ) : (
          <motion.form
            key="register-form"
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: 0.22, ease: EASE_PRIMARY }}
            onSubmit={handleRegisterSubmit}
            className="mt-4 space-y-3"
            noValidate
          >
            <p className="text-xs text-slate-500">
              Preencha seus dados iniciais. Depois você poderá completar sua ficha clínica no app.
            </p>

            <label className="block">
              <span className="text-xs font-semibold text-slate-700">Nome completo *</span>
              <div className="relative mt-1">
                <FlaticonIcon
                  name="user"
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-slate-400"
                />
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Seu nome completo"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-4 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10"
                />
              </div>
            </label>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs font-semibold text-slate-700">CPF *</span>
                <div className="relative mt-1">
                  <FlaticonIcon
                    name="id-badge"
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-slate-400"
                  />
                  <input
                    type="text"
                    inputMode="numeric"
                    value={cpf}
                    onChange={(e) => setCpf(formatCPF(e.target.value))}
                    placeholder="000.000.000-00"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-3 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10"
                  />
                </div>
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-700">Data de nascimento *</span>
                <div className="relative mt-1">
                  <FlaticonIcon
                    name="calendar"
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-slate-400"
                  />
                  <input
                    type="date"
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-3 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10"
                  />
                </div>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs font-semibold text-slate-700">E-mail *</span>
                <div className="relative mt-1">
                  <FlaticonIcon
                    name="envelope"
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-slate-400"
                  />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="seu@email.com"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-3 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10"
                  />
                </div>
              </label>

              <label className="block">
                <span className="text-xs font-semibold text-slate-700">Telefone / WhatsApp *</span>
                <div className="relative mt-1">
                  <FlaticonIcon
                    name="phone-call"
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-slate-400"
                  />
                  <input
                    type="tel"
                    inputMode="numeric"
                    value={phone}
                    onChange={(e) => setPhone(formatPhoneBR(e.target.value))}
                    placeholder="(11) 99999-9999"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-3 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10"
                  />
                </div>
              </label>
            </div>

            <label className="block">
              <span className="text-xs font-semibold text-slate-700">Crie uma senha *</span>
              <div className="relative mt-1">
                <FlaticonIcon
                  name="lock"
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-slate-400"
                />
                <input
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo de 6 caracteres"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-10 text-sm text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label="Alternar visibilidade da senha"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <FlaticonIcon
                    name={showPassword ? "eye-crossed" : "eye"}
                    className="text-sm"
                  />
                </button>
              </div>
            </label>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl border border-slate-200 bg-slate-50/80 p-3 text-[11px] leading-relaxed text-slate-600">
              <input
                type="checkbox"
                checked={lgpdAccepted}
                onChange={(e) => setLgpdAccepted(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span>
                Concordo com o tratamento dos meus dados pessoais e dados sensíveis de saúde para
                agendamentos e lembretes de retorno, conforme a{" "}
                <Link
                  href="/privacidade"
                  className="font-semibold text-blue-600 underline-offset-2 hover:underline"
                >
                  Política de Privacidade (LGPD)
                </Link>
                .
              </span>
            </label>

            {turnstileSiteKey && (
              <TurnstileWidget
                siteKey={turnstileSiteKey}
                action="signup"
                resetKey={turnstileResetKey}
                onToken={setTurnstileToken}
              />
            )}

            <motion.button
              whileTap={{ scale: 0.98 }}
              type="submit"
              disabled={submitting || (Boolean(turnstileSiteKey) && !turnstileToken)}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-blue-600 to-sky-500 py-3 text-sm font-bold text-white shadow-lg shadow-blue-600/25 transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-70"
            >
              <FlaticonIcon name="shield-check" className="text-base" />
              <span>{submitting ? "Criando conta..." : "Finalizar Cadastro"}</span>
            </motion.button>
          </motion.form>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
