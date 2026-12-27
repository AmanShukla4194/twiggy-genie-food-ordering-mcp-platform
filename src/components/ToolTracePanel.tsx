"use client";

import { useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Loader2,
  ShieldAlert,
  Wrench,
} from "lucide-react";
import type { ToolTraceEvent } from "@/lib/constants";
import { cn } from "@/lib/utils";

export function ToolTracePanel({
  traces,
  defaultExpanded = false,
}: {
  traces: ToolTraceEvent[];
  defaultExpanded?: boolean;
}) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const [openId, setOpenId] = useState<string | null>(null);

  if (!traces || traces.length === 0) return null;

  const hasGuardrail = traces.some((t) => Boolean(t.guardrail_triggered));
  const hasRunning = traces.some((t) => t.status === "running");

  return (
    <div className="mb-3 rounded-xl border border-[#e2e8f0] bg-[#f8fafc] text-xs">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left transition-colors hover:bg-[#f1f5f9]"
      >
        <div className="flex flex-wrap items-center gap-1.5">
          {hasRunning ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#15a0e7]" />
          ) : (
            <Wrench className="h-3.5 w-3.5 text-[#64748b]" />
          )}
          <span className="font-semibold text-[#0f172a]">
            {traces.length} MCP tool call{traces.length === 1 ? "" : "s"}
          </span>
          {hasGuardrail && (
            <span className="inline-flex items-center gap-1 rounded-md bg-[#fef2f2] px-1.5 py-0.5 text-[10px] font-bold text-[#b91c1c] ring-1 ring-[#fecaca]">
              <ShieldAlert className="h-2.5 w-2.5" />
              Guardrail active
            </span>
          )}
        </div>
        <span className="text-[#64748b]">
          {expanded ? (
            <ChevronDown className="h-3.5 w-3.5" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5" />
          )}
        </span>
      </button>

      {expanded && (
        <div className="divide-y divide-[#e2e8f0] border-t border-[#e2e8f0]">
          {traces.map((t) => {
            const isOpen = openId === t.id;
            return (
              <div key={t.id} className="px-3 py-2">
                <button
                  type="button"
                  onClick={() => setOpenId(isOpen ? null : t.id)}
                  className="flex w-full items-start justify-between gap-2 text-left"
                >
                  <div className="flex min-w-0 items-start gap-2">
                    {t.status === "running" ? (
                      <Loader2 className="mt-0.5 h-3.5 w-3.5 shrink-0 animate-spin text-[#15a0e7]" />
                    ) : t.status === "blocked" || t.status === "error" ? (
                      <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#dc2626]" />
                    ) : (
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#059669]" />
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono-code font-semibold text-[#0f172a]">
                          {t.tool}
                        </span>
                        {t.guardrail_triggered && (
                          <span className="rounded bg-[#fef2f2] px-1.5 py-0.5 font-mono-code text-[9px] font-bold text-[#b91c1c]">
                            {t.guardrail_triggered}
                          </span>
                        )}
                      </div>
                      {t.summary && (
                        <p className="mt-0.5 truncate text-[11px] text-[#475569]">
                          {t.summary}
                        </p>
                      )}
                    </div>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 font-mono-code text-[10px]",
                      t.duration_ms ? "text-[#64748b]" : "text-transparent"
                    )}
                  >
                    {t.duration_ms ? `${t.duration_ms}ms` : "0ms"}
                  </span>
                </button>

                {isOpen && (
                  <div className="mt-2 space-y-1.5 pl-5">
                    <div>
                      <div className="mb-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#64748b]">
                        Input
                      </div>
                      <pre className="font-mono-code max-h-36 overflow-auto rounded-lg bg-[#0f172a] p-2.5 text-[10px] text-[#e2e8f0]">
                        {JSON.stringify(t.args, null, 2)}
                      </pre>
                    </div>
                    {t.result !== undefined && (
                      <div>
                        <div className="mb-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#64748b]">
                          Output
                        </div>
                        <pre className="font-mono-code max-h-48 overflow-auto rounded-lg bg-[#0f172a] p-2.5 text-[10px] text-[#7dd3fc]">
                          {JSON.stringify(t.result, null, 2).slice(0, 2600)}
                        </pre>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
