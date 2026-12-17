import * as cheerio from 'cheerio';
import type { SearchQuery, SearchResult, ProviderConfig } from '@/types';
import { SearchApiAdapter, type SearchApiPayload } from './search-api-adapter';

interface ScrapingAntResult {
  title?: string;
  link?: string;
  url?: string;
  snippet?: string;
  description?: string;
  position?: number;
}

export class ScrapingAntSearchProvider extends SearchApiAdapter {
  readonly displayName = 'ScrapingAnt';

  constructor() {
    super('scrapingant', 'https://api.scrapingant.com');
  }

  protected override async executeSearch(query: SearchQuery, config: ProviderConfig): Promise<SearchApiPayload> {
    const googleUrl = this.buildGoogleUrl(query.query, query.options);
    const data = await this.makeRequest<string | { results?: ScrapingAntResult[]; html?: string }>('get', '/v2/general', undefined, {
      url: googleUrl,
      browser: 'false',
      country: (query.options?.region || 'us').toLowerCase(),
      timeout: 30,
    }, { 'X-API-Key': config.apiKey ?? '', 'X-Return-Format': 'html' });
    if (typeof data === 'string') return { rawResults: this.parseHtml(data) };
    const raw = data.results ?? [];
    return { rawResults: raw.length ? raw : this.parseHtml(data.html ?? '') };
  }

  private buildGoogleUrl(q: string, options: SearchQuery['options']): string {
    const params = new URLSearchParams({
      q,
      num: String(Math.min(options?.maxResults || 10, 100)),
      hl: options?.language || 'en',
      gl: (options?.region || 'us').toUpperCase(),
    });
    return `https://www.google.com/search?${params.toString()}`;
  }

  private parseHtml(html: string): ScrapingAntResult[] {
    const $ = cheerio.load(html);
    const selectors = ['div.g', 'div.MjjYud', 'div[data-hveid]', 'article'];
    const items: ScrapingAntResult[] = [];
    $(selectors.join(',')).each((_, element) => {
      const link = $('a[href]', element).first().attr('href');
      const title = $('h3', element).first().text().trim();
      if (!link || !title) return;
      items.push({
        title,
        link: link.startsWith('/') ? `https://www.google.com${link}` : link,
        snippet: $('div.VwiC3b, div.IsZvec, span.aCOpRe', element).first().text().trim(),
      });
    });
    return items;
  }

  override normalizeResults(rawResults: unknown[]): SearchResult[] {
    return (rawResults as ScrapingAntResult[])
      .filter(item => item.title && (item.link || item.url))
      .map(item => ({
        id: this.generateId(),
        title: item.title!,
        url: item.link || item.url!,
        snippet: item.snippet || item.description || '',
        source: 'web',
        provider: this.providerName,
        metadata: { position: item.position },
      }));
  }
}