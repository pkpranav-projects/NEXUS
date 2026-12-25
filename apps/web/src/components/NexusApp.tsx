"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Bookmark,
  Compass,
  FolderKanban,
  Flame,
  Home,
  Layers,
  Link2,
  LogOut,
  Menu,
  MessageSquareText,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  Store,
  BookMarked,
  Clock,
  Users,
  X,
  ExternalLink,
  Rows3,
  LayoutList,
  ChevronDown,
  BarChart3,
} from "lucide-react";
import { DEFAULT_RANKING_PRESETS, type RankingMode, type RankingWeights } from "@nexus/shared-types";
import { DynamicAtmosphere } from "./DynamicAtmosphere";
import { LandingPage } from "./LandingPage";
import { AuthDialog } from "./AuthDialog";
import { OnboardingDialog } from "./OnboardingDialog";
import { DiscoveryCard } from "./DiscoveryCard";
import { InsightsView } from "./InsightsView";
import { RightPanel } from "./RightPanel";
import { SourcesView } from "./SourcesView";
import {
  AccountsView,
  AssistantView,
  AutomationsView,
  CollectionsView,
  CommunityView,
  SettingsView,
  SpacesView,
} from "./SecondaryViews";
import {
  formatSourceLabel,
  type CollectionRow,
  type ConnectorRow,
  type EmergingSignal,
  type NavPage,
  type RankedItem,
  type SpaceRow,
  type UserProfile,
  type WorkspaceInsights,
} from "./types";

const PRIMARY_NAV: Array<{ id: NavPage; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: "home", label: "Feed", icon: Home },
  { id: "insights", label: "Insights", icon: BarChart3 },
  { id: "library", label: "Saved", icon: Bookmark },
  { id: "spaces", label: "Spaces", icon: Layers },
  { id: "sources", label: "Sources", icon: Link2 },
  { id: "assistant", label: "Ask", icon: MessageSquareText },
];

const MORE_NAV: Array<{ id: NavPage; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: "trending", label: "Trending", icon: Flame },
  { id: "research", label: "Papers", icon: BookMarked },
  { id: "collections", label: "Collections", icon: FolderKanban },
  { id: "discover", label: "Explore", icon: Compass },
  { id: "accounts", label: "Accounts", icon: Users },
  { id: "automations", label: "Sync", icon: Clock },
  { id: "community", label: "Packs", icon: Store },
  { id: "settings", label: "Settings", icon: Settings },
];

const ALL_NAV = [...PRIMARY_NAV, ...MORE_NAV];

