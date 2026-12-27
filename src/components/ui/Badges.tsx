"use client";

import { Flame, Leaf, ShieldAlert, ShieldCheck } from "lucide-react";
import { cn, spiceLabel } from "@/lib/utils";

export function DietDot({
  vegType,
  jainFriendly,
  showLabel = false,
}: {
  vegType: string;
  jainFriendly?: boolean;
  showLabel?: boolean;
}) {
  const isVeg = vegType === "veg";
  const isEgg = vegType === "egg";
  const borderColor = isVeg
    ? "border-[#0f8a5f]"
    : isEgg
      ? "border-[#d48900]"
      : "border-[#d92d20]";
  const dotColor = isVeg
    ? "bg-[#0f8a5f]"
    : isEgg
      ? "bg-[#d48900]"
      : "bg-[#d92d20]";

  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        className={cn(
          "inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border-[1.5px] bg-white",
          borderColor
        )}
        title={isVeg ? (jainFriendly ? "Jain-friendly Veg" : "Vegetarian") : isEgg ? "Contains Egg" : "Non-Vegetarian"}
      >
        <span className={cn("h-2 w-2 rounded-full", dotColor)} />
      </span>
      {showLabel && (
        <span className="text-xs font-medium text-[#5f5349]">
          {isVeg ? "Veg" : isEgg ? "Egg" : "Non-Veg"}
        </span>
      )}
      {jainFriendly && (
        <span className="inline-flex items-center gap-0.5 rounded-full bg-[#fef6e4] px-1.5 py-0.5 text-[10px] font-semibold text-[#9a6300] ring-1 ring-[#f2dfb0]">
          <Leaf className="h-2.5 w-2.5" />
          Jain
        </span>
      )}
    </span>
  );
}

export function SpiceMeter({ level }: { level: number }) {
  if (level <= 0) {
    return (
      <span className="inline-flex items-center text-[11px] font-medium text-[#8a7d72]">
        Sweet / Mild
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center gap-0.5"
      title={`Spice level ${level}/5 — ${spiceLabel(level)}`}
    >
      {[1, 2, 3, 4, 5].map((i) => (
        <Flame
          key={i}
          className={cn(
            "h-3 w-3",
            i <= level
              ? level >= 4
                ? "fill-[#d92d20] text-[#d92d20]"
                : "fill-[#ff5a1f] text-[#ff5a1f]"
              : "text-[#e1d8cc]"
          )}
        />
      ))}
    </span>
  );
}

export function SafetyPill({
  safe,
  label,
}: {
  safe: boolean;
  label?: string;
}) {
  return safe ? (
    <span className="inline-flex items-center gap-1 rounded-full bg-[#e8f6f0] px-2 py-0.5 text-[11px] font-semibold text-[#0a6b49]">
      <ShieldCheck className="h-3 w-3" />
      {label || "Safe for you"}
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-[#fef0ee] px-2 py-0.5 text-[11px] font-semibold text-[#b42318]">
      <ShieldAlert className="h-3 w-3" />
      {label || "Blocked"}
    </span>
  );
}

export function StatusPill({ status }: { status: string }) {
  const styles: Record<string, string> = {
    PLACED: "bg-[#fff1eb] text-[#c23b0d] ring-[#ffd4c2]",
    ACCEPTED: "bg-[#eef4ff] text-[#1d4ed8] ring-[#c7d9ff]",
    PREPARING: "bg-[#fef6e4] text-[#9a6300] ring-[#f6dfb0]",
    OUT_FOR_DELIVERY: "bg-[#f3efff] text-[#6d28d9] ring-[#ddd2ff]",
    DELIVERED: "bg-[#e8f6f0] text-[#0a6b49] ring-[#b9e6d3]",
    CANCELLED: "bg-[#fef0ee] text-[#b42318] ring-[#f8cbc6]",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-wide ring-1",
        styles[status] || "bg-[#f3eee6] text-[#5f5349] ring-[#e8e0d3]"
      )}
    >
      {status.replaceAll("_", " ")}
    </span>
  );
}
