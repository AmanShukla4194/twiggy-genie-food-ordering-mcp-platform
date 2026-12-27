import { requireAuth } from "@/lib/http";
import { trackOrder } from "@/lib/services/commerce";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * G3: Live order tracking pushed over Server-Sent Events (SSE).
 * Works cleanly on both local Node and serverless Vercel (auto-reconnects).
 */
export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(req);
  if (!auth.ok) return auth.response;
  const { id } = await context.params;

  const encoder = new TextEncoder();
  let closed = false;

  req.signal.addEventListener("abort", () => {
    closed = true;
  });

  const stream = new ReadableStream({
    async start(controller) {
      let lastStatus = "";
      let lastEventCount = -1;
      const maxTicks = 40; // ~80s max per SSE connection; browser auto-reconnects

      for (let tick = 0; tick < maxTicks && !closed; tick++) {
        try {
          const order = await trackOrder(auth.user, id);
          if (
            order.status !== lastStatus ||
            order.events.length !== lastEventCount
          ) {
            lastStatus = order.status;
            lastEventCount = order.events.length;
            controller.enqueue(
              encoder.encode(`event: order\ndata: ${JSON.stringify(order)}\n\n`)
            );
          } else {
            controller.enqueue(encoder.encode(`: heartbeat\n\n`));
          }

          if (order.status === "DELIVERED" || order.status === "CANCELLED") {
            break;
          }
        } catch (err) {
          controller.enqueue(
            encoder.encode(
              `event: error\ndata: ${JSON.stringify({
                message: err instanceof Error ? err.message : "Order stream error",
              })}\n\n`
            )
          );
          break;
        }

        await new Promise((r) => setTimeout(r, 2000));
      }

      if (!closed) {
        try {
          controller.close();
        } catch {
          // Already closed
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
