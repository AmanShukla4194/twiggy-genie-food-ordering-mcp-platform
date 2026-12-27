import { NextResponse } from "next/server";
import { handleRouteError, jsonError } from "@/lib/http";
import { removeGroupOrderItem } from "@/lib/services/group-orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ code: string; itemId: string }> }
) {
  try {
    const { code, itemId } = await context.params;
    const numericId = Number(itemId);
    if (!Number.isInteger(numericId)) {
      return jsonError("VALIDATION_ERROR", "Invalid itemId.", 400);
    }
    const group = await removeGroupOrderItem(code, numericId);
    return NextResponse.json(group);
  } catch (err) {
    return handleRouteError(err);
  }
}
