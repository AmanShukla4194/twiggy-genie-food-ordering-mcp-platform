import { NextResponse } from "next/server";
import { handleRouteError, requireAuth } from "@/lib/http";
import { clearCart, viewCart } from "@/lib/services/commerce";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const auth = await requireAuth(req);
    if (!auth.ok) return auth.response;
    const cart = await viewCart(auth.user);
    return NextResponse.json(cart);
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(req: Request) {
  try {
    const auth = await requireAuth(req);
    if (!auth.ok) return auth.response;
    const cart = await clearCart(auth.user);
    return NextResponse.json(cart);
  } catch (err) {
    return handleRouteError(err);
  }
}
