<div align="center">
  <img src="apps/web/public/icon-128.png" alt="Nexus logo" width="84" height="84" />

  <h1>NEXUS</h1>
  <p><strong>Read the open web. Without the noise.</strong></p>
  <p>An open-source, AI-optional universal discovery, research insights, and personal knowledge workspace.</p>

  <p>
    <a href="https://github.com/pkpranav-projects/NEXUS/releases"><img alt="Release" src="https://img.shields.io/badge/release-v0.3.0-164dd6?style=flat-square" /></a>
    <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-0f2d68?style=flat-square" /></a>
    <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5.8-3178c6?style=flat-square&logo=typescript&logoColor=white" />
    <img alt="Next.js" src="https://img.shields.io/badge/Next.js-15-000000?style=flat-square&logo=nextdotjs&logoColor=white" />
    <img alt="PostgreSQL / PGlite" src="https://img.shields.io/badge/DB-PostgreSQL%20%7C%20PGlite-336791?style=flat-square&logo=postgresql&logoColor=white" />
    <img alt="Browser Extensions" src="https://img.shields.io/badge/Extensions-Firefox%20%7C%20Chrome%20%7C%20Edge-ff7139?style=flat-square" />
  </p>

  <p>
    <a href="#quick-start">Quick Start</a> ·
    <a href="#releases--downloads">Downloads</a> ·
    <a href="#architecture">Architecture</a> ·
    <a href="#built-in-open-sources">Sources</a> ·
    <a href="#security-model">Security</a> ·
    <a href="#roadmap">Roadmap</a>
  </p>
</div>

---

## Why Nexus?

The modern internet scatters high-signal work across GitHub repositories, Hacker News discussions, arXiv preprints, Hugging Face papers, academic indexes, developer blogs, and social threads — each behind its own engagement-driven algorithm.

**Nexus puts you back in control:**
- **Bring Your Own Source** — 8 zero-key open connectors + RSS/Atom + declarative manual builder (no scraping fragile walled gardens).
- **Bring Your Own Algorithm** — Simple **Latest / Balanced / Research** dial upfront; 6 transparent deterministic weights underneath.
- **Bring Your Own AI (Optional)** — Works 100% with zero API keys. Plug in Ollama, LM Studio, OpenAI, Anthropic, Gemini, DeepSeek, Groq, or OpenRouter only when you want summaries or cited Q&A.
- **Bring Your Own Browser** — Save links, Reddit/X/LinkedIn posts, and highlighted passages straight from Firefox, Chrome, or Edge via a minimal-permission Manifest V3 extension.
- **Bring Your Own Infrastructure** — Zero-setup local **PGlite** on Windows, **Docker Compose + pgvector**, or free-tier **Vercel + Supabase/Neon** PostgreSQL.

---

## Releases & Downloads

