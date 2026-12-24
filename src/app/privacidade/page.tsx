import React from "react";
import Link from "next/link";
import { BrandLogo } from "@/components/BrandLogo";
import { FlaticonIcon } from "@/components/FlaticonIcon";

export default function PrivacidadePage() {
  return (
    <main className="min-h-screen bg-[#f5f8ff] pb-20">
      <div className="bg-[#0b1324] text-white">
        <div className="mx-auto max-w-4xl px-6 py-10">
          <div className="flex items-center justify-between">
            <BrandLogo variant="dark" />
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/10"
            >
              <FlaticonIcon name="arrow-left" className="text-xs" />
              Voltar ao início
            </Link>
          </div>
          <div className="mt-8">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-500/20 px-3 py-1 text-xs font-semibold text-sky-300 ring-1 ring-sky-400/30">
              <FlaticonIcon name="shield-check" className="text-sm" />
              Conformidade LGPD — Lei nº 13.709/2018
            </span>
            <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">
              Política de Privacidade e Proteção de Dados de Saúde
            </h1>
            <p className="mt-2 max-w-2xl text-sm text-slate-300">
              Transparência total sobre como a Clínica Espaço Saúde coleta, armazena e protege seus
              dados pessoais e dados sensíveis de saúde.
            </p>
          </div>
        </div>
      </div>

      <div className="mx-auto -mt-6 max-w-4xl px-6">
        <div className="space-y-6 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-xl shadow-slate-900/5 sm:p-10">
          <section className="space-y-2">
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <FlaticonIcon name="document" className="text-lg text-blue-600" />
              1. Quais dados coletamos e por quê
            </h2>
            <p className="text-sm leading-relaxed text-slate-600">
              Para realizar seu cadastro, agendamentos e controle de retornos clínicos, coletamos:
            </p>
            <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600">
              <li>
                <strong>Dados cadastrais obrigatórios:</strong> Nome completo, CPF, e-mail,
                telefone e data de nascimento — para identificação inequívoca do paciente e
                comunicação de lembretes.
              </li>
              <li>
                <strong>
                  Dados complementares e sensíveis de saúde (Art. 5º, II e Art. 11 da LGPD):
                </strong>{" "}
                tipo sanguíneo, alergias, medicamentos em uso, histórico de procedimentos e
                retornos — tratados com proteção reforçada mediante consentimento específico ou
                tutela da saúde.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <FlaticonIcon name="lock" className="text-lg text-blue-600" />
              2. Segurança e Armazenamento
            </h2>
            <p className="text-sm leading-relaxed text-slate-600">
              A plataforma utiliza <strong>autenticação segura</strong> e{" "}
              <strong>armazenamento em nuvem</strong> com controle estrito de acesso por perfil
              (Paciente e Administrador da Clínica), criptografia em trânsito (HTTPS/TLS) e regras
              de segurança que impedem que um paciente acesse registros de terceiros.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <FlaticonIcon name="shield-check" className="text-lg text-blue-600" />
              3. Seus Direitos como Titular (Art. 18 da LGPD)
            </h2>
            <p className="text-sm leading-relaxed text-slate-600">
              A qualquer momento, diretamente pela aba <strong>Perfil &gt; Privacidade LGPD</strong>{" "}
              ou pelo canal do Encarregado de Dados (DPO) da clínica, você pode solicitar:
            </p>
            <div className="grid gap-3 pt-2 sm:grid-cols-2">
              {[
                "Confirmação da existência de tratamento",
                "Acesso completo aos seus dados armazenados",
                "Correção de dados incompletos ou desatualizados",
                "Portabilidade dos seus registros clínicos",
                "Revogação do consentimento de notificações",
                "Eliminação de dados pessoais (respeitados prazos legais de prontuário)",
              ].map((right) => (
                <div
                  key={right}
                  className="flex items-start gap-2 rounded-2xl bg-slate-50 p-3 text-xs font-medium text-slate-700"
                >
                  <FlaticonIcon name="check-circle" className="mt-0.5 text-sm text-emerald-600" />
                  <span>{right}</span>
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-3 border-t border-slate-100 pt-6">
            <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
              <FlaticonIcon name="building" className="text-lg text-blue-600" />
              4. Controlador de Dados e Canal de Atendimento (LGPD)
            </h2>
            <p className="text-sm leading-relaxed text-slate-600">
              Para exercer qualquer um dos seus direitos previstos na Lei nº 13.709/2018 (LGPD) ou
              esclarecer dúvidas sobre o tratamento dos seus dados, entre em contato diretamente com
              a clínica pelos canais oficiais abaixo:
            </p>
            <div className="grid gap-3 pt-1 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50 p-4 text-xs text-slate-700">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Controladora
                </p>
                <p className="mt-1 text-sm font-bold text-slate-900">Clínica Espaço Saúde</p>
                <p className="mt-0.5 text-slate-600">CNPJ: 44.833.202/0001-09</p>
              </div>
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50 p-4 text-xs text-slate-700">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Atendimento & LGPD
                </p>
                <p className="mt-1">
                  WhatsApp:{" "}
                  <a
                    href="https://wa.me/5598984874087"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-bold text-[#0099cc] hover:underline"
                  >
                    (98) 98487-4087
                  </a>
                </p>
                <p className="mt-0.5">
                  Instagram:{" "}
                  <a
                    href="https://www.instagram.com/espacosaudetutoia/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-bold text-[#0099cc] hover:underline"
                  >
                    @espacosaudetutoia
                  </a>
                </p>
              </div>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}
