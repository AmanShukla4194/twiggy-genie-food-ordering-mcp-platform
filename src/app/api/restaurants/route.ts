import { NextResponse } from "next/server";
import { getRequestAuth } from "@/lib/auth";
import { buildGuestProfile, handleRouteError } from "@/lib/http";
import { searchRestaurants } from "@/lib/services/commerce";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const auth = await getRequestAuth(req);
    const cityParam = searchParams.get("city") || undefined;
    const user = auth?.user ?? buildGuestProfile(cityParam || "Bengaluru");

    const numParam = (k: string) => {
      const v = searchParams.get(k);
      if (v === null || v === "") return undefined;
      const n = Number(v);
      return Number.isFinite(n) ? n : undefined;
    };

    const allergensParam = searchParams.get("exclude_allergens");
    const sortByRaw = searchParams.get("sort_by");
    const sortBy =
      sortByRaw === "eta" || sortByRaw === "price" || sortByRaw === "rating"
        ? sortByRaw
        : "rating";

    const data = await searchRestaurants(user, {
      city: cityParam,
      cuisine: searchParams.get("cuisine") || undefined,
      query: searchParams.get("query") || undefined,
      diet: searchParams.get("diet") || undefined,
      max_price: numParam("max_price"),
      min_rating: numParam("min_rating"),
      max_eta_minutes: numParam("max_eta_minutes"),
      min_spice: numParam("min_spice"),
      max_spice: numParam("max_spice"),
      open_only: searchParams.get("open_only") === "true",
      exclude_allergens: allergensParam
        ? allergensParam.split(",").map((s) => s.trim()).filter(Boolean)
        : undefined,
      sort_by: sortBy,
      limit: numParam("limit") ?? 24,
    });

    return NextResponse.json(data);
  } catch (err) {
    return handleRouteError(err);
  }
}
