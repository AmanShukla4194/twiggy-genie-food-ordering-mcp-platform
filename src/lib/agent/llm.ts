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
  }>;
  tool_call_id?: string;
  tool_name?: string;
}

export interface LlmTurnResult {
  text: string;
  toolCalls: Array<{
    id: string;
    name: string;
    arguments: Record<string, unknown>;
  }>;
  inputTokens: number;
  outputTokens: number;
  model: string;
  provider: LlmProviderName;
}

// Approximate published USD per 1M tokens for honest eval cost estimation
const MODEL_PRICING_USD_PER_1M: Record<string, { input: number; output: number }> = {
  "gemini-2.5-flash": { input: 0.3, output: 2.5 },
  "gemini-2.0-flash": { input: 0.1, output: 0.4 },
  "llama-3.3-70b-versatile": { input: 0.59, output: 0.79 },
  "llama-3.1-8b-instant": { input: 0.05, output: 0.08 },
  "gpt-4o-mini": { input: 0.15, output: 0.6 },
  "google/gemini-2.5-flash": { input: 0.3, output: 2.5 },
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

export function resolveLlmConfig(
  preferred?: LlmProviderName
): LlmConfig | null {
  const explicit =
    preferred ||
    (process.env.LLM_PROVIDER?.trim().toLowerCase() as LlmProviderName | undefined);

  const geminiKey =
    process.env.GEMINI_API_KEY?.trim() ||
    process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim();
  const groqKey = process.env.GROQ_API_KEY?.trim();
  const openRouterKey = process.env.OPENROUTER_API_KEY?.trim();
  const openAiKey = process.env.OPENAI_API_KEY?.trim();

  const configs: Record<LlmProviderName, LlmConfig | null> = {
    gemini: geminiKey
      ? {
          provider: "gemini",
          apiKey: geminiKey,
          model: process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash",
        }
      : null,
    groq: groqKey
      ? {
          provider: "groq",
          apiKey: groqKey,
          model: process.env.GROQ_MODEL?.trim() || "llama-3.3-70b-versatile",
          baseUrl: "https://api.groq.com/openai/v1",
        }
      : null,
    openrouter: openRouterKey
      ? {
          provider: "openrouter",
          apiKey: openRouterKey,
          model: process.env.OPENROUTER_MODEL?.trim() || "google/gemini-2.5-flash",
          baseUrl: "https://openrouter.ai/api/v1",
        }
      : null,
    openai: openAiKey
      ? {
          provider: "openai",
          apiKey: openAiKey,
          model: process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini",
          baseUrl: "https://api.openai.com/v1",
        }
      : null,
  };

  if (explicit && configs[explicit]) return configs[explicit];
  return configs.gemini || configs.groq || configs.openrouter || configs.openai;
}

/**
 * Strips JSON Schema keywords Gemini v1beta functionDeclarations rejects.
 */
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
      const parts: Array<Record<string, unknown>> = [];
      if (msg.content) parts.push({ text: msg.content });
      for (const tc of msg.tool_calls ?? []) {
        parts.push({
          functionCall: {
            name: tc.name,
            args: tc.arguments,
          },
        });
      }
      contents.push({ role: "model", parts });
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

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API error (${res.status}): ${errText.slice(0, 400)}`);
  }

  const json = (await res.json()) as {
    candidates?: Array<{
      content?: {
        parts?: Array<{
          text?: string;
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
    if (p.text) textParts.push(p.text);
    if (p.functionCall?.name) {
      toolCalls.push({
        id: `gem_tc_${Date.now()}_${idx}`,
        name: p.functionCall.name,
        arguments: p.functionCall.args ?? {},
      });
    }
  });

  return {
    text: textParts.join("\n").trim(),
    toolCalls,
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

  const res = await fetch(`${config.baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(
      `${config.provider} API error (${res.status}): ${errText.slice(0, 400)}`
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
