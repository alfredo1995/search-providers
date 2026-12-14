import { z } from 'zod';
import type { ProviderConfig, SearchQuery } from '@/types';
import { SearchApiAdapter } from './search-api-adapter';

const organic = z.object({
  title: z.string().min(1),
  url: z.string().url(),
  description: z.string().nullish(),
});
const page = z.object({
  organic_results: z.array(z.unknown()).default([]),
}).passthrough();
const response = z.object({
  results: z.array(z.object({ content: z.unknown().optional() }).passthrough()).default([]),
});

export class OxylabsProvider extends SearchApiAdapter {
  constructor() { super('oxylabs', 'https://realtime.oxylabs.io'); }

  protected override async executeSearch({ query, options }: SearchQuery, config: ProviderConfig) {
    if (!config.apiKey) throw new Error('Credencial Oxylabs ausente');
    const data = response.parse(await this.makeRequest('post', '/v1/queries', {
      source: 'google_search',
      query,
      parse: true,
      limit: Math.min(options?.maxResults ?? 10, 20),
    }, undefined, { Authorization: `Bearer ${config.apiKey}` }));
    const raw = data.results.flatMap(result => {
      const parsed = page.safeParse(result.content ?? {});
      return parsed.success ? parsed.data.organic_results : [];
    });
    return { rawResults: raw };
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
