import { cookies } from "next/headers";
import {
  getAdminAuth,
  getAdminDb,
  isFirebaseAdminConfigured,
} from "@/lib/firebase/admin";
import type { UserRole } from "@/lib/firebase/types";

export const SESSION_COOKIE_NAME = "__session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 5; // 5 dias

export interface ServerSession {
  uid: string;
  email: string | null;
  role: UserRole;
  displayName: string | null;
}

const FIRESTORE_ROLE_TIMEOUT_MS = 3000;

export async function resolveServerRole(
  uid: string,
  decodedClaims: Record<string, unknown>
): Promise<{ role: UserRole; displayName: string | null }> {
  const hasAdminClaim =
    decodedClaims.role === "admin" || decodedClaims.admin === true;
  const claimName =
    typeof decodedClaims.name === "string" ? decodedClaims.name : null;

  // Custom Claim já verificada criptograficamente: evita round-trip ao Firestore
  if (hasAdminClaim) {
    return {
      role: "admin",
      displayName: claimName,
    };
  }

  let docRole: string | undefined;
  let docName: string | null = null;

  try {
    const docSnap = await Promise.race([
      getAdminDb().collection("users").doc(uid).get(),
      new Promise<null>((resolve) =>
        setTimeout(() => resolve(null), FIRESTORE_ROLE_TIMEOUT_MS)
      ),
    ]);

    if (docSnap && docSnap.exists) {
      const data = docSnap.data();
      docRole = typeof data?.role === "string" ? data.role : undefined;
      docName = typeof data?.fullName === "string" ? data.fullName : null;
    }
  } catch {
    docRole = undefined;
  }

  // Sincroniza Custom Claim se o documento Firestore já marcar admin
  if (docRole === "admin") {
    try {
      await getAdminAuth().setCustomUserClaims(uid, {
        role: "admin",
        admin: true,
      });
    } catch {
      // Não derruba a sessão caso a sincronização falhe
    }
  }

  const role: UserRole = docRole === "admin" ? "admin" : "patient";

  return {
    role,
    displayName: docName ?? claimName,
  };
}

export async function getServerSession(): Promise<ServerSession | null> {
  if (!isFirebaseAdminConfigured()) {
    return null;
  }

  try {
    const cookieStore = await cookies();
    const sessionCookie = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!sessionCookie) {
      return null;
    }

    const decoded = await getAdminAuth().verifySessionCookie(
      sessionCookie,
      true
    );
    const { role, displayName } = await resolveServerRole(
      decoded.uid,
      decoded as Record<string, unknown>
    );

    return {
      uid: decoded.uid,
      email: decoded.email ?? null,
      role,
      displayName,
    };
  } catch {
    return null;
  }
}

export async function requireAdminSession(): Promise<ServerSession | null> {
  const session = await getServerSession();
  if (!session || session.role !== "admin") {
    return null;
  }
  return session;
}
