import { NextResponse } from "next/server";
import {
  buildClearSessionCookieHeader,
  extractBearerToken,
  extractCookieToken,
  revokeToken,
} from "@/lib/auth";
import { handleRouteError } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const token = extractBearerToken(req) || extractCookieToken(req);
    if (token) {
      await revokeToken(token);
    }
    const res = NextResponse.json({ ok: true });
    res.headers.set("Set-Cookie", buildClearSessionCookieHeader());
    return res;
  } catch (err) {
    return handleRouteError(err);
  }
}
