# Windows Desktop Guide

## Option 1 — Native Windows Installer (`Nexus_0.3.0_x64-setup.exe`, Recommended)
1. Download **`Nexus_0.3.0_x64-setup.exe`** (~2.03 MB) from [GitHub Releases](https://github.com/pkpranav-projects/NEXUS/releases/tag/v0.3.0) (built with Tauri v2 + WebView2).
2. Run the installer — it installs **Nexus** per-user with:
   - Desktop & Start Menu shortcuts (custom Nexus `.ico` icon)
   - System tray icon (`Open Nexus` / `Quit`)
   - Single-instance lock
   - Custom `nexus://` deep-link scheme
   - Native Windows notifications support
3. Launch **Nexus**:
   - If your local Nexus server is running (`npm run dev` at `http://127.0.0.1:3000`), it opens straight into your workspace.
   - Otherwise, it opens the built-in Nexus launcher screen where you can connect to any hosted/self-hosted Nexus URL or retry local.

> **Note:** The `.exe` is unsigned (open-source community build), so Windows SmartScreen may show *"More info → Run anyway"* on first launch.

## Option 2 — Install as PWA (Zero `.exe`)
1. Run `npm install` then `npm run dev` inside the cloned repo.
2. Open `http://localhost:3000` in Microsoft Edge or Google Chrome.
3. Click the **Install Nexus** icon in the address bar.

## Build the `.exe` From Source
Requires Rust (`stable-x86_64-pc-windows-msvc`), VS 2022 C++ Build Tools, and WebView2:
```powershell
node apps/desktop/scripts/gen-icons.mjs
npx @tauri-apps/cli@2 build --config apps/desktop/src-tauri/tauri.conf.json --bundles nsis
```
Output: `apps/desktop/src-tauri/target/release/bundle/nsis/Nexus_0.3.0_x64-setup.exe`.
