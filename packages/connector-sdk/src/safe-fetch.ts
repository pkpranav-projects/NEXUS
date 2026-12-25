import dns from "node:dns/promises";
import net from "node:net";

export interface SafeFetchOptions {
  method?: "GET" | "POST";
  headers?: Record<string, string>;
  body?: string;
  timeoutMs?: number;
  maxBytes?: number;
  maxRedirects?: number;
  allowPrivateNetwork?: boolean;
}

export function isPrivateOrReservedIp(ip: string): boolean {
  const clean = ip.replace(/^::ffff:/i, "");
  if (net.isIPv4(clean)) {
    const parts = clean.split(".").map(Number);
    const a = parts[0] ?? 0;
    const b = parts[1] ?? 0;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true; // link-local & cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a >= 224) return true; // multicast / reserved
    return false;
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    if (lower === "::1" || lower === "::" || lower.startsWith("fe80:") || lower.startsWith("fc") || lower.startsWith("fd") || lower.startsWith("ff")) {
      return true;
    }
    return false;
  }
  return true;
}

export async function assertSafeUrl(rawUrl: string, allowPrivateNetwork = false): Promise<URL> {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new Error(`Invalid URL: ${rawUrl}`);
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error(`Blocked protocol "${url.protocol}". Only http and https are allowed.`);
  }
  if (url.username || url.password) {
    throw new Error("Embedded URL credentials are not allowed.");
  }

  const hostname = url.hostname.toLowerCase();
  if (!allowPrivateNetwork) {
    if (hostname === "localhost" || hostname.endsWith(".localhost") || hostname.endsWith(".local")) {
      throw new Error(`Blocked local host "${hostname}" (SSRF protection).`);
    }
    if (net.isIP(hostname)) {
      if (isPrivateOrReservedIp(hostname)) {
        throw new Error(`Blocked private/reserved IP "${hostname}" (SSRF protection).`);
      }
      return url;
    }
    let addresses: Array<{ address: string }>;
    try {
      addresses = await dns.lookup(hostname, { all: true, verbatim: true });
    } catch (err) {
      throw new Error(`DNS resolution failed for "${hostname}": ${(err as Error).message}`);
    }
    if (addresses.length === 0) {
      throw new Error(`No DNS records found for "${hostname}".`);
    }
    for (const entry of addresses) {
      if (isPrivateOrReservedIp(entry.address)) {
        throw new Error(`Blocked host "${hostname}" resolving to private IP "${entry.address}" (SSRF protection).`);
      }
    }
  }
  return url;
}

export async function safeFetch(rawUrl: string, opts: SafeFetchOptions = {}): Promise<{
  ok: boolean;
  status: number;
  finalUrl: string;
  contentType: string;
  text: string;
  headers: Record<string, string>;
}> {
  const timeoutMs = opts.timeoutMs ?? 12_000;
  const maxBytes = opts.maxBytes ?? 2 * 1024 * 1024; // 2 MB cap
  const maxRedirects = opts.maxRedirects ?? 4;
  let currentUrl = rawUrl;

  for (let hop = 0; hop <= maxRedirects; hop++) {
    const valid = await assertSafeUrl(currentUrl, opts.allowPrivateNetwork);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(valid.toString(), {
        method: hop === 0 ? (opts.method ?? "GET") : "GET",
        headers: {
          "User-Agent": "NexusDiscovery/0.1 (+https://github.com/nexus-discovery; open-source research reader)",
          Accept: "application/json, application/xml, text/xml, application/rss+xml, application/atom+xml, text/html;q=0.8, */*;q=0.5",
          ...opts.headers,
        },
        body: hop === 0 ? opts.body : undefined,
        redirect: "manual",
        signal: controller.signal,
      });

      if (response.status >= 300 && response.status < 400) {
        const loc = response.headers.get("location");
        if (!loc) {
          throw new Error(`Redirect (${response.status}) missing Location header.`);
        }
        currentUrl = new URL(loc, valid).toString();
        continue;
      }

      const contentLengthHeader = response.headers.get("content-length");
      if (contentLengthHeader && Number(contentLengthHeader) > maxBytes) {
        throw new Error(`Response exceeds size limit (${maxBytes} bytes).`);
      }

      // Stream with byte cap
      const reader = response.body?.getReader();
      let received = 0;
      const chunks: Uint8Array[] = [];
      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            received += value.byteLength;
            if (received > maxBytes) {
              await reader.cancel();
              throw new Error(`Response stream exceeded size limit (${maxBytes} bytes).`);
            }
            chunks.push(value);
          }
        }
      }
      const total = new Uint8Array(received);
      let offset = 0;
      for (const c of chunks) {
        total.set(c, offset);
        offset += c.byteLength;
      }
      const text = new TextDecoder("utf-8", { fatal: false }).decode(total);
      const outHeaders: Record<string, string> = {};
      response.headers.forEach((v, k) => {
        outHeaders[k.toLowerCase()] = v;
      });

      return {
        ok: response.ok,
        status: response.status,
        finalUrl: valid.toString(),
        contentType: response.headers.get("content-type") ?? "",
        text,
        headers: outHeaders,
      };
    } finally {
      clearTimeout(timer);
    }
  }

  throw new Error(`Exceeded maximum redirects (${maxRedirects}).`);
}

export function extractBasicPageMeta(html: string, baseUrl: string): {
  title?: string;
  description?: string;
  imageUrl?: string;
  author?: string;
} {
  const getMeta = (patterns: RegExp[]): string | undefined => {
    for (const re of patterns) {
      const m = html.match(re);
      if (m && m[1]) return decodeEntities(m[1].trim());
    }
    return undefined;
  };
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title =
    getMeta([
      /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i,
      /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:title["']/i,
    ]) ?? (titleMatch?.[1] ? decodeEntities(titleMatch[1].replace(/\s+/g, " ").trim()) : undefined);

  const description = getMeta([
    /<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:description["']/i,
    /<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+name=["']description["']/i,
  ]);

  const rawImg = getMeta([
    /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i,
  ]);
  let imageUrl: string | undefined;
  if (rawImg) {
    try {
      const abs = new URL(rawImg, baseUrl);
      if (abs.protocol === "https:" || abs.protocol === "http:") {
        imageUrl = abs.toString();
      }
    } catch {
      imageUrl = undefined;
    }
  }

  const author = getMeta([
    /<meta[^>]+name=["']author["'][^>]+content=["']([^"']+)["']/i,
  ]);

  return { title, description, imageUrl, author };
}

function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'");
}
