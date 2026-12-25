# Nexus API Contract

## Stable Capture API — `POST /api/v1/items`
Used identically by the web UI, Firefox/Chrome/Edge extensions, Android Share client, and CLI.

- **Auth:** Session cookie OR `Authorization: Bearer nx_...` (requires `capture` or `admin` scope).
- **Rate limit:** 120 captures/minute per user. Max payload: 64 KB.
- **Non-blocking:** Saves immediately without waiting for AI or external metadata fetches.

### Request body
```json
{
  "url": "https://github.com/example/repo",
  "title": "Optional title",
  "description": "Optional summary or og:description",
  "selectedText": "Optional highlighted excerpt",
  "note": "Personal note",
  "tags": ["ai", "reading"],
  "collectionIds": ["col_abc123"],
  "client": "extension",
  "capturedAt": "2026-12-25T10:00:00Z",
  "idempotencyKey": "ext_unique_key"
}
```
### Responses
- `201 Created` — New item saved (`{ version: "v1", item, duplicated: false }`).
- `200 OK` — Duplicate URL or idempotency key; existing notes/tags merged (`duplicated: true`).
- `400` / `401` / `403` / `413` / `429` — Clear JSON `{ error: string }`.

## Other Core Endpoints
- `POST /api/auth/register` · `POST /api/auth/login` · `POST /api/auth/logout` · `GET /api/auth/me`
- `POST /api/onboarding`
- `GET /api/feed?spaceId=&mode=&source=&type=&q=&saved=1&collectionId=&weights=`
- `PATCH /api/items/:id/state` · `POST /api/items/:id/summarize`
- `GET/POST/PATCH/DELETE /api/spaces` · `/api/connectors` · `/api/collections`
- `POST /api/connectors/sync` · `POST /api/connectors/test`
- `GET/POST/DELETE /api/tokens`
- `GET/PATCH /api/settings/ai`
- `POST /api/assistant`
- `GET /api/export?format=json|opml` · `POST /api/import` · `DELETE /api/account` · `GET /api/health`
