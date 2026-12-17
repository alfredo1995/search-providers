import type { SearchQuery, SearchResult, ProviderConfig } from '@/types';
import { SearchApiAdapter, type SearchApiPayload } from './search-api-adapter';

interface SerpApiResult {
  title?: string;
  link?: string;
  snippet?: string;
  position?: number;
  date?: string;
}

interface SerpApiResponse {
  organic_results?: SerpApiResult[];
  organic_results_state?: string;
  [key: string]: unknown;
}

export class SerpApiSearchProvider extends SearchApiAdapter {
  readonly displayName = 'SerpApi';

  constructor() {
    super('serpapi', 'https://api.serpapi.com');
  }

  protected override async executeSearch(query: SearchQuery, config: ProviderConfig): Promise<SearchApiPayload> {
    const data = await this.makeRequest<SerpApiResponse>('get', '/search', undefined, {
      engine: 'google',
      q: query.query,
      num: Math.min(query.options?.maxResults || 10, 100),
      hl: query.options?.language || 'en',
      gl: (query.options?.region || 'us').toLowerCase(),
      api_key: config.apiKey ?? '',
    });
    return { rawResults: data.organic_results ?? [] };
  }

  override normalizeResults(rawResults: unknown[]): SearchResult[] {
    return (rawResults as SerpApiResult[])
      .filter(item => item.title && item.link)
      .map(item => ({
        id: this.generateId(),
        title: item.title!,
        url: item.link!,
        snippet: item.snippet || '',
        source: 'web',
        provider: this.providerName,
        score: item.position ? 1 / item.position : undefined,
        publishedAt: item.date ? new Date(item.date) : undefined,
        metadata: { position: item.position },
      }));
  }
}