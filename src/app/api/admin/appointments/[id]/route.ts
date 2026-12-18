import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { getServerSession } from "@/lib/auth/server-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
};

const ALLOWED_RETURN_DAYS = [15, 30, 60, 90] as const;

function serializeDoc(id: string, data: Record<string, unknown>) {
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
  return clean;
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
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

  const { id } = await context.params;
  if (!id || !id.trim()) {
    return NextResponse.json(
      { error: "ID do atendimento inválido." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Corpo da requisição inválido." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const action =
    typeof body === "object" && body !== null && "action" in body
      ? (body as { action?: unknown }).action
      : undefined;

  const db = getAdminDb();
  const aptRef = db.collection("appointments").doc(id);
  const aptSnap = await aptRef.get();

  if (!aptSnap.exists) {
    return NextResponse.json(
      { error: "Atendimento não encontrado." },
      { status: 404, headers: NO_STORE_HEADERS }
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
        appointment: serializeDoc(
          updatedSnap.id,
          (updatedSnap.data() ?? {}) as Record<string, unknown>
        ),
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  }

  if (action === "complete_and_return") {
    const returnDays =
      typeof body === "object" && body !== null && "returnDays" in body
        ? Number((body as { returnDays?: unknown }).returnDays)
        : NaN;

    if (
      !ALLOWED_RETURN_DAYS.includes(
        returnDays as (typeof ALLOWED_RETURN_DAYS)[number]
      )
    ) {
      return NextResponse.json(
        { error: "Prazo de retorno inválido. Escolha 15, 30, 60 ou 90 dias." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const baseDateISO =
      typeof existing.dateISO === "string" && /^\d{4}-\d{2}-\d{2}$/.test(existing.dateISO)
        ? existing.dateISO
        : new Date().toISOString().slice(0, 10);

    const baseDate = new Date(`${baseDateISO}T12:00:00`);
    baseDate.setDate(baseDate.getDate() + returnDays);
    const dueISO = baseDate.toISOString().slice(0, 10);
    const dueLabel = dueISO.split("-").reverse().join("/");

    const procedureName =
      typeof existing.procedure === "string" ? existing.procedure : "Atendimento";
    const baseDateLabel =
      typeof existing.dateLabel === "string" ? existing.dateLabel : baseDateISO;

    const newReturnRef = db.collection("appointments").doc();
    const newReturnPayload = {
      patientId: existing.patientId ?? "",
      patientName: existing.patientName ?? "Paciente",
      patientPhone: existing.patientPhone ?? "",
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
      notes: `Retorno programado automaticamente pelo administrador após conclusão em ${baseDateLabel}.`,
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
        updatedAppointment: serializeDoc(
          updatedSnap.id,
          (updatedSnap.data() ?? {}) as Record<string, unknown>
        ),
        newReturnAppointment: serializeDoc(
          createdReturnSnap.id,
          (createdReturnSnap.data() ?? {}) as Record<string, unknown>
        ),
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  }

  return NextResponse.json(
    { error: "Ação administrativa inválida." },
    { status: 400, headers: NO_STORE_HEADERS }
  );
}
