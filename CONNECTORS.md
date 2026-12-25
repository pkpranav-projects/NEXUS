# Connectors Guide

## Built-In Open Connectors (MVP)
1. **GitHub (`github`)** — Official REST Search API (`api.github.com/search/repositories`). Optional `github_pat` secret raises quota from 60 → 5,000 req/hr.
2. **Hacker News (`hackernews`)** — Official Algolia HN Search API (`hn.algolia.com/api/v1`). Supports `front_page`, `show_hn`, `ask_hn`, `story`.
3. **arXiv (`arxiv`)** — Official Atom API (`export.arxiv.org/api/query`) parsed safely via `fast-xml-parser`.
4. **Hugging Face (`huggingface`)** — Official Daily Papers and Trending Models REST APIs.
5. **RSS / Atom (`rss`)** — Standards-compliant RSS 2.0 & Atom parser with OPML import/export.

## Declarative Manual Connector Schema
Exportable, secret-free JSON configuration validated by `ManualConnectorConfigSchema`:

```json
{
  "connectionType": "rest_json",
  "endpoint": "https://hn.algolia.com/api/v1/search?tags=show_hn",
  "method": "GET",
  "headers": {},
  "queryParams": {},
  "authRef": null,
  "itemsPath": "hits",
  "fieldMap": {
    "title": "title",
    "url": "url",
    "description": "story_text",
    "author": "author",
    "publishedAt": "created_at",
    "points": "points"
  },
  "refreshIntervalMinutes": 60,
  "contentType": "article",
  "allowPrivateNetwork": false
}
```
Use **Sources → Manual Connector Builder → Test & Preview** to validate live output before saving.
