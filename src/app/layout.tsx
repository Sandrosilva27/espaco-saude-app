import type { Metadata } from "next";
import "@flaticon/flaticon-uicons/css/solid/rounded.css";
import "@flaticon/flaticon-uicons/css/regular/rounded.css";
import "./globals.css";
import { LgpdCookieBanner } from "@/components/LgpdCookieBanner";
import { AuthProvider } from "@/components/AuthProvider";

export const metadata: Metadata = {
  title: "Clínica Espaço Saúde — Cuidando de você e da sua família",
  description:
    "Plataforma digital da Clínica Espaço Saúde para agendamento de consultas, cronograma visual individual e controle automatizado de retornos.",
  icons: {
    icon: "/brand/emblem.png",
    apple: "/brand/emblem.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
        />
      </head>
      <body className="min-h-screen bg-[#f5f8ff] text-slate-900 antialiased selection:bg-blue-600 selection:text-white">
        <AuthProvider>
          {children}
          <LgpdCookieBanner />
        </AuthProvider>
      </body>
    </html>
  );
}
