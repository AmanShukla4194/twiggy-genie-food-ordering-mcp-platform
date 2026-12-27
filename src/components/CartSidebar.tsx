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
      {/* Live Guardrails Shield Card */}
      <div className="card-warm rounded-2xl p-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#e8f6f0] text-[#0f8a5f]">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div>
              <div className="font-display text-xs font-bold text-[#1a1512]">
                Safety Guardrails Active
              </div>
              <div className="text-[10px] text-[#6b5f55]">
                Enforced in code on every tool call
              </div>
            </div>
          </div>
          {user && (
            <button
              type="button"
              onClick={onOpenProfile}
              className="rounded-lg bg-[#f3eee6] px-2 py-1 text-[10px] font-semibold text-[#4b4037] hover:bg-[#e8e0d3]"
            >
              Edit
            </button>
          )}
        </div>

        {user ? (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            <span className="rounded-full bg-[#e8f6f0] px-2 py-0.5 text-[10px] font-bold uppercase text-[#0a6b49]">
              {user.diet}
            </span>
            {user.allergens.length > 0 ? (
              user.allergens.map((a) => (
                <span
                  key={a}
                  className="rounded-full bg-[#fef0ee] px-2 py-0.5 text-[10px] font-bold text-[#b42318]"
                >
                  No {a.replace("_", " ")}
                </span>
              ))
            ) : (
              <span className="rounded-full bg-[#f3eee6] px-2 py-0.5 text-[10px] font-medium text-[#6b5f55]">
                No allergen locks
              </span>
            )}
            <span className="rounded-full bg-[#fef6e4] px-2 py-0.5 text-[10px] font-semibold text-[#9a6300]">
              Budget {formatINR(user.defaultBudget)}
            </span>
            <span className="rounded-full bg-[#f3eee6] px-2 py-0.5 text-[10px] font-semibold text-[#5f5349]">
              &gt; ₹2k 2-step lock
            </span>
          </div>
        ) : (
          <button
            type="button"
            onClick={onOpenAuth}
            className="mt-2.5 w-full rounded-xl bg-[#ff5a1f] px-3 py-2 text-xs font-bold text-white hover:bg-[#e0430c]"
          >
            Sign in / Pick Demo Profile
          </button>
        )}
      </div>

      {/* Live Cart Card */}
      <div className="card-warm flex flex-1 flex-col overflow-hidden rounded-2xl">
        <div className="flex items-center justify-between border-b border-[#efe8dd] px-4 py-3">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-4 w-4 text-[#ff5a1f]" />
            <h3 className="font-display text-sm font-bold text-[#1a1512]">
              Live Cart
            </h3>
            {cart && cart.item_count > 0 && (
              <span className="rounded-full bg-[#ff5a1f] px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
                {cart.item_count}
              </span>
            )}
          </div>
          {!isEmpty && (
            <button
              type="button"
              onClick={onClearCart}
              disabled={busy}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#8a7d72] hover:text-[#d92d20]"
            >
              <Trash2 className="h-3 w-3" />
              Clear
            </button>
          )}
        </div>

        {isEmpty ? (
          <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#faf7f2] text-[#c3b6a6]">
              <ShoppingBag className="h-6 w-6" />
            </div>
            <p className="mt-3 text-xs font-semibold text-[#3f352d]">
              Your cart is empty
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-[#8a7d72]">
              Ask Genie to build an order or add dishes from Explore — items sync
              here in real time.
            </p>
          </div>
        ) : (
          <>
            {/* Restaurant strip */}
            {cart.restaurant && (
              <div className="flex items-center justify-between bg-[#faf7f2] px-4 py-2 text-[11px]">
                <div className="min-w-0">
                  <div className="truncate font-bold text-[#1a1512]">
                    {cart.restaurant.name}
                  </div>
                  <div className="text-[#6b5f55]">
                    {cart.restaurant.cuisine} • {cart.restaurant.distance_km} km
                  </div>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-2 py-0.5 font-semibold text-[#1a1512] ring-1 ring-[#e8e0d3]">
                  <Clock className="h-3 w-3 text-[#ff5a1f]" />
                  {cart.restaurant.eta_minutes}m
                </span>
              </div>
            )}

            {/* Free delivery bar */}
            {freeDelGap > 0 && (
              <div className="border-b border-[#f0e9dd] bg-[#f4fbf8] px-4 py-1.5 text-[10px] font-medium text-[#0a6b49]">
                Add {formatINR(freeDelGap)} more for FREE delivery
              </div>
            )}

            {/* Items */}
            <div className="flex-1 space-y-2.5 overflow-y-auto px-4 py-3">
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
                      <div className="truncate text-xs font-semibold text-[#1a1512]">
                        {item.name}
                      </div>
                      <div className="text-[10px] text-[#8a7d72] tabular-nums">
                        {formatINR(item.unit_price)} each
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <div className="inline-flex items-center rounded-lg border border-[#e4dacb] bg-[#faf7f2]">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onUpdateQty(item.dish_id, item.quantity - 1)}
                        className="p-1 text-[#5f5349] hover:text-[#d92d20]"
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
                        className="p-1 text-[#5f5349] hover:text-[#0f8a5f]"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                    <span className="font-mono-code text-[11px] font-semibold tabular-nums text-[#3f352d]">
                      {formatINR(item.line_total)}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Footer totals + Budget meter + CTA */}
            <div className="space-y-2.5 border-t border-[#efe8dd] bg-[#faf7f2]/60 p-4">
              {/* Budget meter */}
              <div>
                <div className="mb-1 flex justify-between text-[10px] font-semibold">
                  <span className="text-[#6b5f55]">
                    Budget meter ({formatINR(budget)})
                  </span>
                  <span
                    className={cn(
                      "tabular-nums",
                      total > HIGH_VALUE_THRESHOLD_INR
                        ? "text-[#d92d20]"
                        : total > budget
                          ? "text-[#b56c00]"
                          : "text-[#0f8a5f]"
                    )}
                  >
                    {formatINR(total)}
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#e8e0d3]">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all duration-300",
                      total > HIGH_VALUE_THRESHOLD_INR
                        ? "bg-[#d92d20]"
                        : total > budget
                          ? "bg-[#d48900]"
                          : "bg-[#0f8a5f]"
                    )}
                    style={{ width: `${budgetPct}%` }}
                  />
                </div>
              </div>

              {total > HIGH_VALUE_THRESHOLD_INR && (
                <div className="flex items-start gap-1.5 rounded-lg bg-[#fef0ee] px-2.5 py-1.5 text-[10px] font-semibold text-[#b42318]">
                  <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                  <span>Above ₹2,000 — second confirmation required</span>
                </div>
              )}

              <div className="space-y-1 text-[11px] text-[#6b5f55]">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="tabular-nums">{formatINR(cart.pricing.subtotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Delivery + Packaging</span>
                  <span className="tabular-nums">
                    {formatINR(cart.pricing.delivery_fee + cart.pricing.packaging_fee)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>GST (5%)</span>
                  <span className="tabular-nums">{formatINR(cart.pricing.gst)}</span>
                </div>
                <div className="flex justify-between border-t border-[#e8e0d3] pt-1.5 text-sm font-bold text-[#1a1512]">
                  <span>Total</span>
                  <span className="tabular-nums">{formatINR(cart.pricing.total)}</span>
                </div>
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={onPreviewOrder}
                className="w-full rounded-xl bg-[#ff5a1f] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition-all hover:bg-[#e0430c] active:scale-[0.99] disabled:opacity-50"
              >
                Preview Order & Confirm
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={onStartGroupOrder}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#e4dacb] bg-white px-4 py-2 text-xs font-semibold text-[#3f352d] hover:bg-[#faf7f2]"
              >
                <Users className="h-3.5 w-3.5 text-[#ff5a1f]" />
                Start Group Order Link
              </button>
            </div>
          </>
        )}
      </div>
    </aside>
  );
}
