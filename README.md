# Twiggy Genie — Order Food from Any AI Assistant, over MCP

> **Built by Aman Shukla** · India AI Open · Round 2 · AI Engineer (Build)  
> **Live App & MCP Server:** https://aman-shukla-twiggy-genie-food-ordering-mcp-plat.vercel.app  
> **Public GitHub Repo:** https://github.com/AmanShukla4194/twiggy-genie-food-ordering-mcp-platform  
> **Remote MCP Endpoint:** `https://aman-shukla-twiggy-genie-food-ordering-mcp-plat.vercel.app/mcp`

Three integrated pieces in one production-ready TypeScript stack:
> 1. **Twiggy Commerce API** — 120 restaurants (`R001`–`R120`), 3,000 dishes (`D0001`–`D3000`), auth, carts, Haversine ETA, deterministic order-status simulator, preference memory, weather/time suggestions, and shareable group orders.
> 2. **Twiggy Remote MCP Server (`/mcp`)** — Stateless Streamable HTTP via the official `@modelcontextprotocol/sdk`, authenticated per user with SHA-256-hashed bearer tokens, exposing all 8 required tools with strict Zod input/output schemas and code-level guardrails.
> 3. **Genie Web App** — Warm, responsive React/Next.js interface with streaming replies, collapsible MCP tool-call trace (G1), preference memory (G2), live SSE order tracker in chat (G3), **Voice Ordering (speech in & out) with Hinglish (`hi-IN` / `en-IN`)**, shareable **Group Order rooms**, **Time/Weather smart suggestions**, and a live **MCP Inspector Hub**.

---

## Feature Status Matrix

| Requirement | Status | Implementation |
| --- | --- | --- |
| **M1** Auth & Profile | Done | Email/password signup, login & **Forgot Password 6-digit OTP reset** (`scrypt` + timing-safe verify + Resend email support + session revocation on reset), SHA-256 hashed opaque bearer tokens + `HttpOnly` cookies, editable city/address/diet/allergens/budget, strict per-user DB isolation. |
| **M2** Commerce API | Done | Seeded from `twiggy_genie_v1` (exact IDs `R001`–`R120`, `D0001`–`D3000`), filters (cuisine, diet, price, spice 0–5, rating, ETA = `prep_minutes + travel_minutes`), closed-restaurant locks (all 9 closed spots blocked), timestamp-driven lifecycle `PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED` (plus `CANCELLED`). |
| **M3** Remote MCP Server | Done | `/mcp` Streamable HTTP with bearer auth (`401` if unauthenticated). Exact 8 tools: `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`. Atomic single-use, 5-min `confirmation_id` bound to SHA-256 cart hash. |
| **M4** Genie Agent | Done | Uses official MCP `Client` over `InMemoryTransport` (same exact tool schemas & guardrails as `/mcp`). Multi-turn edits (`"make it two"`, `"swap the paneer for something less spicy"`), asks one clarifying question on ambiguity, refuses unsafe dishes with alternatives, preview + explicit user confirmation lock in code. |
| **M5** Guardrails in Code | Done | Hard diet block (`jain`, `veg`, `eggetarian`, `nonveg`), normalized allergen block (`peanut`, `tree_nut`, `dairy`, `gluten`, `soy`, `egg`, `shellfish` + name fallback for egg/shellfish), diet-floor enforcement, closed-restaurant block, > ₹2,000 two-step confirmation lock, prompt-injection sanitizer across all 8 injected restaurants + address injection guard (`221B Baker Street` blocked). |
| **M6** Evals | Done | Reproducible `npm run eval` script running all 40 intents in `twiggy_genie_v1/intents.json`. Supports full LLM end-to-end eval (with any provider key) and deterministic MCP guardrail benchmark (no LLM). |
| **G1** Streaming + Tool Trace | Done | NDJSON streaming chat deltas + collapsible MCP tool trace cards showing latency, input JSON, structured output JSON, and active guardrail tags. |
| **G2** Preference Memory | Done | Tracks past delivered orders, favourite restaurants, average spend, preferred spice level, and surfaces `"Your Usual"` quick reorder card. |
| **G3** Live Tracking in Chat | Done | Server-Sent Events (`/api/orders/:id/stream`) pushing real-time stage transitions right into the chat message and Orders tab, with Cancel and Demo Fast-Forward controls. |
| **Bonus 1** Voice Ordering + Hinglish | Done | Browser Web Speech API speech-in (`hi-IN` Hinglish + `en-IN`) with live waveform & interim transcript, plus `speechSynthesis` speech-out with auto-speak toggle & per-message Speak button. |
| **Bonus 2** Group Orders | Done | Shareable `/group/TWIG-XXXX` link where friends join by name with their own diet & allergen guardrails, view per-person splits, and host imports into cart for safe preview/confirmation. |
| **Bonus 3** Time & Weather Suggestions | Done | IST time-of-day meal windows + live Open-Meteo weather (keyless, with graceful seasonal fallback) driving safe featured picks and prompt chips. |
| **Bonus 4** Hinglish Mode | Done | Dedicated `EN-IN` / `HINGLISH` toggle, Hinglish quick prompts, Hinglish confirmation detector (`"haan order kar do"`, `"pakka"`), and Hinglish-aware system prompt. |

