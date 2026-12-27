import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import * as schema from "@/lib/db/schema";
import { handleRouteError, requireAuth } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const auth = await requireAuth(req);
    if (!auth.ok) return auth.response;
    const db = await getDb();
    const list = await db
      .select()
      .from(schema.conversations)
      .where(eq(schema.conversations.userId, auth.user.id))
      .orderBy(desc(schema.conversations.updatedAt))
      .limit(20);
    return NextResponse.json({ conversations: list });
  } catch (err) {
    return handleRouteError(err);
  }
}
