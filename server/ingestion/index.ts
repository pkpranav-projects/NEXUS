import crypto from "node:crypto";
import { and, eq, isNull, or } from "drizzle-orm";
import {
  apiTokens,
  collections,
  connectors,
  getDb,
  idempotencyKeys,
  items,
  metricSnapshots,
  spaces,
  userItemStates,
  userSecrets,
  users,
} from "../../database/index.ts";
import {
  canonicalizeUrl,
  computeContentHash,
  extractBasicPageMeta,
  extractDomain,
  fetchArxivPapers,
  fetchDevTo,
  fetchGitHubRepos,
  fetchHackerNews,
  fetchHuggingFace,
  fetchLobsters,
  fetchOpenAlex,
  fetchRssFeed,
  runManualConnector,
  safeFetch,
} from "@nexus/connector-sdk";
import {
  INTENT_PRESETS,
  ManualConnectorConfigSchema,
  type CaptureRequest,
  type IntentPresetId,
  type UniversalItem,
} from "@nexus/shared-types";
import { decryptSecret } from "../security/index.ts";

export interface SyncConnectorReport {
  connectorId: string;
  name: string;
  kind: string;
  status: "ok" | "error" | "rate_limited";
  fetched: number;
  warnings: string[];
  error?: string;
}

export async function provisionDefaultUserWorkspace(userId: string, intentId: IntentPresetId = "builder"): Promise<void> {
  const db = await getDb();
  const preset = INTENT_PRESETS.find((p) => p.id === intentId) ?? INTENT_PRESETS[2]!;

  const existingConnectors = await db.select().from(connectors).where(eq(connectors.userId, userId));
  let connectorIds: string[] = existingConnectors.map((c) => c.id);

  if (existingConnectors.length === 0) {
    const starterConnectors = [
      {
        id: `conn_${crypto.randomUUID().slice(0, 12)}`,
        userId,
        name: "GitHub Open Discovery",
        kind: "github",
        description: "Active open-source repositories across AI, security, Rust, and developer tooling.",
        enabled: preset.recommendedSources.includes("github"),
        config: { query: preset.interests.slice(0, 3).join(" OR ") || "ai OR llm OR security", createdWithinDays: 45, limit: 15 },
        credibilityWeight: 0.85,
        refreshIntervalMinutes: 60,
      },
      {
        id: `conn_${crypto.randomUUID().slice(0, 12)}`,
        userId,
        name: "Hacker News Front Page",
        kind: "hackernews",
        description: "Top engineering discussions, launches, and Show HN projects via Algolia API.",
        enabled: preset.recommendedSources.includes("hackernews"),
        config: { tag: "front_page", limit: 20 },
        credibilityWeight: 0.78,
        refreshIntervalMinutes: 30,
      },
      {
        id: `conn_${crypto.randomUUID().slice(0, 12)}`,
        userId,
        name: "arXiv Recent Research",
        kind: "arxiv",
        description: "Latest AI, ML, and cryptography/security preprints from export.arxiv.org.",
        enabled: preset.recommendedSources.includes("arxiv"),
        config: { categories: ["cs.AI", "cs.LG", "cs.CR"], limit: 12 },
        credibilityWeight: 0.92,
        refreshIntervalMinutes: 180,
      },
      {
        id: `conn_${crypto.randomUUID().slice(0, 12)}`,
        userId,
        name: "Hugging Face Daily Papers & Models",
        kind: "huggingface",
        description: "Community-curated Daily Papers and trending open-weight models.",
        enabled: preset.recommendedSources.includes("huggingface"),
        config: { mode: "both", limit: 12 },
        credibilityWeight: 0.86,
        refreshIntervalMinutes: 120,
      },
      {
        id: `conn_${crypto.randomUUID().slice(0, 12)}`,
        userId,
        name: "Simon Willison Weblog (RSS)",
        kind: "rss",
        description: "Practical LLM engineering notes, tools, and open-source observations.",
        enabled: preset.recommendedSources.includes("rss"),
        config: { feedUrl: "https://simonwillison.net/atom/everything/", sourceLabel: "rss", limit: 12 },
        credibilityWeight: 0.82,
        refreshIntervalMinutes: 120,
      },
      {
        id: `conn_${crypto.randomUUID().slice(0, 12)}`,
        userId,
        name: "Cloudflare Engineering Blog (RSS)",
        kind: "rss",
        description: "Deep dives on distributed systems, security, and internet infrastructure.",
        enabled: preset.recommendedSources.includes("rss"),
        config: { feedUrl: "https://blog.cloudflare.com/rss/", sourceLabel: "rss", limit: 10 },
        credibilityWeight: 0.84,
        refreshIntervalMinutes: 180,
      },
      {
        id: `conn_${crypto.randomUUID().slice(0, 12)}`,
        userId,
        name: "OpenAlex Academic Works",
        kind: "openalex",
        description: "Global scholarly papers & citation counts across disciplines (no key needed).",
        enabled: preset.id === "researcher" || preset.id === "student",
        config: { query: preset.interests[0] ?? "large language model", limit: 10 },
        credibilityWeight: 0.9,
        refreshIntervalMinutes: 240,
      },
      {
        id: `conn_${crypto.randomUUID().slice(0, 12)}`,
        userId,
        name: "DEV.to Engineering Articles",
        kind: "devto",
        description: "Popular developer tutorials, build logs, and open-source write-ups.",
        enabled: preset.id === "developer" || preset.id === "builder",
        config: { limit: 12 },
        credibilityWeight: 0.72,
        refreshIntervalMinutes: 120,
      },
      {
        id: `conn_${crypto.randomUUID().slice(0, 12)}`,
        userId,
        name: "Lobsters Computing Feed",
        kind: "lobsters",
        description: "Curated systems, programming languages, and security link aggregator.",
        enabled: preset.id === "developer" || preset.id === "news_reader",
        config: { limit: 15 },
        credibilityWeight: 0.83,
        refreshIntervalMinutes: 90,
      },
    ];
    await db.insert(connectors).values(starterConnectors);
    connectorIds = starterConnectors.filter((c) => c.enabled).map((c) => c.id);
  }

  const existingSpaces = await db.select().from(spaces).where(eq(spaces.userId, userId));
  if (existingSpaces.length === 0) {
    const slug = preset.defaultSpaceName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "default";
    await db.insert(spaces).values([
      {
        id: `spc_${crypto.randomUUID().slice(0, 12)}`,
        userId,
        name: preset.defaultSpaceName,
        slug,
        description: preset.tagline,
        intent: preset.id,
        accent: "indigo",
        interests: preset.interests,
        mutedTopics: [],
        connectorIds,
        sourceFilters: [],
        rankingMode: preset.rankingMode,
        rankingWeights: preset.rankingWeights,
        isDefault: true,
      },
    ]);
  }

  const existingCols = await db.select().from(collections).where(eq(collections.userId, userId));
  if (existingCols.length === 0) {
    await db.insert(collections).values([
      {
        id: `col_${crypto.randomUUID().slice(0, 12)}`,
        userId,
        name: "Reading Queue",
        description: "Saved articles, papers, and posts to review deeply.",
        color: "#4f46e5",
        isResearchFolder: false,
      },
      {
        id: `col_${crypto.randomUUID().slice(0, 12)}`,
        userId,
        name: "Research & Builds",
        description: "Repositories, benchmarks, and project references.",
        color: "#0284c7",
        isResearchFolder: true,
      },
    ]);
  }
}

