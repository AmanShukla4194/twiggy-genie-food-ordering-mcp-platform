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
    ? "border-[#059669]"
    : isEgg
      ? "border-[#d97706]"
      : "border-[#dc2626]";
  const dotColor = isVeg
    ? "bg-[#059669]"
    : isEgg
      ? "bg-[#d97706]"
      : "bg-[#dc2626]";

  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        className={cn(
          "inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border-[1.5px] bg-white",
          borderColor
        )}
        title={
          isVeg
            ? jainFriendly
              ? "Jain-friendly Veg"
              : "Vegetarian"
            : isEgg
              ? "Contains Egg"
              : "Non-Vegetarian"
        }
      >
        <span className={cn("h-2 w-2 rounded-full", dotColor)} />
      </span>
      {showLabel && (
        <span className="text-xs font-medium text-[#475569]">
          {isVeg ? "Veg" : isEgg ? "Egg" : "Non-Veg"}
        </span>
      )}
      {jainFriendly && (
        <span className="inline-flex items-center gap-0.5 rounded-full bg-[#fffbeb] px-1.5 py-0.5 text-[10px] font-semibold text-[#b45309] ring-1 ring-[#fde68a]">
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
      <span className="inline-flex items-center text-[11px] font-medium text-[#64748b]">
        Mild / Sweet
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
                ? "fill-[#dc2626] text-[#dc2626]"
                : "fill-[#15a0e7] text-[#15a0e7]"
              : "text-[#cbd5e1]"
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
    <span className="inline-flex items-center gap-1 rounded-full bg-[#ecfdf5] px-2 py-0.5 text-[11px] font-semibold text-[#047857] ring-1 ring-[#a7f3d0]">
      <ShieldCheck className="h-3 w-3" />
      {label || "Safe"}
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full bg-[#fef2f2] px-2 py-0.5 text-[11px] font-semibold text-[#b91c1c] ring-1 ring-[#fecaca]">
      <ShieldAlert className="h-3 w-3" />
      {label || "Blocked"}
    </span>
  );
}

export function StatusPill({ status }: { status: string }) {
  const styles: Record<string, string> = {
    PLACED: "bg-[#eff8fe] text-[#0b6fa6] ring-[#bae6fd]",
    ACCEPTED: "bg-[#eef2ff] text-[#3730a3] ring-[#c7d2fe]",
    PREPARING: "bg-[#fffbeb] text-[#b45309] ring-[#fde68a]",
    OUT_FOR_DELIVERY: "bg-[#ecfeff] text-[#0e7490] ring-[#a5f3fc]",
    DELIVERED: "bg-[#ecfdf5] text-[#047857] ring-[#a7f3d0]",
    CANCELLED: "bg-[#fef2f2] text-[#b91c1c] ring-[#fecaca]",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-wide ring-1",
        styles[status] || "bg-[#f1f5f9] text-[#475569] ring-[#e2e8f0]"
      )}
    >
      {status.replaceAll("_", " ")}
    </span>
  );
}
