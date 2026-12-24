import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { serializePatientDoc } from "@/lib/firebase/admin-serializers";
import { getServerSession } from "@/lib/auth/server-session";
import { sealField } from "@/lib/security/crypto-vault";
import {
  SECURITY_API_HEADERS,
  assertSameOrigin,
  checkRateLimit,
  isValidDocId,
  readSafeJsonBody,
} from "@/lib/security/request-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_NOTES_LENGTH = 2000;

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json(
      { error: "Solicitação não autorizada." },
      { status: 403, headers: SECURITY_API_HEADERS }
    );
  }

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

  const rate = checkRateLimit(`admin:patient-notes:${session.uid}`, 30, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Muitas alterações seguidas. Aguarde alguns segundos." },
      {
        status: 429,
        headers: {
          ...SECURITY_API_HEADERS,
          "Retry-After": String(rate.retryAfterSec),
        },
      }
    );
  }

  const { id } = await context.params;
  if (!isValidDocId(id)) {
    return NextResponse.json(
      { error: "Identificador do paciente inválido." },
      { status: 400, headers: SECURITY_API_HEADERS }
    );
  }

  const bodyResult = await readSafeJsonBody<{ notes?: unknown }>(request, 8192);
  if (!bodyResult.ok) {
    return NextResponse.json(
      { error: bodyResult.error },
      { status: bodyResult.status, headers: SECURITY_API_HEADERS }
    );
  }

  const rawNotes = bodyResult.data?.notes;
  if (typeof rawNotes !== "string") {
    return NextResponse.json(
      { error: "Informe um texto válido para as anotações." },
      { status: 400, headers: SECURITY_API_HEADERS }
    );
  }

  const trimmedNotes = rawNotes.trim();
  if (trimmedNotes.length > MAX_NOTES_LENGTH) {
    return NextResponse.json(
      {
        error: `As anotações devem ter no máximo ${MAX_NOTES_LENGTH} caracteres.`,
      },
      { status: 400, headers: SECURITY_API_HEADERS }
    );
  }

  try {
    const db = getAdminDb();
    const patientRef = db.collection("users").doc(id);
    const patientSnap = await patientRef.get();

    if (!patientSnap.exists) {
      return NextResponse.json(
        { error: "Paciente não encontrado." },
        { status: 404, headers: SECURITY_API_HEADERS }
      );
    }

    const existing = patientSnap.data() as Record<string, unknown>;
    if (existing.role !== "patient") {
      return NextResponse.json(
        { error: "Paciente não encontrado." },
        { status: 404, headers: SECURITY_API_HEADERS }
      );
    }

    const sealedNotes = trimmedNotes ? sealField(trimmedNotes) : "";
    const noteRef = db.collection("admin_patient_notes").doc(id);

    const batch = db.batch();
    batch.set(
      noteRef,
      {
        notes: sealedNotes,
        updatedBy: session.uid,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    // Remove eventual nota legada em texto claro do documento do paciente
    if ("notes" in existing || "notesUpdatedBy" in existing) {
      batch.update(patientRef, {
        notes: FieldValue.delete(),
        notesUpdatedBy: FieldValue.delete(),
        updatedAt: FieldValue.serverTimestamp(),
      });
    }

    await batch.commit();

    const updatedSnap = await patientRef.get();
    return NextResponse.json(
      {
        patient: serializePatientDoc(
          updatedSnap.id,
          (updatedSnap.data() ?? {}) as Record<string, unknown>,
          sealedNotes
        ),
      },
      { status: 200, headers: SECURITY_API_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { error: "Não foi possível salvar as anotações agora." },
      { status: 500, headers: SECURITY_API_HEADERS }
    );
  }
}
