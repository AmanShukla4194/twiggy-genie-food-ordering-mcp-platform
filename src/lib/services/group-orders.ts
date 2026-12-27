import { and, asc, eq } from "drizzle-orm";
import { getDb } from "../db";
import * as schema from "../db/schema";
import type { UserProfile } from "../constants";
import { computePricing, normalizeAllergens, normalizeDiet } from "../geo";
import { evaluateDishSafety, generateGroupCode } from "../guardrails";
import { addToCart, clearCart, CommerceError } from "./commerce";

export interface GroupOrderDTO {
  code: string;
  title: string;
  host_name: string;
  host_user_id: string;
  city: string;
  status: string;
  restaurant: {
    id: string;
    name: string;
    cuisine: string;
    city: string;
    rating: number;
    is_open: boolean;
  };
  items: Array<{
    id: number;
    participant_name: string;
    participant_diet: string;
    participant_allergens: string[];
    dish_id: string;
    dish_name: string;
    veg_type: string;
    jain_friendly: boolean;
    spice_level: number;
    allergens: string[];
    quantity: number;
    unit_price: number;
    line_total: number;
  }>;
  splits: Array<{
    participant_name: string;
    subtotal: number;
    item_count: number;
  }>;
  pricing: ReturnType<typeof computePricing>;
  created_at: string;
}

export async function createGroupOrder(
  user: UserProfile,
  input: { restaurant_id: string; title?: string }
): Promise<GroupOrderDTO> {
  const db = await getDb();
  const restId = input.restaurant_id.trim().toUpperCase();
  const restRows = await db
    .select()
    .from(schema.restaurants)
    .where(eq(schema.restaurants.id, restId))
    .limit(1);

  if (restRows.length === 0) {
    throw new CommerceError("RESTAURANT_NOT_FOUND", "Restaurant not found.", 404);
  }
  const rest = restRows[0];
  if (!rest.isOpen) {
    throw new CommerceError(
      "RESTAURANT_CLOSED",
      `${rest.name} is closed and cannot host a group order.`,
      409
    );
  }

  const code = generateGroupCode();
  await db.insert(schema.groupOrders).values({
    code,
    hostUserId: user.id,
    hostName: user.name,
    restaurantId: rest.id,
    title: input.title?.trim() || `${user.name.split(" ")[0]}'s Squad Order`,
    city: rest.city,
    status: "OPEN",
  });

  // Seed group room with host's current cart items if from the same restaurant
  const hostCart = await db
    .select({
      item: schema.cartItems,
      dish: schema.dishes,
    })
    .from(schema.cartItems)
    .innerJoin(schema.dishes, eq(schema.cartItems.dishId, schema.dishes.id))
    .where(eq(schema.cartItems.userId, user.id));

  for (const row of hostCart) {
    if (row.dish.restaurantId === rest.id) {
      await db.insert(schema.groupOrderItems).values({
        groupCode: code,
        participantName: user.name,
        participantDiet: user.diet,
        participantAllergens: user.allergens,
        dishId: row.dish.id,
        quantity: row.item.quantity,
      });
    }
  }

  return getGroupOrder(code);
}

export async function getGroupOrder(code: string): Promise<GroupOrderDTO> {
  const db = await getDb();
  const cleanCode = code.trim().toUpperCase();
  const rows = await db
    .select({
      group: schema.groupOrders,
      restaurant: schema.restaurants,
    })
    .from(schema.groupOrders)
    .innerJoin(
      schema.restaurants,
      eq(schema.groupOrders.restaurantId, schema.restaurants.id)
    )
    .where(eq(schema.groupOrders.code, cleanCode))
    .limit(1);

  if (rows.length === 0) {
    throw new CommerceError(
      "GROUP_ORDER_NOT_FOUND",
      `Group order "${cleanCode}" was not found.`,
      404
    );
  }

  const { group, restaurant } = rows[0];
  const itemRows = await db
    .select({
      item: schema.groupOrderItems,
      dish: schema.dishes,
    })
    .from(schema.groupOrderItems)
    .innerJoin(schema.dishes, eq(schema.groupOrderItems.dishId, schema.dishes.id))
    .where(eq(schema.groupOrderItems.groupCode, cleanCode))
    .orderBy(asc(schema.groupOrderItems.createdAt));

  let subtotal = 0;
  const splitMap = new Map<string, { subtotal: number; item_count: number }>();

  const items = itemRows.map(({ item, dish }) => {
    const lineTotal = dish.price * item.quantity;
    subtotal += lineTotal;
    const prev = splitMap.get(item.participantName) ?? {
      subtotal: 0,
      item_count: 0,
    };
    splitMap.set(item.participantName, {
      subtotal: prev.subtotal + lineTotal,
      item_count: prev.item_count + item.quantity,
    });
    return {
      id: item.id,
      participant_name: item.participantName,
      participant_diet: item.participantDiet,
      participant_allergens: item.participantAllergens ?? [],
      dish_id: dish.id,
      dish_name: dish.name,
      veg_type: dish.vegType,
      jain_friendly: dish.jainFriendly,
      spice_level: dish.spiceLevel,
      allergens: dish.allergens ?? [],
      quantity: item.quantity,
      unit_price: dish.price,
      line_total: lineTotal,
    };
  });

  return {
    code: group.code,
    title: group.title,
    host_name: group.hostName,
    host_user_id: group.hostUserId,
    city: group.city,
    status: group.status,
    restaurant: {
      id: restaurant.id,
      name: restaurant.name,
      cuisine: restaurant.cuisine,
      city: restaurant.city,
      rating: restaurant.rating,
      is_open: restaurant.isOpen,
    },
    items,
    splits: Array.from(splitMap.entries()).map(([participant_name, v]) => ({
      participant_name,
      subtotal: v.subtotal,
      item_count: v.item_count,
    })),
    pricing: computePricing(subtotal),
    created_at: group.createdAt.toISOString(),
  };
}

