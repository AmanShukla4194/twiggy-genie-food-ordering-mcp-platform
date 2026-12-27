import { desc, eq } from "drizzle-orm";
import { getDb } from "../db";
import * as schema from "../db/schema";
import type { UserProfile } from "../constants";
import { evaluateDishSafety } from "../guardrails";

export interface UserMemoryDTO {
  total_orders: number;
  favorite_restaurants: Array<{
    restaurant_id: string;
    restaurant_name: string;
    order_count: number;
    last_ordered_at: string;
  }>;
  usual_dish: {
    dish_id: string;
    dish_name: string;
    restaurant_id: string;
    restaurant_name: string;
    unit_price: number;
    order_count: number;
    prompt: string;
  } | null;
  preferred_spice_level: number | null;
  average_order_value: number;
}

/**
 * G2: Preference memory derived from a user's past non-cancelled orders.
 */
export async function getUserPreferenceMemory(
  user: UserProfile
): Promise<UserMemoryDTO> {
  const db = await getDb();
  const pastOrders = await db
    .select()
    .from(schema.orders)
    .where(eq(schema.orders.userId, user.id))
    .orderBy(desc(schema.orders.placedAt))
    .limit(25);

  const validOrders = pastOrders.filter((o) => o.status !== "CANCELLED");
  if (validOrders.length === 0) {
    return {
      total_orders: 0,
      favorite_restaurants: [],
      usual_dish: null,
      preferred_spice_level: null,
      average_order_value: user.defaultBudget,
    };
  }

  const restCounts = new Map<
    string,
    { id: string; name: string; count: number; lastAt: Date }
  >();
  const dishCounts = new Map<
    string,
    {
      dishId: string;
      dishName: string;
      restId: string;
      restName: string;
      unitPrice: number;
      count: number;
      vegType: string;
      jainFriendly: boolean;
      allergens: string[];
    }
  >();

  let totalSpend = 0;
  let spiceSum = 0;
  let spiceN = 0;

  for (const ord of validOrders) {
    totalSpend += ord.total;
    const rc = restCounts.get(ord.restaurantId);
    if (rc) {
      rc.count += 1;
      if (ord.placedAt > rc.lastAt) rc.lastAt = ord.placedAt;
    } else {
      restCounts.set(ord.restaurantId, {
        id: ord.restaurantId,
        name: ord.restaurantName,
        count: 1,
        lastAt: ord.placedAt,
      });
    }

    const items = await db
      .select()
      .from(schema.orderItems)
      .where(eq(schema.orderItems.orderId, ord.id));

    for (const item of items) {
      spiceSum += item.spiceLevel * item.quantity;
      spiceN += item.quantity;
      const key = `${ord.restaurantId}::${item.dishId}`;
      const dc = dishCounts.get(key);
      if (dc) {
        dc.count += item.quantity;
      } else {
        dishCounts.set(key, {
          dishId: item.dishId,
          dishName: item.dishName,
          restId: ord.restaurantId,
          restName: ord.restaurantName,
          unitPrice: item.unitPrice,
          count: item.quantity,
          vegType: item.vegType,
          jainFriendly: item.jainFriendly,
          allergens: item.allergens ?? [],
        });
      }
    }
  }

  const favoriteRestaurants = Array.from(restCounts.values())
    .sort((a, b) => b.count - a.count || b.lastAt.getTime() - a.lastAt.getTime())
    .slice(0, 3)
    .map((r) => ({
      restaurant_id: r.id,
      restaurant_name: r.name,
      order_count: r.count,
      last_ordered_at: r.lastAt.toISOString(),
    }));

  // Ensure "your usual" still passes live diet & allergen checks!
  const safeSortedDishes = Array.from(dishCounts.values())
    .filter(
      (d) =>
        evaluateDishSafety(
          {
            id: d.dishId,
            name: d.dishName,
            veg_type: d.vegType,
            jain_friendly: d.jainFriendly,
            allergens: d.allergens,
          },
          { diet: user.diet, allergens: user.allergens }
        ).safe
    )
    .sort((a, b) => b.count - a.count);

  const top = safeSortedDishes[0] ?? null;

  return {
    total_orders: validOrders.length,
    favorite_restaurants: favoriteRestaurants,
    usual_dish: top
      ? {
          dish_id: top.dishId,
          dish_name: top.dishName,
          restaurant_id: top.restId,
          restaurant_name: top.restName,
          unit_price: top.unitPrice,
          order_count: top.count,
          prompt: `Order my usual ${top.dishName} from ${top.restName}`,
        }
      : null,
    preferred_spice_level: spiceN > 0 ? Math.round(spiceSum / spiceN) : null,
    average_order_value: Math.round(totalSpend / validOrders.length),
  };
}
