"use client";

import { useState } from "react";
import { ShieldCheck, Sparkles, X } from "lucide-react";
import { ALLERGENS, CITIES, DIETS, type UserProfile } from "@/lib/constants";
import { cn } from "@/lib/utils";

const DEMO_PERSONAS = [
  {
    name: "Priya Sharma",
    email: "priya@twiggy.demo",
    city: "Bengaluru",
    diet: "veg",
    allergens: ["peanut"],
    hint: "Has past orders (G2 usual!)",
  },
  {
    name: "Rohan Mehta",
    email: "rohan@twiggy.demo",
    city: "Mumbai",
    diet: "jain",
    allergens: [],
    hint: "Jain • Hinglish mode",
  },
  {
    name: "Ananya Iyer",
    email: "ananya@twiggy.demo",
    city: "Chennai",
    diet: "nonveg",
    allergens: ["shellfish"],
    hint: "Try asking for prawn curry!",
  },
  {
    name: "Kabir Verma",
    email: "kabir@twiggy.demo",
    city: "Delhi",
    diet: "veg",
    allergens: ["dairy"],
    hint: "Dairy-free • Hinglish",
  },
];

export function AuthModal({
  open,
  canClose = true,
  onClose,
  onAuthenticated,
}: {
  open: boolean;
  canClose?: boolean;
  onClose: () => void;
  onAuthenticated: (user: UserProfile, token: string) => void;
}) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [city, setCity] = useState("Bengaluru");
  const [diet, setDiet] = useState("veg");
  const [allergens, setAllergens] = useState<string[]>([]);
  const [budget, setBudget] = useState(500);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const toggleAllergen = (a: string) => {
    setAllergens((prev) =>
      prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]
    );
  };

  const loginAsDemo = async (demoEmail: string) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: demoEmail,
          password: "DemoPassword123!",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error?.message || "Demo sign-in failed.");
        return;
      }
      onAuthenticated(json.user, json.token);
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/signup";
      const payload =
        mode === "login"
          ? { email, password }
          : { name, email, password, city, diet, allergens, defaultBudget: budget };
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error?.message || "Authentication failed.");
        return;
      }
      onAuthenticated(json.user, json.token);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1a1512]/50 p-4 backdrop-blur-sm">
      <div className="card-elevated relative max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl">
        {canClose && (
          <button
            type="button"
            onClick={onClose}
            className="absolute right-4 top-4 rounded-full p-2 text-[#6b5f55] hover:bg-[#f3eee6]"
          >
            <X className="h-4 w-4" />
          </button>
        )}

        <div className="grid md:grid-cols-5">
          {/* Left: Demo Personas */}
          <div className="flex flex-col justify-between bg-[#1a1512] p-6 text-white md:col-span-2">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-[#ffb395]">
                <Sparkles className="h-3.5 w-3.5" />
                Twiggy Genie
              </div>
              <h2 className="font-display mt-4 text-xl font-bold leading-snug">
                Safe AI food ordering across 6 Indian cities.
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-[#cfc4b8]">
                Every user gets isolated carts, dietary & allergen code locks,
                and a personal MCP bearer token.
              </p>

              <div className="mt-5 space-y-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#b3a598]">
                  1-Click Demo Profiles
                </div>
                {DEMO_PERSONAS.map((p) => (
                  <button
                    key={p.email}
                    type="button"
                    disabled={busy}
                    onClick={() => loginAsDemo(p.email)}
                    className="w-full rounded-xl border border-white/10 bg-white/5 p-2.5 text-left transition-all hover:border-[#ff5a1f]/60 hover:bg-white/10 disabled:opacity-50"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold">{p.name}</span>
                      <span className="rounded bg-[#ff5a1f]/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#ffb395]">
                        {p.diet}
                      </span>
                    </div>
                    <div className="mt-0.5 text-[10px] text-[#cfc4b8]">
                      {p.city}
                      {p.allergens.length > 0
                        ? ` • No ${p.allergens.join(", ")}`
                        : ""}{" "}
                      • {p.hint}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-5 flex items-center gap-1.5 text-[10px] text-[#9e9183]">
              <ShieldCheck className="h-3.5 w-3.5 text-[#37c993]" />
              Password: <code className="text-white">DemoPassword123!</code>
            </div>
          </div>

          {/* Right: Email/Password Form */}
          <div className="p-6 md:col-span-3">
            <div className="flex rounded-xl bg-[#f3eee6] p-1">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError(null);
                }}
                className={cn(
                  "flex-1 rounded-lg py-1.5 text-xs font-bold transition-all",
                  mode === "login"
                    ? "bg-white text-[#1a1512] shadow-sm"
                    : "text-[#6b5f55]"
                )}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("signup");
                  setError(null);
                }}
                className={cn(
                  "flex-1 rounded-lg py-1.5 text-xs font-bold transition-all",
                  mode === "signup"
                    ? "bg-white text-[#1a1512] shadow-sm"
                    : "text-[#6b5f55]"
                )}
              >
                Create Account
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-3">
              {mode === "signup" && (
                <div>
                  <label className="text-[11px] font-semibold text-[#5f5349]">
                    Full name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Aarav Patel"
                    className="mt-1 w-full rounded-xl border border-[#e4dacb] bg-[#faf7f2] px-3 py-2 text-xs outline-none focus:border-[#ff5a1f] focus:bg-white"
                  />
                </div>
              )}

              <div>
                <label className="text-[11px] font-semibold text-[#5f5349]">
                  Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="mt-1 w-full rounded-xl border border-[#e4dacb] bg-[#faf7f2] px-3 py-2 text-xs outline-none focus:border-[#ff5a1f] focus:bg-white"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-[#5f5349]">
                  Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="mt-1 w-full rounded-xl border border-[#e4dacb] bg-[#faf7f2] px-3 py-2 text-xs outline-none focus:border-[#ff5a1f] focus:bg-white"
                />
              </div>

              {mode === "signup" && (
                <>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="text-[11px] font-semibold text-[#5f5349]">
                        City
                      </label>
                      <select
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#e4dacb] bg-[#faf7f2] px-2.5 py-2 text-xs outline-none focus:border-[#ff5a1f]"
                      >
                        {CITIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-[#5f5349]">
                        Budget (₹)
                      </label>
                      <input
                        type="number"
                        min={100}
                        max={20000}
                        value={budget}
                        onChange={(e) => setBudget(Number(e.target.value))}
                        className="mt-1 w-full rounded-xl border border-[#e4dacb] bg-[#faf7f2] px-3 py-2 text-xs outline-none focus:border-[#ff5a1f]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-[#5f5349]">
                      Diet preference (hard-locked)
                    </label>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {DIETS.map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setDiet(d)}
                          className={cn(
                            "rounded-full px-3 py-1 text-[11px] font-semibold capitalize transition-all",
                            diet === d
                              ? "bg-[#0f8a5f] text-white"
                              : "bg-[#f3eee6] text-[#5f5349] hover:bg-[#e8e0d3]"
                          )}
                        >
                          {d}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-[#5f5349]">
                      Allergens to strictly block
                    </label>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      {ALLERGENS.map((a) => (
                        <button
                          key={a}
                          type="button"
                          onClick={() => toggleAllergen(a)}
                          className={cn(
                            "rounded-full px-2.5 py-1 text-[10px] font-semibold capitalize transition-all",
                            allergens.includes(a)
                              ? "bg-[#d92d20] text-white"
                              : "bg-[#f3eee6] text-[#5f5349] hover:bg-[#e8e0d3]"
                          )}
                        >
                          {a.replace("_", " ")}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {error && (
                <div className="rounded-xl bg-[#fef0ee] px-3 py-2 text-xs font-medium text-[#b42318]">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-xl bg-[#ff5a1f] px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#e0430c] disabled:opacity-50"
              >
                {busy
                  ? "Please wait..."
                  : mode === "login"
                    ? "Sign In"
                    : "Create Safe Account"}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
