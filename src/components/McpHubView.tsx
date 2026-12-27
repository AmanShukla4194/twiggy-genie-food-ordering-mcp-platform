"use client";

import { useState } from "react";
import {
  Check,
  Copy,
  KeyRound,
  Plug,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import { ALLERGENS, CITIES, DIETS } from "@/lib/constants";
import { MCP_TOOL_CATALOG } from "@/lib/mcp/catalog";
import { cn } from "@/lib/utils";

export function McpHubView({ userToken }: { userToken?: string | null }) {
  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://aman-shukla-twiggy-genie-food-ordering-mcp-plat.vercel.app";
  const mcpUrl = `${origin}/mcp`;

  const [diet, setDiet] = useState("veg");
  const [city, setCity] = useState("Bengaluru");
  const [budget, setBudget] = useState(500);
  const [allergens, setAllergens] = useState<string[]>(["peanut"]);
  const [generatedToken, setGeneratedToken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [pingResult, setPingResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const activeToken = generatedToken || userToken || "<YOUR_BEARER_TOKEN>";

  const copy = (key: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const mintEvalToken = async () => {
    setBusy(true);
    setPingResult(null);
    try {
      const res = await fetch("/api/eval/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ diet, allergens, city, budget }),
      });
      if (res.ok) {
        const json = await res.json();
        setGeneratedToken(json.token);
      }
    } finally {
      setBusy(false);
    }
  };

  const testMcpLive = async () => {
    if (!generatedToken && !userToken) {
      setPingResult({
        ok: false,
        message: "Generate a token (or sign in) first to ping /mcp.",
      });
      return;
    }
    setBusy(true);
    setPingResult(null);
    try {
      const tok = generatedToken || userToken!;
      const res = await fetch("/mcp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json, text/event-stream",
          Authorization: `Bearer ${tok}`,
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "tools/list",
          params: {},
        }),
      });
      const json = await res.json();
      const count = json?.result?.tools?.length ?? 0;
      if (res.ok && count === 8) {
        setPingResult({
          ok: true,
          message: `MCP online — ${count}/8 tools responded on /mcp (HTTP ${res.status}).`,
        });
      } else {
        setPingResult({
          ok: false,
          message: `Unexpected MCP response (HTTP ${res.status}).`,
        });
      }
    } catch {
      setPingResult({ ok: false, message: "Network error reaching /mcp." });
    } finally {
      setBusy(false);
    }
  };

  const cursorSnippet = JSON.stringify(
    {
      mcpServers: {
        "twiggy-genie": {
          url: mcpUrl,
          headers: { Authorization: `Bearer ${activeToken}` },
        },
      },
    },
    null,
    2
  );

  const curlSnippet = `curl -sS -X POST "${mcpUrl}" \\
  -H "Authorization: Bearer ${activeToken}" \\
  -H "Content-Type: application/json" \\
  -H "Accept: application/json, text/event-stream" \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'`;

  return (
    <div className="space-y-4 pb-6">
      {/* Dark slate technical banner inspired by teknikoz.com */}
      <div className="tg-dark-panel rounded-2xl p-6 text-white">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-[#59c2ed] ring-1 ring-white/15">
              <Plug className="h-3.5 w-3.5" />
              Streamable HTTP • Remote MCP Server
            </div>
            <h2 className="font-display mt-3 text-xl font-bold sm:text-2xl">
              Connect Claude, Cursor, or MCP Inspector
            </h2>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#94a3b8]">
              Authenticated per user with SHA-256 hashed bearer tokens and
              strict Zod input/output schemas. Works 24/7 with zero LLM credit
              consumption.
            </p>
          </div>
          <div className="flex max-w-full items-center gap-2 rounded-xl bg-white/10 px-3.5 py-2.5 ring-1 ring-white/15">
            <span className="h-2 w-2 shrink-0 rounded-full bg-[#10b981] shadow-[0_0_8px_#10b981]" />
            <code className="font-mono-code truncate text-[11px] font-semibold sm:text-xs">
              {mcpUrl}
            </code>
            <button
              type="button"
              onClick={() => copy("url", mcpUrl)}
              className="shrink-0 rounded-lg p-1.5 text-[#cbd5e1] hover:bg-white/10 hover:text-white"
            >
              {copiedKey === "url" ? (
                <Check className="h-3.5 w-3.5 text-[#34d399]" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card-clean rounded-2xl p-5">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[#15a0e7]" />
            <h3 className="font-display text-sm font-bold text-[#0f172a]">
              Access Token Generator
            </h3>
          </div>
          <p className="mt-1 text-[11px] text-[#64748b]">
            Creates an isolated user via{" "}
            <code className="font-mono-code">POST /api/eval/token</code> with
            these exact guardrails.
          </p>

          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <div>
              <label className="text-[10px] font-bold uppercase text-[#64748b]">
                City
              </label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#cbd5e1] bg-white px-2.5 py-2 text-xs"
              >
                {CITIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase text-[#64748b]">
                Budget (₹)
              </label>
              <input
                type="number"
                value={budget}
                onChange={(e) => setBudget(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-[#cbd5e1] bg-white px-2.5 py-2 text-xs"
              />
            </div>
          </div>

          <div className="mt-3">
            <label className="text-[10px] font-bold uppercase text-[#64748b]">
              Diet
            </label>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {DIETS.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDiet(d)}
                  className={cn(
                    "rounded-lg px-3 py-1 text-[11px] font-semibold capitalize",
                    diet === d
                      ? "bg-[#0f172a] text-white"
                      : "bg-[#f1f5f9] text-[#475569]"
                  )}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3">
            <label className="text-[10px] font-bold uppercase text-[#64748b]">
              Allergens
            </label>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {ALLERGENS.map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() =>
                    setAllergens((prev) =>
                      prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]
                    )
                  }
                  className={cn(
                    "rounded-lg px-2.5 py-1 text-[10px] font-semibold capitalize",
                    allergens.includes(a)
                      ? "bg-[#dc2626] text-white"
                      : "bg-[#f1f5f9] text-[#475569]"
                  )}
                >
                  {a.replace("_", " ")}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={mintEvalToken}
              className="flex-1 rounded-xl bg-[#15a0e7] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#0e86c7] disabled:opacity-50"
            >
              {busy ? "Working..." : "Generate Bearer Token"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={testMcpLive}
              className="rounded-xl border border-[#cbd5e1] bg-white px-4 py-2.5 text-xs font-bold text-[#0f172a] hover:bg-[#f1f5f9] disabled:opacity-50"
            >
              Test /mcp Live
            </button>
          </div>

          {pingResult && (
            <div
              className={cn(
                "mt-3 rounded-xl px-3 py-2 text-xs font-semibold",
                pingResult.ok
                  ? "bg-[#ecfdf5] text-[#047857] ring-1 ring-[#a7f3d0]"
                  : "bg-[#fef2f2] text-[#b91c1c] ring-1 ring-[#fecaca]"
              )}
            >
              {pingResult.message}
            </div>
          )}

          {generatedToken && (
            <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-[#eff8fe] p-2.5 ring-1 ring-[#bae6fd]">
              <code className="font-mono-code truncate text-[11px] font-semibold text-[#0b6fa6]">
                {generatedToken}
              </code>
              <button
                type="button"
                onClick={() => copy("tok", generatedToken)}
                className="shrink-0 rounded-lg bg-white px-2 py-1 text-[10px] font-bold text-[#0b6fa6] ring-1 ring-[#bae6fd]"
              >
                {copiedKey === "tok" ? "Copied" : "Copy"}
              </button>
            </div>
          )}
        </div>

        <div className="card-clean space-y-3 rounded-2xl p-5">
          <div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-display text-xs font-bold text-[#0f172a]">
                <Terminal className="h-3.5 w-3.5 text-[#15a0e7]" />
                Cursor / MCP Client JSON
              </span>
              <button
                type="button"
                onClick={() => copy("cursor", cursorSnippet)}
                className="text-[11px] font-semibold text-[#15a0e7]"
              >
                {copiedKey === "cursor" ? "Copied" : "Copy"}
              </button>
            </div>
            <pre className="font-mono-code mt-1.5 overflow-x-auto rounded-xl bg-[#0f172a] p-3 text-[11px] text-[#e2e8f0]">
              {cursorSnippet}
            </pre>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <span className="font-display text-xs font-bold text-[#0f172a]">
                cURL Quick Check (tools/list)
              </span>
              <button
                type="button"
                onClick={() => copy("curl", curlSnippet)}
                className="text-[11px] font-semibold text-[#15a0e7]"
              >
                {copiedKey === "curl" ? "Copied" : "Copy"}
              </button>
            </div>
            <pre className="font-mono-code mt-1.5 overflow-x-auto rounded-xl bg-[#0f172a] p-3 text-[10px] text-[#7dd3fc]">
              {curlSnippet}
            </pre>
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {MCP_TOOL_CATALOG.map((tool) => (
          <div key={tool.name} className="card-clean rounded-2xl p-4">
            <div className="font-mono-code text-xs font-bold text-[#0b6fa6]">
              {tool.name}
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-[#475569]">
              {tool.summary}
            </p>
            <ul className="mt-2.5 space-y-1 border-t border-[#e2e8f0] pt-2">
              {tool.guardrails.map((g) => (
                <li
                  key={g}
                  className="flex items-start gap-1 text-[10px] text-[#047857]"
                >
                  <ShieldCheck className="mt-0.5 h-3 w-3 shrink-0" />
                  <span>{g}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
