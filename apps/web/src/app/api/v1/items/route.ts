import { NextResponse } from "next/server";
import { and, desc, eq, isNull, or } from "drizzle-orm";
import { CaptureRequestSchema } from "@nexus/shared-types";
import { getDb, items, userItemStates } from "@nexus/db";
import { captureUrlForUser } from "@nexus/ingestion";
import { checkRateLimit } from "@nexus/security";
import { getAuthUser, jsonError, serializeItemRow } from "@/lib/server";

export async function OPTIONS() {
  return new NextResponse(null, { status: 204 });
}

export async function GET(req: Request) {
  const auth = await getAuthUser(req);
  if (!auth) return jsonError("Authentication required", 401);
  if (!auth.scopes.includes("read") && !auth.scopes.includes("admin")) {
    return jsonError("Token missing required 'read' scope", 403);
  }

  const url = new URL(req.url);
  const limit = Math.min(100, Math.max(1, Number(url.searchParams.get("limit") ?? 40)));
  const savedOnly = url.searchParams.get("saved") === "1";

  const db = await getDb();
  const stateRows = await db
    .select()
    .from(userItemStates)
    .where(eq(userItemStates.userId, auth.userId));
  const stateMap = new Map(stateRows.map((s) => [s.itemId, s]));

  const visibleItems = await db
    .select()
    .from(items)
    .where(or(isNull(items.ownerUserId), eq(items.ownerUserId, auth.userId)))
    .orderBy(desc(items.fetchedAt))
    .limit(savedOnly ? 300 : limit);

  const output = visibleItems
    .filter((row) => (!savedOnly ? true : Boolean(stateMap.get(row.id)?.isSaved)))
    .slice(0, limit)
    .map((row) => ({
      ...serializeItemRow(row),
      userState: stateMap.get(row.id) ?? null,
    }));

  return NextResponse.json({
    version: "v1",
    count: output.length,
    items: output,
  });
}

export async function POST(req: Request) {
  const auth = await getAuthUser(req);
  if (!auth) return jsonError("Authentication required. Provide a session cookie or Bearer API token.", 401);
  if (!auth.scopes.includes("capture") && !auth.scopes.includes("admin")) {
    return jsonError("Token missing required 'capture' scope", 403);
  }

  if (!checkRateLimit(`capture:${auth.userId}`, 120, 60_000).allowed) {
    return jsonError("Rate limit exceeded (120 captures/min).", 429);
  }

  const rawText = await req.text();
  if (rawText.length > 64_000) {
    return jsonError("Payload exceeds 64 KB limit.", 413);
  }

  let body: unknown;
  try {
    body = JSON.parse(rawText);
  } catch {
    return jsonError("Invalid JSON request body.", 400);
  }

  const parsed = CaptureRequestSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message ?? "Invalid capture payload", 400);
  }

  const result = await captureUrlForUser(auth.userId, parsed.data, { fetchMetaAsync: true });
  return NextResponse.json(
    {
      version: "v1",
      item: result.item,
      duplicated: result.duplicated,
    },
    { status: result.duplicated ? 200 : 201 }
  );
}
