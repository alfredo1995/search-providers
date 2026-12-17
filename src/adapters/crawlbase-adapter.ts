import type { SearchQuery, SearchResult, ProviderConfig } from '@/types';
import { SearchApiAdapter, type SearchApiPayload } from './search-api-adapter';

interface CrawlbaseResult {
  title?: string;
  description?: string;
  url?: string;
  link?: string;
}

interface CrawlbaseResponse {
  results?: CrawlbaseResult[];
  total?: number;
  [key: string]: unknown;
}

export class CrawlbaseSearchProvider extends SearchApiAdapter {
  readonly displayName = 'Crawlbase';

  constructor() {
    super('crawlbase', 'https://api.crawlbase.com');
  }

  protected override async executeSearch(query: SearchQuery, config: ProviderConfig): Promise<SearchApiPayload> {
    const googleUrl = this.buildGoogleUrl(query.query, query.options);
    const data = await this.makeRequest<CrawlbaseResponse>('get', '/', undefined, {
      token: config.apiKey ?? '',
      url: googleUrl,
      format: 'json',
      delay: 'scraping',
    });
    return { rawResults: data.results ?? [], totalResults: data.total };
  }

  private buildGoogleUrl(q: string, options: SearchQuery['options']): string {
    const params = new URLSearchParams({
      q,
      num: String(Math.min(options?.maxResults || 10, 100)),
      hl: options?.language || 'en',
      gl: (options?.region || 'us').toUpperCase(),
    });
    return `https://www.google.com/search?${params.toString()}`;
  }

  override normalizeResults(rawResults: unknown[]): SearchResult[] {
    return (rawResults as CrawlbaseResult[])
      .filter(item => item.title && (item.url || item.link))
      .map(item => ({
        id: this.generateId(),
        title: item.title!,
        url: item.url || item.link!,
        snippet: item.description || '',
        source: 'web',
        provider: this.providerName,
      }));
  }
}