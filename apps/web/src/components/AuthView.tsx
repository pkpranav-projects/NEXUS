"use client";

import { useState } from "react";
import { Compass, ShieldCheck, Sparkles, Plug, ArrowRight } from "lucide-react";
import type { UserProfile } from "./types";

interface AuthViewProps {
  dbMode: string;
  onAuthenticated: (user: UserProfile) => void;
}

export function AuthView({ dbMode, onAuthenticated }: AuthViewProps) {
  const [mode, setMode] = useState<"login" | "register">("register");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const endpoint = mode === "register" ? "/api/auth/register" : "/api/auth/login";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          mode === "register" ? { email, password, displayName: displayName.trim() || undefined } : { email, password }
        ),
      });
      const data = (await res.json()) as { user?: UserProfile; error?: string };
      if (!res.ok || !data.user) {
        setError(data.error ?? "Authentication failed.");
        return;
      }
      onAuthenticated(data.user);
    } catch {
      setError("Could not reach the Nexus server.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main id="main-content" className="min-h-screen flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-5xl grid md:grid-cols-12 gap-8 items-center">
        <section className="md:col-span-7 space-y-6">
          <div className="inline-flex items-center gap-2.5">
            <img src="/icon.svg" alt="Nexus logo" className="w-9 h-9 rounded-xl" />
            <span className="text-xl font-bold tracking-tight">NEXUS</span>
            <span className="nx-chip font-mono">v0.1 · {dbMode}</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight leading-[1.12]">
            Your internet.{" "}
            <span style={{ color: "var(--nx-accent)" }}>Your intelligence.</span>
          </h1>

          <p className="text-base sm:text-lg max-w-xl" style={{ color: "var(--nx-muted)" }}>
            An open-source, AI-optional discovery workspace combining GitHub, Hacker News, arXiv, Hugging Face, RSS, and
            one-click browser capture under ranking rules you control.
          </p>

          <ul className="grid sm:grid-cols-2 gap-3 text-sm pt-2">
            <li className="nx-card p-3.5 flex gap-3 items-start">
              <Compass className="w-4 h-4 mt-0.5 shrink-0" style={{ color: "var(--nx-accent)" }} aria-hidden="true" />
              <div>
                <div className="font-semibold">Real Open Discovery</div>
                <div style={{ color: "var(--nx-muted)" }}>Official APIs & RSS with zero scraping.</div>
              </div>
            </li>
            <li className="nx-card p-3.5 flex gap-3 items-start">
              <Plug className="w-4 h-4 mt-0.5 shrink-0" style={{ color: "var(--nx-accent)" }} aria-hidden="true" />
              <div>
                <div className="font-semibold">BYO Source & Extension</div>
                <div style={{ color: "var(--nx-muted)" }}>Manual connectors + Firefox/Chrome capture API.</div>
              </div>
            </li>
            <li className="nx-card p-3.5 flex gap-3 items-start">
              <Sparkles className="w-4 h-4 mt-0.5 shrink-0" style={{ color: "var(--nx-accent)" }} aria-hidden="true" />
              <div>
                <div className="font-semibold">AI Completely Optional</div>
                <div style={{ color: "var(--nx-muted)" }}>Full ranking, search & reading work offline/no-key.</div>
              </div>
            </li>
            <li className="nx-card p-3.5 flex gap-3 items-start">
              <ShieldCheck className="w-4 h-4 mt-0.5 shrink-0" style={{ color: "var(--nx-accent)" }} aria-hidden="true" />
              <div>
                <div className="font-semibold">Local-First & Portable</div>
                <div style={{ color: "var(--nx-muted)" }}>PostgreSQL schema via PGlite or Supabase/Neon.</div>
              </div>
            </li>
          </ul>
        </section>

        <section className="md:col-span-5">
          <div className="nx-card p-6 space-y-5">
            <div role="tablist" aria-label="Authentication mode" className="flex border-b" style={{ borderColor: "var(--nx-border)" }}>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "register"}
                className="nx-tab flex-1"
                onClick={() => {
                  setMode("register");
                  setError(null);
                }}
              >
                Create Account
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "login"}
                className="nx-tab flex-1"
                onClick={() => {
                  setMode("login");
                  setError(null);
                }}
              >
                Sign In
              </button>
            </div>

            <form onSubmit={submit} className="space-y-4">
              {mode === "register" && (
                <div>
                  <label htmlFor="auth-name" className="block text-xs font-medium mb-1">
                    Display name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    className="nx-input"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Alex Rivera"
                    autoComplete="name"
                  />
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-xs font-medium mb-1">
                  Email address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  className="nx-input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                  required
                />
              </div>

              <div>
                <label htmlFor="auth-password" className="block text-xs font-medium mb-1">
                  Password
                </label>
                <input
                  id="auth-password"
                  type="password"
                  className="nx-input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === "register" ? "At least 8 characters" : "Your password"}
                  autoComplete={mode === "register" ? "new-password" : "current-password"}
                  minLength={mode === "register" ? 8 : 1}
                  required
                />
              </div>

              {error && (
                <div role="alert" className="text-xs rounded-lg p-2.5 border border-red-500/40 bg-red-500/10 text-red-500">
                  {error}
                </div>
              )}

              <button type="submit" disabled={busy} className="nx-btn nx-btn-primary w-full py-2.5">
                {busy ? "Please wait..." : mode === "register" ? "Create Nexus Workspace" : "Sign In"}
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </form>

            <p className="text-xs text-center" style={{ color: "var(--nx-muted)" }}>
              Data is stored per account with salted scrypt password hashing and encrypted secret storage.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
