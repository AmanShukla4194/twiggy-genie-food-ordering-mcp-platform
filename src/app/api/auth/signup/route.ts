import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import {
  buildSessionCookieHeader,
  createUserAccount,
  issueToken,
} from "@/lib/auth";
import { getDb } from "@/lib/db";
import * as schema from "@/lib/db/schema";
import { handleRouteError, jsonError } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const SignupSchema = z.object({
  name: z.string().min(1).max(80),
  email: z.string().email(),
  password: z.string().min(6).max(128),
  city: z.string().optional().default("Bengaluru"),
  address: z.string().optional(),
  diet: z.string().optional().default("veg"),
  allergens: z.array(z.string()).optional().default([]),
  defaultBudget: z.number().finite().positive().optional().default(500),
  preferredLanguage: z.enum(["en", "hinglish"]).optional().default("en"),
});

export async function POST(req: Request) {
  try {
    const raw = await req.json();
    const parsed = SignupSchema.safeParse(raw);
    if (!parsed.success) {
      return jsonError(
        "VALIDATION_ERROR",
        "Please fill in valid name, email, and password (min 6 characters).",
        400,
        parsed.error.flatten()
      );
    }

    const db = await getDb();
    const emailClean = parsed.data.email.trim().toLowerCase();
    const existing = await db
      .select({ id: schema.users.id })
      .from(schema.users)
      .where(eq(schema.users.email, emailClean))
      .limit(1);

    if (existing.length > 0) {
      return jsonError(
        "EMAIL_EXISTS",
        "An account with this email already exists. Try signing in instead.",
        409
      );
    }

    const user = await createUserAccount({
      ...parsed.data,
      email: emailClean,
    });
    const { token } = await issueToken(user.id, "web-signup");

    const res = NextResponse.json({ user, token }, { status: 201 });
    res.headers.set("Set-Cookie", buildSessionCookieHeader(token));
    return res;
  } catch (err) {
    return handleRouteError(err);
  }
}
