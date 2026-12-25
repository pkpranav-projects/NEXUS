import { XMLParser } from "fast-xml-parser";
import type { ContentType, ManualConnectorConfig, UniversalItem } from "@nexus/shared-types";
import { canonicalizeUrl, computeContentHash, extractDomain, stripHtml } from "./normalize.ts";
import { safeFetch } from "./safe-fetch.ts";

export interface ConnectorFetchResult {
  items: UniversalItem[];
  rateLimited?: boolean;
  warnings: string[];
}

function makeItemId(source: string, externalId: string): string {
  return `${source}:${computeContentHash(source, externalId).slice(0, 16)}`;
}

function safeIso(raw?: string | number | null): string | null {
  if (raw === null || raw === undefined || raw === "") return null;
  const d = typeof raw === "number" ? new Date(raw < 10_000_000_000 ? raw * 1000 : raw) : new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function getByPath(obj: unknown, path: string): unknown {
  if (!path) return obj;
  const parts = path.replace(/^\$\.?/, "").split(".").filter(Boolean);
  let cur: unknown = obj;
  for (const part of parts) {
    if (cur === null || cur === undefined) return undefined;
    if (Array.isArray(cur)) {
      const idx = Number(part);
      cur = Number.isInteger(idx) ? cur[idx] : undefined;
    } else if (typeof cur === "object") {
      cur = (cur as Record<string, unknown>)[part];
    } else {
      return undefined;
    }
  }
  return cur;
}

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  textNodeName: "#text",
  trimValues: true,
  parseTagValue: true,
});

function toArray<T>(val: T | T[] | undefined | null): T[] {
  if (val === undefined || val === null) return [];
  return Array.isArray(val) ? val : [val];
}

function extractXmlText(val: unknown): string {
  if (val === null || val === undefined) return "";
  if (typeof val === "string" || typeof val === "number") return String(val);
  if (typeof val === "object" && "#text" in (val as Record<string, unknown>)) {
    return String((val as Record<string, unknown>)["#text"] ?? "");
  }
  return "";
}

/** 1. GitHub Discovery Connector (Official REST API) */
export async function fetchGitHubRepos(config: {
  query?: string;
  language?: string;
  createdWithinDays?: number;
  limit?: number;
  token?: string;
  connectorId?: string;
}): Promise<ConnectorFetchResult> {
  const days = config.createdWithinDays ?? 30;
  const since = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
  const terms: string[] = [];
  if (config.query?.trim()) {
    terms.push(config.query.trim());
  } else {
    terms.push("ai OR llm OR security OR agent OR rust");
  }
  if (config.language?.trim()) terms.push(`language:${config.language.trim()}`);
  terms.push(`pushed:>=${since}`);
  terms.push("stars:>=50");

  const limit = Math.min(30, Math.max(5, config.limit ?? 15));
  const url = `https://api.github.com/search/repositories?q=${encodeURIComponent(terms.join(" "))}&sort=stars&order=desc&per_page=${limit}`;
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (config.token) headers.Authorization = `Bearer ${config.token}`;

  const res = await safeFetch(url, { headers });
  if (res.status === 403 || res.status === 429) {
    return { items: [], rateLimited: true, warnings: ["GitHub API rate limit hit. Add a Personal Access Token in Accounts/Settings for 5,000 req/hr."] };
  }
  if (!res.ok) {
    throw new Error(`GitHub API error (${res.status}): ${res.text.slice(0, 200)}`);
  }

  const parsed = JSON.parse(res.text) as {
    items?: Array<{
      id: number;
      full_name: string;
      description: string | null;
      html_url: string;
      owner?: { login?: string; avatar_url?: string };
      created_at?: string;
      pushed_at?: string;
      stargazers_count?: number;
      forks_count?: number;
      language?: string | null;
      topics?: string[];
      license?: { spdx_id?: string | null } | null;
    }>;
  };
  const now = new Date().toISOString();
  const items: UniversalItem[] = (parsed.items ?? []).map((repo) => {
    const canonical = canonicalizeUrl(repo.html_url);
    const tags = [
      ...(repo.language ? [repo.language] : []),
      ...(repo.topics ?? []).slice(0, 5),
    ];
    return {
      id: makeItemId("github", String(repo.id)),
      source: "github",
      connectorId: config.connectorId ?? null,
      externalId: String(repo.id),
      canonicalUrl: canonical,
      url: repo.html_url,
      contentHash: computeContentHash(canonical, repo.full_name),
      contentType: "repository",
      title: repo.full_name,
      description: repo.description?.trim() ?? "Open-source GitHub repository",
      author: repo.owner?.login ?? null,
      domain: "github.com",
      publishedAt: safeIso(repo.pushed_at ?? repo.created_at),
      fetchedAt: now,
      tags: [...new Set(tags)].slice(0, 8),
      imageUrl: repo.owner?.avatar_url ?? null,
      metrics: {
        stars: repo.stargazers_count ?? 0,
        forks: repo.forks_count ?? 0,
      },
      metadata: {
        language: repo.language ?? null,
        license: repo.license?.spdx_id ?? null,
        createdAt: repo.created_at ?? null,
      },
      provenance: { connectorVersion: "1.0.0", method: "github_rest_api", trustLevel: "official_api" },
      visibility: "public",
      cachePolicy: "metadata_only",
      clusterSize: 1,
      clusterSources: [],
    };
  });

  return { items, warnings: [] };
}

