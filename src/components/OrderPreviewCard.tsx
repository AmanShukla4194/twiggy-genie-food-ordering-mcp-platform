"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  MapPin,
  ShieldCheck,
  X,
} from "lucide-react";
import { cn, formatINR } from "@/lib/utils";
import { DietDot } from "./ui/Badges";

export interface PreviewData {
  confirmation_id: string;
  expires_at: string;
  restaurant: {
    id: string;
    name: string;
    city: string;
    cuisine: string;
    eta_minutes: number;
  } | null;
  items: Array<{
    dish_id: string;
    name: string;
    quantity: number;
    unit_price: number;
    line_total: number;
    veg_type: string;
    jain_friendly: boolean;
  }>;
  pricing: {
    subtotal: number;
    delivery_fee: number;
    packaging_fee: number;
    gst: number;
    total: number;
  };
  delivery_address: string;
  eta_minutes: number;
  requires_high_value_confirmation?: boolean;
  above_user_budget?: boolean;
  user_default_budget?: number;
  warnings?: string[];
}

export function OrderPreviewCard({
  preview,
  onConfirm,
  onCancel,
  busy = false,
  alreadyConfirmed = false,
}: {
  preview: PreviewData;
  onConfirm: (confirmationId: string, highValueConfirmed: boolean) => void;
  onCancel?: () => void;
  busy?: boolean;
  alreadyConfirmed?: boolean;
}) {
  const [secondsLeft, setSecondsLeft] = useState<number>(() =>
    Math.max(
      0,
      Math.floor((new Date(preview.expires_at).getTime() - Date.now()) / 1000)
    )
  );
  const [highValueChecked, setHighValueChecked] = useState(false);

  useEffect(() => {
    const tick = () => {
      const s = Math.max(
        0,
        Math.floor((new Date(preview.expires_at).getTime() - Date.now()) / 1000)
      );
      setSecondsLeft(s);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [preview.expires_at]);

  const expired = secondsLeft <= 0 && !alreadyConfirmed;
  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const needsHighVal = Boolean(preview.requires_high_value_confirmation);
  const canSubmit =
    !expired && !busy && !alreadyConfirmed && (!needsHighVal || highValueChecked);

  return (
    <div className="animate-slide-up mt-3 overflow-hidden rounded-2xl border border-[#ffd4c2] bg-white shadow-sm">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-[#f3e6dc] bg-[#fff5f0] px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#ff5a1f] text-white">
            <ShieldCheck className="h-4 w-4" />
          </span>
          <div>
            <div className="font-display text-sm font-bold text-[#1a1512]">
              Order Preview & Confirmation
            </div>
            <div className="text-[11px] text-[#6b5f55]">
              {preview.restaurant?.name} • ETA {preview.eta_minutes} min
            </div>
          </div>
        </div>
        {alreadyConfirmed ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#e8f6f0] px-2.5 py-1 text-[11px] font-bold text-[#0a6b49]">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Placed
          </span>
        ) : (
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-mono-code text-[11px] font-semibold tabular-nums",
              expired
                ? "bg-[#fef0ee] text-[#b42318]"
                : "bg-white text-[#6b5f55] ring-1 ring-[#e8e0d3]"
            )}
          >
            <Clock className="h-3 w-3" />
            {expired
              ? "Expired"
              : `${mins}:${secs.toString().padStart(2, "0")}`}
          </span>
        )}
      </div>

      {/* Items */}
      <div className="space-y-2 px-4 py-3">
        {preview.items.map((item) => (
          <div
            key={item.dish_id}
            className="flex items-center justify-between gap-2 text-xs"
          >
            <div className="flex min-w-0 items-center gap-2">
              <DietDot
                vegType={item.veg_type}
                jainFriendly={item.jain_friendly}
              />
              <span className="truncate font-medium text-[#1a1512]">
                {item.quantity} × {item.name}
              </span>
            </div>
            <span className="font-mono-code shrink-0 font-semibold tabular-nums text-[#3f352d]">
              {formatINR(item.line_total)}
            </span>
          </div>
        ))}

        {/* Pricing */}
        <div className="mt-2 space-y-1 border-t border-dashed border-[#e8e0d3] pt-2 text-[11px] text-[#6b5f55]">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span className="tabular-nums">{formatINR(preview.pricing.subtotal)}</span>
          </div>
          <div className="flex justify-between">
            <span>Delivery fee</span>
            <span className="tabular-nums">
              {preview.pricing.delivery_fee === 0
                ? "FREE"
                : formatINR(preview.pricing.delivery_fee)}
            </span>
          </div>
          <div className="flex justify-between">
            <span>Packaging</span>
            <span className="tabular-nums">{formatINR(preview.pricing.packaging_fee)}</span>
          </div>
          <div className="flex justify-between">
            <span>GST (5%)</span>
            <span className="tabular-nums">{formatINR(preview.pricing.gst)}</span>
          </div>
          <div className="flex justify-between pt-1 text-sm font-bold text-[#1a1512]">
            <span>Grand Total</span>
            <span className="tabular-nums">{formatINR(preview.pricing.total)}</span>
          </div>
        </div>

        {/* Address & Confirmation ID */}
        <div className="mt-2 flex flex-col gap-1.5 rounded-xl bg-[#faf7f2] p-2.5 text-[11px] text-[#5f5349]">
          <div className="flex items-start gap-1.5">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#ff5a1f]" />
            <span>{preview.delivery_address}</span>
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-[#e8e0d3] pt-1.5">
            <span className="text-[#8a7d72]">Confirmation token</span>
            <span className="font-mono-code rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#1a1512] ring-1 ring-[#e8e0d3]">
              {preview.confirmation_id}
            </span>
          </div>
        </div>

        {/* Budget warning */}
        {preview.above_user_budget && !needsHighVal && (
          <div className="flex items-start gap-2 rounded-xl bg-[#fef6e4] p-2.5 text-[11px] text-[#8a5700] ring-1 ring-[#f6dfb0]">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              Total ({formatINR(preview.pricing.total)}) is above your default
              budget ({formatINR(preview.user_default_budget ?? 500)}).
            </span>
          </div>
        )}

        {/* High-value ₹2,000 Guardrail */}
        {needsHighVal && !alreadyConfirmed && (
          <div className="rounded-xl bg-[#fef0ee] p-3 text-xs text-[#912018] ring-1 ring-[#f8cbc6]">
            <div className="flex items-start gap-2 font-semibold">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                High-Value Guardrail: Total {formatINR(preview.pricing.total)}{" "}
                exceeds ₹2,000
              </span>
            </div>
            <label className="mt-2 flex cursor-pointer items-center gap-2 text-[11px] font-medium text-[#7a271a]">
              <input
                type="checkbox"
                checked={highValueChecked}
                onChange={(e) => setHighValueChecked(e.target.checked)}
                className="h-4 w-4 rounded accent-[#d92d20]"
              />
              I explicitly confirm placing this order above ₹2,000.
            </label>
          </div>
        )}

        {/* Actions */}
        {!alreadyConfirmed && (
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              disabled={!canSubmit}
              onClick={() => onConfirm(preview.confirmation_id, highValueChecked)}
              className={cn(
                "flex-1 rounded-xl px-4 py-2.5 text-xs font-bold text-white transition-all",
                canSubmit
                  ? "bg-[#0f8a5f] shadow-sm hover:bg-[#0b704c] active:scale-[0.99]"
                  : "cursor-not-allowed bg-[#c8bfb3]"
              )}
            >
              {busy
                ? "Placing order..."
                : expired
                  ? "Preview expired — refresh"
                  : needsHighVal
                    ? `Confirm & Pay ${formatINR(preview.pricing.total)}`
                    : `Yes, Place Order (${formatINR(preview.pricing.total)})`}
            </button>
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#e8e0d3] bg-white text-[#6b5f55] hover:bg-[#faf7f2]"
                title="Dismiss preview"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
