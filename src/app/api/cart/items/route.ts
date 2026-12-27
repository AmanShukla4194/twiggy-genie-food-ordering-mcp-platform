import { NextResponse } from "next/server";
import { z } from "zod";
import { handleRouteError, jsonError, requireAuth } from "@/lib/http";
import { addToCart } from "@/lib/services/commerce";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const AddItemSchema = z.object({
  dish_id: z.string().min(1),
  quantity: z.number().int().min(0).max(50).optional().default(1),
  mode: z.enum(["add", "set"]).optional(),
  replace_cart: z.boolean().optional().default(false),
});

export async function POST(req: Request) {
  try {
    const auth = await requireAuth(req);
    if (!auth.ok) return auth.response;

    const raw = await req.json();
    const parsed = AddItemSchema.safeParse(raw);
    if (!parsed.success) {
      return jsonError("VALIDATION_ERROR", "Invalid cart item payload.", 400, parsed.error.flatten());
    }

    const cart = await addToCart(auth.user, parsed.data);
    return NextResponse.json(cart);
  } catch (err) {
    return handleRouteError(err);
  }
}
