import {
  DEFAULT_RANKING_PRESETS,
  type ItemEnrichment,
  type RankedItem,
  type RankingMode,
  type RankingWeights,
  type UniversalItem,
  type UserItemState,
} from "@nexus/shared-types";

export interface RankingContext {
  mode: RankingMode;
  weights?: Partial<RankingWeights>;
  interests: string[];
  mutedTopics?: string[];
  sourceWeights?: Record<string, number>;
  seenTopicCounts?: Record<string, number>;
  now?: Date;
}

const DEFAULT_SOURCE_CREDIBILITY: Record<string, number> = {
  arxiv: 0.92,
  huggingface: 0.86,
  github: 0.84,
  hackernews: 0.78,
  rss: 0.74,
  manual_rss: 0.72,
  manual_rest: 0.7,
  manual_html: 0.65,
  extension: 0.88,
  android_share: 0.88,
  youtube_rss: 0.75,
  bluesky: 0.68,
  mastodon: 0.7,
};

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9+#.-]+/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2);
}

function clamp01(value: number): number {
  if (Number.isNaN(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function hoursSince(iso: string | null | undefined, now: Date): number {
  if (!iso) return 168; // fallback 7 days
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return 168;
  return Math.max(0, (now.getTime() - ts) / 3_600_000);
}

function computePrimaryMetric(item: UniversalItem): number {
  const m = item.metrics ?? {};
  return (
    (m.stars ?? 0) * 1.0 +
    (m.points ?? 0) * 4.0 +
    (m.upvotes ?? 0) * 8.0 +
    (m.likes ?? 0) * 3.0 +
    (m.comments ?? 0) * 2.5 +
    (m.citations ?? 0) * 10.0 +
    Math.min(500, Math.log1p(m.downloads ?? 0) * 20)
  );
}

function computeMomentumScore(item: UniversalItem, ageHours: number): { raw: number; reason: string } {
  const current = computePrimaryMetric(item);
  if (item.previousMetrics) {
    const prevItem = { ...item, metrics: item.previousMetrics };
    const prev = computePrimaryMetric(prevItem);
    const delta = Math.max(0, current - prev);
    if (delta > 0) {
      const normalized = clamp01(Math.log1p(delta) / Math.log1p(600));
      return {
        raw: normalized,
        reason: `Gained +${Math.round(delta)} signal since last snapshot`,
      };
    }
  }
  // Fallback: velocity proxy from current metric / age
  const effectiveHours = Math.max(2, ageHours);
  const velocity = current / effectiveHours;
  const raw = clamp01(Math.log1p(velocity) / Math.log1p(120));
  const detail =
    item.metrics.stars !== undefined
      ? `${item.metrics.stars.toLocaleString()} stars`
      : item.metrics.points !== undefined
        ? `${item.metrics.points.toLocaleString()} pts`
        : item.metrics.upvotes !== undefined
          ? `${item.metrics.upvotes.toLocaleString()} upvotes`
          : current > 0
            ? `${Math.round(current)} engagement`
            : "No public metric yet";
  return { raw, reason: `${detail} (~${velocity.toFixed(1)}/hr)` };
}

function buildFrequencyMap(items: UniversalItem[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const item of items) {
    const seen = new Set<string>([
      ...item.tags.map((t) => t.toLowerCase()),
      ...tokenize(item.title).slice(0, 12),
    ]);
    for (const token of seen) {
      counts.set(token, (counts.get(token) ?? 0) + 1);
    }
  }
  return counts;
}

export function resolveWeights(mode: RankingMode, overrides?: Partial<RankingWeights>): RankingWeights {
  const base = DEFAULT_RANKING_PRESETS[mode] ?? DEFAULT_RANKING_PRESETS.most_relevant;
  if (mode !== "custom" && !overrides) return base;
  return {
    interests: overrides?.interests ?? base.interests,
    novelty: overrides?.novelty ?? base.novelty,
    momentum: overrides?.momentum ?? base.momentum,
    credibility: overrides?.credibility ?? base.credibility,
    recency: overrides?.recency ?? base.recency,
    diversity: overrides?.diversity ?? base.diversity,
  };
}

export function isMuted(item: UniversalItem, mutedTopics: string[]): boolean {
  if (mutedTopics.length === 0) return false;
  const haystack = `${item.title} ${item.description} ${item.tags.join(" ")} ${item.source} ${item.domain ?? ""}`.toLowerCase();
  return mutedTopics.some((m) => {
    const needle = m.trim().toLowerCase();
    return needle.length > 0 && haystack.includes(needle);
  });
}

export function rankItems(
  items: UniversalItem[],
  states: Map<string, UserItemState>,
  enrichments: Map<string, ItemEnrichment>,
  context: RankingContext
): RankedItem[] {
  const now = context.now ?? new Date();
  const muted = context.mutedTopics ?? [];
  const filtered = items.filter((item) => {
    const st = states.get(item.id);
    if (st?.isHidden) return false;
    return !isMuted(item, muted);
  });

  if (context.mode === "chronological") {
    return filtered
      .map((item) => {
        const userState = states.get(item.id) ?? defaultUserState(item.id);
        const age = hoursSince(item.publishedAt ?? item.fetchedAt, now);
        const recency = clamp01(Math.exp(-age / 72));
        return {
          ...item,
          score: Math.round(recency * 100),
          scoreBreakdown: [
            {
              key: "recency" as const,
              label: "Recency",
              raw: recency,
              weight: 100,
              contribution: Math.round(recency * 100),
              reason: age < 1 ? "Published within the last hour" : `${Math.round(age)}h ago`,
              source: "deterministic" as const,
            },
          ],
          rankReasons: [age < 1 ? "Just published" : `Sorted chronologically (${Math.round(age)}h ago)`],
          userState,
          enrichment: enrichments.get(item.id) ?? null,
        };
      })
      .sort((a, b) => {
        const ta = Date.parse(a.publishedAt ?? a.fetchedAt) || 0;
        const tb = Date.parse(b.publishedAt ?? b.fetchedAt) || 0;
        return tb - ta;
      });
  }

  const weights = resolveWeights(context.mode, context.weights);
  const weightSum =
    weights.interests + weights.novelty + weights.momentum + weights.credibility + weights.recency + weights.diversity;
  const safeTotal = weightSum > 0 ? weightSum : 100;

  const docFreq = buildFrequencyMap(filtered);
  const totalDocs = Math.max(1, filtered.length);
  const interestPhrases = context.interests
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s.length > 0);

  // First pass: score without diversity penalty
  const candidates: RankedItem[] = filtered.map((item) => {
    const userState = states.get(item.id) ?? defaultUserState(item.id);
    const enrichment = enrichments.get(item.id) ?? null;
    const age = hoursSince(item.publishedAt ?? item.fetchedAt, now);

    // 1. Interests match (deterministic keyword/tag overlap)
    const haystack = `${item.title} ${item.description} ${item.tags.join(" ")}`.toLowerCase();
    const matched = interestPhrases.filter((phrase) => haystack.includes(phrase));
    const interestRaw =
      interestPhrases.length === 0
        ? 0.55
        : clamp01(matched.length / Math.min(3, Math.max(1, interestPhrases.length)));
    const boostedInterest = clamp01(
      interestRaw + (userState.feedback > 0 ? 0.25 : userState.feedback < 0 ? -0.35 : 0)
    );
    const interestReason =
      matched.length > 0
        ? `Matches: ${matched.slice(0, 3).join(", ")}`
        : interestPhrases.length === 0
          ? "Neutral match (add interests in your Space)"
          : "Outside core Space keywords";

    // 2. Novelty (AI noveltyScore if available, otherwise deterministic IDF rarity + cluster signal)
    const itemTokens = new Set<string>([
      ...item.tags.map((t) => t.toLowerCase()),
      ...tokenize(item.title).slice(0, 8),
    ]);
    let raritySum = 0;
    let rarityCount = 0;
    for (const tok of itemTokens) {
      const df = docFreq.get(tok) ?? 1;
      const idf = Math.log1p(totalDocs / df) / Math.log1p(totalDocs);
      raritySum += idf;
      rarityCount += 1;
    }
    const detNovelty = rarityCount > 0 ? clamp01(raritySum / rarityCount) : 0.5;
    const hasAiNovelty = typeof enrichment?.noveltyScore === "number";
    const noveltyRaw = hasAiNovelty
      ? clamp01((enrichment!.noveltyScore! * 0.7) + detNovelty * 0.3)
      : clamp01(detNovelty * 0.85 + (item.clusterSize > 1 ? 0.1 : 0));
    const noveltyReason = hasAiNovelty
      ? `AI + local rarity (${Math.round(noveltyRaw * 100)}%)`
      : item.clusterSize > 1
        ? `Cross-platform signal (${item.clusterSize} sources)`
        : "Topic rarity across current feed";

    // 3. Momentum (delta over snapshots or velocity proxy)
    const mom = computeMomentumScore(item, age);
    const undiscoveredBoost =
      context.mode === "undiscovered" ? clamp01(1 - mom.raw * 0.75) : mom.raw;

    // 4. Credibility (user source weight or default prior + provenance boost)
    const baseCred =
      context.sourceWeights?.[item.source] ??
      DEFAULT_SOURCE_CREDIBILITY[item.source] ??
      0.68;
    const credRaw = clamp01(baseCred + (item.clusterSize > 1 ? 0.08 : 0));
    const credReason =
      item.clusterSize > 1
        ? `${item.source} + corroborated by ${item.clusterSize - 1} other source(s)`
        : `Source prior for ${item.source}`;

    // 5. Recency (exponential decay with 48h half-life vibe)
    const recencyRaw = clamp01(Math.exp(-age / 72));
    const recencyReason =
      age < 1 ? "Less than 1h old" : age < 48 ? `${Math.round(age)}h old` : `${Math.round(age / 24)}d old`;

    // 6. Diversity baseline (adjusted in pass 2)
    const diversityRaw = 1.0;

    const breakdown: RankedItem["scoreBreakdown"] = [
      {
        key: "interests",
        label: "Interests",
        raw: boostedInterest,
        weight: weights.interests,
        contribution: ((boostedInterest * weights.interests) / safeTotal) * 100,
        reason: interestReason,
        source: "deterministic",
      },
      {
        key: "novelty",
        label: "Novelty",
        raw: noveltyRaw,
        weight: weights.novelty,
        contribution: ((noveltyRaw * weights.novelty) / safeTotal) * 100,
        reason: noveltyReason,
        source: hasAiNovelty ? "ai_enhanced" : "deterministic",
      },
      {
        key: "momentum",
        label: context.mode === "undiscovered" ? "Hidden Gem" : "Momentum",
        raw: undiscoveredBoost,
        weight: weights.momentum,
        contribution: ((undiscoveredBoost * weights.momentum) / safeTotal) * 100,
        reason: mom.reason,
        source: "deterministic",
      },
      {
        key: "credibility",
        label: "Credibility",
        raw: credRaw,
        weight: weights.credibility,
        contribution: ((credRaw * weights.credibility) / safeTotal) * 100,
        reason: credReason,
        source: "deterministic",
      },
      {
        key: "recency",
        label: "Recency",
        raw: recencyRaw,
        weight: weights.recency,
        contribution: ((recencyRaw * weights.recency) / safeTotal) * 100,
        reason: recencyReason,
        source: "deterministic",
      },
      {
        key: "diversity",
        label: "Diversity",
        raw: diversityRaw,
        weight: weights.diversity,
        contribution: ((diversityRaw * weights.diversity) / safeTotal) * 100,
        reason: "Balanced across sources",
        source: "deterministic",
      },
    ];

    const score = Math.max(
      0,
      Math.min(
        100,
        Math.round(breakdown.reduce((sum, entry) => sum + entry.contribution, 0))
      )
    );

    const topReasons = [...breakdown]
      .sort((a, b) => b.contribution - a.contribution)
      .slice(0, 2)
      .map((entry) => entry.reason);

    return {
      ...item,
      score,
      scoreBreakdown: breakdown.map((b) => ({
        ...b,
        contribution: Math.round(b.contribution * 10) / 10,
      })),
      rankReasons: topReasons,
      userState,
      enrichment,
    };
  });

  // Second pass: greedy diversity-aware re-ranking
  const diversityFactor = weights.diversity / safeTotal;
  const remaining = [...candidates].sort((a, b) => b.score - a.score);
  const selected: RankedItem[] = [];
  const sourceCounts = new Map<string, number>();

  while (remaining.length > 0) {
    let bestIdx = 0;
    let bestEffective = -Infinity;

    const windowSize = Math.min(remaining.length, 12);
    for (let i = 0; i < windowSize; i++) {
      const candidate = remaining[i]!;
      const count = sourceCounts.get(candidate.source) ?? 0;
      const lastSource = selected[selected.length - 1]?.source;
      const penalty =
        (count * 3.5 + (lastSource === candidate.source ? 6 : 0)) *
        Math.max(0.15, diversityFactor * 8);
      const effective = candidate.score - penalty;
      if (effective > bestEffective) {
        bestEffective = effective;
        bestIdx = i;
      }
    }

    const picked = remaining.splice(bestIdx, 1)[0]!;
    const count = sourceCounts.get(picked.source) ?? 0;
    sourceCounts.set(picked.source, count + 1);
    const diversityEntry = picked.scoreBreakdown.find((b) => b.key === "diversity");
    if (diversityEntry) {
      diversityEntry.raw = clamp01(1 / (1 + count * 0.35));
      diversityEntry.reason =
        count === 0 ? "Fresh source in this view" : `Source item #${count + 1} (diversity balanced)`;
    }
    selected.push(picked);
  }

  return selected;
}

export function defaultUserState(itemId: string): UserItemState {
  return {
    itemId,
    isSaved: false,
    isFavorite: false,
    isReadLater: false,
    isRead: false,
    isArchived: false,
    isHidden: false,
    feedback: 0,
    note: "",
    customTags: [],
    collectionIds: [],
  };
}

export function detectEmergingSignals(items: UniversalItem[]): Array<{
  topic: string;
  count: number;
  sources: string[];
  score: number;
}> {
  const map = new Map<string, { count: number; sources: Set<string>; totalSignal: number }>();
  const stopWords = new Set([
    "the", "and", "for", "with", "that", "from", "using", "new", "how", "your", "into", "over",
    "open", "code", "via", "about", "this", "are", "you", "can", "will", "not", "all", "has",
    "github", "hackernews", "arxiv", "huggingface", "rss", "openalex", "devto", "lobsters",
    "manual_rss", "manual_rest", "manual_html", "extension", "android_share",
    "blog", "paper", "model", "research", "show-hn", "ask-hn", "cs.ai", "cs.lg", "cs.cr", "ai",
  ]);

  for (const item of items) {
    const tokens = new Set<string>([
      ...item.tags.map((t) => t.toLowerCase().trim()).filter((t) => t.length >= 2),
      ...tokenize(item.title).filter((t) => t.length >= 3 && !stopWords.has(t)),
    ]);
    const sig = Math.log1p(computePrimaryMetric(item));
    for (const token of tokens) {
      let bucket = map.get(token);
      if (!bucket) {
        bucket = { count: 0, sources: new Set<string>(), totalSignal: 0 };
        map.set(token, bucket);
      }
      bucket.count += 1;
      bucket.sources.add(item.source);
      bucket.totalSignal += sig;
    }
  }

  return [...map.entries()]
    .filter(([, v]) => v.count >= 2)
    .map(([topic, v]) => ({
      topic,
      count: v.count,
      sources: [...v.sources],
      score: Math.round((v.sources.size * 25 + v.count * 10 + v.totalSignal * 4) * 10) / 10,
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);
}

export interface WorkspaceInsights {
  totalItems: number;
  sourceMix: Array<{ source: string; count: number; pct: number }>;
  typeMix: Array<{ type: string; count: number; pct: number }>;
  convergence: Array<{ topic: string; count: number; sources: string[]; strength: number }>;
  researchToCodeBridges: Array<{ id: string; title: string; source: string; url: string; reason: string }>;
  deepDiscussions: Array<{ id: string; title: string; source: string; url: string; points: number; comments: number; ratio: number }>;
  readingBalance: { saved: number; unreadSaved: number; readLater: number; favorites: number; resurface: Array<{ id: string; title: string; url: string; source: string }> };
  headline: string;
}

export function computeWorkspaceInsights(
  items: UniversalItem[],
  states: Map<string, UserItemState>
): WorkspaceInsights {
  const total = items.length;
  const srcCounts = new Map<string, number>();
  const typeCounts = new Map<string, number>();

  for (const it of items) {
    srcCounts.set(it.source, (srcCounts.get(it.source) ?? 0) + 1);
    typeCounts.set(it.contentType, (typeCounts.get(it.contentType) ?? 0) + 1);
  }

  const sourceMix = [...srcCounts.entries()]
    .map(([source, count]) => ({ source, count, pct: total ? Math.round((count / total) * 100) : 0 }))
    .sort((a, b) => b.count - a.count);

  const typeMix = [...typeCounts.entries()]
    .map(([type, count]) => ({ type, count, pct: total ? Math.round((count / total) * 100) : 0 }))
    .sort((a, b) => b.count - a.count);

  // Cross-source convergence: only topics echoed across 2+ distinct platforms!
  const emerging = detectEmergingSignals(items);
  const convergence = emerging
    .filter((e) => e.sources.length >= 2)
    .slice(0, 6)
    .map((e) => ({
      topic: e.topic,
      count: e.count,
      sources: e.sources,
      strength: Math.min(100, Math.round(e.sources.length * 28 + e.count * 6)),
    }));

  // Research-to-code bridges (papers mentioning code/GitHub or repos linked to papers/benchmarks)
  const researchToCodeBridges: WorkspaceInsights["researchToCodeBridges"] = [];
  for (const it of items) {
    const text = `${it.title} ${it.description}`.toLowerCase();
    if (it.contentType === "paper" && (text.includes("github") || text.includes("open-source") || text.includes("code") || text.includes("implementation"))) {
      researchToCodeBridges.push({
        id: it.id,
        title: it.title,
        source: it.source,
        url: it.url,
        reason: "Paper references open implementation",
      });
    } else if (it.contentType === "repository" && (text.includes("paper") || text.includes("benchmark") || text.includes("arxiv") || text.includes("inference"))) {
      researchToCodeBridges.push({
        id: it.id,
        title: it.title,
        source: it.source,
        url: it.url,
        reason: "Repository tied to research / benchmarks",
      });
    }
    if (researchToCodeBridges.length >= 6) break;
  }

  // Deep discussions (high comment-to-point ratio = substantive community debate)
  const deepDiscussions = items
    .filter((it) => (it.metrics.comments ?? 0) >= 15 && (it.metrics.points ?? 0) >= 10)
    .map((it) => {
      const points = it.metrics.points ?? 1;
      const comments = it.metrics.comments ?? 0;
      return {
        id: it.id,
        title: it.title,
        source: it.source,
        url: it.url,
        points,
        comments,
        ratio: Math.round((comments / points) * 100) / 100,
      };
    })
    .sort((a, b) => b.ratio - a.ratio)
    .slice(0, 4);

  // Read-later & resurfacing intelligence
  let saved = 0;
  let unreadSaved = 0;
  let readLater = 0;
  let favorites = 0;
  const resurface: WorkspaceInsights["readingBalance"]["resurface"] = [];
  for (const it of items) {
    const st = states.get(it.id);
    if (!st) continue;
    if (st.isSaved) {
      saved += 1;
      if (!st.isRead) {
        unreadSaved += 1;
        if (resurface.length < 3) {
          resurface.push({ id: it.id, title: it.title, url: it.url, source: it.source });
        }
      }
    }
    if (st.isReadLater) readLater += 1;
    if (st.isFavorite) favorites += 1;
  }

  const topConvergence = convergence[0];
  const headline = topConvergence
    ? `"${topConvergence.topic}" is converging across ${topConvergence.sources.length} platforms (${topConvergence.count} items).`
    : total > 0
      ? `Tracking ${total} items across ${sourceMix.length} open source(s) with ${researchToCodeBridges.length} research-to-code bridge(s).`
      : "Sync your sources to generate live cross-platform insights.";

  return {
    totalItems: total,
    sourceMix,
    typeMix,
    convergence,
    researchToCodeBridges,
    deepDiscussions,
    readingBalance: { saved, unreadSaved, readLater, favorites, resurface },
    headline,
  };
}