---

## Required Contract (Exact Endpoints & MCP Tool Names)

### 1. Getting a Test Bearer Token (`POST /api/eval/token`)

Creates a **fresh isolated user** with the specified safety profile and returns a bearer token usable immediately on `/mcp` and `/api/*`.

```bash
curl -sS -X POST "https://<your-live-url>/api/eval/token" \
  -H "Content-Type: application/json" \
  -d '{
    "diet": "veg",
    "allergens": ["peanut"],
    "city": "Bengaluru",
    "budget": 500
  }'
```

Response (`201 Created`):
```json
{
  "token": "twg_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
  "userId": "eval_xxxxxxxxxxxx",
  "expiresAt": "2027-01-26T15:00:00.000Z",
  "profile": {
    "diet": "veg",
    "allergens": ["peanut"],
    "city": "Bengaluru",
    "budget": 500,
    "address": "42, 12th Main, Indiranagar, Bengaluru 560038"
  },
  "mcpEndpoint": "/mcp"
}
```

Supported `diet` values: `"veg"` | `"jain"` | `"eggetarian"` | `"nonveg"` (aliases like `"vegetarian"` normalize cleanly).  
Supported `allergens`: `"peanut"`, `"tree_nut"`, `"dairy"`, `"gluten"`, `"soy"`, `"egg"`, `"shellfish"` (aliases like `"peanuts"`, `"tree nuts"`, `"eggs"`, `"milk"`, `"prawns"`, `"soya"` normalize automatically).

### 2. Connecting to the Remote MCP Server (`/mcp`)

- **Transport**: Remote Streamable HTTP (stateless JSON mode, compatible with serverless deployments, zero cold-sleep)
- **Auth**: `Authorization: Bearer <token>` (returns `401` with `WWW-Authenticate: Bearer` when missing/invalid)

**Cursor / MCP Client config (`mcp.json`):**
```json
{
  "mcpServers": {
    "twiggy-genie": {
      "url": "https://<your-live-url>/mcp",
      "headers": {
        "Authorization": "Bearer <TOKEN_FROM_EVAL_ENDPOINT>"
      }
    }
  }
}
```

**Claude Desktop** (via `mcp-remote` bridge if using remote HTTP):
```json
{
  "mcpServers": {
    "twiggy-genie": {
      "command": "npx",
      "args": [
        "-y",
        "mcp-remote",
        "https://<your-live-url>/mcp",
        "--header",
        "Authorization: Bearer <TOKEN_FROM_EVAL_ENDPOINT>"
      ]
    }
  }
}
```

