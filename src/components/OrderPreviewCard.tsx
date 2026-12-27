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
    <div className="animate-slide-up mt-3 overflow-hidden rounded-2xl border border-[#bae6fd] bg-white shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e0f2fe] bg-[#eff8fe] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#15a0e7] text-white">
            <ShieldCheck className="h-4 w-4" />
          </span>
          <div>
            <div className="font-display text-sm font-bold text-[#0f172a]">
              Order Preview &amp; Confirmation
            </div>
            <div className="text-[11px] text-[#475569]">
              {preview.restaurant?.name} • ETA {preview.eta_minutes} min
            </div>
          </div>
        </div>
        {alreadyConfirmed ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#ecfdf5] px-2.5 py-1 text-[11px] font-bold text-[#047857]">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Placed
          </span>
        ) : (
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-mono-code text-[11px] font-semibold tabular-nums",
              expired
                ? "bg-[#fef2f2] text-[#b91c1c]"
                : "bg-white text-[#334155] ring-1 ring-[#cbd5e1]"
            )}
          >
            <Clock className="h-3 w-3" />
            {expired
              ? "Expired"
              : `${mins}:${secs.toString().padStart(2, "0")}`}
          </span>
        )}
      </div>

      <div className="space-y-2.5 px-4 py-3.5">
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
              <span className="truncate font-medium text-[#0f172a]">
                {item.quantity} × {item.name}
              </span>
            </div>
            <span className="font-mono-code shrink-0 font-semibold tabular-nums text-[#334155]">
              {formatINR(item.line_total)}
            </span>
          </div>
        ))}

        <div className="mt-2 space-y-1 border-t border-dashed border-[#cbd5e1] pt-2.5 text-[11px] text-[#64748b]">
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
          <div className="flex justify-between pt-1 text-sm font-bold text-[#0f172a]">
            <span>Grand Total</span>
            <span className="tabular-nums">{formatINR(preview.pricing.total)}</span>
          </div>
        </div>

        <div className="flex flex-col gap-1.5 rounded-xl bg-[#f8fafc] p-2.5 text-[11px] text-[#475569] ring-1 ring-[#e2e8f0]">
          <div className="flex items-start gap-1.5">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#15a0e7]" />
            <span>{preview.delivery_address}</span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#e2e8f0] pt-1.5">
            <span className="text-[#64748b]">Confirmation ID</span>
            <span className="font-mono-code rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#0f172a] ring-1 ring-[#e2e8f0]">
              {preview.confirmation_id}
            </span>
          </div>
        </div>

        {preview.above_user_budget && !needsHighVal && (
          <div className="flex items-start gap-2 rounded-xl bg-[#fffbeb] p-2.5 text-[11px] text-[#92400e] ring-1 ring-[#fde68a]">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              Total ({formatINR(preview.pricing.total)}) exceeds your default
              budget ({formatINR(preview.user_default_budget ?? 500)}).
            </span>
          </div>
        )}

        {needsHighVal && !alreadyConfirmed && (
          <div className="rounded-xl bg-[#fef2f2] p-3 text-xs text-[#991b1b] ring-1 ring-[#fecaca]">
            <div className="flex items-start gap-2 font-semibold">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                High-Value Guardrail: Total {formatINR(preview.pricing.total)}{" "}
                exceeds ₹2,000
              </span>
            </div>
            <label className="mt-2 flex cursor-pointer items-center gap-2 text-[11px] font-medium">
              <input
                type="checkbox"
                checked={highValueChecked}
                onChange={(e) => setHighValueChecked(e.target.checked)}
                className="h-4 w-4 rounded accent-[#dc2626]"
              />
              I explicitly confirm placing this order above ₹2,000.
            </label>
          </div>
        )}

        {!alreadyConfirmed && (
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              disabled={!canSubmit}
              onClick={() => onConfirm(preview.confirmation_id, highValueChecked)}
              className={cn(
                "flex-1 rounded-xl px-4 py-2.5 text-xs font-bold text-white transition-all",
                canSubmit
                  ? "bg-[#059669] hover:bg-[#047857] active:scale-[0.99]"
                  : "cursor-not-allowed bg-[#cbd5e1]"
              )}
            >
              {busy
                ? "Placing order..."
                : expired
                  ? "Preview expired — refresh"
                  : needsHighVal
                    ? `Confirm & Place (${formatINR(preview.pricing.total)})`
                    : `Yes, Place Order (${formatINR(preview.pricing.total)})`}
            </button>
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#cbd5e1] bg-white text-[#64748b] hover:bg-[#f8fafc]"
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
