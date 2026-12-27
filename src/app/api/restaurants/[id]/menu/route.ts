import { NextResponse } from "next/server";
import { getRequestAuth } from "@/lib/auth";
import { buildGuestProfile, handleRouteError } from "@/lib/http";
import { getMenu } from "@/lib/services/commerce";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { searchParams } = new URL(req.url);
    const auth = await getRequestAuth(req);
    const user = auth?.user ?? buildGuestProfile();

    const numParam = (k: string) => {
      const v = searchParams.get(k);
      if (v === null || v === "") return undefined;
      const n = Number(v);
      return Number.isFinite(n) ? n : undefined;
    };

    const allergensParam = searchParams.get("exclude_allergens");

    const data = await getMenu(user, {
      restaurant_id: id,
      query: searchParams.get("query") || undefined,
      diet: searchParams.get("diet") || undefined,
      max_price: numParam("max_price"),
      min_spice: numParam("min_spice"),
      max_spice: numParam("max_spice"),
      exclude_allergens: allergensParam
        ? allergensParam.split(",").map((s) => s.trim()).filter(Boolean)
        : undefined,
      safe_only: searchParams.get("safe_only") === "true",
    });

    return NextResponse.json(data);
  } catch (err) {
    return handleRouteError(err);
  }
}
