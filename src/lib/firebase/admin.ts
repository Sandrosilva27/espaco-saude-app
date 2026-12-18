import { cert, getApps, initializeApp, type App } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import {
  getFirestore,
  initializeFirestore,
  type Firestore,
} from "firebase-admin/firestore";

if (typeof window !== "undefined") {
  throw new Error("src/lib/firebase/admin.ts só pode ser importado no servidor.");
}

let cachedAdminDb: Firestore | null = null;

function normalizePrivateKey(raw?: string): string {
  if (!raw) return "";
  let key = raw.trim();
  if (
    (key.startsWith('"') && key.endsWith('"')) ||
    (key.startsWith("'") && key.endsWith("'"))
  ) {
    key = key.slice(1, -1);
  }
  return key
    .replace(/\\r\\n/g, "\n")
    .replace(/\\n/g, "\n")
    .replace(/\r\n/g, "\n");
}

function getAdminCredentials() {
  const projectId =
    process.env.FIREBASE_ADMIN_PROJECT_ID ||
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
    "";
  const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL || "";
  const privateKey = normalizePrivateKey(process.env.FIREBASE_ADMIN_PRIVATE_KEY);

  return { projectId, clientEmail, privateKey };
}

export function isFirebaseAdminConfigured(): boolean {
  const { projectId, clientEmail, privateKey } = getAdminCredentials();
  return Boolean(projectId && clientEmail && privateKey);
}

function getAdminApp(): App {
  const existing = getApps().find((app) => app.name === "espacosaude-admin");
  if (existing) return existing;

  const { projectId, clientEmail, privateKey } = getAdminCredentials();
  if (!projectId || !clientEmail || !privateKey) {
    throw new Error(
      "Firebase Admin SDK não configurado. Defina FIREBASE_ADMIN_PROJECT_ID, FIREBASE_ADMIN_CLIENT_EMAIL e FIREBASE_ADMIN_PRIVATE_KEY."
    );
  }

  return initializeApp(
    {
      credential: cert({
        projectId,
        clientEmail,
        privateKey,
      }),
      projectId,
    },
    "espacosaude-admin"
  );
}

export function getAdminAuth(): Auth {
  return getAuth(getAdminApp());
}

export function getAdminDb(): Firestore {
  if (cachedAdminDb) return cachedAdminDb;

  const app = getAdminApp();
  try {
    cachedAdminDb = initializeFirestore(app, { preferRest: true });
  } catch {
    cachedAdminDb = getFirestore(app);
  }
  return cachedAdminDb;
}
