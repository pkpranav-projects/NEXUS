import type { CaptureRequest, RankedItem } from "@nexus/shared-types";

export interface NexusClientOptions {
  baseUrl: string;
  token?: string;
  fetchImpl?: typeof fetch;
}

export class NexusApiClient {
  private readonly baseUrl: string;
  private readonly token?: string;
  private readonly fetchImpl: typeof fetch;

  constructor(options: NexusClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/+$/, "");
    this.token = options.token;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  private headers(extra?: Record<string, string>): Record<string, string> {
    const h: Record<string, string> = {
      "Content-Type": "application/json",
      ...extra,
    };
    if (this.token) {
      h.Authorization = `Bearer ${this.token}`;
    }
    return h;
  }

  async captureItem(payload: CaptureRequest): Promise<{ item: { id: string; url: string; title: string }; duplicated: boolean }> {
    const res = await this.fetchImpl(`${this.baseUrl}/api/v1/items`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const body = await res.json().catch(() => ({ error: res.statusText }));
      throw new Error((body as { error?: string }).error ?? `Capture failed (${res.status})`);
    }
    return res.json() as Promise<{ item: { id: string; url: string; title: string }; duplicated: boolean }>;
  }

  async listCollections(): Promise<Array<{ id: string; name: string; color: string; itemCount?: number }>> {
    const res = await this.fetchImpl(`${this.baseUrl}/api/collections`, {
      method: "GET",
      headers: this.headers(),
    });
    if (!res.ok) {
      throw new Error(`Failed to fetch collections (${res.status})`);
    }
    const data = (await res.json()) as { collections: Array<{ id: string; name: string; color: string; itemCount?: number }> };
    return data.collections;
  }

  async getFeed(params?: { spaceId?: string; mode?: string; query?: string }): Promise<{ items: RankedItem[]; total: number }> {
    const qs = new URLSearchParams();
    if (params?.spaceId) qs.set("spaceId", params.spaceId);
    if (params?.mode) qs.set("mode", params.mode);
    if (params?.query) qs.set("q", params.query);
    const res = await this.fetchImpl(`${this.baseUrl}/api/feed?${qs.toString()}`, {
      method: "GET",
      headers: this.headers(),
    });
    if (!res.ok) {
      throw new Error(`Failed to load feed (${res.status})`);
    }
    return res.json() as Promise<{ items: RankedItem[]; total: number }>;
  }
}
