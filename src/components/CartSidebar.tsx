"use client";

import {
  AlertTriangle,
  Clock,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  Users,
} from "lucide-react";
import {
  FREE_DELIVERY_THRESHOLD_INR,
  HIGH_VALUE_THRESHOLD_INR,
  type CartDTO,
  type UserProfile,
} from "@/lib/constants";
import { cn, formatINR } from "@/lib/utils";
import { DietDot } from "./ui/Badges";

export function CartSidebar({
  cart,
  user,
  busy,
  onUpdateQty,
  onClearCart,
  onPreviewOrder,
  onStartGroupOrder,
  onOpenProfile,
  onOpenAuth,
}: {
  cart: CartDTO | null;
  user: UserProfile | null;
  busy?: boolean;
  onUpdateQty: (dishId: string, qty: number) => void;
  onClearCart: () => void;
  onPreviewOrder: () => void;
  onStartGroupOrder: () => void;
  onOpenProfile: () => void;
  onOpenAuth: () => void;
}) {
  const isEmpty = !cart || cart.items.length === 0;
  const subtotal = cart?.pricing.subtotal ?? 0;
  const total = cart?.pricing.total ?? 0;
  const budget = user?.defaultBudget ?? 500;
  const budgetPct = Math.min(100, Math.round((total / Math.max(1, budget)) * 100));
  const freeDelGap = Math.max(0, FREE_DELIVERY_THRESHOLD_INR - subtotal);

  return (
    <aside className="flex h-full flex-col gap-3">
      {/* Safety Guardrails Card */}
      <div className="card-clean rounded-2xl p-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#eff8fe] text-[#15a0e7] ring-1 ring-[#bae6fd]">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div>
              <div className="font-display text-xs font-bold text-[#0f172a]">
                Active Safety Guardrails
              </div>
              <div className="text-[11px] text-[#64748b]">
                Enforced in server code
              </div>
            </div>
          </div>
          {user && (
            <button
              type="button"
              onClick={onOpenProfile}
              className="rounded-lg bg-[#f1f5f9] px-2.5 py-1 text-[11px] font-semibold text-[#334155] transition-colors hover:bg-[#e2e8f0]"
            >
              Edit
            </button>
          )}
        </div>

        {user ? (
          <div className="mt-3 flex flex-wrap gap-1.5">
            <span className="rounded-md bg-[#ecfdf5] px-2 py-0.5 text-[10px] font-bold uppercase text-[#047857] ring-1 ring-[#a7f3d0]">
              {user.diet}
            </span>
            {user.allergens.length > 0 ? (
              user.allergens.map((a) => (
                <span
                  key={a}
                  className="rounded-md bg-[#fef2f2] px-2 py-0.5 text-[10px] font-bold text-[#b91c1c] ring-1 ring-[#fecaca]"
                >
                  No {a.replace("_", " ")}
                </span>
              ))
            ) : (
              <span className="rounded-md bg-[#f1f5f9] px-2 py-0.5 text-[10px] font-medium text-[#475569]">
                No allergen locks
              </span>
            )}
            <span className="rounded-md bg-[#f1f5f9] px-2 py-0.5 text-[10px] font-semibold text-[#334155]">
              Budget {formatINR(user.defaultBudget)}
            </span>
            <span className="rounded-md bg-[#eff8fe] px-2 py-0.5 text-[10px] font-semibold text-[#0b6fa6]">
              &gt;₹2k confirm lock
            </span>
          </div>
        ) : (
          <button
            type="button"
            onClick={onOpenAuth}
            className="mt-3 w-full rounded-xl bg-[#15a0e7] px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-[#0e86c7]"
          >
            Sign In / Create Account
          </button>
        )}
      </div>

      {/* Live Cart Card */}
      <div className="card-clean flex flex-1 flex-col overflow-hidden rounded-2xl">
        <div className="flex items-center justify-between border-b border-[#e2e8f0] px-4 py-3">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-4 w-4 text-[#15a0e7]" />
            <h3 className="font-display text-sm font-bold text-[#0f172a]">
              Cart
            </h3>
            {cart && cart.item_count > 0 && (
              <span className="rounded-full bg-[#0f172a] px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
                {cart.item_count}
              </span>
            )}
          </div>
          {!isEmpty && (
            <button
              type="button"
              onClick={onClearCart}
              disabled={busy}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#64748b] transition-colors hover:text-[#dc2626]"
            >
              <Trash2 className="h-3 w-3" />
              Clear
            </button>
          )}
        </div>

        {isEmpty ? (
          <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f1f5f9] text-[#94a3b8]">
              <ShoppingBag className="h-5 w-5" />
            </div>
            <p className="mt-3 text-xs font-semibold text-[#0f172a]">
              Your cart is empty
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-[#64748b]">
              Ask Genie to build an order or add dishes from Explore. Updates
              sync here in real time.
            </p>
          </div>
        ) : (
          <>
            {cart.restaurant && (
              <div className="flex items-center justify-between bg-[#f8fafc] px-4 py-2.5 text-[11px]">
                <div className="min-w-0">
                  <div className="truncate font-bold text-[#0f172a]">
                    {cart.restaurant.name}
                  </div>
                  <div className="text-[#64748b]">
                    {cart.restaurant.cuisine} • {cart.restaurant.distance_km} km
                  </div>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-2 py-0.5 font-semibold text-[#0f172a] ring-1 ring-[#e2e8f0]">
                  <Clock className="h-3 w-3 text-[#15a0e7]" />
                  {cart.restaurant.eta_minutes}m
                </span>
              </div>
            )}

            {freeDelGap > 0 && (
              <div className="border-y border-[#e2e8f0] bg-[#eff8fe] px-4 py-1.5 text-[11px] font-medium text-[#0b6fa6]">
                Add {formatINR(freeDelGap)} more for free delivery
              </div>
            )}

            <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
              {cart.items.map((item) => (
                <div
                  key={item.dish_id}
                  className="flex items-start justify-between gap-2"
                >
                  <div className="flex min-w-0 items-start gap-2">
                    <span className="mt-0.5">
                      <DietDot
                        vegType={item.veg_type}
                        jainFriendly={item.jain_friendly}
                      />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-[#0f172a]">
                        {item.name}
                      </div>
                      <div className="text-[11px] text-[#64748b] tabular-nums">
                        {formatINR(item.unit_price)} each
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <div className="inline-flex items-center rounded-lg border border-[#cbd5e1] bg-[#f8fafc]">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onUpdateQty(item.dish_id, item.quantity - 1)}
                        className="p-1.5 text-[#475569] hover:text-[#dc2626]"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="min-w-[20px] text-center font-mono-code text-[11px] font-bold tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onUpdateQty(item.dish_id, item.quantity + 1)}
                        className="p-1.5 text-[#475569] hover:text-[#059669]"
                        aria-label="Increase quantity"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                    <span className="font-mono-code text-[11px] font-semibold tabular-nums text-[#334155]">
                      {formatINR(item.line_total)}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-2.5 border-t border-[#e2e8f0] bg-[#f8fafc] p-4">
              <div>
                <div className="mb-1 flex justify-between text-[11px] font-semibold">
                  <span className="text-[#64748b]">
                    Budget ({formatINR(budget)})
                  </span>
                  <span
                    className={cn(
                      "tabular-nums",
                      total > HIGH_VALUE_THRESHOLD_INR
                        ? "text-[#dc2626]"
                        : total > budget
                          ? "text-[#d97706]"
                          : "text-[#059669]"
                    )}
                  >
                    {formatINR(total)}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#e2e8f0]">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-300",
                      total > HIGH_VALUE_THRESHOLD_INR
                        ? "bg-[#dc2626]"
                        : total > budget
                          ? "bg-[#d97706]"
                          : "bg-[#15a0e7]"
                    )}
                    style={{ width: `${budgetPct}%` }}
                  />
                </div>
              </div>

              {total > HIGH_VALUE_THRESHOLD_INR && (
                <div className="flex items-start gap-1.5 rounded-lg bg-[#fef2f2] px-2.5 py-1.5 text-[11px] font-semibold text-[#b91c1c] ring-1 ring-[#fecaca]">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>Above ₹2,000 — 2-step confirmation required</span>
                </div>
              )}

              <div className="space-y-1 text-[11px] text-[#64748b]">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="tabular-nums">{formatINR(cart.pricing.subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Delivery &amp; packaging</span>
                  <span className="tabular-nums">
                    {formatINR(cart.pricing.delivery_fee + cart.pricing.packaging_fee)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>GST (5%)</span>
                  <span className="tabular-nums">{formatINR(cart.pricing.gst)}</span>
                </div>
                <div className="flex justify-between border-t border-[#e2e8f0] pt-1.5 text-sm font-bold text-[#0f172a]">
                  <span>Total</span>
                  <span className="tabular-nums">{formatINR(cart.pricing.total)}</span>
                </div>
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={onPreviewOrder}
                className="w-full rounded-xl bg-[#15a0e7] px-4 py-2.5 text-xs font-bold text-white transition-all hover:bg-[#0e86c7] active:scale-[0.99] disabled:opacity-50"
              >
                Preview Order &amp; Confirm
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={onStartGroupOrder}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#cbd5e1] bg-white px-4 py-2 text-xs font-semibold text-[#0f172a] transition-colors hover:bg-[#f1f5f9]"
              >
                <Users className="h-3.5 w-3.5 text-[#15a0e7]" />
                Start Group Order Link
              </button>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
