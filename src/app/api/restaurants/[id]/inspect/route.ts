import { NextResponse } from "next/server";
import { handleRouteError, jsonError } from "@/lib/http";
import { getRestaurantAdminInspection } from "@/lib/services/commerce";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const info = await getRestaurantAdminInspection(id);
    if (!info) return jsonError("NOT_FOUND", "Restaurant not found.", 404);
    return NextResponse.json(info);
  } catch (err) {
    return handleRouteError(err);
  }
}
