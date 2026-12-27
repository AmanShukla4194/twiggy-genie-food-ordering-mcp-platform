import { CITY_DEFAULTS, type City, type UserProfile } from "../constants";
import { searchRestaurants } from "./commerce";

export interface WeatherContext {
  temperature_c: number;
  condition: "Sunny" | "Warm" | "Pleasant" | "Rainy" | "Breezy" | "Cool";
  source: "open-meteo" | "fallback";
}

export interface SmartSuggestionsDTO {
  city: City;
  time_of_day: string;
  ist_hour: number;
  weather: WeatherContext;
  headline: string;
  tagline: string;
  recommended_cuisines: string[];
  quick_prompts: string[];
  featured_dishes: Array<{
    dish_id: string;
    name: string;
    restaurant_id: string;
    restaurant_name: string;
    price: number;
    eta_minutes: number;
    rating: number;
    spice_level: number;
    veg_type: string;
    jain_friendly: boolean;
  }>;
}

const weatherCache = new Map<string, { data: WeatherContext; expiresAt: number }>();

async function fetchCityWeather(city: City): Promise<WeatherContext> {
  const cached = weatherCache.get(city);
  if (cached && cached.expiresAt > Date.now()) return cached.data;

  const coords = CITY_DEFAULTS[city];
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2200);
    const res = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${coords.lat}&longitude=${coords.lng}&current=temperature_2m,weather_code`,
      { signal: controller.signal, cache: "no-store" }
    );
    clearTimeout(timer);

    if (res.ok) {
      const json = (await res.json()) as {
        current?: { temperature_2m?: number; weather_code?: number };
      };
      const temp = Math.round(json.current?.temperature_2m ?? 26);
      const code = json.current?.weather_code ?? 0;
      let condition: WeatherContext["condition"] = "Pleasant";
      if (code >= 51) condition = "Rainy";
      else if (temp >= 33) condition = "Sunny";
      else if (temp >= 28) condition = "Warm";
      else if (temp <= 19) condition = "Cool";
      else if (code >= 2 && code <= 3) condition = "Breezy";

      const data: WeatherContext = {
        temperature_c: temp,
        condition,
        source: "open-meteo",
      };
      weatherCache.set(city, { data, expiresAt: Date.now() + 10 * 60 * 1000 });
      return data;
    }
  } catch {
    // Graceful offline fallback
  }

  const fallbackTemps: Record<City, WeatherContext> = {
    Bengaluru: { temperature_c: 23, condition: "Breezy", source: "fallback" },
    Mumbai: { temperature_c: 29, condition: "Warm", source: "fallback" },
    Delhi: { temperature_c: 18, condition: "Cool", source: "fallback" },
    Hyderabad: { temperature_c: 27, condition: "Pleasant", source: "fallback" },
    Chennai: { temperature_c: 31, condition: "Sunny", source: "fallback" },
    Pune: { temperature_c: 24, condition: "Pleasant", source: "fallback" },
  };
  return fallbackTemps[city];
}

function getIstHour(): number {
  const istString = new Date().toLocaleString("en-US", {
    timeZone: "Asia/Kolkata",
    hour: "numeric",
    hour12: false,
  });
  const parsed = parseInt(istString, 10);
  return Number.isFinite(parsed) ? parsed % 24 : new Date().getHours();
}

export async function getSmartSuggestions(
  user: UserProfile
): Promise<SmartSuggestionsDTO> {
  const weather = await fetchCityWeather(user.city);
  const istHour = getIstHour();

  let timeOfDay = "Dinner";
  let headline = "Cozy dinner picks";
  let cuisines = ["North Indian", "Biryani"];
  let tagline = `Curated for ${user.city} right now — ${user.diet} safe`;

  if (istHour >= 5 && istHour < 11) {
    timeOfDay = "Breakfast";
    headline = "Fresh morning tiffins";
    cuisines = ["South Indian", "Healthy"];
    tagline = `Crisp dosas, idlis & light bowls for a bright morning in ${user.city}.`;
  } else if (istHour >= 11 && istHour < 16) {
    timeOfDay = "Lunch";
    headline = "Quick midday favourites";
    cuisines = ["Biryani", "North Indian", "Healthy"];
    tagline = `Fast lunches arriving under 35 min in ${user.city}.`;
  } else if (istHour >= 16 && istHour < 19) {
    timeOfDay = "Evening Chai & Chaat";
    headline = "Crisp evening bites";
    cuisines = ["Street Food", "South Indian", "Desserts"];
    tagline = `Perfect chai-time snacks to recharge your evening.`;
  } else if (istHour >= 19 && istHour < 23) {
    timeOfDay = "Dinner";
    headline = "Warm dinner favourites";
    cuisines = ["North Indian", "Biryani", "Chinese"];
    tagline = `Top-rated dinner spots open right now in ${user.city}.`;
  } else {
    timeOfDay = "Late Night";
    headline = "Late-night cravings";
    cuisines = ["Biryani", "Street Food", "Desserts"];
    tagline = `Comfort food from open kitchens across ${user.city}.`;
  }

  if (weather.condition === "Rainy") {
    headline = "Rainy-day comfort picks";
    cuisines = ["Street Food", "Chinese", "South Indian"];
    tagline = `${weather.temperature_c}°C & rainy in ${user.city} — piping hot comfort bowls & spicy snacks.`;
  } else if (weather.condition === "Cool") {
    headline = "Warm spice for cool weather";
    cuisines = ["North Indian", "Biryani", "Chinese"];
    tagline = `Crisp ${weather.temperature_c}°C in ${user.city} — hearty curries & steaming biryani hit the spot.`;
  } else if (weather.condition === "Sunny" || weather.temperature_c >= 31) {
    tagline = `Warm ${weather.temperature_c}°C in ${user.city} — fresh light meals & chilled desserts.`;
    cuisines = ["Healthy", "South Indian", "Desserts"];
  }

  const featuredDishes: SmartSuggestionsDTO["featured_dishes"] = [];
  for (const cuisine of cuisines.slice(0, 2)) {
    const res = await searchRestaurants(user, {
      city: user.city,
      cuisine,
      open_only: true,
      max_price: user.defaultBudget,
      sort_by: "rating",
      limit: 3,
    });
    for (const r of res.restaurants) {
      const top = r.top_safe_dishes[0];
      if (!top) continue;
      featuredDishes.push({
        dish_id: top.id,
        name: top.name,
        restaurant_id: r.id,
        restaurant_name: r.name,
        price: top.price,
        eta_minutes: top.eta_minutes,
        rating: top.rating,
        spice_level: top.spice_level,
        veg_type: top.veg_type,
        jain_friendly: top.jain_friendly,
      });
      if (featuredDishes.length >= 4) break;
    }
    if (featuredDishes.length >= 4) break;
  }

  const allergyHint =
    user.allergens.length > 0 ? `, no ${user.allergens[0]}` : "";

  return {
    city: user.city,
    time_of_day: timeOfDay,
    ist_hour: istHour,
    weather,
    headline,
    tagline,
    recommended_cuisines: cuisines,
    quick_prompts: [
      `Order something spicy under ₹${Math.min(350, user.defaultBudget)}${allergyHint}, arrives in 35 min`,
      `Kuch tasty ${user.diet} mangwa do ₹${Math.min(300, user.defaultBudget)} ke andar${allergyHint}`,
      `Get me a light ${user.diet} meal from a top-rated spot`,
      `Suggest a sweet dessert under ₹200`,
    ],
    featured_dishes: featuredDishes,
  };
}
