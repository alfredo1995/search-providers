import type { SearchQuery, SearchResult, ProviderConfig } from '@/types';
import { SearchApiAdapter, type SearchApiPayload } from './search-api-adapter';

interface DiffbotResult {
  title?: string;
  url?: string;
  link?: string;
  description?: string;
  text?: string;
  position?: number;
}

interface DiffbotResponse {
  objects?: DiffbotResult[];
  results?: DiffbotResult[];
  [key: string]: unknown;
}

export class DiffbotSearchProvider extends SearchApiAdapter {
  readonly displayName = 'Diffbot';

  constructor() {
    super('diffbot', 'https://api.diffbot.com');
  }

  protected override async executeSearch(query: SearchQuery, config: ProviderConfig): Promise<SearchApiPayload> {
    const data = await this.makeRequest<DiffbotResponse>('get', '/v3/search', undefined, {
      q: query.query,
      page: '1',
      device: 'desktop',
      token: config.apiKey ?? '',
    });
    return { rawResults: data.objects ?? data.results ?? [] };
  }

  override normalizeResults(rawResults: unknown[]): SearchResult[] {
    return (rawResults as DiffbotResult[])
      .filter(item => item.title && (item.url || item.link))
      .map(item => ({
        id: this.generateId(),
        title: item.title!,
        url: item.url || item.link!,
        snippet: item.description || item.text || '',
        source: 'web',
        provider: this.providerName,
        metadata: { position: item.position },
      }));
  }
}