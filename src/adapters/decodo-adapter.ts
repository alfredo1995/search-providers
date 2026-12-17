import type { SearchQuery, SearchResult, ProviderConfig } from '@/types';
import { SearchApiAdapter, type SearchApiPayload } from './search-api-adapter';

interface DecodoResult {
  title?: string;
  url?: string;
  link?: string;
  snippet?: string;
  description?: string;
  position?: number;
}

interface DecodoResponse {
  organic?: DecodoResult[];
  results?: DecodoResult[];
  [key: string]: unknown;
}

export class DecodoSearchProvider extends SearchApiAdapter {
  readonly displayName = 'Decodo';

  constructor() {
    super('decodo', 'https://api.decodo.com');
  }

  protected override async executeSearch(query: SearchQuery, config: ProviderConfig): Promise<SearchApiPayload> {
    const payload: Record<string, unknown> = {
      query: query.query,
      count: Math.min(query.options?.maxResults || 10, 100),
    };
    if (query.options?.language) payload.language = query.options.language;
    if (query.options?.region) payload.region = query.options.region.toLowerCase();
    const data = await this.makeRequest<DecodoResponse>('post', '/search', payload, undefined, {
      Authorization: `Bearer ${config.apiKey ?? ''}`,
    });
    return { rawResults: data.organic ?? data.results ?? [] };
  }

  override normalizeResults(rawResults: unknown[]): SearchResult[] {
    return (rawResults as DecodoResult[])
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