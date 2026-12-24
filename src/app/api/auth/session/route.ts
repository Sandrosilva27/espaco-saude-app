import { NextRequest, NextResponse } from "next/server";
import { getAdminAuth, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import {
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  getServerSession,
  resolveServerRole,
} from "@/lib/auth/server-session";
import {
  SECURITY_API_HEADERS,
  assertSameOrigin,
  checkRateLimit,
  getClientIp,
  readSafeJsonBody,
} from "@/lib/security/request-guard";
import {
  isTurnstileConfigured,
  verifyTurnstileToken,
  type TurnstileAction,
} from "@/lib/security/turnstile";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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
    { status: 200, headers: SECURITY_API_HEADERS }
  );
}

export async function POST(request: NextRequest) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json(
      { error: "Solicitação não autorizada." },
      { status: 403, headers: SECURITY_API_HEADERS }
    );
  }

  const clientIp = getClientIp(request);
  const rate = checkRateLimit(`auth:session:${clientIp}`, 20, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Muitas tentativas seguidas. Aguarde alguns instantes." },
      {
        status: 429,
        headers: {
          ...SECURITY_API_HEADERS,
          "Retry-After": String(rate.retryAfterSec),
        },
      }
    );
  }

  if (!isFirebaseAdminConfigured()) {
    console.error("[api/auth/session] Firebase Admin credentials missing");
    return NextResponse.json(
      {
        error: "Serviço temporariamente indisponível. Tente novamente em instantes.",
      },
      { status: 503, headers: SECURITY_API_HEADERS }
    );
  }

  const bodyResult = await readSafeJsonBody<{
    idToken?: unknown;
    turnstileToken?: unknown;
    turnstileAction?: unknown;
  }>(request, 8192);
  if (!bodyResult.ok) {
    return NextResponse.json(
      { error: bodyResult.error },
      { status: bodyResult.status, headers: SECURITY_API_HEADERS }
    );
  }

  if (isTurnstileConfigured()) {
    const rawAction = bodyResult.data?.turnstileAction;
    if (rawAction !== "login" && rawAction !== "signup") {
      return NextResponse.json(
        { error: "Não foi possível validar a verificação de segurança. Tente novamente." },
        { status: 403, headers: SECURITY_API_HEADERS }
      );
    }

    const expectedAction: TurnstileAction = rawAction;
    const verification = await verifyTurnstileToken({
      token: bodyResult.data?.turnstileToken,
      expectedAction,
      remoteIp: clientIp,
    });

    if (!verification.ok) {
      return NextResponse.json(
        {
          error:
            verification.error ||
            "Não foi possível validar a verificação de segurança. Tente novamente.",
        },
        { status: 403, headers: SECURITY_API_HEADERS }
      );
    }
  }

  const idToken =
    typeof bodyResult.data?.idToken === "string"
      ? bodyResult.data.idToken.trim()
      : "";

  if (!idToken) {
    return NextResponse.json(
      { error: "Token de autenticação ausente." },
      { status: 400, headers: SECURITY_API_HEADERS }
    );
  }

  try {
    const adminAuth = getAdminAuth();
    const decoded = await adminAuth.verifyIdToken(idToken, true);

    const nowSeconds = Math.floor(Date.now() / 1000);
    if (nowSeconds - decoded.auth_time > 300) {
      return NextResponse.json(
        { error: "Sessão expirada. Faça login novamente." },
        { status: 401, headers: SECURITY_API_HEADERS }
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
      { status: 200, headers: SECURITY_API_HEADERS }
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
          error: "Serviço temporariamente indisponível. Tente novamente em instantes.",
        },
        { status: 500, headers: SECURITY_API_HEADERS }
      );
    }

    return NextResponse.json(
      { error: "Não foi possível validar seu acesso. Tente novamente." },
      { status: 401, headers: SECURITY_API_HEADERS }
    );
  }
}

export async function DELETE(request: NextRequest) {
  if (!assertSameOrigin(request)) {
    return NextResponse.json(
      { error: "Solicitação não autorizada." },
      { status: 403, headers: SECURITY_API_HEADERS }
    );
  }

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
    { status: 200, headers: SECURITY_API_HEADERS }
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
