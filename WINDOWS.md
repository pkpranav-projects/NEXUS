# Windows Desktop Guide

## Option 1 — Run Locally & Install as PWA (Recommended Today)
1. Install Node.js 22+ and run `npm install` then `npm run dev`.
2. Open `http://localhost:3000` in Microsoft Edge or Google Chrome.
3. Click the **Install Nexus** icon in the address bar (PWA manifest included at `/manifest.json` with offline shell caching via `/sw.js`).

## Option 2 — Tauri v2 Native Shell (`apps/desktop/src-tauri/`)
A lightweight Tauri v2 Rust scaffold is included in `apps/desktop/src-tauri/` providing:
- System tray integration (Open / Quit)
- Single-instance lock
- Custom `nexus://` deep-link scheme
- Native notifications plugin

It connects to your shared local or hosted Nexus web URL so Windows, Web, Extension, and Android stay perfectly synced without duplicating a backend.

> **Requirement:** Full Windows `.msi` / `.exe` packaging requires building icons + running `cargo tauri build` via the Tauri CLI once you configure your target server URL.