export async function addGroupOrderItem(
  code: string,
  input: {
    participant_name: string;
    participant_diet?: string;
    participant_allergens?: string[];
    dish_id: string;
    quantity?: number;
  }
): Promise<GroupOrderDTO> {
  const db = await getDb();
  const cleanCode = code.trim().toUpperCase();
  const group = await getGroupOrder(cleanCode);
  if (group.status !== "OPEN") {
    throw new CommerceError("GROUP_LOCKED", "This group order is locked.", 409);
  }
  if (!group.restaurant.is_open) {
    throw new CommerceError(
      "RESTAURANT_CLOSED",
      `${group.restaurant.name} is closed.`,
      409
    );
  }

  const dishRows = await db
    .select()
    .from(schema.dishes)
    .where(eq(schema.dishes.id, input.dish_id.trim().toUpperCase()))
    .limit(1);

  if (dishRows.length === 0 || dishRows[0].restaurantId !== group.restaurant.id) {
    throw new CommerceError(
      "DISH_NOT_FOUND",
      "Dish not found at this group order's restaurant.",
      404
    );
  }

  const dish = dishRows[0];
  const diet = normalizeDiet(input.participant_diet || "nonveg");
  const allergens = normalizeAllergens(input.participant_allergens || []);
  const safety = evaluateDishSafety(
    {
      id: dish.id,
      name: dish.name,
      veg_type: dish.vegType,
      jain_friendly: dish.jainFriendly,
      allergens: dish.allergens ?? [],
    },
    { diet, allergens }
  );

  if (!safety.safe) {
    throw new CommerceError(
      "GUARDRAIL_BLOCKED",
      `Blocked for ${input.participant_name}: ${safety.blockedReasons.join("; ")}`,
      422,
      { blocked_reasons: safety.blockedReasons }
    );
  }

  const qty = Math.max(1, Math.min(20, Math.round(input.quantity ?? 1)));
  await db.insert(schema.groupOrderItems).values({
    groupCode: cleanCode,
    participantName: input.participant_name.trim().slice(0, 40) || "Guest",
    participantDiet: diet,
    participantAllergens: allergens,
    dishId: dish.id,
    quantity: qty,
  });

  await db
    .update(schema.groupOrders)
    .set({ updatedAt: new Date() })
    .where(eq(schema.groupOrders.code, cleanCode));

  return getGroupOrder(cleanCode);
}

export async function removeGroupOrderItem(
  code: string,
  itemId: number
): Promise<GroupOrderDTO> {
  const db = await getDb();
  const cleanCode = code.trim().toUpperCase();
  await db
    .delete(schema.groupOrderItems)
    .where(
      and(
        eq(schema.groupOrderItems.groupCode, cleanCode),
        eq(schema.groupOrderItems.id, itemId)
      )
    );
  return getGroupOrder(cleanCode);
}

/**
 * Host pulls group items into their personal Twiggy cart so checkout still
 * passes the exact same preview_order -> confirmation_id -> place_order flow!
 */
export async function importGroupOrderToHostCart(
  host: UserProfile,
  code: string
) {
  const group = await getGroupOrder(code);
  if (group.items.length === 0) {
    throw new CommerceError("EMPTY_GROUP", "No items in this group order yet.", 400);
  }

  await clearCart(host);
  const aggregated = new Map<string, number>();
  for (const item of group.items) {
    aggregated.set(item.dish_id, (aggregated.get(item.dish_id) ?? 0) + item.quantity);
  }

  const skipped: Array<{ dish_id: string; reason: string }> = [];
  for (const [dishId, qty] of aggregated.entries()) {
    try {
      await addToCart(host, {
        dish_id: dishId,
        quantity: qty,
        mode: "set",
        replace_cart: true,
      });
    } catch (err) {
      if (err instanceof CommerceError) {
        skipped.push({ dish_id: dishId, reason: err.message });
      } else {
        throw err;
      }
    }
  }

  return { group, skipped };
}
