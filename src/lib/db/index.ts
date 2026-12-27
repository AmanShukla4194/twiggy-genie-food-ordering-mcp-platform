import fs from "fs";
import path from "path";
import { drizzle as drizzlePg, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { drizzle as drizzlePglite, type PgliteDatabase } from "drizzle-orm/pglite";
import { Pool } from "pg";
import { PGlite } from "@electric-sql/pglite";
import { count } from "drizzle-orm";
import * as schema from "./schema";
import { SCHEMA_SQL } from "./sql-init";
import { seedDatabase } from "./seed";

export type AppDb = NodePgDatabase<typeof schema> | PgliteDatabase<typeof schema>;

interface DbSingleton {
  db: AppDb;
  driver: "postgres" | "pglite";
  initPromise: Promise<void>;
  pglite?: PGlite;
  pool?: Pool;
}

const globalForDb = globalThis as unknown as {
  __twiggyDb?: DbSingleton;
};

function isPostgresUrl(url: string | undefined): url is string {
  return Boolean(
    url && (url.startsWith("postgres://") || url.startsWith("postgresql://"))
  );
}

async function execRawSql(singleton: DbSingleton, sqlText: string) {
  if (singleton.driver === "postgres" && singleton.pool) {
    await singleton.pool.query(sqlText);
  } else if (singleton.pglite) {
    await singleton.pglite.exec(sqlText);
  }
}

function createSingleton(): DbSingleton {
  const dbUrl = process.env.DATABASE_URL?.trim();

  if (isPostgresUrl(dbUrl)) {
    const needsSsl =
      dbUrl.includes("neon.tech") ||
      dbUrl.includes("supabase") ||
      dbUrl.includes("sslmode=require") ||
      process.env.PGSSLMODE === "require";
    const pool = new Pool({
      connectionString: dbUrl,
      max: 10,
      ssl: needsSsl ? { rejectUnauthorized: false } : undefined,
    });
    const db = drizzlePg(pool, { schema });
    const singleton: DbSingleton = {
      db,
      driver: "postgres",
      pool,
      initPromise: Promise.resolve(),
    };
    singleton.initPromise = initializeDb(singleton);
    return singleton;
  }

  // Zero-config local embedded real PostgreSQL via PGlite
  const useMemory =
    process.env.PGLITE_MEMORY === "1" || process.env.NODE_ENV === "test";
  let pglite: PGlite;
  if (useMemory) {
    pglite = new PGlite();
  } else {
    const dataDir = path.resolve(
      process.cwd(),
      process.env.PGLITE_DATA_DIR || ".data/pgdata"
    );
    fs.mkdirSync(dataDir, { recursive: true });
    pglite = new PGlite(dataDir);
  }
  const db = drizzlePglite(pglite, { schema });
  const singleton: DbSingleton = {
    db,
    driver: "pglite",
    pglite,
    initPromise: Promise.resolve(),
  };
  singleton.initPromise = initializeDb(singleton);
  return singleton;
}

async function initializeDb(singleton: DbSingleton) {
  await execRawSql(singleton, SCHEMA_SQL);
  const existing = await singleton.db
    .select({ value: count() })
    .from(schema.restaurants);
  const restaurantCount = Number(existing[0]?.value ?? 0);
  if (restaurantCount < 120) {
    await seedDatabase(singleton.db);
  }
}

export async function getDb(): Promise<AppDb> {
  if (!globalForDb.__twiggyDb) {
    globalForDb.__twiggyDb = createSingleton();
  }
  await globalForDb.__twiggyDb.initPromise;
  return globalForDb.__twiggyDb.db;
}

export function getDbDriver(): "postgres" | "pglite" {
  if (globalForDb.__twiggyDb) return globalForDb.__twiggyDb.driver;
  return isPostgresUrl(process.env.DATABASE_URL?.trim()) ? "postgres" : "pglite";
}

export async function resetDbForTests(): Promise<void> {
  if (globalForDb.__twiggyDb?.pglite) {
    await globalForDb.__twiggyDb.pglite.close();
  }
  if (globalForDb.__twiggyDb?.pool) {
    await globalForDb.__twiggyDb.pool.end();
  }
  globalForDb.__twiggyDb = undefined;
}
