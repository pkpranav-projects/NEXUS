"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Compass,
  Download,
  FileText,
  GitBranch,
  Globe,
  MessageSquare,
  Moon,
  MousePointerClick,
  Rss,
  SlidersHorizontal,
  Sparkles,
  Sun,
} from "lucide-react";
import { DynamicAtmosphere } from "./DynamicAtmosphere";
import { formatSourceLabel } from "./types";

const GITHUB_REPO_URL = "https://github.com/pkpranav-projects/NEXUS";
const GITHUB_RELEASES_URL = "https://github.com/pkpranav-projects/NEXUS/releases";
const WINDOWS_EXE_URL = "https://github.com/pkpranav-projects/NEXUS/releases/download/v0.4.1/Nexus_0.4.1_x64-setup.exe";

interface PreviewItem {
  id: string;
  source: string;
  contentType: string;
  title: string;
  description: string;
  domain: string | null;
  url: string;
  publishedAt: string | null;
  metrics: Record<string, number>;
}

interface LandingPageProps {
  onOpenAuth: (mode: "login" | "register") => void;
}

const CHAPTERS = [
  {
    num: "I",
    eyebrow: "Gather",
    title: "Eight open corners of the web, one desk.",
    body: "GitHub repositories, Hacker News, arXiv, Hugging Face, OpenAlex, DEV.to, Lobsters, and your RSS blogs flow into a single ledger. No fragile scraping. No locked algorithms.",
  },
  {
    num: "II",
    eyebrow: "Tune",
    title: "A simple dial upfront. Every lever underneath.",
    body: "Flip between Latest, Balanced, and Research whenever your mood changes. Expand the six underlying weights only when you want total mathematical control over ranking.",
  },
  {
    num: "III",
    eyebrow: "Capture",
    title: "Keep anything you cross, right from your browser.",
    body: "Read Reddit, X, LinkedIn, documentation, or blogs normally. One right-click in Firefox, Chrome, or Edge saves links and highlighted passages straight to your private library.",
  },
  {
    num: "IV",
    eyebrow: "Understand",
    title: "Intelligence that earns its keep — never forced.",
    body: "Cross-source convergence, research-to-code bridges, and debate ratios work locally with zero API keys. Plug in Ollama, Gemini, Claude, or OpenAI whenever you want briefs.",
  },
];

const FALLBACK_SAMPLE: PreviewItem[] = [
  {
    id: "sample-1",
    source: "github",
    contentType: "repository",
    title: "astral-sh / uv",
    description: "An extremely fast Python package and project manager written in Rust.",
    domain: "github.com",
    url: "https://github.com/astral-sh/uv",
    publishedAt: null,
    metrics: { stars: 48200 },
  },
  {
    id: "sample-2",
    source: "arxiv",
    contentType: "paper",
    title: "Small Language Models for On-Device Reasoning",
    description: "Structured evaluation of quantized architectures running on consumer laptops.",
    domain: "arxiv.org",
    url: "https://arxiv.org",
    publishedAt: null,
    metrics: {},
  },
  {
    id: "sample-3",
    source: "hackernews",
    contentType: "discussion",
    title: "Show HN: Calm local-first knowledge workspaces",
    description: "Engineering notes on replacing scattered tabs with user-owned feeds.",
    domain: "news.ycombinator.com",
    url: "https://news.ycombinator.com",
    publishedAt: null,
    metrics: { points: 312, comments: 148 },
  },
  {
    id: "sample-4",
    source: "huggingface",
    contentType: "paper",
    title: "Daily Papers: Sparse Attention at Long Context",
    description: "Community-highlighted preprint improving memory efficiency for local inference.",
    domain: "huggingface.co",
    url: "https://huggingface.co/papers",
    publishedAt: null,
    metrics: { upvotes: 184 },
  },
];

