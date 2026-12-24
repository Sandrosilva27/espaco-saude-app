import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { serializeAppointmentDoc } from "@/lib/firebase/admin-serializers";
import { getServerSession } from "@/lib/auth/server-session";
import { sealField, unsealField } from "@/lib/security/crypto-vault";
import {
  SECURITY_API_HEADERS,
  assertSameOrigin,
  checkRateLimit,
  isValidDocId,
  readSafeJsonBody,
} from "@/lib/security/request-guard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_RETURN_DAYS = [15, 30, 60, 90] as const;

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

  const rate = checkRateLimit(`admin:appointments:${session.uid}`, 60, 60_000);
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
      { error: "ID do atendimento inválido." },
      { status: 400, headers: SECURITY_API_HEADERS }
    );
  }

  const bodyResult = await readSafeJsonBody<{
    action?: unknown;
    returnDays?: unknown;
  }>(request, 4096);
  if (!bodyResult.ok) {
    return NextResponse.json(
      { error: bodyResult.error },
      { status: bodyResult.status, headers: SECURITY_API_HEADERS }
    );
  }

  const action = bodyResult.data?.action;

  const db = getAdminDb();
  const aptRef = db.collection("appointments").doc(id);
  const aptSnap = await aptRef.get();

  if (!aptSnap.exists) {
    return NextResponse.json(
      { error: "Atendimento não encontrado." },
      { status: 404, headers: SECURITY_API_HEADERS }
    );
  }

  const existing = aptSnap.data() as Record<string, unknown>;

  if (action === "confirm") {
    await aptRef.update({
      status: "confirmada",
      reminderScheduled: true,
      confirmedBy: session.uid,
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
  }

  if (action === "complete_and_return") {
    const returnDays = Number(bodyResult.data?.returnDays);

    if (
      !ALLOWED_RETURN_DAYS.includes(
        returnDays as (typeof ALLOWED_RETURN_DAYS)[number]
      )
    ) {
      return NextResponse.json(
        { error: "Prazo de retorno inválido. Escolha 15, 30, 60 ou 90 dias." },
        { status: 400, headers: SECURITY_API_HEADERS }
      );
    }

    const baseDateISO =
      typeof existing.dateISO === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(existing.dateISO)
        ? existing.dateISO
        : new Date().toISOString().slice(0, 10);

    const baseDate = new Date(`${baseDateISO}T12:00:00`);
    baseDate.setDate(baseDate.getDate() + returnDays);
    const dueISO = baseDate.toISOString().slice(0, 10);
    const dueLabel = dueISO.split("-").reverse().join("/");

    const procedureName =
      typeof existing.procedure === "string"
        ? existing.procedure
        : "Atendimento";
    const baseDateLabel =
      typeof existing.dateLabel === "string" ? existing.dateLabel : baseDateISO;

    const plainPhone = unsealField(existing.patientPhone);
    const returnNote = `Retorno programado automaticamente pelo administrador após conclusão em ${baseDateLabel}.`;

    const newReturnRef = db.collection("appointments").doc();
    const newReturnPayload = {
      patientId: existing.patientId ?? "",
      patientName: existing.patientName ?? "Paciente",
      patientPhone: plainPhone ? sealField(plainPhone) : "",
      professional: existing.professional ?? null,
      procedure: `Retorno (${returnDays} dias) — ${procedureName}`,
      category: "retorno",
      dateISO: dueISO,
      dateLabel: `Retorno previsto • ${dueLabel}`,
      time: existing.time ?? "09:00",
      status: "retorno_pendente",
      room: existing.room ?? "Consultório",
      returnDueDate: dueISO,
      reminderScheduled: true,
      notes: sealField(returnNote),
      createdBy: session.uid,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    };

    const batch = db.batch();
    batch.update(aptRef, {
      status: "realizada",
      returnDueDate: dueISO,
      completedBy: session.uid,
      updatedAt: FieldValue.serverTimestamp(),
    });
    batch.set(newReturnRef, newReturnPayload);
    await batch.commit();

    const [updatedSnap, createdReturnSnap] = await Promise.all([
      aptRef.get(),
      newReturnRef.get(),
    ]);

    return NextResponse.json(
      {
        updatedAppointment: serializeAppointmentDoc(
          updatedSnap.id,
          (updatedSnap.data() ?? {}) as Record<string, unknown>
        ),
        newReturnAppointment: serializeAppointmentDoc(
          createdReturnSnap.id,
          (createdReturnSnap.data() ?? {}) as Record<string, unknown>
        ),
      },
      { status: 200, headers: SECURITY_API_HEADERS }
    );
  }

  return NextResponse.json(
    { error: "Ação administrativa inválida." },
    { status: 400, headers: SECURITY_API_HEADERS }
  );
}
