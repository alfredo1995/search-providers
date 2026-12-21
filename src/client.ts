import type { SearchQuery, SearchResponse } from '@/types';
import type { FeedbackStatus } from '@/discovery/quality';
import type { UsageEvent } from '@/usage/types';

export class HubApiError extends Error {
  constructor(readonly status: number, readonly response: unknown, detail: string) { super(detail); }
}

export interface HubSource {
  project: string;
  url: string;
  title: string;
  domain: string;
  quality: { score: number; classification: string };
  availability: string;
  feedbackRef?: { searchId: string; url: string };
}

interface SourcesPage {
  items: HubSource[];
  page: number;
  limit: number;
  total: number;
}

interface ClientOptions {
  baseUrl: string;
  apiKey?: string;
  timeoutMs?: number;
  retries?: number;
}

function buildRequest(base: URL, prefix: string, options: ClientOptions) {
  const retries = Math.max(0, Math.min(3, options.retries ?? 2));
  const timeout = options.timeoutMs ?? 15000;
  return async function request<T>(path: string, data?: object, params?: Record<string, string | number | undefined>): Promise<T> {
    const url = new URL(prefix + path, base);
    for (const [name, value] of Object.entries(params ?? {})) {
      if (value !== undefined) url.searchParams.set(name, String(value));
    }
    for (let attempt = 0; ; attempt++) {
      let response: Response;
      try {
        response = await fetch(url, {
          method: data === undefined ? 'GET' : 'POST', redirect: 'error', signal: AbortSignal.timeout(timeout),
          headers: {
            ...(options.apiKey ? { Authorization: `Bearer ${options.apiKey}` } : {}),
            ...(data === undefined ? {} : { 'Content-Type': 'application/json' }),
          },
          ...(data === undefined ? {} : { body: JSON.stringify(data) }),
        });
      } catch (error) {
        if (data || attempt >= retries) throw error;
        await new Promise(resolve => setTimeout(resolve, 200 * 2 ** attempt));
        continue;
      }
      const parsed = await response.json().catch(() => undefined) as { message?: string } | undefined;
      if (response.ok) return parsed as T;
      const delay = response.headers.get('Retry-After');
      const wait = delay ? (Number.isFinite(Number(delay)) ? Number(delay) * 1000 : Date.parse(delay) - Date.now()) : 200 * 2 ** attempt;
      if (data || attempt >= retries || ![429, 502, 503, 504].includes(response.status) || !Number.isFinite(wait) || wait > timeout) {
        throw new HubApiError(response.status, parsed, parsed?.message ?? `Hub respondeu HTTP ${response.status}`);
      }
      await new Promise(resolve => setTimeout(resolve, Math.max(0, wait)));
    }
  };
}

function ensureSecureBase(baseUrl: string): URL {
  const base = new URL(baseUrl);
  if (base.username || base.password || (base.protocol !== 'https:' && !(
    base.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(base.hostname)
  ))) throw new Error('Use HTTPS para acessar o Hub');
  return base;
}

export function createHubClient(options: ClientOptions) {
  const base = ensureSecureBase(options.baseUrl);
  const request = buildRequest(base, '/api', options);
  return {
    search: (query: SearchQuery) => request<SearchResponse>('/search', query),
    sources: (params?: { project?: string; q?: string; status?: string; minScore?: number; page?: number; limit?: number; sort?: 'quality' | 'recent' | 'useful' }) =>
      request<SourcesPage>('/sources', undefined, params),
    runDiscovery: (project?: string) => request('/discovery/run', { project }),
    discoveryStatus: (project?: string) => request('/discovery/status', undefined, { project }),
    feedback: (result: { searchId: string; url: string; status: FeedbackStatus }) => request('/feedback', result),
    feedbackBatch: (items: Array<{ searchId: string; url: string; status: FeedbackStatus }>) => request('/feedback', { items }),
    metrics: () => request('/metrics'),
    providers: () => request('/providers'),
    usageQuotas: (params?: { project?: string; service?: string; metric?: string; page?: number; limit?: number }) =>
      request('/usage/quotas', undefined, params),
    usageHistory: (params?: { project?: string; service?: string; metric?: string; period?: 'day' | 'week' | 'month'; page?: number; limit?: number }) =>
      request('/usage/history', undefined, params),
    usageForecast: (params?: { project?: string; service?: string; page?: number; limit?: number }) =>
      request('/usage/forecast', undefined, params),
    reportUsage: (event: UsageEvent) => request<{ accepted: boolean; duplicate: boolean }>('/usage/events', event),
    health: () => request('/health'),
  };
}

export interface GatewaySearchRequest {
  query: string;
  provider?: string;
  strategy?: 'free-only';
  max_results?: number;
  max_cost?: number;
  fallback?: boolean;
}

export type GatewayOperation = 'search' | 'crawl' | 'scrape' | 'extract' | 'map';

export interface GatewayDocument {
  title: string;
  url: string;
  snippet: string;
  score?: number;
  published_at?: string;
  source: string;
}

export interface GatewaySearchResult {
  provider: string;
  query: string;
  results: GatewayDocument[];
  total: number;
  took_ms: number;
  cached: boolean;
  cost: 0;
}

export interface GatewayProvider {
  name: string;
  status: string;
  capabilities: GatewayOperation[];
  eligible: boolean;
  healthy: boolean;
  free: boolean;
}

export interface GatewayProvidersResult {
  count: number;
  providers: GatewayProvider[];
  routing: Record<GatewayOperation, string[]>;
}

export interface GatewayQuota {
  name: string;
  remaining: number | null;
  limit: number | null;
  exhausted: boolean;
  renews_at: string | null;
}

interface UrlTarget { url: string; respect_robots?: boolean; timeout_ms?: number }

/**
 * Client da API pública `/v1` (Free Search & Crawl Gateway).
 * Custo marginal sempre zero: nenhum método dispara cobrança.
 */
export function createGatewayClient(options: ClientOptions) {
  const base = ensureSecureBase(options.baseUrl);
  const request = buildRequest(base, '/v1', options);
  return {
    search: (body: GatewaySearchRequest) => request<GatewaySearchResult>('/search', { strategy: 'free-only', max_cost: 0, ...body }),
    crawl: (body: UrlTarget & { max_pages?: number; same_origin?: boolean }) => request('/crawl', body),
    scrape: (body: UrlTarget & { format?: 'text' | 'html' }) => request('/scrape', body),
    extract: (body: UrlTarget & { max_links?: number }) => request('/extract', body),
    map: (body: UrlTarget & { limit?: number }) => request('/map', body),
    providers: () => request<GatewayProvidersResult>('/providers'),
    quotas: () => request<{ providers: GatewayQuota[] }>('/quotas'),
    usage: () => request<{ consumer: string; usage: unknown }>('/usage'),
    health: () => request('/health'),
    openapi: () => request('/openapi.json'),
  };
}