async function resolveSecret(userId: string, name: string | null | undefined): Promise<string | undefined> {
  if (!name) return undefined;
  const db = await getDb();
  const rows = await db
    .select()
    .from(userSecrets)
    .where(and(eq(userSecrets.userId, userId), eq(userSecrets.name, name)))
    .limit(1);
  if (!rows[0]) return undefined;
  try {
    return decryptSecret(rows[0].encryptedValue);
  } catch {
    return undefined;
  }
}

async function upsertDiscoveredItems(list: UniversalItem[], ownerUserId: string | null): Promise<void> {
  if (list.length === 0) return;
  const db = await getDb();

  for (const item of list) {
    const existingRows = await db
      .select()
      .from(items)
      .where(and(eq(items.id, item.id), ownerUserId ? eq(items.ownerUserId, ownerUserId) : isNull(items.ownerUserId)))
      .limit(1);

    if (existingRows[0]) {
      const prev = existingRows[0].metrics ?? {};
      await db
        .update(items)
        .set({
          title: item.title,
          description: item.description || existingRows[0].description,
          tags: item.tags.length > 0 ? item.tags : existingRows[0].tags,
          previousMetrics: prev,
          metrics: item.metrics,
          metadata: item.metadata,
          fetchedAt: new Date(item.fetchedAt),
        })
        .where(eq(items.id, item.id));
    } else {
      await db.insert(items).values({
        id: item.id,
        ownerUserId,
        connectorId: item.connectorId ?? null,
        source: item.source,
        externalId: item.externalId,
        canonicalUrl: item.canonicalUrl,
        url: item.url,
        contentHash: item.contentHash,
        contentType: item.contentType,
        title: item.title,
        description: item.description,
        excerpt: item.excerpt ?? null,
        author: item.author ?? null,
        domain: item.domain ?? null,
        publishedAt: item.publishedAt ? new Date(item.publishedAt) : null,
        fetchedAt: new Date(item.fetchedAt),
        tags: item.tags,
        imageUrl: item.imageUrl ?? null,
        metrics: item.metrics,
        previousMetrics: null,
        metadata: item.metadata,
        provenance: item.provenance,
        visibility: item.visibility,
        cachePolicy: item.cachePolicy,
      }).onConflictDoNothing();
    }

    if (Object.keys(item.metrics).length > 0) {
      await db.insert(metricSnapshots).values({
        id: `ms_${crypto.randomUUID().slice(0, 16)}`,
        itemId: item.id,
        metrics: item.metrics,
      });
    }
  }
}

