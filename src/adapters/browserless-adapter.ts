import type { SearchQuery, SearchResult, ProviderConfig } from '@/types';
import { SearchApiAdapter, type SearchApiPayload } from './search-api-adapter';

interface BrowserlessResult {
  title?: string;
  url?: string;
  link?: string;
  snippet?: string;
  description?: string;
  position?: number;
}

interface BrowserlessResponse {
  results?: BrowserlessResult[];
  data?: { results?: BrowserlessResult[] };
  organic?: BrowserlessResult[];
  [key: string]: unknown;
}

export class BrowserlessSearchProvider extends SearchApiAdapter {
  readonly displayName = 'Browserless';

  constructor() {
    super('browserless', 'https://chrome.browserless.io');
  }

  protected override async executeSearch(query: SearchQuery, config: ProviderConfig): Promise<SearchApiPayload> {
    const data = await this.makeRequest<BrowserlessResponse>('post', '/search', {
      query: query.query,
      limit: Math.min(query.options?.maxResults || 10, 100),
    }, undefined, { Authorization: `Bearer ${config.apiKey ?? ''}` });
    return { rawResults: data.results ?? data.data?.results ?? data.organic ?? [] };
  }

  override normalizeResults(rawResults: unknown[]): SearchResult[] {
    return (rawResults as BrowserlessResult[])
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