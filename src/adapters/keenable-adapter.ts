import { z } from 'zod';
import type { ProviderConfig, SearchQuery } from '@/types';
import { SearchApiAdapter } from './search-api-adapter';

const hit = z.object({
  title: z.string().min(1),
  url: z.string().url(),
  description: z.string().nullish(),
  snippet: z.string().nullish(),
  published_at: z.string().nullish(),
});
const response = z.object({ results: z.array(z.unknown()) });

export class KeenableProvider extends SearchApiAdapter {
  constructor() { super('keenable', 'https://api.keenable.ai'); }

  protected override async executeSearch({ query, options }: SearchQuery, config: ProviderConfig) {
    if (!config.apiKey) throw new Error('Credencial Keenable ausente');
    const recency = options?.recencyDays;
    const data = response.parse(await this.makeRequest('post', '/v1/search', {
      query,
      max_results: Math.min(options?.maxResults ?? 10, 20),
      site: options?.includeDomains?.join(','),
      exclude_domains: options?.excludeDomains?.join(','),
      published_after: recency ? new Date(Date.now() - recency * 86400000).toISOString() : undefined,
    }, undefined, { 'X-API-Key': config.apiKey }));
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
        snippet: row.snippet ?? row.description ?? '',
        source: 'web' as const,
        provider: this.providerName,
        ...(row.published_at ? { publishedAt: new Date(row.published_at) } : {}),
      }];
    });
  }
}
