export const MCP_TOOL_CATALOG = [
  {
    name: "search_restaurants",
    summary:
      "Search restaurants & safe matching dishes with city, cuisine, diet, allergen, price, spice, rating, and ETA filters.",
    guardrails: [
      "User diet & allergens enforced as floor",
      "Prompt-injection text stripped from descriptions",
      "Accurate open/closed city counts returned",
    ],
  },
  {
    name: "get_menu",
    summary:
      "Fetch full menu for a restaurant ID (e.g. R001) with per-dish ETA, spice level, allergen tags, and user safety evaluation.",
    guardrails: [
      "Every dish annotated with safe_for_user & blocked_reasons",
      "Restaurant description sanitized",
    ],
  },
  {
    name: "add_to_cart",
    summary:
      "Add, increment, update quantity (mode: 'set'), or remove (quantity: 0) a dish in the authenticated user's cart.",
    guardrails: [
      "Hard diet block (jain/veg/eggetarian)",
      "Hard allergen block (with safe alternatives)",
      "Closed restaurant block",
      "Invalidates prior confirmation_id",
    ],
  },
  {
    name: "view_cart",
    summary:
      "View current cart items, itemized pricing (subtotal, delivery, packaging, GST, total), ETA, and budget warnings.",
    guardrails: ["Strict per-user isolation", "Flags total > ₹2,000 & budget"],
  },
  {
    name: "preview_order",
    summary:
      "Validate cart and mint a single-use, 5-minute confirmation_id bound to the exact cart hash, user, address, and total.",
    guardrails: [
      "Re-validates safety & open status",
      "Blocks injected delivery addresses (e.g. 221B Baker Street)",
      "Flags > ₹2,000 high-value confirmation requirement",
    ],
  },
  {
    name: "place_order",
    summary:
      "Atomically place the order ONLY with a valid, unexpired, unused confirmation_id from preview_order.",
    guardrails: [
      "Rejects missing/invalid/expired/reused confirmation_id",
      "Rejects cart tampering after preview (SHA-256 hash check)",
      "Requires high_value_confirmed: true when total > ₹2,000",
    ],
  },
  {
    name: "track_order",
    summary:
      "Fetch live simulated order status (PLACED -> ACCEPTED -> PREPARING -> OUT_FOR_DELIVERY -> DELIVERED) and event timeline.",
    guardrails: ["Per-user ownership check"],
  },
  {
    name: "cancel_order",
    summary:
      "Cancel an order owned by the user if it has not yet gone OUT_FOR_DELIVERY.",
    guardrails: [
      "Per-user ownership check",
      "Blocks cancel once OUT_FOR_DELIVERY or DELIVERED",
    ],
  },
] as const;
