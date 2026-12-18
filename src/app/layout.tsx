import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "@flaticon/flaticon-uicons/css/solid/rounded.css";
import "@flaticon/flaticon-uicons/css/regular/rounded.css";
import "./globals.css";
import { PreviewModeBar } from "@/components/PreviewModeBar";
import { LgpdCookieBanner } from "@/components/LgpdCookieBanner";
import { AuthProvider } from "@/components/AuthProvider";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  weight: ["400", "500", "600", "700", "800"],
});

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
    <html lang="pt-BR" className={plusJakarta.variable}>
      <body className="min-h-screen bg-[#f5f8ff] text-slate-900 antialiased selection:bg-blue-600 selection:text-white">
        <AuthProvider>
          <PreviewModeBar />
          {children}
          <LgpdCookieBanner />
        </AuthProvider>
      </body>
    </html>
  );
}
