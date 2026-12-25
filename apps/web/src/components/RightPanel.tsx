"use client";

import { SlidersHorizontal, TrendingUp, Sparkles, RotateCcw, ChevronDown } from "lucide-react";
import { DEFAULT_RANKING_PRESETS, type RankingMode, type RankingWeights } from "@nexus/shared-types";
import type { EmergingSignal, RankedItem } from "./types";

interface RightPanelProps {
  mode: RankingMode;
  weights: RankingWeights;
  emerging: EmergingSignal[];
  items: RankedItem[];
  duplicatesCollapsed: number;
  onModeChange: (mode: RankingMode) => void;
  onWeightChange: (key: keyof RankingWeights, val: number) => void;
  onResetWeights: () => void;
  onTopicClick: (topic: string) => void;
}

const SLIDER_META: Array<{ key: keyof RankingWeights; label: string }> = [
  { key: "interests", label: "Personal interests" },
  { key: "novelty", label: "Novelty & rarity" },
  { key: "momentum", label: "Momentum" },
  { key: "credibility", label: "Source trust" },
  { key: "recency", label: "Recency" },
  { key: "diversity", label: "Diversity" },
];

const SIMPLE_MODES: Array<{ id: RankingMode; label: string }> = [
  { id: "chronological", label: "Latest" },
  { id: "most_relevant", label: "Balanced" },
  { id: "research", label: "Research" },
];

export function RightPanel({
  mode,
  weights,
  emerging,
  items,
  duplicatesCollapsed,
  onModeChange,
  onWeightChange,
  onResetWeights,
  onTopicClick,
}: RightPanelProps) {
  const top3 = items.slice(0, 3);

  return (
    <aside aria-label="Feed focus and signals" className="hidden xl:flex flex-col gap-4 w-76 shrink-0">
      {/* Simple-first Feed Focus with Advanced Weights behind progressive disclosure */}
      <section className="nx-glass-panel rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-[0.12em] flex items-center gap-1.5" style={{ color: "var(--nx-muted)" }}>
            <SlidersHorizontal className="w-3.5 h-3.5" style={{ color: "var(--nx-accent)" }} aria-hidden="true" />
            Feed Focus
          </h2>
          {mode === "custom" && (
            <button
              type="button"
              onClick={onResetWeights}
              className="text-[11px] inline-flex items-center gap-1 cursor-pointer bg-transparent border-0"
              style={{ color: "var(--nx-muted)" }}
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              Reset
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-1 p-1 rounded-full border" style={{ borderColor: "var(--nx-border)", background: "var(--nx-bg)" }}>
          {SIMPLE_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onModeChange(m.id)}
              className="px-2 py-1.5 rounded-full text-xs font-medium border-0 cursor-pointer transition-colors"
              style={{
                background: mode === m.id ? "var(--nx-text)" : "transparent",
                color: mode === m.id ? "var(--nx-bg)" : "var(--nx-muted)",
              }}
            >
              {m.label}
            </button>
          ))}
        </div>

        <details className="group pt-1">
          <summary
            className="text-xs cursor-pointer list-none flex items-center justify-between py-1 select-none"
            style={{ color: "var(--nx-muted)" }}
          >
            <span>Fine-tune algorithm</span>
            <ChevronDown className="w-3.5 h-3.5 transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>

          <div className="space-y-2.5 pt-2.5">
            <label className="sr-only" htmlFor="panel-ranking-mode">
              All ranking presets
            </label>
            <select
              id="panel-ranking-mode"
              className="nx-input text-xs min-h-[32px] py-1"
              value={mode}
              onChange={(e) => onModeChange(e.target.value as RankingMode)}
            >
              <option value="most_relevant">Balanced (Relevant)</option>
              <option value="chronological">Latest first</option>
              <option value="most_popular">Most popular</option>
              <option value="fastest_growing">Fastest growing</option>
              <option value="emerging">Emerging signals</option>
              <option value="undiscovered">Undiscovered gems</option>
              <option value="research">Deep research</option>
              <option value="custom">Custom weights</option>
            </select>

            {SLIDER_META.map(({ key, label }) => {
              const val = weights[key] ?? DEFAULT_RANKING_PRESETS.most_relevant[key];
              return (
                <div key={key} className="space-y-0.5">
                  <div className="flex justify-between text-xs">
                    <label htmlFor={`slider-${key}`} style={{ color: "var(--nx-muted)" }}>
                      {label}
                    </label>
                    <span className="font-mono font-medium">{val}</span>
                  </div>
                  <input
                    id={`slider-${key}`}
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={val}
                    onChange={(e) => onWeightChange(key, Number(e.target.value))}
                    className="w-full h-1.5 cursor-pointer"
                  />
                </div>
              );
            })}
            <p className="text-[11px]" style={{ color: "var(--nx-muted)" }}>
              Deterministic scoring — works offline with zero AI keys.
            </p>
          </div>
        </details>
      </section>

      {/* Emerging Signals */}
      <section className="nx-glass-panel rounded-2xl p-4 space-y-2.5">
        <h2 className="text-xs font-semibold uppercase tracking-[0.12em] flex items-center gap-1.5" style={{ color: "var(--nx-muted)" }}>
          <TrendingUp className="w-3.5 h-3.5" style={{ color: "var(--nx-accent)" }} aria-hidden="true" />
          Rising Topics
        </h2>
        {emerging.length === 0 ? (
          <p className="text-xs" style={{ color: "var(--nx-muted)" }}>
            Sync your sources to surface recurring topics.
          </p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {emerging.slice(0, 8).map((sig) => (
              <button
                key={sig.topic}
                type="button"
                onClick={() => onTopicClick(sig.topic)}
                className="nx-chip cursor-pointer hover:border-[var(--nx-accent)] hover:text-[var(--nx-text)] transition-colors"
              >
                {sig.topic}
                <span className="font-mono opacity-60">{sig.count}</span>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Quiet Brief */}
      <section className="nx-glass-panel rounded-2xl p-4 space-y-2.5">
        <h2 className="text-xs font-semibold uppercase tracking-[0.12em] flex items-center gap-1.5" style={{ color: "var(--nx-muted)" }}>
          <Sparkles className="w-3.5 h-3.5" style={{ color: "var(--nx-accent)" }} aria-hidden="true" />
          At a Glance
        </h2>
        {top3.length === 0 ? (
          <p className="text-xs" style={{ color: "var(--nx-muted)" }}>
            Refresh your feed to pull the latest open discoveries.
          </p>
        ) : (
          <ul className="space-y-2.5 text-xs">
            {top3.map((it, idx) => (
              <li key={it.id} className="leading-snug">
                <a href={it.url} target="_blank" rel="noopener noreferrer" className="hover:underline font-medium no-underline text-inherit">
                  <span className="font-mono mr-1.5" style={{ color: "var(--nx-muted)" }}>0{idx + 1}</span>
                  {it.title}
                </a>
              </li>
            ))}
          </ul>
        )}
        {duplicatesCollapsed > 0 && (
          <p className="text-[11px] pt-2 border-t" style={{ borderColor: "var(--nx-border-subtle)", color: "var(--nx-muted)" }}>
            {duplicatesCollapsed} duplicate link(s) grouped quietly.
          </p>
        )}
      </section>
    </aside>
  );
}
