import type { NextRequest } from "next/server";

if (typeof window !== "undefined") {
  throw new Error("request-guard só pode ser executado no servidor.");
}

export const SECURITY_API_HEADERS = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  Pragma: "no-cache",
  "X-Content-Type-Options": "nosniff",
} as const;

const STATE_CHANGING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const DOC_ID_REGEX = /^[A-Za-z0-9_-]{1,128}$/;

interface RateBucket {
  timestamps: number[];
}

const rateBuckets = new Map<string, RateBucket>();
let lastPruneAt = Date.now();
const PRUNE_INTERVAL_MS = 60_000;
const MAX_BUCKETS = 10_000;

export function getClientIp(request: NextRequest): string {
  const cfIp = request.headers.get("cf-connecting-ip")?.trim();
  if (cfIp) return cfIp;

  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;

  return "unknown";
}

function normalizeHost(raw: string | null): string {
  if (!raw) return "";
  return raw.split(",")[0].trim().toLowerCase();
}

export function assertSameOrigin(request: NextRequest): boolean {
  const method = request.method.toUpperCase();
  if (!STATE_CHANGING_METHODS.has(method)) return true;

  const expectedHost =
    normalizeHost(request.headers.get("x-forwarded-host")) ||
    normalizeHost(request.headers.get("host"));

  if (!expectedHost) return false;

  const origin = request.headers.get("origin");
  if (origin) {
    try {
      const parsed = new URL(origin);
      return parsed.host.toLowerCase() === expectedHost;
    } catch {
      return false;
    }
  }

  const referer = request.headers.get("referer");
  if (referer) {
    try {
      const parsed = new URL(referer);
      return parsed.host.toLowerCase() === expectedHost;
    } catch {
      return false;
    }
  }

  const fetchSite = request.headers.get("sec-fetch-site")?.toLowerCase();
  return fetchSite === "same-origin" || fetchSite === "none";
}

function pruneBuckets(now: number, maxAgeMs: number): void {
  if (now - lastPruneAt < PRUNE_INTERVAL_MS && rateBuckets.size < MAX_BUCKETS) {
    return;
  }
  lastPruneAt = now;
  const cutoff = now - maxAgeMs;
  for (const [key, bucket] of rateBuckets.entries()) {
    const active = bucket.timestamps.filter((ts) => ts > cutoff);
    if (active.length === 0) {
      rateBuckets.delete(key);
    } else {
      bucket.timestamps = active;
    }
  }
}

export function checkRateLimit(
  bucketKey: string,
  limit: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  pruneBuckets(now, Math.max(windowMs, 120_000));

  const cutoff = now - windowMs;
  const bucket = rateBuckets.get(bucketKey) ?? { timestamps: [] };
  const recent = bucket.timestamps.filter((ts) => ts > cutoff);

  if (recent.length >= limit) {
    const oldest = recent[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    bucket.timestamps = recent;
    rateBuckets.set(bucketKey, bucket);
    return { allowed: false, retryAfterSec };
  }

  recent.push(now);
  bucket.timestamps = recent;
  rateBuckets.set(bucketKey, bucket);
  return { allowed: true, retryAfterSec: 0 };
}

export async function readSafeJsonBody<T = Record<string, unknown>>(
  request: NextRequest,
  maxBytes = 16_384
): Promise<
  | { ok: true; data: T }
  | { ok: false; status: number; error: string }
> {
  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const contentLength = Number(contentLengthHeader);
    if (Number.isFinite(contentLength) && contentLength > maxBytes) {
      return {
        ok: false,
        status: 413,
        error: "Os dados enviados excedem o tamanho permitido.",
      };
    }
  }

  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    return {
      ok: false,
      status: 400,
      error: "Não foi possível ler os dados enviados.",
    };
  }

  if (Buffer.byteLength(rawText, "utf8") > maxBytes) {
    return {
      ok: false,
      status: 413,
      error: "Os dados enviados excedem o tamanho permitido.",
    };
  }

  try {
    const parsed = JSON.parse(rawText) as T;
    return { ok: true, data: parsed };
  } catch {
    return {
      ok: false,
      status: 400,
      error: "Dados enviados inválidos.",
    };
  }
}

export function isValidDocId(id: string): boolean {
  return typeof id === "string" && DOC_ID_REGEX.test(id);
}