Grab the latest pre-built packages directly from the [**GitHub Releases page**](https://github.com/pkpranav-projects/NEXUS/releases) (or from the built-in `#download` hub inside the app):

| Target | Artifact | Status |
| :--- | :--- | :--- |
| **Windows Setup Installer (Tauri v2)** | `Nexus_0.3.0_x64-setup.exe` (~2 MB) | **Ready** — installs Desktop & Start Menu shortcut, system tray, `nexus://` deep links, native notifications |
| **Firefox Extension (MV3)** | `nexus-extension-firefox.zip` | Ready (`about:debugging` → Load Temporary Add-on) |
| **Chrome Extension (MV3)** | `nexus-extension-chrome.zip` | Ready (`chrome://extensions` → Load unpacked) |
| **Edge Extension (MV3)** | `nexus-extension-edge.zip` | Ready (`edge://extensions` → Load unpacked) |
| **Windows Server Launcher** | `nexus-windows-launcher.cmd` | Helper script to start a local Node.js server |
| **Android** | PWA Web Share Target | Live today; native React Native/Expo `.apk` planned |

---

## Highlights

- **Open Editorial Homepage (`/`):** No login wall blocking visitors. Features separate, harmonious **Dark Mode** and **Light Mode** scroll-shifting palettes, a pure scroll-driven astronomical meridian canvas background with analog grain, interactive 4-chapter *How it works* stage, live public signal ledger (`/api/preview`), and built-in Download Hub.
- **Calm Workspace Abstraction:** Streamlined 5-link primary sidebar (`Feed`, `Insights`, `Saved`, `Spaces`, `Sources`, `Ask`) with secondary tools tucked under *More tools* and fine-grained ranking sliders behind *Fine-tune algorithm*.
- **Research Insights Engine (`/api/insights`):** Computes **Cross-Source Convergence** (topics echoing across 2+ distinct platforms), **Research-to-Code Bridges**, **Source Mix bars**, **Deepest Debates** (comment-to-point ratio), and **Resurface From Saved** — all deterministically with zero LLM required.
- **Stable Capture API (`POST /api/v1/items`):** Bearer-token or session-authenticated endpoint shared across Web, Extensions, Android Share Target, and CLI — with idempotency keys, duplicate merging, rate limiting, and non-blocking metadata enrichment.
- **Intent-Based Onboarding & Spaces:** Presets for Researcher, Developer, Builder, Student, Entrepreneur, News Reader, PKM, and Custom — each with isolated sources, interests, mutes, and ranking rules.
- **Data Portability:** JSON and OPML export/import, plus full account deletion cascade.

---

## Built-In Open Sources (Zero API Key Required)

| Source | Method | What It Pulls |
| :--- | :--- | :--- |
| **GitHub** | Official REST Search API | Active open-source repos, stars, forks, languages, topics (optional PAT raises 60 → 5,000 req/hr) |
| **Hacker News** | Official Algolia Search API | Front page, Show HN, Ask HN, points & comment counts |
| **arXiv** | Official Atom API | Recent AI, ML, and cryptography/security preprints & PDF links |
| **Hugging Face** | Daily Papers & Models API | Curated daily research papers, trending open-weight models, likes & downloads |
| **OpenAlex** | Official Works API | Global scholarly papers & citation counts (handles `429` gracefully) |
| **DEV.to** | Official Forem API | Top recent engineering articles, reactions, tags |
| **Lobsters** | Public JSON Feed | Curated systems, programming language, and security links |
| **RSS / Atom** | Standards XML Parser | Any blog, release feed, or self-hosted RSSHub bridge (+ OPML import/export) |

> **Honest note on closed social platforms:** As of late 2026, Reddit discontinued public `.rss` feeds (Nov 2026) and closed new public Data API applications (Oct 2026), Instagram offers no home-feed API, and X charges per post read. Nexus intentionally avoids fragile scraping — save any Reddit/X/LinkedIn link cleanly via the **browser extension** or **Android Share Target**.

---

## Quick Start

### Option 1 — Local-First on Windows (Zero Docker, Zero Cost)

```powershell
git clone https://github.com/pkpranav-projects/NEXUS.git
cd NEXUS
npm install
npm run dev
```

Open **http://localhost:3000** — Nexus boots with an embedded **PGlite** PostgreSQL database inside `./data/pglite`. Click **Get started** to create your account, choose an intent preset, and sync live discoveries immediately.

### Option 2 — Build & Load the Browser Extension

```powershell
npm run build:ext
```

- **Firefox:** `about:debugging#/runtime/this-firefox` → **Load Temporary Add-on** → select `apps/extension/dist/firefox/manifest.json`
- **Chrome / Edge:** Open `chrome://extensions` or `edge://extensions` → enable **Developer mode** → **Load unpacked** → select `apps/extension/dist/chrome` (or `edge`)
- Pair it by generating a scoped Bearer token under **Settings → Extension & Client API Tokens**. Right-click any page, link, or selected text (or press `Ctrl+Shift+Y`) to save to Nexus.

### Option 3 — Self-Hosted Docker (`pgvector` + PostgreSQL 17)

```powershell
cp .env.example .env
docker compose up --build -d
```

### Option 4 — Free-Tier Cloud Hosting (Vercel + Supabase / Neon)

See [DEPLOYMENT.md](DEPLOYMENT.md) for step-by-step instructions, `vercel.json` cron sync (`/api/cron/sync` secured by `CRON_SECRET`), and optional Supabase Row-Level Security policies (`database/migrations/0002_supabase_rls.sql`).

---

## Architecture

```text
Clients:   Web / PWA (Windows-first) | Tauri v2 Shell | Firefox / Chrome / Edge MV3 | Android PWA Share
                                            │
                                            ▼
Next.js App Router APIs:   /api/preview · /api/feed · /api/insights · /api/v1/items · /api/connectors/*
                           /api/spaces · /api/collections · /api/assistant · /api/tokens · /api/cron/sync
                                            │
                                            ▼
Shared Packages:  @nexus/shared-types · @nexus/ranking-engine · @nexus/connector-sdk
                  @nexus/ai-gateway   · @nexus/api-client
                                            │
                                            ▼
Portable PostgreSQL (Drizzle ORM):  Embedded PGlite (local)  ⇄  Supabase / Neon / Docker Postgres
```

```text
NEXUS/
├── apps/
│   ├── web/              Next.js 15 App Router UI, PWA, REST APIs, downloadable artifacts
│   ├── extension/        Shared MV3 extension (Firefox, Chrome, Edge) + PNG icon & zip builder
│   └── desktop/          Tauri v2 Windows shell scaffold (tray, deep links, notifications)
├── packages/
│   ├── shared-types/     Zod schemas, intent presets, provider defaults, capability matrix
│   ├── ranking-engine/   Deterministic ranking, clustering signals, computeWorkspaceInsights()
│   ├── connector-sdk/    SSRF-safe HTTP fetcher, URL canonicalizer, 8 live + manual connectors
│   ├── ai-gateway/       Optional multi-provider AI adapter + prompt-injection isolation
│   └── api-client/       Typed client SDK for extensions, desktop, mobile, and CLI
├── database/             Portable Drizzle schema, SQL migrations, dual-mode PGlite/Postgres factory
├── server/               Security vault (scrypt, HMAC, AES-256-GCM) & ingestion pipeline
└── tests/                Unit + real PGlite isolation, idempotency & cascade tests
```

---

## Security Model

- **SSRF & DNS rebinding protection:** `safeFetch()` blocks non-HTTP schemes, embedded credentials, private/loopback/link-local/metadata IPv4+IPv6 CIDRs, re-validates every manual redirect hop, and enforces response-size caps & timeouts.
- **Credential isolation:** Connector configs store `authRef` names only — never inline tokens. API keys are encrypted at rest with **AES-256-GCM**.
- **Prompt-injection boundaries:** External web text is wrapped with `isolateUntrustedContent()` before any LLM call; secrets pass through `redactSecrets()`.
- **Auth & tenant isolation:** Salted `scrypt` password hashing, HMAC-SHA256 `HttpOnly` session cookies (protocol-aware `Secure` flag), SHA-256 hashed scoped Bearer tokens, and strict server-side `userId` scoping verified by automated PGlite tests.
- **Minimal extension permissions:** `storage`, `contextMenus`, `activeTab`, `scripting` — zero browsing history, cookie, or password access.

Full details in [SECURITY.md](SECURITY.md).

---

## Development & Verification

```powershell
npm run typecheck   # Type-checks all 5 shared packages + @nexus/web
npm test            # Unit + PGlite DB isolation, idempotency & insights tests
npm run build:ext   # Builds Firefox/Chrome/Edge packages + PNG icons + .zip archives
npm run build       # Production Next.js build
```

---

## Roadmap

| Phase | Scope | Progress |
| :--- | :--- | :---: |
| **Phase 0** | Open-source research, license audit, monorepo architecture | **100%** |
| **Phase 1** | Core web/PWA app, 8 open connectors, manual builder, ranking, Insights, redesigned Atlas homepage | **~95%** |
| **Phase 2** | `/api/preview`, `/api/cron/sync`, CI + scheduled sync workflows, Docker & Supabase RLS configs | **~75%** |
| **Phase 3** | Firefox, Chrome & Edge MV3 extensions + downloadable `.zip` releases | **~85%** |
| **Phase 4** | Android app (`PWA Share Target` live; native React Native/Expo APK next) | **~20%** |
| **Phase 5** | Universal AI gateway (live) + MCP server/client & AI connector builder (next) | **~40%** |
| **Phase 6** | Community registry, knowledge graph & hardware-aware recommendations | **~15%** |
| **Phase 7** | Windows NSIS `.exe` installer (built — unsigned), store listings & Playwright E2E | **~45%** |

---

## Documentation

- [PRODUCT_SPEC.md](PRODUCT_SPEC.md) · [ARCHITECTURE.md](ARCHITECTURE.md) · [ROADMAP.md](ROADMAP.md)
- [OPEN_SOURCE_RESEARCH.md](OPEN_SOURCE_RESEARCH.md) · [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)
- [SECURITY.md](SECURITY.md) · [CONNECTORS.md](CONNECTORS.md) · [ACCOUNT_INTEGRATIONS.md](ACCOUNT_INTEGRATIONS.md)
- [API.md](API.md) · [AI_PROVIDERS.md](AI_PROVIDERS.md) · [MCP.md](MCP.md)
- [WINDOWS.md](WINDOWS.md) · [EXTENSION.md](EXTENSION.md) · [ANDROID.md](ANDROID.md)
- [DEPLOYMENT.md](DEPLOYMENT.md) · [CONTRIBUTING.md](CONTRIBUTING.md) · [AGENTS.md](AGENTS.md)

---

## Author & License

**Made by [P K PRANAV](https://github.com/pkpranav-projects/NEXUS)** · Open-source under the [**MIT License**](LICENSE).

See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for permissive library attributions and AGPL/GPL architectural reference separation.
