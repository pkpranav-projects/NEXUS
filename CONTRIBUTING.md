# Contributing to Nexus

Thank you for helping build an open, user-controlled discovery platform!

## Development Setup
1. Node.js 22+ and npm.
2. `npm install`
3. `npm run dev` (starts on `http://localhost:3000` with embedded PGlite).

## Before Opening a PR
- `npm run typecheck`
- `npm test`
- `npm run build:ext`
- `npm run build`
- Confirm new dependencies have MIT/Apache-2.0/BSD/ISC-compatible licenses and update `THIRD_PARTY_NOTICES.md`.
- Keep all external HTTP calls routed through `safeFetch()` in `@nexus/connector-sdk`.
