import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { connectors, getDb } from "@nexus/db";
import { captureUrlForUser } from "@nexus/ingestion";
import { getAuthUser, jsonError } from "@/lib/server";

const ImportSchema = z.object({
  type: z.enum(["opml", "bookmarks_html"]),
  content: z.string().min(1).max(2_000_000),
});

export async function POST(req: Request) {
  const auth = await getAuthUser(req);
  if (!auth) return jsonError("Authentication required", 401);
  const body = await req.json().catch(() => null);
  const parsed = ImportSchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid import payload", 400);

  if (parsed.data.type === "opml") {
    const matches = [...parsed.data.content.matchAll(/<outline\b([^>]+)>/gi)];
    const db = await getDb();
    let imported = 0;
    for (const m of matches) {
      const attrs = m[1] ?? "";
      const xmlUrl = attrs.match(/xmlUrl=["']([^"']+)["']/i)?.[1];
      if (!xmlUrl || !/^https?:\/\//i.test(xmlUrl)) continue;
      const title =
        attrs.match(/title=["']([^"']+)["']/i)?.[1] ??
        attrs.match(/text=["']([^"']+)["']/i)?.[1] ??
        xmlUrl;
      await db.insert(connectors).values({
        id: `conn_${crypto.randomUUID().slice(0, 12)}`,
        userId: auth.userId,
        name: title.slice(0, 120),
        kind: "rss",
        description: "Imported via OPML",
        enabled: true,
        config: { feedUrl: xmlUrl, sourceLabel: "rss", limit: 15 },
        credibilityWeight: 0.74,
        refreshIntervalMinutes: 120,
      });
      imported += 1;
    }
    return NextResponse.json({ imported, type: "opml" });
  }

  // Browser bookmarks HTML import
  const links = [...parsed.data.content.matchAll(/<a\b[^>]*href=["'](https?:\/\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)];
  let imported = 0;
  for (const l of links.slice(0, 100)) {
    const url = l[1];
    const title = (l[2] ?? "").replace(/<[^>]+>/g, "").trim();
    if (!url) continue;
    try {
      await captureUrlForUser(auth.userId, { url, title: title || undefined, client: "import" });
      imported += 1;
    } catch {
      // skip invalid urls
    }
  }
  return NextResponse.json({ imported, type: "bookmarks_html" });
}