export async function syncConnectorById(userId: string, connectorId: string): Promise<SyncConnectorReport> {
  const db = await getDb();
  const rows = await db
    .select()
    .from(connectors)
    .where(and(eq(connectors.id, connectorId), eq(connectors.userId, userId)))
    .limit(1);
  const conn = rows[0];
  if (!conn) {
    throw new Error("Connector not found.");
  }

  const cfg = (conn.config ?? {}) as Record<string, unknown>;
  try {
    let result: { items: UniversalItem[]; rateLimited?: boolean; warnings: string[] };

    if (conn.kind === "github") {
      const ghToken = await resolveSecret(userId, "github_pat");
      result = await fetchGitHubRepos({
        query: typeof cfg.query === "string" ? cfg.query : undefined,
        language: typeof cfg.language === "string" ? cfg.language : undefined,
        createdWithinDays: typeof cfg.createdWithinDays === "number" ? cfg.createdWithinDays : 30,
        limit: typeof cfg.limit === "number" ? cfg.limit : 15,
        token: ghToken ?? process.env.GITHUB_TOKEN,
        connectorId: conn.id,
      });
    } else if (conn.kind === "hackernews") {
      result = await fetchHackerNews({
        query: typeof cfg.query === "string" ? cfg.query : undefined,
        tag: (typeof cfg.tag === "string" ? cfg.tag : "front_page") as "front_page" | "show_hn" | "ask_hn" | "story",
        limit: typeof cfg.limit === "number" ? cfg.limit : 20,
        connectorId: conn.id,
      });
    } else if (conn.kind === "arxiv") {
      result = await fetchArxivPapers({
        categories: Array.isArray(cfg.categories) ? cfg.categories.map(String) : undefined,
        query: typeof cfg.query === "string" ? cfg.query : undefined,
        limit: typeof cfg.limit === "number" ? cfg.limit : 12,
        connectorId: conn.id,
      });
    } else if (conn.kind === "huggingface") {
      result = await fetchHuggingFace({
        mode: (typeof cfg.mode === "string" ? cfg.mode : "both") as "daily_papers" | "models" | "both",
        limit: typeof cfg.limit === "number" ? cfg.limit : 12,
        connectorId: conn.id,
      });
    } else if (conn.kind === "rss") {
      const feedUrl = String(cfg.feedUrl ?? cfg.endpoint ?? "");
      if (!feedUrl) throw new Error("RSS connector is missing feedUrl.");
      result = await fetchRssFeed({
        feedUrl,
        sourceLabel: typeof cfg.sourceLabel === "string" ? cfg.sourceLabel : "rss",
        limit: typeof cfg.limit === "number" ? cfg.limit : 15,
        allowPrivateNetwork: Boolean(cfg.allowPrivateNetwork),
        connectorId: conn.id,
      });
    } else if (conn.kind === "openalex") {
      result = await fetchOpenAlex({
        query: typeof cfg.query === "string" ? cfg.query : undefined,
        limit: typeof cfg.limit === "number" ? cfg.limit : 10,
        connectorId: conn.id,
      });
    } else if (conn.kind === "devto") {
      result = await fetchDevTo({
        tag: typeof cfg.tag === "string" ? cfg.tag : undefined,
        limit: typeof cfg.limit === "number" ? cfg.limit : 12,
        connectorId: conn.id,
      });
    } else if (conn.kind === "lobsters") {
      result = await fetchLobsters({
        limit: typeof cfg.limit === "number" ? cfg.limit : 15,
        connectorId: conn.id,
      });
    } else if (conn.kind === "manual_rest" || conn.kind === "manual_rss" || conn.kind === "manual_html") {
      const parsed = ManualConnectorConfigSchema.parse(cfg);
      const secretHeaders: Record<string, string> = {};
      if (parsed.authRef) {
        const secret = await resolveSecret(userId, parsed.authRef);
        if (secret) secretHeaders.Authorization = secret.startsWith("Bearer ") ? secret : `Bearer ${secret}`;
      }
      result = await runManualConnector(parsed, {
        connectorId: conn.id,
        sourceLabel: conn.kind,
        secretHeaders,
        limit: 20,
      });
    } else {
      throw new Error(`Unsupported connector kind: ${conn.kind}`);
    }

    await upsertDiscoveredItems(result.items, null);
    const status = result.rateLimited ? "rate_limited" : "ok";
    await db
      .update(connectors)
      .set({
        lastSyncedAt: new Date(),
        lastStatus: status,
        lastError: result.warnings[0] ?? null,
        itemCount: result.items.length,
      })
      .where(eq(connectors.id, conn.id));

    return {
      connectorId: conn.id,
      name: conn.name,
      kind: conn.kind,
      status,
      fetched: result.items.length,
      warnings: result.warnings,
    };
  } catch (err) {
    const message = (err as Error).message.slice(0, 400);
    await db
      .update(connectors)
      .set({
        lastSyncedAt: new Date(),
        lastStatus: "error",
        lastError: message,
      })
      .where(eq(connectors.id, conn.id));
    return {
      connectorId: conn.id,
      name: conn.name,
      kind: conn.kind,
      status: "error",
      fetched: 0,
      warnings: [],
      error: message,
    };
  }
}

