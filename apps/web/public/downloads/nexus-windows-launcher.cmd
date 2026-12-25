@echo off
title Nexus — Local Discovery Workspace
echo Starting Nexus...
where node >nul 2>nul || (echo Please install Node.js 22+ from https://nodejs.org && pause && exit /b 1)
if exist package.json (
  call npm install --no-audit --no-fund
  start http://localhost:3000
  call npm run dev
) else (
  echo Run this launcher inside your cloned Nexus folder.
  pause
)
