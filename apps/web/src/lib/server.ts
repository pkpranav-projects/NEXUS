import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb, users } from "../../../../database/index.ts";
import { SESSION_COOKIE_NAME, verifySessionToken } from "../../../../server/security/index.ts";
import { authenticateBearerToken } from "../../../../server/ingestion/index.ts";

export interface AuthContext {
  userId: string;
  email: string;
  displayName: string;
  onboarded: boolean;
  primaryIntent: string | null;
  authMethod: "session" | "bearer";
  scopes: string[];
}

export async function getAuthUser(request?: Request): Promise<AuthContext | null> {
  // 1. Check Bearer API token (used by Firefox/Chrome/Edge extensions, Android, CLI)
  const authHeader = request?.headers.get("authorization");
  if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
    const raw = authHeader.slice(7).trim();
    if (raw) {
      const tokenAuth = await authenticateBearerToken(raw);
      if (tokenAuth) {
        const db = await getDb();
        const rows = await db.select().from(users).where(eq(users.id, tokenAuth.userId)).limit(1);
        const u = rows[0];
        if (!u) return null;
        return {
          userId: u.id,
          email: u.email,
          displayName: u.displayName,
          onboarded: u.onboarded,
          primaryIntent: u.primaryIntent,
          authMethod: "bearer",
          scopes: tokenAuth.scopes,
        };
      }
    }
    return null;
  }

  // 2. Check HttpOnly signed session cookie
  const cookieStore = await cookies();
  const cookieVal = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const userId = verifySessionToken(cookieVal);
  if (!userId) return null;

  const db = await getDb();
  const rows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  const u = rows[0];
  if (!u) return null;
  return {
    userId: u.id,
    email: u.email,
    displayName: u.displayName,
    onboarded: u.onboarded,
    primaryIntent: u.primaryIntent,
    authMethod: "session",
    scopes: ["read", "capture", "admin"],
  };
}

export function jsonError(message: string, status = 400): NextResponse {
  return NextResponse.json({ error: message }, { status });
}

export function sessionCookieOptions(req?: Request) {
  let isHttps = false;
  if (process.env.NEXUS_COOKIE_SECURE === "true") {
    isHttps = true;
  } else if (req) {
    const proto = req.headers.get("x-forwarded-proto");
    if (proto) {
      isHttps = proto.split(",")[0]?.trim() === "https";
    } else {
      try {
        isHttps = new URL(req.url).protocol === "https:";
      } catch {
        isHttps = false;
      }
    }
  }
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isHttps,
    path: "/",
    maxAge: 60 * 60 * 24 * 14,
  };
}

export function serializeItemRow(row: typeof import("../../../../database/schema.ts").items.$inferSelect) {
  return {
    id: row.id,
    source: row.source,
    connectorId: row.connectorId,
    externalId: row.externalId,
    canonicalUrl: row.canonicalUrl,
    url: row.url,
    contentHash: row.contentHash,
    contentType: row.contentType as import("@nexus/shared-types").ContentType,
    title: row.title,
    description: row.description,
    excerpt: row.excerpt,
    author: row.author,
    domain: row.domain,
    publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
    fetchedAt: row.fetchedAt.toISOString(),
    tags: Array.isArray(row.tags) ? row.tags : [],
    imageUrl: row.imageUrl,
    metrics: row.metrics ?? {},
    previousMetrics: row.previousMetrics ?? null,
    metadata: row.metadata ?? {},
    provenance: (row.provenance as { trustLevel: "official_api" }) ?? { trustLevel: "official_api" },
    visibility: (row.visibility === "private" ? "private" : "public") as "public" | "private",
    cachePolicy: (row.cachePolicy === "excerpt_allowed" || row.cachePolicy === "full_allowed" ? row.cachePolicy : "metadata_only") as "metadata_only" | "excerpt_allowed" | "full_allowed",
    clusterSize: 1,
    clusterSources: [],
  };
}