// Separate harmonious section-by-section palettes for DARK MODE and LIGHT MODE
// Scrolling shifts mood subtly INSIDE the chosen mode — never flips dark <-> light unexpectedly!
const DARK_PALETTES = {
  hero: {
    bg: "#081326",
    surface: "#0f203d",
    surfaceElevated: "#162d54",
    text: "#f4ebd9",
    muted: "#a9bad9",
    accent: "#88b0ff",
    accentInk: "#07142b",
    accentSoft: "rgba(136, 176, 255, 0.14)",
    border: "rgba(244, 235, 217, 0.16)",
    glass: "rgba(10, 24, 50, 0.62)",
    glassStrong: "rgba(8, 19, 38, 0.9)",
  },
  paper: {
    bg: "#0d1f3d",
    surface: "#132a52",
    surfaceElevated: "#1a3668",
    text: "#f2ece1",
    muted: "#adc0df",
    accent: "#ffd6a0",
    accentInk: "#0d1f3d",
    accentSoft: "rgba(255, 214, 160, 0.15)",
    border: "rgba(242, 236, 225, 0.17)",
    glass: "rgba(15, 34, 68, 0.64)",
    glassStrong: "rgba(13, 31, 61, 0.92)",
  },
  midnight: {
    bg: "#0a1527",
    surface: "#10203a",
    surfaceElevated: "#182d50",
    text: "#eef1f7",
    muted: "#9db0ce",
    accent: "#7dd3fc",
    accentInk: "#062030",
    accentSoft: "rgba(125, 211, 252, 0.14)",
    border: "rgba(238, 241, 247, 0.15)",
    glass: "rgba(12, 24, 46, 0.64)",
    glassStrong: "rgba(10, 21, 39, 0.92)",
  },
  blueprint: {
    bg: "#102a58",
    surface: "#16366f",
    surfaceElevated: "#1d4388",
    text: "#f7eedb",
    muted: "#c1d2ef",
    accent: "#ffd59e",
    accentInk: "#0b2047",
    accentSoft: "rgba(255, 213, 158, 0.16)",
    border: "rgba(247, 238, 219, 0.2)",
    glass: "rgba(14, 38, 84, 0.64)",
    glassStrong: "rgba(13, 35, 76, 0.92)",
  },
} as const;

const LIGHT_PALETTES = {
  hero: {
    bg: "#f6f1e7",
    surface: "#fcf9f2",
    surfaceElevated: "#ebe3d3",
    text: "#121f3b",
    muted: "#4c5a74",
    accent: "#164dd6",
    accentInk: "#faf7f0",
    accentSoft: "rgba(22, 77, 214, 0.1)",
    border: "rgba(18, 31, 59, 0.14)",
    glass: "rgba(252, 249, 242, 0.76)",
    glassStrong: "rgba(246, 241, 231, 0.94)",
  },
  paper: {
    bg: "#ebe3d3",
    surface: "#f5efe2",
    surfaceElevated: "#dfd4be",
    text: "#1b2436",
    muted: "#535d70",
    accent: "#1b45a8",
    accentInk: "#faf7f0",
    accentSoft: "rgba(27, 69, 168, 0.11)",
    border: "rgba(27, 36, 54, 0.16)",
    glass: "rgba(245, 239, 226, 0.78)",
    glassStrong: "rgba(235, 227, 211, 0.94)",
  },
  midnight: {
    bg: "#f4f2ed",
    surface: "#ffffff",
    surfaceElevated: "#e7e4dc",
    text: "#141d2e",
    muted: "#515c70",
    accent: "#0d5c8c",
    accentInk: "#f7fafc",
    accentSoft: "rgba(13, 92, 140, 0.1)",
    border: "rgba(20, 29, 46, 0.14)",
    glass: "rgba(255, 255, 255, 0.76)",
    glassStrong: "rgba(244, 242, 237, 0.94)",
  },
  blueprint: {
    bg: "#e5ecf8",
    surface: "#f3f6fc",
    surfaceElevated: "#d4dff2",
    text: "#0d1f44",
    muted: "#3f5378",
    accent: "#1342b8",
    accentInk: "#fafcff",
    accentSoft: "rgba(19, 66, 184, 0.1)",
    border: "rgba(13, 31, 68, 0.15)",
    glass: "rgba(243, 246, 252, 0.78)",
    glassStrong: "rgba(229, 236, 248, 0.94)",
  },
} as const;

