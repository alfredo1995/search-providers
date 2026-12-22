export interface SearchGatewayOptions {
  baseUrl: string;
  apiKey?: string;
  timeoutMs?: number;
}

export class SearchProvidersClient {
  private readonly baseUrl: string;
  private readonly apiKey?: string;
  private readonly timeoutMs: number;

  constructor(options: SearchGatewayOptions) {
    this.baseUrl = options.baseUrl.replace(/\/+$/, '');
    this.apiKey = options.apiKey;
    this.timeoutMs = options.timeoutMs ?? 20000;
  }

  private async request<T>(path: string, method: 'GET' | 'POST' = 'GET', body?: unknown): Promise<T> {
    const headers: Record<string, string> = {};
    if (this.apiKey) headers['Authorization'] = `Bearer ${this.apiKey}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch(`${this.baseUrl}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const message = typeof data?.message === 'string' ? data.message : `HTTP ${response.status}`;
      throw new Error(message);
    }
    return data as T;
  }

  health() { return this.request('/v1/health'); }
  providers() { return this.request('/v1/providers'); }
  quotas() { return this.request('/v1/quotas'); }
  usage() { return this.request('/v1/usage'); }
  freeTiersCatalog() { return this.request('/v1/free-tiers/catalog'); }
  freeTiersMonitor() { return this.request('/v1/free-tiers/monitor'); }
  openApi() { return this.request('/v1/openapi.json'); }

  search(query: string, options?: Record<string, unknown>) {
    return this.request('/v1/search', 'POST', { query, options });
  }

  scrape(url: string, options?: Record<string, unknown>) {
    return this.request('/v1/scrape', 'POST', { url, ...options });
  }

  map(url: string, options?: Record<string, unknown>) {
    return this.request('/v1/map', 'POST', { url, ...options });
  }

  crawl(url: string, options?: Record<string, unknown>) {
    return this.request('/v1/crawl', 'POST', { url, ...options });
  }

  extract(input: { url?: string; html?: string; selectors?: Record<string, string>; includeJsonLd?: boolean; includeMeta?: boolean }) {
    return this.request('/v1/extract', 'POST', input);
  }
}
