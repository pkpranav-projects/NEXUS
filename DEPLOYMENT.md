# Deployment Guide (Free-Tier & Self-Hosted)

## 1. Local Windows (Zero-Cost, Zero-Docker)
```powershell
npm install
npm run dev
```
Runs embedded **PGlite** PostgreSQL inside `./data/pglite`.

## 2. Hosted Free-Tier Prototype (Vercel Hobby + Supabase or Neon)
1. Provision a free PostgreSQL database on **Supabase** (500 MB + optional Auth/Storage; note 7-day idle pause) or **Neon** (0.5 GB serverless Postgres; short wake cold start).
2. Run `database/migrations/0001_init.sql` (automatic on first boot via `getDb()`, or run manually). Optionally run `database/migrations/0002_supabase_rls.sql` on Supabase.
3. Import the repo into **Vercel Hobby** (personal/non-commercial use only; `vercel.json` is pre-configured).
4. Set environment variables:
   - `DATABASE_URL=postgresql://...`
   - `NEXUS_SECRET_KEY=<32+ char random secret>`
   - `GITHUB_TOKEN=<optional PAT>`
5. Configure a free scheduled job (Vercel Cron / Cloudflare Cron / GitHub Actions) calling `POST /api/connectors/sync` with a user Bearer token.

> **Important:** Verify current provider pricing/free-tier quotas before deploying. No paid infrastructure is activated automatically.

## 3. Docker Self-Hosting (`docker-compose.yml`)
```powershell
docker compose up --build -d
```
Runs PostgreSQL 17 with `pgvector` + the Nexus web app on port `3000`. Set strong `POSTGRES_PASSWORD` and `NEXUS_SECRET_KEY` values in `.env`.
