import { NextResponse } from "next/server";
import { z } from "zod";
import { createEvalUserWithToken } from "@/lib/auth";
import { handleRouteError, jsonError } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const EvalTokenSchema = z.object({
  diet: z.string().optional().default("veg"),
  allergens: z.array(z.string()).optional().default([]),
  city: z.string().optional().default("Bengaluru"),
  budget: z.number().finite().positive().optional().default(500),
  address: z.string().optional(),
  name: z.string().optional(),
  lat: z.number().finite().optional(),
  lng: z.number().finite().optional(),
});

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    },
  });
}

export async function POST(req: Request) {
  try {
    let raw: unknown = {};
    try {
      raw = await req.json();
    } catch {
      return jsonError("INVALID_JSON", "Request body must be valid JSON.", 400);
    }

    const parsed = EvalTokenSchema.safeParse(raw);
    if (!parsed.success) {
      return jsonError(
        "VALIDATION_ERROR",
        "Invalid eval token profile.",
        400,
        parsed.error.flatten()
      );
    }

    const { token, user, expiresAt } = await createEvalUserWithToken(parsed.data);

    return NextResponse.json(
      {
        token,
        userId: user.id,
        expiresAt,
        profile: {
          diet: user.diet,
          allergens: user.allergens,
          city: user.city,
          budget: user.defaultBudget,
          address: user.address,
        },
        mcpEndpoint: "/mcp",
      },
      {
        status: 201,
        headers: {
          "Access-Control-Allow-Origin": "*",
        },
      }
    );
  } catch (err) {
    return handleRouteError(err);
  }
}
