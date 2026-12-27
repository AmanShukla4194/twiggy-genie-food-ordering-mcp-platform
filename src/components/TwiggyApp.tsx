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

    const segments = content
      .split(/(\*\*[^*]+\*\*|`[^`]+`)/g)
      .map((seg, idx) => {
        if (seg.startsWith("**") && seg.endsWith("**")) {
          return (
            <strong key={idx} className="font-bold text-[#0f172a]">
              {seg.slice(2, -2)}
            </strong>
          );
        }
        if (seg.startsWith("`") && seg.endsWith("`")) {
          return (
            <code
              key={idx}
              className="font-mono-code rounded bg-[#f1f5f9] px-1 py-0.5 text-[11px] text-[#0b6fa6]"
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
          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#15a0e7]" />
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

  const [conversationId, setConversationId] = useState<string | undefined>(undefined);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [interimVoice, setInterimVoice] = useState("");
  const [language, setLanguage] = useState<"en" | "hinglish">("en");
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [sending, setSending] = useState(false);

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

  const loadUserData = useCallback(async (tok?: string | null) => {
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
  }, []);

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
    showToast("ok", `Welcome, ${u.name.split(" ")[0]} (${u.diet.toUpperCase()} active)`);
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
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ city: newCity }),
      });
      if (res.ok) {
        const j = await res.json();
        setUser(j.profile);
        await loadSuggestions(newCity, token);
        showToast("ok", `Switched city to ${newCity}`);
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
            ? `Order preview ready! Total is **${formatINR(
                json.pricing.total
              )}**, which exceeds ₹2,000. Check the confirmation box below before placing.`
            : `Order preview from **${json.restaurant?.name}** — total **${formatINR(
                json.pricing.total
              )}**, ETA **${json.eta_minutes} min**. Confirm below to place your order.`,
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
          content: `Order **${placedOrder.id}** placed! Live status updates are streaming right below.`,
          toolTrace: [
            {
              id: `tr_place_${Date.now()}`,
              tool: "place_order",
              args: {
                confirmation_id: confirmationId,
                high_value_confirmed: highValueConfirmed,
              },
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
      showToast("error", "Add at least one item first to start a group order.");
      return;
    }
    setBusyCart(true);
    try {
      const res = await fetch("/api/group-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({
          restaurant_id: restId,
          title: `${user.name.split(" ")[0]}'s Group Order`,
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

      if (!res.body) throw new Error("Empty streaming response.");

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

  const hasActiveOrders = orders.some(
    (o) => o.status !== "DELIVERED" && o.status !== "CANCELLED"
  );

  return (
    <div className="flex min-h-[100dvh] flex-col">
      {/* Top Navbar — clean obsidian-slate + cerulean aesthetic */}
      <header className="sticky top-0 z-30 border-b border-[#e2e8f0] bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-2 px-3 sm:px-5">
          {/* Brand wordmark */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setTab("chat")}
              className="flex items-center gap-2"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0f172a] font-display text-sm font-extrabold tracking-tight text-white">
                tg
              </span>
              <div className="text-left leading-none">
                <span className="font-display text-[15px] font-extrabold tracking-tight text-[#0f172a]">
                  twiggy
                  <span className="text-[#15a0e7]">.genie</span>
                </span>
              </div>
            </button>

            <div className="hidden items-center gap-1 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-2 py-1 sm:flex">
              <MapPin className="h-3.5 w-3.5 text-[#15a0e7]" />
              <select
                value={activeCity}
                onChange={(e) => handleCityChange(e.target.value)}
                className="bg-transparent text-xs font-semibold text-[#0f172a] outline-none"
              >
                {CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Desktop / Tablet Nav */}
          <nav className="hidden items-center gap-1 rounded-xl bg-[#f1f5f9] p-1 md:flex">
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
                    "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all",
                    tab === item.id
                      ? "bg-white text-[#0f172a] shadow-xs"
                      : "text-[#64748b] hover:text-[#0f172a]"
                  )}
                >
                  <Icon
                    className={cn(
                      "h-3.5 w-3.5",
                      tab === item.id && "text-[#15a0e7]"
                    )}
                  />
                  <span>{item.label}</span>
                  {item.id === "orders" && hasActiveOrders && (
                    <span className="h-1.5 w-1.5 rounded-full bg-[#15a0e7]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right cluster */}
          <div className="flex items-center gap-2">
            {suggestions && (
              <div className="hidden items-center gap-1.5 rounded-lg border border-[#e2e8f0] bg-[#f8fafc] px-2.5 py-1 text-[11px] font-medium text-[#475569] xl:flex">
                <WeatherIcon className="h-3.5 w-3.5 text-[#15a0e7]" />
                <span>
                  {suggestions.weather.temperature_c}°C • {suggestions.time_of_day}
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={() => setMobileCartOpen(true)}
              aria-label="Open cart"
              className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[#e2e8f0] bg-white lg:hidden"
            >
              <ShoppingBag className="h-4 w-4 text-[#0f172a]" />
              {cart && cart.item_count > 0 && (
                <span className="absolute -right-1 -top-1 rounded-full bg-[#15a0e7] px-1.5 text-[9px] font-bold text-white">
                  {cart.item_count}
                </span>
              )}
            </button>

            {user ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setProfileOpen(true)}
                  className="flex items-center gap-2 rounded-xl border border-[#e2e8f0] bg-white py-1 pl-1.5 pr-2.5 transition-colors hover:border-[#7dd3fc]"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#0f172a] text-[11px] font-bold text-white">
                    {user.name.charAt(0).toUpperCase()}
                  </span>
                  <span className="hidden text-xs font-semibold text-[#0f172a] sm:inline">
                    {user.name.split(" ")[0]}
                  </span>
                  <span className="hidden rounded bg-[#ecfdf5] px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#047857] md:inline">
                    {user.diet}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Sign out"
                  aria-label="Sign out"
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#e2e8f0] bg-white text-[#64748b] hover:text-[#dc2626]"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="rounded-xl bg-[#15a0e7] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#0e86c7]"
              >
                {authReady ? "Sign In" : "..."}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Toast */}
      {bannerNotice && (
        <div className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 animate-slide-up md:bottom-8">
          <div
            className={cn(
              "inline-flex max-w-[92vw] items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-white shadow-xl",
              bannerNotice.type === "ok" ? "bg-[#0f172a]" : "bg-[#dc2626]"
            )}
          >
            {bannerNotice.type === "ok" ? (
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#34d399]" />
            ) : (
              <ShieldAlert className="h-4 w-4 shrink-0" />
            )}
            <span className="truncate">{bannerNotice.text}</span>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-3 pb-20 pt-3 sm:px-5 md:pb-5 md:pt-4">
        {tab === "chat" && (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
            <section className="card-clean flex h-[calc(100dvh-132px)] flex-col overflow-hidden rounded-2xl md:h-[calc(100dvh-96px)]">
              {/* Chat sub-header */}
              <div className="flex items-center justify-between gap-2 border-b border-[#e2e8f0] bg-white px-4 py-3 sm:px-5">
                <div className="min-w-0">
                  <h1 className="font-display text-sm font-bold text-[#0f172a]">
                    Genie Ordering Assistant
                  </h1>
                  <p className="truncate text-[11px] text-[#64748b]">
                    {llmStatus.configured
                      ? `Connected via MCP • ${llmStatus.provider ?? "AI"} (${llmStatus.model ?? "active"}) with auto-failover`
                      : "Set GEMINI_API_KEY in environment to enable chat"}
                  </p>
                </div>
                {messages.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setMessages([]);
                      setConversationId(undefined);
                      stopSpeaking();
                    }}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#f1f5f9] px-2.5 py-1.5 text-[11px] font-semibold text-[#334155] hover:bg-[#e2e8f0]"
                  >
                    <MessageSquarePlus className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">New Chat</span>
                  </button>
                )}
              </div>

              {!llmStatus.configured && (
                <div className="mx-4 mt-3 rounded-xl border border-[#fde68a] bg-[#fffbeb] px-3.5 py-2 text-[11px] text-[#92400e]">
                  <strong>Setup note:</strong> Add{" "}
                  <code className="font-mono-code font-semibold">GEMINI_API_KEY</code>{" "}
                  (and optional <code className="font-mono-code">GROQ_API_KEY</code>{" "}
                  backup) to enable live chat. Explore, Cart, Orders &amp;{" "}
                  <code className="font-mono-code">/mcp</code> work without it.
                </div>
              )}

              {/* Messages */}
              <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-5 sm:py-5">
                {messages.length === 0 ? (
                  <div className="mx-auto max-w-2xl space-y-5 py-2">
                    <div className="text-center">
                      <div className="mx-auto inline-flex items-center gap-1.5 rounded-full bg-[#eff8fe] px-3 py-1 text-[11px] font-semibold text-[#0b6fa6] ring-1 ring-[#bae6fd]">
                        {suggestions
                          ? `${suggestions.time_of_day} • ${suggestions.weather.temperature_c}°C ${suggestions.weather.condition} in ${activeCity}`
                          : "Smart Food Ordering over MCP"}
                      </div>
                      <h2 className="font-display mt-3 text-2xl font-extrabold tracking-tight text-[#0f172a] sm:text-3xl">
                        {suggestions?.headline || "What would you like to eat?"}
                      </h2>
                      <p className="mx-auto mt-2 max-w-lg text-xs leading-relaxed text-[#64748b] sm:text-sm">
                        {suggestions?.tagline ||
                          "Order naturally in English or Hinglish using text or voice. Dietary rules, allergens, and confirmations are verified in code."}
                      </p>
                    </div>

                    {memory?.usual_dish && (
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#bae6fd] bg-[#eff8fe] p-4">
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#15a0e7] text-white">
                            <Heart className="h-4 w-4" />
                          </span>
                          <div>
                            <div className="text-[10px] font-bold uppercase tracking-wide text-[#0b6fa6]">
                              Your Usual
                            </div>
                            <div className="text-xs font-bold text-[#0f172a]">
                              {memory.usual_dish.dish_name} from{" "}
                              {memory.usual_dish.restaurant_name} (
                              {formatINR(memory.usual_dish.unit_price)})
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => sendMessage(memory.usual_dish!.prompt)}
                          className="rounded-xl bg-[#0f172a] px-3.5 py-2 text-[11px] font-bold text-white hover:bg-[#1e293b]"
                        >
                          Reorder
                        </button>
                      </div>
                    )}

                    {suggestions && suggestions.featured_dishes.length > 0 && (
                      <div>
                        <div className="mb-2 flex items-center justify-between text-[11px] font-bold uppercase tracking-wide text-[#64748b]">
                          <span>Popular in {activeCity}</span>
                          <button
                            type="button"
                            onClick={() => setTab("explore")}
                            className="text-[#15a0e7] hover:underline"
                          >
                            View all →
                          </button>
                        </div>
                        <div className="grid gap-2.5 sm:grid-cols-2">
                          {suggestions.featured_dishes.map((d) => (
                            <div
                              key={d.dish_id}
                              className="flex items-center justify-between gap-2 rounded-xl border border-[#e2e8f0] bg-white p-3 transition-colors hover:border-[#7dd3fc]"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <DietDot
                                    vegType={d.veg_type}
                                    jainFriendly={d.jain_friendly}
                                  />
                                  <span className="truncate text-xs font-bold text-[#0f172a]">
                                    {d.name}
                                  </span>
                                </div>
                                <div className="mt-0.5 truncate text-[11px] text-[#64748b]">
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
                                  } else if (res.code === "DIFFERENT_RESTAURANT") {
                                    const okReplace = window.confirm(
                                      `Your cart currently has items from ${cart?.restaurant?.name || "another restaurant"}.\n\nReplace your cart with ${d.name} from ${d.restaurant_name}?`
                                    );
                                    if (okReplace) {
                                      const retry = await handleAddToCart(d.dish_id, true);
                                      if (retry.ok) {
                                        showToast(
                                          "ok",
                                          `Switched to ${d.restaurant_name} & added ${d.name}`
                                        );
                                      } else if (retry.error) {
                                        showToast("error", retry.error);
                                      }
                                    }
                                  } else if (res.error) {
                                    showToast("error", res.error);
                                  }
                                }}
                                className="shrink-0 rounded-lg bg-[#eff8fe] px-2.5 py-1.5 text-[11px] font-bold text-[#0b6fa6] ring-1 ring-[#bae6fd] hover:bg-[#15a0e7] hover:text-white"
                              >
                                + Add
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div>
                      <div className="mb-2 text-[11px] font-bold uppercase tracking-wide text-[#64748b]">
                        Quick Suggestions
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {(
                          suggestions?.quick_prompts || [
                            "Order something spicy under ₹300 arriving in 30 min",
                            "Kuch teekha veg mangwa do ₹300 ke andar",
                            "Get me a light lunch from a top-rated spot",
                          ]
                        ).map((p) => (
                          <button
                            key={p}
                            type="button"
                            onClick={() => sendMessage(p)}
                            className="rounded-xl border border-[#e2e8f0] bg-white px-3.5 py-2 text-left text-xs font-medium text-[#334155] transition-colors hover:border-[#15a0e7] hover:bg-[#eff8fe]"
                          >
                            {p}
                          </button>
                        ))}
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
                          "max-w-[95%] sm:max-w-[84%]",
                          msg.role === "user"
                            ? "rounded-2xl rounded-br-xs bg-[#0f172a] px-4 py-2.5 text-xs leading-relaxed text-white sm:text-[13px]"
                            : "w-full rounded-2xl rounded-bl-xs border border-[#e2e8f0] bg-white p-4 text-xs leading-relaxed text-[#1e293b] sm:text-[13px]"
                        )}
                      >
                        {msg.role === "assistant" && (
                          <>
                            <ToolTracePanel traces={msg.toolTrace} />
                            {msg.statusText && msg.isStreaming && (
                              <div className="mb-2 inline-flex items-center gap-1.5 text-[11px] font-medium text-[#15a0e7]">
                                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#15a0e7]" />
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
                            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#f1f5f9] pt-2 text-[10px] text-[#64748b]">
                              <div className="flex items-center gap-2.5">
                                <button
                                  type="button"
                                  onClick={() => speakText(msg.content, language)}
                                  className="inline-flex items-center gap-1 font-semibold text-[#475569] hover:text-[#15a0e7]"
                                >
                                  <Volume2 className="h-3 w-3" />
                                  Speak
                                </button>
                                {msg.metrics && (
                                  <span className="font-mono-code tabular-nums">
                                    {msg.metrics.provider} •{" "}
                                    {msg.metrics.latencyMs}ms •{" "}
                                    {msg.metrics.toolCalls} tool
                                    {msg.metrics.toolCalls === 1 ? "" : "s"}
                                  </span>
                                )}
                              </div>
                              <span className="inline-flex items-center gap-1 text-[#059669]">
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
              <div className="border-t border-[#e2e8f0] bg-white p-3 sm:p-3.5">
                {interimVoice && (
                  <div className="mb-2 flex items-center gap-2 rounded-xl bg-[#fef2f2] px-3 py-1.5 text-xs font-medium text-[#b91c1c]">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-[#dc2626]" />
                    Listening: &ldquo;{interimVoice}&rdquo;
                  </div>
                )}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    sendMessage();
                  }}
                  className="flex items-center gap-1.5 sm:gap-2"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setLanguage((l) => (l === "en" ? "hinglish" : "en"))
                    }
                    title="Switch voice/reply language"
                    className={cn(
                      "flex h-10 shrink-0 items-center rounded-xl px-2 text-[10px] font-bold transition-colors sm:px-2.5 sm:text-[11px]",
                      language === "hinglish"
                        ? "bg-[#eff8fe] text-[#0b6fa6] ring-1 ring-[#7dd3fc]"
                        : "bg-[#f1f5f9] text-[#475569]"
                    )}
                  >
                    {language === "hinglish" ? "HI-EN" : "EN"}
                  </button>

                  <input
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    placeholder={
                      language === "hinglish"
                        ? "Kuch spicy veg mangwa do..."
                        : "Ask Genie to order food..."
                    }
                    className="h-10 min-w-0 flex-1 rounded-xl border border-[#cbd5e1] bg-[#f8fafc] px-3 text-[16px] text-[#0f172a] outline-none transition-colors focus:border-[#15a0e7] focus:bg-white sm:text-xs"
                  />

                  <VoiceMicButton
                    language={language}
                    disabled={sending}
                    onInterim={setInterimVoice}
                    onTranscript={(spoken) => {
                      setInput(spoken);
                      sendMessage(spoken);
                    }}
                  />

                  <button
                    type="button"
                    onClick={() => {
                      setAutoSpeak((v) => {
                        if (v) stopSpeaking();
                        return !v;
                      });
                    }}
                    title={autoSpeak ? "Voice replies ON" : "Enable voice replies"}
                    className={cn(
                      "hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors sm:flex",
                      autoSpeak
                        ? "bg-[#ecfdf5] text-[#059669] ring-1 ring-[#a7f3d0]"
                        : "bg-[#f1f5f9] text-[#64748b]"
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
                    aria-label="Send message"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#15a0e7] text-white transition-colors hover:bg-[#0e86c7] disabled:bg-[#cbd5e1]"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </form>
              </div>
            </section>

            {/* Right Rail (Desktop) */}
            <div className="hidden lg:block">
              <div className="sticky top-[72px] h-[calc(100dvh-96px)]">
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
              <div className="sticky top-[72px] h-[calc(100dvh-96px)]">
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

      {/* Mobile Bottom Navigation Bar (iOS & Android thumb-friendly) */}
      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-[#e2e8f0] bg-white/95 backdrop-blur-md md:hidden">
        <div className="grid grid-cols-4 px-2 pt-1.5">
          {(
            [
              { id: "chat", label: "Genie", icon: Sparkles },
              { id: "explore", label: "Explore", icon: Compass },
              { id: "orders", label: "Orders", icon: Receipt },
              { id: "mcp", label: "MCP", icon: Plug },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={cn(
                  "flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] font-semibold transition-colors",
                  active ? "text-[#15a0e7]" : "text-[#64748b]"
                )}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Mobile / Tablet Cart Drawer */}
      {mobileCartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#0f172a]/50 lg:hidden">
          <div className="relative h-full w-full max-w-sm bg-[#f8fafc] p-4 shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileCartOpen(false)}
              className="absolute right-3 top-3 z-10 rounded-lg bg-white p-2 ring-1 ring-[#e2e8f0]"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="h-full pt-10">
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

      {/* Group Order Modal */}
      {groupLinkModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f172a]/55 p-4 backdrop-blur-xs">
          <div className="card-modal relative w-full max-w-md rounded-2xl p-6">
            <button
              type="button"
              onClick={() => setGroupLinkModal(null)}
              className="absolute right-4 top-4 rounded-lg p-2 text-[#64748b] hover:bg-[#f1f5f9]"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 text-[#15a0e7]">
              <Users className="h-5 w-5" />
              <h3 className="font-display text-base font-bold text-[#0f172a]">
                Group Order Room Ready
              </h3>
            </div>
            <p className="mt-1 text-xs text-[#64748b]">
              Share this link with friends so each person can add dishes checked
              against their own dietary profile.
            </p>
            <div className="mt-4 flex items-center justify-between gap-2 rounded-xl bg-[#f8fafc] p-3 ring-1 ring-[#e2e8f0]">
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
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-[#0f172a] ring-1 ring-[#cbd5e1]"
              >
                {copiedGroup ? (
                  <Check className="h-3 w-3 text-[#059669]" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                {copiedGroup ? "Copied" : "Copy"}
              </button>
            </div>
            <Link
              href={`/group/${groupLinkModal.code}`}
              className="mt-4 block w-full rounded-xl bg-[#15a0e7] px-4 py-2.5 text-center text-xs font-bold text-white hover:bg-[#0e86c7]"
            >
              Open Group Room →
            </Link>
          </div>
        </div>
      )}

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
            showToast("ok", "Preferences updated");
          }}
        />
      )}
    </div>
  );
}