export function NexusApp() {
  const [authLoading, setAuthLoading] = useState(true);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [dbMode, setDbMode] = useState("pglite");
  const [authDialogOpen, setAuthDialogOpen] = useState(false);
  const [authDialogMode, setAuthDialogMode] = useState<"login" | "register">("login");

  const [page, setPage] = useState<NavPage>("home");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [density, setDensity] = useState<"comfortable" | "compact">("comfortable");
  const [resolvedTheme, setResolvedTheme] = useState<"dark" | "light">("dark");

  const [spaces, setSpaces] = useState<SpaceRow[]>([]);
  const [activeSpaceId, setActiveSpaceId] = useState<string | null>(null);
  const [connectors, setConnectors] = useState<ConnectorRow[]>([]);
  const [collections, setCollections] = useState<CollectionRow[]>([]);
  const [activeCollectionId, setActiveCollectionId] = useState<string | null>(null);

  const [items, setItems] = useState<RankedItem[]>([]);
  const [emerging, setEmerging] = useState<EmergingSignal[]>([]);
  const [insights, setInsights] = useState<WorkspaceInsights | null>(null);
  const [duplicatesCollapsed, setDuplicatesCollapsed] = useState(0);
  const [availableSources, setAvailableSources] = useState<string[]>([]);

  const [searchQuery, setSearchQuery] = useState("");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [rankingMode, setRankingMode] = useState<RankingMode>("most_relevant");
  const [rankingWeights, setRankingWeights] = useState<RankingWeights>(DEFAULT_RANKING_PRESETS.most_relevant);

  const [loadingFeed, setLoadingFeed] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [summarizingId, setSummarizingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Dialog states (native <dialog>)
  const [selectedItem, setSelectedItem] = useState<RankedItem | null>(null);
  const [explainItem, setExplainItem] = useState<RankedItem | null>(null);
  const [captureOpen, setCaptureOpen] = useState(false);
  const [captureUrl, setCaptureUrl] = useState("");
  const [captureTitle, setCaptureTitle] = useState("");
  const [captureNote, setCaptureNote] = useState("");
  const [captureTags, setCaptureTags] = useState("");
  const [captureCollectionId, setCaptureCollectionId] = useState("");
  const [noteDraft, setNoteDraft] = useState("");
  const [tagsDraft, setTagsDraft] = useState("");

  const detailDialogRef = useRef<HTMLDialogElement>(null);
  const explainDialogRef = useRef<HTMLDialogElement>(null);
  const captureDialogRef = useRef<HTMLDialogElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3400);
  }, []);

  // Keep authenticated background synchronized with explicit Light/Dark mode
  useEffect(() => {
    const sync = () => {
      const metaVal = document.querySelector('meta[name="color-scheme"]')?.getAttribute("content");
      if (metaVal === "light" || metaVal === "dark") {
        setResolvedTheme(metaVal);
      } else {
        setResolvedTheme(window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark");
      }
    };
    sync();
    const meta = document.querySelector('meta[name="color-scheme"]');
    const mo = meta ? new MutationObserver(sync) : null;
    if (meta && mo) mo.observe(meta, { attributes: true, attributeFilter: ["content"] });
    const mq = window.matchMedia("(prefers-color-scheme: light)");
    mq.addEventListener("change", sync);
    return () => {
      mo?.disconnect();
      mq.removeEventListener("change", sync);
    };
  }, []);

  // Register PWA service worker
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
    // Check Android PWA share target query params
    const sp = new URLSearchParams(window.location.search);
    if (sp.get("capture") === "1") {
      const sharedUrl = sp.get("url") || sp.get("text") || "";
      if (/^https?:\/\//i.test(sharedUrl)) {
        setCaptureUrl(sharedUrl);
        setCaptureTitle(sp.get("title") || "");
        setCaptureOpen(true);
      }
    }
  }, []);

  // Load initial session
  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch("/api/auth/me");
        const data = (await res.json()) as { user: UserProfile | null; dbMode?: string };
        setUser(data.user);
        if (data.dbMode) setDbMode(data.dbMode);
      } finally {
        setAuthLoading(false);
      }
    })();
  }, []);

  const loadWorkspaceMeta = useCallback(async () => {
    const [spRes, coRes, clRes] = await Promise.all([
      fetch("/api/spaces"),
      fetch("/api/connectors"),
      fetch("/api/collections"),
    ]);
    if (spRes.ok) {
      const d = (await spRes.json()) as { spaces: SpaceRow[] };
      setSpaces(d.spaces);
      setActiveSpaceId((cur) => cur ?? d.spaces.find((s) => s.isDefault)?.id ?? d.spaces[0]?.id ?? null);
    }
    if (coRes.ok) {
      const d = (await coRes.json()) as { connectors: ConnectorRow[] };
      setConnectors(d.connectors);
    }
    if (clRes.ok) {
      const d = (await clRes.json()) as { collections: CollectionRow[] };
      setCollections(d.collections);
    }
  }, []);

  const loadFeed = useCallback(async () => {
    if (!user) return;
    setLoadingFeed(true);
    try {
      const qs = new URLSearchParams();
      if (activeSpaceId && (page === "home" || page === "discover")) qs.set("spaceId", activeSpaceId);
      const effectiveMode =
        page === "trending" ? "fastest_growing" : page === "research" ? "research" : rankingMode;
      qs.set("mode", effectiveMode);
      if (effectiveMode === "custom") {
        qs.set("weights", JSON.stringify(rankingWeights));
      }
      if (sourceFilter !== "all") qs.set("source", sourceFilter);
      if (page === "research") qs.set("type", "paper");
      if (page === "library") qs.set("saved", "1");
      if (activeCollectionId && page === "library") qs.set("collectionId", activeCollectionId);
      if (searchQuery.trim()) qs.set("q", searchQuery.trim());

      const res = await fetch(`/api/feed?${qs.toString()}`);
      if (res.ok) {
        const d = (await res.json()) as {
          items: RankedItem[];
          emerging: EmergingSignal[];
          insights?: WorkspaceInsights;
          duplicatesCollapsed: number;
          availableSources: string[];
        };
        setItems(d.items);
        setEmerging(d.emerging ?? []);
        if (d.insights) setInsights(d.insights);
        setDuplicatesCollapsed(d.duplicatesCollapsed ?? 0);
        setAvailableSources(d.availableSources ?? []);
      }
    } finally {
      setLoadingFeed(false);
    }
  }, [user, activeSpaceId, page, rankingMode, rankingWeights, sourceFilter, searchQuery, activeCollectionId]);

  useEffect(() => {
    if (user) void loadWorkspaceMeta();
  }, [user, loadWorkspaceMeta]);

  useEffect(() => {
    if (!user) return;
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
  }, [page, user]);

  useEffect(() => {
    if (!user) return;
    if (["home", "discover", "trending", "library", "research"].includes(page)) {
      if (!searchQuery.trim()) {
        void loadFeed();
        return;
      }
      const t = setTimeout(() => void loadFeed(), 150);
      return () => clearTimeout(t);
    }
  }, [user, page, searchQuery, loadFeed]);

  // Native <dialog> open/close synchronization
  useEffect(() => {
    const d = detailDialogRef.current;
    if (!d) return;
    if (selectedItem && !d.open) {
      setNoteDraft(selectedItem.userState.note ?? "");
      setTagsDraft((selectedItem.userState.customTags ?? []).join(", "));
      d.showModal();
    } else if (!selectedItem && d.open) {
      d.close();
    }
  }, [selectedItem]);

  useEffect(() => {
    const d = explainDialogRef.current;
    if (!d) return;
    if (explainItem && !d.open) d.showModal();
    else if (!explainItem && d.open) d.close();
  }, [explainItem]);

  useEffect(() => {
    const d = captureDialogRef.current;
    if (!d) return;
    if (captureOpen && !d.open) d.showModal();
    else if (!captureOpen && d.open) d.close();
  }, [captureOpen]);

  // Keyboard shortcuts
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "/") {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCaptureOpen(true);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  async function syncAll() {
    setSyncing(true);
    try {
      const res = await fetch("/api/connectors/sync", { method: "POST", body: "{}" });
      if (res.ok) {
        const d = (await res.json()) as { reports: Array<{ status: string; fetched: number; name: string }> };
        const total = d.reports.reduce((acc, r) => acc + r.fetched, 0);
        const errs = d.reports.filter((r) => r.status === "error").length;
        showToast(`Synced ${total} items from ${d.reports.length} source(s)${errs ? ` (${errs} warning)` : ""}.`);
        await loadWorkspaceMeta();
        await loadFeed();
      }
    } finally {
      setSyncing(false);
    }
  }

  async function syncOne(connectorId: string) {
    setSyncing(true);
    try {
      const res = await fetch("/api/connectors/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ connectorId }),
      });
      if (res.ok) {
        const d = (await res.json()) as { reports: Array<{ name: string; fetched: number; status: string; error?: string }> };
        const r = d.reports[0];
        showToast(r?.status === "error" ? `${r.name}: ${r.error}` : `Synced ${r?.fetched ?? 0} items from ${r?.name}.`);
        await loadWorkspaceMeta();
        await loadFeed();
      }
    } finally {
      setSyncing(false);
    }
  }

  async function patchItemState(itemId: string, patch: Record<string, unknown>) {
    const res = await fetch(`/api/items/${encodeURIComponent(itemId)}/state`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      const { state } = (await res.json()) as { state: RankedItem["userState"] };
      setItems((prev) =>
        patch.isHidden
          ? prev.filter((it) => it.id !== itemId)
          : prev.map((it) => (it.id === itemId ? { ...it, userState: { ...it.userState, ...state } } : it))
      );
      if (patch.isSaved === true) showToast("Saved to My Library.");
      if (patch.isHidden === true) showToast("Item hidden from feed.");
    }
  }

  async function summarizeItem(item: RankedItem) {
    setSummarizingId(item.id);
    try {
      const res = await fetch(`/api/items/${encodeURIComponent(item.id)}/summarize`, { method: "POST" });
      const d = (await res.json()) as { enrichment?: RankedItem["enrichment"]; error?: string };
      if (!res.ok) {
        showToast(d.error ?? "AI summary unavailable.");
        return;
      }
      setItems((prev) => prev.map((it) => (it.id === item.id ? { ...it, enrichment: d.enrichment } : it)));
      showToast("AI summary generated.");
    } finally {
      setSummarizingId(null);
    }
  }

  async function submitCapture(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/items", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        url: captureUrl.trim(),
        title: captureTitle.trim() || undefined,
        note: captureNote.trim() || undefined,
        tags: captureTags.split(",").map((s) => s.trim()).filter(Boolean),
        collectionIds: captureCollectionId ? [captureCollectionId] : undefined,
        client: "web",
      }),
    });
    const d = (await res.json()) as { error?: string; duplicated?: boolean };
    if (res.ok) {
      setCaptureUrl("");
      setCaptureTitle("");
      setCaptureNote("");
      setCaptureTags("");
      setCaptureCollectionId("");
      setCaptureOpen(false);
      showToast(d.duplicated ? "Already saved — updated your notes & tags." : "Captured into My Library.");
      await loadWorkspaceMeta();
      if (page === "library" || page === "home") void loadFeed();
    } else {
      showToast(d.error ?? "Could not save link.");
    }
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setItems([]);
  }

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm" style={{ color: "var(--nx-muted)" }}>
        Loading Nexus...
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <LandingPage
          onOpenAuth={(mode) => {
            setAuthDialogMode(mode);
            setAuthDialogOpen(true);
          }}
        />
        <AuthDialog
          open={authDialogOpen}
          initialMode={authDialogMode}
          onClose={() => setAuthDialogOpen(false)}
          onAuthenticated={(u) => setUser(u)}
        />
      </>
    );
  }

  const isFeedPage = ["home", "discover", "trending", "library", "research"].includes(page);
  const pageTitle =
    page === "home"
      ? spaces.find((s) => s.id === activeSpaceId)?.name ?? "Feed"
      : ALL_NAV.find((n) => n.id === page)?.label ?? "Nexus";

  return (
    <div className="min-h-screen flex relative">
      <DynamicAtmosphere progress={0.18} theme={resolvedTheme} subtle />
      <OnboardingDialog
        open={!user.onboarded}
        onComplete={async () => {
          setUser((u) => (u ? { ...u, onboarded: true } : u));
          await loadWorkspaceMeta();
          await loadFeed();
          showToast("Workspace ready with live discoveries!");
        }}
      />

      {/* Mobile overlay backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen w-60 shrink-0 border-r flex flex-col justify-between transition-transform duration-150 ${
          mobileNavOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
        style={{ background: "var(--nx-glass-strong)", backdropFilter: "blur(20px)", borderColor: "var(--nx-border)" }}
      >
        <div className="flex flex-col min-h-0 flex-1">
          <div className="h-14 px-4 flex items-center justify-between border-b shrink-0" style={{ borderColor: "var(--nx-border-subtle)" }}>
            <button
              type="button"
              onClick={() => {
                setPage("home");
                setActiveCollectionId(null);
              }}
              className="flex items-center gap-2 bg-transparent border-0 cursor-pointer p-0"
            >
              <img src="/icon.svg" alt="" className="w-7 h-7 rounded-lg" />
              <span className="font-bold tracking-tight text-base">NEXUS</span>
            </button>
            <button
              type="button"
              className="lg:hidden nx-btn px-1.5 min-h-[30px]"
              onClick={() => setMobileNavOpen(false)}
              aria-label="Close navigation"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="p-3">
            <button
              type="button"
              onClick={() => setCaptureOpen(true)}
              className="nx-btn nx-btn-primary w-full justify-between text-xs"
            >
              <span className="inline-flex items-center gap-1.5">
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                Capture URL
              </span>
              <kbd className="font-mono text-[10px] opacity-80">Ctrl+K</kbd>
            </button>
          </div>

          <nav aria-label="Primary" className="px-2 pb-4 overflow-y-auto flex-1 space-y-0.5">
            {PRIMARY_NAV.map(({ id, label, icon: Icon }) => {
              const active = page === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setPage(id);
                    if (id !== "library") setActiveCollectionId(null);
                    setMobileNavOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13.5px] font-medium cursor-pointer border-0 text-left transition-colors"
                  style={{
                    background: active ? "var(--nx-accent-soft)" : "transparent",
                    color: active ? "var(--nx-accent)" : "var(--nx-text)",
                  }}
                  aria-current={active ? "page" : undefined}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{label}</span>
                </button>
              );
            })}

            <details className="pt-3 group" open={MORE_NAV.some((m) => m.id === page) || undefined}>
              <summary
                className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] cursor-pointer list-none flex items-center justify-between select-none"
                style={{ color: "var(--nx-muted)" }}
              >
                <span>More tools</span>
                <ChevronDown className="w-3.5 h-3.5 transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <div className="pt-1 space-y-0.5">
                {MORE_NAV.map(({ id, label, icon: Icon }) => {
                  const active = page === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setPage(id);
                        setMobileNavOpen(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-[13px] font-medium cursor-pointer border-0 text-left transition-colors"
                      style={{
                        background: active ? "var(--nx-accent-soft)" : "transparent",
                        color: active ? "var(--nx-accent)" : "var(--nx-muted)",
                      }}
                      aria-current={active ? "page" : undefined}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{label}</span>
                    </button>
                  );
                })}
              </div>
            </details>
          </nav>
        </div>

        <div className="p-3 border-t space-y-2 shrink-0" style={{ borderColor: "var(--nx-border-subtle)" }}>
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="min-w-0">
              <div className="text-xs font-semibold truncate">{user.displayName}</div>
              <div className="text-[11px] truncate" style={{ color: "var(--nx-muted)" }}>
                {dbMode === "postgres" ? "Cloud synced" : "Local workspace"}
              </div>
            </div>
            <button type="button" onClick={logout} className="nx-btn px-2 min-h-[28px]" aria-label="Sign out">
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main content area */}
      <div className="flex-1 min-w-0 flex flex-col relative z-10">
        {/* Compact Sticky Top Bar */}
        <header
          className="sticky top-0 z-20 h-14 px-4 flex items-center gap-3 border-b"
          style={{
            background: "color-mix(in srgb, var(--nx-bg) 88%, transparent)",
            backdropFilter: "blur(10px)",
            borderColor: "var(--nx-border)",
          }}
        >
          <button
            type="button"
            className="lg:hidden nx-btn px-2 min-h-[34px]"
            onClick={() => setMobileNavOpen(true)}
            aria-label="Open menu"
          >
            <Menu className="w-4 h-4" aria-hidden="true" />
          </button>

          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: "var(--nx-muted)" }} aria-hidden="true" />
            <input
              ref={searchInputRef}
              type="search"
              className="nx-input pl-9 py-1.5 min-h-[34px] text-xs"
              placeholder="Search feed, papers, repos, notes... (/)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search Nexus"
            />
          </div>

          <div className="ml-auto flex items-center gap-2">
            {isFeedPage && (
              <button
                type="button"
                className="nx-btn px-2.5 min-h-[34px] text-xs hidden sm:inline-flex"
                onClick={() => setDensity((d) => (d === "comfortable" ? "compact" : "comfortable"))}
                aria-label={`Switch to ${density === "comfortable" ? "compact" : "comfortable"} view`}
              >
                {density === "comfortable" ? <Rows3 className="w-3.5 h-3.5" aria-hidden="true" /> : <LayoutList className="w-3.5 h-3.5" aria-hidden="true" />}
              </button>
            )}
            <button type="button" onClick={syncAll} disabled={syncing} className="nx-btn min-h-[34px] text-xs">
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} aria-hidden="true" />
              <span className="hidden sm:inline">{syncing ? "Syncing..." : "Sync"}</span>
            </button>
          </div>
        </header>

        <main id="main-content" className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {isFeedPage ? (
            <div className="flex gap-6 items-start">
              <section className="flex-1 min-w-0 space-y-4">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <h1 className="font-serif-display text-3xl sm:text-4xl leading-none">{pageTitle}</h1>
                    {activeCollectionId && page === "library" && (
                      <button
                        type="button"
                        onClick={() => setActiveCollectionId(null)}
                        className="text-xs underline cursor-pointer bg-transparent border-0 p-0"
                        style={{ color: "var(--nx-accent)" }}
                      >
                        Clear collection filter
                      </button>
                    )}
                  </div>
                  <span className="text-xs font-mono" style={{ color: "var(--nx-muted)" }}>
                    {items.length} item(s)
                  </span>
                </div>

                {/* Source filter chips */}
                <div className="nx-scroll-tabs pb-1" role="tablist" aria-label="Filter by source">
                  {["all", ...availableSources].map((src) => (
                    <button
                      key={src}
                      type="button"
                      role="tab"
                      aria-selected={sourceFilter === src}
                      className="nx-tab"
                      onClick={() => setSourceFilter(src)}
                    >
                      {src === "all" ? "All Sources" : formatSourceLabel(src)}
                    </button>
                  ))}
                </div>

                {loadingFeed && items.length === 0 ? (
                  <div className="space-y-3" aria-busy="true">
                    {[1, 2, 3, 4].map((n) => (
                      <div key={n} className="nx-card p-4 h-32 animate-pulse" />
                    ))}
                  </div>
                ) : items.length === 0 ? (
                  <div className="nx-card p-10 text-center space-y-3">
                    <h2 className="font-semibold text-base">No items yet</h2>
                    <p className="text-sm max-w-md mx-auto" style={{ color: "var(--nx-muted)" }}>
                      {page === "library"
                        ? "Save any discovery card or click Capture URL (Ctrl+K) to start building your personal library."
                        : "Sync your connected open sources (GitHub, Hacker News, arXiv, Hugging Face, RSS) to populate your feed."}
                    </p>
                    <div className="flex gap-2 justify-center">
                      {page === "library" ? (
                        <button type="button" className="nx-btn nx-btn-primary" onClick={() => setCaptureOpen(true)}>
                          Capture a URL
                        </button>
                      ) : (
                        <button type="button" className="nx-btn nx-btn-primary" onClick={syncAll} disabled={syncing}>
                          <RefreshCw className={`w-4 h-4 ${syncing ? "animate-spin" : ""}`} aria-hidden="true" />
                          Sync Open Sources
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {items.map((item, idx) => (
                      <div key={item.id} className="nx-card-stagger" style={{ animationDelay: `${Math.min(idx, 10) * 32}ms` }}>
                        <DiscoveryCard
                          item={item}
                          density={density}
                          onSelect={setSelectedItem}
                          onStatePatch={patchItemState}
                          onExplain={setExplainItem}
                          onSummarize={summarizeItem}
                          summarizingId={summarizingId}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <RightPanel
                mode={rankingMode}
                weights={rankingWeights}
                emerging={emerging}
                items={items}
                duplicatesCollapsed={duplicatesCollapsed}
                onModeChange={(next) => {
                  setRankingMode(next);
                  setRankingWeights(DEFAULT_RANKING_PRESETS[next]);
                }}
                onWeightChange={(key, val) => {
                  setRankingMode("custom");
                  setRankingWeights((prev) => ({ ...prev, [key]: val }));
                }}
                onResetWeights={() => {
                  setRankingMode("most_relevant");
                  setRankingWeights(DEFAULT_RANKING_PRESETS.most_relevant);
                }}
                onTopicClick={(topic) => setSearchQuery(topic)}
              />
            </div>
          ) : page === "insights" ? (
            <InsightsView
              insights={insights}
              onTopicClick={(topic) => {
                setSearchQuery(topic);
                setPage("home");
              }}
              onOpenLibrary={() => setPage("library")}
            />
          ) : page === "sources" ? (
            <SourcesView
              connectors={connectors}
              syncing={syncing}
              onSyncAll={syncAll}
              onSyncOne={syncOne}
              onRefresh={loadWorkspaceMeta}
              onToast={showToast}
            />
          ) : page === "spaces" ? (
            <SpacesView
              spaces={spaces}
              connectors={connectors}
              activeSpaceId={activeSpaceId}
              onSelectSpace={(id) => {
                setActiveSpaceId(id);
                setPage("home");
              }}
              onRefresh={loadWorkspaceMeta}
              onToast={showToast}
            />
          ) : page === "collections" ? (
            <CollectionsView
              collections={collections}
              onSelectCollection={(id) => {
                setActiveCollectionId(id);
                setPage("library");
              }}
              onRefresh={loadWorkspaceMeta}
              onToast={showToast}
            />
          ) : page === "accounts" ? (
            <AccountsView />
          ) : page === "assistant" ? (
            <AssistantView />
          ) : page === "automations" ? (
            <AutomationsView onSyncAll={syncAll} syncing={syncing} />
          ) : page === "community" ? (
            <CommunityView
              onToast={showToast}
              onInstallPack={async (presetId) => {
                const res = await fetch("/api/onboarding", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ intent: presetId, syncNow: false }),
                });
                if (res.ok) {
                  await loadWorkspaceMeta();
                  showToast("Installed preset into your workspace!");
                  setPage("home");
                }
              }}
            />
          ) : (
            <SettingsView onToast={showToast} onLogout={logout} />
          )}
        </main>
      </div>

      {/* Native <dialog>: Quick Capture URL */}
      <dialog ref={captureDialogRef} aria-labelledby="cap-title" onClose={() => setCaptureOpen(false)}>
        <form onSubmit={submitCapture} className="p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h1 id="cap-title" className="text-lg font-bold">Capture URL to Nexus</h1>
            <button type="button" className="nx-btn px-2 min-h-[30px]" onClick={() => setCaptureOpen(false)} aria-label="Close">
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
          <p className="text-xs" style={{ color: "var(--nx-muted)" }}>
            Uses the same <code className="font-mono">POST /api/v1/items</code> API as the Firefox, Chrome, Edge, and Android clients.
          </p>
          <div>
            <label htmlFor="cap-url" className="block text-xs font-medium mb-1">URL</label>
            <input id="cap-url" type="url" required className="nx-input" value={captureUrl} onChange={(e) => setCaptureUrl(e.target.value)} placeholder="https://github.com/..." autoFocus />
          </div>
          <div>
            <label htmlFor="cap-name" className="block text-xs font-medium mb-1">Title (optional — auto-fetched if blank)</label>
            <input id="cap-name" className="nx-input" value={captureTitle} onChange={(e) => setCaptureTitle(e.target.value)} />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="cap-tags" className="block text-xs font-medium mb-1">Tags (comma-separated)</label>
              <input id="cap-tags" className="nx-input" value={captureTags} onChange={(e) => setCaptureTags(e.target.value)} placeholder="ai, reading, paper" />
            </div>
            <div>
              <label htmlFor="cap-col" className="block text-xs font-medium mb-1">Collection</label>
              <select id="cap-col" className="nx-input" value={captureCollectionId} onChange={(e) => setCaptureCollectionId(e.target.value)}>
                <option value="">None</option>
                {collections.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="cap-note" className="block text-xs font-medium mb-1">Personal Note</label>
            <textarea id="cap-note" rows={3} className="nx-input" value={captureNote} onChange={(e) => setCaptureNote(e.target.value)} placeholder="Why is this worth saving?" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="nx-btn" onClick={() => setCaptureOpen(false)}>Cancel</button>
            <button type="submit" className="nx-btn nx-btn-primary">Save to Library</button>
          </div>
        </form>
      </dialog>

      {/* Native <dialog>: Item Detail & Notes */}
      <dialog ref={detailDialogRef} aria-labelledby="detail-title" onClose={() => setSelectedItem(null)}>
        {selectedItem && (
          <div className="p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <span className="nx-chip capitalize">{selectedItem.source} · {selectedItem.contentType}</span>
                <h1 id="detail-title" className="text-lg font-bold leading-snug">{selectedItem.title}</h1>
              </div>
              <button type="button" className="nx-btn px-2 min-h-[30px]" onClick={() => setSelectedItem(null)} aria-label="Close">
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {selectedItem.description && (
              <p className="text-sm leading-relaxed" style={{ color: "var(--nx-muted)" }}>{selectedItem.description}</p>
            )}

            {selectedItem.excerpt && (
              <blockquote className="text-xs p-3 rounded-lg border-l-2 italic" style={{ borderColor: "var(--nx-accent)", background: "var(--nx-surface-elevated)" }}>
                &ldquo;{selectedItem.excerpt}&rdquo;
              </blockquote>
            )}

            {selectedItem.clusterSources.length > 1 && (
              <div className="space-y-1">
                <div className="text-xs font-semibold">Also seen on:</div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedItem.clusterSources.map((s) => (
                    <a key={s.id} href={s.url} target="_blank" rel="noopener noreferrer" className="nx-chip no-underline hover:underline">
                      {s.source} <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2 pt-2 border-t" style={{ borderColor: "var(--nx-border-subtle)" }}>
              <label htmlFor="detail-note" className="block text-xs font-semibold">Personal Note</label>
              <textarea id="detail-note" rows={3} className="nx-input" value={noteDraft} onChange={(e) => setNoteDraft(e.target.value)} />
              <label htmlFor="detail-tags" className="block text-xs font-semibold">Custom Tags</label>
              <input id="detail-tags" className="nx-input" value={tagsDraft} onChange={(e) => setTagsDraft(e.target.value)} placeholder="tag1, tag2" />
            </div>

            <div className="flex items-center justify-between gap-2 pt-2">
              <a href={selectedItem.url} target="_blank" rel="noopener noreferrer" className="nx-btn no-underline">
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
                Open Source
              </a>
              <button
                type="button"
                className="nx-btn nx-btn-primary"
                onClick={async () => {
                  await patchItemState(selectedItem.id, {
                    isSaved: true,
                    note: noteDraft,
                    customTags: tagsDraft.split(",").map((t) => t.trim()).filter(Boolean),
                  });
                  showToast("Saved note and tags.");
                  setSelectedItem(null);
                }}
              >
                Save Note &amp; Tags
              </button>
            </div>
          </div>
        )}
      </dialog>

      {/* Native <dialog>: Ranking Score Breakdown */}
      <dialog ref={explainDialogRef} aria-labelledby="exp-title" onClose={() => setExplainItem(null)}>
        {explainItem && (
          <div className="p-6 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-xs font-mono" style={{ color: "var(--nx-accent)" }}>Score {explainItem.score}/100</div>
                <h1 id="exp-title" className="text-base font-bold leading-snug">{explainItem.title}</h1>
              </div>
              <button type="button" className="nx-btn px-2 min-h-[30px]" onClick={() => setExplainItem(null)} aria-label="Close">
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <ul className="space-y-2.5">
              {explainItem.scoreBreakdown.map((b) => (
                <li key={b.key} className="space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="font-semibold flex items-center gap-1.5">
                      {b.label}
                      {b.source === "ai_enhanced" && <Sparkles className="w-3 h-3" style={{ color: "var(--nx-accent)" }} aria-hidden="true" />}
                    </span>
                    <span className="font-mono">{b.contribution} pts (w={b.weight})</span>
                  </div>
                  <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "var(--nx-surface-elevated)" }}>
                    <div className="h-full rounded-full" style={{ width: `${Math.round(b.raw * 100)}%`, background: "var(--nx-accent)" }} />
                  </div>
                  <div style={{ color: "var(--nx-muted)" }}>{b.reason}</div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </dialog>

      {/* Live Region Toast */}
      <div aria-live="polite" className="fixed bottom-4 right-4 z-50 pointer-events-none">
        {toast && (
          <div
            className="pointer-events-auto text-xs font-medium px-4 py-2.5 rounded-xl border shadow-lg"
            style={{ background: "var(--nx-surface)", borderColor: "var(--nx-accent)", color: "var(--nx-text)" }}
          >
            {toast}
          </div>
        )}
      </div>
    </div>
  );
}