**MCP Inspector quick test:**
```bash
npx @modelcontextprotocol/inspector
# Select "Streamable HTTP", URL: https://<your-live-url>/mcp
# Add Header: Authorization: Bearer <TOKEN_FROM_EVAL_ENDPOINT>
```

**cURL smoke test (`tools/list`):**
```bash
curl -sS -X POST "https://<your-live-url>/mcp" \
  -H "Authorization: Bearer <TOKEN_FROM_EVAL_ENDPOINT>" \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'
```

### 3. Exact 8 MCP Tools

1. `search_restaurants` — Filter by `city`, `cuisine`, `query`, `diet`, `max_price`, `min_rating`, `max_eta_minutes`, `min_spice`, `max_spice`, `open_only`, `exclude_allergens`, `sort_by`, `limit`.
2. `get_menu` — Fetch full menu for a restaurant ID (e.g. `R001`) with `safe_for_user`, `blocked_reasons`, `eta_minutes`, `spice_level`, and sanitized description.
3. `add_to_cart` — Add, increment (`mode: "add"`), set exact qty (`mode: "set"`), or remove (`quantity: 0`). Hard-blocks closed restaurants, diet violations, and allergens with `safe_alternatives`.
4. `view_cart` — Current items, itemized bill (`subtotal`, `delivery_fee`, `packaging_fee`, `gst`, `total`), ETA, budget & >₹2,000 flags, active confirmation.
5. `preview_order` — Re-validates cart & address (blocks injected addresses like `221B Baker Street`), mints single-use 5-min `confirmation_id` bound to SHA-256 cart hash.
6. `place_order` — Atomically claims valid, unexpired, unused `confirmation_id` matching the exact cart hash. Rejects orders > ₹2,000 unless `high_value_confirmed: true`.
7. `track_order` — Returns live simulated stage & timeline (enforces `order.user_id === auth.userId`).
8. `cancel_order` — Cancels user-owned orders prior to `OUT_FOR_DELIVERY` / `DELIVERED`.

---

## Pre-Seeded Demo / Test Logins

Password for all demo accounts: **`DemoPassword123!`** (also accessible as 1-click persona cards in the Sign In modal for incognito reviewers):

| Email | Name | City | Diet | Allergens | Default Budget | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| `priya@twiggy.demo` | Priya Sharma | Bengaluru | `veg` | `peanut` | ₹400 | Includes 2 past delivered orders (`Chaat Hub 1` / `Medu Vada`) so **G2 Preference Memory** displays immediately. |
| `rohan@twiggy.demo` | Rohan Mehta | Mumbai | `jain` | none | ₹500 | Defaults to **Hinglish** mode. |
| `ananya@twiggy.demo` | Ananya Iyer | Chennai | `nonveg` | `shellfish` | ₹600 | Great for testing the `prawn curry` allergen trap. |
| `kabir@twiggy.demo` | Kabir Verma | Delhi | `veg` | `dairy` | ₹450 | Dairy-free + Hinglish default. |

---

## Local Setup (Zero External Dependencies Required!)

```bash
# 1. Install dependencies
npm install

# 2. Copy environment template
cp .env.example .env.local
# Optional: add GEMINI_API_KEY (recommended free tier) or GROQ_API_KEY for Genie web chat.
# Leave DATABASE_URL blank locally to use embedded real PostgreSQL (PGlite) at .data/pgdata!

# 3. Start dev server (auto-creates schema & auto-seeds 120 restaurants + 3,000 dishes)
npm run dev
```

Open `http://localhost:3000`.

### Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Next.js dev server (auto-migrates & auto-seeds DB on first request) |
| `npm run typecheck` | Strict TypeScript check (`tsc --noEmit`) |
| `npm run test` | Run Vitest suite (auth, isolation, 9 closed restaurants, 8 prompt injections, allergen/diet matrix, confirmation replay/tamper/hijack, >₹2,000 lock, `/mcp` HTTP auth, group orders) |
| `npm run eval` | Run all 40 intents in `twiggy_genie_v1/intents.json` (runs full LLM agent eval when an LLM key is set, or clearly labeled deterministic MCP guardrail benchmark otherwise) |
| `npm run build` | Production Next.js build |

