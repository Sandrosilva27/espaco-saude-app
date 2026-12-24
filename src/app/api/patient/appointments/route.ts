import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import {
  CLINIC_PROCEDURES,
  DEFAULT_CLINIC_PROFESSIONAL,
  formatDateLabelPtBR,
} from "@/lib/clinic-catalog";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { serializeAppointmentDoc } from "@/lib/firebase/admin-serializers";
import { getServerSession } from "@/lib/auth/server-session";
import { sealField, unsealField } from "@/lib/security/crypto-vault";
import {
  SECURITY_API_HEADERS,
  assertSameOrigin,
  checkRateLimit,
  readSafeJsonBody,
} from "@/lib/security/request-guard";
import type { AppointmentCategory } from "@/lib/firebase/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_CATEGORIES = new Set<AppointmentCategory>([
  "consulta",
  "procedimento",
  "retorno",
  "avaliacao",
]);

function getTodayIsoLocal(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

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

  try {
    const db = getAdminDb();
    const snap = await db
      .collection("appointments")
      .where("patientId", "==", session.uid)
      .get();

    const appointments = snap.docs
      .map((doc) =>
        serializeAppointmentDoc(doc.id, doc.data() as Record<string, unknown>)
      )
      .sort((a, b) =>
        `${b.dateISO || ""} ${b.time || ""}`.localeCompare(
          `${a.dateISO || ""} ${a.time || ""}`
        )
      );

    return NextResponse.json(
      { appointments },
      { status: 200, headers: SECURITY_API_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { error: "Não foi possível carregar suas marcações agora." },
      { status: 500, headers: SECURITY_API_HEADERS }
    );
  }
}

export async function POST(request: NextRequest) {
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

  const rate = checkRateLimit(`patient:book:${session.uid}`, 10, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Muitas tentativas de agendamento. Aguarde alguns segundos." },
      {
        status: 429,
        headers: {
          ...SECURITY_API_HEADERS,
          "Retry-After": String(rate.retryAfterSec),
        },
      }
    );
  }

  const bodyResult = await readSafeJsonBody<{
    procedure?: unknown;
    category?: unknown;
    dateISO?: unknown;
    time?: unknown;
    notes?: unknown;
  }>(request, 8192);

  if (!bodyResult.ok) {
    return NextResponse.json(
      { error: bodyResult.error },
      { status: bodyResult.status, headers: SECURITY_API_HEADERS }
    );
  }

  const { procedure, category, dateISO, time, notes } = bodyResult.data ?? {};

  const cleanProcedure =
    typeof procedure === "string" ? procedure.trim().slice(0, 140) : "";
  const matchedProc = CLINIC_PROCEDURES.find((p) => p.name === cleanProcedure);
  const resolvedCategory: AppointmentCategory =
    matchedProc?.category ??
    (typeof category === "string" &&
    ALLOWED_CATEGORIES.has(category as AppointmentCategory)
      ? (category as AppointmentCategory)
      : "consulta");

  const cleanDateISO = typeof dateISO === "string" ? dateISO.trim() : "";
  const cleanTime = typeof time === "string" ? time.trim() : "";
  const cleanNotes =
    typeof notes === "string" ? notes.trim().slice(0, 400) : "";

  if (!cleanProcedure) {
    return NextResponse.json(
      { error: "Selecione o tipo de atendimento." },
      { status: 400, headers: SECURITY_API_HEADERS }
    );
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDateISO)) {
    return NextResponse.json(
      { error: "Selecione uma data válida." },
      { status: 400, headers: SECURITY_API_HEADERS }
    );
  }

  if (cleanDateISO < getTodayIsoLocal()) {
    return NextResponse.json(
      { error: "Escolha uma data atual ou futura." },
      { status: 400, headers: SECURITY_API_HEADERS }
    );
  }

  if (!/^\d{2}:\d{2}$/.test(cleanTime)) {
    return NextResponse.json(
      { error: "Selecione um horário válido." },
      { status: 400, headers: SECURITY_API_HEADERS }
    );
  }

  try {
    const db = getAdminDb();

    // Evita agendamento duplicado do mesmo paciente no mesmo dia e horário
    const existingSnap = await db
      .collection("appointments")
      .where("patientId", "==", session.uid)
      .get();

    const hasConflict = existingSnap.docs.some((doc) => {
      const data = doc.data();
      return (
        data.status !== "cancelada" &&
        data.dateISO === cleanDateISO &&
        data.time === cleanTime
      );
    });

    if (hasConflict) {
      return NextResponse.json(
        { error: "Você já possui uma marcação neste mesmo dia e horário." },
        { status: 409, headers: SECURITY_API_HEADERS }
      );
    }

    const userSnap = await db.collection("users").doc(session.uid).get();
    const userData = userSnap.exists
      ? ((userSnap.data() ?? {}) as Record<string, unknown>)
      : {};

    const patientName =
      (typeof userData.fullName === "string" && userData.fullName.trim()) ||
      session.displayName ||
      session.email?.split("@")[0] ||
      "Paciente";
    const plainPhone = unsealField(userData.phone);

    const newRef = db.collection("appointments").doc();
    await newRef.set({
      patientId: session.uid,
      patientName,
      patientPhone: plainPhone ? sealField(plainPhone) : "",
      professional: DEFAULT_CLINIC_PROFESSIONAL,
      procedure: cleanProcedure,
      category: resolvedCategory,
      dateISO: cleanDateISO,
      dateLabel: formatDateLabelPtBR(cleanDateISO),
      time: cleanTime,
      status: "aguardando",
      room: "Clínica Espaço Saúde",
      reminderScheduled: true,
      notes: cleanNotes ? sealField(cleanNotes) : "",
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    const createdSnap = await newRef.get();
    return NextResponse.json(
      {
        appointment: serializeAppointmentDoc(
          createdSnap.id,
          (createdSnap.data() ?? {}) as Record<string, unknown>
        ),
      },
      { status: 201, headers: SECURITY_API_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { error: "Não foi possível registrar seu agendamento agora." },
      { status: 500, headers: SECURITY_API_HEADERS }
    );
  }
}
