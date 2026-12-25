# Browser Extension Guide (Firefox, Chrome, Edge)

Located in `apps/extension/`. Uses a single shared Manifest V3 codebase built into browser-specific packages.

## Build Packages
```powershell
npm run build:ext
```
Generates:
- `apps/extension/dist/firefox/` (`background.scripts`, `gecko.id`)
- `apps/extension/dist/chrome/` (`background.service_worker`)
- `apps/extension/dist/edge/` (`background.service_worker`)

## Load Locally in Firefox
1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on...**.
3. Pick `apps/extension/dist/firefox/manifest.json`.
4. Open the Nexus web app → **Settings → Extension & Client API Tokens** → generate a token.
5. Click the Nexus toolbar icon → **Settings** → enter your server URL (`http://localhost:3000` or hosted URL) and token.

## Usage
- Right-click **any webpage**, **link**, or **highlighted text** → **Save to Nexus**.
- Press `Ctrl+Shift+Y` (`Cmd+Shift+Y` on macOS) to save the active tab.
- Captures work even on Reddit, X, LinkedIn, GitHub, and YouTube because metadata is read from your active tab — no server scraping needed.
- Offline captures queue automatically in local storage and retry with idempotency keys.

## Store Privacy Checklist
- Permissions requested: `storage`, `contextMenus`, `activeTab`, `scripting`, optional `<all_urls>` only when needed.
- Never reads or transmits browsing history, cookies, passwords, or unrelated tabs.
- Do not publish externally to AMO / Chrome Web Store / Edge Add-ons without explicit review and replacing placeholder `icon.png` with branded 48/128 PNG icons.
