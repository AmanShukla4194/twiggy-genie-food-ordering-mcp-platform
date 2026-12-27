export interface EmailSendResult {
  delivered: boolean;
  channel: "resend" | "console_dev" | "unconfigured";
  error?: string;
}

/**
 * Sends a 6-digit password reset email via Resend REST API (free tier: 3,000/mo).
 * In local development without RESEND_API_KEY, logs the OTP to the server console.
 * In production without RESEND_API_KEY, returns unconfigured cleanly (NEVER leaks OTP over HTTP).
 */
export async function sendPasswordResetEmail(params: {
  to: string;
  name: string;
  code: string;
  expiresMinutes: number;
}): Promise<EmailSendResult> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from =
    process.env.EMAIL_FROM?.trim() || "Twiggy Genie <onboarding@resend.dev>";

  if (apiKey) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          from,
          to: [params.to],
          subject: `${params.code} is your Twiggy Genie password reset code`,
          html: `
            <div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:16px;color:#0f172a;">
              <div style="font-weight:800;font-size:18px;margin-bottom:12px;">twiggy<span style="color:#15a0e7;">.genie</span></div>
              <p style="font-size:14px;line-height:1.6;">Hi ${params.name},</p>
              <p style="font-size:14px;line-height:1.6;">Use this 6-digit verification code to reset your password. It expires in <strong>${params.expiresMinutes} minutes</strong>.</p>
              <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:16px;text-align:center;font-family:monospace;font-size:28px;font-weight:700;letter-spacing:6px;margin:20px 0;">
                ${params.code}
              </div>
              <p style="font-size:12px;color:#64748b;">If you didn't request this reset, you can safely ignore this email.</p>
            </div>
          `,
        }),
      });
      if (!res.ok) {
        const err = await res.text();
        return {
          delivered: false,
          channel: "resend",
          error: `Email delivery failed (${res.status}): ${err.slice(0, 180)}`,
        };
      }
      return { delivered: true, channel: "resend" };
    } catch (err) {
      return {
        delivered: false,
        channel: "resend",
        error: err instanceof Error ? err.message : "Email send failed",
      };
    }
  }

  if (process.env.NODE_ENV !== "production") {
    console.log(
      `\n[Password Reset — Local Dev] Email: ${params.to} | 6-digit Code: ${params.code} (expires in ${params.expiresMinutes} min)\n`
    );
    return { delivered: true, channel: "console_dev" };
  }

  return {
    delivered: false,
    channel: "unconfigured",
    error:
      "Email service is not configured yet (set RESEND_API_KEY and EMAIL_FROM in Vercel Environment Variables to send real reset emails).",
  };
}
