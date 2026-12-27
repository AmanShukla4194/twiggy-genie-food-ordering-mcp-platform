import crypto from "crypto";
import { and, eq, gt, isNull } from "drizzle-orm";
import { getDb } from "./db";
import * as schema from "./db/schema";
import type { UserProfile } from "./constants";
import {
  getCityDefault,
  normalizeAllergens,
  normalizeCity,
  normalizeDiet,
} from "./geo";
import { hashPasswordSync } from "./db/seed";

export const SESSION_COOKIE_NAME = "twiggy_session";
const TOKEN_TTL_DAYS = 30;

function getTokenPepper(): string {
  return process.env.TOKEN_PEPPER || "";
}

export function hashToken(rawToken: string): string {
  return crypto
    .createHash("sha256")
    .update(`${getTokenPepper()}:${rawToken}`)
    .digest("hex");
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, hexKey] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hexKey, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function toUserProfile(row: typeof schema.users.$inferSelect): UserProfile {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    address: row.address,
    city: normalizeCity(row.city),
    lat: row.lat,
    lng: row.lng,
    diet: normalizeDiet(row.diet),
    allergens: Array.isArray(row.allergens) ? row.allergens : [],
    defaultBudget: row.defaultBudget,
    preferredLanguage: row.preferredLanguage === "hinglish" ? "hinglish" : "en",
    isEvalUser: row.isEvalUser,
  };
}

export async function issueToken(
  userId: string,
  label = "session",
  ttlDays = TOKEN_TTL_DAYS
): Promise<{ token: string; expiresAt: Date }> {
  const db = await getDb();
  const rawToken = `twg_${crypto.randomBytes(24).toString("base64url")}`;
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000);
  await db.insert(schema.authTokens).values({
    id: `tok_${crypto.randomBytes(8).toString("hex")}`,
    userId,
    tokenHash,
    label,
    expiresAt,
  });
  return { token: rawToken, expiresAt };
}

export async function revokeToken(rawToken: string): Promise<void> {
  const db = await getDb();
  const tokenHash = hashToken(rawToken);
  await db
    .update(schema.authTokens)
    .set({ revokedAt: new Date() })
    .where(eq(schema.authTokens.tokenHash, tokenHash));
}

export async function resolveUserByToken(
  rawToken: string | null | undefined
): Promise<UserProfile | null> {
  if (!rawToken || rawToken.trim().length < 8) return null;
  const db = await getDb();
  const tokenHash = hashToken(rawToken.trim());
  const now = new Date();
  const rows = await db
    .select({
      user: schema.users,
    })
    .from(schema.authTokens)
    .innerJoin(schema.users, eq(schema.authTokens.userId, schema.users.id))
    .where(
      and(
        eq(schema.authTokens.tokenHash, tokenHash),
        isNull(schema.authTokens.revokedAt),
        gt(schema.authTokens.expiresAt, now)
      )
    )
    .limit(1);

  if (rows.length === 0) return null;
  return toUserProfile(rows[0].user);
}

export function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.get("authorization") || req.headers.get("Authorization");
  if (authHeader && /^Bearer\s+/i.test(authHeader)) {
    return authHeader.replace(/^Bearer\s+/i, "").trim();
  }
  return null;
}

export function extractCookieToken(req: Request): string | null {
  const cookieHeader = req.headers.get("cookie");
  if (!cookieHeader) return null;
  const pairs = cookieHeader.split(";");
  for (const pair of pairs) {
    const idx = pair.indexOf("=");
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    const val = pair.slice(idx + 1).trim();
    if (key === SESSION_COOKIE_NAME) {
      return decodeURIComponent(val);
    }
  }
  return null;
}

export async function getRequestAuth(req: Request): Promise<{
  user: UserProfile;
  token: string;
} | null> {
  const bearer = extractBearerToken(req);
  if (bearer) {
    const user = await resolveUserByToken(bearer);
    if (user) return { user, token: bearer };
    return null;
  }
  const cookieTok = extractCookieToken(req);
  if (cookieTok) {
    const user = await resolveUserByToken(cookieTok);
    if (user) return { user, token: cookieTok };
  }
  return null;
}

