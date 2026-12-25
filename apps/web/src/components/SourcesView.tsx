"use client";

import { useState } from "react";
import {
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Plus,
  Trash2,
  Copy,
  Download,
  Play,
  Rss,
} from "lucide-react";
import { formatSourceLabel, type ConnectorRow } from "./types";

interface SourcesViewProps {
  connectors: ConnectorRow[];
  syncing: boolean;
  onSyncAll: () => void;
  onSyncOne: (id: string) => void;
  onRefresh: () => void;
  onToast: (msg: string) => void;
}

export function SourcesView({
  connectors,
  syncing,
  onSyncAll,
  onSyncOne,
  onRefresh,
  onToast,
}: SourcesViewProps) {
  const [tab, setTab] = useState<"connected" | "manual" | "rss">("connected");

  // Quick RSS add
  const [rssName, setRssName] = useState("");
  const [rssUrl, setRssUrl] = useState("");

  // Manual declarative connector builder
  const [connName, setConnName] = useState("");
  const [connType, setConnType] = useState<"rest_json" | "rss_atom" | "html_selector">("rest_json");
  const [endpoint, setEndpoint] = useState("https://hn.algolia.com/api/v1/search?tags=show_hn&hitsPerPage=10");
  const [itemsPath, setItemsPath] = useState("hits");
  const [fieldTitle, setFieldTitle] = useState("title");
  const [fieldUrl, setFieldUrl] = useState("url");
  const [fieldDesc, setFieldDesc] = useState("story_text");
  const [fieldAuthor, setFieldAuthor] = useState("author");
  const [fieldPublished, setFieldPublished] = useState("created_at");
  const [fieldPoints, setFieldPoints] = useState("points");
  const [authRef, setAuthRef] = useState("");
  const [allowPrivate, setAllowPrivate] = useState(false);
  const [preview, setPreview] = useState<Array<{ title: string; url: string; description: string }>>([]);
  const [testing, setTesting] = useState(false);
  const [testError, setTestError] = useState<string | null>(null);

  async function toggleConnector(c: ConnectorRow) {
    await fetch("/api/connectors", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: c.id, enabled: !c.enabled }),
    });
    onRefresh();
  }

  async function deleteConnector(id: string) {
    await fetch(`/api/connectors?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    onToast("Connector removed.");
    onRefresh();
  }

  async function addRss(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/connectors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: rssName.trim() || new URL(rssUrl).hostname,
        kind: "rss",
        description: `RSS/Atom feed from ${rssUrl}`,
        enabled: true,
        config: { feedUrl: rssUrl.trim(), sourceLabel: "rss", limit: 15 },
      }),
    });
    if (res.ok) {
      setRssName("");
      setRssUrl("");
      setTab("connected");
      onToast("RSS feed added. Click Sync to fetch items.");
      onRefresh();
    } else {
      const d = (await res.json().catch(() => ({}))) as { error?: string };
      onToast(d.error ?? "Failed to add RSS feed.");
    }
  }

  function buildManualConfig() {
    return {
      connectionType: connType,
      endpoint: endpoint.trim(),
      method: "GET" as const,
      headers: {},
      queryParams: {},
      authRef: authRef.trim() || null,
      itemsPath: connType === "rest_json" ? itemsPath.trim() : undefined,
      fieldMap: {
        title: fieldTitle.trim() || "title",
        url: fieldUrl.trim() || "url",
        description: fieldDesc.trim() || undefined,
        author: fieldAuthor.trim() || undefined,
        publishedAt: fieldPublished.trim() || undefined,
        points: fieldPoints.trim() || undefined,
      },
      refreshIntervalMinutes: 60,
      contentType: "article" as const,
      allowPrivateNetwork: allowPrivate,
    };
  }

  async function testManual() {
    setTesting(true);
    setTestError(null);
    setPreview([]);
    try {
      const res = await fetch("/api/connectors/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildManualConfig()),
      });
      const data = (await res.json()) as { ok?: boolean; preview?: Array<{ title: string; url: string; description: string }>; error?: string };
      if (!res.ok || !data.ok) {
        setTestError(data.error ?? "Connector test failed.");
        return;
      }
      setPreview(data.preview ?? []);
      onToast(`Preview loaded ${data.preview?.length ?? 0} item(s).`);
    } catch {
      setTestError("Network error while testing connector.");
    } finally {
      setTesting(false);
    }
  }

  async function saveManual() {
    const cfg = buildManualConfig();
    const kind = connType === "rss_atom" ? "manual_rss" : connType === "html_selector" ? "manual_html" : "manual_rest";
    const res = await fetch("/api/connectors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: connName.trim() || `Custom (${new URL(cfg.endpoint).hostname})`,
        kind,
        description: `Declarative ${connType} connector`,
        enabled: true,
        config: cfg,
      }),
    });
    if (res.ok) {
      setConnName("");
      setTab("connected");
      onToast("Custom connector saved.");
      onRefresh();
    } else {
      const d = (await res.json().catch(() => ({}))) as { error?: string };
      onToast(d.error ?? "Could not save connector.");
    }
  }

  function copyJsonConfig() {
    const json = JSON.stringify(buildManualConfig(), null, 2);
    navigator.clipboard.writeText(json).then(
      () => onToast("Copied secret-free connector JSON."),
      () => onToast("Clipboard unavailable.")
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-xl font-bold">Sources & Connectors</h1>
          <p className="text-sm" style={{ color: "var(--nx-muted)" }}>
            Built-in open APIs, RSS/Atom feeds, and secret-free declarative manual connectors.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <a href="/api/export?format=opml" className="nx-btn no-underline">
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Export OPML
          </a>
          <button type="button" onClick={onSyncAll} disabled={syncing} className="nx-btn nx-btn-primary">
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} aria-hidden="true" />
            {syncing ? "Syncing..." : "Sync All"}
          </button>
        </div>
      </div>

      <div role="tablist" aria-label="Source management" className="nx-scroll-tabs border-b" style={{ borderColor: "var(--nx-border)" }}>
        <button type="button" role="tab" aria-selected={tab === "connected"} className="nx-tab" onClick={() => setTab("connected")}>
          Connected ({connectors.length})
        </button>
        <button type="button" role="tab" aria-selected={tab === "rss"} className="nx-tab" onClick={() => setTab("rss")}>
          Quick Add RSS / Atom
        </button>
        <button type="button" role="tab" aria-selected={tab === "manual"} className="nx-tab" onClick={() => setTab("manual")}>
          Manual Connector Builder
        </button>
      </div>

      {tab === "connected" && (
        <div className="grid sm:grid-cols-2 gap-3">
          {connectors.map((c) => (
            <article key={c.id} className="nx-card p-4 flex flex-col justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold">{c.name}</h2>
                    <span className="nx-chip mt-1">{formatSourceLabel(c.kind)}</span>
                  </div>
                  <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                    <input type="checkbox" checked={c.enabled} onChange={() => toggleConnector(c)} />
                    <span>{c.enabled ? "On" : "Off"}</span>
                  </label>
                </div>
                <p className="text-xs" style={{ color: "var(--nx-muted)" }}>
                  {c.description}
                </p>
              </div>

              <div className="space-y-2 pt-2 border-t text-xs" style={{ borderColor: "var(--nx-border-subtle)" }}>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1">
                    {c.lastStatus === "error" ? (
                      <AlertCircle className="w-3.5 h-3.5 text-red-500" aria-hidden="true" />
                    ) : c.lastStatus === "ok" ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" aria-hidden="true" />
                    ) : null}
                    <span style={{ color: c.lastStatus === "error" ? "#ef4444" : "var(--nx-muted)" }}>
                      {c.lastStatus === "idle" ? "Not synced yet" : `${c.lastStatus} · ${c.itemCount} items`}
                    </span>
                  </span>
                  <div className="flex items-center gap-1">
                    <button type="button" className="nx-btn px-2 py-1 min-h-[28px] text-xs" onClick={() => onSyncOne(c.id)}>
                      <RefreshCw className="w-3 h-3" aria-hidden="true" />
                      Sync
                    </button>
                    <button
                      type="button"
                      className="nx-btn px-2 py-1 min-h-[28px] text-xs"
                      aria-label={`Delete ${c.name}`}
                      onClick={() => deleteConnector(c.id)}
                    >
                      <Trash2 className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </div>
                </div>
                {c.lastError && (
                  <p className="text-[11px] text-red-500 break-words">{c.lastError}</p>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {tab === "rss" && (
        <form onSubmit={addRss} className="nx-card p-5 space-y-4 max-w-xl">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <Rss className="w-4 h-4" style={{ color: "var(--nx-accent)" }} aria-hidden="true" />
            Subscribe to any RSS or Atom Feed
          </h2>
          <div>
            <label htmlFor="rss-url" className="block text-xs font-medium mb-1">
              Feed URL
            </label>
            <input
              id="rss-url"
              type="url"
              required
              className="nx-input"
              value={rssUrl}
              onChange={(e) => setRssUrl(e.target.value)}
              placeholder="https://blog.rust-lang.org/feed.xml"
            />
          </div>
          <div>
            <label htmlFor="rss-name" className="block text-xs font-medium mb-1">
              Display name (optional)
            </label>
            <input
              id="rss-name"
              type="text"
              className="nx-input"
              value={rssName}
              onChange={(e) => setRssName(e.target.value)}
              placeholder="Rust Blog"
            />
          </div>
          <button type="submit" className="nx-btn nx-btn-primary">
            <Plus className="w-4 h-4" aria-hidden="true" />
            Add Feed
          </button>
        </form>
      )}

      {tab === "manual" && (
        <div className="grid lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 nx-card p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold">Declarative Connector Builder</h2>
              <button type="button" onClick={copyJsonConfig} className="nx-btn text-xs">
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                Copy JSON
              </button>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="mc-name" className="block text-xs font-medium mb-1">Connector Name</label>
                <input id="mc-name" className="nx-input" value={connName} onChange={(e) => setConnName(e.target.value)} placeholder="HN Show Feed" />
              </div>
              <div>
                <label htmlFor="mc-type" className="block text-xs font-medium mb-1">Connection Type</label>
                <select id="mc-type" className="nx-input" value={connType} onChange={(e) => setConnType(e.target.value as "rest_json" | "rss_atom" | "html_selector")}>
                  <option value="rest_json">REST JSON API</option>
                  <option value="rss_atom">RSS / Atom XML</option>
                  <option value="html_selector">Permitted Static HTML</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="mc-url" className="block text-xs font-medium mb-1">Endpoint URL (SSRF-protected)</label>
              <input id="mc-url" type="url" className="nx-input font-mono text-xs" value={endpoint} onChange={(e) => setEndpoint(e.target.value)} />
            </div>

            {connType === "rest_json" && (
              <>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="mc-path" className="block text-xs font-medium mb-1">Items Path (dot path)</label>
                    <input id="mc-path" className="nx-input font-mono text-xs" value={itemsPath} onChange={(e) => setItemsPath(e.target.value)} placeholder="data.items or hits" />
                  </div>
                  <div>
                    <label htmlFor="mc-authref" className="block text-xs font-medium mb-1">Secret Reference (never inline keys)</label>
                    <input id="mc-authref" className="nx-input font-mono text-xs" value={authRef} onChange={(e) => setAuthRef(e.target.value)} placeholder="github_pat" />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label htmlFor="mc-title" className="block text-[11px] font-medium mb-1">Title field</label>
                    <input id="mc-title" className="nx-input font-mono text-xs" value={fieldTitle} onChange={(e) => setFieldTitle(e.target.value)} />
                  </div>
                  <div>
                    <label htmlFor="mc-furl" className="block text-[11px] font-medium mb-1">URL field</label>
                    <input id="mc-furl" className="nx-input font-mono text-xs" value={fieldUrl} onChange={(e) => setFieldUrl(e.target.value)} />
                  </div>
                  <div>
                    <label htmlFor="mc-desc" className="block text-[11px] font-medium mb-1">Description field</label>
                    <input id="mc-desc" className="nx-input font-mono text-xs" value={fieldDesc} onChange={(e) => setFieldDesc(e.target.value)} />
                  </div>
                  <div>
                    <label htmlFor="mc-author" className="block text-[11px] font-medium mb-1">Author field</label>
                    <input id="mc-author" className="nx-input font-mono text-xs" value={fieldAuthor} onChange={(e) => setFieldAuthor(e.target.value)} />
                  </div>
                  <div>
                    <label htmlFor="mc-pub" className="block text-[11px] font-medium mb-1">Published field</label>
                    <input id="mc-pub" className="nx-input font-mono text-xs" value={fieldPublished} onChange={(e) => setFieldPublished(e.target.value)} />
                  </div>
                  <div>
                    <label htmlFor="mc-pts" className="block text-[11px] font-medium mb-1">Points / score field</label>
                    <input id="mc-pts" className="nx-input font-mono text-xs" value={fieldPoints} onChange={(e) => setFieldPoints(e.target.value)} />
                  </div>
                </div>
              </>
            )}

            <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
              <input type="checkbox" checked={allowPrivate} onChange={(e) => setAllowPrivate(e.target.checked)} />
              <span>Allow private/local network endpoint (opt-in for self-hosted services only)</span>
            </label>

            {testError && (
              <div role="alert" className="text-xs rounded-lg p-2.5 border border-red-500/40 bg-red-500/10 text-red-500">
                {testError}
              </div>
            )}

            <div className="flex gap-2">
              <button type="button" onClick={testManual} disabled={testing} className="nx-btn">
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                {testing ? "Testing..." : "Test & Preview"}
              </button>
              <button type="button" onClick={saveManual} className="nx-btn nx-btn-primary">
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Save Connector
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 nx-card p-5 space-y-3">
            <h2 className="text-sm font-semibold">Live Card Preview</h2>
            {preview.length === 0 ? (
              <p className="text-xs" style={{ color: "var(--nx-muted)" }}>
                Run &quot;Test &amp; Preview&quot; to inspect normalized output before activating this source.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {preview.map((it, i) => (
                  <li key={`${it.url}-${i}`} className="p-3 rounded-lg border text-xs space-y-1" style={{ borderColor: "var(--nx-border)", background: "var(--nx-bg)" }}>
                    <div className="font-semibold line-clamp-1">{it.title}</div>
                    {it.description && <div className="line-clamp-2" style={{ color: "var(--nx-muted)" }}>{it.description}</div>}
                    <div className="font-mono truncate" style={{ color: "var(--nx-accent)" }}>{it.url}</div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
