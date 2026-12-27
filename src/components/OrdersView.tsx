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
      <div className="card-warm rounded-3xl p-10 text-center">
        <Receipt className="mx-auto h-10 w-10 text-[#c9bcae]" />
        <h3 className="font-display mt-3 text-base font-bold">
          Sign in to track your live orders
        </h3>
        <p className="mt-1 text-xs text-[#6b5f55]">
          Priya&apos;s demo account includes delivered history so you can see G2
          Preference Memory right away.
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="mt-4 rounded-xl bg-[#ff5a1f] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#e0430c]"
        >
          Sign In / Pick Demo
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* G2 Preference Memory Highlight */}
      {memory && memory.total_orders > 0 && (
        <div className="card-warm flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-gradient-to-r from-[#fff5f0] to-[#faf7f2] p-5">
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#ff5a1f] text-white">
              <Heart className="h-5 w-5" />
            </span>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#ff5a1f]">
                Preference Memory (G2)
              </div>
              <h3 className="font-display text-sm font-bold text-[#1a1512]">
                {memory.usual_dish
                  ? `Your usual: ${memory.usual_dish.dish_name} from ${memory.usual_dish.restaurant_name}`
                  : `${memory.total_orders} past orders remembered`}
              </h3>
              <p className="mt-0.5 text-xs text-[#6b5f55]">
                Avg spend {formatINR(memory.average_order_value)}
                {memory.preferred_spice_level !== null
                  ? ` • Preferred spice ${memory.preferred_spice_level}/5`
                  : ""}
                {" • "}
                {memory.total_orders} orders completed
              </p>
            </div>
          </div>
          {memory.usual_dish && (
            <button
              type="button"
              onClick={() => onReorderPrompt(memory.usual_dish!.prompt)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1a1512] px-4 py-2 text-xs font-bold text-white hover:bg-[#332a24]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Order Usual with Genie
            </button>
          )}
        </div>
      )}

      {orders.length === 0 ? (
        <div className="card-warm rounded-2xl p-10 text-center">
          <p className="font-display text-sm font-bold text-[#1a1512]">
            No orders yet
          </p>
          <p className="mt-1 text-xs text-[#6b5f55]">
            Ask Genie to place your first safe order and live tracking will
            stream here!
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((order) => (
            <div key={order.id} className="space-y-1">
              <OrderTrackerCard
                initialOrder={order}
                token={token}
                onOrderUpdated={onOrderUpdated}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
