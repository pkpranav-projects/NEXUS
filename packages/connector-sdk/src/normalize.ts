import { createHash } from "node:crypto";
import type { UniversalItem } from "@nexus/shared-types";

const TRACKING_PARAMS = new Set([
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "ref",
  "ref_src",
  "fbclid",
  "gclid",
  "mc_cid",
  "mc_eid",
  "igshid",
]);

export function canonicalizeUrl(rawUrl: string): string {
  const u = new URL(rawUrl.trim());
  u.protocol = u.protocol.toLowerCase();
  u.hostname = u.hostname.toLowerCase().replace(/^www\./, "");
  u.hash = "";

  // Remove tracking params deterministically
  const keys = [...u.searchParams.keys()];
  for (const k of keys) {
    if (TRACKING_PARAMS.has(k.toLowerCase())) {
      u.searchParams.delete(k);
    }
  }
  u.searchParams.sort();

  // Normalize arXiv /pdf/ or version suffixes to canonical /abs/<id>
  if (u.hostname === "arxiv.org") {
    const m = u.pathname.match(/^\/(?:abs|pdf|html)\/([0-9]{4}\.[0-9]{4,5}|[a-z-]+\/[0-9]{7})(?:v\d+)?(?:\.pdf)?$/i);
    if (m && m[1]) {
      u.pathname = `/abs/${m[1]}`;
    }
  }

  // Trim trailing slash except root before domain-specific suffix stripping
  if (u.pathname.length > 1 && u.pathname.endsWith("/")) {
    u.pathname = u.pathname.slice(0, -1);
  }

  // Normalize GitHub repo .git suffix
  if (u.hostname === "github.com") {
    u.pathname = u.pathname.replace(/\.git$/i, "");
  }
  return u.toString();
}

export function extractDomain(rawUrl: string): string {
  try {
    return new URL(rawUrl).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return "";
  }
}

export function computeContentHash(canonicalUrl: string, title: string): string {
  return createHash("sha256")
    .update(`${canonicalUrl.toLowerCase()}::${title.trim().toLowerCase().slice(0, 180)}`)
    .digest("hex")
    .slice(0, 32);
}

export function normalizeTitleForMatch(title: string): string {
  return title
    .toLowerCase()
    .replace(/\b(show hn|ask hn|launch hn|tell hn|pdf|arxiv|github|repo)\b/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * Groups duplicate/cross-platform stories referencing the same canonical URL
 * or near-identical normalized title while keeping every source reference intact.
 */
export function clusterDuplicates(items: UniversalItem[]): UniversalItem[] {
  const byCanonical = new Map<string, UniversalItem>();
  const byTitleKey = new Map<string, UniversalItem>();
  const result: UniversalItem[] = [];

  for (const raw of items) {
    const item: UniversalItem = {
      ...raw,
      clusterSize: 1,
      clusterSources: [{ source: raw.source, url: raw.url, title: raw.title, id: raw.id }],
    };

    const titleKey = normalizeTitleForMatch(item.title);
    const existing =
      byCanonical.get(item.canonicalUrl) ??
      (titleKey.length >= 24 ? byTitleKey.get(titleKey) : undefined);

    if (existing) {
      const alreadyListed = existing.clusterSources.some(
        (s) => s.source === item.source && s.url === item.url
      );
      if (!alreadyListed) {
        existing.clusterSources.push({
          source: item.source,
          url: item.url,
          title: item.title,
          id: item.id,
        });
        existing.clusterSize = existing.clusterSources.length;
        // Merge best available metadata/metrics conservatively
        if (!existing.description && item.description) existing.description = item.description;
        if (!existing.imageUrl && item.imageUrl) existing.imageUrl = item.imageUrl;
        for (const [k, v] of Object.entries(item.metrics)) {
          if (typeof v === "number" && (typeof existing.metrics[k] !== "number" || v > (existing.metrics[k] ?? 0))) {
            existing.metrics[k] = v;
          }
        }
        existing.tags = [...new Set([...existing.tags, ...item.tags])].slice(0, 12);
      }
      continue;
    }

    byCanonical.set(item.canonicalUrl, item);
    if (titleKey.length >= 24) {
      byTitleKey.set(titleKey, item);
    }
    result.push(item);
  }

  return result;
}

export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : _m;
    })
    .replace(/&#(\d+);/g, (_m, dec: string) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : _m;
    })
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, " ");
}

export function stripHtml(input: string): string {
  return decodeHtmlEntities(
    input
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
  )
    .replace(/\s+/g, " ")
    .trim();
}
