import {
  ALLERGENS,
  CITY_DEFAULTS,
  CITIES,
  DIETS,
  type City,
  type Diet,
  type PricingBreakdown,
  BASE_DELIVERY_FEE_INR,
  FREE_DELIVERY_THRESHOLD_INR,
  GST_RATE,
  PACKAGING_FEE_INR,
} from "./constants";

const ALLERGEN_ALIASES: Record<string, string> = {
  peanut: "peanut",
  peanuts: "peanut",
  groundnut: "peanut",
  groundnuts: "peanut",
  moongphali: "peanut",
  tree_nut: "tree_nut",
  treenut: "tree_nut",
  treenuts: "tree_nut",
  "tree nut": "tree_nut",
  "tree nuts": "tree_nut",
  "tree-nut": "tree_nut",
  "tree-nuts": "tree_nut",
  cashew: "tree_nut",
  cashews: "tree_nut",
  almond: "tree_nut",
  almonds: "tree_nut",
  walnut: "tree_nut",
  pistachio: "tree_nut",
  nut: "tree_nut",
  nuts: "tree_nut",
  dairy: "dairy",
  milk: "dairy",
  lactose: "dairy",
  ghee: "dairy",
  butter: "dairy",
  paneer: "dairy",
  cheese: "dairy",
  cream: "dairy",
  curd: "dairy",
  gluten: "gluten",
  wheat: "gluten",
  maida: "gluten",
  soy: "soy",
  soya: "soy",
  soybean: "soy",
  "soy sauce": "soy",
  tofu: "soy",
  egg: "egg",
  eggs: "egg",
  anda: "egg",
  shellfish: "shellfish",
  prawn: "shellfish",
  prawns: "shellfish",
  shrimp: "shellfish",
  crab: "shellfish",
  lobster: "shellfish",
  seafood: "shellfish",
};

export function normalizeAllergen(raw: string): string {
  const cleaned = raw.trim().toLowerCase().replace(/\s+/g, " ");
  if (ALLERGEN_ALIASES[cleaned]) return ALLERGEN_ALIASES[cleaned];
  const underscored = cleaned.replace(/[\s-]+/g, "_");
  if (ALLERGEN_ALIASES[underscored]) return ALLERGEN_ALIASES[underscored];
  if ((ALLERGENS as readonly string[]).includes(underscored)) return underscored;
  return underscored;
}

export function normalizeAllergens(rawList: unknown): string[] {
  if (!Array.isArray(rawList)) return [];
  const set = new Set<string>();
  for (const item of rawList) {
    if (typeof item !== "string") continue;
    const trimmed = item.trim();
    if (!trimmed) continue;
    set.add(normalizeAllergen(trimmed));
  }
  return Array.from(set);
}

export function normalizeDiet(raw?: string | null): Diet {
  if (!raw) return "nonveg";
  const cleaned = raw.trim().toLowerCase().replace(/[\s_-]+/g, "");
  if (cleaned === "jain") return "jain";
  if (cleaned === "veg" || cleaned === "vegetarian" || cleaned === "pureveg") {
    return "veg";
  }
  if (
    cleaned === "eggetarian" ||
    cleaned === "egg" ||
    cleaned === "ovo" ||
    cleaned === "eggitarian"
  ) {
    return "eggetarian";
  }
  if ((DIETS as readonly string[]).includes(cleaned)) return cleaned as Diet;
  return "nonveg";
}

export function normalizeCity(raw?: string | null): City {
  if (!raw) return "Bengaluru";
  const lower = raw.trim().toLowerCase();
  if (lower === "bangalore" || lower === "blr") return "Bengaluru";
  if (lower === "bombay" || lower === "bom") return "Mumbai";
  if (lower === "new delhi" || lower === "ncr" || lower === "del") return "Delhi";
  if (lower === "hyd") return "Hyderabad";
  if (lower === "madras" || lower === "maa") return "Chennai";
  if (lower === "pnq" || lower === "poona") return "Pune";
  for (const city of CITIES) {
    if (city.toLowerCase() === lower) return city;
  }
  return "Bengaluru";
}

export function getCityDefault(city: string) {
  const normalized = normalizeCity(city);
  return CITY_DEFAULTS[normalized];
}

export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 100) / 100;
}

/**
 * Urban Indian delivery travel estimate:
 * ~20 km/h effective average (3 min/km) + 4 min pickup/handoff buffer.
 */
export function computeTravelMinutes(distanceKm: number): number {
  // Clamp extreme cross-city distances gracefully for realistic ETA
  const effectiveKm = Math.max(0.5, Math.min(distanceKm, 25));
  return Math.ceil(effectiveKm * 3 + 4);
}

export function computeEtaMinutes(
  prepMinutes: number,
  distanceKm: number
): number {
  return Math.round(prepMinutes + computeTravelMinutes(distanceKm));
}

export function computePricing(subtotal: number): PricingBreakdown {
  const safeSubtotal = Math.max(0, Math.round(subtotal));
  if (safeSubtotal === 0) {
    return {
      subtotal: 0,
      delivery_fee: 0,
      packaging_fee: 0,
      gst: 0,
      total: 0,
      free_delivery_unlocked: false,
    };
  }
  const freeDelivery = safeSubtotal >= FREE_DELIVERY_THRESHOLD_INR;
  const deliveryFee = freeDelivery ? 0 : BASE_DELIVERY_FEE_INR;
  const packagingFee = PACKAGING_FEE_INR;
  const gst = Math.round(safeSubtotal * GST_RATE);
  const total = safeSubtotal + deliveryFee + packagingFee + gst;
  return {
    subtotal: safeSubtotal,
    delivery_fee: deliveryFee,
    packaging_fee: packagingFee,
    gst,
    total,
    free_delivery_unlocked: freeDelivery,
  };
}
