import { NextResponse } from "next/server";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { serializePatientDoc } from "@/lib/firebase/admin-serializers";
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
    const [patientsSnap, notesSnap] = await Promise.all([
      db.collection("users").where("role", "==", "patient").get(),
      db.collection("admin_patient_notes").get().catch(() => null),
    ]);

    const privateNotesMap = new Map<string, unknown>();
    if (notesSnap) {
      for (const noteDoc of notesSnap.docs) {
        privateNotesMap.set(noteDoc.id, noteDoc.data()?.notes);
      }
    }

    const patients = patientsSnap.docs
      .map((doc) =>
        serializePatientDoc(
          doc.id,
          doc.data() as Record<string, unknown>,
          privateNotesMap.get(doc.id)
        )
      )
      .sort((a, b) => a.fullName.localeCompare(b.fullName, "pt-BR"));

    return NextResponse.json(
      { patients },
      { status: 200, headers: SECURITY_API_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { error: "Não foi possível carregar os pacientes no momento." },
      { status: 500, headers: SECURITY_API_HEADERS }
    );
  }
}
