"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight, X } from "lucide-react";
import type { UserProfile } from "./types";

interface AuthDialogProps {
  open: boolean;
  initialMode: "login" | "register";
  onClose: () => void;
  onAuthenticated: (user: UserProfile) => void;
}

export function AuthDialog({ open, initialMode, onClose, onAuthenticated }: AuthDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<"login" | "register">(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setMode(initialMode);
    setError(null);
  }, [initialMode, open]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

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
          mode === "register"
            ? { email, password, displayName: displayName.trim() || undefined }
            : { email, password }
        ),
      });
      const data = (await res.json()) as { user?: UserProfile; error?: string };
      if (!res.ok || !data.user) {
        setError(data.error ?? "Unable to sign in.");
        return;
      }
      onAuthenticated(data.user);
      onClose();
    } catch {
      setError("Could not reach the Nexus server.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog ref={ref} aria-labelledby="auth-dialog-title" onClose={onClose} className="max-w-md">
      <div className="p-6 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h1 id="auth-dialog-title" className="font-serif-display text-3xl leading-none">
              {mode === "register" ? "Start your workspace" : "Welcome back"}
            </h1>
            <p className="text-xs" style={{ color: "var(--nx-muted)" }}>
              Private to your account. Free, open source, zero lock-in.
            </p>
          </div>
          <button type="button" onClick={onClose} className="nx-btn px-2 min-h-[30px]" aria-label="Close sign in dialog">
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div role="tablist" aria-label="Authentication mode" className="flex border-b" style={{ borderColor: "var(--nx-border)" }}>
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
            Sign in
          </button>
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
            Create account
          </button>
        </div>

        <form onSubmit={submit} className="space-y-3.5">
          {mode === "register" && (
            <div>
              <label htmlFor="dlg-name" className="block text-xs font-medium mb-1">
                Name
              </label>
              <input
                id="dlg-name"
                className="nx-input"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Alex Rivera"
                autoComplete="name"
              />
            </div>
          )}

          <div>
            <label htmlFor="dlg-email" className="block text-xs font-medium mb-1">
              Email
            </label>
            <input
              id="dlg-email"
              type="email"
              required
              autoFocus
              className="nx-input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@domain.com"
              autoComplete="email"
            />
          </div>

          <div>
            <label htmlFor="dlg-password" className="block text-xs font-medium mb-1">
              Password
            </label>
            <input
              id="dlg-password"
              type="password"
              required
              minLength={mode === "register" ? 8 : 1}
              className="nx-input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === "register" ? "At least 8 characters" : "••••••••"}
              autoComplete={mode === "register" ? "new-password" : "current-password"}
            />
          </div>

          {error && (
            <div role="alert" className="text-xs rounded-lg p-2.5 border border-red-500/40 bg-red-500/10 text-red-500">
              {error}
            </div>
          )}

          <button type="submit" disabled={busy} className="nx-btn nx-btn-primary w-full py-2.5 mt-1">
            {busy ? "One moment…" : mode === "register" ? "Create workspace" : "Sign in"}
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </form>
      </div>
    </dialog>
  );
}
