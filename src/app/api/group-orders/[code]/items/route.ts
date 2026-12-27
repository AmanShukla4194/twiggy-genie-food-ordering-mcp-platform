import { NextResponse } from "next/server";
import { z } from "zod";
import { handleRouteError, jsonError } from "@/lib/http";
import { addGroupOrderItem } from "@/lib/services/group-orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const AddGroupItemSchema = z.object({
  participant_name: z.string().min(1).max(40),
  participant_diet: z.string().optional().default("nonveg"),
  participant_allergens: z.array(z.string()).optional().default([]),
  dish_id: z.string().min(1),
  quantity: z.number().int().min(1).max(20).optional().default(1),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ code: string }> }
) {
  try {
    const { code } = await context.params;
    const raw = await req.json();
    const parsed = AddGroupItemSchema.safeParse(raw);
    if (!parsed.success) {
      return jsonError("VALIDATION_ERROR", "Provide your name and a valid dish.", 400);
    }
    const group = await addGroupOrderItem(code, parsed.data);
    return NextResponse.json(group, { status: 201 });
  } catch (err) {
    return handleRouteError(err);
  }
}
