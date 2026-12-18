import { NextRequest, NextResponse } from "next/server";
import { getAdminAuth, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import {
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  getServerSession,
  resolveServerRole,
} from "@/lib/auth/server-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
};

export async function GET() {
  const adminSdkConfigured = isFirebaseAdminConfigured();
  const session = await getServerSession();

  return NextResponse.json(
    {
      authenticated: Boolean(session),
      adminSdkConfigured,
      role: session?.role ?? null,
      user: session
        ? {
            uid: session.uid,
            email: session.email,
            displayName: session.displayName,
          }
        : null,
    },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}

export async function POST(request: NextRequest) {
  if (!isFirebaseAdminConfigured()) {
    return NextResponse.json(
      {
        error:
          "Firebase Admin não configurado no servidor. Adicione FIREBASE_ADMIN_CLIENT_EMAIL e FIREBASE_ADMIN_PRIVATE_KEY no .env.local e na Vercel.",
      },
      { status: 503, headers: NO_STORE_HEADERS }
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

  const idToken =
    typeof body === "object" &&
    body !== null &&
    "idToken" in body &&
    typeof (body as { idToken?: unknown }).idToken === "string"
      ? (body as { idToken: string }).idToken.trim()
      : "";

  if (!idToken) {
    return NextResponse.json(
      { error: "Token de autenticação ausente." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const adminAuth = getAdminAuth();
    const decoded = await adminAuth.verifyIdToken(idToken, true);

    const nowSeconds = Math.floor(Date.now() / 1000);
    if (nowSeconds - decoded.auth_time > 300) {
      return NextResponse.json(
        { error: "Sessão expirada para troca de cookie. Faça login novamente." },
        { status: 401, headers: NO_STORE_HEADERS }
      );
    }

    const { role, displayName } = await resolveServerRole(
      decoded.uid,
      decoded as Record<string, unknown>
    );

    const sessionCookie = await adminAuth.createSessionCookie(idToken, {
      expiresIn: SESSION_MAX_AGE_SECONDS * 1000,
    });

    const response = NextResponse.json(
      {
        authenticated: true,
        uid: decoded.uid,
        email: decoded.email ?? null,
        role,
        displayName,
        redirectTo: role === "admin" ? "/admin" : "/paciente",
      },
      { status: 200, headers: NO_STORE_HEADERS }
    );

    response.cookies.set(SESSION_COOKIE_NAME, sessionCookie, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_MAX_AGE_SECONDS,
    });

    return response;
  } catch (err) {
    const errorCode =
      typeof err === "object" && err !== null && "code" in err
        ? String((err as { code?: unknown }).code)
        : "unknown";
    const errorMessage = err instanceof Error ? err.message : "";
    console.error("[api/auth/session] POST error:", errorCode);

    const isCredentialConfigError =
      errorCode.includes("invalid-credential") ||
      errorMessage.includes("PEM") ||
      errorMessage.includes("private key") ||
      errorMessage.includes("DECODER");

    if (isCredentialConfigError) {
      return NextResponse.json(
        {
          error:
            "Credencial do servidor Firebase Admin inválida. Verifique FIREBASE_ADMIN_PRIVATE_KEY na Vercel.",
        },
        { status: 500, headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json(
      { error: "Falha ao validar sua autenticação no servidor." },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const sessionCookie = request.cookies.get(SESSION_COOKIE_NAME)?.value;

  if (sessionCookie && isFirebaseAdminConfigured()) {
    try {
      const adminAuth = getAdminAuth();
      const decoded = await adminAuth.verifySessionCookie(sessionCookie);
      await adminAuth.revokeRefreshTokens(decoded.sub);
    } catch {
      // Ignora erro de cookie inválido/expirado ao encerrar sessão
    }
  }

  const response = NextResponse.json(
    { authenticated: false },
    { status: 200, headers: NO_STORE_HEADERS }
  );

  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });

  return response;
}
