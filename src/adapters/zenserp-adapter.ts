import { z } from 'zod';
import type { ProviderConfig, SearchQuery } from '@/types';
import { SearchApiAdapter } from './search-api-adapter';

const organic = z.object({
  title: z.string().min(1),
  url: z.string().url(),
  description: z.string().nullish(),
});
const response = z.object({ organic: z.array(z.unknown()).default([]) });

export class ZenserpProvider extends SearchApiAdapter {
  constructor() { super('zenserp', 'https://app.zenserp.com'); }

  protected override async executeSearch({ query, options }: SearchQuery, config: ProviderConfig) {
    if (!config.apiKey) throw new Error('Credencial Zenserp ausente');
    const data = response.parse(await this.makeRequest('get', '/api/v2/search', undefined, {
      apikey: config.apiKey,
      q: query,
      num: Math.min(options?.maxResults ?? 10, 20),
    }));
    return { rawResults: data.organic };
  }

  override normalizeResults(items: unknown[]) {
    return items.flatMap(item => {
      const parsed = organic.safeParse(item);
      if (!parsed.success) return [];
      const row = parsed.data;
      return [{
        id: this.generateId(),
        title: row.title,
        url: row.url,
        snippet: row.description ?? '',
        source: 'web' as const,
        provider: this.providerName,
      }];
    });
  }
}
