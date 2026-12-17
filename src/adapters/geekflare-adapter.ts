import type { SearchQuery, SearchResult, ProviderConfig } from '@/types';
import { SearchApiAdapter, type SearchApiPayload } from './search-api-adapter';

interface GeekflareResult {
  title?: string;
  url?: string;
  link?: string;
  snippet?: string;
  description?: string;
  position?: number;
}

interface GeekflareResponse {
  results?: GeekflareResult[];
  data?: { results?: GeekflareResult[] };
  organic?: GeekflareResult[];
  [key: string]: unknown;
}

export class GeekflareSearchProvider extends SearchApiAdapter {
  readonly displayName = 'Geekflare';

  constructor() {
    super('geekflare', 'https://api.geekflare.com');
  }

  protected override async executeSearch(query: SearchQuery, config: ProviderConfig): Promise<SearchApiPayload> {
    const data = await this.makeRequest<GeekflareResponse>('post', '/v1/search', {
      query: query.query,
      num: Math.min(query.options?.maxResults || 10, 100),
    }, undefined, { Authorization: `Bearer ${config.apiKey ?? ''}` });
    return { rawResults: data.results ?? data.data?.results ?? data.organic ?? [] };
  }

  override normalizeResults(rawResults: unknown[]): SearchResult[] {
    return (rawResults as GeekflareResult[])
      .filter(item => item.title && (item.url || item.link))
      .map(item => ({
        id: this.generateId(),
        title: item.title!,
        url: item.url || item.link!,
        snippet: item.snippet || item.description || '',
        source: 'web',
        provider: this.providerName,
        score: item.position ? 1 / item.position : undefined,
        metadata: { position: item.position },
      }));
  }
}