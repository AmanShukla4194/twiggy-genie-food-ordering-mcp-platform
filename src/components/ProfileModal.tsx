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
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#0f172a]/55 p-0 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="card-modal relative max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl p-6 sm:rounded-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-4 top-4 rounded-lg p-2 text-[#64748b] hover:bg-[#f1f5f9]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#eff8fe] text-[#15a0e7] ring-1 ring-[#bae6fd]">
            <ShieldCheck className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-display text-base font-bold text-[#0f172a]">
              Profile &amp; Safety Guardrails
            </h2>
            <p className="text-[11px] text-[#64748b]">
              Applies immediately across Genie, Explore, and MCP tools.
            </p>
          </div>
        </div>

        <form onSubmit={handleSave} className="mt-5 space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-medium text-[#334155]">Name</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="mt-1 w-full rounded-xl border border-[#cbd5e1] bg-white px-3 py-2 text-[16px] outline-none focus:border-[#15a0e7] sm:text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-[#334155]">City</label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#cbd5e1] bg-white px-3 py-2 text-[16px] outline-none focus:border-[#15a0e7] sm:text-xs"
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
            <label className="text-xs font-medium text-[#334155]">
              Delivery Address
            </label>
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              required
              className="mt-1 w-full rounded-xl border border-[#cbd5e1] bg-white px-3 py-2 text-[16px] outline-none focus:border-[#15a0e7] sm:text-xs"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-medium text-[#334155]">
                Default Budget (₹)
              </label>
              <input
                type="number"
                min={50}
                max={50000}
                value={budget}
                onChange={(e) => setBudget(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-[#cbd5e1] bg-white px-3 py-2 text-[16px] outline-none focus:border-[#15a0e7] sm:text-xs"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-[#334155]">
                Language
              </label>
              <div className="mt-1 flex rounded-xl bg-[#f1f5f9] p-1">
                {(["en", "hinglish"] as const).map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => setLang(l)}
                    className={cn(
                      "flex-1 rounded-lg py-1.5 text-xs font-semibold transition-all",
                      lang === l
                        ? "bg-white text-[#0f172a] shadow-xs"
                        : "text-[#64748b]"
                    )}
                  >
                    {l === "en" ? "English" : "Hinglish"}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-[#334155]">
              Diet Lock
            </label>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {DIETS.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDiet(d)}
                  className={cn(
                    "rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition-all",
                    diet === d
                      ? "bg-[#0f172a] text-white"
                      : "bg-[#f1f5f9] text-[#475569] hover:bg-[#e2e8f0]"
                  )}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-[#334155]">
              Allergens (blocked in code)
            </label>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {ALLERGENS.map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => toggleAllergen(a)}
                  className={cn(
                    "rounded-lg px-2.5 py-1 text-[11px] font-semibold capitalize transition-all",
                    allergens.includes(a)
                      ? "bg-[#dc2626] text-white"
                      : "bg-[#f1f5f9] text-[#475569] hover:bg-[#e2e8f0]"
                  )}
                >
                  {a.replace("_", " ")}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="rounded-xl bg-[#fef2f2] px-3 py-2 text-xs text-[#b91c1c]">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#cbd5e1] px-4 py-2 text-xs font-semibold text-[#334155] hover:bg-[#f8fafc]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-[#15a0e7] px-5 py-2 text-xs font-bold text-white hover:bg-[#0e86c7] disabled:opacity-50"
            >
              {busy ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
