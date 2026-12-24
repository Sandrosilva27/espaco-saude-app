import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { getServerSession } from "@/lib/auth/server-session";
import { sealField, unsealField } from "@/lib/security/crypto-vault";
import {
  SECURITY_API_HEADERS,
  assertSameOrigin,
  checkRateLimit,
  readSafeJsonBody,
} from "@/lib/security/request-guard";
import type { ClinicMessage } from "@/lib/firebase/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_MESSAGE_LENGTH = 1000;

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
      .collection("messages")
      .where("patientId", "==", session.uid)
      .get();

    const messages = snap.docs
      .map((doc) => {
        const data = doc.data() as Record<string, unknown>;
        return {
          id: doc.id,
          sender: data.sender === "clinic" ? "clinic" : "patient",
          senderName:
            typeof data.senderName === "string" ? data.senderName : "Equipe",
          timestamp:
            typeof data.timestamp === "string" ? data.timestamp : "",
          text: unsealField(data.text),
          read: Boolean(data.read),
          createdAtMs:
            typeof data.createdAtMs === "number" ? data.createdAtMs : 0,
        };
      })
      .sort((a, b) => a.createdAtMs - b.createdAtMs)
      .map(({ createdAtMs: _ignored, ...msg }): ClinicMessage => ({
        ...msg,
        sender: msg.sender === "clinic" ? "clinic" : "patient",
      }));

    return NextResponse.json(
      { messages },
      { status: 200, headers: SECURITY_API_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { error: "Não foi possível carregar as mensagens agora." },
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

  const rate = checkRateLimit(`patient:messages:${session.uid}`, 20, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Você enviou muitas mensagens seguidas. Aguarde um instante." },
      {
        status: 429,
        headers: {
          ...SECURITY_API_HEADERS,
          "Retry-After": String(rate.retryAfterSec),
        },
      }
    );
  }

  const bodyResult = await readSafeJsonBody<{ text?: unknown }>(request, 4096);
  if (!bodyResult.ok) {
    return NextResponse.json(
      { error: bodyResult.error },
      { status: bodyResult.status, headers: SECURITY_API_HEADERS }
    );
  }

  const rawText = bodyResult.data?.text;
  const trimmed = typeof rawText === "string" ? rawText.trim() : "";

  if (!trimmed) {
    return NextResponse.json(
      { error: "Digite uma mensagem antes de enviar." },
      { status: 400, headers: SECURITY_API_HEADERS }
    );
  }
  if (trimmed.length > MAX_MESSAGE_LENGTH) {
    return NextResponse.json(
      {
        error: `A mensagem deve ter no máximo ${MAX_MESSAGE_LENGTH} caracteres.`,
      },
      { status: 400, headers: SECURITY_API_HEADERS }
    );
  }

  try {
    const db = getAdminDb();
    const userSnap = await db.collection("users").doc(session.uid).get();
    const senderName =
      (userSnap.exists &&
        typeof userSnap.data()?.fullName === "string" &&
        userSnap.data()?.fullName.trim()) ||
      session.displayName ||
      "Paciente";

    const now = new Date();
    const formattedTime = new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    })
      .format(now)
      .replace(".", "");

    const docRef = await db.collection("messages").add({
      patientId: session.uid,
      sender: "patient",
      senderName,
      text: sealField(trimmed),
      read: false,
      timestamp: formattedTime,
      createdAtMs: now.getTime(),
      createdAt: FieldValue.serverTimestamp(),
    });

    const message: ClinicMessage = {
      id: docRef.id,
      sender: "patient",
      senderName,
      timestamp: formattedTime,
      text: trimmed,
      read: false,
    };

    return NextResponse.json(
      { message },
      { status: 201, headers: SECURITY_API_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { error: "Não foi possível enviar sua mensagem agora." },
      { status: 500, headers: SECURITY_API_HEADERS }
    );
  }
}
