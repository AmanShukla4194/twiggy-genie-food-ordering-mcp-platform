"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, Lock, ShieldCheck, X } from "lucide-react";
import { ALLERGENS, CITIES, DIETS, type UserProfile } from "@/lib/constants";
import { cn } from "@/lib/utils";

type AuthMode = "login" | "signup" | "forgot" | "reset";

export function AuthModal({
  open,
  canClose = true,
  onClose,
  onAuthenticated,
}: {
  open: boolean;
  canClose?: boolean;
  onClose: () => void;
  onAuthenticated: (user: UserProfile, token: string) => void;
}) {
  const [mode, setMode] = useState<AuthMode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [resetCode, setResetCode] = useState("");
  const [name, setName] = useState("");
  const [city, setCity] = useState("Bengaluru");
  const [diet, setDiet] = useState("veg");
  const [allergens, setAllergens] = useState<string[]>([]);
  const [budget, setBudget] = useState(500);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  if (!open) return null;

  const toggleAllergen = (a: string) => {
    setAllergens((prev) =>
      prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]
    );
  };

  const resetMessages = () => {
    setError(null);
    setInfo(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    resetMessages();

    try {
      if (mode === "forgot") {
        const res = await fetch("/api/auth/forgot-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        });
        const json = await res.json();
        if (!res.ok) {
          setError(json?.error?.message || "Could not send reset code.");
          return;
        }
        setInfo(json.message);
        setMode("reset");
        return;
      }

      if (mode === "reset") {
        const res = await fetch("/api/auth/reset-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email,
            code: resetCode.trim(),
            newPassword,
          }),
        });
        const json = await res.json();
        if (!res.ok) {
          setError(json?.error?.message || "Could not reset password.");
          return;
        }
        setInfo(json.message);
        setPassword("");
        setNewPassword("");
        setResetCode("");
        setMode("login");
        return;
      }

      const endpoint = mode === "login" ? "/api/auth/login" : "/api/auth/signup";
      const payload =
        mode === "login"
          ? { email, password }
          : { name, email, password, city, diet, allergens, defaultBudget: budget };
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error?.message || "Authentication failed.");
        return;
      }
      onAuthenticated(json.user, json.token);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#0f172a]/55 p-0 backdrop-blur-xs sm:items-center sm:p-4">
      <div className="card-modal relative max-h-[94dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl sm:rounded-2xl">
        {canClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute right-4 top-4 z-10 rounded-lg p-2 text-[#64748b] transition-colors hover:bg-[#f1f5f9] hover:text-[#0f172a]"
          >
            <X className="h-4 w-4" />
          </button>
        )}

        <div className="grid md:grid-cols-5">
          {/* Left brand panel */}
          <div className="tg-dark-panel hidden flex-col justify-between p-7 text-white md:col-span-2 md:flex">
            <div>
              <div className="inline-flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#15a0e7] font-display text-sm font-extrabold text-white">
                  tg
                </span>
                <span className="font-display text-base font-bold tracking-tight">
                  twiggy<span className="text-[#59c2ed]">.genie</span>
                </span>
              </div>

              <h2 className="font-display mt-8 text-2xl font-bold leading-tight">
                Order smarter, safely across 6 cities.
              </h2>
              <p className="mt-3 text-xs leading-relaxed text-[#94a3b8]">
                Create your account to chat with Genie, sync your live cart, and
                connect your personal MCP token to Claude, Cursor, or any AI
                assistant.
              </p>

              <ul className="mt-6 space-y-2.5 text-xs text-[#cbd5e1]">
                {[
                  "Private cart & order isolation per user",
                  "Hard-coded diet & allergen protection",
                  "Two-step confirmation above ₹2,000",
                  "Instant remote MCP bearer token",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#59c2ed]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-8 flex items-center gap-1.5 text-[11px] text-[#94a3b8]">
              <Lock className="h-3.5 w-3.5 text-[#59c2ed]" />
              <span>Secured with scrypt &amp; SHA-256 tokens</span>
            </div>
          </div>

          {/* Right auth form */}
          <div className="p-6 sm:p-7 md:col-span-3">
            <div className="mb-4 md:hidden">
              <div className="inline-flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#0f172a] font-display text-xs font-extrabold text-white">
                  tg
                </span>
                <span className="font-display text-sm font-bold text-[#0f172a]">
                  twiggy<span className="text-[#15a0e7]">.genie</span>
                </span>
              </div>
            </div>

            {(mode === "forgot" || mode === "reset") && (
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  resetMessages();
                }}
                className="mb-3 inline-flex items-center gap-1 text-xs font-semibold text-[#64748b] hover:text-[#15a0e7]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Sign In
              </button>
            )}

            <h3 className="font-display text-lg font-bold text-[#0f172a]">
              {mode === "login"
                ? "Sign in to your account"
                : mode === "signup"
                  ? "Create your Twiggy account"
                  : mode === "forgot"
                    ? "Reset your password"
                    : "Enter reset code"}
            </h3>
            <p className="mt-0.5 text-xs text-[#64748b]">
              {mode === "login"
                ? "Continue chatting with Genie and manage your MCP access."
                : mode === "signup"
                  ? "Set your dietary rules once — enforced on every order and MCP call."
                  : mode === "forgot"
                    ? "We'll send a 6-digit verification code to your registered email."
                    : `Enter the 6-digit code sent to ${email} and choose a new password.`}
            </p>

            {(mode === "login" || mode === "signup") && (
              <div className="mt-4 flex rounded-xl bg-[#f1f5f9] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode("login");
                    resetMessages();
                  }}
                  className={cn(
                    "flex-1 rounded-lg py-2 text-xs font-semibold transition-all",
                    mode === "login"
                      ? "bg-white text-[#0f172a] shadow-xs"
                      : "text-[#64748b] hover:text-[#0f172a]"
                  )}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode("signup");
                    resetMessages();
                  }}
                  className={cn(
                    "flex-1 rounded-lg py-2 text-xs font-semibold transition-all",
                    mode === "signup"
                      ? "bg-white text-[#0f172a] shadow-xs"
                      : "text-[#64748b] hover:text-[#0f172a]"
                  )}
                >
                  Create Account
                </button>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
              {mode === "signup" && (
                <div>
                  <label className="text-xs font-medium text-[#334155]">
                    Full name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    className="mt-1 w-full rounded-xl border border-[#cbd5e1] bg-white px-3.5 py-2.5 text-[16px] text-[#0f172a] outline-none transition-colors focus:border-[#15a0e7] focus:ring-3 focus:ring-[#15a0e7]/15 sm:text-xs"
                  />
                </div>
              )}

              <div>
                <label className="text-xs font-medium text-[#334155]">
                  Email address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@domain.com"
                  className="mt-1 w-full rounded-xl border border-[#cbd5e1] bg-white px-3.5 py-2.5 text-[16px] text-[#0f172a] outline-none transition-colors focus:border-[#15a0e7] focus:ring-3 focus:ring-[#15a0e7]/15 sm:text-xs"
                />
              </div>

              {(mode === "login" || mode === "signup") && (
                <div>
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-[#334155]">
                      Password
                    </label>
                    {mode === "login" && (
                      <button
                        type="button"
                        onClick={() => {
                          setMode("forgot");
                          resetMessages();
                        }}
                        className="text-[11px] font-semibold text-[#15a0e7] hover:underline"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="mt-1 w-full rounded-xl border border-[#cbd5e1] bg-white px-3.5 py-2.5 text-[16px] text-[#0f172a] outline-none transition-colors focus:border-[#15a0e7] focus:ring-3 focus:ring-[#15a0e7]/15 sm:text-xs"
                  />
                </div>
              )}

              {mode === "reset" && (
                <>
                  <div>
                    <label className="text-xs font-medium text-[#334155]">
                      6-digit verification code
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="\d{6}"
                      maxLength={6}
                      required
                      value={resetCode}
                      onChange={(e) =>
                        setResetCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                      }
                      placeholder="123456"
                      className="font-mono-code mt-1 w-full rounded-xl border border-[#cbd5e1] bg-white px-3.5 py-2.5 text-[16px] tracking-[0.35em] text-[#0f172a] outline-none focus:border-[#15a0e7] sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-[#334155]">
                      New password
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="mt-1 w-full rounded-xl border border-[#cbd5e1] bg-white px-3.5 py-2.5 text-[16px] text-[#0f172a] outline-none focus:border-[#15a0e7] sm:text-xs"
                    />
                  </div>
                </>
              )}

              {mode === "signup" && (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-medium text-[#334155]">
                        City
                      </label>
                      <select
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-[#cbd5e1] bg-white px-3 py-2.5 text-[16px] outline-none focus:border-[#15a0e7] sm:text-xs"
                      >
                        {CITIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-xs font-medium text-[#334155]">
                        Default budget (₹)
                      </label>
                      <input
                        type="number"
                        min={100}
                        max={20000}
                        value={budget}
                        onChange={(e) => setBudget(Number(e.target.value))}
                        className="mt-1 w-full rounded-xl border border-[#cbd5e1] bg-white px-3 py-2.5 text-[16px] outline-none focus:border-[#15a0e7] sm:text-xs"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-medium text-[#334155]">
                      Dietary preference
                    </label>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {DIETS.map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={() => setDiet(d)}
                          className={cn(
                            "rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition-all",
                            diet === d
                              ? "bg-[#0f172a] text-white"
                              : "bg-[#f1f5f9] text-[#475569] hover:bg-[#e2e8f0]"
                          )}
                        >
                          {d}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-medium text-[#334155]">
                      Allergens to block
                    </label>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {ALLERGENS.map((a) => (
                        <button
                          key={a}
                          type="button"
                          onClick={() => toggleAllergen(a)}
                          className={cn(
                            "rounded-lg px-2.5 py-1 text-[11px] font-semibold capitalize transition-all",
                            allergens.includes(a)
                              ? "bg-[#dc2626] text-white"
                              : "bg-[#f1f5f9] text-[#475569] hover:bg-[#e2e8f0]"
                          )}
                        >
                          {a.replace("_", " ")}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {info && (
                <div className="rounded-xl bg-[#ecfdf5] px-3.5 py-2.5 text-xs font-medium text-[#047857] ring-1 ring-[#a7f3d0]">
                  {info}
                </div>
              )}

              {error && (
                <div className="rounded-xl bg-[#fef2f2] px-3.5 py-2.5 text-xs font-medium text-[#b91c1c] ring-1 ring-[#fecaca]">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#15a0e7] px-4 py-2.5 text-xs font-bold text-white transition-all hover:bg-[#0e86c7] active:scale-[0.99] disabled:opacity-50"
              >
                {busy ? (
                  "Please wait..."
                ) : mode === "login" ? (
                  <>
                    Sign In &amp; Start Ordering <ArrowRight className="h-3.5 w-3.5" />
                  </>
                ) : mode === "signup" ? (
                  <>
                    Create Account &amp; Start <ArrowRight className="h-3.5 w-3.5" />
                  </>
                ) : mode === "forgot" ? (
                  "Send Reset Code"
                ) : (
                  "Update Password"
                )}
              </button>

              <p className="flex items-center justify-center gap-1.5 pt-1 text-[11px] text-[#64748b]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#059669]" />
                Your preferences stay private and enforced in code.
              </p>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
