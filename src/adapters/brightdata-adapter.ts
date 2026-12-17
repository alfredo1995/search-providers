import type { SearchQuery, SearchResult, ProviderConfig } from '@/types';
import { SearchApiAdapter, type SearchApiPayload } from './search-api-adapter';

interface BrightDataResult {
  title?: string;
  link?: string;
  url?: string;
  snippet?: string;
  description?: string;
  position?: number;
}

interface BrightDataResponse {
  organic?: BrightDataResult[];
  results?: BrightDataResult[];
  parsed?: { organic?: BrightDataResult[]; results?: BrightDataResult[] };
}

export class BrightDataSearchProvider extends SearchApiAdapter {
  readonly displayName = 'Bright Data';

  constructor() {
    super('brightdata', 'https://api.brightdata.com');
  }

  protected override async executeSearch(query: SearchQuery, config: ProviderConfig): Promise<SearchApiPayload> {
    const googleUrl = this.buildGoogleUrl(query.query, query.options);
    const data = await this.makeRequest<BrightDataResponse>('post', '/v1/serp', {
      json: JSON.stringify({ url: googleUrl, format: 'json' }),
    }, undefined, { Authorization: `Bearer ${config.apiKey ?? ''}` });
    const raw = data.parsed?.organic ?? data.parsed?.results ?? data.organic ?? data.results ?? [];
    return { rawResults: raw };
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
    return (rawResults as BrightDataResult[])
      .filter(item => item.title && (item.link || item.url))
      .map(item => ({
        id: this.generateId(),
        title: item.title!,
        url: item.link || item.url!,
        snippet: item.snippet || item.description || '',
        source: 'web',
        provider: this.providerName,
        score: item.position ? 1 / item.position : undefined,
        metadata: { position: item.position },
      }));
  }
}