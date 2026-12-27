import { NextResponse } from "next/server";
import { z } from "zod";
import { handleRouteError, jsonError, requireAuth } from "@/lib/http";
import { createGroupOrder } from "@/lib/services/group-orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CreateGroupSchema = z.object({
  restaurant_id: z.string().min(1),
  title: z.string().max(80).optional(),
});

export async function POST(req: Request) {
  try {
    const auth = await requireAuth(req);
    if (!auth.ok) return auth.response;
    const raw = await req.json();
    const parsed = CreateGroupSchema.safeParse(raw);
    if (!parsed.success) {
      return jsonError("VALIDATION_ERROR", "Provide a valid restaurant_id.", 400);
    }
    const group = await createGroupOrder(auth.user, parsed.data);
    return NextResponse.json(group, { status: 201 });
  } catch (err) {
    return handleRouteError(err);
  }
}
