import { NextResponse } from "next/server";
import { z } from "zod";
import { handleRouteError, jsonError, requireAuth } from "@/lib/http";
import { addToCart } from "@/lib/services/commerce";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PatchItemSchema = z.object({
  quantity: z.number().int().min(0).max(50),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ dishId: string }> }
) {
  try {
    const auth = await requireAuth(req);
    if (!auth.ok) return auth.response;
    const { dishId } = await context.params;
    const raw = await req.json();
    const parsed = PatchItemSchema.safeParse(raw);
    if (!parsed.success) {
      return jsonError("VALIDATION_ERROR", "Quantity must be 0..50.", 400);
    }
    const cart = await addToCart(auth.user, {
      dish_id: dishId,
      quantity: parsed.data.quantity,
      mode: "set",
    });
    return NextResponse.json(cart);
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ dishId: string }> }
) {
  try {
    const auth = await requireAuth(req);
    if (!auth.ok) return auth.response;
    const { dishId } = await context.params;
    const cart = await addToCart(auth.user, {
      dish_id: dishId,
      quantity: 0,
      mode: "set",
    });
    return NextResponse.json(cart);
  } catch (err) {
    return handleRouteError(err);
  }
}