/** 2. Hacker News Connector (Official Algolia Search API) */
export async function fetchHackerNews(config: {
  query?: string;
  tag?: "front_page" | "show_hn" | "ask_hn" | "story";
  limit?: number;
  connectorId?: string;
}): Promise<ConnectorFetchResult> {
  const limit = Math.min(30, Math.max(5, config.limit ?? 20));
  const tag = config.tag ?? "front_page";
  const endpoint = config.query?.trim()
    ? `https://hn.algolia.com/api/v1/search_by_date?query=${encodeURIComponent(config.query.trim())}&tags=${tag === "front_page" ? "story" : tag}&hitsPerPage=${limit}`
    : `https://hn.algolia.com/api/v1/search?tags=${tag}&hitsPerPage=${limit}`;

  const res = await safeFetch(endpoint);
  if (res.status === 429) {
    return { items: [], rateLimited: true, warnings: ["Hacker News API rate limited."] };
  }
  if (!res.ok) {
    throw new Error(`Hacker News API error (${res.status})`);
  }

  const parsed = JSON.parse(res.text) as {
    hits?: Array<{
      objectID: string;
      title?: string;
      story_title?: string;
      url?: string;
      story_url?: string;
      author?: string;
      created_at?: string;
      points?: number;
      num_comments?: number;
      story_text?: string | null;
      _tags?: string[];
    }>;
  };
  const now = new Date().toISOString();
  const items: UniversalItem[] = [];

  for (const hit of parsed.hits ?? []) {
    const title = (hit.title ?? hit.story_title ?? "").trim();
    if (!title) continue;
    const hnDiscussion = `https://news.ycombinator.com/item?id=${hit.objectID}`;
    const targetUrl = hit.url ?? hit.story_url ?? hnDiscussion;
    let canonical: string;
    try {
      canonical = canonicalizeUrl(targetUrl);
    } catch {
      continue;
    }
    const isDiscussion = !hit.url || targetUrl === hnDiscussion || title.toLowerCase().startsWith("ask hn");
    const tags = ["hackernews"];
    if (hit._tags?.includes("show_hn")) tags.push("show-hn");
    if (hit._tags?.includes("ask_hn")) tags.push("ask-hn");

    items.push({
      id: makeItemId("hackernews", hit.objectID),
      source: "hackernews",
      connectorId: config.connectorId ?? null,
      externalId: hit.objectID,
      canonicalUrl: canonical,
      url: targetUrl,
      contentHash: computeContentHash(canonical, title),
      contentType: isDiscussion ? "discussion" : "article",
      title,
      description: hit.story_text
        ? stripHtml(hit.story_text).slice(0, 600)
        : `Hacker News discussion (${hit.points ?? 0} points · ${hit.num_comments ?? 0} comments)`,
      author: hit.author ?? null,
      domain: extractDomain(targetUrl),
      publishedAt: safeIso(hit.created_at),
      fetchedAt: now,
      tags,
      imageUrl: null,
      metrics: {
        points: hit.points ?? 0,
        comments: hit.num_comments ?? 0,
      },
      metadata: {
        discussionUrl: hnDiscussion,
      },
      provenance: { connectorVersion: "1.0.0", method: "hn_algolia_api", trustLevel: "official_api" },
      visibility: "public",
      cachePolicy: "metadata_only",
      clusterSize: 1,
      clusterSources: [],
    });
  }

  return { items, warnings: [] };
}

