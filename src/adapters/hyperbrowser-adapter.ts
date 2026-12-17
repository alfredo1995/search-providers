import type { SearchQuery, SearchResult, ProviderConfig } from '@/types';
import { SearchApiAdapter, type SearchApiPayload } from './search-api-adapter';

interface HyperbrowserResult {
  title?: string;
  url?: string;
  link?: string;
  snippet?: string;
  description?: string;
  position?: number;
}

interface HyperbrowserResponse {
  results?: HyperbrowserResult[];
  data?: { results?: HyperbrowserResult[] };
  organic?: HyperbrowserResult[];
  [key: string]: unknown;
}

export class HyperbrowserSearchProvider extends SearchApiAdapter {
  readonly displayName = 'Hyperbrowser';

  constructor() {
    super('hyperbrowser', 'https://api.hyperbrowser.ai');
  }

  protected override async executeSearch(query: SearchQuery, config: ProviderConfig): Promise<SearchApiPayload> {
    const data = await this.makeRequest<HyperbrowserResponse>('post', '/v1/search', {
      query: query.query,
      limit: Math.min(query.options?.maxResults || 10, 100),
    }, undefined, { 'x-api-key': config.apiKey ?? '' });
    return { rawResults: data.results ?? data.data?.results ?? data.organic ?? [] };
  }

  override normalizeResults(rawResults: unknown[]): SearchResult[] {
    return (rawResults as HyperbrowserResult[])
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