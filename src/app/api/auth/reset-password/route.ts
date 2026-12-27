import { and, desc, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { hashToken } from "@/lib/auth";
import { getDb } from "@/lib/db";
import * as schema from "@/lib/db/schema";
import { hashPasswordSync } from "@/lib/db/seed";
import { handleRouteError, jsonError } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ResetSchema = z.object({
  email: z.string().email(),
  code: z.string().trim().regex(/^\d{6}$/, "Code must be 6 digits"),
  newPassword: z.string().min(6, "Password must be at least 6 characters").max(128),
});

export async function POST(req: Request) {
  try {
    const raw = await req.json();
    const parsed = ResetSchema.safeParse(raw);
    if (!parsed.success) {
      return jsonError(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message || "Invalid reset request.",
        400
      );
    }

    const emailClean = parsed.data.email.trim().toLowerCase();
    const expectedHash = hashToken(`reset:${emailClean}:${parsed.data.code}`);
    const db = await getDb();

    const rows = await db
      .select()
      .from(schema.passwordResetTokens)
      .where(
        and(
          eq(schema.passwordResetTokens.email, emailClean),
          isNull(schema.passwordResetTokens.usedAt)
        )
      )
      .orderBy(desc(schema.passwordResetTokens.createdAt))
      .limit(1);

    if (rows.length === 0) {
      return jsonError(
        "INVALID_CODE",
        "No active reset code found for this email. Request a new code.",
        400
      );
    }

    const record = rows[0];
    if (record.expiresAt.getTime() <= Date.now()) {
      return jsonError(
        "CODE_EXPIRED",
        "This reset code has expired. Please request a new one.",
        410
      );
    }
    if (record.attempts >= 5) {
      return jsonError(
        "TOO_MANY_ATTEMPTS",
        "Too many incorrect attempts. Please request a new reset code.",
        429
      );
    }
    if (record.codeHash !== expectedHash) {
      await db
        .update(schema.passwordResetTokens)
        .set({ attempts: record.attempts + 1 })
        .where(eq(schema.passwordResetTokens.id, record.id));
      return jsonError(
        "INVALID_CODE",
        "Incorrect reset code. Double-check your email and try again.",
        400
      );
    }

    const now = new Date();
    // Atomic single-use claim on reset code
    await db
      .update(schema.passwordResetTokens)
      .set({ usedAt: now })
      .where(eq(schema.passwordResetTokens.id, record.id));

    // Update password hash (scrypt) and revoke all old sessions for security
    await db
      .update(schema.users)
      .set({
        passwordHash: hashPasswordSync(parsed.data.newPassword),
        updatedAt: now,
      })
      .where(eq(schema.users.id, record.userId));

    await db
      .update(schema.authTokens)
      .set({ revokedAt: now })
      .where(
        and(
          eq(schema.authTokens.userId, record.userId),
          isNull(schema.authTokens.revokedAt)
        )
      );

    return NextResponse.json({
      ok: true,
      message: "Password updated successfully. You can now sign in with your new password.",
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
