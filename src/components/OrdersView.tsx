"use client";

import { Heart, Receipt, RotateCcw } from "lucide-react";
import type { OrderDTO } from "@/lib/constants";
import type { UserMemoryDTO } from "@/lib/services/memory";
import { formatINR } from "@/lib/utils";
import { OrderTrackerCard } from "./OrderTrackerCard";

export function OrdersView({
  orders,
  memory,
  token,
  onOrderUpdated,
  onReorderPrompt,
  onOpenAuth,
  signedIn,
}: {
  orders: OrderDTO[];
  memory: UserMemoryDTO | null;
  token?: string | null;
  onOrderUpdated: (order: OrderDTO) => void;
  onReorderPrompt: (prompt: string) => void;
  onOpenAuth: () => void;
  signedIn: boolean;
}) {
  if (!signedIn) {
    return (
      <div className="card-clean rounded-2xl p-10 text-center">
        <Receipt className="mx-auto h-10 w-10 text-[#94a3b8]" />
        <h3 className="font-display mt-3 text-base font-bold text-[#0f172a]">
          Sign in to track your orders
        </h3>
        <p className="mt-1 text-xs text-[#64748b]">
          View live delivery progress, order history, and your saved favourites.
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="mt-4 rounded-xl bg-[#15a0e7] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#0e86c7]"
        >
          Sign In / Create Account
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-6">
      {memory && memory.total_orders > 0 && (
        <div className="card-clean flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#eff8fe] p-5 ring-1 ring-[#bae6fd]">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#15a0e7] text-white">
              <Heart className="h-5 w-5" />
            </span>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#0b6fa6]">
                Preference Memory
              </div>
              <h3 className="font-display text-sm font-bold text-[#0f172a]">
                {memory.usual_dish
                  ? `Your usual: ${memory.usual_dish.dish_name} from ${memory.usual_dish.restaurant_name}`
                  : `${memory.total_orders} past orders saved`}
              </h3>
              <p className="mt-0.5 text-xs text-[#475569]">
                Avg spend {formatINR(memory.average_order_value)}
                {memory.preferred_spice_level !== null
                  ? ` • Preferred spice ${memory.preferred_spice_level}/5`
                  : ""}
                {" • "}
                {memory.total_orders} completed
              </p>
            </div>
          </div>
          {memory.usual_dish && (
            <button
              type="button"
              onClick={() => onReorderPrompt(memory.usual_dish!.prompt)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f172a] px-4 py-2 text-xs font-bold text-white hover:bg-[#1e293b]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reorder with Genie
            </button>
          )}
        </div>
      )}

      {orders.length === 0 ? (
        <div className="card-clean rounded-2xl p-10 text-center">
          <p className="font-display text-sm font-bold text-[#0f172a]">
            No orders yet
          </p>
          <p className="mt-1 text-xs text-[#64748b]">
            Ask Genie to place your first order and live updates will stream
            here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((order) => (
            <OrderTrackerCard
              key={order.id}
              initialOrder={order}
              token={token}
              onOrderUpdated={onOrderUpdated}
            />
          ))}
        </div>
      )}
    </div>
  );
}
