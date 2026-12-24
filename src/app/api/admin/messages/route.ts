import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { getServerSession, type ServerSession } from "@/lib/auth/server-session";
import { sealField, unsealField } from "@/lib/security/crypto-vault";
import {
  SECURITY_API_HEADERS,
  assertSameOrigin,
  checkRateLimit,
  isValidDocId,
  readSafeJsonBody,
} from "@/lib/security/request-guard";
import type {
  AdminMessageThread,
  ClinicMessage,
  UnreadMessageSummary,
} from "@/lib/firebase/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_MESSAGE_LENGTH = 1000;
const BATCH_CHUNK_SIZE = 450;

function sanitizeMessageText(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function formatMessageTimestamp(date: Date): string {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  })
    .format(date)
    .replace(".", "");
}

function buildInitials(name: string): string {
  const cleaned = name.trim();
  if (!cleaned) return "PA";
  return (
    cleaned
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "PA"
  );
}

async function authorizeAdmin(): Promise<
  { ok: true; session: ServerSession } | { ok: false; response: NextResponse }
> {
  if (!isFirebaseAdminConfigured()) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Serviço temporariamente indisponível." },
        { status: 503, headers: SECURITY_API_HEADERS }
      ),
    };
  }

  const session = await getServerSession();
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Não autenticado." },
        { status: 401, headers: SECURITY_API_HEADERS }
      ),
    };
  }

  if (session.role !== "admin") {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Acesso restrito a administradores." },
        { status: 403, headers: SECURITY_API_HEADERS }
      ),
    };
  }

  return { ok: true, session };
}

