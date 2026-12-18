import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminDashboardClient } from "@/components/AdminDashboardClient";
import { AdminLoginGate } from "@/components/AdminLoginGate";
import { BrandLogo } from "@/components/BrandLogo";
import { getServerSession } from "@/lib/auth/server-session";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import type { Appointment } from "@/lib/firebase/types";

export const dynamic = "force-dynamic";

function serializeDoc(id: string, data: Record<string, unknown>): Appointment {
  const clean: Record<string, unknown> = { id };
  for (const [key, value] of Object.entries(data)) {
    if (
      value &&
      typeof value === "object" &&
      "toDate" in value &&
      typeof (value as { toDate: () => Date }).toDate === "function"
    ) {
      clean[key] = (value as { toDate: () => Date }).toDate().toISOString();
    } else {
      clean[key] = value;
    }
  }
  return clean as unknown as Appointment;
}

export default async function AdminPage() {
  if (!isFirebaseAdminConfigured()) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#041226] px-6 py-12 text-white">
        <BrandLogo variant="dark" />
        <div className="mt-8 w-full max-w-md rounded-[28px] border border-white/10 bg-[#091c3a] p-6 text-center shadow-2xl">
          <p className="text-xs font-bold uppercase tracking-wider text-amber-300">
            Configuração de Servidor Pendente
          </p>
          <h1 className="mt-2 text-lg font-extrabold text-white">
            Firebase Admin SDK não configurado
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-slate-300">
            Por segurança (fail-closed), o painel administrativo só é liberado quando as
            credenciais de servidor{" "}
            <code className="rounded bg-white/10 px-1.5 py-0.5 text-sky-300">
              FIREBASE_ADMIN_CLIENT_EMAIL
            </code>{" "}
            e{" "}
            <code className="rounded bg-white/10 px-1.5 py-0.5 text-sky-300">
              FIREBASE_ADMIN_PRIVATE_KEY
            </code>{" "}
            estão configuradas no servidor.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex items-center justify-center rounded-full bg-white/10 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-white/20"
          >
            Voltar ao início
          </Link>
        </div>
      </div>
    );
  }

  const session = await getServerSession();

  if (!session) {
    return <AdminLoginGate />;
  }

  if (session.role !== "admin") {
    redirect("/paciente");
  }

  const db = getAdminDb();
  let appointments: Appointment[] = [];
  let patientsCount = 0;

  try {
    let appointmentsSnap;
    try {
      appointmentsSnap = await db
        .collection("appointments")
        .orderBy("dateISO", "desc")
        .get();
    } catch {
      appointmentsSnap = await db.collection("appointments").get();
    }

    appointments = appointmentsSnap.docs.map((doc) =>
      serializeDoc(doc.id, doc.data() as Record<string, unknown>)
    );

    const patientsSnap = await db
      .collection("users")
      .where("role", "==", "patient")
      .get();
    patientsCount = patientsSnap.size;
  } catch {
    appointments = [];
    patientsCount = 0;
  }

  return (
    <AdminDashboardClient
      initialAppointments={appointments}
      initialPatientsCount={patientsCount}
      adminUser={{
        uid: session.uid,
        email: session.email,
        displayName: session.displayName,
      }}
    />
  );
}
