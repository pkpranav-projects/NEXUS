"use client";

import {
  Bookmark,
  BookOpen,
  Clock,
  ExternalLink,
  EyeOff,
  FileText,
  GitBranch,
  Heart,
  Layers,
  MessageSquare,
  Package,
  Sparkles,
  Star,
  ThumbsDown,
  ThumbsUp,
  Video,
  Globe,
  Rss,
  ShieldAlert,
} from "lucide-react";
import { formatSourceLabel, type RankedItem } from "./types";

interface DiscoveryCardProps {
  item: RankedItem;
  density: "comfortable" | "compact";
  selected?: boolean;
  onSelect: (item: RankedItem) => void;
  onStatePatch: (itemId: string, patch: Record<string, unknown>) => void;
  onExplain: (item: RankedItem) => void;
  onSummarize: (item: RankedItem) => void;
  summarizingId: string | null;
}

function relativeTime(iso: string | null): string {
  if (!iso) return "";
  const diffMs = Date.now() - Date.parse(iso);
  if (Number.isNaN(diffMs)) return "";
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 48) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function TypeIcon({ type }: { type: string }) {
  switch (type) {
    case "repository":
      return <GitBranch className="w-3.5 h-3.5" aria-hidden="true" />;
    case "paper":
      return <FileText className="w-3.5 h-3.5" aria-hidden="true" />;
    case "discussion":
      return <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />;
    case "release":
      return <Package className="w-3.5 h-3.5" aria-hidden="true" />;
    case "security":
      return <ShieldAlert className="w-3.5 h-3.5" aria-hidden="true" />;
    case "video":
      return <Video className="w-3.5 h-3.5" aria-hidden="true" />;
    case "blog":
      return <Rss className="w-3.5 h-3.5" aria-hidden="true" />;
    default:
      return <Globe className="w-3.5 h-3.5" aria-hidden="true" />;
  }
}

