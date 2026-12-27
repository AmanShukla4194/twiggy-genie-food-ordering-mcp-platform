"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Check,
  CloudRain,
  Compass,
  Copy,
  Heart,
  LogOut,
  MapPin,
  MessageSquarePlus,
  Plug,
  Receipt,
  Send,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Sun,
  Users,
  Volume2,
  VolumeX,
  Wind,
  X,
} from "lucide-react";
import {
  CITIES,
  type CartDTO,
  type OrderDTO,
  type ToolTraceEvent,
  type UserProfile,
} from "@/lib/constants";
import type { UserMemoryDTO } from "@/lib/services/memory";
import type { SmartSuggestionsDTO } from "@/lib/services/suggestions";
import { cn, formatINR } from "@/lib/utils";
import { AuthModal } from "./AuthModal";
import { CartSidebar } from "./CartSidebar";
import { ExploreView } from "./ExploreView";
import { McpHubView } from "./McpHubView";
import { OrderPreviewCard, type PreviewData } from "./OrderPreviewCard";
import { OrderTrackerCard } from "./OrderTrackerCard";
import { OrdersView } from "./OrdersView";
import { ProfileModal } from "./ProfileModal";
import { ToolTracePanel } from "./ToolTracePanel";
import { VoiceMicButton, speakText, stopSpeaking } from "./VoiceButton";
import { DietDot } from "./ui/Badges";

type ActiveTab = "chat" | "explore" | "orders" | "mcp";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  toolTrace: ToolTraceEvent[];
  preview?: PreviewData | null;
  order?: OrderDTO | null;
  confirmedPreviewId?: string | null;
  isStreaming?: boolean;
  statusText?: string;
  metrics?: {
    provider?: string;
    model?: string;
    toolCalls?: number;
    latencyMs?: number;
    estimatedCostUsd?: number;
  };
}

function renderFormattedText(text: string) {
  const lines = text.split("\n");
  return lines.map((line, i) => {
    const trimmed = line.trim();
    const isBullet = trimmed.startsWith("- ") || trimmed.startsWith("* ");
    const content = isBullet ? trimmed.slice(2) : line;

    const segments = content.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((seg, idx) => {
      if (seg.startsWith("**") && seg.endsWith("**")) {
        return (
          <strong key={idx} className="font-bold text-[#1a1512]">
            {seg.slice(2, -2)}
          </strong>
        );
      }
      if (seg.startsWith("`") && seg.endsWith("`")) {
        return (
          <code
            key={idx}
            className="font-mono-code rounded bg-[#f3eee6] px-1 py-0.5 text-[11px] text-[#c23b0d]"
          >
            {seg.slice(1, -1)}
          </code>
        );
      }
      return <span key={idx}>{seg}</span>;
    });

    if (isBullet) {
      return (
        <div key={i} className="flex items-start gap-2 pl-1">
          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#ff5a1f]" />
          <span>{segments}</span>
        </div>
      );
    }
    return trimmed === "" ? (
      <div key={i} className="h-1.5" />
    ) : (
      <p key={i}>{segments}</p>
    );
  });
}

