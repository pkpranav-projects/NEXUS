# External Account Integrations & Capability Matrix

Nexus separates **signing into Nexus** from **linking optional external accounts**. Platform access varies sharply based on official API policies as of late 2026:

| Platform | Tier | What Actually Works | Real Limitations |
| :--- | :--- | :--- | :--- |
| **GitHub** | Native Open | Public repo search, trending, stars & releases (with PAT) | 60 req/hr unauthenticated; 5,000 req/hr with PAT |
| **Hacker News** | Native Open | Front page, Show HN, Ask HN, points/comments | Read-only public API |
| **arXiv** | Native Open | Category/keyword paper search, abstracts, PDF links | Polite rate limits recommended |
| **Hugging Face** | Native Open | Daily Papers, trending models, likes/downloads | Gated/private repos require user token |
| **RSS / Atom** | Native Open | Full feed sync, OPML import/export | Depends on publisher feed support |
| **Bluesky (AT Proto)** | OAuth / Optional | Public feeds & author timelines (planned connector) | Expansion phase |
| **Mastodon (ActivityPub)** | OAuth / Optional | Instance RSS & hashtag feeds (planned) | Private home timeline needs instance OAuth |
| **YouTube** | OAuth / Optional | Channel RSS feeds + Data API v3 w/ user key | Algorithmic home feed is not exposed via API |
| **X / Twitter** | BYOK Paid | Extension/Android capture + optional pay-per-use API | `$0.005`/post read; no free read tier |
| **Reddit** | Manual Capture | Firefox/Chrome/Edge right-click save, Android share, data exports | Public `.rss` shut down (Nov 2026); new public API apps closed (Oct 2026) |
| **LinkedIn** | Manual Capture | Extension/Android link capture | No open consumer feed API; no scraping in Nexus |
