import type { McpToolDefinition } from "../mcp/client-bridge";

export type LlmProviderName = "gemini" | "groq" | "openrouter" | "openai";

export interface LlmConfig {
  provider: LlmProviderName;
  apiKey: string;
  model: string;
  baseUrl?: string;
}

export interface AgentMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  tool_calls?: Array<{
    id: string;
    name: string;
    arguments: Record<string, unknown>;
    thoughtSignature?: string;
  }>;
  raw_gemini_parts?: Array<Record<string, unknown>>;
  tool_call_id?: string;
  tool_name?: string;
}

export interface LlmTurnResult {
  text: string;
  toolCalls: Array<{
    id: string;
    name: string;
    arguments: Record<string, unknown>;
    thoughtSignature?: string;
  }>;
  rawGeminiParts?: Array<Record<string, unknown>>;
  inputTokens: number;
  outputTokens: number;
  model: string;
  provider: LlmProviderName;
  fallbackUsed?: boolean;
}

export const DEFAULT_GEMINI_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3.5-flash",
] as const;

export const DEFAULT_GROQ_MODELS = [
  "openai/gpt-oss-120b",
  "qwen/qwen3.8-27b",
  "openai/gpt-oss-20b",
] as const;

export const DEFAULT_OPENROUTER_MODEL = "google/gemini-3.5-flash-lite";
export const DEFAULT_OPENAI_MODEL = "gpt-4o-mini";

const MODEL_PRICING_USD_PER_1M: Record<string, { input: number; output: number }> = {
  "gemini-3.5-flash-lite": { input: 0.3, output: 2.5 },
  "gemini-3.1-flash-lite": { input: 0.25, output: 1.5 },
  "gemini-3.5-flash": { input: 0.3, output: 2.5 },
  "openai/gpt-oss-120b": { input: 0.15, output: 0.6 },
  "openai/gpt-oss-20b": { input: 0.08, output: 0.3 },
  "qwen/qwen3.8-27b": { input: 0.2, output: 0.6 },
  "gpt-4o-mini": { input: 0.15, output: 0.6 },
  "google/gemini-3.5-flash-lite": { input: 0.3, output: 2.5 },
};

export function estimateCostUsd(
  model: string,
  inputTokens: number,
  outputTokens: number
): number {
  const pricing = MODEL_PRICING_USD_PER_1M[model] ?? { input: 0.3, output: 1.0 };
  return (
    (inputTokens / 1_000_000) * pricing.input +
    (outputTokens / 1_000_000) * pricing.output
  );
}

/**
 * Multi-tier resilience chain across separate quota & traffic pools:
 * 1. Gemini: gemini-3.5-flash-lite -> gemini-3.1-flash-lite -> gemini-3.5-flash
 * 2. Groq:   openai/gpt-oss-120b -> qwen/qwen3.8-27b -> openai/gpt-oss-20b
 * 3. Optional OpenRouter / OpenAI
 */