export async function GET(request: NextRequest) {
  const auth = await authorizeAdmin();
  if (!auth.ok) return auth.response;

  const summaryOnly = request.nextUrl.searchParams.get("summary") === "1";
  const patientIdFilter = request.nextUrl.searchParams.get("patientId")?.trim();
  if (patientIdFilter && !isValidDocId(patientIdFilter)) {
    return NextResponse.json(
      { error: "Identificador do paciente inválido." },
      { status: 400, headers: SECURITY_API_HEADERS }
    );
  }

  try {
    const db = getAdminDb();

    if (summaryOnly) {
      const snap = await db
        .collection("messages")
        .where("sender", "==", "patient")
        .get();

      const unreadDocs = snap.docs.filter(
        (doc) => doc.data()?.read !== true
      );
      const totalUnread = unreadDocs.length;

      let latestUnread: UnreadMessageSummary | null = null;
      if (unreadDocs.length > 0) {
        const newestDoc = unreadDocs.reduce((best, curr) => {
          const bestMs =
            typeof best.data()?.createdAtMs === "number"
              ? (best.data().createdAtMs as number)
              : 0;
          const currMs =
            typeof curr.data()?.createdAtMs === "number"
              ? (curr.data().createdAtMs as number)
              : 0;
          return currMs > bestMs ? curr : best;
        });

        const data = newestDoc.data() as Record<string, unknown>;
        const pid = typeof data.patientId === "string" ? data.patientId : "";
        let patientName =
          typeof data.senderName === "string" && data.senderName.trim()
            ? data.senderName.trim()
            : "Paciente";

        if (pid && isValidDocId(pid)) {
          const userSnap = await db.collection("users").doc(pid).get().catch(() => null);
          const dbName = userSnap?.exists ? userSnap.data()?.fullName : null;
          if (typeof dbName === "string" && dbName.trim()) {
            patientName = dbName.trim();
          }
        }

        latestUnread = {
          id: newestDoc.id,
          patientId: pid,
          patientName,
          text: unsealField(data.text),
          timestamp: typeof data.timestamp === "string" ? data.timestamp : "",
          createdAtMs: typeof data.createdAtMs === "number" ? data.createdAtMs : 0,
        };
      }

      return NextResponse.json(
        { totalUnread, latestUnread },
        { status: 200, headers: SECURITY_API_HEADERS }
      );
    }

    const [patientsSnap, messagesSnap] = await Promise.all([
      db.collection("users").where("role", "==", "patient").get(),
      patientIdFilter
        ? db
            .collection("messages")
            .where("patientId", "==", patientIdFilter)
            .get()
        : db.collection("messages").get(),
    ]);

    const patientsMap = new Map<
      string,
      {
        fullName: string;
        avatarInitials: string;
        phone: string;
        email: string;
      }
    >();

    for (const doc of patientsSnap.docs) {
      const data = doc.data() as Record<string, unknown>;
      const fullName =
        typeof data.fullName === "string" && data.fullName.trim()
          ? data.fullName.trim()
          : "Paciente";
      const avatarInitials =
        typeof data.avatarInitials === "string" && data.avatarInitials.trim()
          ? data.avatarInitials.trim()
          : buildInitials(fullName);
      const phone = unsealField(data.phone);
      const email = typeof data.email === "string" ? data.email : "";

      patientsMap.set(doc.id, {
        fullName,
        avatarInitials,
        phone,
        email,
      });
    }

    const grouped = new Map<string, ClinicMessage[]>();
    for (const doc of messagesSnap.docs) {
      const data = doc.data() as Record<string, unknown>;
      const pid = typeof data.patientId === "string" ? data.patientId : "";
      if (!pid) continue;

      const message: ClinicMessage = {
        id: doc.id,
        patientId: pid,
        sender: data.sender === "clinic" ? "clinic" : "patient",
        senderName:
          typeof data.senderName === "string"
            ? data.senderName
            : data.sender === "clinic"
            ? "Equipe Clínica Espaço Saúde"
            : patientsMap.get(pid)?.fullName ?? "Paciente",
        timestamp: typeof data.timestamp === "string" ? data.timestamp : "",
        text: unsealField(data.text),
        read: Boolean(data.read),
        createdAtMs: typeof data.createdAtMs === "number" ? data.createdAtMs : 0,
      };

      const existing = grouped.get(pid);
      if (existing) {
        existing.push(message);
      } else {
        grouped.set(pid, [message]);
      }
    }

    const threads: AdminMessageThread[] = [];
    let latestUnread: UnreadMessageSummary | null = null;

    for (const [patientId, rawMessages] of grouped.entries()) {
      const messages = rawMessages.sort(
        (a, b) => (a.createdAtMs ?? 0) - (b.createdAtMs ?? 0)
      );
      if (messages.length === 0) continue;

      const lastMsg = messages[messages.length - 1];
      const profile = patientsMap.get(patientId);
      const fallbackName =
        messages.find((m) => m.sender === "patient")?.senderName || "Paciente";
      const patientName = profile?.fullName || fallbackName;
      const unreadMessages = messages.filter(
        (m) => m.sender === "patient" && !m.read
      );

      for (const unread of unreadMessages) {
        const ms = unread.createdAtMs ?? 0;
        if (!latestUnread || ms > latestUnread.createdAtMs) {
          latestUnread = {
            id: unread.id,
            patientId,
            patientName,
            text: unread.text,
            timestamp: unread.timestamp,
            createdAtMs: ms,
          };
        }
      }

      threads.push({
        patientId,
        patientName,
        patientInitials: profile?.avatarInitials || buildInitials(patientName),
        patientPhone: profile?.phone || "",
        patientEmail: profile?.email || "",
        unreadCount: unreadMessages.length,
        lastMessageText: lastMsg.text,
        lastMessageTimestamp: lastMsg.timestamp,
        lastMessageSender: lastMsg.sender,
        lastMessageAtMs: lastMsg.createdAtMs ?? 0,
        messages,
      });
    }

    threads.sort((a, b) => b.lastMessageAtMs - a.lastMessageAtMs);
    const totalUnread = threads.reduce((acc, t) => acc + t.unreadCount, 0);

    return NextResponse.json(
      { threads, totalUnread, latestUnread },
      { status: 200, headers: SECURITY_API_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { error: "Não foi possível carregar as mensagens no momento." },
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

  const auth = await authorizeAdmin();
  if (!auth.ok) return auth.response;
  const { session } = auth;

  const rate = checkRateLimit(`admin:messages:${session.uid}`, 40, 60_000);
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

  const bodyResult = await readSafeJsonBody<{
    patientId?: unknown;
    text?: unknown;
  }>(request, 4096);
  if (!bodyResult.ok) {
    return NextResponse.json(
      { error: bodyResult.error },
      { status: bodyResult.status, headers: SECURITY_API_HEADERS }
    );
  }

  const patientId =
    typeof bodyResult.data?.patientId === "string"
      ? bodyResult.data.patientId.trim()
      : "";
  if (!isValidDocId(patientId)) {
    return NextResponse.json(
      { error: "Identificador do paciente inválido." },
      { status: 400, headers: SECURITY_API_HEADERS }
    );
  }

  const trimmed = sanitizeMessageText(bodyResult.data?.text);
  if (!trimmed) {
    return NextResponse.json(
      { error: "Digite uma resposta antes de enviar." },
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
    const patientSnap = await db.collection("users").doc(patientId).get();
    if (!patientSnap.exists || patientSnap.data()?.role !== "patient") {
      return NextResponse.json(
        { error: "Paciente não encontrado." },
        { status: 404, headers: SECURITY_API_HEADERS }
      );
    }

    const senderName = session.displayName?.trim()
      ? `${session.displayName.trim()} • Equipe`
      : "Equipe Clínica Espaço Saúde";

    const now = new Date();
    const timestamp = formatMessageTimestamp(now);
    const createdAtMs = now.getTime();

    const [docRef, patientMessagesSnap] = await Promise.all([
      db.collection("messages").add({
        patientId,
        sender: "clinic",
        senderName,
        text: sealField(trimmed),
        read: false,
        timestamp,
        createdAtMs,
        createdAt: FieldValue.serverTimestamp(),
        repliedByUid: session.uid,
      }),
      db.collection("messages").where("patientId", "==", patientId).get(),
    ]);

    const unreadPatientDocs = patientMessagesSnap.docs.filter((doc) => {
      const data = doc.data() as Record<string, unknown>;
      return data.sender === "patient" && data.read !== true;
    });

    for (let i = 0; i < unreadPatientDocs.length; i += BATCH_CHUNK_SIZE) {
      const chunk = unreadPatientDocs.slice(i, i + BATCH_CHUNK_SIZE);
      const batch = db.batch();
      for (const doc of chunk) {
        batch.update(doc.ref, {
          read: true,
          readAt: FieldValue.serverTimestamp(),
          readByUid: session.uid,
        });
      }
      await batch.commit();
    }

    const message: ClinicMessage = {
      id: docRef.id,
      patientId,
      sender: "clinic",
      senderName,
      timestamp,
      text: trimmed,
      read: false,
      createdAtMs,
    };

    return NextResponse.json(
      { message },
      { status: 201, headers: SECURITY_API_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { error: "Não foi possível enviar sua resposta agora." },
      { status: 500, headers: SECURITY_API_HEADERS }
    );
  }
}

export async function PATCH(request: NextRequest) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json(
      { error: "Solicitação não autorizada." },
      { status: 403, headers: SECURITY_API_HEADERS }
    );
  }

  const auth = await authorizeAdmin();
  if (!auth.ok) return auth.response;
  const { session } = auth;

  const rate = checkRateLimit(
    `admin:messages-read:${session.uid}`,
    60,
    60_000
  );
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Muitas solicitações seguidas. Aguarde um instante." },
      {
        status: 429,
        headers: {
          ...SECURITY_API_HEADERS,
          "Retry-After": String(rate.retryAfterSec),
        },
      }
    );
  }

  const bodyResult = await readSafeJsonBody<{ patientId?: unknown }>(
    request,
    1024
  );
  if (!bodyResult.ok) {
    return NextResponse.json(
      { error: bodyResult.error },
      { status: bodyResult.status, headers: SECURITY_API_HEADERS }
    );
  }

  const patientId =
    typeof bodyResult.data?.patientId === "string"
      ? bodyResult.data.patientId.trim()
      : "";
  if (!isValidDocId(patientId)) {
    return NextResponse.json(
      { error: "Identificador do paciente inválido." },
      { status: 400, headers: SECURITY_API_HEADERS }
    );
  }

  try {
    const db = getAdminDb();
    const snap = await db
      .collection("messages")
      .where("patientId", "==", patientId)
      .get();

    const unreadDocs = snap.docs.filter((doc) => {
      const data = doc.data() as Record<string, unknown>;
      return data.sender === "patient" && data.read !== true;
    });

    for (let i = 0; i < unreadDocs.length; i += BATCH_CHUNK_SIZE) {
      const chunk = unreadDocs.slice(i, i + BATCH_CHUNK_SIZE);
      const batch = db.batch();
      for (const doc of chunk) {
        batch.update(doc.ref, {
          read: true,
          readAt: FieldValue.serverTimestamp(),
          readByUid: session.uid,
        });
      }
      await batch.commit();
    }

    return NextResponse.json(
      { markedCount: unreadDocs.length },
      { status: 200, headers: SECURITY_API_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { error: "Não foi possível marcar as mensagens como lidas." },
      { status: 500, headers: SECURITY_API_HEADERS }
    );
  }
}
