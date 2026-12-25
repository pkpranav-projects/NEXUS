# Android Strategy & Share Integration

## Available Today (Zero-Install PWA Share Target)
Nexus includes a Web App Manifest `share_target` (`/?capture=1&title=&text=&url=`). When installed from Chrome/Edge on Android (e.g., Nothing Phone 3a), sharing a link from Reddit, GitHub, YouTube, or a browser opens Nexus pre-filled in the **Capture URL** dialog.

## Planned Native Android Client (Phase 4)
**Recommendation:** **React Native / Expo** (reuses `@nexus/shared-types` and `@nexus/api-client` directly; compact Hermes runtime; mature Android Share Intent plugins; `expo-secure-store` for Android Keystore token storage; offline SQLite cache via `expo-sqlite`).

Essential flow:
`Any Android App → Share → Save to Nexus → Pick Collection & Tags → POST /api/v1/items (with offline queue + idempotency key) → Synced with Windows & Web.`

Target hardware profile: smooth scrolling & low battery footprint on mid-range devices (such as Nothing Phone 3a) with zero mandatory on-device LLM requirement.