export function resolveLlmChain(preferred?: LlmProviderName): LlmConfig[] {
  const explicit =
    preferred ||
    (process.env.LLM_PROVIDER?.trim().toLowerCase() as LlmProviderName | undefined);

  const geminiKey =
    process.env.GEMINI_API_KEY?.trim() ||
    process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim();
  const groqKey = process.env.GROQ_API_KEY?.trim();
  const openRouterKey = process.env.OPENROUTER_API_KEY?.trim();
  const openAiKey = process.env.OPENAI_API_KEY?.trim();

  const geminiConfigs: LlmConfig[] = [];
  if (geminiKey) {
    const customGemini = process.env.GEMINI_MODEL?.trim();
    const list = customGemini
      ? [customGemini, ...DEFAULT_GEMINI_MODELS.filter((m) => m !== customGemini)]
      : [...DEFAULT_GEMINI_MODELS];
    for (const model of list) {
      geminiConfigs.push({ provider: "gemini", apiKey: geminiKey, model });
    }
  }

  const groqConfigs: LlmConfig[] = [];
  if (groqKey) {
    const customGroq = process.env.GROQ_MODEL?.trim();
    const list = customGroq
      ? [customGroq, ...DEFAULT_GROQ_MODELS.filter((m) => m !== customGroq)]
      : [...DEFAULT_GROQ_MODELS];
    for (const model of list) {
      groqConfigs.push({
        provider: "groq",
        apiKey: groqKey,
        model,
        baseUrl: "https://api.groq.com/openai/v1",
      });
    }
  }

  const openRouterConfigs: LlmConfig[] = openRouterKey
    ? [
        {
          provider: "openrouter",
          apiKey: openRouterKey,
          model: process.env.OPENROUTER_MODEL?.trim() || DEFAULT_OPENROUTER_MODEL,
          baseUrl: "https://openrouter.ai/api/v1",
        },
      ]
    : [];

  const openAiConfigs: LlmConfig[] = openAiKey
    ? [
        {
          provider: "openai",
          apiKey: openAiKey,
          model: process.env.OPENAI_MODEL?.trim() || DEFAULT_OPENAI_MODEL,
          baseUrl: "https://api.openai.com/v1",
        },
      ]
    : [];

  const buckets: Record<LlmProviderName, LlmConfig[]> = {
    gemini: geminiConfigs,
    groq: groqConfigs,
    openrouter: openRouterConfigs,
    openai: openAiConfigs,
  };

  const defaultOrder: LlmProviderName[] = [
    "gemini",
    "groq",
    "openrouter",
    "openai",
  ];
  const ordered = explicit
    ? [explicit, ...defaultOrder.filter((p) => p !== explicit)]
    : defaultOrder;

  return ordered.flatMap((p) => buckets[p]);
}

export function resolveLlmConfig(
  preferred?: LlmProviderName
): LlmConfig | null {
  return resolveLlmChain(preferred)[0] ?? null;
}

function sanitizeSchemaForGemini(schema: unknown): Record<string, unknown> {
  if (!schema || typeof schema !== "object") return { type: "object" };
  const input = schema as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  const allowedKeys = [
    "type",
    "description",
    "enum",
    "properties",
    "required",
    "items",
    "nullable",
  ];
  for (const key of allowedKeys) {
    if (!(key in input)) continue;
    if (key === "properties" && input.properties && typeof input.properties === "object") {
      const props: Record<string, unknown> = {};
      for (const [pk, pv] of Object.entries(input.properties as Record<string, unknown>)) {
        props[pk] = sanitizeSchemaForGemini(pv);
      }
      out.properties = props;
    } else if (key === "items") {
      out.items = sanitizeSchemaForGemini(input.items);
    } else if (key === "type" && typeof input.type === "string") {
      out.type = input.type.toUpperCase();
    } else {
      out[key] = input[key];
    }
  }
  if (!out.type && out.properties) out.type = "OBJECT";
  return out;
}

