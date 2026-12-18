import { NextResponse } from "next/server";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { getServerSession } from "@/lib/auth/server-session";
import type { Appointment } from "@/lib/firebase/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
};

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

export async function GET() {
  if (!isFirebaseAdminConfigured()) {
    return NextResponse.json(
      { error: "Firebase Admin não configurado no servidor." },
      { status: 503, headers: NO_STORE_HEADERS }
    );
  }

  const session = await getServerSession();
  if (!session) {
    return NextResponse.json(
      { error: "Não autenticado." },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }
  if (session.role !== "admin") {
    return NextResponse.json(
      { error: "Acesso restrito a administradores." },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const db = getAdminDb();
    let appointmentsSnap;
    try {
      appointmentsSnap = await db
        .collection("appointments")
        .orderBy("dateISO", "desc")
        .get();
    } catch {
      appointmentsSnap = await db.collection("appointments").get();
    }

    const appointments = appointmentsSnap.docs.map((doc) =>
      serializeDoc(doc.id, doc.data() as Record<string, unknown>)
    );

    const patientsSnap = await db
      .collection("users")
      .where("role", "==", "patient")
      .get();

    return NextResponse.json(
      {
        appointments,
        patientsCount: patientsSnap.size,
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { error: "Erro ao consultar atendimentos no servidor." },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
