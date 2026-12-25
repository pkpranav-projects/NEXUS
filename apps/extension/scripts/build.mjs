import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { execFileSync } from "node:child_process";

const targetArg = process.argv[2] ?? "all";
const targets = targetArg === "all" ? ["firefox", "chrome", "edge"] : [targetArg];
const root = path.resolve(import.meta.dirname, "..");
const srcDir = path.join(root, "src");
const distBase = path.join(root, "dist");
const webPublic = path.resolve(root, "..", "web", "public");
const webDownloads = path.join(webPublic, "downloads");

// Zero-dependency crisp rounded Nexus PNG generator (anti-aliased SDF glyph)
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const t = Buffer.from(type, "ascii");
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.concat([t, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(crcBuf), 0);
  return Buffer.concat([len, t, data, crc]);
}

function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function renderNexusIcon(size) {
  const raw = Buffer.alloc(size * (1 + size * 4));
  const r = size * 0.24;
  const stroke = size * 0.085;

  for (let y = 0; y < size; y++) {
    const rowStart = y * (1 + size * 4);
    raw[rowStart] = 0;
    for (let x = 0; x < size; x++) {
      const px = (x + 0.5) / size;
      const py = (y + 0.5) / size;

      // Rounded rect SDF
      const qx = Math.abs(x + 0.5 - size / 2) - (size / 2 - r - 0.5);
      const qy = Math.abs(y + 0.5 - size / 2) - (size / 2 - r - 0.5);
      const rectSdf = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
      const bgAlpha = Math.max(0, Math.min(1, 0.5 - rectSdf));

      // Subtle slate-indigo obsidian surface gradient (#1a1d2e -> #0d1018) with hairline top sheen
      const t = (px * 0.4 + py * 0.6);
      let cr = Math.round(30 + (12 - 30) * t);
      let cg = Math.round(36 + (15 - 36) * t);
      let cb = Math.round(58 + (26 - 58) * t);

      // Subtle luminous border ring inside rounded rect
      if (rectSdf > -size * 0.045 && rectSdf < 0) {
        cr = Math.min(255, cr + 48);
        cg = Math.min(255, cg + 54);
        cb = Math.min(255, cb + 88);
      }

      // Stylized "N" + orbital signal dot
      const dLeft = distToSegment(px, py, 0.3, 0.72, 0.3, 0.28) * size;
      const dDiag = distToSegment(px, py, 0.3, 0.28, 0.7, 0.72) * size;
      const dRight = distToSegment(px, py, 0.7, 0.72, 0.7, 0.28) * size;
      const glyphDist = Math.min(dLeft, dDiag, dRight) - stroke * 0.5;
      const glyphAlpha = Math.max(0, Math.min(1, 0.5 - glyphDist));

      const dotDist = Math.hypot(px - 0.72, py - 0.26) * size - size * 0.068;
      const dotAlpha = Math.max(0, Math.min(1, 0.5 - dotDist));

      // Blend white glyph
      cr = cr * (1 - glyphAlpha) + 245 * glyphAlpha;
      cg = cg * (1 - glyphAlpha) + 247 * glyphAlpha;
      cb = cb * (1 - glyphAlpha) + 255 * glyphAlpha;

      // Blend crisp sky-indigo dot (#818cf8)
      cr = cr * (1 - dotAlpha) + 129 * dotAlpha;
      cg = cg * (1 - dotAlpha) + 140 * dotAlpha;
      cb = cb * (1 - dotAlpha) + 248 * dotAlpha;

      const idx = rowStart + 1 + x * 4;
      raw[idx] = Math.round(cr);
      raw[idx + 1] = Math.round(cg);
      raw[idx + 2] = Math.round(cb);
      raw[idx + 3] = Math.round(bgAlpha * 255);
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const idat = zlib.deflateSync(raw);
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([sig, pngChunk("IHDR", ihdr), pngChunk("IDAT", idat), pngChunk("IEND", Buffer.alloc(0))]);
}

const icon48 = renderNexusIcon(48);
const icon128 = renderNexusIcon(128);
const icon192 = renderNexusIcon(192);

// Also drop real PNG icons into apps/web/public for crisp PWA installability
if (fs.existsSync(webPublic)) {
  fs.writeFileSync(path.join(webPublic, "icon-128.png"), icon128);
  fs.writeFileSync(path.join(webPublic, "icon-192.png"), icon192);
}

const baseManifest = {
  manifest_version: 3,
  name: "Nexus — Save to Discovery",
  description: "Save any webpage, link, or highlighted quote straight into your Nexus library with one right-click or shortcut.",
  version: "0.2.0",
  icons: {
    "48": "icon-48.png",
    "128": "icon-128.png",
  },
  action: {
    default_popup: "popup.html",
    default_title: "Save to Nexus",
    default_icon: {
      "48": "icon-48.png",
      "128": "icon-128.png",
    },
  },
  permissions: ["storage", "contextMenus", "activeTab", "scripting"],
  optional_host_permissions: ["<all_urls>"],
  host_permissions: ["http://localhost/*", "http://127.0.0.1/*"],
  content_security_policy: {
    extension_pages: "script-src 'self'; object-src 'self'",
  },
  commands: {
    "save-current-page": {
      suggested_key: {
        default: "Ctrl+Shift+Y",
        mac: "Command+Shift+Y",
      },
      description: "Save the active tab to your Nexus library",
    },
  },
};

for (const target of targets) {
  const out = path.join(distBase, target);
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });

  for (const file of fs.readdirSync(srcDir)) {
    fs.copyFileSync(path.join(srcDir, file), path.join(out, file));
  }
  fs.writeFileSync(path.join(out, "icon-48.png"), icon48);
  fs.writeFileSync(path.join(out, "icon-128.png"), icon128);

  const manifest = { ...baseManifest };
  if (target === "firefox") {
    manifest.background = { scripts: ["background.js"], type: "module" };
    manifest.browser_specific_settings = {
      gecko: {
        id: "nexus-clipper@nexus-discovery.local",
        strict_min_version: "121.0",
      },
    };
  } else {
    manifest.background = { service_worker: "background.js", type: "module" };
  }

  fs.writeFileSync(path.join(out, "manifest.json"), JSON.stringify(manifest, null, 2));
  console.log(`Built extension package (${target}) with 48px/128px PNG icons -> ${out}`);

  // Also package real downloadable ZIP archives into apps/web/public/downloads/
  if (fs.existsSync(webPublic)) {
    fs.mkdirSync(webDownloads, { recursive: true });
    const zipPath = path.join(webDownloads, `nexus-extension-${target}.zip`);
    try {
      fs.rmSync(zipPath, { force: true });
      if (process.platform === "win32") {
        execFileSync(
          "powershell.exe",
          [
            "-NoProfile",
            "-Command",
            `Compress-Archive -Path '${out}\\*' -DestinationPath '${zipPath}' -Force`,
          ],
          { stdio: "ignore" }
        );
      } else {
        execFileSync("zip", ["-r", zipPath, "."], { cwd: out, stdio: "ignore" });
      }
      console.log(`Packaged downloadable zip -> ${zipPath}`);
    } catch (err) {
      console.warn(`Warning: could not zip ${target} extension:`, err?.message ?? err);
    }
  }
}

// Create real Windows quick-launcher script for local-first users
if (fs.existsSync(webPublic)) {
  fs.mkdirSync(webDownloads, { recursive: true });
  const launcher = [
    "@echo off",
    "title Nexus - Local Discovery Workspace",
    "echo Starting Nexus...",
    "where node >nul 2>nul || (echo Please install Node.js 22+ from https://nodejs.org && pause && exit /b 1)",
    "if exist package.json (",
    "  call npm install --no-audit --no-fund",
    "  start http://localhost:3000",
    "  call npm run dev",
    ") else (",
    "  echo Run this launcher inside your cloned Nexus folder, or download Nexus_0.3.0_x64-setup.exe from GitHub Releases.",
    "  pause",
    ")",
    "",
  ].join("\r\n");
  fs.writeFileSync(path.join(webDownloads, "nexus-windows-launcher.cmd"), launcher);
}
