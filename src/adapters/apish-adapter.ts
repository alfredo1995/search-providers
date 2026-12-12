import { z } from 'zod';
import type { ProviderConfig, SearchQuery } from '@/types';
import { SearchApiAdapter } from './search-api-adapter';

const balance = z.object({
  free_credits: z.number().int().nonnegative(),
  free_resets_at: z.string().optional(),
  payg_credits: z.literal(0),
  plan_credits: z.literal(0),
  plan: z.null(),
  auto_topup: z.null(),
  unlimited: z.literal(false),
});
const result = z.object({ title: z.string().min(1), url: z.string().url().nullish(),
  url_guess: z.string().url().nullish(), snippet: z.string().nullish(), google_link: z.string().url().nullish() });
const response = z.object({ results: z.array(z.unknown()), credits_used: z.number().nonnegative().optional() });

export class ApishProvider extends SearchApiAdapter {
  override readonly freeTierLimits = { monthly: 333, daily: 10 };

  constructor() { super('apish', 'https://api.api.sh'); }

  protected override async executeSearch({ query, options }: SearchQuery, config: ProviderConfig) {
    if (!config.apiKey) throw new Error('Credencial API.SH ausente');
    let freeCredits: number | undefined;
    if (config.verifyFreeAccount) {
      const data = await this.callMcpTool('https://mcp.api.sh/mcp', 'get_balance', {}, { Authorization: 'Bearer ' + config.apiKey });
      const account = balance.safeParse(data.structured ?? JSON.parse(data.content || 'null'));
      if (!account.success) throw new Error('A modalidade gratuita ou o bloqueio de recarga da API.SH não foi confirmado');
      if (account.data.free_credits < 3) throw new Error('Quota exceeded (402)');
      freeCredits = account.data.free_credits;
    }
    const recency = options?.recencyDays;
    const data = response.parse(await this.makeRequest('get', '/google/v1/search', undefined, {
      q: query, limit: Math.min(options?.maxResults ?? 10, 10), raw: 0, fast: true,
      country: options?.region?.split('-').at(-1)?.toLowerCase(), language: options?.language,
      safe: options?.safeSearch === false ? 'off' : 'on',
      time: recency ? recency <= 1 ? 'day' : recency <= 7 ? 'week' : recency <= 30 ? 'month' : 'year' : undefined,
      site: options?.includeDomains?.join(','), exclude_sites: options?.excludeDomains?.join(','),
    }, { 'x-api-key': config.apiKey }));
    return {
      rawResults: data.results,
      usage: data.credits_used === undefined ? undefined : { credits: data.credits_used, freeCreditsBefore: freeCredits },
    };
  }

  override normalizeResults(items: unknown[]) {
    return items.flatMap(item => {
      const parsed = result.safeParse(item);
      if (!parsed.success) return [];
      const row = parsed.data;
      const guessed = Boolean(row.url_guess && (!row.url || row.url === row.google_link));
      const url = guessed ? row.url_guess : row.url;
      if (!url) return [];
      return [{ id: this.generateId(), title: row.title, url, snippet: row.snippet ?? '', source: 'web',
        provider: this.providerName, metadata: { unverifiedUrl: guessed } }];
    });
  }
}
