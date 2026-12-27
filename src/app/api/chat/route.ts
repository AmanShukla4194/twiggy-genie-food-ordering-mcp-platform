import crypto from "crypto";
import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { runGenieAgent } from "@/lib/agent/genie";
import { getDb } from "@/lib/db";
import * as schema from "@/lib/db/schema";
import { handleRouteError, jsonError, requireAuth } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ChatSchema = z.object({
  message: z.string().min(1).max(1200),
  conversationId: z.string().optional(),
  language: z.enum(["en", "hinglish"]).optional(),
  explicitConfirmId: z.string().optional().nullable(),
  explicitHighValueConfirmed: z.boolean().optional(),
});

export async function POST(req: Request) {
  try {
    const auth = await requireAuth(req);
    if (!auth.ok) return auth.response;

    const raw = await req.json();
    const parsed = ChatSchema.safeParse(raw);
    if (!parsed.success) {
      return jsonError("VALIDATION_ERROR", "Message cannot be empty.", 400);
    }

    const db = await getDb();
    let conversationId = parsed.data.conversationId;

    if (conversationId) {
      const existing = await db
        .select()
        .from(schema.conversations)
        .where(
          and(
            eq(schema.conversations.id, conversationId),
            eq(schema.conversations.userId, auth.user.id)
          )
        )
        .limit(1);
      if (existing.length === 0) {
        conversationId = undefined;
      }
    }

    if (!conversationId) {
      conversationId = `conv_${crypto.randomBytes(8).toString("hex")}`;
      await db.insert(schema.conversations).values({
        id: conversationId,
        userId: auth.user.id,
        title: parsed.data.message.slice(0, 48),
      });
    }

    const priorRows = await db
      .select()
      .from(schema.messages)
      .where(
        and(
          eq(schema.messages.conversationId, conversationId),
          eq(schema.messages.userId, auth.user.id)
        )
      )
      .orderBy(asc(schema.messages.createdAt));

    const history = priorRows
      .filter((m) => m.role === "user" || m.role === "assistant")
      .map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
        metadata: (m.metadata ?? {}) as Record<string, unknown>,
      }));

    const userMsgId = `msg_${crypto.randomBytes(8).toString("hex")}`;
    await db.insert(schema.messages).values({
      id: userMsgId,
      conversationId,
      userId: auth.user.id,
      role: "user",
      content: parsed.data.message,
    });

    const encoder = new TextEncoder();
    const activeConvId = conversationId;

    const stream = new ReadableStream({
      async start(controller) {
        const write = (payload: Record<string, unknown>) => {
          controller.enqueue(encoder.encode(`${JSON.stringify(payload)}\n`));
        };

        write({ type: "meta", conversationId: activeConvId, userMessageId: userMsgId });

        try {
          const result = await runGenieAgent({
            user: auth.user,
            userMessage: parsed.data.message,
            history,
            language: parsed.data.language || auth.user.preferredLanguage,
            explicitConfirmId: parsed.data.explicitConfirmId,
            explicitHighValueConfirmed: parsed.data.explicitHighValueConfirmed,
            onEvent: async (evt) => {
              write(evt as unknown as Record<string, unknown>);
            },
          });

          const assistantMsgId = `msg_${crypto.randomBytes(8).toString("hex")}`;
          await db.insert(schema.messages).values({
            id: assistantMsgId,
            conversationId: activeConvId,
            userId: auth.user.id,
            role: "assistant",
            content: result.finalText,
            toolTrace: result.toolTrace,
            metadata: {
              preview: result.preview,
              order: result.order,
              metrics: result.metrics,
            },
          });

          await db
            .update(schema.conversations)
            .set({ updatedAt: new Date() })
            .where(eq(schema.conversations.id, activeConvId));
        } catch (err) {
          const msg = err instanceof Error ? err.message : "Agent error";
          write({
            type: "error",
            code: msg.includes("No LLM API key") ? "LLM_NOT_CONFIGURED" : "AGENT_ERROR",
            message: msg,
          });
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        "X-Accel-Buffering": "no",
      },
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
