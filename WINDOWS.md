# Windows Desktop Guide

## Option 1 — Self-Contained Windows Installer (`Nexus_0.4.0_x64-setup.exe`, Recommended)
1. Download **`Nexus_0.4.0_x64-setup.exe`** (~42.7 MB) from [GitHub Releases](https://github.com/pkpranav-projects/NEXUS/releases/tag/v0.4.0) (built with Tauri v2 + WebView2).
2. Run the installer — it installs **Nexus** per-user with **no Node.js, terminal, or `git clone` required**:
   - Bundled Next.js standalone server + Node.js runtime + embedded PGlite (PostgreSQL WASM) database
   - Auto-starts hidden in the background when you open Nexus and stops cleanly on Quit
   - Persistent local data & encryption key stored in `%APPDATA%\dev.pkpranav.nexus\data\` (`pglite/` and `.nexus_master_key`)
   - Startup log written to `%APPDATA%\dev.pkpranav.nexus\data\server.log`
   - Also serves `http://127.0.0.1:3000` while open so the Firefox/Chrome/Edge extensions can capture directly into your desktop library (auto-reuses an existing Nexus instance on `3000` or picks a free port `3001..3025`)
   - Desktop & Start Menu shortcuts (custom Nexus `.ico` icon)
   - System tray icon (`Open Nexus` / `Quit`), single-instance lock, `nexus://` deep-link scheme, native Windows notifications
   - Collapsible option on the startup splash screen to connect to a remote/self-hosted Nexus URL instead

> **Notes:**
> - First launch takes ~15–25 seconds while the embedded server and local database initialize.
> - The `.exe` is unsigned (open-source community build), so Windows SmartScreen may show *"More info → Run anyway"* on first launch.

## Option 2 — Install as PWA (Zero `.exe`)
1. Run `npm install` then `npm run dev` inside the cloned repo.
2. Open `http://localhost:3000` in Microsoft Edge or Google Chrome.
3. Click the **Install Nexus** icon in the address bar.

## Build the `.exe` From Source
Requires Node.js, Rust (`stable-x86_64-pc-windows-msvc`), VS 2022 C++ Build Tools, and WebView2:
```powershell
node apps/desktop/scripts/gen-icons.mjs
node apps/desktop/scripts/stage-bundle.mjs
npx @tauri-apps/cli@2 build --config apps/desktop/src-tauri/tauri.conf.json --bundles nsis
```
Output: `apps/desktop/src-tauri/target/release/bundle/nsis/Nexus_0.4.0_x64-setup.exe`.

If `C:` is low on disk space, redirect Rust and temp output to another drive before running `tauri build`:
```powershell
$env:CARGO_TARGET_DIR = "D:\nexus-build-tmp\target"
$env:TEMP = "D:\nexus-build-tmp\tmp"
$env:TMP = "D:\nexus-build-tmp\tmp"
```