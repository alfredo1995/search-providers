import type { SearchQuery, SearchResult, ProviderConfig } from '@/types';
import { SearchApiAdapter, type SearchApiPayload } from './search-api-adapter';

interface ScrapflyResult {
  title?: string;
  url?: string;
  link?: string;
  snippet?: string;
  description?: string;
  position?: number;
}

interface ScrapflyResponse {
  result?: {
    scraping?: { items?: ScrapflyResult[] };
    results?: ScrapflyResult[];
    organic?: ScrapflyResult[];
  };
  results?: ScrapflyResult[];
  organic?: ScrapflyResult[];
  [key: string]: unknown;
}

export class ScrapflySearchProvider extends SearchApiAdapter {
  readonly displayName = 'Scrapfly';

  constructor() {
    super('scrapfly', 'https://api.scrapfly.io');
  }

  protected override async executeSearch(query: SearchQuery, config: ProviderConfig): Promise<SearchApiPayload> {
    const googleUrl = this.buildGoogleUrl(query.query, query.options);
    const data = await this.makeRequest<ScrapflyResponse>('post', '/scrape', {
      url: googleUrl,
      escape: true,
      country: (query.options?.region || 'us').toLowerCase(),
    }, { key: config.apiKey ?? '' });
    const payload = (data.result ?? data) as { scraping?: { items?: ScrapflyResult[] }; results?: ScrapflyResult[]; organic?: ScrapflyResult[] };
    const rawResults = payload.scraping?.items ?? payload.results ?? payload.organic ?? data.results ?? data.organic ?? [];
    return { rawResults };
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
    return (rawResults as ScrapflyResult[])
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