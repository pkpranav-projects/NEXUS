"use client";

import { useEffect, useRef, useState } from "react";
import { INTENT_PRESETS, type IntentPresetId } from "@nexus/shared-types";
import { Check, Sparkles } from "lucide-react";

interface OnboardingDialogProps {
  open: boolean;
  onComplete: () => void;
}

const SOURCE_OPTIONS = [
  { id: "github", label: "GitHub Repositories" },
  { id: "hackernews", label: "Hacker News" },
  { id: "arxiv", label: "arXiv Papers" },
  { id: "huggingface", label: "Hugging Face Papers & Models" },
  { id: "rss", label: "RSS Engineering Blogs" },
];

export function OnboardingDialog({ open, onComplete }: OnboardingDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const [selectedIntent, setSelectedIntent] = useState<IntentPresetId>("builder");
  const [enabledKinds, setEnabledKinds] = useState<string[]>(["github", "huggingface", "hackernews", "arxiv"]);
  const [customInterests, setCustomInterests] = useState("ai, local llm, agent, mcp, nextjs, security");
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  function pickPreset(id: IntentPresetId) {
    setSelectedIntent(id);
    const p = INTENT_PRESETS.find((x) => x.id === id);
    if (p) {
      setEnabledKinds([...p.recommendedSources]);
      setCustomInterests(p.interests.join(", "));
    }
  }

  function toggleKind(kind: string) {
    setEnabledKinds((prev) => (prev.includes(kind) ? prev.filter((x) => x !== kind) : [...prev, kind]));
  }

  async function finish() {
    setSyncing(true);
    setError(null);
    try {
      const res = await fetch("/api/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          intent: selectedIntent,
          enabledKinds,
          interests: customInterests
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          syncNow: true,
        }),
      });
      if (!res.ok) {
        const d = (await res.json().catch(() => ({}))) as { error?: string };
        setError(d.error ?? "Failed to initialize your workspace.");
        return;
      }
      onComplete();
    } catch {
      setError("Network error during onboarding sync.");
    } finally {
      setSyncing(false);
    }
  }

  return (
    <dialog ref={ref} aria-labelledby="onboarding-title" className="max-w-2xl">
      <div className="flex flex-col max-h-[85vh]">
        <div className="p-5 overflow-y-auto space-y-4">
          <header className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-semibold" style={{ color: "var(--nx-accent)" }}>
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              Intent-Based Setup
            </div>
            <h1 id="onboarding-title" className="text-xl font-bold">
              What do you want Nexus to discover for you?
            </h1>
            <p className="text-sm" style={{ color: "var(--nx-muted)" }}>
              Pick a starting preset. You can add any source, create more Spaces, or change ranking rules anytime.
            </p>
          </header>

          <div className="grid sm:grid-cols-2 gap-2">
            {INTENT_PRESETS.map((preset) => {
              const active = selectedIntent === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => pickPreset(preset.id)}
                  className="text-left p-2.5 rounded-xl border transition-colors cursor-pointer"
                  style={{
                    borderColor: active ? "var(--nx-accent)" : "var(--nx-border)",
                    background: active ? "var(--nx-accent-soft)" : "var(--nx-surface)",
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm">{preset.name}</span>
                    {active && <Check className="w-4 h-4 shrink-0" style={{ color: "var(--nx-accent)" }} aria-hidden="true" />}
                  </div>
                  <div className="text-xs mt-0.5 leading-snug" style={{ color: "var(--nx-muted)" }}>
                    {preset.tagline}
                  </div>
                </button>
              );
            })}
          </div>

          <fieldset className="space-y-1.5">
            <legend className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--nx-muted)" }}>
              Starter Open Sources
            </legend>
            <div className="flex flex-wrap gap-2">
              {SOURCE_OPTIONS.map((opt) => (
                <label
                  key={opt.id}
                  className="inline-flex items-center gap-2 text-xs px-3 py-1.5 rounded-lg border cursor-pointer"
                  style={{
                    borderColor: enabledKinds.includes(opt.id) ? "var(--nx-accent)" : "var(--nx-border)",
                    background: enabledKinds.includes(opt.id) ? "var(--nx-accent-soft)" : "var(--nx-bg)",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={enabledKinds.includes(opt.id)}
                    onChange={() => toggleKind(opt.id)}
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div>
            <label htmlFor="onb-interests" className="block text-xs font-semibold uppercase tracking-wide mb-1" style={{ color: "var(--nx-muted)" }}>
              Interest Keywords (comma-separated)
            </label>
            <input
              id="onb-interests"
              type="text"
              className="nx-input"
              value={customInterests}
              onChange={(e) => setCustomInterests(e.target.value)}
              placeholder="ai, cybersecurity, rust, papers..."
            />
          </div>

          {error && (
            <div role="alert" className="text-xs rounded-lg p-2.5 border border-red-500/40 bg-red-500/10 text-red-500">
              {error}
            </div>
          )}
        </div>

        <footer
          className="px-5 py-3 flex items-center justify-end gap-2 border-t shrink-0"
          style={{ borderColor: "var(--nx-border)", background: "var(--nx-surface)" }}
        >
          <button type="button" onClick={finish} disabled={syncing} className="nx-btn nx-btn-primary">
            {syncing ? "Fetching live discoveries..." : "Launch My Feed"}
          </button>
        </footer>
      </div>
    </dialog>
  );
}
