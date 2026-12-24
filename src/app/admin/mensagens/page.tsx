import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminLoginGate } from "@/components/AdminLoginGate";
import { AdminMessagesWorkspace } from "@/components/AdminMessagesWorkspace";
import { BrandLogo } from "@/components/BrandLogo";
import { getServerSession } from "@/lib/auth/server-session";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import {
  serializeAppointmentDoc,
  serializePatientDoc,
} from "@/lib/firebase/admin-serializers";
import { isValidDocId } from "@/lib/security/request-guard";
import type { Appointment, PatientProfile } from "@/lib/firebase/types";

export const dynamic = "force-dynamic";

export default async function AdminMessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ paciente?: string }>;
}) {
  if (!isFirebaseAdminConfigured()) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#041226] px-6 py-12 text-white">
        <BrandLogo variant="dark" />
        <div className="mt-8 w-full max-w-md rounded-[28px] border border-white/10 bg-[#091c3a] p-6 text-center shadow-2xl">
          <h1 className="mt-2 text-lg font-extrabold text-white">
            Mensagens temporariamente indisponíveis
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-slate-300">
            Não foi possível carregar a central de mensagens no momento. Tente
            novamente em instantes.
          </p>
          <Link
            href="/admin"
            className="mt-5 inline-flex items-center justify-center rounded-full bg-white/10 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-white/20"
          >
            Voltar ao painel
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

  const params = await searchParams;
  const rawPatientId = typeof params.paciente === "string" ? params.paciente.trim() : "";
  const initialPatientId = isValidDocId(rawPatientId) ? rawPatientId : null;

  const db = getAdminDb();
  let patients: PatientProfile[] = [];
  let appointments: Appointment[] = [];

  try {
    const [patientsSnap, notesSnap, appointmentsSnap] = await Promise.all([
      db.collection("users").where("role", "==", "patient").get(),
      db.collection("admin_patient_notes").get().catch(() => null),
      db
        .collection("appointments")
        .orderBy("dateISO", "desc")
        .get()
        .catch(() => db.collection("appointments").get()),
    ]);

    const privateNotesMap = new Map<string, unknown>();
    if (notesSnap) {
      for (const noteDoc of notesSnap.docs) {
        privateNotesMap.set(noteDoc.id, noteDoc.data()?.notes);
      }
    }

    patients = patientsSnap.docs
      .map((doc) =>
        serializePatientDoc(
          doc.id,
          doc.data() as Record<string, unknown>,
          privateNotesMap.get(doc.id)
        )
      )
      .sort((a, b) => a.fullName.localeCompare(b.fullName, "pt-BR"));

    appointments = appointmentsSnap.docs.map((doc) =>
      serializeAppointmentDoc(doc.id, doc.data() as Record<string, unknown>)
    );
  } catch {
    patients = [];
    appointments = [];
  }

  return (
    <AdminMessagesWorkspace
      initialPatients={patients}
      initialAppointments={appointments}
      initialPatientId={initialPatientId}
      adminUser={{
        uid: session.uid,
        email: session.email,
        displayName: session.displayName,
      }}
    />
  );
}
