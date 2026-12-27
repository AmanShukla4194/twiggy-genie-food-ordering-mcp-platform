import { NextResponse } from "next/server";
import { handleRouteError, requireAuth } from "@/lib/http";
import { advanceOrderStage } from "@/lib/services/commerce";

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
    const order = await advanceOrderStage(auth.user, id);
    return NextResponse.json(order);
  } catch (err) {
    return handleRouteError(err);
  }
}
