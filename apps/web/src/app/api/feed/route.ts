import { NextResponse } from "next/server";
import { and, desc, eq, isNull, or } from "drizzle-orm";
import { getDb, itemEnrichments, items, spaces, userItemStates } from "@nexus/db";
import { clusterDuplicates } from "@nexus/connector-sdk";
import { computeWorkspaceInsights, detectEmergingSignals, rankItems } from "@nexus/ranking-engine";
import { RankingModeSchema, RankingWeightsSchema, type ItemEnrichment, type UserItemState } from "@nexus/shared-types";
import { getAuthUser, jsonError, serializeItemRow } from "@/lib/server";

export async function GET(req: Request) {
  const auth = await getAuthUser(req);
  if (!auth) return jsonError("Authentication required", 401);

  const url = new URL(req.url);
  const spaceId = url.searchParams.get("spaceId");
  const modeParam = url.searchParams.get("mode");
  const sourceFilter = url.searchParams.get("source");
  const contentTypeFilter = url.searchParams.get("type");
  const query = (url.searchParams.get("q") ?? "").trim().toLowerCase();
  const savedOnly = url.searchParams.get("saved") === "1";
  const favoritesOnly = url.searchParams.get("favorites") === "1";
  const readLaterOnly = url.searchParams.get("readLater") === "1";
  const archivedOnly = url.searchParams.get("archived") === "1";
  const collectionId = url.searchParams.get("collectionId");
  const limit = Math.min(100, Math.max(5, Number(url.searchParams.get("limit") ?? 50)));
  const offset = Math.max(0, Number(url.searchParams.get("offset") ?? 0));

  let weightOverrides: Partial<ReturnType<typeof RankingWeightsSchema.parse>> | undefined;
  const rawWeights = url.searchParams.get("weights");
  if (rawWeights) {
    try {
      weightOverrides = RankingWeightsSchema.partial().parse(JSON.parse(rawWeights));
    } catch {
      weightOverrides = undefined;
    }
  }

  const db = await getDb();
  const userSpaces = await db.select().from(spaces).where(eq(spaces.userId, auth.userId));
  const activeSpace = spaceId ? userSpaces.find((s) => s.id === spaceId) : userSpaces.find((s) => s.isDefault) ?? userSpaces[0];

  const [rawItems, stateRows, enrichmentRows] = await Promise.all([
    db
      .select()
      .from(items)
      .where(or(isNull(items.ownerUserId), eq(items.ownerUserId, auth.userId)))
      .orderBy(desc(items.publishedAt), desc(items.fetchedAt))
      .limit(350),
    db.select().from(userItemStates).where(eq(userItemStates.userId, auth.userId)),
    db.select().from(itemEnrichments).where(eq(itemEnrichments.userId, auth.userId)),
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

  const enrichmentMap = new Map<string, ItemEnrichment>();
  for (const e of enrichmentRows) {
    enrichmentMap.set(e.itemId, {
      itemId: e.itemId,
      summary: e.summary,
      keyTakeaways: e.keyTakeaways ?? [],
      suggestedTags: e.suggestedTags ?? [],
      entities: e.entities ?? [],
      noveltyScore: e.noveltyScore,
      model: e.model,
      promptVersion: e.promptVersion,
      createdAt: e.createdAt.toISOString(),
    });
  }

  let normalized = rawItems.map(serializeItemRow);

  // Filter for library views vs discovery feed
  const isLibraryView = savedOnly || favoritesOnly || readLaterOnly || archivedOnly || Boolean(collectionId);
  if (isLibraryView) {
    normalized = normalized.filter((item) => {
      const st = stateMap.get(item.id);
      if (!st) return false;
      if (savedOnly && !st.isSaved) return false;
      if (favoritesOnly && !st.isFavorite) return false;
      if (readLaterOnly && !st.isReadLater) return false;
      if (archivedOnly && !st.isArchived) return false;
      if (collectionId && !(st.collectionIds ?? []).includes(collectionId)) return false;
      return true;
    });
  } else {
    // Public discovery feed + user's own items (unless archived)
    if (activeSpace && activeSpace.connectorIds.length > 0) {
      const allowedConns = new Set(activeSpace.connectorIds);
      normalized = normalized.filter(
        (it) => it.visibility === "private" || !it.connectorId || allowedConns.has(it.connectorId)
      );
    }
    normalized = normalized.filter((it) => !stateMap.get(it.id)?.isArchived);
  }

  if (sourceFilter && sourceFilter !== "all") {
    normalized = normalized.filter((it) => it.source === sourceFilter);
  }
  if (contentTypeFilter && contentTypeFilter !== "all") {
    normalized = normalized.filter((it) => it.contentType === contentTypeFilter);
  }
  if (query) {
    normalized = normalized.filter((it) => {
      const st = stateMap.get(it.id);
      const blob = `${it.title} ${it.description} ${it.author ?? ""} ${it.domain ?? ""} ${it.tags.join(" ")} ${st?.note ?? ""} ${(st?.customTags ?? []).join(" ")}`.toLowerCase();
      return blob.includes(query);
    });
  }

  const clustered = clusterDuplicates(normalized);
  const modeParse = RankingModeSchema.safeParse(modeParam ?? activeSpace?.rankingMode ?? "most_relevant");
  const mode = modeParse.success ? modeParse.data : "most_relevant";

  const effectiveWeights = weightOverrides ?? (activeSpace?.rankingWeights as Partial<ReturnType<typeof RankingWeightsSchema.parse>> | undefined);

  const ranked = rankItems(clustered, stateMap, enrichmentMap, {
    mode,
    weights: effectiveWeights,
    interests: activeSpace?.interests ?? [],
    mutedTopics: activeSpace?.mutedTopics ?? [],
  });

  const page = ranked.slice(offset, offset + limit);
  const emerging = detectEmergingSignals(clustered);
  const insights = computeWorkspaceInsights(clustered, stateMap);
  const sourceSet = [...new Set(rawItems.map((r) => r.source))];

  return NextResponse.json({
    items: page,
    total: ranked.length,
    nextOffset: offset + page.length < ranked.length ? offset + page.length : null,
    mode,
    activeSpaceId: activeSpace?.id ?? null,
    availableSources: sourceSet,
    emerging,
    insights,
    duplicatesCollapsed: Math.max(0, normalized.length - clustered.length),
  });
}
