# Nexus Architecture

```text
Clients:   Web/PWA (Windows-first) | Tauri v2 Windows | Firefox/Chrome/Edge MV3 | Android Share
                                            │
                                            ▼
Shared App API (Next.js App Router):  /api/auth/* · /api/feed · /api/v1/items · /api/connectors/* · /api/spaces · /api/assistant
                                            │
                                            ▼
Core Packages:  @nexus/shared-types · @nexus/ranking-engine · @nexus/connector-sdk · @nexus/ai-gateway · @nexus/api-client
                                            │
                                            ▼
Database Layer (Drizzle ORM — Portable PostgreSQL):
  - Local Windows (zero config): Embedded PGlite (./data/pglite)
  - Hosted / Self-hosted:        PostgreSQL / Supabase / Neon (via DATABASE_URL)
```

## Key Design Decisions
- **Modular monolith first:** Zero mandatory Redis, Celery, or separate vector DB services on day one.
- **Facts vs. User State vs. AI Enrichments:** Normalized `items`, `metric_snapshots` (growth momentum over time), `user_item_states` (bookmarks, notes, feedback, tags, collections), and `item_enrichments` (model-versioned summaries/tags).
- **Zero-secret connectors:** Manual connector JSON only holds `authRef` names resolved server-side from AES-256-GCM encrypted `user_secrets`.
- **Dual-auth API:** `HttpOnly` HMAC-signed session cookies for browsers + SHA-256 hashed scoped Bearer tokens (`nx_...`) for extensions, mobile, and CLI.
