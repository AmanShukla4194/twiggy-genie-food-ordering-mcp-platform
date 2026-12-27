import crypto from "crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { hashToken } from "@/lib/auth";
import { getDb } from "@/lib/db";
import * as schema from "@/lib/db/schema";
import { sendPasswordResetEmail } from "@/lib/email";
import { handleRouteError, jsonError } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ForgotSchema = z.object({
  email: z.string().email(),
});

const RESET_TTL_MINUTES = 15;

export async function POST(req: Request) {
  try {
    const raw = await req.json();
    const parsed = ForgotSchema.safeParse(raw);
    if (!parsed.success) {
      return jsonError("VALIDATION_ERROR", "Enter a valid email address.", 400);
    }

    const emailClean = parsed.data.email.trim().toLowerCase();
    const db = await getDb();
    const [user] = await db
      .select()
      .from(schema.users)
      .where(eq(schema.users.email, emailClean))
      .limit(1);

    // Prevent account enumeration: always return ok: true when email isn't found
    if (!user) {
      return NextResponse.json({
        ok: true,
        delivery: "pending",
        message:
          "If an account exists for that email, a 6-digit password reset code has been sent.",
      });
    }

    // Invalidate any prior active reset codes for this email
    await db
      .update(schema.passwordResetTokens)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(
        and(
          eq(schema.passwordResetTokens.email, emailClean),
          isNull(schema.passwordResetTokens.usedAt),
          gt(schema.passwordResetTokens.expiresAt, new Date())
        )
      );

    const code = String(crypto.randomInt(100000, 1000000));
    const codeHash = hashToken(`reset:${emailClean}:${code}`);
    const expiresAt = new Date(Date.now() + RESET_TTL_MINUTES * 60 * 1000);

    await db.insert(schema.passwordResetTokens).values({
      id: `rst_${crypto.randomBytes(8).toString("hex")}`,
      userId: user.id,
      email: emailClean,
      codeHash,
      expiresAt,
    });

    const emailResult = await sendPasswordResetEmail({
      to: user.email,
      name: user.name,
      code,
      expiresMinutes: RESET_TTL_MINUTES,
    });

    if (emailResult.channel === "unconfigured") {
      return jsonError(
        "EMAIL_NOT_CONFIGURED",
        "Password reset code generated, but email delivery is not configured on this server yet. Add RESEND_API_KEY (free at resend.com) and EMAIL_FROM in Vercel Environment Variables to deliver reset emails to user inboxes.",
        503
      );
    }

    if (!emailResult.delivered) {
      return jsonError(
        "EMAIL_SEND_FAILED",
        emailResult.error || "Could not send reset email.",
        502
      );
    }

    return NextResponse.json({
      ok: true,
      delivery: emailResult.channel,
      expiresInMinutes: RESET_TTL_MINUTES,
      message:
        emailResult.channel === "console_dev"
          ? "Local dev mode: your 6-digit reset code was printed to the server terminal."
          : `A 6-digit reset code has been sent to ${emailClean}. Check your inbox (and spam folder).`,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
