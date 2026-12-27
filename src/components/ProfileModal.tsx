"use client";

import { useEffect, useState } from "react";
import { ShieldCheck, X } from "lucide-react";
import { ALLERGENS, CITIES, DIETS, type UserProfile } from "@/lib/constants";
import { cn } from "@/lib/utils";

export function ProfileModal({
  open,
  user,
  token,
  onClose,
  onSaved,
}: {
  open: boolean;
  user: UserProfile;
  token?: string | null;
  onClose: () => void;
  onSaved: (updated: UserProfile) => void;
}) {
  const [name, setName] = useState(user.name);
  const [city, setCity] = useState<string>(user.city);
  const [address, setAddress] = useState(user.address);
  const [diet, setDiet] = useState<string>(user.diet);
  const [allergens, setAllergens] = useState<string[]>(user.allergens);
  const [budget, setBudget] = useState(user.defaultBudget);
  const [lang, setLang] = useState<"en" | "hinglish">(user.preferredLanguage);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setName(user.name);
    setCity(user.city);
    setAddress(user.address);
    setDiet(user.diet);
    setAllergens(user.allergens);
    setBudget(user.defaultBudget);
    setLang(user.preferredLanguage);
  }, [user, open]);

  if (!open) return null;

  const toggleAllergen = (a: string) => {
    setAllergens((prev) =>
      prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          name,
          city,
          address,
          diet,
          allergens,
          defaultBudget: Number(budget),
          preferredLanguage: lang,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error?.message || "Failed to update profile.");
        return;
      }
      onSaved(json.profile);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1a1512]/50 p-4 backdrop-blur-sm">
      <div className="card-elevated relative w-full max-w-lg rounded-3xl p-6">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-2 text-[#6b5f55] hover:bg-[#f3eee6]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#e8f6f0] text-[#0f8a5f]">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-display text-base font-bold">
              Profile & Safety Guardrails
            </h2>
            <p className="text-[11px] text-[#6b5f55]">
              Changes apply immediately across Genie Chat, Explore, and MCP tools.
            </p>
          </div>
        </div>

        <form onSubmit={handleSave} className="mt-4 space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-semibold text-[#5f5349]">
                Name
              </label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="mt-1 w-full rounded-xl border border-[#e4dacb] bg-[#faf7f2] px-3 py-2 text-xs focus:border-[#ff5a1f] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-[#5f5349]">
                City
              </label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#e4dacb] bg-[#faf7f2] px-3 py-2 text-xs focus:border-[#ff5a1f] focus:outline-none"
              >
                {CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="text-[11px] font-semibold text-[#5f5349]">
              Delivery Address
            </label>
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              required
              className="mt-1 w-full rounded-xl border border-[#e4dacb] bg-[#faf7f2] px-3 py-2 text-xs focus:border-[#ff5a1f] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-semibold text-[#5f5349]">
                Default Budget (₹)
              </label>
              <input
                type="number"
                min={50}
                max={50000}
                value={budget}
                onChange={(e) => setBudget(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-[#e4dacb] bg-[#faf7f2] px-3 py-2 text-xs focus:border-[#ff5a1f] focus:outline-none"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold text-[#5f5349]">
                Language
              </label>
              <div className="mt-1 flex rounded-xl bg-[#f3eee6] p-1">
                {(["en", "hinglish"] as const).map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => setLang(l)}
                    className={cn(
                      "flex-1 rounded-lg py-1 text-[11px] font-bold transition-all",
                      lang === l ? "bg-white text-[#1a1512] shadow-sm" : "text-[#6b5f55]"
                    )}
                  >
                    {l === "en" ? "English" : "Hinglish"}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="text-[11px] font-semibold text-[#5f5349]">
              Diet Lock
            </label>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {DIETS.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDiet(d)}
                  className={cn(
                    "rounded-full px-3 py-1.5 text-xs font-semibold capitalize transition-all",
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
              Allergens (hard-blocked in code)
            </label>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {ALLERGENS.map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => toggleAllergen(a)}
                  className={cn(
                    "rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize transition-all",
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

          {error && (
            <div className="rounded-xl bg-[#fef0ee] px-3 py-2 text-xs text-[#b42318]">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#e4dacb] px-4 py-2 text-xs font-semibold text-[#5f5349]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-[#ff5a1f] px-5 py-2 text-xs font-bold text-white hover:bg-[#e0430c] disabled:opacity-50"
            >
              {busy ? "Saving..." : "Save Preferences"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
