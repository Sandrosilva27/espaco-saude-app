import type { Appointment, LgpdConsent, PatientProfile } from "./types";
import {
  SENSITIVE_APPOINTMENT_FIELDS,
  SENSITIVE_PATIENT_FIELDS,
  unsealField,
  unsealObjectFields,
} from "@/lib/security/crypto-vault";

function toIsoString(value: unknown): string | undefined {
  if (!value) return undefined;
  if (typeof value === "string") return value;
  if (
    typeof value === "object" &&
    "toDate" in value &&
    typeof (value as { toDate: () => Date }).toDate === "function"
  ) {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  return undefined;
}

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "ES";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function serializeDoc(
  id: string,
  data: Record<string, unknown>
): Record<string, unknown> {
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

export function serializeAppointmentDoc(
  id: string,
  data: Record<string, unknown>
): Appointment {
  const serialized = serializeDoc(id, data);
  const unsealed = unsealObjectFields(serialized, SENSITIVE_APPOINTMENT_FIELDS);
  return unsealed as unknown as Appointment;
}

export function serializePatientDoc(
  id: string,
  data: Record<string, unknown>,
  privateNotes?: unknown
): PatientProfile {
  const unsealed = unsealObjectFields(data, SENSITIVE_PATIENT_FIELDS);
  const fullName =
    typeof unsealed.fullName === "string" ? unsealed.fullName.trim() : "";
  const email = typeof unsealed.email === "string" ? unsealed.email.trim() : "";
  const rawConsent =
    data.lgpdConsent && typeof data.lgpdConsent === "object"
      ? (data.lgpdConsent as Partial<LgpdConsent>)
      : undefined;

  const lgpdConsent: LgpdConsent = {
    acceptedTerms: Boolean(rawConsent?.acceptedTerms ?? true),
    acceptedHealthDataProcessing: Boolean(
      rawConsent?.acceptedHealthDataProcessing ?? true
    ),
    acceptedPushNotifications: Boolean(
      rawConsent?.acceptedPushNotifications ?? false
    ),
    consentedAt: toIsoString(rawConsent?.consentedAt) ?? "",
    policyVersion:
      typeof rawConsent?.policyVersion === "string"
        ? rawConsent.policyVersion
        : "2026.1",
  };

  const resolvedNotes =
    privateNotes !== undefined
      ? unsealField(privateNotes)
      : unsealField(data.notes);

  return {
    id,
    role: data.role === "admin" ? "admin" : "patient",
    fullName: fullName || email.split("@")[0] || "Paciente",
    cpf: typeof unsealed.cpf === "string" ? unsealed.cpf : "",
    email,
    phone: typeof unsealed.phone === "string" ? unsealed.phone : "",
    birthDate: typeof unsealed.birthDate === "string" ? unsealed.birthDate : "",
    avatarInitials:
      typeof data.avatarInitials === "string" && data.avatarInitials.trim()
        ? data.avatarInitials.trim().toUpperCase()
        : getInitials(fullName || email || "ES"),
    bloodType: typeof unsealed.bloodType === "string" ? unsealed.bloodType : "",
    allergies: typeof unsealed.allergies === "string" ? unsealed.allergies : "",
    medications:
      typeof unsealed.medications === "string" ? unsealed.medications : "",
    healthPlan:
      typeof unsealed.healthPlan === "string" ? unsealed.healthPlan : "",
    emergencyContactName:
      typeof unsealed.emergencyContactName === "string"
        ? unsealed.emergencyContactName
        : "",
    emergencyContactPhone:
      typeof unsealed.emergencyContactPhone === "string"
        ? unsealed.emergencyContactPhone
        : "",
    address: typeof unsealed.address === "string" ? unsealed.address : "",
    notes: resolvedNotes,
    lgpdConsent,
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}
