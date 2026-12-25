# Nexus Roadmap & Implementation Status

| Phase | Scope | Status | Completion |
| :--- | :--- | :--- | :--- |
| **Phase 0** | Open-source research, license audit, architecture, monorepo setup | **Complete** | **100%** |
| **Phase 1** | Windows-first web app + PWA, auth, PGlite/Postgres DB, 5 built-in open connectors (GitHub, HN, arXiv, HF, RSS), manual declarative connector builder, Spaces, explainable ranking + simple abstraction dial, Library, Collections, search, `POST /api/v1/items`, real PNG icons | **Complete (local-first verified)** | **~95%** (remaining: optional drag-and-drop visual selector / bulk ops) |
| **Phase 2** | Public live preview API (`/api/preview`), scheduled cron sync (`/api/cron/sync` secured by `CRON_SECRET`), GitHub Actions CI + scheduled sync workflow, Vercel/Docker/Supabase RLS configs | **Code & config complete** (not yet deployed publicly — requires your Supabase/Neon/Vercel account & secrets) | **~75%** |
| **Phase 3** | Firefox, Chrome, and Edge MV3 extensions (right-click page/link/selection, popup, shortcut, offline queue, idempotency, real 48/128px PNG icons) | **Packaged locally** (`apps/extension/dist/{firefox,chrome,edge}`; store publishing pending user review) | **~85%** |
| **Phase 4** | Android app + system share target (`Share -> Save to Nexus`) | **PWA `share_target` live**; native React Native/Expo app not yet scaffolded | **~20%** |
| **Phase 5** | Universal AI gateway (BYOK + Ollama/LM Studio summaries & cited Q&A), AI-assisted connector generation, visual builder, inbound/outbound MCP | **AI gateway & cited Q&A live**; AI connector builder, repair & MCP runtime not yet built | **~40%** |
| **Phase 6** | Community registry, shareable feed packs, knowledge graph, hardware-aware recs, project opportunity engine | **Built-in preset feed packs live**; registry backend, graph & opportunity engine not yet built | **~15%** |
| **Phase 7** | Windows NSIS `.exe` installer (`Nexus_0.3.0_x64-setup.exe`), store listings, E2E test suite, external security audit | **Unsigned `.exe` installer built & released**; code-signing, Playwright E2E, and store publishing pending | **~45%** |
