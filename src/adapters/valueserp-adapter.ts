import { z } from 'zod';
import type { ProviderConfig, SearchQuery } from '@/types';
import { SearchApiAdapter } from './search-api-adapter';

const organic = z.object({
  title: z.string().min(1),
  link: z.string().url(),
  snippet: z.string().nullish(),
  domain: z.string().nullish(),
});
const response = z.object({ organic_results: z.array(z.unknown()).default([]) });

export class ValueSerpProvider extends SearchApiAdapter {
  constructor() { super('valueserp', 'https://api.valueserp.com'); }

  protected override async executeSearch({ query, options }: SearchQuery, config: ProviderConfig) {
    if (!config.apiKey) throw new Error('Credencial ValueSERP ausente');
    const data = response.parse(await this.makeRequest('get', '/search', undefined, {
      api_key: config.apiKey,
      q: query,
      num: Math.min(options?.maxResults ?? 10, 20),
      gl: options?.region?.split('-').at(-1)?.toLowerCase(),
      hl: options?.language?.split('-')[0],
    }));
    return { rawResults: data.organic_results };
  }

  override normalizeResults(items: unknown[]) {
    return items.flatMap(item => {
      const parsed = organic.safeParse(item);
      if (!parsed.success) return [];
      const row = parsed.data;
      if (row.link.includes('google.com/goto')) return [];
      return [{
        id: this.generateId(),
        title: row.title,
        url: row.link,
        snippet: row.snippet ?? '',
        source: 'web' as const,
        provider: this.providerName,
        ...(row.domain ? { metadata: { domain: row.domain } } : {}),
      }];
    });
  }
}
