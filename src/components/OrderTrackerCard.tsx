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

    const es = new EventSource(
      `/api/orders/${encodeURIComponent(order.id)}/stream`
    );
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
    es.onerror = () => setLiveConnected(false);

    return () => {
      es.close();
      setLiveConnected(false);
    };
  }, [order.id, order.status, onOrderUpdated]);

  const handleAdvance = async () => {
    setBusy(true);
    try {
      const res = await fetch(
        `/api/orders/${encodeURIComponent(order.id)}/advance`,
        {
          method: "POST",
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        }
      );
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
      const res = await fetch(
        `/api/orders/${encodeURIComponent(order.id)}/cancel`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ reason: "Cancelled by user" }),
        }
      );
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
    <div className="animate-slide-up mt-3 overflow-hidden rounded-2xl border border-[#e2e8f0] bg-white shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e2e8f0] bg-[#f8fafc] px-4 py-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono-code text-xs font-bold text-[#0f172a]">
              {order.id}
            </span>
            <StatusPill status={order.status} />
            {liveConnected && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#ecfdf5] px-2 py-0.5 text-[10px] font-bold text-[#047857] ring-1 ring-[#a7f3d0]">
                <Radio className="h-2.5 w-2.5 animate-pulse" />
                LIVE
              </span>
            )}
          </div>
          <div className="mt-0.5 text-[11px] text-[#64748b]">
            {order.restaurant_name} • {formatINR(order.pricing.total)}
          </div>
        </div>
        {!isCancelled && !isDelivered && (
          <div className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0f172a] ring-1 ring-[#e2e8f0]">
            <Clock className="h-3 w-3 text-[#15a0e7]" />
            {order.eta_remaining_minutes} min left
          </div>
        )}
      </div>

      <div className="px-4 py-4">
        {isCancelled ? (
          <div className="flex items-center gap-2 rounded-xl bg-[#fef2f2] p-3 text-xs font-medium text-[#b91c1c] ring-1 ring-[#fecaca]">
            <XCircle className="h-4 w-4 shrink-0" />
            <span>
              Order cancelled — {order.cancellation_reason || "refund initiated"}.
            </span>
          </div>
        ) : (
          <div className="relative flex items-start justify-between">
            <div className="absolute left-4 right-4 top-3.5 h-[2px] bg-[#e2e8f0]" />
            <div
              className="absolute left-4 top-3.5 h-[2px] bg-[#15a0e7] transition-all duration-500"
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
                        ? "border-[#15a0e7] bg-[#15a0e7] text-white"
                        : "border-[#cbd5e1] bg-white text-[#94a3b8]",
                      active && !isDelivered && "ring-4 ring-[#15a0e7]/20"
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <span
                    className={cn(
                      "text-[10px] font-semibold",
                      done ? "text-[#0f172a]" : "text-[#94a3b8]"
                    )}
                  >
                    {stage.label}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {order.events.length > 0 && (
          <div className="mt-3.5 rounded-xl bg-[#f8fafc] px-3 py-2 text-[11px] text-[#475569] ring-1 ring-[#e2e8f0]">
            <span className="font-semibold text-[#0f172a]">Latest: </span>
            {order.events[order.events.length - 1].note}
          </div>
        )}

        {!isCancelled && !isDelivered && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={handleAdvance}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0f172a] px-3 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#1e293b] disabled:opacity-50"
            >
              <FastForward className="h-3 w-3" />
              Advance Status
            </button>
            {order.can_cancel && (
              <button
                type="button"
                disabled={busy}
                onClick={handleCancel}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#fecaca] bg-white px-3 py-1.5 text-[11px] font-semibold text-[#b91c1c] hover:bg-[#fef2f2] disabled:opacity-50"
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
