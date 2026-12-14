import { z } from 'zod';
import type { ProviderConfig, SearchQuery } from '@/types';
import { SearchApiAdapter } from './search-api-adapter';

const hit = z.object({
  title: z.string().min(1),
  url: z.string().url(),
  content: z.string().nullish(),
});
const response = z.object({ results: z.array(z.unknown()) });

export class ValyuProvider extends SearchApiAdapter {
  constructor() { super('valyu', 'https://api.valyu.ai'); }

  protected override async executeSearch({ query, options }: SearchQuery, config: ProviderConfig) {
    if (!config.apiKey) throw new Error('Credencial Valyu ausente');
    const data = response.parse(await this.makeRequest('post', '/v1/search', {
      query,
      search_type: 'web',
      max_num_results: Math.min(options?.maxResults ?? 10, 20),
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
        snippet: (row.content ?? '').replace(/\s+/g, ' ').slice(0, 500),
        source: 'web' as const,
        provider: this.providerName,
      }];
    });
  }
}
