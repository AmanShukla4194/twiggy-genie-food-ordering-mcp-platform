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
    const auth = await getRequestAuth(req);
    const user = auth?.user ?? buildGuestProfile();
    const data = await getMenu(user, { restaurant_id: id });
    return NextResponse.json(data);
  } catch (err) {
    return handleRouteError(err);
  }
}
