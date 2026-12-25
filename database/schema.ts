import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  real,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  displayName: text("display_name").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull().default("user"),
  onboarded: boolean("onboarded").notNull().default(false),
  primaryIntent: text("primary_intent"),
  preferences: jsonb("preferences").$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const apiTokens = pgTable(
  "api_tokens",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    prefix: text("prefix").notNull(),
    tokenHash: text("token_hash").notNull().unique(),
    scopes: jsonb("scopes").$type<string[]>().notNull().default(["read", "capture"]),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("api_tokens_user_idx").on(table.userId)]
);

export const userSecrets = pgTable(
  "user_secrets",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    encryptedValue: text("encrypted_value").notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("user_secrets_user_name_idx").on(table.userId, table.name)]
);

export const connectors = pgTable(
  "connectors",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    kind: text("kind").notNull(),
    description: text("description").notNull().default(""),
    enabled: boolean("enabled").notNull().default(true),
    config: jsonb("config").$type<Record<string, unknown>>().notNull().default({}),
    credibilityWeight: real("credibility_weight").notNull().default(0.75),
    refreshIntervalMinutes: integer("refresh_interval_minutes").notNull().default(60),
    lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }),
    lastStatus: text("last_status").notNull().default("idle"),
    lastError: text("last_error"),
    itemCount: integer("item_count").notNull().default(0),
    version: integer("version").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("connectors_user_idx").on(table.userId)]
);

export const spaces = pgTable(
  "spaces",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    description: text("description").notNull().default(""),
    intent: text("intent").notNull().default("custom"),
    accent: text("accent").notNull().default("indigo"),
    interests: jsonb("interests").$type<string[]>().notNull().default([]),
    mutedTopics: jsonb("muted_topics").$type<string[]>().notNull().default([]),
    connectorIds: jsonb("connector_ids").$type<string[]>().notNull().default([]),
    sourceFilters: jsonb("source_filters").$type<string[]>().notNull().default([]),
    rankingMode: text("ranking_mode").notNull().default("most_relevant"),
    rankingWeights: jsonb("ranking_weights").$type<Record<string, number>>().notNull().default({}),
    isDefault: boolean("is_default").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("spaces_user_slug_idx").on(table.userId, table.slug)]
);

export const items = pgTable(
  "items",
  {
    id: text("id").primaryKey(),
    ownerUserId: text("owner_user_id").references(() => users.id, { onDelete: "cascade" }), // null = shared public discovery item
    connectorId: text("connector_id").references(() => connectors.id, { onDelete: "set null" }),
    source: text("source").notNull(),
    externalId: text("external_id").notNull(),
    canonicalUrl: text("canonical_url").notNull(),
    url: text("url").notNull(),
    contentHash: text("content_hash").notNull(),
    contentType: text("content_type").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    excerpt: text("excerpt"),
    author: text("author"),
    domain: text("domain"),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
    tags: jsonb("tags").$type<string[]>().notNull().default([]),
    imageUrl: text("image_url"),
    metrics: jsonb("metrics").$type<Record<string, number>>().notNull().default({}),
    previousMetrics: jsonb("previous_metrics").$type<Record<string, number> | null>(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    provenance: jsonb("provenance").$type<Record<string, unknown>>().notNull().default({}),
    visibility: text("visibility").notNull().default("public"),
    cachePolicy: text("cache_policy").notNull().default("metadata_only"),
  },
  (table) => [
    index("items_owner_idx").on(table.ownerUserId),
    index("items_canonical_idx").on(table.canonicalUrl),
    index("items_source_idx").on(table.source),
    index("items_published_idx").on(table.publishedAt),
  ]
);

export const metricSnapshots = pgTable(
  "metric_snapshots",
  {
    id: text("id").primaryKey(),
    itemId: text("item_id")
      .notNull()
      .references(() => items.id, { onDelete: "cascade" }),
    metrics: jsonb("metrics").$type<Record<string, number>>().notNull(),
    capturedAt: timestamp("captured_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("metric_snapshots_item_idx").on(table.itemId, table.capturedAt)]
);

export const itemEnrichments = pgTable(
  "item_enrichments",
  {
    id: text("id").primaryKey(),
    itemId: text("item_id")
      .notNull()
      .references(() => items.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    summary: text("summary"),
    keyTakeaways: jsonb("key_takeaways").$type<string[]>().notNull().default([]),
    suggestedTags: jsonb("suggested_tags").$type<string[]>().notNull().default([]),
    entities: jsonb("entities").$type<string[]>().notNull().default([]),
    noveltyScore: real("novelty_score"),
    model: text("model").notNull(),
    promptVersion: text("prompt_version").notNull().default("v1"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("item_enrichments_user_item_idx").on(table.userId, table.itemId)]
);

export const userItemStates = pgTable(
  "user_item_states",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    itemId: text("item_id")
      .notNull()
      .references(() => items.id, { onDelete: "cascade" }),
    isSaved: boolean("is_saved").notNull().default(false),
    isFavorite: boolean("is_favorite").notNull().default(false),
    isReadLater: boolean("is_read_later").notNull().default(false),
    isRead: boolean("is_read").notNull().default(false),
    isArchived: boolean("is_archived").notNull().default(false),
    isHidden: boolean("is_hidden").notNull().default(false),
    feedback: integer("feedback").notNull().default(0),
    note: text("note").notNull().default(""),
    customTags: jsonb("custom_tags").$type<string[]>().notNull().default([]),
    collectionIds: jsonb("collection_ids").$type<string[]>().notNull().default([]),
    idempotencyKey: text("idempotency_key"),
    savedAt: timestamp("saved_at", { withTimezone: true }),
    readAt: timestamp("read_at", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.itemId] }),
    index("user_item_states_saved_idx").on(table.userId, table.isSaved),
  ]
);

export const collections = pgTable(
  "collections",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    color: text("color").notNull().default("#4f46e5"),
    isResearchFolder: boolean("is_research_folder").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("collections_user_name_idx").on(table.userId, table.name)]
);

export const idempotencyKeys = pgTable(
  "idempotency_keys",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    key: text("key").notNull(),
    itemId: text("item_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.key] })]
);

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    detail: jsonb("detail").$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("audit_logs_user_idx").on(table.userId, table.createdAt)]
);
