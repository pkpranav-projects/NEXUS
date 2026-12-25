import { z } from "zod";

export const ContentTypeSchema = z.enum([
  "repository",
  "paper",
  "article",
  "discussion",
  "release",
  "security",
  "video",
  "social",
  "blog",
  "podcast",
  "bookmark",
]);
export type ContentType = z.infer<typeof ContentTypeSchema>;

export const SourceKindSchema = z.enum([
  "github",
  "hackernews",
  "arxiv",
  "huggingface",
  "rss",
  "openalex",
  "devto",
  "lobsters",
  "manual_rest",
  "manual_rss",
  "manual_html",
  "mcp",
  "extension",
  "android_share",
  "import",
  "reddit_export",
  "youtube_rss",
  "bluesky",
  "mastodon",
]);
export type SourceKind = z.infer<typeof SourceKindSchema>;

export const IntentPresetIdSchema = z.enum([
  "researcher",
  "developer",
  "builder",
  "student",
  "entrepreneur",
  "news_reader",
  "pkm",
  "custom",
]);
export type IntentPresetId = z.infer<typeof IntentPresetIdSchema>;

export const RankingModeSchema = z.enum([
  "chronological",
  "most_relevant",
  "most_popular",
  "fastest_growing",
  "emerging",
  "undiscovered",
  "research",
  "custom",
]);
export type RankingMode = z.infer<typeof RankingModeSchema>;

export const RankingWeightsSchema = z.object({
  interests: z.number().min(0).max(100).default(30),
  novelty: z.number().min(0).max(100).default(20),
  momentum: z.number().min(0).max(100).default(15),
  credibility: z.number().min(0).max(100).default(15),
  recency: z.number().min(0).max(100).default(15),
  diversity: z.number().min(0).max(100).default(5),
});
export type RankingWeights = z.infer<typeof RankingWeightsSchema>;

export const ItemMetricsSchema = z
  .object({
    stars: z.number().nonnegative().optional(),
    forks: z.number().nonnegative().optional(),
    points: z.number().nonnegative().optional(),
    comments: z.number().nonnegative().optional(),
    upvotes: z.number().nonnegative().optional(),
    downloads: z.number().nonnegative().optional(),
    likes: z.number().nonnegative().optional(),
    views: z.number().nonnegative().optional(),
    citations: z.number().nonnegative().optional(),
  })
  .catchall(z.number());
export type ItemMetrics = z.infer<typeof ItemMetricsSchema>;

export const UniversalItemSchema = z.object({
  id: z.string(),
  source: z.string(),
  connectorId: z.string().nullable().optional(),
  externalId: z.string(),
  canonicalUrl: z.string().url(),
  url: z.string().url(),
  contentHash: z.string(),
  contentType: ContentTypeSchema,
  title: z.string().min(1).max(600),
  description: z.string().max(4000).default(""),
  excerpt: z.string().max(4000).nullable().optional(),
  author: z.string().max(300).nullable().optional(),
  domain: z.string().max(300).nullable().optional(),
  publishedAt: z.string().datetime().nullable(),
  fetchedAt: z.string().datetime(),
  tags: z.array(z.string().max(80)).default([]),
  imageUrl: z.string().url().nullable().optional(),
  metrics: ItemMetricsSchema.default({}),
  previousMetrics: ItemMetricsSchema.nullable().optional(),
  metadata: z.record(z.unknown()).default({}),
  provenance: z
    .object({
      connectorVersion: z.string().optional(),
      client: z.string().optional(),
      method: z.string().optional(),
      trustLevel: z.enum(["official_api", "rss", "manual", "user_capture", "community"]).default("official_api"),
    })
    .default({ trustLevel: "official_api" }),
  visibility: z.enum(["public", "private"]).default("public"),
  cachePolicy: z.enum(["metadata_only", "excerpt_allowed", "full_allowed"]).default("metadata_only"),
  clusterSize: z.number().int().min(1).default(1),
  clusterSources: z.array(z.object({ source: z.string(), url: z.string(), title: z.string(), id: z.string() })).default([]),
});
export type UniversalItem = z.infer<typeof UniversalItemSchema>;

export const ItemEnrichmentSchema = z.object({
  itemId: z.string(),
  summary: z.string().nullable().optional(),
  keyTakeaways: z.array(z.string()).default([]),
  suggestedTags: z.array(z.string()).default([]),
  entities: z.array(z.string()).default([]),
  noveltyScore: z.number().min(0).max(1).nullable().optional(),
  model: z.string(),
  promptVersion: z.string().default("v1"),
  createdAt: z.string().datetime(),
});
export type ItemEnrichment = z.infer<typeof ItemEnrichmentSchema>;

