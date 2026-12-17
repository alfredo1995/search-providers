import type { SearchQuery, SearchResult, ProviderConfig } from '@/types';
import { SearchApiAdapter, type SearchApiPayload } from './search-api-adapter';

interface SearXngResult {
  title?: string;
  url?: string;
  content?: string;
  description?: string;
  score?: number;
}

interface SearXngResponse {
  results?: SearXngResult[];
  [key: string]: unknown;
}

export class SearXngSearchProvider extends SearchApiAdapter {
  readonly displayName = 'SearXNG';

  constructor() {
    super('searxng', 'https://searx.example.org');
  }

  protected override async executeSearch(query: SearchQuery, config: ProviderConfig): Promise<SearchApiPayload> {
    const baseUrl = config.baseUrl;
    if (!baseUrl) throw new Error('Informe a URL da instância SearXNG');
    const params: Record<string, string> = {
      q: query.query,
      format: 'json',
      language: query.options?.language || 'en',
      safesearch: query.options?.safeSearch === false ? '0' : '1',
      count: String(Math.min(query.options?.maxResults || 10, 100)),
    };
    if (query.options?.region) params.engines = '';
    const data = await this.makeRequest<SearXngResponse>('get', '/search', undefined, params);
    return { rawResults: data.results ?? [] };
  }

  override normalizeResults(rawResults: unknown[]): SearchResult[] {
    return (rawResults as SearXngResult[])
      .filter(item => item.title && item.url)
      .map(item => ({
        id: this.generateId(),
        title: item.title!,
        url: item.url!,
        snippet: item.content || item.description || '',
        source: 'web',
        provider: this.providerName,
        score: item.score ? Math.max(0, Math.min(1, item.score)) : undefined,
      }));
  }
}