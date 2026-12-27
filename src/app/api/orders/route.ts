import { NextResponse } from "next/server";
import { z } from "zod";
import { handleRouteError, jsonError, requireAuth } from "@/lib/http";
import { listOrders, placeOrder } from "@/lib/services/commerce";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PlaceOrderSchema = z.object({
  confirmation_id: z.string().min(1),
  high_value_confirmed: z.boolean().optional(),
});

export async function GET(req: Request) {
  try {
    const auth = await requireAuth(req);
    if (!auth.ok) return auth.response;
    const orders = await listOrders(auth.user);
    return NextResponse.json({ orders });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(req: Request) {
  try {
    const auth = await requireAuth(req);
    if (!auth.ok) return auth.response;
    const raw = await req.json();
    const parsed = PlaceOrderSchema.safeParse(raw);
    if (!parsed.success) {
      return jsonError(
        "CONFIRMATION_REQUIRED",
        "confirmation_id from preview_order is required.",
        400
      );
    }
    const order = await placeOrder(auth.user, parsed.data);
    return NextResponse.json(order, { status: 201 });
  } catch (err) {
    return handleRouteError(err);
  }
}
