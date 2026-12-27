import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import type { UserProfile } from "../constants";
import { createTwiggyMcpServer } from "./server";

export interface McpToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

export interface McpSessionBridge {
  tools: McpToolDefinition[];
  callTool: (
    name: string,
    args: Record<string, unknown>
  ) => Promise<{
    isError: boolean;
    data: Record<string, unknown>;
    rawText: string;
  }>;
  close: () => Promise<void>;
}

/**
 * Connects an official MCP Client directly to the Twiggy McpServer over
 * InMemoryTransport so the Genie agent and Evals exercise the exact same
 * JSON-RPC tool schemas, Zod validation, auth scoping, and server guardrails
 * as external clients (Claude Desktop / Cursor / MCP Inspector) hitting /mcp.
 */
export async function openMcpSessionForUser(
  user: UserProfile
): Promise<McpSessionBridge> {
  const server = createTwiggyMcpServer(user);
  const client = new Client(
    { name: "twiggy-genie-agent", version: "1.0.0" },
    { capabilities: {} }
  );

  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await server.connect(serverTransport);
  await client.connect(clientTransport);

  const listed = await client.listTools();
  const tools: McpToolDefinition[] = listed.tools.map((t) => ({
    name: t.name,
    description: t.description || t.name,
    inputSchema: (t.inputSchema as Record<string, unknown>) || {
      type: "object",
      properties: {},
    },
  }));

  async function callTool(name: string, args: Record<string, unknown>) {
    const res = await client.callTool({
      name,
      arguments: args,
    });
    const textContent = Array.isArray(res.content)
      ? res.content
          .filter(
            (c): c is { type: "text"; text: string } =>
              typeof c === "object" &&
              c !== null &&
              "type" in c &&
              c.type === "text" &&
              "text" in c
          )
          .map((c) => c.text)
          .join("\n")
      : "";

    let data: Record<string, unknown> = {};
    if (res.structuredContent && typeof res.structuredContent === "object") {
      data = res.structuredContent as Record<string, unknown>;
    } else if (textContent) {
      try {
        data = JSON.parse(textContent) as Record<string, unknown>;
      } catch {
        data = { text: textContent };
      }
    }

    return {
      isError: Boolean(res.isError),
      data,
      rawText: textContent || JSON.stringify(data),
    };
  }

  async function close() {
    await Promise.allSettled([client.close(), server.close()]);
  }

  return { tools, callTool, close };
}