/** 3. arXiv Connector (Official Atom API) */
export async function fetchArxivPapers(config: {
  categories?: string[];
  query?: string;
  limit?: number;
  connectorId?: string;
}): Promise<ConnectorFetchResult> {
  const limit = Math.min(25, Math.max(5, config.limit ?? 12));
  const cats = config.categories?.length ? config.categories : ["cs.AI", "cs.LG", "cs.CR"];
  const catQuery = cats.map((c) => `cat:${c}`).join("+OR+");
  const searchQuery = config.query?.trim()
    ? `(${catQuery})+AND+all:${encodeURIComponent(config.query.trim())}`
    : catQuery;

  const url = `https://export.arxiv.org/api/query?search_query=${searchQuery}&sortBy=submittedDate&sortOrder=descending&max_results=${limit}`;
  const res = await safeFetch(url, { timeoutMs: 15_000 });
  if (!res.ok) {
    throw new Error(`arXiv API error (${res.status})`);
  }

  const parsed = xmlParser.parse(res.text) as { feed?: { entry?: unknown } };
  const entries = toArray(parsed.feed?.entry);
  const now = new Date().toISOString();
  const items: UniversalItem[] = [];

  for (const raw of entries) {
    const entry = raw as Record<string, unknown>;
    const rawId = extractXmlText(entry.id).trim();
    const title = extractXmlText(entry.title).replace(/\s+/g, " ").trim();
    if (!rawId || !title) continue;
    const summary = extractXmlText(entry.summary).replace(/\s+/g, " ").trim().slice(0, 1200);
    const authors = toArray(entry.author)
      .map((a) => extractXmlText((a as Record<string, unknown>)?.name))
      .filter(Boolean);
    const categories = toArray(entry.category)
      .map((c) => String((c as Record<string, unknown>)?.["@_term"] ?? ""))
      .filter(Boolean);
    const published = extractXmlText(entry.published || entry.updated);
    let canonical: string;
    try {
      canonical = canonicalizeUrl(rawId.replace(/^http:/, "https:"));
    } catch {
      continue;
    }

    items.push({
      id: makeItemId("arxiv", canonical),
      source: "arxiv",
      connectorId: config.connectorId ?? null,
      externalId: canonical,
      canonicalUrl: canonical,
      url: canonical,
      contentHash: computeContentHash(canonical, title),
      contentType: "paper",
      title,
      description: summary,
      author: authors.slice(0, 4).join(", ") + (authors.length > 4 ? ` +${authors.length - 4}` : ""),
      domain: "arxiv.org",
      publishedAt: safeIso(published),
      fetchedAt: now,
      tags: ["research", ...categories].slice(0, 8),
      imageUrl: null,
      metrics: {},
      metadata: {
        pdfUrl: canonical.replace("/abs/", "/pdf/"),
        categories,
        authors,
      },
      provenance: { connectorVersion: "1.0.0", method: "arxiv_atom_api", trustLevel: "official_api" },
      visibility: "public",
      cachePolicy: "metadata_only",
      clusterSize: 1,
      clusterSources: [],
    });
  }

  return { items, warnings: [] };
}