export const UserItemStateSchema = z.object({
  itemId: z.string(),
  isSaved: z.boolean().default(false),
  isFavorite: z.boolean().default(false),
  isReadLater: z.boolean().default(false),
  isRead: z.boolean().default(false),
  isArchived: z.boolean().default(false),
  isHidden: z.boolean().default(false),
  feedback: z.number().int().min(-1).max(1).default(0), // -1 less, 0 neutral, 1 more
  note: z.string().max(10000).default(""),
  customTags: z.array(z.string().max(60)).default([]),
  collectionIds: z.array(z.string()).default([]),
  savedAt: z.string().datetime().nullable().optional(),
  readAt: z.string().datetime().nullable().optional(),
});
export type UserItemState = z.infer<typeof UserItemStateSchema>;

export const RankingFactorBreakdownSchema = z.object({
  key: z.enum(["interests", "novelty", "momentum", "credibility", "recency", "diversity"]),
  label: z.string(),
  raw: z.number().min(0).max(1),
  weight: z.number().min(0),
  contribution: z.number(),
  reason: z.string(),
  source: z.enum(["deterministic", "ai_enhanced"]),
});

export const RankedItemSchema = UniversalItemSchema.extend({
  score: z.number().min(0).max(100),
  scoreBreakdown: z.array(RankingFactorBreakdownSchema),
  rankReasons: z.array(z.string()),
  userState: UserItemStateSchema,
  enrichment: ItemEnrichmentSchema.nullable().optional(),
});
export type RankedItem = z.infer<typeof RankedItemSchema>;

export const CaptureRequestSchema = z.object({
  url: z.string().url("Please provide a valid http(s) URL").refine(
    (val) => {
      try {
        const u = new URL(val);
        return u.protocol === "http:" || u.protocol === "https:";
      } catch {
        return false;
      }
    },
    { message: "Only http and https URLs are supported" }
  ),
  title: z.string().trim().min(1).max(600).optional(),
  description: z.string().max(4000).optional(),
  selectedText: z.string().max(8000).optional(),
  note: z.string().max(10000).optional(),
  tags: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
  collectionIds: z.array(z.string().trim().min(1).max(100)).max(20).optional(),
  imageUrl: z.string().url().optional().nullable(),
  author: z.string().max(300).optional().nullable(),
  client: z.string().max(80).default("web"),
  capturedAt: z.string().datetime().optional(),
  idempotencyKey: z.string().max(160).optional(),
  readLater: z.boolean().optional(),
  favorite: z.boolean().optional(),
});
export type CaptureRequest = z.infer<typeof CaptureRequestSchema>;

export const ManualConnectorConfigSchema = z.object({
  connectionType: z.enum(["rest_json", "rss_atom", "html_selector"]),
  endpoint: z.string().url(),
  method: z.enum(["GET", "POST"]).default("GET"),
  headers: z.record(z.string()).default({}),
  queryParams: z.record(z.string()).default({}),
  authRef: z.string().max(100).nullable().optional(), // Reference only — never inline secrets!
  itemsPath: z.string().max(200).optional(), // Dot/JSONPath-lite e.g. "data.items" or "hits"
  itemSelector: z.string().max(200).optional(), // Basic CSS-like selector for static HTML
  fieldMap: z.object({
    id: z.string().max(120).optional(),
    title: z.string().max(120).default("title"),
    url: z.string().max(120).default("url"),
    description: z.string().max(120).optional(),
    author: z.string().max(120).optional(),
    publishedAt: z.string().max(120).optional(),
    tags: z.string().max(120).optional(),
    points: z.string().max(120).optional(),
  }),
  refreshIntervalMinutes: z.number().int().min(15).max(1440).default(60),
  contentType: ContentTypeSchema.default("article"),
  allowPrivateNetwork: z.boolean().default(false), // Admin/user-only explicit opt-in
});
export type ManualConnectorConfig = z.infer<typeof ManualConnectorConfigSchema>;

