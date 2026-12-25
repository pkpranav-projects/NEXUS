import { NextResponse } from "next/server";
import { desc, isNull } from "drizzle-orm";
import { getDb, items } from "@nexus/db";
import { clusterDuplicates } from "@nexus/connector-sdk";
import { detectEmergingSignals } from "@nexus/ranking-engine";
import { serializeItemRow } from "@/lib/server";

export const dynamic = "force-dynamic";

/**
 * Unauthenticated read-only preview of public open-source discoveries ONLY.
 * Never returns private user captures, user emails, notes, tokens, or secrets.
 */
export async function GET() {
  try {
    const db = await getDb();
    const publicRows = await db
      .select()
      .from(items)
      .where(isNull(items.ownerUserId))
      .orderBy(desc(items.publishedAt), desc(items.fetchedAt))
      .limit(80);

    const normalized = publicRows.map(serializeItemRow);
    const clustered = clusterDuplicates(normalized);
    const emerging = detectEmergingSignals(clustered).slice(0, 6);

    // Keep up to 4 items per source and interleave round-robin so hero cards show diverse sources
    const bySource = new Map<string, typeof clustered>();
    for (const it of clustered) {
      const bucket = bySource.get(it.source) ?? [];
      if (bucket.length < 4) {
        bucket.push(it);
        bySource.set(it.source, bucket);
      }
    }
    const buckets = [...bySource.values()];
    const showcase: typeof clustered = [];
    for (let i = 0; i < 4; i++) {
      for (const b of buckets) {
        if (b[i]) showcase.push(b[i]!);
      }
    }

    return NextResponse.json({
      live: showcase.length > 0,
      totalPublicItems: clustered.length,
      sources: [...new Set(clustered.map((i) => i.source))],
      emerging,
      items: showcase,
    });
  } catch {
    return NextResponse.json({ live: false, totalPublicItems: 0, sources: [], emerging: [], items: [] });
  }
}