export async function syncAllEnabledConnectors(userId: string): Promise<SyncConnectorReport[]> {
  const db = await getDb();
  const rows = await db
    .select()
    .from(connectors)
    .where(and(eq(connectors.userId, userId), eq(connectors.enabled, true)));

  const settled = await Promise.allSettled(rows.map((c) => syncConnectorById(userId, c.id)));
  return settled.map((s, idx) => {
    const c = rows[idx]!;
    if (s.status === "fulfilled") return s.value;
    return {
      connectorId: c.id,
      name: c.name,
      kind: c.kind,
      status: "error" as const,
      fetched: 0,
      warnings: [],
      error: String(s.reason),
    };
  });
}

/**
 * Stable idempotent capture pipeline for POST /api/v1/items
 * Never blocks on AI or external metadata fetches before persisting a valid link.
 */
export async function captureUrlForUser(
  userId: string,
  req: CaptureRequest,
  opts: { fetchMetaAsync?: boolean } = {}
): Promise<{ item: { id: string; url: string; canonicalUrl: string; title: string; source: string; contentType: string }; duplicated: boolean }> {
  const db = await getDb();

  // Check idempotency key first
  if (req.idempotencyKey) {
    const existingKey = await db
      .select()
      .from(idempotencyKeys)
      .where(and(eq(idempotencyKeys.userId, userId), eq(idempotencyKeys.key, req.idempotencyKey)))
      .limit(1);
    if (existingKey[0]) {
      const itemRow = await db.select().from(items).where(eq(items.id, existingKey[0].itemId)).limit(1);
      if (itemRow[0]) {
        return {
          item: {
            id: itemRow[0].id,
            url: itemRow[0].url,
            canonicalUrl: itemRow[0].canonicalUrl,
            title: itemRow[0].title,
            source: itemRow[0].source,
            contentType: itemRow[0].contentType,
          },
          duplicated: true,
        };
      }
    }
  }

  const canonical = canonicalizeUrl(req.url);
  const domain = extractDomain(req.url);
  const defaultSource =
    req.client === "android"
      ? "android_share"
      : req.client.startsWith("extension")
        ? "extension"
        : domain === "github.com"
          ? "github"
          : domain === "arxiv.org"
            ? "arxiv"
            : "extension";

  const contentType =
    domain === "github.com"
      ? "repository"
      : domain === "arxiv.org"
        ? "paper"
        : domain.includes("youtube.com") || domain === "youtu.be"
          ? "video"
          : domain.includes("reddit.com") || domain.includes("x.com") || domain.includes("twitter.com") || domain.includes("linkedin.com")
            ? "social"
            : "bookmark";

  const title = req.title?.trim() || domain || req.url;
  const description = req.description?.trim() || req.selectedText?.trim() || "";
  const now = new Date();

  // Check if user already has an item with this canonical URL (either private capture or public discovery)
  const existingItem = await db
    .select()
    .from(items)
    .where(and(eq(items.canonicalUrl, canonical), or(eq(items.ownerUserId, userId), isNull(items.ownerUserId))))
    .limit(1);

  let itemId: string;
  let duplicated = false;

  if (existingItem[0]) {
    itemId = existingItem[0].id;
    duplicated = true;
  } else {
    itemId = `cap:${computeContentHash(userId, canonical).slice(0, 18)}`;
    await db
      .insert(items)
      .values({
        id: itemId,
        ownerUserId: userId,
        source: defaultSource,
        externalId: canonical,
        canonicalUrl: canonical,
        url: req.url,
        contentHash: computeContentHash(canonical, title),
        contentType,
        title,
        description,
        excerpt: req.selectedText?.trim() || null,
        author: req.author ?? null,
        domain,
        publishedAt: req.capturedAt ? new Date(req.capturedAt) : now,
        fetchedAt: now,
        tags: req.tags ?? [],
        imageUrl: req.imageUrl ?? null,
        metrics: {},
        metadata: { capturedBy: req.client },
        provenance: { client: req.client, method: "capture_api", trustLevel: "user_capture" },
        visibility: "private",
        cachePolicy: "metadata_only",
      })
      .onConflictDoNothing();
  }

  // Upsert user item state (saved = true, preserving existing notes/tags by merging)
  const existingState = await db
    .select()
    .from(userItemStates)
    .where(and(eq(userItemStates.userId, userId), eq(userItemStates.itemId, itemId)))
    .limit(1);

  if (existingState[0]) {
    const mergedTags = [...new Set([...(existingState[0].customTags ?? []), ...(req.tags ?? [])])];
    const mergedCols = [...new Set([...(existingState[0].collectionIds ?? []), ...(req.collectionIds ?? [])])];
    const mergedNote = req.note
      ? existingState[0].note
        ? `${existingState[0].note}\n\n${req.note}`
        : req.note
      : existingState[0].note;
    await db
      .update(userItemStates)
      .set({
        isSaved: true,
        isFavorite: req.favorite ?? existingState[0].isFavorite,
        isReadLater: req.readLater ?? existingState[0].isReadLater,
        customTags: mergedTags,
        collectionIds: mergedCols,
        note: mergedNote,
        savedAt: existingState[0].savedAt ?? now,
        updatedAt: now,
      })
      .where(and(eq(userItemStates.userId, userId), eq(userItemStates.itemId, itemId)));
  } else {
    await db.insert(userItemStates).values({
      userId,
      itemId,
      isSaved: true,
      isFavorite: Boolean(req.favorite),
      isReadLater: Boolean(req.readLater),
      customTags: req.tags ?? [],
      collectionIds: req.collectionIds ?? [],
      note: req.note ?? "",
      idempotencyKey: req.idempotencyKey ?? null,
      savedAt: now,
      updatedAt: now,
    });
  }

  if (req.idempotencyKey) {
    await db
      .insert(idempotencyKeys)
      .values({ userId, key: req.idempotencyKey, itemId })
      .onConflictDoNothing();
  }

  // Optional non-blocking metadata enrichment when title was omitted
  if (opts.fetchMetaAsync && !req.title && !existingItem[0]) {
    void enrichCapturedMetadataInBackground(itemId, req.url);
  }

  return {
    item: {
      id: itemId,
      url: existingItem[0]?.url ?? req.url,
      canonicalUrl: canonical,
      title: existingItem[0]?.title ?? title,
      source: existingItem[0]?.source ?? defaultSource,
      contentType: existingItem[0]?.contentType ?? contentType,
    },
    duplicated,
  };
}

