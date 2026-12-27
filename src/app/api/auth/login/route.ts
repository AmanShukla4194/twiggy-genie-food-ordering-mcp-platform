import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import {
  buildSessionCookieHeader,
  issueToken,
  toUserProfile,
  verifyPassword,
} from "@/lib/auth";
import { getDb } from "@/lib/db";
import * as schema from "@/lib/db/schema";
import { handleRouteError, jsonError } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(req: Request) {
  try {
    const raw = await req.json();
    const parsed = LoginSchema.safeParse(raw);
    if (!parsed.success) {
      return jsonError("VALIDATION_ERROR", "Enter a valid email and password.", 400);
    }

    const db = await getDb();
    const emailClean = parsed.data.email.trim().toLowerCase();
    const rows = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.email, emailClean))
      .limit(1);

    if (rows.length === 0 || !verifyPassword(parsed.data.password, rows[0].passwordHash)) {
      return jsonError("INVALID_CREDENTIALS", "Invalid email or password.", 401);
    }

    const user = toUserProfile(rows[0]);
    const { token } = await issueToken(user.id, "web-login");

    const res = NextResponse.json({ user, token });
    res.headers.set("Set-Cookie", buildSessionCookieHeader(token));
    return res;
  } catch (err) {
    return handleRouteError(err);
  }
}