function cleanApiErrorMessage(rawText: string, status: number, label: string): string {
  try {
    const parsed = JSON.parse(rawText) as { error?: { message?: string } };
    if (parsed?.error?.message) {
      return `${label} (${status}): ${parsed.error.message.slice(0, 180)}`;
    }
  } catch {
    // Plain text fallback
  }
  return `${label} (${status}): ${rawText.slice(0, 180)}`;
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = 20000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function callGemini(
  config: LlmConfig,
  messages: AgentMessage[],
  tools: McpToolDefinition[]
): Promise<LlmTurnResult> {
  const systemText = messages
    .filter((m) => m.role === "system")
    .map((m) => m.content)
    .join("\n\n");

  const contents: Array<Record<string, unknown>> = [];
  for (const msg of messages) {
    if (msg.role === "system") continue;
    if (msg.role === "user") {
      contents.push({
        role: "user",
        parts: [{ text: msg.content }],
      });
    } else if (msg.role === "assistant") {
      if (msg.raw_gemini_parts && msg.raw_gemini_parts.length > 0) {
        contents.push({ role: "model", parts: msg.raw_gemini_parts });
      } else {
        const parts: Array<Record<string, unknown>> = [];
        if (msg.content) parts.push({ text: msg.content });
        for (const tc of msg.tool_calls ?? []) {
          const fcPart: Record<string, unknown> = {
            functionCall: { name: tc.name, args: tc.arguments },
          };
          if (tc.thoughtSignature) fcPart.thoughtSignature = tc.thoughtSignature;
          parts.push(fcPart);
        }
        contents.push({ role: "model", parts });
      }
    } else if (msg.role === "tool") {
      let responseObj: Record<string, unknown>;
      try {
        responseObj = JSON.parse(msg.content) as Record<string, unknown>;
      } catch {
        responseObj = { result: msg.content };
      }
      const part = {
        functionResponse: {
          name: msg.tool_name || "tool",
          response: responseObj,
        },
      };
      const prev = contents[contents.length - 1];
      if (
        prev &&
        prev.role === "user" &&
        Array.isArray(prev.parts) &&
        prev.parts.some((p) => "functionResponse" in (p as Record<string, unknown>))
      ) {
        (prev.parts as Array<Record<string, unknown>>).push(part);
      } else {
        contents.push({ role: "user", parts: [part] });
      }
    }
  }

  const body: Record<string, unknown> = {
    system_instruction: { parts: [{ text: systemText }] },
    contents,
    generationConfig: {
      temperature: 0.2,
    },
  };

  if (tools.length > 0) {
    body.tools = [
      {
        function_declarations: tools.map((t) => ({
          name: t.name,
          description: t.description,
          parameters: sanitizeSchemaForGemini(t.inputSchema),
        })),
      },
    ];
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    config.model
  )}:generateContent?key=${encodeURIComponent(config.apiKey)}`;

  const res = await fetchWithTimeout(
    url,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
    22000
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(
      cleanApiErrorMessage(errText, res.status, `Gemini/${config.model}`)
    );
  }

  const json = (await res.json()) as {
    candidates?: Array<{
      content?: {
        parts?: Array<{
          text?: string;
          thought?: boolean;
          thoughtSignature?: string;
          functionCall?: { name: string; args?: Record<string, unknown> };
        }>;
      };
    }>;
    usageMetadata?: {
      promptTokenCount?: number;
      candidatesTokenCount?: number;
    };
  };

  const parts = json.candidates?.[0]?.content?.parts ?? [];
  const textParts: string[] = [];
  const toolCalls: LlmTurnResult["toolCalls"] = [];

  parts.forEach((p, idx) => {
    if (p.text && !p.thought) textParts.push(p.text);
    if (p.functionCall?.name) {
      toolCalls.push({
        id: `gem_tc_${Date.now()}_${idx}`,
        name: p.functionCall.name,
        arguments: p.functionCall.args ?? {},
        thoughtSignature: p.thoughtSignature,
      });
    }
  });

  return {
    text: textParts.join("\n").trim(),
    toolCalls,
    rawGeminiParts: parts as Array<Record<string, unknown>>,
    inputTokens: json.usageMetadata?.promptTokenCount ?? 0,
    outputTokens: json.usageMetadata?.candidatesTokenCount ?? 0,
    model: config.model,
    provider: "gemini",
  };
}

async function callOpenAiCompatible(
  config: LlmConfig,
  messages: AgentMessage[],
  tools: McpToolDefinition[]
): Promise<LlmTurnResult> {
  const formattedMessages = messages.map((m) => {
    if (m.role === "assistant" && m.tool_calls && m.tool_calls.length > 0) {
      return {
        role: "assistant",
        content: m.content || null,
        tool_calls: m.tool_calls.map((tc) => ({
          id: tc.id,
          type: "function",
          function: {
            name: tc.name,
            arguments: JSON.stringify(tc.arguments),
          },
        })),
      };
    }
    if (m.role === "tool") {
      return {
        role: "tool",
        tool_call_id: m.tool_call_id || "call_0",
        content: m.content,
      };
    }
    return {
      role: m.role,
      content: m.content,
    };
  });

  const body: Record<string, unknown> = {
    model: config.model,
    messages: formattedMessages,
    temperature: 0.2,
  };

  if (tools.length > 0) {
    body.tools = tools.map((t) => ({
      type: "function",
      function: {
        name: t.name,
        description: t.description,
        parameters: t.inputSchema,
      },
    }));
    body.tool_choice = "auto";
  }

  const res = await fetchWithTimeout(
    `${config.baseUrl}/chat/completions`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify(body),
    },
    22000
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(
      cleanApiErrorMessage(errText, res.status, `${config.provider}/${config.model}`)
    );
  }

  const json = (await res.json()) as {
    choices?: Array<{
      message?: {
        content?: string | null;
        tool_calls?: Array<{
          id: string;
          function?: { name?: string; arguments?: string };
        }>;
      };
    }>;
    usage?: { prompt_tokens?: number; completion_tokens?: number };
  };

  const msg = json.choices?.[0]?.message;
  const toolCalls: LlmTurnResult["toolCalls"] = [];
  for (const tc of msg?.tool_calls ?? []) {
    if (!tc.function?.name) continue;
    let parsedArgs: Record<string, unknown> = {};
    if (tc.function.arguments) {
      try {
        parsedArgs = JSON.parse(tc.function.arguments) as Record<string, unknown>;
      } catch {
        parsedArgs = {};
      }
    }
    toolCalls.push({
      id: tc.id || `tc_${Date.now()}`,
      name: tc.function.name,
      arguments: parsedArgs,
    });
  }

  return {
    text: (msg?.content ?? "").trim(),
    toolCalls,
    inputTokens: json.usage?.prompt_tokens ?? 0,
    outputTokens: json.usage?.completion_tokens ?? 0,
    model: config.model,
    provider: config.provider,
  };
}

export async function invokeLlmWithTools(
  config: LlmConfig,
  messages: AgentMessage[],
  tools: McpToolDefinition[]
): Promise<LlmTurnResult> {
  if (config.provider === "gemini") {
    return callGemini(config, messages, tools);
  }
  return callOpenAiCompatible(config, messages, tools);
}

const modelCooldownUntil = new Map<string, number>();

/**
 * Resilient multi-model failover with a 30s circuit breaker on 429/503/timeouts:
 * Tries Gemini models first (gemini-3.5-flash-lite -> gemini-3.1-flash-lite -> gemini-3.5-flash),
 * then Groq models (openai/gpt-oss-120b -> qwen/qwen3.8-27b -> openai/gpt-oss-20b).
 */
export async function invokeLlmWithFailover(
  chain: LlmConfig[],
  messages: AgentMessage[],
  tools: McpToolDefinition[]
): Promise<LlmTurnResult> {
  const now = Date.now();
  // Prefer models not in cooldown; fall back to full chain if all are cooling down
  const healthy = chain.filter(
    (c) => (modelCooldownUntil.get(`${c.provider}:${c.model}`) ?? 0) <= now
  );
  const candidates = healthy.length > 0 ? healthy : chain;
  const errors: string[] = [];

  for (let i = 0; i < candidates.length; i++) {
    const cfg = candidates[i];
    const key = `${cfg.provider}:${cfg.model}`;
    try {
      const safeMessages =
        cfg.provider === "gemini"
          ? messages
          : messages.map((m) => ({
              ...m,
              raw_gemini_parts: undefined,
            }));
      const result = await invokeLlmWithTools(cfg, safeMessages, tools);
      modelCooldownUntil.delete(key);
      return { ...result, fallbackUsed: cfg !== chain[0] };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(msg);
      if (/\b(429|503|404)\b|abort|timeout/i.test(msg)) {
        modelCooldownUntil.set(key, Date.now() + 30_000);
      }
      console.warn(`[LLM Failover] ${cfg.provider}/${cfg.model} failed: ${msg}`);
      if (i + 1 < candidates.length) {
        await new Promise((r) => setTimeout(r, 200));
      }
    }
  }
  throw new Error(
    "All configured AI models are temporarily busy right now. Please try again in a few seconds — your cart and guardrails are still safe."
  );
}
