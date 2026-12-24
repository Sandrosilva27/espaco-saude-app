import crypto from "node:crypto";

if (typeof window !== "undefined") {
  throw new Error("crypto-vault só pode ser executado no servidor.");
}

const ENVELOPE_PREFIX = "enc:v1:";
const HKDF_SALT = Buffer.from("espacosaude-vault-salt-v1", "utf8");
const HKDF_INFO = Buffer.from("espacosaude-field-enc-v1", "utf8");

const derivedKeyCache = new Map<string, Buffer>();

function getPrimaryKeyMaterial(): string {
  const dedicated = process.env.DATA_ENCRYPTION_KEY?.trim();
  if (dedicated) return dedicated;

  const fallback = process.env.FIREBASE_ADMIN_PRIVATE_KEY?.trim();
  if (fallback) return fallback;

  return "";
}

function getFallbackKeyMaterial(): string {
  return process.env.FIREBASE_ADMIN_PRIVATE_KEY?.trim() || "";
}

function deriveKey(material: string): Buffer {
  const cached = derivedKeyCache.get(material);
  if (cached) return cached;

  const derived = crypto.hkdfSync(
    "sha256",
    Buffer.from(material, "utf8"),
    HKDF_SALT,
    HKDF_INFO,
    32
  );
  const key = Buffer.from(derived);
  derivedKeyCache.set(material, key);
  return key;
}

function getPrimaryKey(): Buffer | null {
  const material = getPrimaryKeyMaterial();
  if (!material) return null;
  return deriveKey(material);
}

function getDecryptKeys(): Buffer[] {
  const materials: string[] = [];
  const primary = getPrimaryKeyMaterial();
  const fallback = getFallbackKeyMaterial();

  if (primary) materials.push(primary);
  if (fallback && fallback !== primary) materials.push(fallback);

  return materials.map((material) => deriveKey(material));
}

export function isVaultAvailable(): boolean {
  return Boolean(getPrimaryKeyMaterial());
}

export function sealField(plaintext: string): string {
  if (typeof plaintext !== "string") return "";
  if (plaintext.trim().length === 0) return "";
  if (plaintext.startsWith(ENVELOPE_PREFIX)) return plaintext;

  const key = getPrimaryKey();
  if (!key) {
    throw new Error("Chave de encapsulamento indisponível.");
  }

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return `${ENVELOPE_PREFIX}${iv.toString("base64url")}:${authTag.toString("base64url")}:${encrypted.toString("base64url")}`;
}

export function unsealField(value: unknown): string {
  if (typeof value !== "string") return "";
  if (!value.startsWith(ENVELOPE_PREFIX)) {
    // Retrocompatibilidade com registros legados em texto claro
    return value;
  }

  const keys = getDecryptKeys();
  if (keys.length === 0) return "";

  const body = value.slice(ENVELOPE_PREFIX.length);
  const parts = body.split(":");
  if (parts.length !== 3) return "";

  const [ivB64, authTagB64, ciphertextB64] = parts;
  const iv = Buffer.from(ivB64, "base64url");
  const authTag = Buffer.from(authTagB64, "base64url");
  const ciphertext = Buffer.from(ciphertextB64, "base64url");

  if (iv.length !== 12 || authTag.length !== 16) return "";

  for (const key of keys) {
    try {
      const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
      decipher.setAuthTag(authTag);
      const decrypted = Buffer.concat([
        decipher.update(ciphertext),
        decipher.final(),
      ]);
      return decrypted.toString("utf8");
    } catch {
      // Tenta a próxima chave (ex.: fallback durante migração para DATA_ENCRYPTION_KEY)
    }
  }

  return "";
}

export const SENSITIVE_PATIENT_FIELDS = [
  "cpf",
  "phone",
  "birthDate",
  "bloodType",
  "allergies",
  "medications",
  "healthPlan",
  "emergencyContactName",
  "emergencyContactPhone",
  "address",
] as const;

export const SENSITIVE_APPOINTMENT_FIELDS = ["patientPhone", "notes"] as const;

export function sealObjectFields<T extends Record<string, unknown>>(
  obj: T,
  fields: readonly string[]
): Record<string, unknown> {
  const result: Record<string, unknown> = { ...obj };
  for (const field of fields) {
    const value = result[field];
    if (typeof value === "string") {
      result[field] = sealField(value);
    }
  }
  return result;
}

export function unsealObjectFields<T extends Record<string, unknown>>(
  obj: T,
  fields: readonly string[]
): Record<string, unknown> {
  const result: Record<string, unknown> = { ...obj };
  for (const field of fields) {
    if (field in result) {
      result[field] = unsealField(result[field]);
    }
  }
  return result;
}
