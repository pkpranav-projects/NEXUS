import type { RankedItem, RankingMode, RankingWeights, AiProviderSettings } from "@nexus/shared-types";

export type NavPage =
  | "home"
  | "insights"
  | "discover"
  | "spaces"
  | "trending"
  | "library"
  | "collections"
  | "research"
  | "assistant"
  | "sources"
  | "accounts"
  | "automations"
  | "community"
  | "settings";

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  onboarded: boolean;
  primaryIntent: string | null;
}

export interface SpaceRow {
  id: string;
  name: string;
  slug: string;
  description: string;
  intent: string;
  accent: string;
  interests: string[];
  mutedTopics: string[];
  connectorIds: string[];
  rankingMode: RankingMode;
  rankingWeights: RankingWeights;
  isDefault: boolean;
}

export interface ConnectorRow {
  id: string;
  name: string;
  kind: string;
  description: string;
  enabled: boolean;
  config: Record<string, unknown>;
  credibilityWeight: number;
  refreshIntervalMinutes: number;
  lastSyncedAt: string | null;
  lastStatus: string;
  lastError: string | null;
  itemCount: number;
  version: number;
}

export interface CollectionRow {
  id: string;
  name: string;
  description: string;
  color: string;
  isResearchFolder: boolean;
  itemCount: number;
}

export interface WorkspaceInsights {
  totalItems: number;
  sourceMix: Array<{ source: string; count: number; pct: number }>;
  typeMix: Array<{ type: string; count: number; pct: number }>;
  convergence: Array<{ topic: string; count: number; sources: string[]; strength: number }>;
  researchToCodeBridges: Array<{ id: string; title: string; source: string; url: string; reason: string }>;
  deepDiscussions: Array<{ id: string; title: string; source: string; url: string; points: number; comments: number; ratio: number }>;
  readingBalance: {
    saved: number;
    unreadSaved: number;
    readLater: number;
    favorites: number;
    resurface: Array<{ id: string; title: string; url: string; source: string }>;
  };
  headline: string;
}

export interface EmergingSignal {
  topic: string;
  count: number;
  sources: string[];
  score: number;
}

export interface ApiTokenRow {
  id: string;
  name: string;
  prefix: string;
  scopes: string[];
  lastUsedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export function formatSourceLabel(source: string): string {
  switch (source.toLowerCase()) {
    case "github":
      return "GitHub";
    case "hackernews":
      return "Hacker News";
    case "arxiv":
      return "arXiv";
    case "huggingface":
      return "Hugging Face";
    case "rss":
      return "RSS";
    case "openalex":
      return "OpenAlex";
    case "devto":
      return "DEV.to";
    case "lobsters":
      return "Lobsters";
    case "manual_rest":
      return "REST API";
    case "manual_rss":
      return "Custom RSS";
    case "manual_html":
      return "HTML Source";
    case "extension":
      return "Extension";
    case "android_share":
      return "Android";
    case "youtube_rss":
      return "YouTube";
    default:
      return source.replace(/_/g, " ");
  }
}

export type { RankedItem, RankingMode, RankingWeights, AiProviderSettings };
