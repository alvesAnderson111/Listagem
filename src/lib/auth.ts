import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

export const SESSION_COOKIE_NAME = "listagem_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 90; // 90 dias

const RATE_LIMIT_MAX_FAILURES = 8;
const RATE_LIMIT_WINDOW_MS = 5 * 60 * 1000; // 5 minutos

interface FailureBucket {
  count: number;
  resetAt: number;
}

const failureBuckets = new Map<string, FailureBucket>();
let lastPruneAt = 0;

function getSecrets(): { adminPassword: string; museToken: string; primarySecret: string } {
  const adminPassword = process.env.ADMIN_PASSWORD?.trim() || "";
  const museToken = process.env.MUSE_API_TOKEN?.trim() || "";
  const primarySecret = adminPassword || museToken;
  return { adminPassword, museToken, primarySecret };
}

export function isAuthConfigured(): boolean {
  const { primarySecret } = getSecrets();
  return primarySecret.length > 0;
}

export function safeCompareTokens(provided: string, expected: string): boolean {
  if (!provided || !expected) return false;
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function matchesAnyConfiguredToken(provided: string): boolean {
  const { adminPassword, museToken } = getSecrets();
  let matched = false;
  if (adminPassword && safeCompareTokens(provided, adminPassword)) {
    matched = true;
  }
  if (museToken && safeCompareTokens(provided, museToken)) {
    matched = true;
  }
  return matched;
}

function signTimestamp(expMsStr: string, secret: string): string {
  return createHmac("sha256", secret).update(expMsStr).digest("hex");
}

export function createSessionToken(): string {
  const { primarySecret } = getSecrets();
  if (!primarySecret) return "";
  const expMs = Date.now() + SESSION_MAX_AGE_SECONDS * 1000;
  const expStr = String(expMs);
  const sig = signTimestamp(expStr, primarySecret);
  return `${expStr}.${sig}`;
}

export function verifySessionToken(cookieValue: string | undefined): boolean {
  if (!cookieValue) return false;
  const { primarySecret } = getSecrets();
  if (!primarySecret) return true;

  const dotIdx = cookieValue.indexOf(".");
  if (dotIdx <= 0) return false;

  const expStr = cookieValue.slice(0, dotIdx);
  const sig = cookieValue.slice(dotIdx + 1);
  if (!/^\d+$/.test(expStr) || !/^[0-9a-f]{64}$/i.test(sig)) {
    return false;
  }

  const expMs = Number(expStr);
  if (!Number.isFinite(expMs) || Date.now() >= expMs) {
    return false;
  }

  const expectedSig = signTimestamp(expStr, primarySecret);
  return safeCompareTokens(sig.toLowerCase(), expectedSig);
}

export function hasValidSession(request: NextRequest): boolean {
  if (!isAuthConfigured()) return true;
  const cookieVal = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(cookieVal);
}

export function buildSessionCookieOptions(maxAge = SESSION_MAX_AGE_SECONDS) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict" as const,
    path: "/",
    maxAge,
  };
}

export function getClientIp(request: NextRequest): string {
  const xff = request.headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "local";
}

function pruneExpiredBuckets(now: number): void {
  if (now - lastPruneAt < 60_000 && failureBuckets.size < 200) return;
  lastPruneAt = now;
  for (const [key, bucket] of failureBuckets.entries()) {
    if (now >= bucket.resetAt) {
      failureBuckets.delete(key);
    }
  }
}

export function isRateLimited(ip: string): boolean {
  const now = Date.now();
  pruneExpiredBuckets(now);
  const bucket = failureBuckets.get(ip);
  if (!bucket) return false;
  if (now >= bucket.resetAt) {
    failureBuckets.delete(ip);
    return false;
  }
  return bucket.count >= RATE_LIMIT_MAX_FAILURES;
}

export function recordAuthFailure(ip: string): boolean {
  const now = Date.now();
  pruneExpiredBuckets(now);
  const bucket = failureBuckets.get(ip);
  if (!bucket || now >= bucket.resetAt) {
    failureBuckets.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return false;
  }
  bucket.count += 1;
  return bucket.count >= RATE_LIMIT_MAX_FAILURES;
}

export function clearAuthFailures(ip: string): void {
  failureBuckets.delete(ip);
}

export function rateLimitedResponse(): NextResponse {
  return NextResponse.json(
    {
      error: "Muitas tentativas inválidas. Aguarde alguns minutos.",
      code: "RATE_LIMITED",
    },
    { status: 429 }
  );
}

/**
 * Protege endpoints de escrita (POST/DELETE):
 * 1. Se nem ADMIN_PASSWORD nem MUSE_API_TOKEN estiver configurado, libera (dev local).
 * 2. Se Authorization: Bearer <token> estiver presente, valida contra os tokens configurados (Muse / API).
 * 3. Caso contrário, exige o cookie HttpOnly `listagem_session` assinado com HMAC.
 */
export function authorizeWriteRequest(request: NextRequest): NextResponse | null {
  if (!isAuthConfigured()) return null;

  const ip = getClientIp(request);
  const authHeader = request.headers.get("authorization");

  if (authHeader !== null) {
    if (isRateLimited(ip)) {
      return rateLimitedResponse();
    }

    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    const provided = match?.[1]?.trim() || "";
    if (!provided || !matchesAnyConfiguredToken(provided)) {
      const locked = recordAuthFailure(ip);
      if (locked) {
        return rateLimitedResponse();
      }
      return NextResponse.json(
        {
          error:
            "Token inválido. Verifique o header Authorization: Bearer <SEU_MUSE_API_TOKEN>.",
          code: "INVALID_TOKEN",
        },
        { status: 401 }
      );
    }

    clearAuthFailures(ip);
    return null;
  }

  if (hasValidSession(request)) {
    return null;
  }

  return NextResponse.json(
    {
      error:
        "Sessão não autenticada. Desbloqueie a edição com sua chave de acesso.",
      code: "AUTH_REQUIRED",
    },
    { status: 401 }
  );
}
