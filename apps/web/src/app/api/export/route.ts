import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { collections, connectors, getDb, items, spaces, userItemStates } from "@nexus/db";
import { getAuthUser, jsonError } from "@/lib/server";

export async function GET(req: Request) {
  const auth = await getAuthUser(req);
  if (!auth) return jsonError("Authentication required", 401);

  const format = new URL(req.url).searchParams.get("format") ?? "json";
  const db = await getDb();
  const [userConns, userSpaces, userCols, states, userPrivateItems] = await Promise.all([
    db.select().from(connectors).where(eq(connectors.userId, auth.userId)),
    db.select().from(spaces).where(eq(spaces.userId, auth.userId)),
    db.select().from(collections).where(eq(collections.userId, auth.userId)),
    db.select().from(userItemStates).where(eq(userItemStates.userId, auth.userId)),
    db.select().from(items).where(eq(items.ownerUserId, auth.userId)),
  ]);

  if (format === "opml") {
    const rssConns = userConns.filter((c) => c.kind === "rss" || c.kind === "manual_rss");
    const outlines = rssConns
      .map((c) => {
        const url = String((c.config as Record<string, unknown>)?.feedUrl ?? (c.config as Record<string, unknown>)?.endpoint ?? "");
        return `    <outline text="${escXml(c.name)}" title="${escXml(c.name)}" type="rss" xmlUrl="${escXml(url)}" />`;
      })
      .join("\n");
    const opml = `<?xml version="1.0" encoding="UTF-8"?>\n<opml version="2.0">\n  <head><title>Nexus Subscriptions</title></head>\n  <body>\n${outlines}\n  </body>\n</opml>\n`;
    return new NextResponse(opml, {
      headers: {
        "Content-Type": "text/x-opml; charset=utf-8",
        "Content-Disposition": 'attachment; filename="nexus-feeds.opml"',
      },
    });
  }

  return NextResponse.json(
    {
      exportedAt: new Date().toISOString(),
      account: { id: auth.userId, email: auth.email, displayName: auth.displayName },
      spaces: userSpaces,
      collections: userCols,
      connectors: userConns.map((c) => ({ ...c, config: c.config })), // Secrets live separately in user_secrets
      savedItemStates: states,
      capturedItems: userPrivateItems,
    },
    {
      headers: {
        "Content-Disposition": 'attachment; filename="nexus-export.json"',
      },
    }
  );
}

function escXml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