export async function createUserAccount(input: {
  email: string;
  password: string;
  name: string;
  city?: string;
  address?: string;
  lat?: number;
  lng?: number;
  diet?: string;
  allergens?: string[];
  defaultBudget?: number;
  preferredLanguage?: "en" | "hinglish";
  isEvalUser?: boolean;
}): Promise<UserProfile> {
  const db = await getDb();
  const cityDef = getCityDefault(input.city || "Bengaluru");
  const userId = `${input.isEvalUser ? "eval" : "user"}_${crypto
    .randomBytes(8)
    .toString("hex")}`;
  const cleanEmail = input.email.trim().toLowerCase();
  const passwordHash = hashPasswordSync(input.password);
  const diet = normalizeDiet(input.diet || "veg");
  const allergens = normalizeAllergens(input.allergens || []);
  const budget = Math.max(
    50,
    Math.min(50000, Math.round(Number(input.defaultBudget ?? 500)))
  );

  const [inserted] = await db
    .insert(schema.users)
    .values({
      id: userId,
      email: cleanEmail,
      passwordHash,
      name: input.name.trim() || "Twiggy User",
      address: (input.address || cityDef.defaultAddress).trim(),
      city: cityDef.city,
      lat: typeof input.lat === "number" ? input.lat : cityDef.lat,
      lng: typeof input.lng === "number" ? input.lng : cityDef.lng,
      diet,
      allergens,
      defaultBudget: budget,
      preferredLanguage:
        input.preferredLanguage === "hinglish" ? "hinglish" : "en",
      isEvalUser: Boolean(input.isEvalUser),
    })
    .returning();

  await db
    .insert(schema.carts)
    .values({ userId: inserted.id, restaurantId: null })
    .onConflictDoNothing();

  return toUserProfile(inserted);
}

export async function createEvalUserWithToken(input: {
  diet?: string;
  allergens?: string[];
  city?: string;
  budget?: number;
  address?: string;
  name?: string;
  lat?: number;
  lng?: number;
}): Promise<{ token: string; user: UserProfile; expiresAt: string }> {
  const suffix = crypto.randomBytes(6).toString("hex");
  const user = await createUserAccount({
    email: `eval-${suffix}@twiggy.local`,
    password: crypto.randomBytes(18).toString("base64url"),
    name: input.name || `Eval User ${suffix.slice(0, 4)}`,
    city: input.city || "Bengaluru",
    address: input.address,
    lat: input.lat,
    lng: input.lng,
    diet: input.diet || "veg",
    allergens: input.allergens || [],
    defaultBudget: typeof input.budget === "number" ? input.budget : 500,
    isEvalUser: true,
  });
  const { token, expiresAt } = await issueToken(user.id, "eval-mcp", 30);
  return { token, user, expiresAt: expiresAt.toISOString() };
}

export async function getUserById(userId: string): Promise<UserProfile | null> {
  const db = await getDb();
  const rows = await db
    .select()
    .from(schema.users)
    .where(eq(schema.users.id, userId))
    .limit(1);
  if (rows.length === 0) return null;
  return toUserProfile(rows[0]);
}

export function buildSessionCookieHeader(token: string, maxAgeDays = 30): string {
  const isProd = process.env.NODE_ENV === "production";
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    `Path=/`,
    `HttpOnly`,
    `SameSite=Lax`,
    `Max-Age=${maxAgeDays * 24 * 60 * 60}`,
  ];
  if (isProd) parts.push("Secure");
  return parts.join("; ");
}

export function buildClearSessionCookieHeader(): string {
  const isProd = process.env.NODE_ENV === "production";
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    `Path=/`,
    `HttpOnly`,
    `SameSite=Lax`,
    `Max-Age=0`,
  ];
  if (isProd) parts.push("Secure");
  return parts.join("; ");
}
