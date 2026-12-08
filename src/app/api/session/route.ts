import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { sameOrigin } from "@/lib/auth-policy";
import { adminContext } from "@/lib/firebase/admin";
import { demoMode, findStaff, SESSION_AGE, sessionName } from "@/lib/firebase/session";

const input = z.object({ idToken: z.string().min(1).max(8192).optional(), demo: z.literal(true).optional() }).strict();
const cookieOptions = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict" as const, path: "/" };

function error(status: number, message: string) {
  return NextResponse.json({ message }, { status, headers: { "Cache-Control": "no-store" } });
}

function allowed(request: NextRequest) {
  if (demoMode) {
    const origin = request.headers.get("origin");
    return origin === "http://localhost:3000" || origin === "http://127.0.0.1:3000"
      || origin === process.env.APP_ORIGIN;
  }
  return sameOrigin(request.headers.get("origin"), adminContext().origin);
}

export async function POST(request: NextRequest) {
  try {
    if (!allowed(request)) return error(403, "Sign-in request blocked.");
    const length = Number(request.headers.get("content-length") ?? 0);
    if (length > 12_000) return error(413, "Request too large.");
    const parsed = input.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return error(400, "Invalid sign-in request.");
    const response = NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
    if (demoMode && parsed.data.demo && !parsed.data.idToken) {
      response.cookies.set("shivansh-demo-closed", "", { ...cookieOptions, maxAge: 0 });
      return response;
    }
    if (demoMode || !parsed.data.idToken || parsed.data.demo) return error(403, "Sign-in unavailable.");
    const { auth } = adminContext();
    const claims = await auth.verifyIdToken(parsed.data.idToken, true).catch(() => null);
    if (!claims || !claims.email_verified || Date.now() / 1000 - claims.auth_time > 300) {
      return error(401, "Sign in again with a verified staff email.");
    }
    if (!await findStaff(claims.uid)) return error(403, "A staff invitation is required.");
    const session = await auth.createSessionCookie(parsed.data.idToken, { expiresIn: SESSION_AGE * 1000 });
    response.cookies.set(sessionName, session, { ...cookieOptions, maxAge: SESSION_AGE });
    return response;
  } catch {
    return error(503, "Sign-in service unavailable.");
  }
}

export async function DELETE(request: NextRequest) {
  try {
    if (!allowed(request)) return error(403, "Sign-out request blocked.");
    const response = NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
    response.cookies.set(sessionName, "", { ...cookieOptions, maxAge: 0 });
    if (demoMode) response.cookies.set("shivansh-demo-closed", "1", cookieOptions);
    return response;
  } catch {
    return error(503, "Sign-out service unavailable.");
  }
}
