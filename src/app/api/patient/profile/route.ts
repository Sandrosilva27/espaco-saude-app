import { NextRequest, NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { serializePatientDoc } from "@/lib/firebase/admin-serializers";
import { getServerSession } from "@/lib/auth/server-session";
import {
  SENSITIVE_PATIENT_FIELDS,
  sealObjectFields,
} from "@/lib/security/crypto-vault";
import {
  SECURITY_API_HEADERS,
  assertSameOrigin,
  checkRateLimit,
  readSafeJsonBody,
} from "@/lib/security/request-guard";
import { isValidCPF, isValidEmail } from "@/lib/validators";
import type { LgpdConsent, PatientProfile } from "@/lib/firebase/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "ES";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function sanitizeString(value: unknown, maxLength: number): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLength);
}

function stripInternalNotes(profile: PatientProfile): PatientProfile {
  return {
    ...profile,
    notes: "",
  };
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
    const docSnap = await db.collection("users").doc(session.uid).get();

    if (!docSnap.exists) {
      const fallbackName =
        session.displayName || session.email?.split("@")[0] || "Paciente";
      const emptyProfile: PatientProfile = {
        id: session.uid,
        role: session.role,
        fullName: fallbackName,
        cpf: "",
        email: session.email ?? "",
        phone: "",
        birthDate: "",
        avatarInitials: getInitials(fallbackName),
        bloodType: "",
        allergies: "",
        medications: "",
        healthPlan: "",
        emergencyContactName: "",
        emergencyContactPhone: "",
        address: "",
        notes: "",
        lgpdConsent: {
          acceptedTerms: true,
          acceptedHealthDataProcessing: true,
          acceptedPushNotifications: false,
          consentedAt: "",
          policyVersion: "2026.1",
        },
      };

      return NextResponse.json(
        { profile: emptyProfile },
        { status: 200, headers: SECURITY_API_HEADERS }
      );
    }

    const serialized = serializePatientDoc(
      docSnap.id,
      (docSnap.data() ?? {}) as Record<string, unknown>
    );

    // Garante que o papel confiável venha da sessão e que notas internas nunca sejam expostas ao paciente
    return NextResponse.json(
      {
        profile: stripInternalNotes({
          ...serialized,
          role: session.role,
        }),
      },
      { status: 200, headers: SECURITY_API_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { error: "Não foi possível carregar sua ficha agora." },
      { status: 500, headers: SECURITY_API_HEADERS }
    );
  }
}

export async function PUT(request: NextRequest) {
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

  const rate = checkRateLimit(`patient:profile:${session.uid}`, 20, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Muitas alterações seguidas. Aguarde alguns instantes." },
      {
        status: 429,
        headers: {
          ...SECURITY_API_HEADERS,
          "Retry-After": String(rate.retryAfterSec),
        },
      }
    );
  }

  const bodyResult = await readSafeJsonBody<Record<string, unknown>>(
    request,
    12_288
  );
  if (!bodyResult.ok) {
    return NextResponse.json(
      { error: bodyResult.error },
      { status: bodyResult.status, headers: SECURITY_API_HEADERS }
    );
  }

  const body = bodyResult.data ?? {};
  const fullName = sanitizeString(body.fullName, 120);
  const cpf = sanitizeString(body.cpf, 20);
  const email = sanitizeString(body.email, 160) || (session.email ?? "");
  const phone = sanitizeString(body.phone, 24);
  const birthDate = sanitizeString(body.birthDate, 12);
  const bloodType = sanitizeString(body.bloodType, 8);
  const allergies = sanitizeString(body.allergies, 300);
  const medications = sanitizeString(body.medications, 400);
  const healthPlan = sanitizeString(body.healthPlan, 120);
  const emergencyContactName = sanitizeString(body.emergencyContactName, 120);
  const emergencyContactPhone = sanitizeString(body.emergencyContactPhone, 24);
  const address = sanitizeString(body.address, 260);

  if (cpf && !isValidCPF(cpf)) {
    return NextResponse.json(
      { error: "CPF inválido. Verifique os dígitos informados." },
      { status: 400, headers: SECURITY_API_HEADERS }
    );
  }
  if (email && !isValidEmail(email)) {
    return NextResponse.json(
      { error: "Informe um endereço de e-mail válido." },
      { status: 400, headers: SECURITY_API_HEADERS }
    );
  }
  if (birthDate && !/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
    return NextResponse.json(
      { error: "Data de nascimento inválida." },
      { status: 400, headers: SECURITY_API_HEADERS }
    );
  }

  const rawConsent =
    body.lgpdConsent && typeof body.lgpdConsent === "object"
      ? (body.lgpdConsent as Partial<LgpdConsent>)
      : undefined;

  try {
    const db = getAdminDb();
    const userRef = db.collection("users").doc(session.uid);
    const existingSnap = await userRef.get();
    const existingData = existingSnap.exists
      ? ((existingSnap.data() ?? {}) as Record<string, unknown>)
      : null;

    // Bloqueia elevação de privilégio: preserva role existente ou cria como 'patient'
    const resolvedRole =
      existingData?.role === "admin" ? "admin" : "patient";

    const resolvedName =
      fullName ||
      (typeof existingData?.fullName === "string"
        ? existingData.fullName
        : "") ||
      session.displayName ||
      email.split("@")[0] ||
      "Paciente";

    const existingConsent =
      existingData?.lgpdConsent &&
      typeof existingData.lgpdConsent === "object"
        ? (existingData.lgpdConsent as Partial<LgpdConsent>)
        : undefined;

    const lgpdConsent: LgpdConsent = {
      acceptedTerms: Boolean(
        existingConsent?.acceptedTerms ?? rawConsent?.acceptedTerms ?? true
      ),
      acceptedHealthDataProcessing: Boolean(
        existingConsent?.acceptedHealthDataProcessing ??
          rawConsent?.acceptedHealthDataProcessing ??
          true
      ),
      acceptedPushNotifications: Boolean(
        rawConsent?.acceptedPushNotifications ??
          existingConsent?.acceptedPushNotifications ??
          false
      ),
      consentedAt:
        typeof existingConsent?.consentedAt === "string" &&
        existingConsent.consentedAt
          ? existingConsent.consentedAt
          : typeof rawConsent?.consentedAt === "string" &&
            rawConsent.consentedAt
          ? rawConsent.consentedAt
          : new Date().toISOString(),
      policyVersion: "2026.1",
    };

    const plaintextFields: Record<string, unknown> = {
      id: session.uid,
      role: resolvedRole,
      fullName: resolvedName,
      cpf,
      email,
      phone,
      birthDate,
      avatarInitials: getInitials(resolvedName),
      bloodType,
      allergies,
      medications,
      healthPlan,
      emergencyContactName,
      emergencyContactPhone,
      address,
      lgpdConsent,
    };

    const sealedPayload = sealObjectFields(
      plaintextFields,
      SENSITIVE_PATIENT_FIELDS
    );

    await userRef.set(
      {
        ...sealedPayload,
        ...(existingSnap.exists
          ? {}
          : { createdAt: FieldValue.serverTimestamp() }),
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    const updatedSnap = await userRef.get();
    const serialized = serializePatientDoc(
      updatedSnap.id,
      (updatedSnap.data() ?? {}) as Record<string, unknown>
    );

    return NextResponse.json(
      { profile: stripInternalNotes(serialized) },
      { status: 200, headers: SECURITY_API_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { error: "Não foi possível salvar sua ficha agora. Tente novamente." },
      { status: 500, headers: SECURITY_API_HEADERS }
    );
  }
}