/** 4. Hugging Face Connector (Daily Papers + Trending Models API) */
export async function fetchHuggingFace(config: {
  mode?: "daily_papers" | "models" | "both";
  limit?: number;
  connectorId?: string;
}): Promise<ConnectorFetchResult> {
  const mode = config.mode ?? "both";
  const limit = Math.min(20, Math.max(4, config.limit ?? 12));
  const now = new Date().toISOString();
  const items: UniversalItem[] = [];
  const warnings: string[] = [];

  if (mode === "daily_papers" || mode === "both") {
    try {
      const res = await safeFetch("https://huggingface.co/api/daily_papers");
      if (res.ok) {
        const papers = JSON.parse(res.text) as Array<{
          paper?: {
            id?: string;
            title?: string;
            summary?: string;
            publishedAt?: string;
            upvotes?: number;
            authors?: Array<{ name?: string }>;
          };
          publishedAt?: string;
          title?: string;
          summary?: string;
        }>;
        for (const p of papers.slice(0, Math.ceil(limit * (mode === "both" ? 0.6 : 1)))) {
          const id = p.paper?.id;
          const title = (p.paper?.title ?? p.title ?? "").trim();
          if (!id || !title) continue;
          const url = `https://huggingface.co/papers/${id}`;
          const canonical = canonicalizeUrl(`https://arxiv.org/abs/${id}`);
          const authors = (p.paper?.authors ?? []).map((a) => a.name).filter(Boolean) as string[];
          items.push({
            id: makeItemId("huggingface", `paper:${id}`),
            source: "huggingface",
            connectorId: config.connectorId ?? null,
            externalId: `paper:${id}`,
            canonicalUrl: canonical,
            url,
            contentHash: computeContentHash(canonical, title),
            contentType: "paper",
            title,
            description: (p.paper?.summary ?? p.summary ?? "").trim().slice(0, 1200),
            author: authors.slice(0, 3).join(", ") || "Hugging Face Daily Papers",
            domain: "huggingface.co",
            publishedAt: safeIso(p.paper?.publishedAt ?? p.publishedAt),
            fetchedAt: now,
            tags: ["ai", "paper", "huggingface"],
            imageUrl: null,
            metrics: { upvotes: p.paper?.upvotes ?? 0 },
            metadata: { arxivId: id, hfUrl: url },
            provenance: { connectorVersion: "1.0.0", method: "huggingface_daily_papers_api", trustLevel: "official_api" },
            visibility: "public",
            cachePolicy: "metadata_only",
            clusterSize: 1,
            clusterSources: [],
          });
        }
      } else {
        warnings.push(`Hugging Face Daily Papers returned ${res.status}`);
      }
    } catch (err) {
      warnings.push(`Hugging Face Daily Papers failed: ${(err as Error).message}`);
    }
  }

  if (mode === "models" || mode === "both") {
    try {
      const mLimit = Math.ceil(limit * (mode === "both" ? 0.5 : 1));
      const res = await safeFetch(`https://huggingface.co/api/models?sort=likes&direction=-1&limit=${mLimit}`);
      if (res.ok) {
        const models = JSON.parse(res.text) as Array<{
          id?: string;
          modelId?: string;
          author?: string;
          likes?: number;
          downloads?: number;
          pipeline_tag?: string;
          tags?: string[];
          lastModified?: string;
          createdAt?: string;
        }>;
        for (const m of models) {
          const mid = m.id ?? m.modelId;
          if (!mid) continue;
          const url = `https://huggingface.co/${mid}`;
          const canonical = canonicalizeUrl(url);
          items.push({
            id: makeItemId("huggingface", `model:${mid}`),
            source: "huggingface",
            connectorId: config.connectorId ?? null,
            externalId: `model:${mid}`,
            canonicalUrl: canonical,
            url,
            contentHash: computeContentHash(canonical, mid),
            contentType: "release",
            title: mid,
            description: `Open model on Hugging Face${m.pipeline_tag ? ` · ${m.pipeline_tag}` : ""} (${(m.downloads ?? 0).toLocaleString()} downloads)`,
            author: m.author ?? mid.split("/")[0] ?? null,
            domain: "huggingface.co",
            publishedAt: safeIso(m.lastModified ?? m.createdAt),
            fetchedAt: now,
            tags: ["model", "huggingface", ...(m.pipeline_tag ? [m.pipeline_tag] : []), ...(m.tags ?? []).slice(0, 3)],
            imageUrl: null,
            metrics: { likes: m.likes ?? 0, downloads: m.downloads ?? 0 },
            metadata: { pipelineTag: m.pipeline_tag ?? null },
            provenance: { connectorVersion: "1.0.0", method: "huggingface_models_api", trustLevel: "official_api" },
            visibility: "public",
            cachePolicy: "metadata_only",
            clusterSize: 1,
            clusterSources: [],
          });
        }
      } else {
        warnings.push(`Hugging Face Models API returned ${res.status}`);
      }
    } catch (err) {
      warnings.push(`Hugging Face Models API failed: ${(err as Error).message}`);
    }
  }

  return { items, warnings };
}

/** 5. Generic RSS / Atom Feed Connector */
export async function fetchRssFeed(config: {
  feedUrl: string;
  sourceLabel?: string;
  limit?: number;
  allowPrivateNetwork?: boolean;
  connectorId?: string;
  contentType?: ContentType;
}): Promise<ConnectorFetchResult> {
  const res = await safeFetch(config.feedUrl, {
    allowPrivateNetwork: config.allowPrivateNetwork,
    timeoutMs: 12_000,
  });
  if (!res.ok) {
    throw new Error(`RSS/Atom fetch failed (${res.status}) for ${config.feedUrl}`);
  }
  const items = parseRssOrAtomXml(res.text, {
    feedUrl: config.feedUrl,
    sourceLabel: config.sourceLabel ?? "rss",
    limit: config.limit ?? 20,
    connectorId: config.connectorId,
    contentType: config.contentType ?? "blog",
  });
  return { items, warnings: [] };
}

