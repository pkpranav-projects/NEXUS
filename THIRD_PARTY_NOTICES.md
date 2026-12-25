# Third-Party Notices

Nexus is original software licensed under the **MIT License** (see `LICENSE`).
It relies on the following open-source libraries under permissive licenses:

| Package | License | Purpose |
| :--- | :--- | :--- |
| `next` | MIT | Web framework, API routes, PWA shell |
| `react`, `react-dom` | MIT | UI library |
| `tailwindcss` | MIT | Utility-first CSS framework |
| `lucide-react` | ISC | Icon set |
| `zod` | MIT | Runtime schema validation |
| `drizzle-orm` | Apache-2.0 | Type-safe SQL ORM |
| `@electric-sql/pglite` | Apache-2.0 | Embedded local PostgreSQL runtime (WASM) |
| `postgres` | Unlicense | PostgreSQL client driver for Supabase/Neon/Docker |
| `fast-xml-parser` | MIT | RSS, Atom, and arXiv XML parser |
| `typescript` | Apache-2.0 | Static typing and compiler |
| `@types/node`, `@types/react`, `@types/react-dom` | MIT | TypeScript definitions |

## Architectural References (No Code Copied)

The following projects were studied for architectural, UX, or protocol inspiration only; no source code from AGPL-3.0 or GPL-3.0 repositories is included in Nexus:

- `karakeep-app/karakeep` (AGPL-3.0) — MV3 minimal permission model and capture UX ideas
- `linkwarden/linkwarden` (AGPL-3.0) — Collection organization patterns
- `glanceapp/glance` (AGPL-3.0) — Calm dashboard information hierarchy
- `RSSNext/Folo` (AGPL-3.0 w/ exception) — Unified discovery feed presentation
- `sansan0/TrendRadar` (GPL-3.0) — Trend detection & MCP workflow concepts
- `sissbruecker/linkding` (MIT) — Metadata-optional fast bookmark API & saved-filter bundle pattern
- `AmintaCCCP/GithubStarsManager` (MIT) — Outbound SSRF gating, secret redaction, and MCP design patterns

Users are responsible for honoring the licenses and terms of service of any external APIs, RSSHub instances, or community connectors they connect.
