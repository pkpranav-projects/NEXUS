# Open-Source Research & Architectural Evaluation

This document records the open-source projects investigated during Phase 0 of **Nexus**, including verified licenses, internal patterns examined, and explicit reuse decisions.

> **License Policy:** Nexus is released under the **MIT License**. Repositories licensed under **AGPL-3.0** or **GPL-3.0** were cloned into `references/` (gitignored) strictly for architectural, UX, and protocol study. **No code was copied or adapted from AGPL/GPL repositories into Nexus.**

---

## 1. Repositories Cloned & Inspected Locally (`references/`)

| Repository | Verified License | Role / Strength | Internal Findings | Reuse Decision |
| :--- | :--- | :--- | :--- | :--- |
| [karakeep-app/karakeep](https://github.com/karakeep-app/karakeep) (formerly Hoarder) | **AGPL-3.0** | Save-everything bookmark inbox, RSS auto-hoarding, AI tagging/summaries, official Chrome/Firefox/Safari extensions & mobile apps | Inspected `apps/browser-extension/manifest.json`: clean MV3 permissions (`storage`, `tabs`, `contextMenus`, `activeTab`, `scripting`), `optional_host_permissions: ["<all_urls>"]`, dual `service_worker` + `scripts` for Chrome/Firefox compatibility, `browser_specific_settings.gecko.id`, and shortcut `commands`. | **Study only (no code copied).** Adopted the minimal-permission MV3 design principles independently inside `apps/extension`. |
| [linkwarden/linkwarden](https://github.com/linkwarden/linkwarden) | **AGPL-3.0** | Collaborative bookmark collections, multi-format archiving (PDF/screenshot/HTML), RSS subscriptions | Inspected monorepo layout (`apps/`, `packages/`), Postgres + Prisma + Meilisearch multi-service footprint. | **Study only.** Avoided heavy headless-browser archiving & separate Meilisearch requirement for free-tier MVP. |
| [sissbruecker/linkding](https://github.com/sissbruecker/linkding) | **MIT** | Minimal, fast self-hosted bookmark manager with REST API and browser extensions | Inspected `bookmarks/api/serializers.py`: clean separation of URL/title/description/notes/tags/unread/archived, `disable_scraping` flag so saves never block on metadata fetches, and `BookmarkBundle` (saved filter views). | **Architecture inspiration.** Same `metadata-optional` fast save guarantee (`POST /api/v1/items`) and saved-filter concept in Nexus Spaces. |
| [glanceapp/glance](https://github.com/glanceapp/glance) | **AGPL-3.0** | Calm, high-density single-binary Go dashboard combining RSS, HN, bookmarks, monitors | Studied layout density, scannable typography, and low-noise information hierarchy. | **Visual/UX study only.** |
| [AmintaCCCP/GithubStarsManager](https://github.com/AmintaCCCP/GithubStarsManager) | **MIT** | GitHub stars organization, semantic search, discovery feeds, MCP server, desktop tray, SSRF outbound fetch gate | Inspected monorepo structure (`electron/`, `cloudflare-worker/`, `server/`, `src/plugins/`, `src/services/`), outbound fetch gating, secret redaction, and MCP design. | **Architecture inspiration (MIT-compatible).** |
| [sansan0/TrendRadar](https://github.com/sansan0/TrendRadar) | **GPL-3.0** | AI trend monitoring, MCP server docs, multi-platform hot-topic aggregation | Studied trend scoring workflow and MCP tool exposure patterns (`mcp_server/`, `trendradar/`). | **Study only (no code copied).** |

---

## 2. Additional Repositories Evaluated via Public Sources

| Repository / Project | License | Findings | Decision |
| :--- | :--- | :--- | :--- |
| [RSSNext/Folo](https://github.com/RSSNext/Folo) | **AGPL-3.0** (with special exception) | ~39k stars, TypeScript cross-platform AI reader (Web/Desktop/Android), deep RSSHub integration. Clients open-source; sync/AI rely heavily on hosted backend. | **Study UX only.** |
| [ArchiveBox/ArchiveBox](https://github.com/ArchiveBox/ArchiveBox) | **MIT** | ~29k stars, permanent multi-format web archiving. Too heavy for free serverless MVP. | Defer as optional self-hosted integration later. |
| [go-shiori/shiori](https://github.com/go-shiori/shiori) | **MIT** | Lightweight Go bookmark manager. Good simplicity benchmark. | Reference only. |
| [readeck/readeck](https://codeberg.org/readeck/readeck) | **AGPL-3.0** | Single Go binary + SQLite read-it-later + EPUB export. | Reference only. |
| [DIYgod/RSSHub](https://github.com/DIYgod/RSSHub) | **AGPL-3.0** | Converts open sites lacking native RSS into standard feeds. | **Optional external bridge** — users may point Nexus RSS connectors to their own RSSHub instance. |
| [FreshRSS/FreshRSS](https://github.com/FreshRSS/FreshRSS) | **AGPL-3.0** | Mature PHP self-hosted RSS reader with Fever/Google Reader APIs. | Optional OPML / feed interoperability. |
| [miniflux/v2](https://github.com/miniflux/v2) | **Apache-2.0** | Minimalist Go + PostgreSQL RSS reader. | Reference for clean feed sync semantics. |
| [dailydotdev/daily](https://github.com/dailydotdev/daily) | **AGPL-3.0** | Developer discovery feed with community curation. | UX study only. |
| `AxeyShane/TechRadar` & `Wcamaly/signal` | Unspecified / No formal license | Very low adoption / missing explicit license file. | **Rejected for code reuse** due to missing license clarity. |

---

## 3. Core Permissive Libraries Selected for Direct Reuse

| Library | License | Why Chosen |
| :--- | :--- | :--- |
| `next`, `react`, `react-dom` | MIT | Shared Windows-first web UI, App Router API routes, PWA support, Vercel/self-host compatibility |
| `tailwindcss` | MIT | Calm neutral design system with rapid responsive styling |
| `lucide-react` | ISC | Clean, consistent iconography |
| `drizzle-orm` | Apache-2.0 | Lightweight, type-safe PostgreSQL ORM with identical schema across local PGlite & cloud Postgres |
| `@electric-sql/pglite` | Apache-2.0 | Real PostgreSQL compiled to WASM — zero-setup local DB on Windows with exact Postgres SQL parity |
| `postgres` (`postgres-js`) | Unlicense | Fast production driver for Supabase, Neon, and self-hosted PostgreSQL |
| `zod` | MIT | Shared runtime validation for APIs, connector configs, AI responses, and capture requests |
| `fast-xml-parser` | MIT | Safe, fast, zero-eval RSS/Atom and arXiv XML parsing |
| `wxt` (recommended/supported for packaging) / WebExtension MV3 | MIT | Cross-browser packaging for Firefox, Chrome, and Edge extensions |
| `@modelcontextprotocol/sdk` (Phase 5 integration) | MIT / Apache-2.0 | Standard inbound & outbound MCP protocol support |

---

## 4. Platform & Free-Tier Verification (Late 2026)

- **Reddit:** Public `.rss` feeds were discontinued (Nov 13, 2026) and new public Data API applications closed (Oct 31, 2026), phasing out public access in early 2027. Nexus therefore treats Reddit as **manual capture (extension/Android share) + authorized export/user-owned sources**, never fragile scraping.
- **X (Twitter):** Uses self-serve pay-per-use credit pricing (`$0.005`/post read, `$0.010`/user read). Supported as optional BYO-key / manual link capture.
- **Free hosting:** Verified **Vercel Hobby + Supabase/Neon** (Postgres + Auth + Storage; note Vercel Hobby non-commercial restriction and Supabase 7-day idle pause) and **Cloudflare Workers + D1 + R2** (high free quotas, SQLite-based). Nexus defaults to **PGlite locally** + **portable PostgreSQL via `DATABASE_URL`** so migration between local Windows, Supabase, Neon, and Docker self-hosting requires zero schema rewrite.

---

## 5. Build Strategy Decision

**Build an original, MIT-licensed modular monorepo from scratch**, reusing mature permissive libraries (`drizzle-orm`, `pglite`, `postgres`, `zod`, `fast-xml-parser`, `lucide-react`, Next.js, Tailwind CSS) and applying architectural lessons from Linkding (MIT), GithubStarsManager (MIT), Karakeep (AGPL study), Glance (AGPL study), and Folo (AGPL study).

This keeps Nexus free of copyleft viral obligations while combining the three pieces no single existing tool unifies:
1. **Intent-based onboarding & isolated Spaces**
2. **Real multi-source open discovery + Firefox/Chrome/Edge right-click capture + Android Share**
3. **AI-optional, transparent, slider-adjustable ranking with deterministic fallbacks**
