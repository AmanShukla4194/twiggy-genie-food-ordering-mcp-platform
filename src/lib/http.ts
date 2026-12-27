import { NextResponse } from "next/server";
import { getRequestAuth } from "./auth";
import { CITY_DEFAULTS, type UserProfile } from "./constants";
import { CommerceError } from "./services/commerce";

export function jsonError(code: string, message: string, status = 400, details?: unknown) {
  return NextResponse.json(
    {
      error: {
        code,
        message,
        ...(details ? { details } : {}),
      },
    },
    { status }
  );
}

export function handleRouteError(err: unknown) {
  if (err instanceof CommerceError) {
    return jsonError(err.code, err.message, err.status, err.details);
  }
  console.error("[API Error]", err);
  const msg = err instanceof Error ? err.message : "Internal server error";
  return jsonError("INTERNAL_ERROR", msg, 500);
}

export async function requireAuth(req: Request): Promise<
  | { ok: true; user: UserProfile; token: string }
  | { ok: false; response: NextResponse }
> {
  const auth = await getRequestAuth(req);
  if (!auth) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: {
            code: "UNAUTHORIZED",
            message: "Authentication required. Sign in or pass Authorization: Bearer <token>.",
          },
        },
        {
          status: 401,
          headers: { "WWW-Authenticate": 'Bearer realm="twiggy-genie"' },
        }
      ),
    };
  }
  return { ok: true, user: auth.user, token: auth.token };
}

export function buildGuestProfile(city = "Bengaluru"): UserProfile {
  const key = (Object.keys(CITY_DEFAULTS).find(
    (c) => c.toLowerCase() === city.toLowerCase()
  ) || "Bengaluru") as keyof typeof CITY_DEFAULTS;
  const def = CITY_DEFAULTS[key];
  return {
    id: "guest",
    name: "Guest",
    email: "guest@twiggy.local",
    address: def.defaultAddress,
    city: def.city,
    lat: def.lat,
    lng: def.lng,
    diet: "nonveg",
    allergens: [],
    defaultBudget: 500,
    preferredLanguage: "en",
    isEvalUser: false,
  };
}
