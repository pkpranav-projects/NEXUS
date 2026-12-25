import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { connectors, getDb } from "@nexus/db";
import { syncConnectorById } from "@nexus/ingestion";
import { jsonError } from "@/lib/server";

export const dynamic = "force-dynamic";

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Phase 2 scheduled sync endpoint for Vercel Cron, Cloudflare Cron Triggers,
 * GitHub Actions scheduled workflows, or Windows Task Scheduler.
 * Secured via CRON_SECRET environment variable (Bearer token).
 */
export async function POST(req: Request) {
  const expected = process.env.CRON_SECRET?.trim();
  if (!expected || expected.length < 16) {
    return jsonError("CRON_SECRET is not configured on this server (minimum 16 characters).", 503);
  }
  const authHeader = req.headers.get("authorization") ?? "";
  const supplied = authHeader.toLowerCase().startsWith("bearer ") ? authHeader.slice(7).trim() : "";
  if (!supplied || !safeEqual(supplied, expected)) {
    return jsonError("Unauthorized cron invocation.", 401);
  }

  const db = await getDb();
  const enabled = await db.select().from(connectors).where(eq(connectors.enabled, true)).limit(25);

  const startedAt = Date.now();
  const settled = await Promise.allSettled(
    enabled.map((c) => syncConnectorById(c.userId, c.id))
  );

  const reports = settled.map((res, idx) => {
    const c = enabled[idx]!;
    if (res.status === "fulfilled") return res.value;
    return {
      connectorId: c.id,
      name: c.name,
      kind: c.kind,
      status: "error",
      fetched: 0,
      warnings: [],
      error: String(res.reason),
    };
  });

  return NextResponse.json({
    ok: true,
    syncedConnectors: reports.length,
    totalFetched: reports.reduce((sum, r) => sum + r.fetched, 0),
    durationMs: Date.now() - startedAt,
    reports,
  });
}

export async function GET(req: Request) {
  // Vercel Cron invokes GET by default; delegate to identical auth-checked handler
  return POST(req);
}