export function DiscoveryCard({
  item,
  density,
  selected,
  onSelect,
  onStatePatch,
  onExplain,
  onSummarize,
  summarizingId,
}: DiscoveryCardProps) {
  const st = item.userState;
  const compact = density === "compact";
  const langLower = typeof item.metadata?.language === "string" ? item.metadata.language.toLowerCase() : "";
  const allTags = [...new Set([...(item.tags ?? []), ...(st.customTags ?? [])])]
    .filter((t) => t.toLowerCase() !== langLower)
    .slice(0, 5);

  return (
    <article
      className={`nx-card ${compact ? "p-3" : "p-4"} flex flex-col gap-2.5`}
      style={selected ? { borderColor: "var(--nx-accent)" } : undefined}
    >
      {/* Top metadata row */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 min-w-0 flex-wrap">
          <span className="nx-chip" style={{ color: "var(--nx-text)" }}>
            <TypeIcon type={item.contentType} />
            {formatSourceLabel(item.source)}
          </span>

          {item.domain && (
            <span className="text-xs truncate max-w-[180px]" style={{ color: "var(--nx-muted)" }}>
              {item.domain}
            </span>
          )}

          {item.publishedAt && (
            <span className="text-xs" style={{ color: "var(--nx-muted)" }}>
              {relativeTime(item.publishedAt)}
            </span>
          )}

          {item.clusterSize > 1 && (
            <span
              className="nx-chip"
              style={{
                background: "var(--nx-accent-soft)",
                borderColor: "var(--nx-accent)",
                color: "var(--nx-accent)",
              }}
            >
              <Layers className="w-3 h-3" aria-hidden="true" />+{item.clusterSize - 1} source
            </span>
          )}

          {item.visibility === "private" && <span className="nx-chip">Saved link</span>}
        </div>

        <button
          type="button"
          onClick={() => onExplain(item)}
          className="nx-chip font-mono cursor-pointer hover:opacity-90"
          style={{
            background: item.score >= 70 ? "var(--nx-accent-soft)" : "var(--nx-surface-elevated)",
            color: item.score >= 70 ? "var(--nx-accent)" : "var(--nx-text)",
          }}
          aria-label={`Ranking score ${item.score} out of 100. Inspect breakdown.`}
        >
          {item.score}/100
        </button>
      </div>

      {/* Main content */}
      <div className="flex gap-3 items-start justify-between">
        <div className="min-w-0 flex-1 space-y-1.5">
          <h3 className={`${compact ? "text-sm" : "text-[15.5px]"} font-semibold leading-snug`}>
            <button
              type="button"
              onClick={() => onSelect(item)}
              className="text-left hover:underline cursor-pointer bg-transparent border-0 p-0 font-inherit text-inherit"
            >
              {item.title}
            </button>
          </h3>

          {!compact && item.description && (
            <p className="text-sm leading-relaxed line-clamp-2" style={{ color: "var(--nx-muted)" }}>
              {item.description}
            </p>
          )}

          {item.enrichment?.summary && (
            <div
              className="text-xs rounded-lg p-2.5 border leading-relaxed"
              style={{
                background: "var(--nx-accent-soft)",
                borderColor: "var(--nx-border)",
              }}
            >
              <div className="font-semibold flex items-center gap-1 mb-0.5" style={{ color: "var(--nx-accent)" }}>
                <Sparkles className="w-3 h-3" aria-hidden="true" />
                AI Summary · {item.enrichment.model}
              </div>
              {item.enrichment.summary}
            </div>
          )}
        </div>

        {!compact && item.imageUrl && item.contentType === "repository" && (
          <img
            src={item.imageUrl}
            alt=""
            className="w-10 h-10 rounded-lg border shrink-0 object-cover"
            style={{ borderColor: "var(--nx-border)" }}
            loading="lazy"
          />
        )}
      </div>

      {/* Metrics & tags row */}
      {(!compact || Object.keys(item.metrics).length > 0) && (
        <div className="flex items-center gap-2 flex-wrap text-xs" style={{ color: "var(--nx-muted)" }}>
          {typeof item.metrics.stars === "number" && (
            <span className="inline-flex items-center gap-1 font-mono">
              <Star className="w-3.5 h-3.5" aria-hidden="true" />
              {item.metrics.stars.toLocaleString()}
            </span>
          )}
          {typeof item.metrics.points === "number" && (
            <span className="font-mono">{item.metrics.points.toLocaleString()} pts</span>
          )}
          {typeof item.metrics.comments === "number" && (
            <span className="font-mono">{item.metrics.comments.toLocaleString()} comments</span>
          )}
          {typeof item.metrics.upvotes === "number" && (
            <span className="font-mono">▲ {item.metrics.upvotes.toLocaleString()}</span>
          )}
          {typeof item.metrics.likes === "number" && (
            <span className="font-mono">♥ {item.metrics.likes.toLocaleString()}</span>
          )}
          {typeof item.metrics.downloads === "number" && item.metrics.downloads > 0 && (
            <span className="font-mono">{item.metrics.downloads.toLocaleString()} dl</span>
          )}
          {item.metadata?.language ? (
            <span className="nx-chip">{String(item.metadata.language)}</span>
          ) : null}
          {!compact &&
            allTags.slice(0, 4).map((tag) => (
              <span key={tag} className="nx-chip">
                #{tag}
              </span>
            ))}
        </div>
      )}

      {/* Action bar */}
      <div className="flex items-center justify-between gap-2 pt-1.5 border-t flex-wrap" style={{ borderColor: "var(--nx-border-subtle)" }}>
        <div className="flex items-center gap-1 flex-wrap">
          <button
            type="button"
            className="nx-btn px-2 py-1 min-h-[28px] text-xs"
            style={st.isSaved ? { background: "var(--nx-accent-soft)", color: "var(--nx-accent)", borderColor: "var(--nx-accent)" } : undefined}
            aria-pressed={st.isSaved}
            onClick={() => onStatePatch(item.id, { isSaved: !st.isSaved })}
          >
            <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{st.isSaved ? "Saved" : "Save"}</span>
          </button>

          <button
            type="button"
            className="nx-btn px-2 py-1 min-h-[28px] text-xs"
            style={st.isReadLater ? { color: "var(--nx-accent)", borderColor: "var(--nx-accent)" } : undefined}
            aria-label={st.isReadLater ? "Remove from read later" : "Add to read later"}
            aria-pressed={st.isReadLater}
            onClick={() => onStatePatch(item.id, { isReadLater: !st.isReadLater, isSaved: st.isSaved || !st.isReadLater })}
          >
            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            className="nx-btn px-2 py-1 min-h-[28px] text-xs"
            style={st.isFavorite ? { color: "#e11d48", borderColor: "#e11d48" } : undefined}
            aria-label={st.isFavorite ? "Remove favorite" : "Favorite item"}
            aria-pressed={st.isFavorite}
            onClick={() => onStatePatch(item.id, { isFavorite: !st.isFavorite, isSaved: st.isSaved || !st.isFavorite })}
          >
            <Heart className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            className="nx-btn px-2 py-1 min-h-[28px] text-xs"
            style={st.feedback > 0 ? { color: "#16a34a" } : undefined}
            aria-label="More like this"
            onClick={() => onStatePatch(item.id, { feedback: st.feedback === 1 ? 0 : 1 })}
          >
            <ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            className="nx-btn px-2 py-1 min-h-[28px] text-xs"
            style={st.feedback < 0 ? { color: "#dc2626" } : undefined}
            aria-label="Less like this"
            onClick={() => onStatePatch(item.id, { feedback: st.feedback === -1 ? 0 : -1 })}
          >
            <ThumbsDown className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            className="nx-btn px-2 py-1 min-h-[28px] text-xs"
            onClick={() => onSummarize(item)}
            disabled={summarizingId === item.id}
            aria-label="Generate optional AI summary"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{summarizingId === item.id ? "..." : "Brief"}</span>
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            className="nx-btn px-2 py-1 min-h-[28px] text-xs"
            onClick={() => onSelect(item)}
            aria-label="Open details and notes"
          >
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            className="nx-btn px-2 py-1 min-h-[28px] text-xs"
            onClick={() => onStatePatch(item.id, { isHidden: true })}
            aria-label="Hide item from feed"
          >
            <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="nx-btn px-2 py-1 min-h-[28px] text-xs no-underline"
            aria-label={`Open original link: ${item.title}`}
          >
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>
    </article>
  );
}
