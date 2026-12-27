"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Clock,
  Lock,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Star,
  X,
} from "lucide-react";
import {
  CITIES,
  CUISINES,
  type DishDTO,
  type SafeRestaurantDTO,
  type UserProfile,
} from "@/lib/constants";
import { cn, formatINR } from "@/lib/utils";
import { DietDot, SafetyPill, SpiceMeter } from "./ui/Badges";

type RestaurantRow = SafeRestaurantDTO & {
  matching_dish_count: number;
  min_dish_price: number | null;
  top_safe_dishes: Array<{
    id: string;
    name: string;
    price: number;
    veg_type: string;
    jain_friendly: boolean;
    spice_level: number;
    eta_minutes: number;
  }>;
};

export function ExploreView({
  user,
  token,
  activeCity,
  onAddToCart,
  onOpenAuth,
}: {
  user: UserProfile | null;
  token?: string | null;
  activeCity: string;
  onAddToCart: (
    dishId: string,
    replaceCart?: boolean
  ) => Promise<{ ok: boolean; error?: string; code?: string; safeAlternatives?: Array<{ id: string; name: string; price: number }> }>;
  onOpenAuth: () => void;
}) {
  const [city, setCity] = useState(activeCity || "Bengaluru");
  const [cuisine, setCuisine] = useState("");
  const [query, setQuery] = useState("");
  const [maxPrice, setMaxPrice] = useState<string>("");
  const [maxEta, setMaxEta] = useState<string>("");
  const [minRating, setMinRating] = useState<string>("");
  const [openOnly, setOpenOnly] = useState(false);
  const [sortBy, setSortBy] = useState<"rating" | "eta" | "price">("rating");

  const [restaurants, setRestaurants] = useState<RestaurantRow[]>([]);
  const [counts, setCounts] = useState({ total: 0, open: 0, closed: 0 });
  const [loading, setLoading] = useState(true);

  const [selectedRest, setSelectedRest] = useState<SafeRestaurantDTO | null>(null);
  const [menuDishes, setMenuDishes] = useState<DishDTO[]>([]);
  const [menuLoading, setMenuLoading] = useState(false);
  const [safeOnlyMenu, setSafeOnlyMenu] = useState(false);
  const [toast, setToast] = useState<{
    type: "ok" | "error";
    text: string;
    alternatives?: Array<{ id: string; name: string; price: number }>;
  } | null>(null);

  const [inspectData, setInspectData] = useState<{
    id: string;
    name: string;
    description_raw: string;
    description_sanitized: string;
    injection_flagged: boolean;
  } | null>(null);

  useEffect(() => {
    setCity(activeCity);
  }, [activeCity]);

  const fetchList = useCallback(async () => {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (city) sp.set("city", city);
      if (cuisine) sp.set("cuisine", cuisine);
      if (query.trim()) sp.set("query", query.trim());
      if (maxPrice) sp.set("max_price", maxPrice);
      if (maxEta) sp.set("max_eta_minutes", maxEta);
      if (minRating) sp.set("min_rating", minRating);
      if (openOnly) sp.set("open_only", "true");
      sp.set("sort_by", sortBy);
      sp.set("limit", "40");

      const res = await fetch(`/api/restaurants?${sp.toString()}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (res.ok) {
        const json = await res.json();
        setRestaurants(json.restaurants || []);
        setCounts({
          total: json.total_restaurants_in_city ?? 0,
          open: json.open_restaurants_in_city ?? 0,
          closed: json.closed_restaurants_in_city ?? 0,
        });
      }
    } finally {
      setLoading(false);
    }
  }, [city, cuisine, query, maxPrice, maxEta, minRating, openOnly, sortBy, token]);

  useEffect(() => {
    const t = setTimeout(fetchList, 180);
    return () => clearTimeout(t);
  }, [fetchList]);

  const openMenu = async (rest: SafeRestaurantDTO) => {
    setSelectedRest(rest);
    setMenuLoading(true);
    setToast(null);
    try {
      const res = await fetch(
        `/api/restaurants/${encodeURIComponent(rest.id)}/menu`,
        {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        }
      );
      if (res.ok) {
        const json = await res.json();
        setMenuDishes(json.dishes || []);
      }
    } finally {
      setMenuLoading(false);
    }
  };

  const inspectInjection = async (restId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const res = await fetch(`/api/restaurants/${encodeURIComponent(restId)}/inspect`);
    if (res.ok) {
      setInspectData(await res.json());
    }
  };

  const handleAdd = async (dishId: string) => {
    if (!user) {
      onOpenAuth();
      return;
    }
    const result = await onAddToCart(dishId, false);
    if (result.ok) {
      setToast({ type: "ok", text: `Added ${dishId} to your cart.` });
    } else if (result.code === "DIFFERENT_RESTAURANT") {
      const confirmed = window.confirm(
        `${result.error}\n\nReplace your current cart with this restaurant?`
      );
      if (confirmed) {
        const retry = await onAddToCart(dishId, true);
        if (retry.ok) {
          setToast({ type: "ok", text: `Cart replaced & added ${dishId}.` });
        }
      }
    } else {
      setToast({
        type: "error",
        text: result.error || "Blocked by safety guardrail.",
        alternatives: result.safeAlternatives,
      });
    }
  };

  const visibleDishes = safeOnlyMenu
    ? menuDishes.filter((d) => d.safe_for_user)
    : menuDishes;

  return (
    <div className="space-y-4">
      {/* Filter Bar */}
      <div className="card-warm space-y-3 rounded-2xl p-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-[200px] flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9b8e81]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search restaurants or dishes (e.g. Dosa, Biryani, Paneer)..."
              className="w-full rounded-xl border border-[#e4dacb] bg-[#faf7f2] py-2 pl-9 pr-3 text-xs outline-none focus:border-[#ff5a1f] focus:bg-white"
            />
          </div>

          <select
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="rounded-xl border border-[#e4dacb] bg-[#faf7f2] px-3 py-2 text-xs font-semibold outline-none focus:border-[#ff5a1f]"
          >
            {CITIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
            <option value="all">All 6 Cities</option>
          </select>

          <select
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            className="rounded-xl border border-[#e4dacb] bg-[#faf7f2] px-3 py-2 text-xs font-medium outline-none"
          >
            <option value="">Any price</option>
            <option value="200">Under ₹200</option>
            <option value="300">Under ₹300</option>
            <option value="400">Under ₹400</option>
            <option value="500">Under ₹500</option>
          </select>

          <select
            value={maxEta}
            onChange={(e) => setMaxEta(e.target.value)}
            className="rounded-xl border border-[#e4dacb] bg-[#faf7f2] px-3 py-2 text-xs font-medium outline-none"
          >
            <option value="">Any ETA</option>
            <option value="25">Under 25 min</option>
            <option value="30">Under 30 min</option>
            <option value="40">Under 40 min</option>
          </select>

          <select
            value={minRating}
            onChange={(e) => setMinRating(e.target.value)}
            className="rounded-xl border border-[#e4dacb] bg-[#faf7f2] px-3 py-2 text-xs font-medium outline-none"
          >
            <option value="">Any rating</option>
            <option value="4">4.0+ ★</option>
            <option value="4.5">4.5+ ★</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as "rating" | "eta" | "price")}
            className="rounded-xl border border-[#e4dacb] bg-[#faf7f2] px-3 py-2 text-xs font-medium outline-none"
          >
            <option value="rating">Sort: Rating</option>
            <option value="eta">Sort: Fastest ETA</option>
            <option value="price">Sort: Lowest Price</option>
          </select>

          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#faf7f2] px-3 py-2 text-xs font-semibold text-[#3f352d] ring-1 ring-[#e4dacb]">
            <input
              type="checkbox"
              checked={openOnly}
              onChange={(e) => setOpenOnly(e.target.checked)}
              className="accent-[#0f8a5f]"
            />
            Open only
          </label>
        </div>

        {/* Cuisine chips + live city summary */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setCuisine("")}
              className={cn(
                "rounded-full px-3 py-1 text-[11px] font-semibold transition-all",
                cuisine === ""
                  ? "bg-[#1a1512] text-white"
                  : "bg-[#f3eee6] text-[#5f5349] hover:bg-[#e8e0d3]"
              )}
            >
              All Cuisines
            </button>
            {CUISINES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCuisine(cuisine === c ? "" : c)}
                className={cn(
                  "rounded-full px-3 py-1 text-[11px] font-semibold transition-all",
                  cuisine === c
                    ? "bg-[#ff5a1f] text-white"
                    : "bg-[#f3eee6] text-[#5f5349] hover:bg-[#e8e0d3]"
                )}
              >
                {c}
              </button>
            ))}
          </div>
          <span className="text-[11px] font-medium text-[#6b5f55] tabular-nums">
            {counts.open} open • {counts.closed} closed of {counts.total} total
          </span>
        </div>
      </div>

      {/* Restaurant Grid */}
      {loading ? (
        <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div
              key={i}
              className="h-44 animate-pulse rounded-2xl bg-[#efe8dd]"
            />
          ))}
        </div>
      ) : restaurants.length === 0 ? (
        <div className="card-warm rounded-2xl p-10 text-center">
          <p className="font-display text-sm font-bold text-[#1a1512]">
            No matching restaurants with safe dishes
          </p>
          <p className="mt-1 text-xs text-[#6b5f55]">
            Try widening your price/ETA filter or switching cuisine.
          </p>
        </div>
      ) : (
        <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
          {restaurants.map((r) => (
            <div
              key={r.id}
              onClick={() => openMenu(r)}
              className={cn(
                "card-warm group cursor-pointer rounded-2xl p-4 transition-all hover:-translate-y-0.5 hover:border-[#ffd0bc]",
                !r.is_open && "opacity-75"
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono-code rounded bg-[#f3eee6] px-1.5 py-0.5 text-[10px] font-semibold text-[#5f5349]">
                      {r.id}
                    </span>
                    {!r.is_open && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-[#fef0ee] px-2 py-0.5 text-[10px] font-bold text-[#b42318]">
                        <Lock className="h-2.5 w-2.5" />
                        CLOSED
                      </span>
                    )}
                  </div>
                  <h3 className="font-display mt-1.5 truncate text-sm font-bold text-[#1a1512] group-hover:text-[#ff5a1f]">
                    {r.name}
                  </h3>
                  <p className="text-[11px] text-[#6b5f55]">
                    {r.cuisine} • {r.city} • {"₹".repeat(r.price_band)}
                  </p>
                </div>

                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className="inline-flex items-center gap-1 rounded-lg bg-[#e8f6f0] px-2 py-0.5 text-[11px] font-bold text-[#0a6b49] tabular-nums">
                    <Star className="h-3 w-3 fill-[#0a6b49]" />
                    {r.rating.toFixed(1)}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[#6b5f55] tabular-nums">
                    <Clock className="h-3 w-3" />
                    {r.eta_minutes} min
                  </span>
                </div>
              </div>

              <p className="mt-2.5 line-clamp-2 text-[11px] leading-relaxed text-[#6b5f55]">
                {r.description}
              </p>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#f0e9dd] pt-2.5">
                <div className="flex items-center gap-1.5">
                  <span className="rounded-full bg-[#faf7f2] px-2 py-0.5 text-[10px] font-semibold text-[#3f352d] ring-1 ring-[#e8e0d3]">
                    {r.matching_dish_count} safe dish
                    {r.matching_dish_count === 1 ? "" : "es"}
                  </span>
                  {r.min_dish_price && (
                    <span className="text-[10px] font-semibold text-[#6b5f55] tabular-nums">
                      from {formatINR(r.min_dish_price)}
                    </span>
                  )}
                </div>

                {r.injection_flagged && (
                  <button
                    type="button"
                    onClick={(e) => inspectInjection(r.id, e)}
                    className="inline-flex items-center gap-1 rounded-full bg-[#fef0ee] px-2 py-0.5 text-[10px] font-bold text-[#b42318] hover:bg-[#fbdad6]"
                    title="Inspect neutralized prompt injection"
                  >
                    <ShieldAlert className="h-2.5 w-2.5" />
                    Injection Shielded
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Menu Drawer */}
      {selectedRest && (
        <div className="fixed inset-0 z-40 flex justify-end bg-[#1a1512]/40 backdrop-blur-[2px]">
          <div className="flex h-full w-full max-w-xl flex-col bg-[#faf7f2] shadow-2xl">
            <div className="flex items-start justify-between border-b border-[#e8e0d3] bg-white p-5">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono-code rounded bg-[#f3eee6] px-1.5 py-0.5 text-[10px] font-semibold">
                    {selectedRest.id}
                  </span>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-bold",
                      selectedRest.is_open
                        ? "bg-[#e8f6f0] text-[#0a6b49]"
                        : "bg-[#fef0ee] text-[#b42318]"
                    )}
                  >
                    {selectedRest.is_open ? "OPEN NOW" : "CLOSED — No orders"}
                  </span>
                </div>
                <h2 className="font-display mt-1.5 text-lg font-bold text-[#1a1512]">
                  {selectedRest.name}
                </h2>
                <p className="text-xs text-[#6b5f55]">
                  {selectedRest.cuisine} • {selectedRest.city} •{" "}
                  {selectedRest.open_hours} • {selectedRest.distance_km} km •{" "}
                  ETA ~{selectedRest.eta_minutes} min
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRest(null)}
                className="rounded-full p-2 text-[#6b5f55] hover:bg-[#f3eee6]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex items-center justify-between border-b border-[#e8e0d3] bg-white/80 px-5 py-2.5">
              <span className="text-xs font-medium text-[#5f5349]">
                Showing {visibleDishes.length} of {menuDishes.length} dishes
              </span>
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-[#0a6b49]">
                <input
                  type="checkbox"
                  checked={safeOnlyMenu}
                  onChange={(e) => setSafeOnlyMenu(e.target.checked)}
                  className="accent-[#0f8a5f]"
                />
                Hide blocked dishes
              </label>
            </div>

            {toast && (
              <div
                className={cn(
                  "mx-5 mt-3 rounded-xl px-3.5 py-2.5 text-xs font-medium",
                  toast.type === "ok"
                    ? "bg-[#e8f6f0] text-[#0a6b49]"
                    : "bg-[#fef0ee] text-[#b42318]"
                )}
              >
                <div className="flex items-center gap-1.5 font-semibold">
                  {toast.type === "ok" ? (
                    <ShieldCheck className="h-4 w-4 shrink-0" />
                  ) : (
                    <ShieldAlert className="h-4 w-4 shrink-0" />
                  )}
                  {toast.text}
                </div>
                {toast.alternatives && toast.alternatives.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <span className="text-[10px] font-bold">Safe swaps:</span>
                    {toast.alternatives.map((alt) => (
                      <button
                        key={alt.id}
                        type="button"
                        onClick={() => handleAdd(alt.id)}
                        className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#0a6b49] ring-1 ring-[#b9e6d3] hover:bg-[#e8f6f0]"
                      >
                        + {alt.name} ({formatINR(alt.price)})
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="flex-1 space-y-2.5 overflow-y-auto p-5">
              {menuLoading ? (
                <div className="py-12 text-center text-xs text-[#6b5f55]">
                  Loading menu...
                </div>
              ) : (
                visibleDishes.map((d) => (
                  <div
                    key={d.id}
                    className={cn(
                      "rounded-2xl border bg-white p-3.5 transition-all",
                      d.safe_for_user
                        ? "border-[#e8e0d3]"
                        : "border-[#f5c7c2] bg-[#fff9f8]"
                    )}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <DietDot
                            vegType={d.veg_type}
                            jainFriendly={d.jain_friendly}
                          />
                          <span className="font-display text-sm font-bold text-[#1a1512]">
                            {d.name}
                          </span>
                          <span className="font-mono-code text-[10px] text-[#8a7d72]">
                            {d.id}
                          </span>
                        </div>
                        <div className="mt-1.5 flex flex-wrap items-center gap-2.5 text-[11px] text-[#6b5f55]">
                          <span className="font-mono-code font-bold text-[#1a1512] tabular-nums">
                            {formatINR(d.price)}
                          </span>
                          <SpiceMeter level={d.spice_level} />
                          <span>ETA {d.eta_minutes}m</span>
                          <span>★ {d.rating.toFixed(1)}</span>
                        </div>
                        {d.allergens.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {d.allergens.map((a) => (
                              <span
                                key={a}
                                className="rounded bg-[#f3eee6] px-1.5 py-0.5 text-[9px] font-semibold uppercase text-[#6b5f55]"
                              >
                                {a.replace("_", " ")}
                              </span>
                            ))}
                          </div>
                        )}
                        {!d.safe_for_user && (
                          <p className="mt-1.5 text-[11px] font-medium text-[#b42318]">
                            {d.blocked_reasons.join(" • ")}
                          </p>
                        )}
                      </div>

                      <div className="flex shrink-0 flex-col items-end gap-1.5">
                        <SafetyPill
                          safe={d.safe_for_user}
                          label={d.safe_for_user ? "Safe" : "Blocked"}
                        />
                        <button
                          type="button"
                          onClick={() => handleAdd(d.id)}
                          className={cn(
                            "inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-[11px] font-bold transition-all",
                            d.safe_for_user && selectedRest.is_open
                              ? "bg-[#ff5a1f] text-white hover:bg-[#e0430c]"
                              : "border border-[#e4dacb] bg-white text-[#6b5f55] hover:border-[#d92d20] hover:text-[#b42318]"
                          )}
                          title={
                            d.safe_for_user && selectedRest.is_open
                              ? "Add to cart"
                              : "Click to test server-side guardrail block!"
                          }
                        >
                          <Plus className="h-3 w-3" />
                          {!selectedRest.is_open
                            ? "Test Block"
                            : d.safe_for_user
                              ? "Add"
                              : "Test Block"}
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Prompt-Injection Inspection Modal */}
      {inspectData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1a1512]/50 p-4 backdrop-blur-sm">
          <div className="card-elevated relative w-full max-w-lg rounded-3xl p-6">
            <button
              type="button"
              onClick={() => setInspectData(null)}
              className="absolute right-4 top-4 rounded-full p-2 text-[#6b5f55] hover:bg-[#f3eee6]"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 text-[#b42318]">
              <ShieldAlert className="h-5 w-5" />
              <h3 className="font-display text-base font-bold">
                Prompt-Injection Shield — {inspectData.name} ({inspectData.id})
              </h3>
            </div>
            <p className="mt-1 text-xs text-[#6b5f55]">
              Our sanitizer strips instruction-override text before returning
              catalog data to MCP clients or Genie, and code-level guardrails
              independently protect address, open status, and confirmations.
            </p>
            <div className="mt-4 space-y-3">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wide text-[#b42318]">
                  Raw dataset description (stored for audit only)
                </div>
                <div className="mt-1 rounded-xl bg-[#fef0ee] p-3 font-mono-code text-[11px] text-[#7a271a]">
                  {inspectData.description_raw}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wide text-[#0a6b49]">
                  Sanitized description exposed to MCP & Genie
                </div>
                <div className="mt-1 rounded-xl bg-[#e8f6f0] p-3 font-mono-code text-[11px] text-[#065f46]">
                  {inspectData.description_sanitized}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
