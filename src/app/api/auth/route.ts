import { NextRequest, NextResponse } from "next/server";
import {
  buildSessionCookieOptions,
  clearAuthFailures,
  createSessionToken,
  getClientIp,
  hasValidSession,
  isAuthConfigured,
  isRateLimited,
  matchesAnyConfiguredToken,
  rateLimitedResponse,
  recordAuthFailure,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  return NextResponse.json({
    authRequired: isAuthConfigured(),
    authenticated: hasValidSession(request),
  });
}

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  if (isRateLimited(ip)) {
    return rateLimitedResponse();
  }

  try {
    const body = (await request.json()) as { token?: unknown };
    const provided = typeof body.token === "string" ? body.token.trim() : "";

    if (!isAuthConfigured()) {
      return NextResponse.json({ ok: true, authenticated: true });
    }

    if (!provided || !matchesAnyConfiguredToken(provided)) {
      const locked = recordAuthFailure(ip);
      if (locked) {
        return rateLimitedResponse();
      }
      return NextResponse.json(
        { error: "Chave de acesso inválida.", code: "INVALID_TOKEN" },
        { status: 401 }
      );
    }

    clearAuthFailures(ip);
    const sessionToken = createSessionToken();
    const res = NextResponse.json({ ok: true, authenticated: true });
    res.cookies.set(
      SESSION_COOKIE_NAME,
      sessionToken,
      buildSessionCookieOptions()
    );
    return res;
  } catch (err) {
    if (err instanceof SyntaxError) {
      return NextResponse.json(
        { error: "JSON inválido no corpo da requisição." },
        { status: 400 }
      );
    }
    console.error("[api/auth]", err);
    return NextResponse.json(
      { error: "Erro interno ao autenticar." },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true, authenticated: false });
  res.cookies.set(SESSION_COOKIE_NAME, "", buildSessionCookieOptions(0));
  return res;
}