async function enrichCapturedMetadataInBackground(itemId: string, url: string): Promise<void> {
  try {
    const res = await safeFetch(url, { timeoutMs: 6000, maxBytes: 512 * 1024 });
    if (!res.ok || !res.contentType.includes("text/html")) return;
    const meta = extractBasicPageMeta(res.text, url);
    if (!meta.title && !meta.description && !meta.imageUrl) return;
    const db = await getDb();
    await db
      .update(items)
      .set({
        ...(meta.title ? { title: meta.title.slice(0, 300) } : {}),
        ...(meta.description ? { description: meta.description.slice(0, 1000) } : {}),
        ...(meta.imageUrl ? { imageUrl: meta.imageUrl } : {}),
        ...(meta.author ? { author: meta.author.slice(0, 120) } : {}),
      })
      .where(eq(items.id, itemId));
  } catch {
    // Best-effort only: never fail a saved capture
  }
}

export async function authenticateBearerToken(rawToken: string): Promise<{ userId: string; scopes: string[] } | null> {
  const { hashApiToken } = await import("../security/index.ts");
  const hash = hashApiToken(rawToken);
  const db = await getDb();
  const rows = await db
    .select()
    .from(apiTokens)
    .where(and(eq(apiTokens.tokenHash, hash), isNull(apiTokens.revokedAt)))
    .limit(1);
  if (!rows[0]) return null;
  await db.update(apiTokens).set({ lastUsedAt: new Date() }).where(eq(apiTokens.id, rows[0].id));
  return { userId: rows[0].userId, scopes: rows[0].scopes ?? ["read", "capture"] };
}

export async function deleteUserAccountAndData(userId: string): Promise<void> {
  const db = await getDb();
  await db.delete(users).where(eq(users.id, userId));
}
