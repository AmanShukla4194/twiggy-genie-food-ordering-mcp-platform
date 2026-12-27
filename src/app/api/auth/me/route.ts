import { NextResponse } from "next/server";
import { getRequestAuth } from "@/lib/auth";
import { handleRouteError } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const auth = await getRequestAuth(req);
    if (!auth) {
      return NextResponse.json({ user: null, token: null });
    }
    return NextResponse.json({ user: auth.user, token: auth.token });
  } catch (err) {
    return handleRouteError(err);
  }
}
