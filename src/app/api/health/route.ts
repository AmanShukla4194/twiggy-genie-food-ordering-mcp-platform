import { NextResponse } from "next/server";
import { count } from "drizzle-orm";
import { getDb, getDbDriver } from "@/lib/db";
import * as schema from "@/lib/db/schema";
import { resolveLlmConfig } from "@/lib/agent/llm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const db = await getDb();
    const [restCount] = await db.select({ n: count() }).from(schema.restaurants);
    const [dishCount] = await db.select({ n: count() }).from(schema.dishes);
    const llm = resolveLlmConfig();

    return NextResponse.json({
      status: "ok",
      service: "twiggy-genie",
      dbDriver: getDbDriver(),
      dataset: {
        restaurants: Number(restCount?.n ?? 0),
        dishes: Number(dishCount?.n ?? 0),
      },
      llmConfigured: Boolean(llm),
      llmProvider: llm?.provider ?? null,
      llmModel: llm?.model ?? null,
      mcpEndpoint: "/mcp",
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      {
        status: "error",
        message: err instanceof Error ? err.message : "Health check failed",
      },
      { status: 500 }
    );
  }
}