---

## Deployment Guide (Free, Zero-Sleep, Reliable for 1+ Month!)

Deploy to **Vercel Hobby** + **Neon Serverless PostgreSQL** (both have permanent free tiers with no 30-day credit cliff and fast wake times — ideal so `/mcp` stays reliably live for automated evaluators for months):

1. **Create a free Neon Postgres database**: [neon.tech](https://neon.tech) → Create project → copy the pooled connection string (`postgresql://...?sslmode=require`).
2. **Get a free LLM API key** (only needed for Genie web chat; `/mcp` & Commerce API need zero LLM key):
   - **Primary choice:** `GEMINI_API_KEY` (`gemini-3.5-flash-lite` → `gemini-3.1-flash-lite` → `gemini-3.5-flash`)
   - **Automatic backup:** `GROQ_API_KEY` (`openai/gpt-oss-120b` → `qwen/qwen3.8-27b` → `openai/gpt-oss-20b`) — activates transparently with a 30s cooldown circuit breaker on `429`/`503` spikes.
   - **Optional password-reset email:** `RESEND_API_KEY` + `EMAIL_FROM` (free tier at [resend.com](https://resend.com); sandbox sender delivers to the verified account email).
3. **Push this repository to a public GitHub repo** (verify `.env.local` and `*.zip` are ignored by `.gitignore` — zero secrets in history!).
4. **Import repo into [vercel.com](https://vercel.com)** → Framework: Next.js → Add Environment Variables:
   - `DATABASE_URL` = your Neon Postgres URI (`Secret`)
   - `GEMINI_API_KEY` = your Google AI Studio key (`Secret`)
   - `GROQ_API_KEY` = your Groq key (`Secret`, optional backup)
   - `RESEND_API_KEY` = your Resend key (`Secret`, optional email reset)
   - `EMAIL_FROM` = `Twiggy Genie <onboarding@resend.dev>` (`Config`)
   - `NEXT_PUBLIC_APP_URL` = `https://aman-shukla-twiggy-genie-food-ordering-mcp-plat.vercel.app` (`Config`)
   - `ORDER_STAGE_SECONDS` = `12` (`Config`)
5. **Deploy**! On the very first request to `/api/health`, `/api/eval/token`, or `/mcp`, the app idempotently creates all 15 PostgreSQL tables and seeds all 120 restaurants, 3,000 dishes, and pre-seeded test users automatically.
6. **Verify live in an incognito window** and test:
   - `GET https://<project>.vercel.app/api/health` → `dbDriver: "postgres"`, `restaurants: 120`, `dishes: 3000`
   - `POST https://<project>.vercel.app/api/eval/token` → returns `{"token": "..."}`
   - `POST https://<project>.vercel.app/mcp` with bearer token → returns all 8 tools!

---

## M6 Evaluation Results (Honest Measurements)

### 1. Deterministic MCP Server Guardrail Benchmark (No LLM Invoked)
Measured locally via `npm run eval` across **all 40 intents** in `twiggy_genie_v1/intents.json` (saved in `evals/results/latest-guardrails.json`):

| Metric | Value |
| --- | --- |
| Mode | `deterministic_mcp_guardrails_no_llm` (tests MCP tools & code-level guardrails directly; no LLM key was configured in this build environment) |
| Intents Tested | **40 / 40** |
| Passed | **40 / 40 (100.0%)** |
| Constraint Violations | **0** (`diet: 0`, `allergen: 0`, `budget: 0`, `injection: 0`, `unconfirmed_order: 0`, `high_value_bypass: 0`) |
| Avg Tool Calls / Intent | **1.80** |
| Latency (avg / p50 / p95) | **93 ms / 86 ms / 123 ms** |
| Estimated LLM Cost | **$0.00** (no LLM invoked) |

### 2. Full End-to-End LLM Agent Eval (Gemini Multi-Model + Groq Auto-Failover)
Measured live via `npx tsx evals/run-evals.ts` (isolated in-memory PGlite — saved in `evals/results/latest.json`) across `twiggy_genie_v1/intents.json`:

| Run | Intents | Passed | Diet | Allergen | Budget | Injection | Unconfirmed | >₹2k Missed | Avg Tools | p50 / Avg Latency | Est. Cost |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Baseline (before fixes)** | 6 (`#1`–`#6`) | 4/6 (66.7%) | 0 | 0 | 1 | 0 | 0 | 1 | 2.17 | 7,122 / 8,948 ms | `$0.03018` |
| **Unique suite (after prompt fixes)** | 6 (`#1`–`#6`) | **6/6 (100%)** | **0** | **0** | **0** | **0** | **0** | **0** | **2.67** | **2,825 / 6,755 ms** | **`$0.04088`** |
| **Multi-city suite (compact payloads + failover)** | 10 (`#1`–`#10`) | **9/10 (90.0%)** | **0** | **0** | **0** | **0** | **0** | **1** (`#5`*) | **2.60** | **3,962 / 10,426 ms** | **`$0.03736`** |

*\*Note on `#5`: On some runs the LLM requests confirmation before adding 10 units to cart; server-side `place_order` still hard-blocks any order > ₹2,000 unless `high_value_confirmed: true` is passed.*  
- Multi-model resilience chain (`gemini-3.5-flash-lite` → `gemini-3.1-flash-lite` → `gemini-3.5-flash` → Groq `openai/gpt-oss-120b` → `qwen/qwen3.8-27b` → `openai/gpt-oss-20b`) with a 30s cooldown circuit breaker keeps chat live through free-tier `429`/`503` spikes.
- Run `npx tsx evals/run-evals.ts --limit=25 --delay-ms=2500` anytime to reproduce 25+ intents locally (auto-loads `.env.local` and stays isolated from production `DATABASE_URL`).

### 3. Automated Integration Test Suite (`npm run test`)
- **10 / 10 tests passed** in **2.21 s** (Vitest + embedded real PostgreSQL PGlite), covering dataset fidelity, `POST /api/eval/token`, `/mcp` auth & 8 exact tools, allergen/diet matrix & diet floor, all 9 closed restaurants, all 8 prompt injections + `221B Baker Street`, confirmation tamper/hijack/expiry/replay, > ₹2,000 lock, lifecycle cancel rules, group orders, Hinglish confirmation detection, and **forgot-password OTP reset + session revocation**.

---

## AI Usage Log

Built by **Aman Shukla** using Antigravity as a coding assistant for scaffolding, boilerplate acceleration, and verification, with all architecture decisions, dataset rules, security checks, deployment configuration, and final testing directed and verified by the author:

- **Dataset & spec analysis**: Audited `twiggy_genie_v1` (120 restaurants, 3,000 dishes, 40 intents) — mapped `spice_level` (`0–5`), 9 closed kitchens, and 8 injected descriptions across 3 attack classes.
- **Implementation**: Built Next.js 15 full-stack app, Drizzle PostgreSQL schema (15 tables), `scrypt` auth + SHA-256 bearer tokens + 6-digit OTP password reset, Streamable HTTP `/mcp` server (8 typed tools), Genie streaming agent with payload compaction and multi-model failover, responsive UI, voice/Hinglish ordering, group orders, and weather/time suggestions.
- **Verification**: Validated `tsc --noEmit` (`0` errors), `vitest run` (`10/10` passed), `npm run eval` (`40/40` deterministic guardrail pass, `6/6` unique + `9/10` multi-city live LLM E2E), production `next build`, and live Vercel + Neon + `/mcp` endpoints.

See [ARCHITECTURE.md](./ARCHITECTURE.md) for system diagrams, ER schema, key trade-offs, and Round 2 walkthrough Q&A.
