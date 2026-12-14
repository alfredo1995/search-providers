import { z } from 'zod';
import type { ProviderConfig, SearchQuery } from '@/types';
import { SearchApiAdapter } from './search-api-adapter';

const hit = z.object({
  title: z.string().min(1),
  url: z.string().url(),
  snippet: z.string().nullish(),
  site_name: z.string().nullish(),
  date: z.string().nullish(),
});
const response = z.object({ results: z.array(z.unknown()) });

export class TinyfishProvider extends SearchApiAdapter {
  constructor() { super('tinyfish', 'https://api.search.tinyfish.ai'); }

  protected override async executeSearch({ query, options }: SearchQuery, config: ProviderConfig) {
    if (!config.apiKey) throw new Error('Credencial TinyFish ausente');
    const recency = options?.recencyDays;
    const data = response.parse(await this.makeRequest('get', '/', undefined, {
      query,
      max_results: Math.min(options?.maxResults ?? 10, 20),
      location: options?.region?.split('-').at(-1)?.toUpperCase(),
      language: options?.language?.split('-')[0],
      include_domains: options?.includeDomains?.join(','),
      exclude_domains: options?.excludeDomains?.join(','),
      after_date: recency ? new Date(Date.now() - recency * 86400000).toISOString().slice(0, 10) : undefined,
    }, { 'X-API-Key': config.apiKey }));
    return { rawResults: data.results };
  }

  override normalizeResults(items: unknown[]) {
    return items.flatMap(item => {
      const parsed = hit.safeParse(item);
      if (!parsed.success) return [];
      const row = parsed.data;
      return [{
        id: this.generateId(),
        title: row.title,
        url: row.url,
        snippet: row.snippet ?? '',
        source: 'web' as const,
        provider: this.providerName,
        ...(row.date ? { publishedAt: new Date(row.date) } : {}),
        ...(row.site_name ? { metadata: { siteName: row.site_name } } : {}),
      }];
    });
  }
}
