import { NextResponse } from "next/server";
import { handleRouteError, requireAuth } from "@/lib/http";
import { importGroupOrderToHostCart } from "@/lib/services/group-orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const auth = await requireAuth(req);
    if (!auth.ok) return auth.response;
    const { code } = await context.params;
    const result = await importGroupOrderToHostCart(auth.user, code);
    return NextResponse.json(result);
  } catch (err) {
    return handleRouteError(err);
  }
}
