"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { FlaticonIcon } from "@/components/FlaticonIcon";
import { EASE_EMPHASIZED } from "@/lib/motion";

const STORAGE_KEY = "espacosaude_cookie_consent_v1";

export function LgpdCookieBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (!saved) {
        setVisible(true);
      }
    } catch {
      // ignore storage restrictions
    }
  }, []);

  const handleChoice = (choice: "essential" | "all") => {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ choice, savedAt: new Date().toISOString() })
      );
    } catch {
      // ignore storage restrictions
    }
    setVisible(false);
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.aside
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
          transition={{ duration: 0.32, ease: EASE_EMPHASIZED }}
          role="dialog"
          aria-label="Preferências de cookies e LGPD"
          className="fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-2xl shadow-slate-900/15 backdrop-blur-md"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <FlaticonIcon name="cookie" className="text-lg" />
              </div>
              <div className="text-xs leading-relaxed text-slate-600">
                <p className="flex items-center gap-1.5 font-semibold text-slate-900">
                  <FlaticonIcon name="shield-check" className="text-sm text-emerald-600" />
                  Privacidade e Cookies (LGPD)
                </p>
                <p className="mt-0.5">
                  Utilizamos cookies essenciais para o funcionamento seguro da plataforma. Cookies
                  não essenciais dependem do seu consentimento prévio e você pode recusá-los sem
                  prejudicar o acesso.{" "}
                  <Link
                    href="/privacidade"
                    className="font-semibold text-blue-600 underline-offset-2 hover:underline"
                  >
                    Política de Privacidade
                  </Link>
                  .
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2 self-end sm:self-center">
              <button
                type="button"
                onClick={() => handleChoice("essential")}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 active:scale-[0.97]"
              >
                Recusar opcionais
              </button>
              <button
                type="button"
                onClick={() => handleChoice("all")}
                className="rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm shadow-blue-600/25 transition hover:bg-blue-700 active:scale-[0.97]"
              >
                Aceitar
              </button>
            </div>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
