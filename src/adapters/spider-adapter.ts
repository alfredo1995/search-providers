import { z } from 'zod';
import type { ProviderConfig, SearchQuery } from '@/types';
import { SearchApiAdapter } from './search-api-adapter';

const item = z.object({
  title: z.string().min(1),
  url: z.string().url(),
  description: z.string().nullish(),
});
const response = z.object({ content: z.array(z.unknown()) });

export class SpiderProvider extends SearchApiAdapter {
  constructor() { super('spider', 'https://api.spider.cloud'); }

  protected override async executeSearch({ query, options }: SearchQuery, config: ProviderConfig) {
    if (!config.apiKey) throw new Error('Credencial Spider ausente');
    const data = response.parse(await this.makeRequest('post', '/search', {
      search: query,
      limit: Math.min(options?.maxResults ?? 10, 20),
      fetch_page_content: false,
      language: options?.language,
      country: options?.region?.split('-').at(-1)?.toUpperCase(),
      respect_robots: true,
    }, undefined, { Authorization: `Bearer ${config.apiKey}` }));
    return { rawResults: data.content };
  }

  override normalizeResults(items: unknown[]) {
    return items.flatMap(entry => {
      const parsed = item.safeParse(entry);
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
