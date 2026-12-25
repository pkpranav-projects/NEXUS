"use client";

import { useEffect, useState } from "react";
import {
  Check,
  Copy,
  Download,
  FolderPlus,
  KeyRound,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { ACCOUNT_CAPABILITY_MATRIX, AI_PROVIDER_DEFAULTS as PROVIDER_DEFAULTS, INTENT_PRESETS, type AiProviderId } from "@nexus/shared-types";
import type { ApiTokenRow, CollectionRow, ConnectorRow, SpaceRow } from "./types";

/* ---------- SPACES VIEW ---------- */
export function SpacesView({
  spaces,
  connectors,
  activeSpaceId,
  onSelectSpace,
  onRefresh,
  onToast,
}: {
  spaces: SpaceRow[];
  connectors: ConnectorRow[];
  activeSpaceId: string | null;
  onSelectSpace: (id: string) => void;
  onRefresh: () => void;
  onToast: (msg: string) => void;
}) {
  const [name, setName] = useState("");
  const [interests, setInterests] = useState("");
  const [muted, setMuted] = useState("");

  async function createSpace(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/spaces", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: name.trim(),
        interests: interests.split(",").map((s) => s.trim()).filter(Boolean),
        mutedTopics: muted.split(",").map((s) => s.trim()).filter(Boolean),
        connectorIds: connectors.filter((c) => c.enabled).map((c) => c.id),
      }),
    });
    if (res.ok) {
      setName("");
      setInterests("");
      setMuted("");
      onToast("Space created.");
      onRefresh();
    }
  }

  function exportSpace(sp: SpaceRow) {
    const clean = {
      name: sp.name,
      description: sp.description,
      intent: sp.intent,
      interests: sp.interests,
      mutedTopics: sp.mutedTopics,
      rankingMode: sp.rankingMode,
      rankingWeights: sp.rankingWeights,
    };
    navigator.clipboard.writeText(JSON.stringify(clean, null, 2)).then(
      () => onToast(`Exported "${sp.name}" JSON (credential-free).`),
      () => onToast("Clipboard unavailable.")
    );
  }

  async function deleteSpace(id: string) {
    await fetch(`/api/spaces?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    onToast("Space deleted.");
    onRefresh();
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold">Spaces</h1>
        <p className="text-sm" style={{ color: "var(--nx-muted)" }}>
          Independent discovery workspaces with their own interests, muted topics, and ranking weights.
        </p>
      </div>

      <div className="grid sm:grid-cols-2 gap-3">
        {spaces.map((sp) => {
          const active = sp.id === activeSpaceId;
          return (
            <article key={sp.id} className="nx-card p-4 space-y-3" style={active ? { borderColor: "var(--nx-accent)" } : undefined}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-semibold text-sm">{sp.name}</h2>
                  <div className="text-xs" style={{ color: "var(--nx-muted)" }}>{sp.description || sp.intent}</div>
                </div>
                {active && <span className="nx-chip" style={{ color: "var(--nx-accent)", borderColor: "var(--nx-accent)" }}>Active</span>}
              </div>
              <div className="flex flex-wrap gap-1">
                {sp.interests.slice(0, 6).map((i) => <span key={i} className="nx-chip">#{i}</span>)}
              </div>
              <div className="flex items-center gap-1.5 pt-2 border-t" style={{ borderColor: "var(--nx-border-subtle)" }}>
                <button type="button" className="nx-btn nx-btn-primary text-xs min-h-[30px] py-1" onClick={() => onSelectSpace(sp.id)}>
                  Open Space
                </button>
                <button type="button" className="nx-btn text-xs min-h-[30px] py-1" onClick={() => exportSpace(sp)}>
                  <Copy className="w-3 h-3" aria-hidden="true" />
                  Share JSON
                </button>
                {spaces.length > 1 && (
                  <button type="button" className="nx-btn text-xs min-h-[30px] py-1 ml-auto" aria-label={`Delete ${sp.name}`} onClick={() => deleteSpace(sp.id)}>
                    <Trash2 className="w-3 h-3" aria-hidden="true" />
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      <form onSubmit={createSpace} className="nx-card p-5 space-y-3 max-w-xl">
        <h2 className="text-sm font-semibold">Create Custom Space</h2>
        <input className="nx-input" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Cybersecurity Radar" aria-label="Space name" />
        <input className="nx-input" value={interests} onChange={(e) => setInterests(e.target.value)} placeholder="Interests: cve, exploit, rust, cryptography" aria-label="Interests" />
        <input className="nx-input" value={muted} onChange={(e) => setMuted(e.target.value)} placeholder="Muted topics: crypto, web3 (optional)" aria-label="Muted topics" />
        <button type="submit" className="nx-btn nx-btn-primary">
          <Plus className="w-4 h-4" aria-hidden="true" />
          Create Space
        </button>
      </form>
    </div>
  );
}

/* ---------- COLLECTIONS VIEW ---------- */
export function CollectionsView({
  collections,
  onSelectCollection,
  onRefresh,
  onToast,
}: {
  collections: CollectionRow[];
  onSelectCollection: (id: string) => void;
  onRefresh: () => void;
  onToast: (msg: string) => void;
}) {
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [isResearch, setIsResearch] = useState(false);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/collections", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name.trim(), description: desc.trim(), isResearchFolder: isResearch }),
    });
    if (res.ok) {
      setName("");
      setDesc("");
      onToast("Collection created.");
      onRefresh();
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold">Collections & Research Folders</h1>
        <p className="text-sm" style={{ color: "var(--nx-muted)" }}>
          Organize saved discoveries, captured links, and notes across projects.
        </p>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {collections.map((c) => (
          <article key={c.id} className="nx-card p-4 space-y-2">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full shrink-0" style={{ background: c.color }} aria-hidden="true" />
              <h2 className="font-semibold text-sm truncate">{c.name}</h2>
            </div>
            <p className="text-xs line-clamp-2" style={{ color: "var(--nx-muted)" }}>{c.description || "Custom collection"}</p>
            <div className="flex items-center justify-between pt-2 border-t text-xs" style={{ borderColor: "var(--nx-border-subtle)" }}>
              <span className="font-mono" style={{ color: "var(--nx-muted)" }}>{c.itemCount} item(s)</span>
              <button type="button" className="nx-btn text-xs min-h-[28px] py-1" onClick={() => onSelectCollection(c.id)}>
                View Items
              </button>
            </div>
          </article>
        ))}
      </div>

      <form onSubmit={add} className="nx-card p-5 space-y-3 max-w-md">
        <h2 className="text-sm font-semibold flex items-center gap-1.5">
          <FolderPlus className="w-4 h-4" style={{ color: "var(--nx-accent)" }} aria-hidden="true" />
          New Collection
        </h2>
        <input className="nx-input" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Collection name" aria-label="Collection name" />
        <input className="nx-input" value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Short description (optional)" aria-label="Collection description" />
        <label className="inline-flex items-center gap-2 text-xs">
          <input type="checkbox" checked={isResearch} onChange={(e) => setIsResearch(e.target.checked)} />
          <span>Mark as Research Folder</span>
        </label>
        <button type="submit" className="nx-btn nx-btn-primary">Create Collection</button>
      </form>
    </div>
  );
}

/* ---------- ACCOUNTS CAPABILITY MATRIX ---------- */
export function AccountsView() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">External Accounts & Capabilities</h1>
        <p className="text-sm" style={{ color: "var(--nx-muted)" }}>
          Honest platform support matrix. Signing into Nexus is separate from linking optional external accounts.
        </p>
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        {ACCOUNT_CAPABILITY_MATRIX.map((row) => (
          <article key={row.platform} className="nx-card p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-semibold text-sm">{row.platform}</h2>
              <span className="nx-chip capitalize">{row.tier.replace(/_/g, " ")}</span>
            </div>
            <ul className="text-xs space-y-1 list-disc pl-4">
              {row.capabilities.map((cap) => (
                <li key={cap}>{cap}</li>
              ))}
            </ul>
            <p className="text-[11px] pt-1.5 border-t" style={{ borderColor: "var(--nx-border-subtle)", color: "var(--nx-muted)" }}>
              {row.limitations}
            </p>
          </article>
        ))}
      </div>
    </div>
  );
}

/* ---------- AI ASSISTANT (Works deterministically without AI too!) ---------- */
export function AssistantView() {
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<Array<{
    role: "user" | "assistant";
    text: string;
    mode?: string;
    sources?: Array<{ index: number; title: string; url: string; source: string }>;
  }>>([]);

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    if (!question.trim() || busy) return;
    const q = question.trim();
    setQuestion("");
    setMessages((prev) => [...prev, { role: "user", text: q }]);
    setBusy(true);
    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q }),
      });
      const data = (await res.json()) as {
        answer?: string;
        mode?: string;
        sources?: Array<{ index: number; title: string; url: string; source: string }>;
        error?: string;
      };
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          text: data.answer ?? data.error ?? "No response.",
          mode: data.mode,
          sources: data.sources,
        },
      ]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4 max-w-3xl">
      <div>
        <h1 className="text-xl font-bold flex items-center gap-2">
          <Sparkles className="w-5 h-5" style={{ color: "var(--nx-accent)" }} aria-hidden="true" />
          Ask Your Feed
        </h1>
        <p className="text-sm" style={{ color: "var(--nx-muted)" }}>
          Query your discovered feed and saved library with source citations. Works deterministically even with AI off.
        </p>
      </div>

      <div className="space-y-3 min-h-[260px]">
        {messages.length === 0 && (
          <div className="nx-card p-6 text-sm space-y-2" style={{ color: "var(--nx-muted)" }}>
            <p className="font-medium" style={{ color: "var(--nx-text)" }}>Try asking:</p>
            <div className="flex flex-wrap gap-2">
              {["local llm inference", "security vulnerabilities", "open source agents", "recent papers"].map((s) => (
                <button key={s} type="button" className="nx-btn text-xs" onClick={() => setQuestion(s)}>
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m, i) => (
          <div
            key={i}
            className={`nx-card p-4 text-sm space-y-2 ${m.role === "user" ? "ml-10" : "mr-6"}`}
            style={m.role === "user" ? { background: "var(--nx-accent-soft)" } : undefined}
          >
            <div className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: "var(--nx-muted)" }}>
              {m.role === "user" ? "You" : `Nexus · ${m.mode ?? "search"}`}
            </div>
            <div className="whitespace-pre-wrap leading-relaxed">{m.text}</div>
            {m.sources && m.sources.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-2 border-t" style={{ borderColor: "var(--nx-border-subtle)" }}>
                {m.sources.map((s) => (
                  <a key={s.index} href={s.url} target="_blank" rel="noopener noreferrer" className="nx-chip no-underline hover:underline">
                    [{s.index}] {s.source}: {s.title.slice(0, 32)}
                  </a>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      <form onSubmit={ask} className="flex gap-2">
        <input
          className="nx-input"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask across your feed and library..."
          aria-label="Ask your feed"
        />
        <button type="submit" disabled={busy} className="nx-btn nx-btn-primary shrink-0">
          <Send className="w-4 h-4" aria-hidden="true" />
          {busy ? "..." : "Ask"}
        </button>
      </form>
    </div>
  );
}

/* ---------- COMMUNITY STARTER PACKS ---------- */
export function CommunityView({ onInstallPack, onToast }: { onInstallPack: (presetId: string) => void; onToast: (msg: string) => void }) {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">Community Feed Packs</h1>
        <p className="text-sm" style={{ color: "var(--nx-muted)" }}>
          Declarative, credential-free Space presets you can inspect and install in one click.
        </p>
      </div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {INTENT_PRESETS.filter((p) => p.id !== "custom").map((pack) => (
          <article key={pack.id} className="nx-card p-4 flex flex-col justify-between gap-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-semibold text-sm">{pack.defaultSpaceName}</h2>
                <span className="nx-chip">MIT preset</span>
              </div>
              <p className="text-xs" style={{ color: "var(--nx-muted)" }}>{pack.tagline}</p>
              <div className="flex flex-wrap gap-1 pt-1">
                {pack.recommendedSources.map((s) => <span key={s} className="nx-chip font-mono">{s}</span>)}
              </div>
            </div>
            <div className="flex gap-2 pt-2 border-t" style={{ borderColor: "var(--nx-border-subtle)" }}>
              <button type="button" className="nx-btn nx-btn-primary text-xs min-h-[30px] py-1" onClick={() => onInstallPack(pack.id)}>
                Install Space
              </button>
              <button
                type="button"
                className="nx-btn text-xs min-h-[30px] py-1"
                onClick={() => {
                  navigator.clipboard.writeText(JSON.stringify(pack, null, 2)).catch(() => undefined);
                  onToast("Copied pack manifest JSON.");
                }}
              >
                Inspect JSON
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

/* ---------- AUTOMATIONS ---------- */
export function AutomationsView({ onSyncAll, syncing }: { onSyncAll: () => void; syncing: boolean }) {
  return (
    <div className="space-y-4 max-w-3xl">
      <div>
        <h1 className="text-xl font-bold">Automations & Sync</h1>
        <p className="text-sm" style={{ color: "var(--nx-muted)" }}>
          Lightweight, serverless-compatible refresh jobs and portable exports — no Redis or paid worker VM required.
        </p>
      </div>
      <div className="grid gap-3">
        <div className="nx-card p-4 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold">Manual Feed Refresh</h2>
            <p className="text-xs" style={{ color: "var(--nx-muted)" }}>Fetches all enabled connectors concurrently with rate-limit guards.</p>
          </div>
          <button type="button" onClick={onSyncAll} disabled={syncing} className="nx-btn nx-btn-primary shrink-0">
            {syncing ? "Running..." : "Run Now"}
          </button>
        </div>
        <div className="nx-card p-4 space-y-1.5">
          <h2 className="text-sm font-semibold">Scheduled Cron (Free-Tier Ready)</h2>
          <p className="text-xs" style={{ color: "var(--nx-muted)" }}>
            Configure Vercel Cron, Cloudflare Cron Triggers, or Windows Task Scheduler to ping <code className="font-mono">POST /api/connectors/sync</code> with a scoped Bearer token.
          </p>
        </div>
      </div>
    </div>
  );
}

/* ---------- SETTINGS VIEW ---------- */
export function SettingsView({ onToast, onLogout }: { onToast: (msg: string) => void; onLogout: () => void }) {
  const [theme, setTheme] = useState<"light dark" | "light" | "dark">(() => {
    if (typeof window === "undefined") return "light dark";
    return (localStorage.getItem("nexus-color-scheme") as "light dark" | "light" | "dark") || "light dark";
  });

  // AI settings
  const [aiEnabled, setAiEnabled] = useState(false);
  const [provider, setProvider] = useState<AiProviderId>("ollama");
  const [baseUrl, setBaseUrl] = useState("http://127.0.0.1:11434/v1");
  const [model, setModel] = useState("llama3.2");
  const [apiKey, setApiKey] = useState("");
  const [githubPat, setGithubPat] = useState("");
  const [hasApiKey, setHasApiKey] = useState(false);
  const [hasGithubPat, setHasGithubPat] = useState(false);
  const [consent, setConsent] = useState(false);

  // Extension / Android Tokens
  const [tokens, setTokens] = useState<ApiTokenRow[]>([]);
  const [tokenName, setTokenName] = useState("Firefox Extension");
  const [createdToken, setCreatedToken] = useState<string | null>(null);
  const [opmlText, setOpmlText] = useState("");

  useEffect(() => {
    void loadSettings();
  }, []);

  async function loadSettings() {
    const [aiRes, tokRes] = await Promise.all([fetch("/api/settings/ai"), fetch("/api/tokens")]);
    if (aiRes.ok) {
      const d = (await aiRes.json()) as {
        settings: { enabled: boolean; provider: AiProviderId; baseUrl: string; model: string; consentToSendContent: boolean };
        hasApiKey: boolean;
        hasGithubPat: boolean;
      };
      setAiEnabled(d.settings.enabled);
      setProvider(d.settings.provider === "disabled" ? "ollama" : d.settings.provider);
      setBaseUrl(d.settings.baseUrl || "");
      setModel(d.settings.model || "");
      setConsent(d.settings.consentToSendContent);
      setHasApiKey(d.hasApiKey);
      setHasGithubPat(d.hasGithubPat);
    }
    if (tokRes.ok) {
      const t = (await tokRes.json()) as { tokens: ApiTokenRow[] };
      setTokens(t.tokens);
    }
  }

  function applyTheme(next: "light dark" | "light" | "dark") {
    setTheme(next);
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) meta.setAttribute("content", next);
    try {
      if (next === "light dark") localStorage.removeItem("nexus-color-scheme");
      else localStorage.setItem("nexus-color-scheme", next);
    } catch {
      // ignore
    }
  }

  async function saveAi(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/settings/ai", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        enabled: aiEnabled,
        provider: aiEnabled ? provider : "disabled",
        baseUrl,
        model,
        consentToSendContent: consent,
        allowPrivateEndpoint: provider === "ollama" || provider === "lmstudio",
        apiKey: apiKey.trim() || undefined,
        githubPat: githubPat.trim() || undefined,
      }),
    });
    if (res.ok) {
      setApiKey("");
      setGithubPat("");
      onToast("AI & credential settings encrypted and saved.");
      void loadSettings();
    } else {
      const d = (await res.json().catch(() => ({}))) as { error?: string };
      onToast(d.error ?? "Failed to save settings.");
    }
  }

  async function createToken(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/tokens", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: tokenName.trim() || "Client Token", scopes: ["read", "capture"] }),
    });
    if (res.ok) {
      const d = (await res.json()) as { token: string };
      setCreatedToken(d.token);
      onToast("API token generated — copy it now, it is shown only once.");
      void loadSettings();
    }
  }

  async function revokeToken(id: string) {
    await fetch(`/api/tokens?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    onToast("Token revoked.");
    void loadSettings();
  }

  async function importOpml() {
    if (!opmlText.trim()) return;
    const res = await fetch("/api/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "opml", content: opmlText }),
    });
    const d = (await res.json()) as { imported?: number; error?: string };
    if (res.ok) {
      setOpmlText("");
      onToast(`Imported ${d.imported ?? 0} RSS subscription(s).`);
    } else {
      onToast(d.error ?? "Import failed.");
    }
  }

  async function deleteAccount() {
    if (!confirm("Permanently delete your Nexus account and all saved data? This cannot be undone.")) return;
    const res = await fetch("/api/account", { method: "DELETE" });
    if (res.ok) onLogout();
  }

  return (
    <div className="space-y-5 max-w-3xl">
      <div>
        <h1 className="text-xl font-bold">Settings</h1>
        <p className="text-sm" style={{ color: "var(--nx-muted)" }}>
          Appearance, optional AI providers, encrypted tokens, browser extension pairing, and data portability.
        </p>
      </div>

      {/* Theme */}
      <section className="nx-card p-5 space-y-3">
        <h2 className="text-sm font-semibold">Appearance</h2>
        <div className="flex gap-2 flex-wrap">
          {[
            { id: "light dark" as const, label: "System" },
            { id: "light" as const, label: "Light" },
            { id: "dark" as const, label: "Dark" },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => applyTheme(opt.id)}
              className={`nx-btn ${theme === opt.id ? "nx-btn-primary" : ""}`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </section>

      {/* Browser Extension / Android Token Manager */}
      <section className="nx-card p-5 space-y-3">
        <h2 className="text-sm font-semibold flex items-center gap-1.5">
          <KeyRound className="w-4 h-4" style={{ color: "var(--nx-accent)" }} aria-hidden="true" />
          Extension & Client API Tokens (<code className="font-mono text-xs">/api/v1/items</code>)
        </h2>
        <p className="text-xs" style={{ color: "var(--nx-muted)" }}>
          Generate a scoped token to pair the Firefox / Chrome / Edge extension, Android share client, or CLI.
        </p>

        <form onSubmit={createToken} className="flex gap-2 flex-wrap sm:flex-nowrap">
          <input className="nx-input" value={tokenName} onChange={(e) => setTokenName(e.target.value)} placeholder="Firefox Extension" aria-label="Token name" />
          <button type="submit" className="nx-btn nx-btn-primary shrink-0">Generate Token</button>
        </form>

        {createdToken && (
          <div className="p-3 rounded-lg border text-xs space-y-2" style={{ borderColor: "var(--nx-accent)", background: "var(--nx-accent-soft)" }}>
            <div className="font-semibold flex items-center gap-1"><Check className="w-3.5 h-3.5" aria-hidden="true" />Copy now (shown once):</div>
            <div className="flex gap-2 items-center">
              <code className="font-mono break-all flex-1">{createdToken}</code>
              <button
                type="button"
                className="nx-btn text-xs min-h-[28px] py-1"
                onClick={() => {
                  navigator.clipboard.writeText(createdToken).catch(() => undefined);
                  onToast("Token copied.");
                }}
              >
                <Copy className="w-3 h-3" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        <ul className="divide-y text-xs" style={{ borderColor: "var(--nx-border-subtle)" }}>
          {tokens.map((t) => (
            <li key={t.id} className="py-2 flex items-center justify-between gap-2">
              <div>
                <span className="font-medium">{t.name}</span>{" "}
                <code className="font-mono" style={{ color: "var(--nx-muted)" }}>{t.prefix}…</code>{" "}
                {t.revokedAt && <span className="text-red-500">(revoked)</span>}
              </div>
              {!t.revokedAt && (
                <button type="button" className="nx-btn text-xs min-h-[26px] py-0.5 px-2" onClick={() => revokeToken(t.id)}>
                  Revoke
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>

      {/* Universal AI Provider Gateway */}
      <form onSubmit={saveAi} className="nx-card p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold flex items-center gap-1.5">
            <Sparkles className="w-4 h-4" style={{ color: "var(--nx-accent)" }} aria-hidden="true" />
            AI Provider Gateway (Optional)
          </h2>
          <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
            <input type="checkbox" checked={aiEnabled} onChange={(e) => setAiEnabled(e.target.checked)} />
            <span>Enable AI</span>
          </label>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="ai-provider" className="block text-xs font-medium mb-1">Provider</label>
            <select
              id="ai-provider"
              className="nx-input"
              value={provider}
              onChange={(e) => {
                const next = e.target.value as Exclude<AiProviderId, "disabled">;
                setProvider(next);
                setBaseUrl(PROVIDER_DEFAULTS[next].baseUrl);
                setModel(PROVIDER_DEFAULTS[next].defaultModel);
              }}
            >
              {Object.entries(PROVIDER_DEFAULTS).map(([id, info]) => (
                <option key={id} value={id}>{info.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="ai-model" className="block text-xs font-medium mb-1">Model</label>
            <input id="ai-model" className="nx-input font-mono text-xs" value={model} onChange={(e) => setModel(e.target.value)} />
          </div>
        </div>

        <div>
          <label htmlFor="ai-base" className="block text-xs font-medium mb-1">Base URL</label>
          <input id="ai-base" className="nx-input font-mono text-xs" value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} />
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="ai-key" className="block text-xs font-medium mb-1">
              Provider API Key {hasApiKey ? "(stored encrypted)" : "(optional for local)"}
            </label>
            <input id="ai-key" type="password" className="nx-input" value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder={hasApiKey ? "•••••••• (leave blank to keep)" : "sk-..."} autoComplete="off" />
          </div>
          <div>
            <label htmlFor="gh-pat" className="block text-xs font-medium mb-1">
              GitHub PAT {hasGithubPat ? "(stored encrypted)" : "(raises limit to 5,000/hr)"}
            </label>
            <input id="gh-pat" type="password" className="nx-input" value={githubPat} onChange={(e) => setGithubPat(e.target.value)} placeholder={hasGithubPat ? "•••••••• (leave blank to keep)" : "ghp_..."} autoComplete="off" />
          </div>
        </div>

        <div className="flex flex-col gap-3 pt-1">
          <label className="flex items-start gap-2 text-xs cursor-pointer">
            <input type="checkbox" className="mt-0.5" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            <span>Allow sending retrieved feed snippets to the configured AI provider for Q&amp;A synthesis.</span>
          </label>

          <div>
            <button type="submit" className="nx-btn nx-btn-primary">
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              Save Encrypted Settings
            </button>
          </div>
        </div>
      </form>

      {/* Direct Downloads */}
      <section className="nx-card p-5 space-y-3">
        <h2 className="text-sm font-semibold">Download Windows App &amp; Extensions</h2>
        <div className="flex gap-2 flex-wrap">
          <a href="https://github.com/pkpranav-projects/NEXUS/releases/download/v0.3.0/Nexus_0.3.0_x64-setup.exe" target="_blank" rel="noopener noreferrer" className="nx-btn nx-btn-primary text-xs no-underline"><Download className="w-3.5 h-3.5" aria-hidden="true" />Windows Setup (.exe)</a>
          <a href="/downloads/nexus-extension-firefox.zip" download className="nx-btn text-xs no-underline"><Download className="w-3.5 h-3.5" aria-hidden="true" />Firefox (.zip)</a>
          <a href="/downloads/nexus-extension-chrome.zip" download className="nx-btn text-xs no-underline"><Download className="w-3.5 h-3.5" aria-hidden="true" />Chrome (.zip)</a>
          <a href="/downloads/nexus-extension-edge.zip" download className="nx-btn text-xs no-underline"><Download className="w-3.5 h-3.5" aria-hidden="true" />Edge (.zip)</a>
          <a href="/downloads/nexus-windows-launcher.cmd" download className="nx-btn text-xs no-underline"><Download className="w-3.5 h-3.5" aria-hidden="true" />Server Launcher (.cmd)</a>
        </div>
      </section>

      {/* Data Portability */}
      <section className="nx-card p-5 space-y-3">
        <h2 className="text-sm font-semibold">Import, Export & Privacy</h2>
        <div className="flex gap-2 flex-wrap">
          <a href="/api/export?format=json" className="nx-btn no-underline"><Download className="w-3.5 h-3.5" aria-hidden="true" />Export JSON</a>
          <a href="/api/export?format=opml" className="nx-btn no-underline"><Download className="w-3.5 h-3.5" aria-hidden="true" />Export OPML</a>
          <button type="button" onClick={deleteAccount} className="nx-btn text-red-500 border-red-500/40 ml-auto">
            Delete Account
          </button>
        </div>
        <div className="space-y-2 pt-2 border-t" style={{ borderColor: "var(--nx-border-subtle)" }}>
          <label htmlFor="opml-import" className="block text-xs font-medium">Import OPML XML</label>
          <textarea id="opml-import" rows={3} className="nx-input font-mono text-xs" value={opmlText} onChange={(e) => setOpmlText(e.target.value)} placeholder="<opml>...</opml>" />
          <button type="button" onClick={importOpml} className="nx-btn text-xs"><Upload className="w-3.5 h-3.5" aria-hidden="true" />Import Feeds</button>
        </div>
      </section>
    </div>
  );
}
