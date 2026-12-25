import { NextResponse } from "next/server";
import { desc, eq, isNull, or } from "drizzle-orm";
import { getDb, items, userItemStates } from "@nexus/db";
import { clusterDuplicates } from "@nexus/connector-sdk";
import { computeWorkspaceInsights } from "@nexus/ranking-engine";
import type { UserItemState } from "@nexus/shared-types";
import { getAuthUser, jsonError, serializeItemRow } from "@/lib/server";

export async function GET(req: Request) {
  const auth = await getAuthUser(req);
  if (!auth) return jsonError("Authentication required", 401);

  const db = await getDb();
  const [rawItems, stateRows] = await Promise.all([
    db
      .select()
      .from(items)
      .where(or(isNull(items.ownerUserId), eq(items.ownerUserId, auth.userId)))
      .orderBy(desc(items.publishedAt), desc(items.fetchedAt))
      .limit(400),
    db.select().from(userItemStates).where(eq(userItemStates.userId, auth.userId)),
  ]);

  const stateMap = new Map<string, UserItemState>();
  for (const s of stateRows) {
    stateMap.set(s.itemId, {
      itemId: s.itemId,
      isSaved: s.isSaved,
      isFavorite: s.isFavorite,
      isReadLater: s.isReadLater,
      isRead: s.isRead,
      isArchived: s.isArchived,
      isHidden: s.isHidden,
      feedback: s.feedback,
      note: s.note,
      customTags: s.customTags ?? [],
      collectionIds: s.collectionIds ?? [],
      savedAt: s.savedAt ? s.savedAt.toISOString() : null,
      readAt: s.readAt ? s.readAt.toISOString() : null,
    });
  }

  const clustered = clusterDuplicates(rawItems.map(serializeItemRow));
  const insights = computeWorkspaceInsights(clustered, stateMap);
  return NextResponse.json({ insights });
}
