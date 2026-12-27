import { NextResponse } from "next/server";
import { z } from "zod";
import { handleRouteError, jsonError, requireAuth } from "@/lib/http";
import { previewOrder } from "@/lib/services/commerce";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PreviewSchema = z.object({
  delivery_address: z.string().optional(),
  notes: z.string().max(240).optional(),
});

export async function POST(req: Request) {
  try {
    const auth = await requireAuth(req);
    if (!auth.ok) return auth.response;

    let raw: unknown = {};
    try {
      raw = await req.json();
    } catch {
      raw = {};
    }
    const parsed = PreviewSchema.safeParse(raw);
    if (!parsed.success) {
      return jsonError("VALIDATION_ERROR", "Invalid preview payload.", 400);
    }

    const preview = await previewOrder(auth.user, parsed.data);
    return NextResponse.json(preview);
  } catch (err) {
    return handleRouteError(err);
  }
}