export const ConnectorRecordSchema = z.object({
  id: z.string(),
  name: z.string().min(1).max(120),
  kind: SourceKindSchema,
  description: z.string().max(500).default(""),
  enabled: z.boolean().default(true),
  config: z.record(z.unknown()).default({}),
  credibilityWeight: z.number().min(0).max(1).default(0.75),
  refreshIntervalMinutes: z.number().int().min(15).max(1440).default(60),
  lastSyncedAt: z.string().datetime().nullable().optional(),
  lastStatus: z.enum(["idle", "ok", "error", "rate_limited"]).default("idle"),
  lastError: z.string().nullable().optional(),
  itemCount: z.number().int().nonnegative().default(0),
});
export type ConnectorRecord = z.infer<typeof ConnectorRecordSchema>;

export const SpaceConfigSchema = z.object({
  id: z.string(),
  name: z.string().min(1).max(80),
  slug: z.string().min(1).max(80),
  description: z.string().max(400).default(""),
  intent: IntentPresetIdSchema.default("custom"),
  accent: z.string().default("indigo"),
  interests: z.array(z.string().max(60)).default([]),
  mutedTopics: z.array(z.string().max(60)).default([]),
  connectorIds: z.array(z.string()).default([]),
  sourceFilters: z.array(z.string()).default([]),
  rankingMode: RankingModeSchema.default("most_relevant"),
  rankingWeights: RankingWeightsSchema.default({}),
  isDefault: z.boolean().default(false),
});
export type SpaceConfig = z.infer<typeof SpaceConfigSchema>;

export const AiProviderIdSchema = z.enum([
  "disabled",
  "openai",
  "anthropic",
  "gemini",
  "deepseek",
  "openrouter",
  "groq",
  "ollama",
  "lmstudio",
  "custom",
]);
export type AiProviderId = z.infer<typeof AiProviderIdSchema>;

export const AI_PROVIDER_DEFAULTS: Record<
  Exclude<AiProviderId, "disabled">,
  { label: string; baseUrl: string; defaultModel: string; local: boolean }
