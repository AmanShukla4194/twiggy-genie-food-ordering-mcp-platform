"use client";

import { useEffect, useState } from "react";
import {
  Bike,
  Check,
  ChefHat,
  Clock,
  FastForward,
  PackageCheck,
  Radio,
  Receipt,
  XCircle,
} from "lucide-react";
import { ORDER_STAGES, type OrderDTO } from "@/lib/constants";
import { cn, formatINR } from "@/lib/utils";
import { StatusPill } from "./ui/Badges";

const STAGE_META = [
  { key: "PLACED", label: "Placed", icon: Receipt },
  { key: "ACCEPTED", label: "Accepted", icon: Check },
  { key: "PREPARING", label: "Preparing", icon: ChefHat },
  { key: "OUT_FOR_DELIVERY", label: "On the way", icon: Bike },
  { key: "DELIVERED", label: "Delivered", icon: PackageCheck },
] as const;

export function OrderTrackerCard({
  initialOrder,
  token,
  onOrderUpdated,
}: {
  initialOrder: OrderDTO;
  token?: string | null;
  onOrderUpdated?: (order: OrderDTO) => void;
}) {
  const [order, setOrder] = useState<OrderDTO>(initialOrder);
  const [liveConnected, setLiveConnected] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setOrder(initialOrder);
  }, [initialOrder]);

  useEffect(() => {
    if (order.status === "DELIVERED" || order.status === "CANCELLED") {
      setLiveConnected(false);
      return;
    }

    // G3: Live Server-Sent Events stream right into the chat/card!
    const es = new EventSource(`/api/orders/${encodeURIComponent(order.id)}/stream`);
    es.onopen = () => setLiveConnected(true);
    es.addEventListener("order", (event) => {
      try {
        const updated = JSON.parse((event as MessageEvent).data) as OrderDTO;
        setOrder(updated);
        onOrderUpdated?.(updated);
        if (updated.status === "DELIVERED" || updated.status === "CANCELLED") {
          setLiveConnected(false);
          es.close();
        }
      } catch {
        // Ignore malformed event
      }
    });
    es.onerror = () => {
      setLiveConnected(false);
    };

    return () => {
      es.close();
      setLiveConnected(false);
    };
  }, [order.id, order.status, onOrderUpdated]);

  const handleAdvance = async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(order.id)}/advance`, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (res.ok) {
        const updated = (await res.json()) as OrderDTO;
        setOrder(updated);
        onOrderUpdated?.(updated);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async () => {
    setBusy(true);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(order.id)}/cancel`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ reason: "Cancelled by user from tracker" }),
      });
      if (res.ok) {
        const updated = (await res.json()) as OrderDTO;
        setOrder(updated);
        onOrderUpdated?.(updated);
      }
    } finally {
      setBusy(false);
    }
  };

  const currentIdx = ORDER_STAGES.indexOf(
    order.status as (typeof ORDER_STAGES)[number]
  );
  const isCancelled = order.status === "CANCELLED";
  const isDelivered = order.status === "DELIVERED";

  return (
    <div className="animate-slide-up mt-3 overflow-hidden rounded-2xl border border-[#e8e0d3] bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#efe8dd] bg-[#faf7f2] px-4 py-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono-code text-xs font-bold text-[#1a1512]">
              {order.id}
            </span>
            <StatusPill status={order.status} />
            {liveConnected && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#e8f6f0] px-2 py-0.5 text-[10px] font-bold text-[#0f8a5f]">
                <Radio className="h-2.5 w-2.5 animate-pulse" />
                LIVE SSE
              </span>
            )}
          </div>
          <div className="mt-0.5 text-[11px] text-[#6b5f55]">
            {order.restaurant_name} • {formatINR(order.pricing.total)}
          </div>
        </div>
        {!isCancelled && !isDelivered && (
          <div className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1a1512] ring-1 ring-[#e8e0d3]">
            <Clock className="h-3 w-3 text-[#ff5a1f]" />
            {order.eta_remaining_minutes} min left
          </div>
        )}
      </div>

      <div className="px-4 py-3.5">
        {isCancelled ? (
          <div className="flex items-center gap-2 rounded-xl bg-[#fef0ee] p-3 text-xs font-medium text-[#b42318]">
            <XCircle className="h-4 w-4 shrink-0" />
            <span>
              Order cancelled — {order.cancellation_reason || "refund initiated"}.
            </span>
          </div>
        ) : (
          <div className="relative flex items-start justify-between">
            <div className="absolute left-4 right-4 top-3.5 h-[2px] bg-[#ede5d9]" />
            <div
              className="absolute left-4 top-3.5 h-[2px] bg-[#0f8a5f] transition-all duration-500"
              style={{
                width: `calc(${Math.max(0, currentIdx) / (STAGE_META.length - 1)} * (100% - 2rem))`,
              }}
            />
            {STAGE_META.map((stage, idx) => {
              const Icon = stage.icon;
              const done = idx <= currentIdx;
              const active = idx === currentIdx;
              return (
                <div
                  key={stage.key}
                  className="relative z-10 flex flex-col items-center gap-1"
                >
                  <span
                    className={cn(
                      "flex h-7 w-7 items-center justify-center rounded-full border-2 transition-all duration-300",
                      done
                        ? "border-[#0f8a5f] bg-[#0f8a5f] text-white"
                        : "border-[#dfd6c8] bg-white text-[#b0a396]",
                      active && !isDelivered && "ring-4 ring-[#0f8a5f]/20"
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <span
                    className={cn(
                      "text-[10px] font-semibold",
                      done ? "text-[#1a1512]" : "text-[#9c9084]"
                    )}
                  >
                    {stage.label}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* Latest event */}
        {order.events.length > 0 && (
          <div className="mt-3 rounded-xl bg-[#faf7f2] px-3 py-2 text-[11px] text-[#5f5349]">
            <span className="font-semibold text-[#1a1512]">Latest: </span>
            {order.events[order.events.length - 1].note}
          </div>
        )}

        {/* Demo & cancel controls */}
        {!isCancelled && !isDelivered && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={handleAdvance}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1a1512] px-3 py-1.5 text-[11px] font-semibold text-white transition-all hover:bg-[#332a24] disabled:opacity-50"
            >
              <FastForward className="h-3 w-3" />
              Next Stage (Demo)
            </button>
            {order.can_cancel && (
              <button
                type="button"
                disabled={busy}
                onClick={handleCancel}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#f5c7c2] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#b42318] hover:bg-[#fef0ee] disabled:opacity-50"
              >
                Cancel Order
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
