"use client";

import { ArrowUpRight, Bookmark, GitMerge, MessageSquare, Sparkles, TrendingUp, BookOpen } from "lucide-react";
import { formatSourceLabel, type WorkspaceInsights } from "./types";

interface InsightsViewProps {
  insights: WorkspaceInsights | null;
  onTopicClick: (topic: string) => void;
  onOpenLibrary: () => void;
}

export function InsightsView({ insights, onTopicClick, onOpenLibrary }: InsightsViewProps) {
  if (!insights || insights.totalItems === 0) {
    return (
      <div className="space-y-4 nx-enter">
        <h1 className="font-serif-display text-4xl">Research Insights</h1>
        <div className="border-t pt-6 text-sm" style={{ borderColor: "var(--nx-border)", color: "var(--nx-muted)" }}>
          Sync your connected sources to generate cross-platform convergence signals, research-to-code bridges, and reading balance metrics.
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 nx-enter">
      {/* Editorial Headline Insight */}
      <header className="space-y-2 pb-6 border-b" style={{ borderColor: "var(--nx-border)" }}>
        <p className="font-mono text-[11px] uppercase tracking-[0.16em]" style={{ color: "var(--nx-accent)" }}>
          Live deterministic intelligence · {insights.totalItems} items analyzed
        </p>
        <h1 className="font-serif-display text-3xl sm:text-5xl leading-[1.08] max-w-3xl">
          {insights.headline}
        </h1>
      </header>

      {/* Reading Balance Strip (open typographic stats — not boxy card soup!) */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-6 pb-6 border-b" style={{ borderColor: "var(--nx-border)" }}>
        {[
          { label: "Saved items", value: insights.readingBalance.saved },
          { label: "Unread queue", value: insights.readingBalance.unreadSaved },
          { label: "Read later", value: insights.readingBalance.readLater },
          { label: "Favorites", value: insights.readingBalance.favorites },
        ].map((stat) => (
          <div key={stat.label} className="space-y-1">
            <div className="font-serif-display text-4xl leading-none">{stat.value}</div>
            <div className="text-xs" style={{ color: "var(--nx-muted)" }}>
              {stat.label}
            </div>
          </div>
        ))}
      </section>

      <div className="grid lg:grid-cols-12 gap-8 items-start">
        {/* Cross-Source Convergence */}
        <section className="lg:col-span-7 space-y-4">
          <h2 className="text-xs font-mono uppercase tracking-[0.14em] flex items-center gap-2" style={{ color: "var(--nx-muted)" }}>
            <TrendingUp className="w-3.5 h-3.5" style={{ color: "var(--nx-accent)" }} aria-hidden="true" />
            Cross-Source Convergence (2+ Platforms)
          </h2>
          {insights.convergence.length === 0 ? (
            <p className="text-sm" style={{ color: "var(--nx-muted)" }}>
              Sync additional sources (like OpenAlex, Lobsters, or DEV.to) to detect topics echoing across platforms.
            </p>
          ) : (
            <ul className="divide-y" style={{ borderColor: "var(--nx-border)" }}>
              {insights.convergence.map((c) => (
                <li key={c.topic} className="py-3.5 flex items-center justify-between gap-4">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => onTopicClick(c.topic)}
                        className="font-medium text-sm hover:underline cursor-pointer bg-transparent border-0 p-0 text-inherit"
                      >
                        {c.topic}
                      </button>
                      <span className="font-mono text-[11px]" style={{ color: "var(--nx-muted)" }}>
                        {c.count} mentions across {c.sources.map(formatSourceLabel).join(" · ")}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full overflow-hidden max-w-sm" style={{ background: "var(--nx-surface-elevated)" }}>
                      <div
                        className="h-full rounded-full nx-bar-grow"
                        style={{ width: `${c.strength}%`, background: "var(--nx-accent)" }}
                      />
                    </div>
                  </div>
                  <span className="font-mono text-xs shrink-0" style={{ color: "var(--nx-accent)" }}>
                    {c.strength}
                  </span>
                </li>
              ))}
            </ul>
          )}

          {/* Research-to-Code Bridges */}
          <div className="pt-6 space-y-4">
            <h2 className="text-xs font-mono uppercase tracking-[0.14em] flex items-center gap-2" style={{ color: "var(--nx-muted)" }}>
              <GitMerge className="w-3.5 h-3.5" style={{ color: "var(--nx-accent)" }} aria-hidden="true" />
              Research-to-Code Bridges
            </h2>
            {insights.researchToCodeBridges.length === 0 ? (
              <p className="text-sm" style={{ color: "var(--nx-muted)" }}>No linked paper/implementation bridges yet.</p>
            ) : (
              <ul className="divide-y" style={{ borderColor: "var(--nx-border)" }}>
                {insights.researchToCodeBridges.map((b) => (
                  <li key={b.id} className="py-3 flex items-start justify-between gap-3">
                    <div className="space-y-0.5 min-w-0">
                      <a href={b.url} target="_blank" rel="noopener noreferrer" className="text-sm font-medium hover:underline no-underline text-inherit line-clamp-1">
                        {b.title}
                      </a>
                      <div className="text-xs" style={{ color: "var(--nx-muted)" }}>
                        {formatSourceLabel(b.source)} · {b.reason}
                      </div>
                    </div>
                    <ArrowUpRight className="w-4 h-4 shrink-0 opacity-60 mt-0.5" aria-hidden="true" />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* Source Mix + Deep Discussions + Resurface */}
        <aside className="lg:col-span-5 space-y-8">
          <section className="space-y-3">
            <h2 className="text-xs font-mono uppercase tracking-[0.14em] flex items-center gap-2" style={{ color: "var(--nx-muted)" }}>
              <Sparkles className="w-3.5 h-3.5" style={{ color: "var(--nx-accent)" }} aria-hidden="true" />
              Source Mix
            </h2>
            <ul className="space-y-2.5">
              {insights.sourceMix.map((s) => (
                <li key={s.source} className="space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span className="font-medium">{formatSourceLabel(s.source)}</span>
                    <span className="font-mono" style={{ color: "var(--nx-muted)" }}>
                      {s.count} ({s.pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "var(--nx-surface-elevated)" }}>
                    <div className="h-full rounded-full nx-bar-grow" style={{ width: `${Math.max(4, s.pct)}%`, background: "var(--nx-accent)" }} />
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-xs font-mono uppercase tracking-[0.14em] flex items-center gap-2" style={{ color: "var(--nx-muted)" }}>
              <MessageSquare className="w-3.5 h-3.5" style={{ color: "var(--nx-accent)" }} aria-hidden="true" />
              Deepest Debates (Comment / Point Ratio)
            </h2>
            {insights.deepDiscussions.length === 0 ? (
              <p className="text-xs" style={{ color: "var(--nx-muted)" }}>No high-debate threads in current snapshot.</p>
            ) : (
              <ul className="space-y-3">
                {insights.deepDiscussions.map((d) => (
                  <li key={d.id} className="space-y-0.5 text-xs">
                    <a href={d.url} target="_blank" rel="noopener noreferrer" className="font-medium hover:underline no-underline text-inherit line-clamp-2">
                      {d.title}
                    </a>
                    <div className="font-mono" style={{ color: "var(--nx-muted)" }}>
                      {d.comments} comments · {d.points} pts · {d.ratio}× ratio
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-mono uppercase tracking-[0.14em] flex items-center gap-2" style={{ color: "var(--nx-muted)" }}>
                <BookOpen className="w-3.5 h-3.5" style={{ color: "var(--nx-accent)" }} aria-hidden="true" />
                Resurface From Saved
              </h2>
              <button type="button" onClick={onOpenLibrary} className="text-xs underline bg-transparent border-0 cursor-pointer" style={{ color: "var(--nx-accent)" }}>
                Open Saved
              </button>
            </div>
            {insights.readingBalance.resurface.length === 0 ? (
              <p className="text-xs" style={{ color: "var(--nx-muted)" }}>
                Save items as you browse and Nexus will resurface unread gems here.
              </p>
            ) : (
              <ul className="space-y-2.5 text-xs">
                {insights.readingBalance.resurface.map((r) => (
                  <li key={r.id} className="flex items-start gap-2">
                    <Bookmark className="w-3.5 h-3.5 shrink-0 mt-0.5" style={{ color: "var(--nx-accent)" }} aria-hidden="true" />
                    <a href={r.url} target="_blank" rel="noopener noreferrer" className="hover:underline no-underline text-inherit">
                      {r.title}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
