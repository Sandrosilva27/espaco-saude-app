if (typeof window !== "undefined") {
  throw new Error("turnstile só pode ser executado no servidor.");
}

export type TurnstileAction = "login" | "signup";

const ALLOWED_ACTIONS = new Set<TurnstileAction>(["login", "signup"]);
const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1"]);

interface SiteverifyResponse {
  success?: boolean;
  action?: string;
  hostname?: string;
}

export function isTurnstileConfigured(): boolean {
  return Boolean(
    process.env.TURNSTILE_SECRET?.trim() ||
      process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim()
  );
}

function getExpectedHostnames(): Set<string> {
  const isProd = process.env.NODE_ENV === "production";
  const raw = process.env.TURNSTILE_HOSTNAMES ?? "";
  const hostnames = new Set<string>();

  for (const part of raw.split(",")) {
    const clean = part.trim().toLowerCase();
    if (!clean) continue;
    if (isProd && LOCAL_HOSTNAMES.has(clean)) continue;
    hostnames.add(clean);
  }

  return hostnames;
}

export async function verifyTurnstileToken({
  token,
  expectedAction,
  remoteIp,
}: {
  token: unknown;
  expectedAction: TurnstileAction;
  remoteIp?: string;
}): Promise<{ ok: boolean; error?: string }> {
  if (!isTurnstileConfigured()) {
    return { ok: true };
  }

  const secret = process.env.TURNSTILE_SECRET?.trim();
  const expectedHostnames = getExpectedHostnames();

  if (
    !secret ||
    expectedHostnames.size === 0 ||
    !ALLOWED_ACTIONS.has(expectedAction) ||
    typeof token !== "string" ||
    token.length === 0 ||
    token.length > 2048
  ) {
    return {
      ok: false,
      error: "Não foi possível validar a verificação de segurança. Tente novamente.",
    };
  }

  let result: SiteverifyResponse;
  try {
    const params = new URLSearchParams({
      secret,
      response: token,
      ...(remoteIp && remoteIp !== "unknown" ? { remoteip: remoteIp } : {}),
    });

    const response = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        signal: AbortSignal.timeout(10_000),
        body: params,
      }
    );

    if (!response.ok) {
      throw new Error(`siteverify HTTP ${response.status}`);
    }

    result = (await response.json()) as SiteverifyResponse;
  } catch {
    return {
      ok: false,
      error: "Não foi possível validar a verificação de segurança. Tente novamente.",
    };
  }

  const returnedHostname =
    typeof result.hostname === "string" ? result.hostname.toLowerCase() : "";

  if (
    result.success !== true ||
    result.action !== expectedAction ||
    !expectedHostnames.has(returnedHostname)
  ) {
    return {
      ok: false,
      error: "Não foi possível validar a verificação de segurança. Tente novamente.",
    };
  }

  return { ok: true };
}
