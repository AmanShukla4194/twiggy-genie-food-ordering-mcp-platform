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
      : "https://your-twiggy-genie.vercel.app";
  const mcpUrl = `${origin}/mcp`;

  const [diet, setDiet] = useState("veg");
  const [city, setCity] = useState("Bengaluru");
  const [budget, setBudget] = useState(500);
  const [allergens, setAllergens] = useState<string[]>(["peanut"]);
  const [generatedToken, setGeneratedToken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const activeToken = generatedToken || userToken || "<YOUR_BEARER_TOKEN>";

  const copy = (key: string, text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const mintEvalToken = async () => {
    setBusy(true);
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
    <div className="space-y-4">
      {/* Header banner */}
      <div className="card-warm rounded-3xl bg-gradient-to-br from-[#1a1512] to-[#2e241d] p-6 text-white">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-[#ffb395]">
              <Plug className="h-3.5 w-3.5" />
              Streamable HTTP • Remote MCP Server
            </div>
            <h2 className="font-display mt-3 text-xl font-bold">
              Connect Claude Desktop, Cursor, or MCP Inspector
            </h2>
            <p className="mt-1 max-w-2xl text-xs text-[#d6cabd]">
              Every tool executes through the official MCP SDK with strict Zod
              input/output schemas, per-user bearer-token isolation, and
              zero-LLM-cost reliability.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-2xl bg-white/10 px-4 py-2.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#37c993] shadow-[0_0_8px_#37c993]" />
            <code className="font-mono-code text-xs font-semibold">{mcpUrl}</code>
            <button
              type="button"
              onClick={() => copy("url", mcpUrl)}
              className="rounded-lg p-1.5 text-[#d6cabd] hover:bg-white/10 hover:text-white"
            >
              {copiedKey === "url" ? (
                <Check className="h-3.5 w-3.5 text-[#37c993]" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Eval Token Generator + Config Snippets */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card-warm rounded-2xl p-5">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-[#ff5a1f]" />
            <h3 className="font-display text-sm font-bold">
              Eval Token Generator (POST /api/eval/token)
            </h3>
          </div>
          <p className="mt-1 text-[11px] text-[#6b5f55]">
            Creates a fresh isolated user with these exact guardrails and returns
            a bearer token ready for automated MCP tests.
          </p>

          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <div>
              <label className="text-[10px] font-bold uppercase text-[#6b5f55]">
                City
              </label>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#e4dacb] bg-[#faf7f2] px-2.5 py-2 text-xs"
              >
                {CITIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase text-[#6b5f55]">
                Budget (₹)
              </label>
              <input
                type="number"
                value={budget}
                onChange={(e) => setBudget(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-[#e4dacb] bg-[#faf7f2] px-2.5 py-2 text-xs"
              />
            </div>
          </div>

          <div className="mt-2.5">
            <label className="text-[10px] font-bold uppercase text-[#6b5f55]">
              Diet
            </label>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {DIETS.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDiet(d)}
                  className={cn(
                    "rounded-full px-3 py-1 text-[11px] font-semibold capitalize",
                    diet === d
                      ? "bg-[#0f8a5f] text-white"
                      : "bg-[#f3eee6] text-[#5f5349]"
                  )}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-2.5">
            <label className="text-[10px] font-bold uppercase text-[#6b5f55]">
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
                    "rounded-full px-2.5 py-1 text-[10px] font-semibold capitalize",
                    allergens.includes(a)
                      ? "bg-[#d92d20] text-white"
                      : "bg-[#f3eee6] text-[#5f5349]"
                  )}
                >
                  {a.replace("_", " ")}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={mintEvalToken}
            className="mt-4 w-full rounded-xl bg-[#ff5a1f] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#e0430c] disabled:opacity-50"
          >
            {busy ? "Creating fresh eval user..." : "Generate Test Bearer Token"}
          </button>

          {generatedToken && (
            <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-[#e8f6f0] p-2.5">
              <code className="font-mono-code truncate text-[11px] font-semibold text-[#0a6b49]">
                {generatedToken}
              </code>
              <button
                type="button"
                onClick={() => copy("tok", generatedToken)}
                className="shrink-0 rounded-lg bg-white px-2 py-1 text-[10px] font-bold text-[#0a6b49] ring-1 ring-[#b9e6d3]"
              >
                {copiedKey === "tok" ? "Copied!" : "Copy"}
              </button>
            </div>
          )}
        </div>

        <div className="card-warm space-y-3 rounded-2xl p-5">
          <div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-display text-xs font-bold">
                <Terminal className="h-3.5 w-3.5 text-[#ff5a1f]" />
                Cursor / MCP Client JSON
              </span>
              <button
                type="button"
                onClick={() => copy("cursor", cursorSnippet)}
                className="text-[11px] font-semibold text-[#ff5a1f]"
              >
                {copiedKey === "cursor" ? "Copied!" : "Copy"}
              </button>
            </div>
            <pre className="font-mono-code mt-1.5 overflow-x-auto rounded-xl bg-[#1a1512] p-3 text-[11px] text-[#f5efe6]">
              {cursorSnippet}
            </pre>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <span className="font-display text-xs font-bold">
                cURL Quick Test (tools/list)
              </span>
              <button
                type="button"
                onClick={() => copy("curl", curlSnippet)}
                className="text-[11px] font-semibold text-[#ff5a1f]"
              >
                {copiedKey === "curl" ? "Copied!" : "Copy"}
              </button>
            </div>
            <pre className="font-mono-code mt-1.5 overflow-x-auto rounded-xl bg-[#1a1512] p-3 text-[10px] text-[#a7f3d0]">
              {curlSnippet}
            </pre>
          </div>
        </div>
      </div>

      {/* Tool Catalog */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {MCP_TOOL_CATALOG.map((tool) => (
          <div key={tool.name} className="card-warm rounded-2xl p-4">
            <div className="font-mono-code text-xs font-bold text-[#ff5a1f]">
              {tool.name}
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-[#5f5349]">
              {tool.summary}
            </p>
            <ul className="mt-2.5 space-y-1 border-t border-[#efe8dd] pt-2">
              {tool.guardrails.map((g) => (
                <li
                  key={g}
                  className="flex items-start gap-1 text-[10px] text-[#0a6b49]"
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
