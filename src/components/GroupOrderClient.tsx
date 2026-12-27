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
        text: "Enter your name first so your friends know what's yours!",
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
        text: "Imported into your Twiggy cart! Return to Home to preview & confirm.",
      });
    } finally {
      setBusy(false);
    }
  };

  if (error) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <p className="font-display text-lg font-bold text-[#1a1512]">{error}</p>
        <Link
          href="/"
          className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#ff5a1f] px-4 py-2 text-xs font-bold text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Twiggy Genie
        </Link>
      </div>
    );
  }

  if (!group) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 text-center text-sm text-[#6b5f55]">
        Loading group order room...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-6">
      {/* Header */}
      <div className="card-warm flex flex-wrap items-center justify-between gap-4 rounded-3xl p-5">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#6b5f55] hover:text-[#ff5a1f]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Twiggy Genie
          </Link>
          <div className="mt-2 flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#ff5a1f] text-white">
              <Users className="h-4 w-4" />
            </span>
            <h1 className="font-display text-xl font-bold text-[#1a1512]">
              {group.title}
            </h1>
            <span className="font-mono-code rounded-full bg-[#fff1eb] px-2.5 py-0.5 text-xs font-bold text-[#c23b0d]">
              {group.code}
            </span>
          </div>
          <p className="mt-1 text-xs text-[#6b5f55]">
            Host: {group.host_name} • {group.restaurant.name} (
            {group.restaurant.cuisine}, {group.city}) • Auto-syncing live
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={copyLink}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#e4dacb] bg-white px-3.5 py-2 text-xs font-bold text-[#1a1512] hover:bg-[#faf7f2]"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-[#0f8a5f]" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {copied ? "Link Copied!" : "Copy Share Link"}
          </button>
          <button
            type="button"
            disabled={busy || group.items.length === 0}
            onClick={handleImportToCart}
            className="rounded-xl bg-[#0f8a5f] px-4 py-2 text-xs font-bold text-white hover:bg-[#0b704c] disabled:opacity-50"
          >
            Pull into Host Cart & Preview
          </button>
        </div>
      </div>

      {/* Friend Profile Bar */}
      <div className="card-warm rounded-2xl p-4">
        <div className="grid gap-3 md:grid-cols-3">
          <div>
            <label className="text-[10px] font-bold uppercase text-[#6b5f55]">
              Your Name
            </label>
            <input
              value={participantName}
              onChange={(e) => setParticipantName(e.target.value)}
              placeholder="e.g. Rahul"
              className="mt-1 w-full rounded-xl border border-[#e4dacb] bg-[#faf7f2] px-3 py-2 text-xs outline-none focus:border-[#ff5a1f]"
            />
          </div>
          <div>
            <label className="text-[10px] font-bold uppercase text-[#6b5f55]">
              Your Diet Guardrail
            </label>
            <div className="mt-1 flex flex-wrap gap-1">
              {DIETS.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setParticipantDiet(d)}
                  className={cn(
                    "rounded-full px-2.5 py-1 text-[10px] font-bold capitalize",
                    participantDiet === d
                      ? "bg-[#0f8a5f] text-white"
                      : "bg-[#f3eee6] text-[#5f5349]"
                  )}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="text-[10px] font-bold uppercase text-[#6b5f55]">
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
                    "rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize",
                    participantAllergens.includes(a)
                      ? "bg-[#d92d20] text-white"
                      : "bg-[#f3eee6] text-[#5f5349]"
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
                ? "bg-[#e8f6f0] text-[#0a6b49]"
                : "bg-[#fef0ee] text-[#b42318]"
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

      {/* Main Split: Menu + Shared Bag & Per-Person Split */}
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-2.5 lg:col-span-2">
          <h2 className="font-display text-sm font-bold text-[#1a1512]">
            {group.restaurant.name} Menu ({dishes.length})
          </h2>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {dishes.map((d) => (
              <div key={d.id} className="card-warm rounded-2xl p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <DietDot
                        vegType={d.veg_type}
                        jainFriendly={d.jain_friendly}
                      />
                      <span className="truncate text-xs font-bold text-[#1a1512]">
                        {d.name}
                      </span>
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-[11px] text-[#6b5f55]">
                      <span className="font-mono-code font-bold text-[#1a1512]">
                        {formatINR(d.price)}
                      </span>
                      <SpiceMeter level={d.spice_level} />
                    </div>
                    {d.allergens.length > 0 && (
                      <div className="mt-1 text-[10px] text-[#8a7d72]">
                        Contains: {d.allergens.join(", ")}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleAdd(d.id)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#ff5a1f] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#e0430c] disabled:opacity-50"
                  >
                    <Plus className="h-3 w-3" />
                    Add
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <div className="card-warm rounded-2xl p-4">
            <h3 className="font-display text-sm font-bold">
              Shared Bag ({group.items.length})
            </h3>
            {group.items.length === 0 ? (
              <p className="mt-3 text-xs text-[#8a7d72]">
                No items yet — share the link so friends can add their dishes!
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {group.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-start justify-between gap-2 rounded-xl bg-[#faf7f2] p-2.5 text-xs"
                  >
                    <div>
                      <div className="font-bold text-[#1a1512]">
                        {item.quantity} × {item.dish_name}
                      </div>
                      <div className="text-[10px] text-[#6b5f55]">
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
                        className="text-[#9b8e81] hover:text-[#d92d20]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {group.splits.length > 0 && (
              <div className="mt-4 border-t border-[#efe8dd] pt-3">
                <div className="text-[10px] font-bold uppercase tracking-wide text-[#6b5f55]">
                  Per-Person Split (Subtotal)
                </div>
                <div className="mt-1.5 space-y-1 text-xs">
                  {group.splits.map((s) => (
                    <div key={s.participant_name} className="flex justify-between">
                      <span>
                        {s.participant_name} ({s.item_count} item
                        {s.item_count === 1 ? "" : "s"})
                      </span>
                      <span className="font-mono-code font-bold tabular-nums">
                        {formatINR(s.subtotal)}
                      </span>
                    </div>
                  ))}
                  <div className="flex justify-between border-t border-dashed border-[#e4dacb] pt-1.5 text-sm font-bold text-[#1a1512]">
                    <span>Est. Grand Total</span>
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
    </div>
  );
}
