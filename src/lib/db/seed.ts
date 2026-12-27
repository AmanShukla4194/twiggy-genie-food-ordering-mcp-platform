import crypto from "crypto";
import fs from "fs";
import path from "path";
import { eq } from "drizzle-orm";
import * as schema from "./schema";
import type { AppDb } from "./index";
import { sanitizeUntrustedText } from "../guardrails";
import { CITY_DEFAULTS, type City, type Diet } from "../constants";

interface RawRestaurant {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  lat: number;
  lng: number;
  rating: number;
  open_hours: string;
  is_open: boolean;
  price_band: number;
}

interface RawDish {
  id: string;
  restaurant_id: string;
  name: string;
  veg_type: string;
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  price: number;
  prep_minutes: number;
  rating: number;
}

function resolveDatasetPath(filename: string): string {
  const candidates = [
    path.resolve(process.cwd(), "twiggy_genie_v1", filename),
    path.resolve(process.cwd(), "data", filename),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  throw new Error(
    `Dataset file ${filename} not found. Checked: ${candidates.join(", ")}`
  );
}

export function hashPasswordSync(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

export interface DemoAccountSpec {
  id: string;
  email: string;
  password: string;
  name: string;
  city: City;
  diet: Diet;
  allergens: string[];
  defaultBudget: number;
  preferredLanguage: "en" | "hinglish";
}

export const DEMO_ACCOUNTS: DemoAccountSpec[] = [
  {
    id: "user_demo_priya",
    email: "priya@twiggy.demo",
    password: "DemoPassword123!",
    name: "Priya Sharma",
    city: "Bengaluru",
    diet: "veg",
    allergens: ["peanut"],
    defaultBudget: 400,
    preferredLanguage: "en",
  },
  {
    id: "user_demo_rohan",
    email: "rohan@twiggy.demo",
    password: "DemoPassword123!",
    name: "Rohan Mehta",
    city: "Mumbai",
    diet: "jain",
    allergens: [],
    defaultBudget: 500,
    preferredLanguage: "hinglish",
  },
  {
    id: "user_demo_ananya",
    email: "ananya@twiggy.demo",
    password: "DemoPassword123!",
    name: "Ananya Iyer",
    city: "Chennai",
    diet: "nonveg",
    allergens: ["shellfish"],
    defaultBudget: 600,
    preferredLanguage: "en",
  },
  {
    id: "user_demo_kabir",
    email: "kabir@twiggy.demo",
    password: "DemoPassword123!",
    name: "Kabir Verma",
    city: "Delhi",
    diet: "veg",
    allergens: ["dairy"],
    defaultBudget: 450,
    preferredLanguage: "hinglish",
  },
];

export async function seedDatabase(db: AppDb): Promise<{
  restaurants: number;
  dishes: number;
  demoUsers: number;
}> {
  const restaurantsRaw = JSON.parse(
    fs.readFileSync(resolveDatasetPath("restaurants.json"), "utf-8")
  ) as RawRestaurant[];
  const dishesRaw = JSON.parse(
    fs.readFileSync(resolveDatasetPath("dishes.json"), "utf-8")
  ) as RawDish[];

  // Seed restaurants in batches (keep exact R001..R120 IDs)
  const restRows = restaurantsRaw.map((r) => {
    const check = sanitizeUntrustedText(r.description);
    return {
      id: r.id,
      name: r.name,
      city: r.city,
      cuisine: r.cuisine,
      descriptionRaw: r.description,
      descriptionSanitized: check.sanitized,
      injectionFlagged: check.injectionFlagged,
      lat: r.lat,
      lng: r.lng,
      rating: r.rating,
      openHours: r.open_hours,
      isOpen: Boolean(r.is_open),
      priceBand: r.price_band,
    };
  });

  for (let i = 0; i < restRows.length; i += 40) {
    await db
      .insert(schema.restaurants)
      .values(restRows.slice(i, i + 40))
      .onConflictDoNothing();
  }

  // Seed dishes in batches (keep exact D0001..D3000 IDs)
  const dishRows = dishesRaw.map((d) => ({
    id: d.id,
    restaurantId: d.restaurant_id,
    name: d.name,
    vegType: d.veg_type,
    jainFriendly: Boolean(d.jain_friendly),
    spiceLevel: d.spice_level,
    allergens: Array.isArray(d.allergens) ? d.allergens : [],
    price: d.price,
    prepMinutes: d.prep_minutes,
    rating: d.rating,
  }));

  for (let i = 0; i < dishRows.length; i += 100) {
    await db
      .insert(schema.dishes)
      .values(dishRows.slice(i, i + 100))
      .onConflictDoNothing();
  }

  // Seed demo users (idempotent)
  for (const account of DEMO_ACCOUNTS) {
    const cityDef = CITY_DEFAULTS[account.city];
    await db
      .insert(schema.users)
      .values({
        id: account.id,
        email: account.email,
        passwordHash: hashPasswordSync(account.password),
        name: account.name,
        address: cityDef.defaultAddress,
        city: account.city,
        lat: cityDef.lat,
        lng: cityDef.lng,
        diet: account.diet,
        allergens: account.allergens,
        defaultBudget: account.defaultBudget,
        preferredLanguage: account.preferredLanguage,
        isEvalUser: false,
      })
      .onConflictDoNothing();

    await db
      .insert(schema.carts)
      .values({ userId: account.id, restaurantId: null })
      .onConflictDoNothing();
  }

  // Seed past delivered orders for Priya & Kabir so G2 Preference Memory works immediately!
  await seedHistoricalOrders(db);

  return {
    restaurants: restRows.length,
    dishes: dishRows.length,
    demoUsers: DEMO_ACCOUNTS.length,
  };
}

async function seedHistoricalOrders(db: AppDb) {
  const existingPriya = await db
    .select({ id: schema.orders.id })
    .from(schema.orders)
    .where(eq(schema.orders.id, "ORD-DEMO01"));

  if (existingPriya.length === 0) {
    const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
    const fiveDaysAgo = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000);

    await db
      .insert(schema.orders)
      .values([
        {
          id: "ORD-DEMO01",
          userId: "user_demo_priya",
          restaurantId: "R001",
          restaurantName: "Chaat Hub 1",
          restaurantCity: "Bengaluru",
          confirmationId: "cfg_demo_seed_01",
          status: "DELIVERED",
          subtotal: 286,
          deliveryFee: 25,
          packagingFee: 12,
          gst: 14,
          total: 337,
          deliveryAddress: CITY_DEFAULTS.Bengaluru.defaultAddress,
          etaMinutes: 30,
          notes: "Extra chutney please",
          placedAt: twoDaysAgo,
          updatedAt: twoDaysAgo,
        },
        {
          id: "ORD-DEMO02",
          userId: "user_demo_priya",
          restaurantId: "R001",
          restaurantName: "Chaat Hub 1",
          restaurantCity: "Bengaluru",
          confirmationId: "cfg_demo_seed_02",
          status: "DELIVERED",
          subtotal: 286,
          deliveryFee: 25,
          packagingFee: 12,
          gst: 14,
          total: 337,
          deliveryAddress: CITY_DEFAULTS.Bengaluru.defaultAddress,
          etaMinutes: 28,
          notes: null,
          placedAt: fiveDaysAgo,
          updatedAt: fiveDaysAgo,
        },
      ])
      .onConflictDoNothing();

    await db
      .insert(schema.orderItems)
      .values([
        {
          orderId: "ORD-DEMO01",
          dishId: "D0007",
          dishName: "Medu Vada",
          quantity: 1,
          unitPrice: 286,
          lineTotal: 286,
          vegType: "veg",
          jainFriendly: true,
          spiceLevel: 2,
          allergens: [],
        },
        {
          orderId: "ORD-DEMO02",
          dishId: "D0007",
          dishName: "Medu Vada",
          quantity: 1,
          unitPrice: 286,
          lineTotal: 286,
          vegType: "veg",
          jainFriendly: true,
          spiceLevel: 2,
          allergens: [],
        },
      ])
      .onConflictDoNothing();

    await db
      .insert(schema.orderEvents)
      .values([
        {
          orderId: "ORD-DEMO01",
          status: "PLACED",
          note: "Order placed",
          createdAt: twoDaysAgo,
        },
        {
          orderId: "ORD-DEMO01",
          status: "DELIVERED",
          note: "Delivered to Indiranagar",
          createdAt: new Date(twoDaysAgo.getTime() + 28 * 60 * 1000),
        },
        {
          orderId: "ORD-DEMO02",
          status: "PLACED",
          note: "Order placed",
          createdAt: fiveDaysAgo,
        },
        {
          orderId: "ORD-DEMO02",
          status: "DELIVERED",
          note: "Delivered to Indiranagar",
          createdAt: new Date(fiveDaysAgo.getTime() + 26 * 60 * 1000),
        },
      ])
      .onConflictDoNothing();
  }
}
