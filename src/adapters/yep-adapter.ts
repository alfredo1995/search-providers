import { z } from 'zod';
import type { ProviderConfig, SearchQuery } from '@/types';
import { SearchApiAdapter } from './search-api-adapter';

const hit = z.object({
  rank: z.number().optional(),
  fields: z.object({
    url: z.string().url(),
    title: z.string().min(1),
    description: z.string().nullish(),
    language: z.string().nullish(),
    highlights: z.array(z.string()).nullish(),
  }),
});
const response = z.object({ results: z.array(z.unknown()) });

export class YepProvider extends SearchApiAdapter {
  constructor() { super('yep', 'https://platform.yep.com'); }

  protected override async executeSearch({ query, options }: SearchQuery, config: ProviderConfig) {
    if (!config.apiKey) throw new Error('Credencial Yep ausente');
    const data = response.parse(await this.makeRequest('post', '/api/v1/search', {
      query,
      limit: Math.min(options?.maxResults ?? 10, 50),
      lang: options?.language?.split('-')[0],
    }, undefined, { Authorization: `Bearer ${config.apiKey}` }));
    return { rawResults: data.results };
  }

  override normalizeResults(items: unknown[]) {
    return items.flatMap(item => {
      const parsed = hit.safeParse(item);
      if (!parsed.success) return [];
      const { fields } = parsed.data;
      const snippet = fields.description
        ?? fields.highlights?.join(' ')
        ?? '';
      return [{
        id: this.generateId(),
        title: fields.title,
        url: fields.url,
        snippet: snippet.slice(0, 500),
        source: 'web' as const,
        provider: this.providerName,
        ...(fields.language ? { metadata: { language: fields.language } } : {}),
      }];
    });
  }
}
