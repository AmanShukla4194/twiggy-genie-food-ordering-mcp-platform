import { NextResponse } from "next/server";
import { handleRouteError, requireAuth } from "@/lib/http";
import { cancelOrder } from "@/lib/services/commerce";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await requireAuth(req);
    if (!auth.ok) return auth.response;
    const { id } = await context.params;
    let reason = "Cancelled by user";
    try {
      const body = (await req.json()) as { reason?: string };
      if (body?.reason) reason = String(body.reason);
    } catch {
      // Optional body
    }
    const order = await cancelOrder(auth.user, id, reason);
    return NextResponse.json(order);
  } catch (err) {
    return handleRouteError(err);
  }
}
