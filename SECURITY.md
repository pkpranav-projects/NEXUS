# Security & Privacy Architecture

| Threat | Implemented Mitigation |
| :--- | :--- |
| **SSRF / DNS rebinding** | `safeFetch()` validates URL scheme (`http`/`https`), rejects embedded credentials, resolves DNS and blocks private/loopback/link-local/metadata IPv4+IPv6 ranges (`127.0.0.0/8`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.169.254`, `::1`, `fc00::/7`, `fe80::/10`), and re-validates every manual redirect hop. Private endpoints require explicit user opt-in (`allowPrivateNetwork`). |
| **Large/malicious responses** | Streaming byte limit (2 MB default) and hard `AbortController` timeouts. |
| **Password & token theft** | Salted `crypto.scrypt` password hashing with timing-safe verification; HMAC-SHA256 signed `HttpOnly` session cookies; Bearer API tokens stored only as SHA-256 hashes and displayed once. |
| **Credential leakage** | Connector configs store `authRef` names only (never inline secrets). Secrets are encrypted at rest with AES-256-GCM using `NEXUS_SECRET_KEY` (or local `./data/.nexus_master_key`). Logs/errors pass through `redactSecrets()`. |
| **Prompt injection** | External article/feed text is wrapped in `<untrusted_content>` boundaries via `isolateUntrustedContent()` with closing-tag stripping before any LLM request. Models receive zero tool/secret privileges. |
| **Cross-user data leakage** | Every query enforces `userId` scoping server-side (`owner_user_id IS NULL OR owner_user_id = currentUser`). Optional Supabase RLS policy script included (`database/migrations/0002_supabase_rls.sql`). Verified in `tests/db-isolation.test.ts`. |
| **Browser extension overreach** | Minimal MV3 permissions (`storage`, `contextMenus`, `activeTab`, `scripting`). No browsing history, cookie, password, or silent full-page uploads. |
| **XSS & framing** | React escaped rendering, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, restricted `Permissions-Policy`. |