export function parseRssOrAtomXml(
  xml: string,
  opts: { feedUrl: string; sourceLabel?: string; limit?: number; connectorId?: string; contentType?: ContentType }
): UniversalItem[] {
  const parsed = xmlParser.parse(xml) as Record<string, unknown>;
  const now = new Date().toISOString();
  const limit = opts.limit ?? 20;
  const sourceLabel = opts.sourceLabel ?? "rss";
  const out: UniversalItem[] = [];

  // RSS 2.0
  const rssChannel = (parsed.rss as Record<string, unknown> | undefined)?.channel as Record<string, unknown> | undefined;
  if (rssChannel) {
    const channelTitle = extractXmlText(rssChannel.title) || extractDomain(opts.feedUrl);
    for (const raw of toArray(rssChannel.item).slice(0, limit)) {
      const it = raw as Record<string, unknown>;
      const title = stripHtml(extractXmlText(it.title));
      const link = extractXmlText(it.link) || extractXmlText(it.guid);
      if (!title || !link || !/^https?:\/\//i.test(link)) continue;
      let canonical: string;
      try {
        canonical = canonicalizeUrl(link);
      } catch {
        continue;
      }
      const desc = stripHtml(extractXmlText(it.description || it["content:encoded"])).slice(0, 1000);
      const cats = toArray(it.category).map((c) => stripHtml(extractXmlText(c))).filter(Boolean).slice(0, 6);
      out.push({
        id: makeItemId(sourceLabel, canonical),
        source: sourceLabel,
        connectorId: opts.connectorId ?? null,
        externalId: extractXmlText(it.guid) || canonical,
        canonicalUrl: canonical,
        url: link,
        contentHash: computeContentHash(canonical, title),
        contentType: opts.contentType ?? "blog",
        title,
        description: desc,
        author: extractXmlText(it["dc:creator"] || it.author) || channelTitle || null,
        domain: extractDomain(link),
        publishedAt: safeIso(extractXmlText(it.pubDate || it["dc:date"])),
        fetchedAt: now,
        tags: [...new Set([sourceLabel, ...cats])].slice(0, 8),
        imageUrl: null,
        metrics: {},
        metadata: { feedTitle: channelTitle, feedUrl: opts.feedUrl },
        provenance: { connectorVersion: "1.0.0", method: "rss2", trustLevel: "rss" },
        visibility: "public",
        cachePolicy: "metadata_only",
        clusterSize: 1,
        clusterSources: [],
      });
    }
    return out;
  }

  // Atom
  const atomFeed = parsed.feed as Record<string, unknown> | undefined;
  if (atomFeed) {
    const feedTitle = extractXmlText(atomFeed.title) || extractDomain(opts.feedUrl);
    for (const raw of toArray(atomFeed.entry).slice(0, limit)) {
      const entry = raw as Record<string, unknown>;
      const title = stripHtml(extractXmlText(entry.title));
      const links = toArray(entry.link) as Array<Record<string, unknown>>;
      const altLink = links.find((l) => l["@_rel"] === "alternate" || !l["@_rel"]) ?? links[0];
      const href = String(altLink?.["@_href"] ?? extractXmlText(entry.id) ?? "");
      if (!title || !href || !/^https?:\/\//i.test(href)) continue;
      let canonical: string;
      try {
        canonical = canonicalizeUrl(href);
      } catch {
        continue;
      }
      const desc = stripHtml(extractXmlText(entry.summary || entry.content)).slice(0, 1000);
      const authorObj = toArray(entry.author)[0] as Record<string, unknown> | undefined;
      out.push({
        id: makeItemId(sourceLabel, canonical),
        source: sourceLabel,
        connectorId: opts.connectorId ?? null,
        externalId: extractXmlText(entry.id) || canonical,
        canonicalUrl: canonical,
        url: href,
        contentHash: computeContentHash(canonical, title),
        contentType: opts.contentType ?? "blog",
        title,
        description: desc,
        author: extractXmlText(authorObj?.name) || feedTitle || null,
        domain: extractDomain(href),
        publishedAt: safeIso(extractXmlText(entry.published || entry.updated)),
        fetchedAt: now,
        tags: [sourceLabel].slice(0, 8),
        imageUrl: null,
        metrics: {},
        metadata: { feedTitle, feedUrl: opts.feedUrl },
        provenance: { connectorVersion: "1.0.0", method: "atom", trustLevel: "rss" },
        visibility: "public",
        cachePolicy: "metadata_only",
        clusterSize: 1,
        clusterSources: [],
      });
    }
  }

  return out;
}

/** 6. Declarative Manual Connector Runner (REST JSON / RSS / basic HTML) */
export async function runManualConnector(
  config: ManualConnectorConfig,
  opts: { connectorId?: string; sourceLabel?: string; secretHeaders?: Record<string, string>; limit?: number } = {}
): Promise<ConnectorFetchResult> {
  const endpointUrl = new URL(config.endpoint);
  for (const [k, v] of Object.entries(config.queryParams)) {
    endpointUrl.searchParams.set(k, v);
  }
  const sourceLabel = opts.sourceLabel ?? "manual_rest";

  if (config.connectionType === "rss_atom") {
    return fetchRssFeed({
      feedUrl: endpointUrl.toString(),
      sourceLabel: opts.sourceLabel ?? "manual_rss",
      limit: opts.limit ?? 20,
      allowPrivateNetwork: config.allowPrivateNetwork,
      connectorId: opts.connectorId,
      contentType: config.contentType,
    });
  }

  const res = await safeFetch(endpointUrl.toString(), {
    method: config.method,
    headers: { ...config.headers, ...opts.secretHeaders },
    allowPrivateNetwork: config.allowPrivateNetwork,
  });
  if (!res.ok) {
    throw new Error(`Connector endpoint returned ${res.status}: ${res.text.slice(0, 200)}`);
  }

  const now = new Date().toISOString();
  const limit = opts.limit ?? 20;

  if (config.connectionType === "rest_json") {
    const json = JSON.parse(res.text) as unknown;
    const rawList = config.itemsPath ? getByPath(json, config.itemsPath) : json;
    const arr = Array.isArray(rawList) ? rawList : [];
    const items: UniversalItem[] = [];

    for (const entry of arr.slice(0, limit)) {
      const title = String(getByPath(entry, config.fieldMap.title) ?? "").trim();
      const rawUrl = String(getByPath(entry, config.fieldMap.url) ?? "").trim();
      if (!title || !rawUrl) continue;
      let resolvedUrl: string;
      let canonical: string;
      try {
        resolvedUrl = new URL(rawUrl, endpointUrl).toString();
        canonical = canonicalizeUrl(resolvedUrl);
      } catch {
        continue;
      }
      const idVal = config.fieldMap.id ? String(getByPath(entry, config.fieldMap.id) ?? canonical) : canonical;
      const desc = config.fieldMap.description ? stripHtml(String(getByPath(entry, config.fieldMap.description) ?? "")).slice(0, 1000) : "";
      const author = config.fieldMap.author ? String(getByPath(entry, config.fieldMap.author) ?? "").trim() || null : null;
      const pub = config.fieldMap.publishedAt ? safeIso(getByPath(entry, config.fieldMap.publishedAt) as string | number) : null;
      const rawTags = config.fieldMap.tags ? getByPath(entry, config.fieldMap.tags) : undefined;
      const tags = Array.isArray(rawTags)
        ? rawTags.map((t) => String(t).trim()).filter(Boolean).slice(0, 8)
        : typeof rawTags === "string"
          ? rawTags.split(",").map((t) => t.trim()).filter(Boolean).slice(0, 8)
          : [];
      const pointsRaw = config.fieldMap.points ? Number(getByPath(entry, config.fieldMap.points)) : NaN;

      items.push({
        id: makeItemId(sourceLabel, idVal),
        source: sourceLabel,
        connectorId: opts.connectorId ?? null,
        externalId: idVal,
        canonicalUrl: canonical,
        url: resolvedUrl,
        contentHash: computeContentHash(canonical, title),
        contentType: config.contentType,
        title,
        description: desc,
        author,
        domain: extractDomain(resolvedUrl),
        publishedAt: pub,
        fetchedAt: now,
        tags,
        imageUrl: null,
        metrics: Number.isFinite(pointsRaw) && pointsRaw >= 0 ? { points: pointsRaw } : {},
        metadata: { connectorEndpoint: config.endpoint },
        provenance: { connectorVersion: "1.0.0", method: "manual_rest_json", trustLevel: "manual" },
        visibility: "public",
        cachePolicy: "metadata_only",
        clusterSize: 1,
        clusterSources: [],
      });
    }
    return { items, warnings: items.length === 0 ? ["No items matched itemsPath / fieldMap."] : [] };
  }

  // Static HTML anchor extraction (safe regex/tag pass, no eval/browser)
  const linkMatches = [...res.text.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)];
  const seen = new Set<string>();
  const items: UniversalItem[] = [];
  for (const m of linkMatches) {
    if (items.length >= limit) break;
    const href = m[1]?.trim();
    const label = stripHtml(m[2] ?? "");
    if (!href || label.length < 12 || href.startsWith("#") || href.startsWith("javascript:")) continue;
    let abs: string;
    let canonical: string;
    try {
      abs = new URL(href, endpointUrl).toString();
      if (!/^https?:\/\//i.test(abs)) continue;
      canonical = canonicalizeUrl(abs);
    } catch {
      continue;
    }
    if (seen.has(canonical)) continue;
    seen.add(canonical);
    items.push({
      id: makeItemId("manual_html", canonical),
      source: "manual_html",
      connectorId: opts.connectorId ?? null,
      externalId: canonical,
      canonicalUrl: canonical,
      url: abs,
      contentHash: computeContentHash(canonical, label),
      contentType: config.contentType,
      title: label.slice(0, 220),
      description: `Extracted link from ${extractDomain(config.endpoint)}`,
      author: null,
      domain: extractDomain(abs),
      publishedAt: now,
      fetchedAt: now,
      tags: ["extracted", extractDomain(config.endpoint)],
      imageUrl: null,
      metrics: {},
      metadata: { sourcePage: config.endpoint },
      provenance: { connectorVersion: "1.0.0", method: "manual_html", trustLevel: "manual" },
      visibility: "public",
      cachePolicy: "metadata_only",
      clusterSize: 1,
      clusterSources: [],
    });
  }
  return { items, warnings: items.length === 0 ? ["No article links found in HTML response."] : [] };
}

/** 7. OpenAlex Academic Works Connector (Free official API, no key required) */
export async function fetchOpenAlex(config: {
  query?: string;
  limit?: number;
  connectorId?: string;
}): Promise<ConnectorFetchResult> {
  const limit = Math.min(20, Math.max(5, config.limit ?? 10));
  const search = config.query?.trim() || "large language model";
  const url = `https://api.openalex.org/works?search=${encodeURIComponent(search)}&sort=publication_date:desc&per_page=${limit}&select=id,title,publication_date,cited_by_count,doi,primary_location,authorships,concepts`;
  const res = await safeFetch(url, { timeoutMs: 12_000 });
  if (res.status === 429) {
    return {
      items: [],
      rateLimited: true,
      warnings: ["OpenAlex rate limit reached. Try again later or narrow sync frequency."],
    };
  }
  if (!res.ok) {
    throw new Error(`OpenAlex API error (${res.status})`);
  }
  const data = JSON.parse(res.text) as {
    results?: Array<{
      id?: string;
      title?: string;
      publication_date?: string;
      cited_by_count?: number;
      doi?: string | null;
      primary_location?: { landing_page_url?: string | null; source?: { display_name?: string | null } | null } | null;
      authorships?: Array<{ author?: { display_name?: string } }>;
      concepts?: Array<{ display_name?: string }>;
    }>;
  };
  const now = new Date().toISOString();
  const items: UniversalItem[] = [];
  for (const w of data.results ?? []) {
    const title = (w.title ?? "").trim();
    const target = w.primary_location?.landing_page_url || w.doi || w.id;
    if (!title || !target || !/^https?:\/\//i.test(target)) continue;
    let canonical: string;
    try {
      canonical = canonicalizeUrl(target);
    } catch {
      continue;
    }
    const authors = (w.authorships ?? []).map((a) => a.author?.display_name).filter(Boolean).slice(0, 3).join(", ");
    const venue = w.primary_location?.source?.display_name ?? null;
    const concepts = (w.concepts ?? []).map((c) => c.display_name).filter(Boolean).slice(0, 4) as string[];
    items.push({
      id: makeItemId("openalex", w.id ?? canonical),
      source: "openalex",
      connectorId: config.connectorId ?? null,
      externalId: w.id ?? canonical,
      canonicalUrl: canonical,
      url: target,
      contentHash: computeContentHash(canonical, title),
      contentType: "paper",
      title,
      description: `${venue ? `${venue} · ` : ""}${authors || "OpenAlex indexed work"}`,
      author: authors || null,
      domain: extractDomain(target),
      publishedAt: safeIso(w.publication_date),
      fetchedAt: now,
      tags: ["paper", ...concepts].slice(0, 6),
      imageUrl: null,
      metrics: { citations: w.cited_by_count ?? 0 },
      metadata: { venue, doi: w.doi ?? null },
      provenance: { connectorVersion: "1.0.0", method: "openalex_api", trustLevel: "official_api" },
      visibility: "public",
      cachePolicy: "metadata_only",
      clusterSize: 1,
      clusterSources: [],
    });
  }
  return { items, warnings: [] };
}

/** 8. DEV.to Developer Articles Connector (Free official API, no key required) */
export async function fetchDevTo(config: {
  tag?: string;
  limit?: number;
  connectorId?: string;
}): Promise<ConnectorFetchResult> {
  const limit = Math.min(20, Math.max(5, config.limit ?? 12));
  const qs = config.tag?.trim() ? `&tag=${encodeURIComponent(config.tag.trim())}` : "";
  const res = await safeFetch(`https://dev.to/api/articles?per_page=${limit}&top=7${qs}`);
  if (!res.ok) {
    throw new Error(`DEV.to API error (${res.status})`);
  }
  const list = JSON.parse(res.text) as Array<{
    id: number;
    title: string;
    description: string;
    url: string;
    published_at?: string;
    positive_reactions_count?: number;
    comments_count?: number;
    tag_list?: string[];
    user?: { name?: string; username?: string };
  }>;
  const now = new Date().toISOString();
  const items: UniversalItem[] = (list ?? []).map((a) => {
    const canonical = canonicalizeUrl(a.url);
    return {
      id: makeItemId("devto", String(a.id)),
      source: "devto",
      connectorId: config.connectorId ?? null,
      externalId: String(a.id),
      canonicalUrl: canonical,
      url: a.url,
      contentHash: computeContentHash(canonical, a.title),
      contentType: "blog",
      title: a.title.trim(),
      description: stripHtml(a.description ?? "").slice(0, 600),
      author: a.user?.name ?? a.user?.username ?? null,
      domain: "dev.to",
      publishedAt: safeIso(a.published_at),
      fetchedAt: now,
      tags: (a.tag_list ?? []).slice(0, 6),
      imageUrl: null,
      metrics: {
        likes: a.positive_reactions_count ?? 0,
        comments: a.comments_count ?? 0,
      },
      metadata: {},
      provenance: { connectorVersion: "1.0.0", method: "devto_api", trustLevel: "official_api" },
      visibility: "public",
      cachePolicy: "metadata_only",
      clusterSize: 1,
      clusterSources: [],
    };
  });
  return { items, warnings: [] };
}

/** 9. Lobsters Connector (Free public JSON feed, no key required) */
export async function fetchLobsters(config: {
  limit?: number;
  connectorId?: string;
}): Promise<ConnectorFetchResult> {
  const limit = Math.min(25, Math.max(5, config.limit ?? 15));
  const res = await safeFetch("https://lobste.rs/hottest.json");
  if (!res.ok) {
    throw new Error(`Lobsters API error (${res.status})`);
  }
  const list = JSON.parse(res.text) as Array<{
    short_id: string;
    title: string;
    url?: string;
    comments_url: string;
    description_plain?: string;
    created_at?: string;
    score?: number;
    comment_count?: number;
    tags?: string[];
    submitter_user?: string | { username?: string };
  }>;
  const now = new Date().toISOString();
  const items: UniversalItem[] = [];
  for (const s of (list ?? []).slice(0, limit)) {
    const target = s.url || s.comments_url;
    if (!target || !/^https?:\/\//i.test(target)) continue;
    let canonical: string;
    try {
      canonical = canonicalizeUrl(target);
    } catch {
      continue;
    }
    const author =
      typeof s.submitter_user === "string" ? s.submitter_user : s.submitter_user?.username ?? null;
    items.push({
      id: makeItemId("lobsters", s.short_id),
      source: "lobsters",
      connectorId: config.connectorId ?? null,
      externalId: s.short_id,
      canonicalUrl: canonical,
      url: target,
      contentHash: computeContentHash(canonical, s.title),
      contentType: s.url ? "article" : "discussion",
      title: s.title.trim(),
      description: (s.description_plain ?? `Lobsters discussion (${s.score ?? 0} points · ${s.comment_count ?? 0} comments)`).slice(0, 600),
      author,
      domain: extractDomain(target),
      publishedAt: safeIso(s.created_at),
      fetchedAt: now,
      tags: (s.tags ?? []).slice(0, 6),
      imageUrl: null,
      metrics: {
        points: s.score ?? 0,
        comments: s.comment_count ?? 0,
      },
      metadata: { discussionUrl: s.comments_url },
      provenance: { connectorVersion: "1.0.0", method: "lobsters_json", trustLevel: "official_api" },
      visibility: "public",
      cachePolicy: "metadata_only",
      clusterSize: 1,
      clusterSources: [],
    });
  }
  return { items, warnings: [] };
}
