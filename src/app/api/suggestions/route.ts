import { NextResponse } from "next/server";
import { getRequestAuth } from "@/lib/auth";
import { buildGuestProfile, handleRouteError } from "@/lib/http";
import { getSmartSuggestions } from "@/lib/services/suggestions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const auth = await getRequestAuth(req);
    const cityParam = searchParams.get("city") || "Bengaluru";
    const user = auth?.user ?? buildGuestProfile(cityParam);
    const suggestions = await getSmartSuggestions(user);
    return NextResponse.json(suggestions);
  } catch (err) {
    return handleRouteError(err);
  }
}
