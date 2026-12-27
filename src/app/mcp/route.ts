import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { extractBearerToken, resolveUserByToken } from "@/lib/auth";
import { createTwiggyMcpServer } from "@/lib/mcp/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, Mcp-Session-Id, MCP-Protocol-Version, Accept",
  "Access-Control-Expose-Headers": "Mcp-Session-Id, WWW-Authenticate",
};

function unauthorizedResponse(message: string) {
  return new Response(
    JSON.stringify({
      jsonrpc: "2.0",
      error: { code: -32001, message },
      id: null,
    }),
    {
      status: 401,
      headers: {
        ...CORS_HEADERS,
        "Content-Type": "application/json",
        "WWW-Authenticate": 'Bearer realm="twiggy-genie-mcp"',
      },
    }
  );
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(req: Request) {
  const token = extractBearerToken(req);
  if (!token) {
    return unauthorizedResponse(
      "Missing bearer token. Obtain one via POST /api/eval/token or sign in, and send Authorization: Bearer <token>."
    );
  }

  const user = await resolveUserByToken(token);
  if (!user) {
    return unauthorizedResponse(
      "Invalid, expired, or revoked bearer token."
    );
  }

  const server = createTwiggyMcpServer(user);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });

  try {
    await server.connect(transport);
    const response = await transport.handleRequest(req);
    const headers = new Headers(response.headers);
    for (const [k, v] of Object.entries(CORS_HEADERS)) {
      headers.set(k, v);
    }
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  } catch (err) {
    console.error("[MCP POST Error]", err);
    return new Response(
      JSON.stringify({
        jsonrpc: "2.0",
        error: {
          code: -32603,
          message: err instanceof Error ? err.message : "MCP transport error",
        },
        id: null,
      }),
      {
        status: 500,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      }
    );
  } finally {
    await Promise.allSettled([transport.close(), server.close()]);
  }
}

export async function GET() {
  return new Response(
    JSON.stringify({
      name: "twiggy-genie-mcp",
      transport: "streamable-http (stateless)",
      endpoint: "/mcp",
      auth: "Authorization: Bearer <token> (get a fresh eval token via POST /api/eval/token)",
      tools: [
        "search_restaurants",
        "get_menu",
        "add_to_cart",
        "view_cart",
        "preview_order",
        "place_order",
        "track_order",
        "cancel_order",
      ],
    }),
    {
      status: 405,
      headers: {
        ...CORS_HEADERS,
        "Content-Type": "application/json",
        Allow: "POST, OPTIONS",
      },
    }
  );
}

export async function DELETE() {
  return new Response(
    JSON.stringify({ ok: true, message: "Stateless MCP server; no session to close." }),
    {
      status: 200,
      headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
    }
  );
}
