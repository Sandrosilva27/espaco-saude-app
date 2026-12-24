import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { serializeAppointmentDoc } from "@/lib/firebase/admin-serializers";
import { getServerSession } from "@/lib/auth/server-session";
import {
  SECURITY_API_HEADERS,
  assertSameOrigin,
  checkRateLimit,
  isValidDocId,
} from "@/lib/security/request-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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

  const rate = checkRateLimit(
    `patient:confirm-return:${session.uid}`,
    20,
    60_000
  );
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Muitas tentativas seguidas. Aguarde alguns instantes." },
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
      { error: "Identificador inválido." },
      { status: 400, headers: SECURITY_API_HEADERS }
    );
  }

  try {
    const db = getAdminDb();
    const aptRef = db.collection("appointments").doc(id);
    const aptSnap = await aptRef.get();

    if (!aptSnap.exists) {
      return NextResponse.json(
        { error: "Agendamento não encontrado." },
        { status: 404, headers: SECURITY_API_HEADERS }
      );
    }

    const existing = (aptSnap.data() ?? {}) as Record<string, unknown>;
    if (existing.patientId !== session.uid) {
      return NextResponse.json(
        { error: "Acesso não autorizado a este agendamento." },
        { status: 403, headers: SECURITY_API_HEADERS }
      );
    }

    if (existing.status !== "retorno_pendente") {
      return NextResponse.json(
        { error: "Este retorno não está pendente de confirmação." },
        { status: 400, headers: SECURITY_API_HEADERS }
      );
    }

    await aptRef.update({
      status: "confirmada",
      reminderScheduled: true,
      updatedAt: FieldValue.serverTimestamp(),
    });

    const updatedSnap = await aptRef.get();
    return NextResponse.json(
      {
        appointment: serializeAppointmentDoc(
          updatedSnap.id,
          (updatedSnap.data() ?? {}) as Record<string, unknown>
        ),
      },
      { status: 200, headers: SECURITY_API_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { error: "Não foi possível confirmar o retorno agora." },
      { status: 500, headers: SECURITY_API_HEADERS }
    );
  }
}
