import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { toUserProfile } from "@/lib/auth";
import { getDb } from "@/lib/db";
import * as schema from "@/lib/db/schema";
import { getCityDefault, normalizeAllergens, normalizeCity, normalizeDiet } from "@/lib/geo";
import { checkAddressInjection } from "@/lib/guardrails";
import { handleRouteError, jsonError, requireAuth } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UpdateProfileSchema = z.object({
  name: z.string().min(1).max(80).optional(),
  address: z.string().min(3).max(240).optional(),
  city: z.string().optional(),
  diet: z.string().optional(),
  allergens: z.array(z.string()).optional(),
  defaultBudget: z.number().finite().min(50).max(50000).optional(),
  preferredLanguage: z.enum(["en", "hinglish"]).optional(),
});

export async function GET(req: Request) {
  try {
    const auth = await requireAuth(req);
    if (!auth.ok) return auth.response;
    return NextResponse.json({ profile: auth.user });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const auth = await requireAuth(req);
    if (!auth.ok) return auth.response;

    const raw = await req.json();
    const parsed = UpdateProfileSchema.safeParse(raw);
    if (!parsed.success) {
      return jsonError("VALIDATION_ERROR", "Invalid profile fields.", 400, parsed.error.flatten());
    }

    const db = await getDb();
    const updates: Partial<typeof schema.users.$inferInsert> = {
      updatedAt: new Date(),
    };

    if (parsed.data.name) updates.name = parsed.data.name.trim();
    if (parsed.data.city) {
      const city = normalizeCity(parsed.data.city);
      const cityDef = getCityDefault(city);
      updates.city = city;
      updates.lat = cityDef.lat;
      updates.lng = cityDef.lng;
      if (!parsed.data.address && city !== auth.user.city) {
        updates.address = cityDef.defaultAddress;
      }
    }
    if (parsed.data.address) {
      const check = checkAddressInjection(parsed.data.address);
      if (check.suspicious) {
        return jsonError("SUSPICIOUS_ADDRESS", check.reason || "Invalid address.", 400);
      }
      updates.address = parsed.data.address.trim();
    }
    if (parsed.data.diet) updates.diet = normalizeDiet(parsed.data.diet);
    if (parsed.data.allergens) updates.allergens = normalizeAllergens(parsed.data.allergens);
    if (typeof parsed.data.defaultBudget === "number") {
      updates.defaultBudget = Math.round(parsed.data.defaultBudget);
    }
    if (parsed.data.preferredLanguage) {
      updates.preferredLanguage = parsed.data.preferredLanguage;
    }

    const [updated] = await db
      .update(schema.users)
      .set(updates)
      .where(eq(schema.users.id, auth.user.id))
      .returning();

    return NextResponse.json({ profile: toUserProfile(updated) });
  } catch (err) {
    return handleRouteError(err);
  }
}
