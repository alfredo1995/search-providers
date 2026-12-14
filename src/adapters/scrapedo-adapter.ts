import { z } from 'zod';
import type { ProviderConfig, SearchQuery } from '@/types';
import { SearchApiAdapter } from './search-api-adapter';

const organic = z.object({
  title: z.string().min(1),
  link: z.string().url(),
  snippet: z.string().nullish(),
  displayed_link: z.string().nullish(),
});
const response = z.object({ organic_results: z.array(z.unknown()).default([]) });

export class ScrapeDoProvider extends SearchApiAdapter {
  constructor() { super('scrapedo', 'https://api.scrape.do'); }

  protected override async executeSearch({ query, options }: SearchQuery, config: ProviderConfig) {
    if (!config.apiKey) throw new Error('Credencial Scrape.do ausente');
    void options;
    const data = response.parse(await this.makeRequest('get', '/plugin/google/search', undefined, {
      token: config.apiKey,
      q: query,
    }));
    return { rawResults: data.organic_results };
  }

  override normalizeResults(items: unknown[]) {
    return items.flatMap(item => {
      const parsed = organic.safeParse(item);
      if (!parsed.success) return [];
      const row = parsed.data;
      if (row.link.includes('google.com/goto') || row.link.includes('google.com/url')) return [];
      return [{
        id: this.generateId(),
        title: row.title,
        url: row.link,
        snippet: row.snippet ?? '',
        source: 'web' as const,
        provider: this.providerName,
        ...(row.displayed_link ? { metadata: { displayedLink: row.displayed_link } } : {}),
      }];
    });
  }
}
