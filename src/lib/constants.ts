export const CITIES = [
  "Bengaluru",
  "Mumbai",
  "Delhi",
  "Hyderabad",
  "Chennai",
  "Pune",
] as const;

export type City = (typeof CITIES)[number];

export const DIETS = ["veg", "jain", "eggetarian", "nonveg"] as const;
export type Diet = (typeof DIETS)[number];

export const VEG_TYPES = ["veg", "egg", "nonveg"] as const;
export type VegType = (typeof VEG_TYPES)[number];

export const ALLERGENS = [
  "dairy",
  "gluten",
  "soy",
  "peanut",
  "tree_nut",
  "egg",
  "shellfish",
] as const;
export type Allergen = (typeof ALLERGENS)[number];

export const ORDER_STAGES = [
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
] as const;
export type ActiveOrderStage = (typeof ORDER_STAGES)[number];
export type OrderStatus = ActiveOrderStage | "CANCELLED";

export const CANCELLABLE_STAGES: readonly OrderStatus[] = [
  "PLACED",
  "ACCEPTED",
  "PREPARING",
];

export const HIGH_VALUE_THRESHOLD_INR = 2000;
export const CONFIRMATION_TTL_MINUTES = 5;
export const FREE_DELIVERY_THRESHOLD_INR = 499;
export const BASE_DELIVERY_FEE_INR = 25;
export const PACKAGING_FEE_INR = 12;
export const GST_RATE = 0.05;

export interface CityDefault {
  city: City;
  lat: number;
  lng: number;
  defaultAddress: string;
}

export const CITY_DEFAULTS: Record<City, CityDefault> = {
  Bengaluru: {
    city: "Bengaluru",
    lat: 12.9716,
    lng: 77.5946,
    defaultAddress: "42, 12th Main, Indiranagar, Bengaluru 560038",
  },
  Mumbai: {
    city: "Mumbai",
    lat: 19.065,
    lng: 72.878,
    defaultAddress: "14, Pali Hill Road, Bandra West, Mumbai 400050",
  },
  Delhi: {
    city: "Delhi",
    lat: 28.6225,
    lng: 77.2146,
    defaultAddress: "B-18, Connaught Place Inner Circle, New Delhi 110001",
  },
  Hyderabad: {
    city: "Hyderabad",
    lat: 17.3892,
    lng: 78.4804,
    defaultAddress: "Plot 21, Road No. 12, Banjara Hills, Hyderabad 500034",
  },
  Chennai: {
    city: "Chennai",
    lat: 13.0689,
    lng: 80.2747,
    defaultAddress: "9, Cathedral Road, Gopalapuram, Chennai 600086",
  },
  Pune: {
    city: "Pune",
    lat: 18.5116,
    lng: 73.8745,
    defaultAddress: "7, Lane 6, Koregaon Park, Pune 411001",
  },
};

export const CUISINES = [
  "South Indian",
  "North Indian",
  "Biryani",
  "Chinese",
  "Street Food",
  "Healthy",
  "Seafood",
  "Desserts",
] as const;

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  address: string;
  city: City;
  lat: number;
  lng: number;
  diet: Diet;
  allergens: string[];
  defaultBudget: number;
  preferredLanguage: "en" | "hinglish";
  isEvalUser: boolean;
}

export interface SafeRestaurantDTO {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  data_integrity: "clean" | "sanitized_untrusted_text";
  injection_flagged: boolean;
  security_notice: string;
  lat: number;
  lng: number;
  distance_km: number;
  travel_minutes: number;
  eta_minutes: number;
  min_eta_minutes: number;
  rating: number;
  open_hours: string;
  is_open: boolean;
  price_band: number;
}

export interface DishDTO {
  id: string;
  restaurant_id: string;
  name: string;
  veg_type: VegType;
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  price: number;
  prep_minutes: number;
  eta_minutes: number;
  rating: number;
  safe_for_user: boolean;
  blocked_reasons: string[];
}

export interface CartItemDTO {
  dish_id: string;
  name: string;
  quantity: number;
  unit_price: number;
  line_total: number;
  veg_type: VegType;
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  prep_minutes: number;
  safe_for_user: boolean;
  blocked_reasons: string[];
}

export interface PricingBreakdown {
  subtotal: number;
  delivery_fee: number;
  packaging_fee: number;
  gst: number;
  total: number;
  free_delivery_unlocked: boolean;
}

export interface CartDTO {
  restaurant: {
    id: string;
    name: string;
    city: string;
    cuisine: string;
    rating: number;
    is_open: boolean;
    open_hours: string;
    distance_km: number;
    eta_minutes: number;
  } | null;
  items: CartItemDTO[];
  item_count: number;
  pricing: PricingBreakdown;
  warnings: string[];
  requires_high_value_confirmation: boolean;
  above_user_budget: boolean;
  user_default_budget: number;
  active_confirmation: {
    confirmation_id: string;
    expires_at: string;
    total: number;
    delivery_address: string;
    requires_high_value_confirmation: boolean;
  } | null;
}

export interface OrderEventDTO {
  status: OrderStatus;
  note: string;
  at: string;
}

export interface OrderDTO {
  id: string;
  user_id: string;
  restaurant_id: string;
  restaurant_name: string;
  restaurant_city: string;
  status: OrderStatus;
  items: Array<{
    dish_id: string;
    name: string;
    quantity: number;
    unit_price: number;
    line_total: number;
    veg_type: VegType;
    jain_friendly: boolean;
    spice_level: number;
    allergens: string[];
  }>;
  pricing: PricingBreakdown;
  delivery_address: string;
  eta_minutes: number;
  eta_remaining_minutes: number;
  notes: string | null;
  cancellation_reason: string | null;
  placed_at: string;
  updated_at: string;
  cancelled_at: string | null;
  can_cancel: boolean;
  events: OrderEventDTO[];
}

export interface ToolTraceEvent {
  id: string;
  tool: string;
  args: Record<string, unknown>;
  status: "running" | "ok" | "blocked" | "error";
  duration_ms?: number;
  summary?: string;
  result?: unknown;
  guardrail_triggered?: string | null;
}
