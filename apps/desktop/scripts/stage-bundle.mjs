import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";

const repoRoot = path.resolve(import.meta.dirname, "../../..");
const webDir = path.join(repoRoot, "apps", "web");
const resourcesDir = path.join(repoRoot, "apps", "desktop", "src-tauri", "resources");
const serverOut = path.join(resourcesDir, "server");

console.log("1. Building Next.js standalone production bundle...");
execSync("npm --workspace=@nexus/web run build", {
  cwd: repoRoot,
  stdio: "inherit",
});

console.log("2. Staging standalone server into Tauri resources...");
fs.rmSync(resourcesDir, { recursive: true, force: true });
fs.mkdirSync(serverOut, { recursive: true });

const standaloneDir = path.join(webDir, ".next", "standalone");
if (!fs.existsSync(standaloneDir)) {
  throw new Error(`Missing standalone build output at ${standaloneDir}. Check output: "standalone" in next.config.ts`);
}

fs.cpSync(standaloneDir, serverOut, { recursive: true });

// Ensure static assets & public dir are copied into the traced apps/web directory
const targetWebDir = fs.existsSync(path.join(serverOut, "apps", "web"))
  ? path.join(serverOut, "apps", "web")
  : serverOut;

fs.cpSync(path.join(webDir, ".next", "static"), path.join(targetWebDir, ".next", "static"), {
  recursive: true,
});
fs.cpSync(path.join(webDir, "public"), path.join(targetWebDir, "public"), {
  recursive: true,
});

// Remove any large .exe accidentally inside staged public/downloads
const stagedDownloads = path.join(targetWebDir, "public", "downloads");
if (fs.existsSync(stagedDownloads)) {
  for (const f of fs.readdirSync(stagedDownloads)) {
    if (f.endsWith(".exe")) fs.rmSync(path.join(stagedDownloads, f), { force: true });
  }
}

// Explicitly copy database SQL migrations & full PGlite WASM/data dist
const migSrc = path.join(repoRoot, "database", "migrations");
const migDst = path.join(serverOut, "database", "migrations");
fs.mkdirSync(migDst, { recursive: true });
fs.cpSync(migSrc, migDst, { recursive: true });

const pgliteDistSrc = path.join(repoRoot, "node_modules", "@electric-sql", "pglite", "dist");
const pgliteDistDst = path.join(serverOut, "node_modules", "@electric-sql", "pglite", "dist");
if (fs.existsSync(pgliteDistSrc)) {
  fs.mkdirSync(pgliteDistDst, { recursive: true });
  fs.cpSync(pgliteDistSrc, pgliteDistDst, { recursive: true });
}

console.log("3. Bundling node.exe runtime into Tauri resources...");
const nodeBin = process.execPath;
fs.copyFileSync(nodeBin, path.join(resourcesDir, "node.exe"));

console.log(`Staged self-contained server & node.exe at ${resourcesDir}`);
