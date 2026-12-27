import { NextResponse } from "next/server";
import { handleRouteError, requireAuth } from "@/lib/http";
import { getUserPreferenceMemory } from "@/lib/services/memory";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const auth = await requireAuth(req);
    if (!auth.ok) return auth.response;
    const memory = await getUserPreferenceMemory(auth.user);
    return NextResponse.json(memory);
  } catch (err) {
    return handleRouteError(err);
  }
}
