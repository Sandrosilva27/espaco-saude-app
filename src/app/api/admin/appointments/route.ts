import { NextResponse } from "next/server";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { serializeAppointmentDoc } from "@/lib/firebase/admin-serializers";
import { getServerSession } from "@/lib/auth/server-session";
import { SECURITY_API_HEADERS } from "@/lib/security/request-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  if (!isFirebaseAdminConfigured()) {
    return NextResponse.json(
      { error: "Serviço temporariamente indisponível." },
      { status: 503, headers: SECURITY_API_HEADERS }
    );
  }

  const session = await getServerSession();
  if (!session) {
    return NextResponse.json(
      { error: "Não autenticado." },
      { status: 401, headers: SECURITY_API_HEADERS }
    );
  }
  if (session.role !== "admin") {
    return NextResponse.json(
      { error: "Acesso restrito a administradores." },
      { status: 403, headers: SECURITY_API_HEADERS }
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
      serializeAppointmentDoc(doc.id, doc.data() as Record<string, unknown>)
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
      { status: 200, headers: SECURITY_API_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { error: "Não foi possível carregar os atendimentos no momento." },
      { status: 500, headers: SECURITY_API_HEADERS }
    );
  }
}
