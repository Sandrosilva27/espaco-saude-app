import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { getFirebaseAuth, getFirebaseDb } from "./client";
import type { PatientProfile, UserRole } from "./types";

export interface RegisterPatientInput {
  fullName: string;
  cpf: string;
  email: string;
  phone: string;
  birthDate: string;
  password: string;
}

export interface ResolvedSession {
  role: UserRole;
  profile: PatientProfile | null;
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

export function mapFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String((error as { code?: unknown }).code)
      : "";

  switch (code) {
    case "auth/invalid-credential":
    case "auth/user-not-found":
    case "auth/wrong-password":
      return "E-mail ou senha incorretos. Verifique seus dados e tente novamente.";
    case "auth/email-already-in-use":
      return "Este e-mail já está cadastrado. Tente entrar ou recuperar sua senha.";
    case "auth/weak-password":
      return "A senha deve ter pelo menos 6 caracteres.";
    case "auth/invalid-email":
      return "Informe um endereço de e-mail válido.";
    case "auth/too-many-requests":
      return "Muitas tentativas seguidas. Aguarde alguns instantes e tente novamente.";
    case "auth/user-disabled":
      return "Esta conta está temporariamente desativada. Entre em contato com a clínica.";
    case "auth/network-request-failed":
      return "Falha de conexão com o servidor. Verifique sua internet e tente novamente.";
    case "auth/operation-not-allowed":
      return "Login por e-mail/senha ainda não ativado no Firebase Authentication.";
    default:
      return "Não foi possível concluir a autenticação. Tente novamente em instantes.";
  }
}

export async function resolveUserSession(user: User): Promise<ResolvedSession> {
  let hasAdminClaim = false;

  try {
    const tokenResult = await user.getIdTokenResult();
    hasAdminClaim =
      tokenResult.claims.role === "admin" || tokenResult.claims.admin === true;
  } catch {
    hasAdminClaim = false;
  }

  let docData: Partial<PatientProfile> | null = null;
  const db = getFirebaseDb();

  if (db) {
    try {
      const snap = await getDoc(doc(db, "users", user.uid));
      if (snap.exists()) {
        docData = snap.data() as Partial<PatientProfile>;
      }
    } catch {
      docData = null;
    }
  }

  const role: UserRole =
    hasAdminClaim || docData?.role === "admin" ? "admin" : "patient";

  const fallbackName =
    docData?.fullName ||
    user.displayName ||
    user.email?.split("@")[0] ||
    "Usuário";

  const profile: PatientProfile = {
    id: user.uid,
    role,
    fullName: fallbackName,
    cpf: docData?.cpf ?? "",
    email: docData?.email ?? user.email ?? "",
    phone: docData?.phone ?? "",
    birthDate: docData?.birthDate ?? "",
    avatarInitials: docData?.avatarInitials || getInitials(fallbackName),
    bloodType: docData?.bloodType,
    allergies: docData?.allergies,
    medications: docData?.medications,
    healthPlan: docData?.healthPlan,
    emergencyContactName: docData?.emergencyContactName,
    emergencyContactPhone: docData?.emergencyContactPhone,
    address: docData?.address,
    notes: docData?.notes,
    lgpdConsent: docData?.lgpdConsent ?? {
      acceptedTerms: true,
      acceptedHealthDataProcessing: true,
      acceptedPushNotifications: false,
      consentedAt: new Date().toISOString(),
      policyVersion: "2026.1",
    },
  };

  return { role, profile };
}

export async function signInWithEmail(
  email: string,
  password: string
): Promise<{ user: User; role: UserRole; profile: PatientProfile | null }> {
  const auth = getFirebaseAuth();
  if (!auth) {
    throw new Error("Firebase Authentication não está configurado.");
  }

  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  const { role, profile } = await resolveUserSession(credential.user);
  return { user: credential.user, role, profile };
}

export async function registerPatient(
  input: RegisterPatientInput
): Promise<{ user: User; role: UserRole; profile: PatientProfile }> {
  const auth = getFirebaseAuth();
  if (!auth) {
    throw new Error("Firebase Authentication não está configurado.");
  }

  const cleanName = input.fullName.trim();
  const cleanEmail = input.email.trim();
  const credential = await createUserWithEmailAndPassword(
    auth,
    cleanEmail,
    input.password
  );

  await updateProfile(credential.user, { displayName: cleanName }).catch(() => {
    // Não bloqueia criação caso atualização de displayName falhe isoladamente
  });

  const profile: PatientProfile = {
    id: credential.user.uid,
    role: "patient",
    fullName: cleanName,
    cpf: input.cpf,
    email: cleanEmail,
    phone: input.phone,
    birthDate: input.birthDate,
    avatarInitials: getInitials(cleanName),
    lgpdConsent: {
      acceptedTerms: true,
      acceptedHealthDataProcessing: true,
      acceptedPushNotifications: false,
      consentedAt: new Date().toISOString(),
      policyVersion: "2026.1",
    },
  };

  const db = getFirebaseDb();
  if (db) {
    try {
      await setDoc(doc(db, "users", credential.user.uid), {
        ...profile,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      console.warn("Perfil criado no Auth, mas houve falha ao gravar no Firestore:", err);
    }
  }

  return { user: credential.user, role: "patient", profile };
}

export async function sendPasswordReset(email: string): Promise<void> {
  const auth = getFirebaseAuth();
  if (!auth) {
    throw new Error("Firebase Authentication não está configurado.");
  }

  await sendPasswordResetEmail(auth, email.trim());
}

export async function signOutUser(): Promise<void> {
  const auth = getFirebaseAuth();
  if (!auth) return;
  await signOut(auth);
}