export function LandingPage({ onOpenAuth }: LandingPageProps) {
  const progressBarRef = useRef<HTMLDivElement>(null);
  const chapterRefs = useRef<Array<HTMLDivElement | null>>([]);

  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [scrollPct, setScrollPct] = useState(0);
  const [scrolled, setScrolled] = useState(false);
  const [activeBand, setActiveBand] = useState<"hero" | "paper" | "midnight" | "blueprint">("hero");
  const [activeChapter, setActiveChapter] = useState(0);

  const [previewItems, setPreviewItems] = useState<PreviewItem[]>([]);
  const [previewSources, setPreviewSources] = useState<string[]>([]);
  const [sourceTab, setSourceTab] = useState("all");
  const [focusDial, setFocusDial] = useState<"latest" | "balanced" | "research">("balanced");
  const [demoClipped, setDemoClipped] = useState(false);
  const [demoAiOpen, setDemoAiOpen] = useState(false);

  // Hydrate explicit Dark / Light mode from saved preference or OS default
  useEffect(() => {
    const saved = (() => {
      try {
        return localStorage.getItem("nexus-color-scheme");
      } catch {
        return null;
      }
    })();
    if (saved === "light" || saved === "dark") {
      setTheme(saved);
    } else {
      const mq = window.matchMedia("(prefers-color-scheme: light)");
      setTheme(mq.matches ? "light" : "dark");
    }
  }, []);

  function toggleTheme() {
    const next: "dark" | "light" = theme === "dark" ? "light" : "dark";
    setTheme(next);
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) meta.setAttribute("content", next);
    try {
      localStorage.setItem("nexus-color-scheme", next);
    } catch {
      // ignore storage failure
    }
  }

  // Pull real public discoveries (zero private data!)
  useEffect(() => {
    void (async () => {
      try {
        const res = await fetch("/api/preview");
        if (res.ok) {
          const data = (await res.json()) as { live: boolean; items: PreviewItem[]; sources: string[] };
          if (data.live && data.items.length > 0) {
            setPreviewItems(data.items);
            setPreviewSources(data.sources);
          }
        }
      } catch {
        // Fallback sample cards gracefully display when DB is brand new
      }
    })();
  }, []);

  // Scroll-only atmosphere shift anchored to actual section positions + progress rail
  useEffect(() => {
    const supportsNativeScroll =
      typeof CSS !== "undefined" && CSS.supports("animation-timeline", "scroll()");
    const sectionOrder: Array<{ id: string; band: "hero" | "paper" | "midnight" | "blueprint" }> = [
      { id: "top", band: "hero" },
      { id: "how-it-works", band: "paper" },
      { id: "live-ledger", band: "midnight" },
      { id: "download", band: "blueprint" },
    ];
    const onScroll = () => {
      const y = window.scrollY;
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const pct = Math.max(0, Math.min(1, y / max));
      setScrollPct(pct);
      setScrolled(y > 32);
      if (!supportsNativeScroll && progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${pct})`;
      }
      const triggerY = window.innerHeight * 0.45;
      let nextBand: "hero" | "paper" | "midnight" | "blueprint" = "hero";
      for (const s of sectionOrder) {
        const el = document.getElementById(s.id);
        if (el && el.getBoundingClientRect().top <= triggerY) {
          nextBand = s.band;
        }
      }
      setActiveBand(nextBand);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Chapter tracking
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const idx = Number((entry.target as HTMLElement).dataset.chapter);
            if (!Number.isNaN(idx)) setActiveChapter(idx);
          }
        }
      },
      { rootMargin: "-38% 0px -38% 0px", threshold: 0.05 }
    );
    chapterRefs.current.forEach((el) => el && observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const bandPalette = useMemo(
    () => (theme === "light" ? LIGHT_PALETTES[activeBand] : DARK_PALETTES[activeBand]),
    [theme, activeBand]
  );

  const displayPool = previewItems.length > 0 ? previewItems : FALLBACK_SAMPLE;
  const filteredPreview = useMemo(() => {
    const base = sourceTab === "all" ? displayPool : displayPool.filter((i) => i.source === sourceTab);
    return base.slice(0, 6);
  }, [displayPool, sourceTab]);

  const stageItems = displayPool.slice(0, 3);
  const orderedStageItems =
    focusDial === "research"
      ? [...stageItems].sort(
          (a, b) =>
            (a.source === "arxiv" || a.source === "huggingface" ? -1 : 1) -
            (b.source === "arxiv" || b.source === "huggingface" ? -1 : 1)
        )
      : focusDial === "latest"
        ? [...stageItems].reverse()
        : stageItems;

  const effectiveSources = previewSources.length > 0 ? previewSources : ["github", "hackernews", "arxiv", "huggingface"];

  return (
    <div
      className="min-h-screen relative overflow-x-clip nx-editorial-bg"
      style={
        {
          backgroundColor: bandPalette.bg,
          color: bandPalette.text,
          "--nx-bg": bandPalette.bg,
          "--nx-surface": bandPalette.surface,
          "--nx-surface-elevated": bandPalette.surfaceElevated,
          "--nx-text": bandPalette.text,
          "--nx-muted": bandPalette.muted,
          "--nx-accent": bandPalette.accent,
          "--nx-accent-ink": bandPalette.accentInk,
          "--nx-accent-soft": bandPalette.accentSoft,
          "--nx-border": bandPalette.border,
          "--nx-glass": bandPalette.glass,
          "--nx-glass-strong": bandPalette.glassStrong,
        } as React.CSSProperties
      }
    >
      {/* Pure scroll-driven meridian background (NO cursor reaction) */}
      <DynamicAtmosphere progress={scrollPct} theme={theme} />

      {/* Scroll Progress Rail */}
      <div
        ref={progressBarRef}
        aria-hidden="true"
        className="nx-scroll-rail fixed top-0 left-0 right-0 h-[2px] z-50 origin-left"
        style={{ background: "var(--nx-accent)", transform: "scaleX(0)" }}
      />

      {/* Minimal Top Bar — NO login wall, explicit Dark/Light toggle, GitHub link */}
      <header
        className="fixed top-0 left-0 right-0 z-40 transition-all duration-300"
        style={{
          background: scrolled ? "var(--nx-glass-strong)" : "transparent",
          backdropFilter: scrolled ? "blur(18px) saturate(135%)" : "none",
          WebkitBackdropFilter: scrolled ? "blur(18px) saturate(135%)" : "none",
          borderBottom: scrolled ? "1px solid var(--nx-border)" : "1px solid transparent",
        }}
      >
        <nav aria-label="Site navigation" className="max-w-6xl mx-auto px-5 h-16 flex items-center justify-between gap-4">
          <a href="#top" className="flex items-center gap-2.5 no-underline text-inherit">
            <img src="/icon.svg" alt="" className="w-6 h-6 rounded-md" />
            <span className="font-semibold tracking-tight text-sm">Nexus</span>
            <span className="hidden sm:inline font-mono text-[10px] opacity-60 tracking-widest uppercase">v0.4</span>
          </a>

          <div className="hidden md:flex items-center gap-6 text-[13px]" style={{ color: "var(--nx-muted)" }}>
            <a href="#how-it-works" className="hover:text-[var(--nx-text)] transition-colors no-underline text-inherit">
              How it works
            </a>
            <a href="#live-ledger" className="hover:text-[var(--nx-text)] transition-colors no-underline text-inherit">
              Live ledger
            </a>
            <a href="#download" className="hover:text-[var(--nx-text)] transition-colors no-underline text-inherit">
              Download
            </a>
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[var(--nx-text)] transition-colors no-underline text-inherit inline-flex items-center gap-1"
            >
              <GitBranch className="w-3.5 h-3.5" aria-hidden="true" />
              GitHub
            </a>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="nx-btn px-2.5 min-h-[32px] border-transparent bg-transparent"
              aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
              title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            >
              {theme === "dark" ? (
                <Sun className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth("login")}
              className="nx-btn border-transparent bg-transparent text-xs px-3 min-h-[32px]"
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth("register")}
              className="nx-btn nx-btn-primary text-xs px-4 min-h-[32px]"
            >
              Get started
            </button>
          </div>
        </nav>
      </header>

      <main id="main-content" className="relative z-10">
        {/* ================= 01 · POSTER-CONFIDENT EDITORIAL HERO ================= */}
        <section id="top" className="max-w-6xl mx-auto px-5 pt-32 sm:pt-40 pb-24 min-h-[92vh] flex flex-col justify-between">
          <div className="grid lg:grid-cols-12 gap-10 items-end">
            <div className="lg:col-span-8 space-y-6 nx-enter">
              <p className="font-mono text-[11px] uppercase tracking-[0.2em]" style={{ color: "var(--nx-muted)" }}>
                Made by P K PRANAV · Open Source · MIT · v0.4
              </p>

              <h1 className="font-serif-display text-6xl sm:text-8xl leading-[0.94] tracking-tight">
                Read the open web.
                <br />
                <em className="italic" style={{ color: "var(--nx-accent)" }}>
                  Without the noise.
                </em>
              </h1>

              <p className="text-base sm:text-lg max-w-xl leading-relaxed" style={{ color: "var(--nx-muted)" }}>
                Nexus gathers open APIs, papers, code, and blogs into a single calm workspace — and lets you clip anything else straight from Firefox, Chrome, or Edge.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <a href="#download" className="nx-btn nx-btn-primary px-6 py-2.5 text-sm min-h-[44px] no-underline">
                  <Download className="w-4 h-4" aria-hidden="true" />
                  Download Nexus
                </a>
                <a
                  href={GITHUB_REPO_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="nx-btn px-5 py-2.5 text-sm min-h-[44px] no-underline"
                >
                  <GitBranch className="w-4 h-4" aria-hidden="true" />
                  View on GitHub
                </a>
                <button
                  type="button"
                  onClick={() => onOpenAuth("register")}
                  className="nx-btn px-5 py-2.5 text-sm min-h-[44px]"
                >
                  Open web app
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Asymmetric open hairline ledger column */}
            <aside className="lg:col-span-4 space-y-0 border-t nx-enter" style={{ borderColor: "var(--nx-border)" }}>
              <div className="py-2.5 flex justify-between font-mono text-[10px] uppercase tracking-[0.16em]" style={{ color: "var(--nx-muted)" }}>
                <span>Live Wire</span>
                <span>{previewItems.length > 0 ? `${previewItems.length} public` : "Sample"}</span>
              </div>
              {stageItems.map((it) => (
                <a
                  key={it.id}
                  href={it.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block py-3.5 border-t group no-underline text-inherit transition-transform duration-200 hover:translate-x-1"
                  style={{ borderColor: "var(--nx-border)" }}
                >
                  <div className="flex items-center justify-between text-[11px] font-mono mb-1" style={{ color: "var(--nx-accent)" }}>
                    <span>{formatSourceLabel(it.source)}</span>
                    <ArrowUpRight className="w-3.5 h-3.5 opacity-60 group-hover:opacity-100" aria-hidden="true" />
                  </div>
                  <div className="text-sm font-medium leading-snug line-clamp-2">{it.title}</div>
                </a>
              ))}
            </aside>
          </div>

          <div className="pt-16 mt-16 border-t flex flex-wrap items-center justify-between gap-4 font-mono text-[11px]" style={{ borderColor: "var(--nx-border)", color: "var(--nx-muted)" }}>
            <span>GitHub · Hacker News · arXiv · Hugging Face · OpenAlex · DEV.to · Lobsters · RSS</span>
            <a href="#how-it-works" className="no-underline text-inherit hover:text-[var(--nx-text)]">
              Scroll to explore ↓
            </a>
          </div>
        </section>

        {/* ================= 02 · CRISP, FULL-LEGIBILITY "HOW IT WORKS" ================= */}
        <section id="how-it-works" className="max-w-6xl mx-auto px-5 py-28">
          <div className="mb-14 max-w-2xl space-y-3">
            <p className="font-mono text-[11px] uppercase tracking-[0.2em]" style={{ color: "var(--nx-accent)" }}>
              How it works
            </p>
            <h2 className="font-serif-display text-5xl sm:text-6xl leading-[1.02]">
              Effortless upfront. <em className="italic">Deep when you want it.</em>
            </h2>
          </div>

          <div className="grid lg:grid-cols-12 gap-10 lg:gap-14 items-start">
            <div className="lg:col-span-5 space-y-2 border-l pl-6 relative" style={{ borderColor: "var(--nx-border)" }}>
              {CHAPTERS.map((c, idx) => {
                const isActive = activeChapter === idx;
                return (
                  <button
                    key={c.num}
                    type="button"
                    data-chapter={idx}
                    ref={(el) => {
                      chapterRefs.current[idx] = el as unknown as HTMLDivElement;
                    }}
                    onClick={() => setActiveChapter(idx)}
                    className="w-full text-left py-6 border-0 bg-transparent cursor-pointer relative transition-all duration-300 block"
                    style={{ color: "inherit" }}
                  >
                    <span
                      aria-hidden="true"
                      className="absolute -left-[25px] top-6 bottom-6 w-[3px] rounded-full transition-all duration-300"
                      style={{
                        background: "var(--nx-accent)",
                        transform: isActive ? "scaleY(1)" : "scaleY(0)",
                        opacity: isActive ? 1 : 0,
                      }}
                    />
                    <div className="font-mono text-xs mb-1.5" style={{ color: isActive ? "var(--nx-accent)" : "var(--nx-muted)" }}>
                      {c.num} — {c.eyebrow}
                    </div>
                    <h3 className="font-serif-display text-3xl leading-tight mb-2">{c.title}</h3>
                    <p className="text-sm leading-relaxed" style={{ color: "var(--nx-muted)" }}>
                      {c.body}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="lg:col-span-7 lg:sticky lg:top-24">
              <div className="nx-glass-panel rounded-2xl p-6 sm:p-8 min-h-[430px] flex flex-col justify-between">
                <div className="flex items-center justify-between pb-4 border-b text-xs" style={{ borderColor: "var(--nx-border)" }}>
                  <span className="font-mono uppercase tracking-[0.14em]" style={{ color: "var(--nx-accent)" }}>
                    Chapter {CHAPTERS[activeChapter]?.num} · {CHAPTERS[activeChapter]?.eyebrow}
                  </span>
                  <div className="flex gap-1.5">
                    {CHAPTERS.map((c, idx) => (
                      <button
                        key={c.num}
                        type="button"
                        onClick={() => setActiveChapter(idx)}
                        className="h-1.5 rounded-full border-0 cursor-pointer transition-all duration-300"
                        aria-label={`View chapter ${c.eyebrow}`}
                        style={{
                          background: activeChapter === idx ? "var(--nx-accent)" : "var(--nx-border)",
                          width: activeChapter === idx ? "24px" : "10px",
                        }}
                      />
                    ))}
                  </div>
                </div>

                <div key={activeChapter} className="flex-1 flex flex-col justify-center py-6 nx-stage-swap">
                  {activeChapter === 0 && (
                    <div className="space-y-5">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                        {[
                          { icon: GitBranch, name: "GitHub", sub: "Repos" },
                          { icon: MessageSquare, name: "Hacker News", sub: "Debates" },
                          { icon: FileText, name: "arXiv + OpenAlex", sub: "Papers" },
                          { icon: Rss, name: "DEV.to & RSS", sub: "Blogs" },
                        ].map(({ icon: Icon, name, sub }) => (
                          <div key={name} className="border-t pt-3 space-y-1" style={{ borderColor: "var(--nx-border)" }}>
                            <Icon className="w-4 h-4" style={{ color: "var(--nx-accent)" }} aria-hidden="true" />
                            <div className="font-semibold">{name}</div>
                            <div style={{ color: "var(--nx-muted)" }}>{sub}</div>
                          </div>
                        ))}
                      </div>
                      <div className="border-y py-4 flex items-center justify-between gap-4" style={{ borderColor: "var(--nx-border)" }}>
                        <div className="flex items-center gap-2.5 text-sm font-medium">
                          <Compass className="w-4 h-4" style={{ color: "var(--nx-accent)" }} aria-hidden="true" />
                          Normalized, deduplicated, zero scraping
                        </div>
                        <span className="font-mono text-xs" style={{ color: "var(--nx-accent)" }}>8 open APIs</span>
                      </div>
                    </div>
                  )}

                  {activeChapter === 1 && (
                    <div className="space-y-5">
                      <div className="flex items-center justify-between gap-3 flex-wrap">
                        <span className="text-xs font-medium inline-flex items-center gap-1.5">
                          <SlidersHorizontal className="w-3.5 h-3.5" style={{ color: "var(--nx-accent)" }} aria-hidden="true" />
                          Switch ranking mood:
                        </span>
                        <div className="flex gap-1 p-1 rounded-full border" style={{ borderColor: "var(--nx-border)" }}>
                          {(["latest", "balanced", "research"] as const).map((d) => (
                            <button
                              key={d}
                              type="button"
                              onClick={() => setFocusDial(d)}
                              className="px-3 py-1 rounded-full text-xs font-medium capitalize border-0 cursor-pointer transition-colors"
                              style={{
                                background: focusDial === d ? "var(--nx-text)" : "transparent",
                                color: focusDial === d ? "var(--nx-bg)" : "var(--nx-muted)",
                              }}
                            >
                              {d}
                            </button>
                          ))}
                        </div>
                      </div>
                      <ul className="divide-y" style={{ borderColor: "var(--nx-border)" }}>
                        {orderedStageItems.map((it, idx) => (
                          <li key={it.id} className="py-3 flex items-center justify-between gap-3 transition-all duration-300">
                            <div className="min-w-0">
                              <div className="text-sm font-medium truncate">{it.title}</div>
                              <div className="text-xs" style={{ color: "var(--nx-muted)" }}>
                                {formatSourceLabel(it.source)} · ranked #{idx + 1}
                              </div>
                            </div>
                            <span className="font-mono text-xs shrink-0" style={{ color: "var(--nx-accent)" }}>
                              {idx === 0 ? "94" : idx === 1 ? "87" : "79"}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {activeChapter === 2 && (
                    <div className="space-y-5">
                      <div className="border-y py-5 space-y-3" style={{ borderColor: "var(--nx-border)" }}>
                        <div className="font-mono text-[11px]" style={{ color: "var(--nx-muted)" }}>
                          Any browser tab · Reddit · X · LinkedIn · Blogs
                        </div>
                        <div className="font-serif-display text-2xl sm:text-3xl leading-snug">
                          &ldquo;4-bit quantized reasoning models on a standard laptop&rdquo;
                        </div>
                        <div className="flex items-center gap-5 pt-1 flex-wrap">
                          <button
                            type="button"
                            onClick={() => setDemoClipped((v) => !v)}
                            className={`nx-btn relative ${demoClipped ? "nx-btn-accent" : "nx-btn-primary"}`}
                          >
                            {!demoClipped && (
                              <span
                                aria-hidden="true"
                                className="absolute inset-0 rounded-full border nx-pulse-ring pointer-events-none"
                                style={{ borderColor: "var(--nx-accent)" }}
                              />
                            )}
                            {demoClipped ? (
                              <>
                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                Saved to Library
                              </>
                            ) : (
                              <>
                                <MousePointerClick className="w-3.5 h-3.5" aria-hidden="true" />
                                Right-click → Save to Nexus
                              </>
                            )}
                          </button>
                          <span className="text-xs" style={{ color: "var(--nx-muted)" }}>Offline queue included</span>
                        </div>
                      </div>
                    </div>
                  )}

                  {activeChapter === 3 && (
                    <div className="space-y-5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-medium">Deterministic insights + optional AI</span>
                        <button
                          type="button"
                          onClick={() => setDemoAiOpen((v) => !v)}
                          className={`nx-btn text-xs ${demoAiOpen ? "nx-btn-accent" : ""}`}
                        >
                          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                          {demoAiOpen ? "Brief open" : "Unfold brief"}
                        </button>
                      </div>
                      <div className="border-y py-4 space-y-2" style={{ borderColor: "var(--nx-border)" }}>
                        <div className="text-sm font-medium">Cross-source convergence: &ldquo;local-llm&rdquo;</div>
                        <p className="text-xs" style={{ color: "var(--nx-muted)" }}>
                          Detected across GitHub, arXiv, and Hacker News automatically — zero API key spent.
                        </p>
                        {demoAiOpen && (
                          <div className="pt-3 mt-2 border-t text-xs space-y-1 nx-enter" style={{ borderColor: "var(--nx-border)" }}>
                            <div className="font-mono text-[10px] uppercase tracking-wider" style={{ color: "var(--nx-accent)" }}>
                              Optional synthesis · Ollama / Gemini / Claude / OpenAI
                            </div>
                            <p style={{ color: "var(--nx-muted)" }}>
                              Small quantized models paired with clean retrieval increasingly match older large baselines on focused developer workflows [1].
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t flex items-center justify-between text-[11px] font-mono" style={{ borderColor: "var(--nx-border)", color: "var(--nx-muted)" }}>
                  <span>Interactive preview</span>
                  <span>No login required</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ================= 03 · OPEN EDITORIAL LIVE LEDGER ================= */}
        <section id="live-ledger" className="max-w-6xl mx-auto px-5 py-24 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b" style={{ borderColor: "var(--nx-border)" }}>
            <div>
              <p className="font-mono text-[11px] uppercase tracking-[0.2em]" style={{ color: "var(--nx-accent)" }}>
                Live signal ledger
              </p>
              <h2 className="font-serif-display text-4xl sm:text-6xl mt-1">
                {previewItems.length > 0 ? "Streaming right now." : "First dispatch."}
              </h2>
            </div>

            <div className="nx-scroll-tabs" role="tablist" aria-label="Filter live ledger">
              {["all", ...effectiveSources].map((src) => (
                <button
                  key={src}
                  type="button"
                  role="tab"
                  aria-selected={sourceTab === src}
                  className="nx-tab"
                  onClick={() => setSourceTab(src)}
                >
                  {src === "all" ? "All" : formatSourceLabel(src)}
                </button>
              ))}
            </div>
          </div>

          <ul className="divide-y" style={{ borderColor: "var(--nx-border)" }}>
            {filteredPreview.map((item, idx) => (
              <li key={item.id} className="nx-card-stagger" style={{ animationDelay: `${idx * 45}ms` }}>
                <a
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-5 grid md:grid-cols-12 gap-3 md:gap-6 items-baseline no-underline text-inherit group transition-transform duration-200 hover:translate-x-1"
                >
                  <span className="md:col-span-2 font-mono text-xs" style={{ color: "var(--nx-accent)" }}>
                    {formatSourceLabel(item.source)}
                  </span>
                  <div className="md:col-span-8 space-y-1">
                    <h3 className="font-serif-display text-2xl sm:text-3xl leading-snug group-hover:underline">
                      {item.title}
                    </h3>
                    <p className="text-xs sm:text-sm line-clamp-2" style={{ color: "var(--nx-muted)" }}>
                      {item.description}
                    </p>
                  </div>
                  <div className="md:col-span-2 flex md:justify-end items-center gap-1.5 font-mono text-xs" style={{ color: "var(--nx-muted)" }}>
                    <span className="truncate">{item.domain ?? ""}</span>
                    <ArrowUpRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </div>
                </a>
              </li>
            ))}
          </ul>
        </section>

        {/* ================= 04 · GET NEXUS / DOWNLOAD & RELEASES HUB ================= */}
        <section id="download" className="max-w-6xl mx-auto px-5 py-28 space-y-12">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="max-w-2xl space-y-3">
              <p className="font-mono text-[11px] uppercase tracking-[0.2em]" style={{ color: "var(--nx-accent)" }}>
                Get Nexus
              </p>
              <h2 className="font-serif-display text-5xl sm:text-7xl leading-[0.98]">
                Pick your window <em className="italic">into the web.</em>
              </h2>
              <p className="text-sm sm:text-base" style={{ color: "var(--nx-muted)" }}>
                Run locally on Windows, install the browser extension straight from this page, or grab releases from GitHub.
              </p>
            </div>
            <div className="flex gap-2 flex-wrap shrink-0">
              <a
                href={GITHUB_RELEASES_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="nx-btn nx-btn-primary text-xs no-underline"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                GitHub Releases
              </a>
              <a
                href={GITHUB_REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="nx-btn text-xs no-underline"
              >
                <GitBranch className="w-3.5 h-3.5" aria-hidden="true" />
                Source Code
              </a>
            </div>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 border-t pt-8" style={{ borderColor: "var(--nx-border)" }}>
            <div className="space-y-3 flex flex-col justify-between">
              <div className="space-y-1.5">
                <div className="font-mono text-[11px]" style={{ color: "var(--nx-accent)" }}>01 · SELF-CONTAINED .EXE</div>
                <h3 className="font-serif-display text-3xl">Windows</h3>
                <p className="text-xs leading-relaxed" style={{ color: "var(--nx-muted)" }}>
                  Everything runs inside the app — embedded server, local database, system tray, Desktop &amp; Start Menu shortcut. Zero terminal or Node.js needed.
                </p>
              </div>
              <div className="flex flex-col gap-2 pt-2">
                <a href={WINDOWS_EXE_URL} target="_blank" rel="noopener noreferrer" className="nx-btn nx-btn-primary text-xs justify-between no-underline">
                  <span>Download Nexus (.exe)</span>
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
                <a href="/downloads/nexus-windows-launcher.cmd" download className="nx-btn text-xs justify-between no-underline">
                  <span>Server Launcher (.cmd)</span>
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>

            <div className="space-y-3 flex flex-col justify-between">
              <div className="space-y-1.5">
                <div className="font-mono text-[11px]" style={{ color: "var(--nx-accent)" }}>02 · PACKAGED</div>
                <h3 className="font-serif-display text-3xl">Firefox</h3>
                <p className="text-xs leading-relaxed" style={{ color: "var(--nx-muted)" }}>
                  Right-click any page, link, or highlight to save into Nexus. Load locally in about:debugging.
                </p>
              </div>
              <a href="/downloads/nexus-extension-firefox.zip" download className="nx-btn nx-btn-accent text-xs justify-between no-underline">
                <span>Download Firefox .zip</span>
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
              </a>
            </div>

            <div className="space-y-3 flex flex-col justify-between">
              <div className="space-y-1.5">
                <div className="font-mono text-[11px]" style={{ color: "var(--nx-accent)" }}>03 · PACKAGED</div>
                <h3 className="font-serif-display text-3xl">Chrome &amp; Edge</h3>
                <p className="text-xs leading-relaxed" style={{ color: "var(--nx-muted)" }}>
                  Manifest V3 clipper with offline retry queue and zero history tracking. Load unpacked in Developer mode.
                </p>
              </div>
              <div className="flex flex-col gap-2">
                <a href="/downloads/nexus-extension-chrome.zip" download className="nx-btn text-xs justify-between no-underline">
                  <span>Download Chrome .zip</span>
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
                <a href="/downloads/nexus-extension-edge.zip" download className="nx-btn text-xs justify-between no-underline">
                  <span>Download Edge .zip</span>
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>

            <div className="space-y-3 flex flex-col justify-between">
              <div className="space-y-1.5">
                <div className="font-mono text-[11px]" style={{ color: "var(--nx-muted)" }}>04 · PWA NOW / APK NEXT</div>
                <h3 className="font-serif-display text-3xl">Android</h3>
                <p className="text-xs leading-relaxed" style={{ color: "var(--nx-muted)" }}>
                  Web Share Target works today when installed from Chrome/Edge. Native React Native/Expo APK with Share Sheet is next.
                </p>
              </div>
              <button type="button" onClick={() => onOpenAuth("register")} className="nx-btn text-xs justify-between">
                <span>Open Mobile Web App</span>
                <Globe className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="relative z-10 max-w-6xl mx-auto px-5 py-10 border-t flex flex-col sm:flex-row items-center justify-between gap-4 text-xs" style={{ borderColor: "var(--nx-border)", color: "var(--nx-muted)" }}>
        <div className="flex items-center gap-2.5 flex-wrap justify-center sm:justify-start">
          <img src="/icon.svg" alt="" className="w-5 h-5 rounded-md" />
          <span>Nexus · MIT Open Source</span>
          <span aria-hidden="true">·</span>
          <span>
            Made by{" "}
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold underline underline-offset-2 text-inherit hover:text-[var(--nx-text)]"
            >
              P K PRANAV
            </a>
          </span>
        </div>
        <div className="flex items-center gap-5">
          <a href={GITHUB_REPO_URL} target="_blank" rel="noopener noreferrer" className="no-underline text-inherit hover:text-[var(--nx-text)]">
            GitHub
          </a>
          <a href={GITHUB_RELEASES_URL} target="_blank" rel="noopener noreferrer" className="no-underline text-inherit hover:text-[var(--nx-text)]">
            Releases
          </a>
          <a href="#download" className="no-underline text-inherit hover:text-[var(--nx-text)]">
            Download
          </a>
          <button type="button" onClick={() => onOpenAuth("login")} className="bg-transparent border-0 cursor-pointer text-inherit hover:text-[var(--nx-text)] text-xs p-0">
            Sign in
          </button>
        </div>
      </footer>
    </div>
  );
}
