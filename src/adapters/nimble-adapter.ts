import type { SearchQuery, SearchResult, ProviderConfig } from '@/types';
import { SearchApiAdapter, type SearchApiPayload } from './search-api-adapter';

interface NimbleResult {
  title?: string;
  url?: string;
  link?: string;
  snippet?: string;
  description?: string;
  position?: number;
}

interface NimbleResponse {
  results?: NimbleResult[];
  data?: { results?: NimbleResult[] };
  [key: string]: unknown;
}

export class NimbleSearchProvider extends SearchApiAdapter {
  readonly displayName = 'Nimble';

  constructor() {
    super('nimble', 'https://api.nimbleway.com');
  }

  protected override async executeSearch(query: SearchQuery, config: ProviderConfig): Promise<SearchApiPayload> {
    const data = await this.makeRequest<NimbleResponse>('post', '/v1/search', {
      query: query.query,
      search_depth: 'lite',
      page: 1,
      num: Math.min(query.options?.maxResults || 10, 100),
    }, undefined, { Authorization: `Bearer ${config.apiKey ?? ''}` });
    return { rawResults: data.results ?? data.data?.results ?? [] };
  }

  override normalizeResults(rawResults: unknown[]): SearchResult[] {
    return (rawResults as NimbleResult[])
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