> = {
  openai: { label: "OpenAI", baseUrl: "https://api.openai.com/v1", defaultModel: "gpt-4o-mini", local: false },
  anthropic: { label: "Anthropic Claude", baseUrl: "https://api.anthropic.com/v1", defaultModel: "claude-3-5-haiku-latest", local: false },
  gemini: { label: "Google Gemini", baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai", defaultModel: "gemini-2.5-flash", local: false },
  deepseek: { label: "DeepSeek", baseUrl: "https://api.deepseek.com/v1", defaultModel: "deepseek-chat", local: false },
  openrouter: { label: "OpenRouter", baseUrl: "https://openrouter.ai/api/v1", defaultModel: "meta-llama/llama-3.3-70b-instruct:free", local: false },
  groq: { label: "Groq", baseUrl: "https://api.groq.com/openai/v1", defaultModel: "llama-3.3-70b-versatile", local: false },
  ollama: { label: "Ollama (Local)", baseUrl: "http://127.0.0.1:11434/v1", defaultModel: "llama3.2", local: true },
  lmstudio: { label: "LM Studio (Local)", baseUrl: "http://127.0.0.1:1234/v1", defaultModel: "local-model", local: true },
  custom: { label: "Custom OpenAI-Compatible", baseUrl: "", defaultModel: "", local: false },
};

export const AiProviderSettingsSchema = z.object({
  enabled: z.boolean().default(false),
  provider: AiProviderIdSchema.default("disabled"),
  baseUrl: z.string().max(400).default(""),
  model: z.string().max(160).default(""),
  timeoutMs: z.number().int().min(1000).max(120000).default(25000),
  dailyBudgetCalls: z.number().int().min(0).max(5000).default(100),
  fallbackProvider: AiProviderIdSchema.optional(),
  fallbackModel: z.string().max(160).optional(),
  allowPrivateEndpoint: z.boolean().default(false),
  consentToSendContent: z.boolean().default(false),
});
export type AiProviderSettings = z.infer<typeof AiProviderSettingsSchema>;

export interface IntentPresetDefinition {
  id: IntentPresetId;
  name: string;
  tagline: string;
  defaultSpaceName: string;
  interests: string[];
  rankingMode: RankingMode;
  rankingWeights: RankingWeights;
  recommendedSources: SourceKind[];
}

export const INTENT_PRESETS: IntentPresetDefinition[] = [
  {
    id: "researcher",
    name: "Researcher",
    tagline: "Papers, benchmarks, open weights, and reproducible code",
    defaultSpaceName: "Research Radar",
    interests: ["llm", "inference", "benchmark", "agent", "architecture", "security", "reasoning", "open weights"],
    rankingMode: "research",
    rankingWeights: { interests: 30, novelty: 25, momentum: 10, credibility: 20, recency: 10, diversity: 5 },
    recommendedSources: ["arxiv", "huggingface", "github", "rss"],
  },
  {
    id: "developer",
    name: "Developer",
    tagline: "Open-source repositories, releases, tooling, and engineering deep dives",
    defaultSpaceName: "Dev Feed",
    interests: ["typescript", "rust", "python", "open source", "api", "database", "cli", "performance"],
    rankingMode: "most_relevant",
    rankingWeights: { interests: 30, novelty: 20, momentum: 20, credibility: 15, recency: 10, diversity: 5 },
    recommendedSources: ["github", "hackernews", "rss"],
  },
  {
    id: "builder",
    name: "Builder",
    tagline: "Fast-moving AI models, frameworks, dev launches, and project ideas",
    defaultSpaceName: "Local AI & Builders",
    interests: ["ai", "local llm", "agent", "mcp", "nextjs", "ollama", "tool", "framework"],
    rankingMode: "emerging",
    rankingWeights: { interests: 25, novelty: 25, momentum: 25, credibility: 10, recency: 10, diversity: 5 },
    recommendedSources: ["github", "huggingface", "hackernews", "arxiv"],
  },
  {
    id: "student",
    name: "Student",
    tagline: "Accessible tutorials, security advisories, foundational papers, and projects",
    defaultSpaceName: "Study & Projects",
    interests: ["tutorial", "cybersecurity", "machine learning", "linux", "systems", "guide", "starter"],
    rankingMode: "most_relevant",
    rankingWeights: { interests: 30, novelty: 15, momentum: 15, credibility: 20, recency: 15, diversity: 5 },
    recommendedSources: ["github", "hackernews", "arxiv", "rss"],
  },
  {
    id: "entrepreneur",
    name: "Entrepreneur",
    tagline: "Market signals, launches, developer adoption, and opportunity trends",
    defaultSpaceName: "Opportunity Signals",
    interests: ["startup", "launch", "saas", "growth", "ai", "automation", "developer tools", "open source"],
    rankingMode: "fastest_growing",
    rankingWeights: { interests: 20, novelty: 20, momentum: 30, credibility: 10, recency: 15, diversity: 5 },
    recommendedSources: ["hackernews", "github", "huggingface", "rss"],
  },
  {
    id: "news_reader",
    name: "News Reader",
    tagline: "Chronological headlines, engineering blogs, and curated RSS digests",
    defaultSpaceName: "Daily Brief",
    interests: ["news", "security", "policy", "web", "release", "research", "science"],
    rankingMode: "chronological",
    rankingWeights: { interests: 15, novelty: 10, momentum: 10, credibility: 20, recency: 40, diversity: 5 },
    recommendedSources: ["hackernews", "rss", "github"],
  },
  {
    id: "pkm",
    name: "Personal Knowledge Manager",
    tagline: "Save links, organize collections, take notes, and resurface insights",
    defaultSpaceName: "Knowledge Inbox",
    interests: ["notes", "research", "reading", "architecture", "workflow", "knowledge"],
    rankingMode: "most_relevant",
    rankingWeights: { interests: 25, novelty: 20, momentum: 10, credibility: 20, recency: 15, diversity: 10 },
    recommendedSources: ["rss", "arxiv", "hackernews"],
  },
  {
    id: "custom",
    name: "Custom",
    tagline: "Start blank and pick your exact sources, interests, and ranking rules",
    defaultSpaceName: "My Space",
    interests: [],
    rankingMode: "most_relevant",
    rankingWeights: { interests: 30, novelty: 20, momentum: 15, credibility: 15, recency: 15, diversity: 5 },
    recommendedSources: ["github", "hackernews", "arxiv", "huggingface", "rss"],
  },
];

export const DEFAULT_RANKING_PRESETS: Record<RankingMode, RankingWeights> = {
  chronological: { interests: 0, novelty: 0, momentum: 0, credibility: 0, recency: 100, diversity: 0 },
  most_relevant: { interests: 35, novelty: 15, momentum: 15, credibility: 15, recency: 15, diversity: 5 },
  most_popular: { interests: 10, novelty: 5, momentum: 55, credibility: 15, recency: 10, diversity: 5 },
  fastest_growing: { interests: 15, novelty: 20, momentum: 45, credibility: 5, recency: 15, diversity: 0 },
  emerging: { interests: 20, novelty: 30, momentum: 25, credibility: 10, recency: 15, diversity: 0 },
  undiscovered: { interests: 25, novelty: 40, momentum: 5, credibility: 15, recency: 10, diversity: 5 },
  research: { interests: 30, novelty: 25, momentum: 5, credibility: 25, recency: 10, diversity: 5 },
  custom: { interests: 30, novelty: 20, momentum: 15, credibility: 15, recency: 15, diversity: 5 },
};

export interface AccountCapabilityEntry {
  platform: string;
  signInSupported: boolean;
  linkAccountSupported: boolean;
  tier: "native_open" | "oauth_optional" | "byok_paid" | "manual_capture_only";
  capabilities: string[];
  limitations: string;
}

export const ACCOUNT_CAPABILITY_MATRIX: AccountCapabilityEntry[] = [
  {
    platform: "GitHub",
    signInSupported: true,
    linkAccountSupported: true,
    tier: "native_open",
    capabilities: ["Public repository search", "Trending discovery", "Releases & stars (with PAT/OAuth)"],
    limitations: "Unauthenticated REST API is limited to 60 requests/hr; adding a Personal Access Token raises it to 5,000/hr.",
  },
  {
    platform: "Hacker News",
    signInSupported: false,
    linkAccountSupported: false,
    tier: "native_open",
    capabilities: ["Top/New/Best stories", "Show HN & Ask HN", "Points & comment counts via Algolia/Firebase API"],
    limitations: "Read-only public API; no account-specific personal feed API.",
  },
  {
    platform: "arXiv",
    signInSupported: false,
    linkAccountSupported: false,
    tier: "native_open",
    capabilities: ["Category & keyword paper search", "Abstracts, authors, PDF links via official Atom API"],
    limitations: "Polite rate limiting (~3s delay recommended between bulk queries).",
  },
  {
    platform: "Hugging Face",
    signInSupported: false,
    linkAccountSupported: true,
    tier: "native_open",
    capabilities: ["Daily Papers", "Trending models", "Datasets & download/like metrics"],
    limitations: "Private/gated repositories require a user-provided HF token.",
  },
  {
    platform: "RSS / Atom / Blogs",
    signInSupported: false,
    linkAccountSupported: false,
    tier: "native_open",
    capabilities: ["Full feed subscription", "OPML import/export", "Conditional HTTP fetching"],
    limitations: "Availability depends on publisher providing a valid RSS or Atom feed.",
  },
  {
    platform: "Bluesky (AT Protocol)",
    signInSupported: false,
    linkAccountSupported: true,
    tier: "oauth_optional",
    capabilities: ["Public feeds & author timelines", "Authorized app-password/OAuth sync (planned)"],
    limitations: "Configured as an expansion connector.",
  },
  {
    platform: "Mastodon (ActivityPub)",
    signInSupported: false,
    linkAccountSupported: true,
    tier: "oauth_optional",
    capabilities: ["Instance RSS feeds", "Public hashtag timelines", "Authorized user home timeline (planned)"],
    limitations: "Requires instance URL; private timelines need OAuth token.",
  },
  {
    platform: "YouTube",
    signInSupported: false,
    linkAccountSupported: true,
    tier: "oauth_optional",
    capabilities: ["Public channel RSS feeds", "Authorized subscriptions via Data API v3 (with key)"],
    limitations: "Personalized algorithmic Home feed is not exposed via public API.",
  },
  {
    platform: "X / Twitter",
    signInSupported: false,
    linkAccountSupported: false,
    tier: "byok_paid",
    capabilities: ["Browser extension link capture", "Android Share capture", "Optional BYO pay-per-use API ($0.005/post read)"],
    limitations: "No free read API tier; no scraping in core Nexus.",
  },
  {
    platform: "Reddit",
    signInSupported: false,
    linkAccountSupported: false,
    tier: "manual_capture_only",
    capabilities: ["Browser extension right-click save", "Android Share capture", "User-exported data import"],
    limitations: "Reddit discontinued public .rss feeds (Nov 2026) and closed new public Data API applications (Oct 2026).",
  },
  {
    platform: "LinkedIn",
    signInSupported: false,
    linkAccountSupported: false,
    tier: "manual_capture_only",
    capabilities: ["Browser extension link capture", "Android Share capture"],
    limitations: "No open consumer feed API; automated scraping violates platform terms.",
  },
];
