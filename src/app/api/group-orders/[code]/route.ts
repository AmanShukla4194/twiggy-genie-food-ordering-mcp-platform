import { NextResponse } from "next/server";
import { handleRouteError } from "@/lib/http";
import { getGroupOrder } from "@/lib/services/group-orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const group = await getGroupOrder(code);
    return NextResponse.json(group);
  } catch (err) {
    return handleRouteError(err);
  }
}
