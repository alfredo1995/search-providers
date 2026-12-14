import { z } from 'zod';
import type { ProviderConfig, SearchQuery } from '@/types';
import { SearchApiAdapter } from './search-api-adapter';

const hit = z.object({
  title: z.string().min(1),
  url: z.string().url(),
  snippet: z.string().nullish(),
  displayUrl: z.string().nullish(),
});
const response = z.object({ results: z.array(z.unknown()) });

export class StringProvider extends SearchApiAdapter {
  constructor() { super('string', 'https://request.usestring.ai'); }

  protected override async executeSearch({ query, options }: SearchQuery, config: ProviderConfig) {
    if (!config.apiKey) throw new Error('Credencial String ausente');
    const data = response.parse(await this.makeRequest('post', '/v1/search', {
      query,
      engine: 'google',
      country: options?.region?.split('-').at(-1)?.toUpperCase(),
      language: options?.language,
    }, undefined, { Authorization: `Bearer ${config.apiKey}` }));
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
        metadata: row.displayUrl ? { displayUrl: row.displayUrl } : undefined,
      }];
    });
  }
}
