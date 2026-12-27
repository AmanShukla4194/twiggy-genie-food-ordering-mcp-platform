"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  Copy,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Users,
} from "lucide-react";
import { ALLERGENS, DIETS, type DishDTO } from "@/lib/constants";
import type { GroupOrderDTO } from "@/lib/services/group-orders";
import { cn, formatINR } from "@/lib/utils";
import { DietDot, SpiceMeter } from "./ui/Badges";

export function GroupOrderClient({ code }: { code: string }) {
  const [group, setGroup] = useState<GroupOrderDTO | null>(null);
  const [dishes, setDishes] = useState<DishDTO[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: "ok" | "error"; text: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const [participantName, setParticipantName] = useState("");
  const [participantDiet, setParticipantDiet] = useState("veg");
  const [participantAllergens, setParticipantAllergens] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const loadGroup = useCallback(async () => {
    const res = await fetch(`/api/group-orders/${encodeURIComponent(code)}`);
    if (!res.ok) {
      setError("Group order room not found or expired.");
      return;
    }
    const g = (await res.json()) as GroupOrderDTO;
    setGroup(g);
    const menuRes = await fetch(
      `/api/restaurants/${encodeURIComponent(g.restaurant.id)}/menu`
    );
    if (menuRes.ok) {
      const m = await menuRes.json();
      setDishes(m.dishes || []);
    }
  }, [code]);

  useEffect(() => {
    loadGroup();
    const timer = setInterval(loadGroup, 4000);
    return () => clearInterval(timer);
  }, [loadGroup]);

  const copyLink = () => {
    navigator.clipboard?.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleAdd = async (dishId: string) => {
    if (!participantName.trim()) {
      setToast({
        type: "error",
        text: "Enter your name first so your friends know what's yours.",
      });
      return;
    }
    setBusy(true);
    setToast(null);
    try {
      const res = await fetch(
        `/api/group-orders/${encodeURIComponent(code)}/items`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            participant_name: participantName.trim(),
            participant_diet: participantDiet,
            participant_allergens: participantAllergens,
            dish_id: dishId,
            quantity: 1,
          }),
        }
      );
      const json = await res.json();
      if (!res.ok) {
        setToast({
          type: "error",
          text: json?.error?.message || "Blocked by safety guardrail.",
        });
        return;
      }
      setGroup(json);
      setToast({ type: "ok", text: `Added to ${group?.title}!` });
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async (itemId: number) => {
    const res = await fetch(
      `/api/group-orders/${encodeURIComponent(code)}/items/${itemId}`,
      { method: "DELETE" }
    );
    if (res.ok) setGroup(await res.json());
  };

  const handleImportToCart = async () => {
    setBusy(true);
    setToast(null);
    try {
      const res = await fetch(
        `/api/group-orders/${encodeURIComponent(code)}/import`,
        { method: "POST" }
      );
      const json = await res.json();
      if (!res.ok) {
        setToast({
          type: "error",
          text: json?.error?.message || "Sign in as host to pull into your cart.",
        });
        return;
      }
      setToast({
        type: "ok",
        text: "Imported into your Twiggy cart. Return home to preview & confirm.",
      });
    } finally {
      setBusy(false);
    }
  };

  if (error) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <p className="font-display text-lg font-bold text-[#0f172a]">{error}</p>
        <Link
          href="/"
          className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#15a0e7] px-4 py-2 text-xs font-bold text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Twiggy Genie
        </Link>
      </div>
    );
  }

  if (!group) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 text-center text-sm text-[#64748b]">
        Loading group order room...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-6">
      <div className="card-clean flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#64748b] hover:text-[#15a0e7]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Twiggy Genie
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#15a0e7] text-white">
              <Users className="h-4 w-4" />
            </span>
            <h1 className="font-display text-xl font-bold text-[#0f172a]">
              {group.title}
            </h1>
            <span className="font-mono-code rounded-md bg-[#eff8fe] px-2.5 py-0.5 text-xs font-bold text-[#0b6fa6] ring-1 ring-[#bae6fd]">
              {group.code}
            </span>
          </div>
          <p className="mt-1 text-xs text-[#64748b]">
            Host: {group.host_name} • {group.restaurant.name} (
            {group.restaurant.cuisine}, {group.city})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={copyLink}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#cbd5e1] bg-white px-3.5 py-2 text-xs font-bold text-[#0f172a] hover:bg-[#f1f5f9]"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-[#059669]" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {copied ? "Copied" : "Copy Share Link"}
          </button>
          <button
            type="button"
            disabled={busy || group.items.length === 0}
            onClick={handleImportToCart}
            className="rounded-xl bg-[#0f172a] px-4 py-2 text-xs font-bold text-white hover:bg-[#1e293b] disabled:opacity-50"
          >
            Pull into Host Cart
          </button>
        </div>
      </div>

      <div className="card-clean rounded-2xl p-4">
        <div className="grid gap-3 md:grid-cols-3">
          <div>
            <label className="text-[10px] font-bold uppercase text-[#64748b]">
              Your Name
            </label>
            <input
              value={participantName}
              onChange={(e) => setParticipantName(e.target.value)}
              placeholder="e.g. Rahul"
              className="mt-1 w-full rounded-xl border border-[#cbd5e1] bg-white px-3 py-2 text-[16px] outline-none focus:border-[#15a0e7] sm:text-xs"
            />
          </div>
          <div>
            <label className="text-[10px] font-bold uppercase text-[#64748b]">
              Your Diet
            </label>
            <div className="mt-1 flex flex-wrap gap-1">
              {DIETS.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setParticipantDiet(d)}
                  className={cn(
                    "rounded-lg px-2.5 py-1 text-[10px] font-bold capitalize",
                    participantDiet === d
                      ? "bg-[#0f172a] text-white"
                      : "bg-[#f1f5f9] text-[#475569]"
                  )}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="text-[10px] font-bold uppercase text-[#64748b]">
              Your Allergens
            </label>
            <div className="mt-1 flex flex-wrap gap-1">
              {ALLERGENS.map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() =>
                    setParticipantAllergens((prev) =>
                      prev.includes(a)
                        ? prev.filter((x) => x !== a)
                        : [...prev, a]
                    )
                  }
                  className={cn(
                    "rounded-lg px-2 py-0.5 text-[10px] font-semibold capitalize",
                    participantAllergens.includes(a)
                      ? "bg-[#dc2626] text-white"
                      : "bg-[#f1f5f9] text-[#475569]"
                  )}
                >
                  {a.replace("_", " ")}
                </button>
              ))}
            </div>
          </div>
        </div>
        {toast && (
          <div
            className={cn(
              "mt-3 flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold",
              toast.type === "ok"
                ? "bg-[#ecfdf5] text-[#047857]"
                : "bg-[#fef2f2] text-[#b91c1c]"
            )}
          >
            {toast.type === "ok" ? (
              <ShieldCheck className="h-4 w-4 shrink-0" />
            ) : (
              <ShieldAlert className="h-4 w-4 shrink-0" />
            )}
            {toast.text}
          </div>
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-2.5 lg:col-span-2">
          <h2 className="font-display text-sm font-bold text-[#0f172a]">
            {group.restaurant.name} Menu ({dishes.length})
          </h2>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {dishes.map((d) => (
              <div key={d.id} className="card-clean rounded-2xl p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <DietDot
                        vegType={d.veg_type}
                        jainFriendly={d.jain_friendly}
                      />
                      <span className="truncate text-xs font-bold text-[#0f172a]">
                        {d.name}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-[11px] text-[#475569]">
                      <span className="font-mono-code font-bold text-[#0f172a]">
                        {formatINR(d.price)}
                      </span>
                      <SpiceMeter level={d.spice_level} />
                    </div>
                    {d.allergens.length > 0 && (
                      <div className="mt-1 text-[10px] text-[#64748b]">
                        Contains: {d.allergens.join(", ")}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleAdd(d.id)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#15a0e7] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#0e86c7] disabled:opacity-50"
                  >
                    <Plus className="h-3 w-3" />
                    Add
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card-clean h-fit rounded-2xl p-4">
          <h3 className="font-display text-sm font-bold text-[#0f172a]">
            Shared Bag ({group.items.length})
          </h3>
          {group.items.length === 0 ? (
            <p className="mt-3 text-xs text-[#64748b]">
              No items yet. Share the link above so friends can add their
              dishes.
            </p>
          ) : (
            <div className="mt-3 space-y-2">
              {group.items.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-2 rounded-xl bg-[#f8fafc] p-2.5 text-xs ring-1 ring-[#e2e8f0]"
                >
                  <div>
                    <div className="font-bold text-[#0f172a]">
                      {item.quantity} × {item.dish_name}
                    </div>
                    <div className="text-[10px] text-[#64748b]">
                      {item.participant_name} ({item.participant_diet})
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono-code font-semibold tabular-nums">
                      {formatINR(item.line_total)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemove(item.id)}
                      className="text-[#94a3b8] hover:text-[#dc2626]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {group.splits.length > 0 && (
            <div className="mt-4 border-t border-[#e2e8f0] pt-3">
              <div className="text-[10px] font-bold uppercase tracking-wide text-[#64748b]">
                Per-Person Split
              </div>
              <div className="mt-1.5 space-y-1 text-xs">
                {group.splits.map((s) => (
                  <div key={s.participant_name} className="flex justify-between">
                    <span>
                      {s.participant_name} ({s.item_count})
                    </span>
                    <span className="font-mono-code font-bold tabular-nums">
                      {formatINR(s.subtotal)}
                    </span>
                  </div>
                ))}
                <div className="flex justify-between border-t border-dashed border-[#cbd5e1] pt-1.5 text-sm font-bold text-[#0f172a]">
                  <span>Est. Total</span>
                  <span className="tabular-nums">
                    {formatINR(group.pricing.total)}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