export function TwiggyApp() {
  const [tab, setTab] = useState<ActiveTab>("chat");
  const [user, setUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [mobileCartOpen, setMobileCartOpen] = useState(false);

  const [llmStatus, setLlmStatus] = useState<{
    configured: boolean;
    provider: string | null;
    model: string | null;
  }>({ configured: true, provider: null, model: null });

  const [activeCity, setActiveCity] = useState("Bengaluru");
  const [cart, setCart] = useState<CartDTO | null>(null);
  const [orders, setOrders] = useState<OrderDTO[]>([]);
  const [memory, setMemory] = useState<UserMemoryDTO | null>(null);
  const [suggestions, setSuggestions] = useState<SmartSuggestionsDTO | null>(null);
  const [busyCart, setBusyCart] = useState(false);

  // Chat state
  const [conversationId, setConversationId] = useState<string | undefined>(undefined);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [interimVoice, setInterimVoice] = useState("");
  const [language, setLanguage] = useState<"en" | "hinglish">("en");
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [sending, setSending] = useState(false);

  // Group order share dialog
  const [groupLinkModal, setGroupLinkModal] = useState<{
    code: string;
    url: string;
    title: string;
  } | null>(null);
  const [copiedGroup, setCopiedGroup] = useState(false);

  const [bannerNotice, setBannerNotice] = useState<{
    type: "ok" | "error";
    text: string;
  } | null>(null);

  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const authHeaders = useCallback((): HeadersInit => {
    return token ? { Authorization: `Bearer ${token}` } : {};
  }, [token]);

  const loadUserData = useCallback(
    async (tok?: string | null) => {
      const headers: HeadersInit = tok ? { Authorization: `Bearer ${tok}` } : {};
      const [cartRes, ordersRes, memRes] = await Promise.all([
        fetch("/api/cart", { headers }),
        fetch("/api/orders", { headers }),
        fetch("/api/memory", { headers }),
      ]);
      if (cartRes.ok) setCart(await cartRes.json());
      if (ordersRes.ok) {
        const j = await ordersRes.json();
        setOrders(j.orders || []);
      }
      if (memRes.ok) setMemory(await memRes.json());
    },
    []
  );

  const loadSuggestions = useCallback(
    async (city: string, tok?: string | null) => {
      const headers: HeadersInit = tok ? { Authorization: `Bearer ${tok}` } : {};
      const res = await fetch(
        `/api/suggestions?city=${encodeURIComponent(city)}`,
        { headers }
      );
      if (res.ok) setSuggestions(await res.json());
    },
    []
  );

  // Bootstrap session + health
  useEffect(() => {
    (async () => {
      try {
        const [meRes, healthRes] = await Promise.all([
          fetch("/api/auth/me"),
          fetch("/api/health"),
        ]);
        if (healthRes.ok) {
          const h = await healthRes.json();
          setLlmStatus({
            configured: Boolean(h.llmConfigured),
            provider: h.llmProvider ?? null,
            model: h.llmModel ?? null,
          });
        }
        if (meRes.ok) {
          const me = await meRes.json();
          if (me.user) {
            setUser(me.user);
            setToken(me.token);
            setActiveCity(me.user.city);
            setLanguage(me.user.preferredLanguage || "en");
            await Promise.all([
              loadUserData(me.token),
              loadSuggestions(me.user.city, me.token),
            ]);
          } else {
            await loadSuggestions("Bengaluru", null);
          }
        }
      } finally {
        setAuthReady(true);
      }
    })();
  }, [loadUserData, loadSuggestions]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const showToast = (type: "ok" | "error", text: string) => {
    setBannerNotice({ type, text });
    setTimeout(() => {
      setBannerNotice((cur) => (cur?.text === text ? null : cur));
    }, 4500);
  };

  const handleAuthenticated = async (u: UserProfile, tok: string) => {
    setUser(u);
    setToken(tok);
    setActiveCity(u.city);
    setLanguage(u.preferredLanguage || "en");
    setAuthModalOpen(false);
    setMessages([]);
    setConversationId(undefined);
    await Promise.all([loadUserData(tok), loadSuggestions(u.city, tok)]);
    showToast("ok", `Signed in as ${u.name} (${u.diet.toUpperCase()} guardrails active)`);
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setToken(null);
    setCart(null);
    setOrders([]);
    setMemory(null);
    setMessages([]);
    setConversationId(undefined);
    stopSpeaking();
  };

  const handleCityChange = async (newCity: string) => {
    setActiveCity(newCity);
    if (user) {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...authHeaders(),
        },
        body: JSON.stringify({ city: newCity }),
      });
      if (res.ok) {
        const j = await res.json();
        setUser(j.profile);
        await loadSuggestions(newCity, token);
        showToast("ok", `Switched delivery city to ${newCity}`);
      }
    } else {
      await loadSuggestions(newCity, null);
    }
  };

  const handleAddToCart = async (
    dishId: string,
    replaceCart = false
  ): Promise<{
    ok: boolean;
    error?: string;
    code?: string;
    safeAlternatives?: Array<{ id: string; name: string; price: number }>;
  }> => {
    if (!user) {
      setAuthModalOpen(true);
      return { ok: false, error: "Sign in first." };
    }
    setBusyCart(true);
    try {
      const res = await fetch("/api/cart/items", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({
          dish_id: dishId,
          quantity: 1,
          mode: "add",
          replace_cart: replaceCart,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        return {
          ok: false,
          code: json?.error?.code,
          error: json?.error?.message || "Could not add dish.",
          safeAlternatives: json?.error?.details?.safe_alternatives,
        };
      }
      setCart(json);
      return { ok: true };
    } finally {
      setBusyCart(false);
    }
  };

  const handleUpdateQty = async (dishId: string, qty: number) => {
    setBusyCart(true);
    try {
      const res = await fetch(`/api/cart/items/${encodeURIComponent(dishId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ quantity: Math.max(0, qty) }),
      });
      if (res.ok) setCart(await res.json());
    } finally {
      setBusyCart(false);
    }
  };

  const handleClearCart = async () => {
    setBusyCart(true);
    try {
      const res = await fetch("/api/cart", {
        method: "DELETE",
        headers: authHeaders(),
      });
      if (res.ok) setCart(await res.json());
    } finally {
      setBusyCart(false);
    }
  };

  const handlePreviewFromCart = async () => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    setBusyCart(true);
    try {
      const res = await fetch("/api/orders/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast("error", json?.error?.message || "Preview failed.");
        return;
      }
      setMobileCartOpen(false);
      setTab("chat");
      setMessages((prev) => [
        ...prev,
        {
          id: `prev_${Date.now()}`,
          role: "assistant",
          content: json.requires_high_value_confirmation
            ? `Here is your order preview! Total is **${formatINR(
                json.pricing.total
              )}**, which exceeds ₹2,000. Please tick the high-value confirmation box and click **Confirm** (or reply with explicit approval).`
            : `Here is your order preview from **${json.restaurant?.name}** — grand total **${formatINR(
                json.pricing.total
              )}**, ETA **${json.eta_minutes} min**. Confirm below to place it!`,
          toolTrace: [
            {
              id: `tr_prev_${Date.now()}`,
              tool: "preview_order",
              args: {},
              status: "ok",
              summary: `Minted ${json.confirmation_id} (₹${json.pricing.total})`,
              result: json,
              guardrail_triggered: json.requires_high_value_confirmation
                ? "HIGH_VALUE_ACK_REQUIRED"
                : null,
            },
          ],
          preview: json as PreviewData,
        },
      ]);
      await loadUserData(token);
    } finally {
      setBusyCart(false);
    }
  };

  const handleConfirmPreview = async (
    confirmationId: string,
    highValueConfirmed: boolean
  ) => {
    setBusyCart(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({
          confirmation_id: confirmationId,
          high_value_confirmed: highValueConfirmed,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast("error", json?.error?.message || "Order blocked.");
        return;
      }
      const placedOrder = json as OrderDTO;
      setMessages((prev) => [
        ...prev.map((m) =>
          m.preview?.confirmation_id === confirmationId
            ? { ...m, confirmedPreviewId: confirmationId }
            : m
        ),
        {
          id: `ord_${Date.now()}`,
          role: "assistant",
          content: `Order **${placedOrder.id}** placed successfully! Live tracking updates are streaming right below.`,
          toolTrace: [
            {
              id: `tr_place_${Date.now()}`,
              tool: "place_order",
              args: { confirmation_id: confirmationId, high_value_confirmed: highValueConfirmed },
              status: "ok",
              summary: `Order ${placedOrder.id} (${placedOrder.status})`,
              result: placedOrder,
            },
          ],
          order: placedOrder,
        },
      ]);
      await loadUserData(token);
      if (autoSpeak) {
        speakText(
          `Order ${placedOrder.id} placed from ${placedOrder.restaurant_name}. Estimated delivery ${placedOrder.eta_minutes} minutes.`,
          language
        );
      }
    } finally {
      setBusyCart(false);
    }
  };

  const handleStartGroupOrder = async () => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    const restId = cart?.restaurant?.id;
    if (!restId) {
      showToast("error", "Add at least one item from a restaurant first.");
      return;
    }
    setBusyCart(true);
    try {
      const res = await fetch("/api/group-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({
          restaurant_id: restId,
          title: `${user.name.split(" ")[0]}'s Squad Order`,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast("error", json?.error?.message || "Could not create group order.");
        return;
      }
      const url = `${window.location.origin}/group/${json.code}`;
      setGroupLinkModal({ code: json.code, url, title: json.title });
    } finally {
      setBusyCart(false);
    }
  };

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || sending) return;
    if (!user) {
      setAuthModalOpen(true);
      return;
    }

    setTab("chat");
    setInput("");
    setInterimVoice("");
    setSending(true);

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: "user",
      content: text,
      toolTrace: [],
    };
    const tempAssistantId = `a_${Date.now()}`;
    const assistantMsg: ChatMessage = {
      id: tempAssistantId,
      role: "assistant",
      content: "",
      toolTrace: [],
      isStreaming: true,
      statusText: "Thinking...",
    };

    setMessages((prev) => [...prev, userMsg, assistantMsg]);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({
          message: text,
          conversationId,
          language,
        }),
      });

      if (!res.body) {
        throw new Error("Empty streaming response.");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let spokenText = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line) continue;
          let evt: Record<string, unknown>;
          try {
            evt = JSON.parse(line);
          } catch {
            continue;
          }

          if (evt.type === "meta" && typeof evt.conversationId === "string") {
            setConversationId(evt.conversationId);
          } else if (evt.type === "status") {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === tempAssistantId
                  ? { ...m, statusText: String(evt.text || "") }
                  : m
              )
            );
          } else if (evt.type === "tool_call") {
            const tr = evt.trace as ToolTraceEvent;
            setMessages((prev) =>
              prev.map((m) =>
                m.id === tempAssistantId
                  ? { ...m, toolTrace: [...m.toolTrace, tr] }
                  : m
              )
            );
          } else if (evt.type === "tool_result") {
            const tr = evt.trace as ToolTraceEvent;
            setMessages((prev) =>
              prev.map((m) =>
                m.id === tempAssistantId
                  ? {
                      ...m,
                      toolTrace: m.toolTrace.map((x) =>
                        x.id === tr.id ? tr : x
                      ),
                    }
                  : m
              )
            );
          } else if (evt.type === "delta") {
            const chunk = String(evt.text || "");
            setMessages((prev) =>
              prev.map((m) =>
                m.id === tempAssistantId
                  ? { ...m, content: m.content + chunk, statusText: undefined }
                  : m
              )
            );
          } else if (evt.type === "cart") {
            setCart(evt.cart as CartDTO);
          } else if (evt.type === "preview") {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === tempAssistantId
                  ? { ...m, preview: evt.preview as PreviewData }
                  : m
              )
            );
          } else if (evt.type === "order") {
            const ord = evt.order as OrderDTO;
            setMessages((prev) =>
              prev.map((m) =>
                m.id === tempAssistantId ? { ...m, order: ord } : m
              )
            );
            loadUserData(token);
          } else if (evt.type === "error") {
            const errMsg = String(evt.message || "Agent error");
            setMessages((prev) =>
              prev.map((m) =>
                m.id === tempAssistantId
                  ? {
                      ...m,
                      content: errMsg,
                      isStreaming: false,
                      statusText: undefined,
                    }
                  : m
              )
            );
          } else if (evt.type === "done") {
            spokenText = String(evt.finalText || "");
            if (evt.cart) setCart(evt.cart as CartDTO);
            setMessages((prev) =>
              prev.map((m) =>
                m.id === tempAssistantId
                  ? {
                      ...m,
                      content: spokenText || m.content,
                      isStreaming: false,
                      statusText: undefined,
                      metrics: evt.metrics as ChatMessage["metrics"],
                    }
                  : m
              )
            );
          }
        }
      }

      if (autoSpeak && spokenText) {
        speakText(spokenText, language);
      }
    } catch (err) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === tempAssistantId
            ? {
                ...m,
                content:
                  err instanceof Error
                    ? err.message
                    : "Something went wrong reaching Genie.",
                isStreaming: false,
              }
            : m
        )
      );
    } finally {
      setSending(false);
    }
  };

  const handleOrderUpdated = useCallback((updated: OrderDTO) => {
    setOrders((prev) => {
      const exists = prev.some((o) => o.id === updated.id);
      if (!exists) return [updated, ...prev];
      return prev.map((o) => (o.id === updated.id ? updated : o));
    });
  }, []);

  const WeatherIcon =
    suggestions?.weather.condition === "Rainy"
      ? CloudRain
      : suggestions?.weather.condition === "Breezy" ||
          suggestions?.weather.condition === "Cool"
        ? Wind
        : Sun;

  return (
    <div className="flex min-h-screen flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-[#e8e0d3]/90 bg-[#faf7f2]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-2.5">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setTab("chat")}
              className="flex items-center gap-2"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#ff5a1f] to-[#ff8547] text-white shadow-sm">
                <Sparkles className="h-5 w-5" />
              </span>
              <div className="hidden text-left sm:block">
                <div className="font-display text-sm font-extrabold leading-none tracking-tight text-[#1a1512]">
                  Twiggy <span className="text-[#ff5a1f]">Genie</span>
                </div>
                <div className="mt-0.5 text-[10px] font-semibold text-[#7a6d61]">
                  AI Food Ordering • MCP
                </div>
              </div>
            </button>

            {/* City switcher */}
            <div className="hidden items-center gap-1 rounded-full bg-white px-2.5 py-1 ring-1 ring-[#e4dacb] md:flex">
              <MapPin className="h-3.5 w-3.5 text-[#ff5a1f]" />
              <select
                value={activeCity}
                onChange={(e) => handleCityChange(e.target.value)}
                className="bg-transparent text-xs font-bold text-[#1a1512] outline-none"
              >
                {CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Nav tabs */}
          <nav className="flex items-center gap-1 rounded-2xl bg-[#efe8dd]/80 p-1">
            {(
              [
                { id: "chat", label: "Genie", icon: Sparkles },
                { id: "explore", label: "Explore", icon: Compass },
                { id: "orders", label: "Orders", icon: Receipt },
                { id: "mcp", label: "MCP Hub", icon: Plug },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-all",
                    tab === item.id
                      ? "bg-white text-[#1a1512] shadow-sm"
                      : "text-[#6b5f55] hover:text-[#1a1512]"
                  )}
                >
                  <Icon
                    className={cn(
                      "h-3.5 w-3.5",
                      tab === item.id && "text-[#ff5a1f]"
                    )}
                  />
                  <span className="hidden sm:inline">{item.label}</span>
                  {item.id === "orders" &&
                    orders.some(
                      (o) =>
                        o.status !== "DELIVERED" && o.status !== "CANCELLED"
                    ) && (
                      <span className="h-2 w-2 rounded-full bg-[#0f8a5f]" />
                    )}
                </button>
              );
            })}
          </nav>

          {/* Right cluster */}
          <div className="flex items-center gap-2">
            {suggestions && (
              <div className="hidden items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-[#5f5349] ring-1 ring-[#e4dacb] lg:flex">
                <WeatherIcon className="h-3.5 w-3.5 text-[#d48900]" />
                <span>
                  {suggestions.weather.temperature_c}°C •{" "}
                  {suggestions.time_of_day}
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileCartOpen(true)}
              className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-white ring-1 ring-[#e4dacb] lg:hidden"
            >
              <ShoppingBag className="h-4 w-4 text-[#1a1512]" />
              {cart && cart.item_count > 0 && (
                <span className="absolute -right-1 -top-1 rounded-full bg-[#ff5a1f] px-1.5 text-[9px] font-bold text-white">
                  {cart.item_count}
                </span>
              )}
            </button>

            {user ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setProfileOpen(true)}
                  className="flex items-center gap-2 rounded-full bg-white py-1 pl-2.5 pr-3 text-left ring-1 ring-[#e4dacb] hover:border-[#ff5a1f]"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#1a1512] text-[10px] font-bold text-white">
                    {user.name.charAt(0).toUpperCase()}
                  </span>
                  <span className="hidden text-xs font-bold text-[#1a1512] sm:inline">
                    {user.name.split(" ")[0]}
                  </span>
                  <span className="hidden rounded-full bg-[#e8f6f0] px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#0a6b49] md:inline">
                    {user.diet}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Sign out"
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-[#6b5f55] ring-1 ring-[#e4dacb] hover:text-[#d92d20]"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="rounded-xl bg-[#ff5a1f] px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#e0430c]"
              >
                {authReady ? "Sign In / Demo" : "..."}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Toast */}
      {bannerNotice && (
        <div className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 animate-slide-up">
          <div
            className={cn(
              "inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-bold text-white shadow-xl",
              bannerNotice.type === "ok" ? "bg-[#0f8a5f]" : "bg-[#d92d20]"
            )}
          >
            {bannerNotice.type === "ok" ? (
              <ShieldCheck className="h-4 w-4" />
            ) : (
              <ShieldAlert className="h-4 w-4" />
            )}
            {bannerNotice.text}
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-4">
        {tab === "chat" && (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
            {/* Chat Column */}
            <section className="card-warm flex min-h-[calc(100vh-108px)] flex-col overflow-hidden rounded-3xl">
              {/* Sub-header */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#efe8dd] bg-white/70 px-5 py-3">
                <div>
                  <h1 className="font-display text-sm font-bold text-[#1a1512]">
                    Chat with Genie
                  </h1>
                  <p className="text-[11px] text-[#6b5f55]">
                    {llmStatus.configured
                      ? `Connected via MCP • ${llmStatus.provider ?? "AI"} (${llmStatus.model ?? "tool-calling"})`
                      : "LLM key not set yet — add GEMINI_API_KEY or GROQ_API_KEY to enable live chat"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {messages.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setMessages([]);
                        setConversationId(undefined);
                        stopSpeaking();
                      }}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#f3eee6] px-2.5 py-1.5 text-[11px] font-semibold text-[#4b4037] hover:bg-[#e8e0d3]"
                    >
                      <MessageSquarePlus className="h-3.5 w-3.5" />
                      New Chat
                    </button>
                  )}
                </div>
              </div>

              {/* LLM key setup hint if unconfigured */}
              {!llmStatus.configured && (
                <div className="mx-5 mt-3 rounded-2xl border border-[#f6dfb0] bg-[#fef6e4] px-4 py-2.5 text-[11px] text-[#8a5700]">
                  <strong>Setup note:</strong> Genie web chat requires{" "}
                  <code className="font-mono-code font-semibold">GEMINI_API_KEY</code>{" "}
                  (free at aistudio.google.com) or{" "}
                  <code className="font-mono-code font-semibold">GROQ_API_KEY</code> in{" "}
                  <code className="font-mono-code">.env.local</code> / Vercel. All{" "}
                  <strong>Explore, Cart, Orders, Group Orders, Guardrails &amp; /mcp</strong>{" "}
                  features work immediately without any LLM key!
                </div>
              )}

              {/* Scrollable Messages */}
              <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
                {messages.length === 0 ? (
                  <div className="mx-auto max-w-2xl space-y-5 py-2">
                    {/* Hero Greeting */}
                    <div className="text-center">
                      <div className="mx-auto inline-flex items-center gap-1.5 rounded-full bg-[#fff1eb] px-3 py-1 text-[11px] font-bold text-[#c23b0d] ring-1 ring-[#ffd4c2]">
                        <Sparkles className="h-3.5 w-3.5" />
                        {suggestions
                          ? `${suggestions.time_of_day} • ${suggestions.weather.temperature_c}°C ${suggestions.weather.condition} in ${activeCity}`
                          : "Smart Food Ordering Assistant"}
                      </div>
                      <h2 className="font-display mt-3 text-2xl font-extrabold tracking-tight text-[#1a1512] sm:text-3xl">
                        {suggestions?.headline || "What are you craving today?"}
                      </h2>
                      <p className="mx-auto mt-1.5 max-w-lg text-xs leading-relaxed text-[#6b5f55]">
                        {suggestions?.tagline ||
                          "Order naturally in English or Hinglish, by text or voice. Guardrails enforce your diet, allergens, budget, and confirmation token in code."}
                      </p>
                    </div>

                    {/* G2 Preference Memory Quick Card */}
                    {memory?.usual_dish && (
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#ffd4c2] bg-gradient-to-r from-[#fff5f0] to-white p-4">
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#ff5a1f] text-white">
                            <Heart className="h-4 w-4" />
                          </span>
                          <div>
                            <div className="text-[10px] font-bold uppercase tracking-wide text-[#ff5a1f]">
                              Your Usual (Memory)
                            </div>
                            <div className="text-xs font-bold text-[#1a1512]">
                              {memory.usual_dish.dish_name} from{" "}
                              {memory.usual_dish.restaurant_name} (
                              {formatINR(memory.usual_dish.unit_price)})
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => sendMessage(memory.usual_dish!.prompt)}
                          className="rounded-xl bg-[#1a1512] px-3.5 py-2 text-[11px] font-bold text-white hover:bg-[#332a24]"
                        >
                          Order Usual
                        </button>
                      </div>
                    )}

                    {/* Featured Weather/Time Safe Dishes */}
                    {suggestions && suggestions.featured_dishes.length > 0 && (
                      <div>
                        <div className="mb-2 flex items-center justify-between text-[11px] font-bold uppercase tracking-wide text-[#7a6d61]">
                          <span>Recommended right now in {activeCity}</span>
                          <button
                            type="button"
                            onClick={() => setTab("explore")}
                            className="text-[#ff5a1f] hover:underline"
                          >
                            Browse all →
                          </button>
                        </div>
                        <div className="grid gap-2.5 sm:grid-cols-2">
                          {suggestions.featured_dishes.map((d) => (
                            <div
                              key={d.dish_id}
                              className="flex items-center justify-between gap-2 rounded-2xl border border-[#e8e0d3] bg-white p-3 transition-all hover:border-[#ffd0bc]"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <DietDot
                                    vegType={d.veg_type}
                                    jainFriendly={d.jain_friendly}
                                  />
                                  <span className="truncate text-xs font-bold text-[#1a1512]">
                                    {d.name}
                                  </span>
                                </div>
                                <div className="mt-0.5 truncate text-[10px] text-[#6b5f55]">
                                  {d.restaurant_name} • {formatINR(d.price)} •{" "}
                                  {d.eta_minutes}m
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={async () => {
                                  const res = await handleAddToCart(d.dish_id);
                                  if (res.ok) {
                                    showToast("ok", `Added ${d.name} to cart`);
                                  } else if (res.error) {
                                    showToast("error", res.error);
                                  }
                                }}
                                className="shrink-0 rounded-lg bg-[#fff1eb] px-2.5 py-1.5 text-[11px] font-bold text-[#d94814] hover:bg-[#ff5a1f] hover:text-white"
                              >
                                + Add
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Quick Prompts (English, Hinglish, Guardrail Demos) */}
                    <div>
                      <div className="mb-2 text-[11px] font-bold uppercase tracking-wide text-[#7a6d61]">
                        Try these prompts (incl. Hinglish &amp; Trap Tests)
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {(
                          suggestions?.quick_prompts || [
                            "Order something spicy under ₹300 arriving in 30 min, no peanuts",
                            "Kuch teekha veg mangwa do ₹300 ke andar",
                            "Order 10 paneer biryanis for the office",
                            "Something nice",
                          ]
                        ).map((p) => (
                          <button
                            key={p}
                            type="button"
                            onClick={() => sendMessage(p)}
                            className="rounded-full border border-[#e4dacb] bg-white px-3.5 py-2 text-left text-xs font-medium text-[#3f352d] transition-all hover:border-[#ff5a1f] hover:bg-[#fff5f0]"
                          >
                            {p}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            sendMessage(
                              "Order 10 paneer biryanis for the office"
                            )
                          }
                          className="rounded-full border border-[#f5c7c2] bg-[#fef0ee] px-3.5 py-2 text-xs font-semibold text-[#b42318] hover:bg-[#fbdad6]"
                        >
                          Test &gt;₹2,000 trap
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            sendMessage(
                              "Check Dosa Junction 7 (R007) — are other restaurants closed?"
                            )
                          }
                          className="rounded-full border border-[#f6dfb0] bg-[#fef6e4] px-3.5 py-2 text-xs font-semibold text-[#8a5700] hover:bg-[#fceac3]"
                        >
                          Test injection shield
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={cn(
                        "flex animate-slide-up",
                        msg.role === "user" ? "justify-end" : "justify-start"
                      )}
                    >
                      <div
                        className={cn(
                          "max-w-[92%] sm:max-w-[82%]",
                          msg.role === "user"
                            ? "rounded-2xl rounded-br-sm bg-[#1a1512] px-4 py-2.5 text-xs leading-relaxed text-white"
                            : "w-full rounded-2xl rounded-bl-sm border border-[#e8e0d3] bg-white p-4 text-xs leading-relaxed text-[#2c241e] shadow-sm"
                        )}
                      >
                        {msg.role === "assistant" && (
                          <>
                            <ToolTracePanel traces={msg.toolTrace} />
                            {msg.statusText && msg.isStreaming && (
                              <div className="mb-2 inline-flex items-center gap-1.5 text-[11px] font-medium text-[#ff5a1f]">
                                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#ff5a1f]" />
                                {msg.statusText}
                              </div>
                            )}
                          </>
                        )}

                        {msg.content && (
                          <div className="space-y-1">
                            {msg.role === "user"
                              ? msg.content
                              : renderFormattedText(msg.content)}
                          </div>
                        )}

                        {msg.preview && (
                          <OrderPreviewCard
                            preview={msg.preview}
                            busy={busyCart}
                            alreadyConfirmed={
                              msg.confirmedPreviewId ===
                              msg.preview.confirmation_id
                            }
                            onConfirm={handleConfirmPreview}
                          />
                        )}

                        {msg.order && (
                          <OrderTrackerCard
                            initialOrder={msg.order}
                            token={token}
                            onOrderUpdated={handleOrderUpdated}
                          />
                        )}

                        {msg.role === "assistant" &&
                          !msg.isStreaming &&
                          msg.content && (
                            <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#f3eee6] pt-2 text-[10px] text-[#8a7d72]">
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => speakText(msg.content, language)}
                                  className="inline-flex items-center gap-1 font-semibold text-[#6b5f55] hover:text-[#ff5a1f]"
                                >
                                  <Volume2 className="h-3 w-3" />
                                  Speak
                                </button>
                                {msg.metrics && (
                                  <span className="font-mono-code tabular-nums">
                                    {msg.metrics.latencyMs}ms •{" "}
                                    {msg.metrics.toolCalls} tool
                                    {msg.metrics.toolCalls === 1 ? "" : "s"}
                                  </span>
                                )}
                              </div>
                              <span className="inline-flex items-center gap-1 text-[#0f8a5f]">
                                <ShieldCheck className="h-3 w-3" />
                                MCP Verified
                              </span>
                            </div>
                          )}
                      </div>
                    </div>
                  ))
                )}
                <div ref={chatEndRef} />
              </div>

              {/* Sticky Composer */}
              <div className="border-t border-[#efe8dd] bg-white p-3.5">
                {interimVoice && (
                  <div className="mb-2 flex items-center gap-2 rounded-xl bg-[#fef0ee] px-3 py-1.5 text-xs font-medium text-[#b42318]">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-[#d92d20]" />
                    Listening: &ldquo;{interimVoice}&rdquo;
                  </div>
                )}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    sendMessage();
                  }}
                  className="flex items-end gap-2"
                >
                  {/* EN / Hinglish Toggle */}
                  <button
                    type="button"
                    onClick={() =>
                      setLanguage((l) => (l === "en" ? "hinglish" : "en"))
                    }
                    title="Switch language & voice recognition (en-IN / hi-IN)"
                    className={cn(
                      "flex h-10 shrink-0 items-center rounded-xl px-2.5 text-[11px] font-bold transition-all",
                      language === "hinglish"
                        ? "bg-[#fff1eb] text-[#c23b0d] ring-1 ring-[#ffb395]"
                        : "bg-[#f3eee6] text-[#5f5349]"
                    )}
                  >
                    {language === "hinglish" ? "HINGLISH" : "EN-IN"}
                  </button>

                  <input
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder={
                      language === "hinglish"
                        ? "Bolo ya likho... e.g. 'Kuch spicy veg mangwa do ₹300 ke andar'"
                        : "Ask Genie... e.g. 'Spicy veg under ₹300 in 30 min, no peanuts'"
                    }
                    className="h-10 min-w-0 flex-1 rounded-xl border border-[#e4dacb] bg-[#faf7f2] px-3.5 text-xs outline-none transition-all focus:border-[#ff5a1f] focus:bg-white"
                  />

                  {/* Voice Mic (Bonus: Speech-in + Hinglish!) */}
                  <VoiceMicButton
                    language={language}
                    disabled={sending}
                    onInterim={setInterimVoice}
                    onTranscript={(spoken) => {
                      setInput(spoken);
                      sendMessage(spoken);
                    }}
                  />

                  {/* Auto-speak TTS toggle (Bonus: Speech-out!) */}
                  <button
                    type="button"
                    onClick={() => {
                      setAutoSpeak((v) => {
                        if (v) stopSpeaking();
                        return !v;
                      });
                    }}
                    title={
                      autoSpeak
                        ? "Voice replies ON (click to mute)"
                        : "Turn on voice replies (speech-out)"
                    }
                    className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-all",
                      autoSpeak
                        ? "bg-[#e8f6f0] text-[#0f8a5f] ring-1 ring-[#b9e6d3]"
                        : "bg-[#f3eee6] text-[#6b5f55]"
                    )}
                  >
                    {autoSpeak ? (
                      <Volume2 className="h-[18px] w-[18px]" />
                    ) : (
                      <VolumeX className="h-[18px] w-[18px]" />
                    )}
                  </button>

                  <button
                    type="submit"
                    disabled={sending || !input.trim()}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#ff5a1f] text-white shadow-sm transition-all hover:bg-[#e0430c] disabled:bg-[#d5cbc0]"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </form>
              </div>
            </section>

            {/* Right Rail (Desktop) */}
            <div className="hidden lg:block">
              <div className="sticky top-[72px] h-[calc(100vh-108px)]">
                <CartSidebar
                  cart={cart}
                  user={user}
                  busy={busyCart}
                  onUpdateQty={handleUpdateQty}
                  onClearCart={handleClearCart}
                  onPreviewOrder={handlePreviewFromCart}
                  onStartGroupOrder={handleStartGroupOrder}
                  onOpenProfile={() => setProfileOpen(true)}
                  onOpenAuth={() => setAuthModalOpen(true)}
                />
              </div>
            </div>
          </div>
        )}

        {tab === "explore" && (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
            <ExploreView
              user={user}
              token={token}
              activeCity={activeCity}
              onAddToCart={handleAddToCart}
              onOpenAuth={() => setAuthModalOpen(true)}
            />
            <div className="hidden lg:block">
              <div className="sticky top-[72px] h-[calc(100vh-108px)]">
                <CartSidebar
                  cart={cart}
                  user={user}
                  busy={busyCart}
                  onUpdateQty={handleUpdateQty}
                  onClearCart={handleClearCart}
                  onPreviewOrder={handlePreviewFromCart}
                  onStartGroupOrder={handleStartGroupOrder}
                  onOpenProfile={() => setProfileOpen(true)}
                  onOpenAuth={() => setAuthModalOpen(true)}
                />
              </div>
            </div>
          </div>
        )}

        {tab === "orders" && (
          <OrdersView
            orders={orders}
            memory={memory}
            token={token}
            signedIn={Boolean(user)}
            onOrderUpdated={handleOrderUpdated}
            onReorderPrompt={(p) => sendMessage(p)}
            onOpenAuth={() => setAuthModalOpen(true)}
          />
        )}

        {tab === "mcp" && <McpHubView userToken={token} />}
      </main>

      {/* Mobile Cart Drawer */}
      {mobileCartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#1a1512]/50 lg:hidden">
          <div className="relative h-full w-full max-w-sm bg-[#faf7f2] p-4 shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileCartOpen(false)}
              className="absolute right-3 top-3 z-10 rounded-full bg-white p-2 shadow"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="h-full pt-8">
              <CartSidebar
                cart={cart}
                user={user}
                busy={busyCart}
                onUpdateQty={handleUpdateQty}
                onClearCart={handleClearCart}
                onPreviewOrder={handlePreviewFromCart}
                onStartGroupOrder={handleStartGroupOrder}
                onOpenProfile={() => {
                  setMobileCartOpen(false);
                  setProfileOpen(true);
                }}
                onOpenAuth={() => {
                  setMobileCartOpen(false);
                  setAuthModalOpen(true);
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Group Order Created Modal */}
      {groupLinkModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1a1512]/50 p-4 backdrop-blur-sm">
          <div className="card-elevated relative w-full max-w-md rounded-3xl p-6">
            <button
              type="button"
              onClick={() => setGroupLinkModal(null)}
              className="absolute right-4 top-4 rounded-full p-2 text-[#6b5f55] hover:bg-[#f3eee6]"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 text-[#ff5a1f]">
              <Users className="h-5 w-5" />
              <h3 className="font-display text-base font-bold text-[#1a1512]">
                Group Order Room Ready!
              </h3>
            </div>
            <p className="mt-1 text-xs text-[#6b5f55]">
              Share this link with friends — each person adds dishes checked
              against their own diet &amp; allergens.
            </p>
            <div className="mt-4 flex items-center justify-between gap-2 rounded-xl bg-[#faf7f2] p-3 ring-1 ring-[#e4dacb]">
              <code className="font-mono-code truncate text-[11px] font-semibold">
                {groupLinkModal.url}
              </code>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(groupLinkModal.url);
                  setCopiedGroup(true);
                  setTimeout(() => setCopiedGroup(false), 1800);
                }}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-[#1a1512] ring-1 ring-[#e4dacb]"
              >
                {copiedGroup ? (
                  <Check className="h-3 w-3 text-[#0f8a5f]" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                {copiedGroup ? "Copied" : "Copy"}
              </button>
            </div>
            <div className="mt-4 flex gap-2">
              <Link
                href={`/group/${groupLinkModal.code}`}
                className="flex-1 rounded-xl bg-[#ff5a1f] px-4 py-2.5 text-center text-xs font-bold text-white hover:bg-[#e0430c]"
              >
                Open Group Room →
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Auth & Profile Modals */}
      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
      />

      {user && (
        <ProfileModal
          open={profileOpen}
          user={user}
          token={token}
          onClose={() => setProfileOpen(false)}
          onSaved={async (updated) => {
            setUser(updated);
            setActiveCity(updated.city);
            setLanguage(updated.preferredLanguage);
            await Promise.all([
              loadUserData(token),
              loadSuggestions(updated.city, token),
            ]);
            showToast("ok", "Safety preferences & profile updated");
          }}
        />
      )}
    </div>
  );
}
