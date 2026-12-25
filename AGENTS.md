# AGENTS.md — Contributor & AI Coding Guidelines

## Architecture Rules
1. **License hygiene:** Nexus is **MIT**. Never copy code from `references/` repositories licensed under AGPL-3.0 or GPL-3.0 (`karakeep`, `linkwarden`, `glance`, `TrendRadar`). Always document third-party reuse in `THIRD_PARTY_NOTICES.md`.
2. **AI-optional invariant:** Every core flow (onboarding, feed sync, ranking, search, capture, collections, export) must function completely with AI disabled.
3. **Facts vs. enrichments separation:** Store raw source records in `items`, user state in `user_item_states`, metric time series in `metric_snapshots`, and AI outputs exclusively in `item_enrichments`.
4. **Portable PostgreSQL schema:** Write Drizzle ORM schemas and SQL migrations (`database/migrations/`) so they execute identically on local PGlite and remote PostgreSQL (Supabase / Neon / Docker).
5. **Security defaults:** Always fetch external URLs via `safeFetch()` in `@nexus/connector-sdk`. Never store inline secrets in connector JSON (use `authRef` referencing `user_secrets`). Wrap untrusted external text with `isolateUntrustedContent()` before any LLM call.
6. **Stable Capture API:** All clients (Web, Firefox/Chrome/Edge extensions, Android, CLI) save items through `POST /api/v1/items`. Do not block saves on AI or external metadata fetches.

## Verification Checklist
- Run `npm run typecheck`
- Run `npm test`
- Run `npm run build:ext`
- Run `npm run build`
- Manually smoke-test auth, onboarding, live sync, feed filtering, ranking sliders, capture API, and user data isolation when modifying backend/UI paths.
