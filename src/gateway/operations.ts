import { createHash } from 'node:crypto';
import * as cheerio from 'cheerio';
import { z } from 'zod';
import type { StorageBackend } from '@/storage';
import { fetchPublicText, publicUrl } from '@/utils/public-fetch';
import { errorMessage } from '@/core/operations';

export const scrapeInputSchema = z.object({
  url: z.string().url().max(2000),
  includeLinks: z.boolean().default(true),
  includeMetadata: z.boolean().default(true),
  maxTextChars: z.coerce.number().int().min(100).max(100000).default(20000),
  respectRobotsTxt: z.boolean().default(true),
  timeoutMs: z.coerce.number().int().min(1000).max(20000).default(12000),
  bypassCache: z.boolean().default(false),
}).strict();

export const mapInputSchema = z.object({
  url: z.string().url().max(2000),
  maxUrls: z.coerce.number().int().min(1).max(200).default(50),
  includeSitemap: z.boolean().default(true),
  includePageLinks: z.boolean().default(true),
  sameOriginOnly: z.boolean().default(true),
  respectRobotsTxt: z.boolean().default(true),
  timeoutMs: z.coerce.number().int().min(1000).max(20000).default(12000),
  bypassCache: z.boolean().default(false),
}).strict();

export const crawlInputSchema = z.object({
  url: z.string().url().max(2000),
  maxDepth: z.coerce.number().int().min(0).max(3).default(1),
  maxPages: z.coerce.number().int().min(1).max(25).default(5),
  maxDurationMs: z.coerce.number().int().min(2000).max(30000).default(20000),
  maxTextCharsPerPage: z.coerce.number().int().min(100).max(30000).default(8000),
  sameOriginOnly: z.boolean().default(true),
  respectRobotsTxt: z.boolean().default(true),
  timeoutMs: z.coerce.number().int().min(1000).max(15000).default(10000),
  bypassCache: z.boolean().default(false),
}).strict();

export const extractInputSchema = z.object({
  url: z.string().url().max(2000).optional(),
  html: z.string().max(500000).optional(),
  selectors: z.record(z.string().min(1).max(300)).refine(obj => Object.keys(obj).length <= 30, 'Máximo de 30 seletores').optional(),
  includeJsonLd: z.boolean().default(true),
  includeMeta: z.boolean().default(true),
  respectRobotsTxt: z.boolean().default(true),
  timeoutMs: z.coerce.number().int().min(1000).max(20000).default(12000),
  bypassCache: z.boolean().default(false),
}).strict().refine(value => Boolean(value.url || value.html), {
  message: 'Informe url ou html para extração',
});

export interface ScrapeResult {
  operation: 'scrape';
  url: string;
  finalUrl: string;
  title: string;
  description: string;
  language?: string;
  canonical?: string;
  headings: Array<{ level: number; text: string }>;
  text: string;
  markdown: string;
  links?: string[];
  metadata?: {
    openGraph: Record<string, string>;
    meta: Record<string, string>;
    jsonLdCount: number;
  };
  fetchedAt: string;
  tookMs: number;
  fromCache: boolean;
  provider: 'free-http';
  costPolicy: 'free-only';
}

export interface MapResult {
  operation: 'map';
  url: string;
  origin: string;
  totalUrls: number;
  urls: Array<{ url: string; source: 'seed' | 'sitemap' | 'link' }>;
  sitemapsChecked: string[];
  fetchedAt: string;
  tookMs: number;
  fromCache: boolean;
  provider: 'free-http';
  costPolicy: 'free-only';
}

export interface CrawlResult {
  operation: 'crawl';
  startUrl: string;
  origin: string;
  pagesCrawled: number;
  pagesSkipped: number;
  pages: Array<{
    url: string;
    depth: number;
    title: string;
    description: string;
    text: string;
    linksDiscovered: number;
  }>;
  errors: Array<{ url: string; reason: string }>;
  truncated: boolean;
  fetchedAt: string;
  tookMs: number;
  fromCache: boolean;
  provider: 'free-http';
  costPolicy: 'free-only';
}

export interface ExtractResult {
  operation: 'extract';
  url?: string;
  title: string;
  description: string;
  extracted: Record<string, string[]>;
  jsonLd: unknown[];
  openGraph: Record<string, string>;
  meta: Record<string, string>;
  fetchedAt: string;
  tookMs: number;
  fromCache: boolean;
  provider: 'free-http';
  costPolicy: 'free-only';
}

export interface GatewayOptions {
  storage?: StorageBackend;
  cacheTtlSeconds?: number;
  userAgent?: string;
}

const DEFAULT_CACHE_TTL = 300;
const inFlightOps = new Map<string, Promise<unknown>>();

function opCacheKey(prefix: string, payload: unknown): string {
  return `cache:gateway:v1:${prefix}:` + createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}

function normalizeText(raw: string, maxChars: number): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, maxChars);
}

function toSafeLink(href: string, base: string): string | undefined {
  try {
    const parsed = publicUrl(href, base);
    parsed.hash = '';
    return parsed.href;
  } catch {
    return undefined;
  }
}

function parseHtmlDocument(html: string, baseUrl: string, maxTextChars: number, includeLinks: boolean, includeMetadata: boolean) {
  const $ = cheerio.load(html);
  $('script, style, noscript, iframe, svg').remove();

  const title = normalizeText($('title').first().text(), 300);
  const description = normalizeText(
    $('meta[name="description"]').attr('content')
    || $('meta[property="og:description"]').attr('content')
    || '',
    600
  );
  const language = $('html').attr('lang')?.trim() || undefined;
  const canonicalRaw = $('link[rel="canonical"]').attr('href');
  const canonical = canonicalRaw ? toSafeLink(canonicalRaw, baseUrl) : undefined;

  const headings: Array<{ level: number; text: string }> = [];
  $('h1, h2, h3').each((_, el) => {
    if (headings.length >= 40) return;
    const tagName = 'tagName' in el ? String(el.tagName) : 'h2';
    const level = Number(tagName.slice(1)) || 2;
    const text = normalizeText($(el).text(), 200);
    if (text) headings.push({ level, text });
  });

  const bodyRoot = $('main, article').first().length ? $('main, article').first() : $('body');
  const text = normalizeText(bodyRoot.text(), maxTextChars);
  const markdownParts: string[] = [];
  if (title) markdownParts.push(`# ${title}`);
  for (const h of headings.slice(0, 15)) {
    markdownParts.push(`${'#'.repeat(Math.min(h.level + 1, 4))} ${h.text}`);
  }
  if (text) markdownParts.push(text);
  const markdown = markdownParts.join('\n\n').slice(0, maxTextChars);

  let links: string[] | undefined;
  if (includeLinks) {
    const unique = new Set<string>();
    $('a[href]').each((_, el) => {
      if (unique.size >= 200) return;
      const raw = $(el).attr('href');
      if (!raw) return;
      const safe = toSafeLink(raw, baseUrl);
      if (safe) unique.add(safe);
    });
    links = [...unique];
  }

  let metadata: ScrapeResult['metadata'];
  if (includeMetadata) {
    const openGraph: Record<string, string> = {};
    const meta: Record<string, string> = {};
    $('meta').each((_, el) => {
      const prop = $(el).attr('property');
      const name = $(el).attr('name');
      const content = $(el).attr('content')?.trim();
      if (!content) return;
      if (prop?.startsWith('og:')) openGraph[prop] = content.slice(0, 500);
      if (name && Object.keys(meta).length < 40) meta[name.toLowerCase()] = content.slice(0, 500);
    });
    const rawCheerio = cheerio.load(html);
    const jsonLdCount = rawCheerio('script[type="application/ld+json"]').length;
    metadata = { openGraph, meta, jsonLdCount };
  }

  return { title, description, language, canonical, headings, text, markdown, links, metadata };
}

function parseSitemapUrls(xml: string, origin: string, sameOriginOnly: boolean, limit: number): string[] {
  const urls: string[] = [];
  const seen = new Set<string>();
  const matches = xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi);
  for (const match of matches) {
    if (urls.length >= limit) break;
    const safe = toSafeLink(match[1]!, origin);
    if (!safe || seen.has(safe)) continue;
    if (sameOriginOnly && new URL(safe).origin !== origin) continue;
    seen.add(safe);
    urls.push(safe);
  }
  return urls;
}

async function runCached<T extends { fromCache: boolean; tookMs: number }>(
  key: string,
  bypassCache: boolean,
  options: GatewayOptions,
  fn: () => Promise<T>
): Promise<T> {
  const start = Date.now();
  if (!bypassCache && options.storage) {
    const cached = await options.storage.getCache<T>(key).catch(() => null);
    if (cached) return { ...cached, fromCache: true, tookMs: Date.now() - start };
  }
  if (!bypassCache && inFlightOps.has(key)) {
    const shared = await inFlightOps.get(key) as T;
    return { ...shared, fromCache: true, tookMs: Date.now() - start };
  }
  const promise = fn();
  inFlightOps.set(key, promise);
  try {
    const result = await promise;
    if (!bypassCache && options.storage) {
      await options.storage.setCache(key, result, options.cacheTtlSeconds ?? DEFAULT_CACHE_TTL).catch(() => undefined);
    }
    return result;
  } finally {
    inFlightOps.delete(key);
  }
}

export async function scrapeUrl(rawInput: z.input<typeof scrapeInputSchema>, options: GatewayOptions = {}): Promise<ScrapeResult> {
  const input = scrapeInputSchema.parse(rawInput);
  const validated = publicUrl(input.url);
  const key = opCacheKey('scrape', {
    url: validated.href,
    includeLinks: input.includeLinks,
    includeMetadata: input.includeMetadata,
    maxTextChars: input.maxTextChars,
    respectRobotsTxt: input.respectRobotsTxt,
  });

  return runCached(key, input.bypassCache, options, async () => {
    const start = Date.now();
    const doc = await fetchPublicText(validated.href, {
      timeoutMs: input.timeoutMs,
      userAgent: options.userAgent ?? 'FreeSearchHub/1.0',
      respectRobotsTxt: input.respectRobotsTxt,
    });
    const parsed = parseHtmlDocument(doc.text, doc.url, input.maxTextChars, input.includeLinks, input.includeMetadata);
    return {
      operation: 'scrape' as const,
      url: validated.href,
      finalUrl: doc.url,
      ...parsed,
      fetchedAt: new Date().toISOString(),
      tookMs: Date.now() - start,
      fromCache: false,
      provider: 'free-http' as const,
      costPolicy: 'free-only' as const,
    };
  });
}

export async function mapSite(rawInput: z.input<typeof mapInputSchema>, options: GatewayOptions = {}): Promise<MapResult> {
  const input = mapInputSchema.parse(rawInput);
  const validated = publicUrl(input.url);
  const origin = validated.origin;
  const key = opCacheKey('map', {
    url: validated.href,
    maxUrls: input.maxUrls,
    includeSitemap: input.includeSitemap,
    includePageLinks: input.includePageLinks,
    sameOriginOnly: input.sameOriginOnly,
    respectRobotsTxt: input.respectRobotsTxt,
  });

  return runCached(key, input.bypassCache, options, async () => {
    const start = Date.now();
    const entries = new Map<string, 'seed' | 'sitemap' | 'link'>();
    entries.set(validated.href, 'seed');
    const sitemapsChecked: string[] = [];
    const fetchOpts = {
      timeoutMs: input.timeoutMs,
      userAgent: options.userAgent ?? 'FreeSearchHub/1.0',
      respectRobotsTxt: input.respectRobotsTxt,
    };

    const seedDoc = await fetchPublicText(validated.href, fetchOpts);
    const sitemapCandidates = input.includeSitemap
      ? [...new Set([...(seedDoc.sitemaps ?? []), `${origin}/sitemap.xml`])].slice(0, 3)
      : [];

    for (const sitemapUrl of sitemapCandidates) {
      if (entries.size >= input.maxUrls) break;
      try {
        const safeSitemap = publicUrl(sitemapUrl).href;
        sitemapsChecked.push(safeSitemap);
        const xml = await fetchPublicText(safeSitemap, { ...fetchOpts, respectRobotsTxt: false });
        for (const found of parseSitemapUrls(xml.text, origin, input.sameOriginOnly, input.maxUrls)) {
          if (entries.size >= input.maxUrls) break;
          if (!entries.has(found)) entries.set(found, 'sitemap');
        }
      } catch {
        // Sitemap optional or inaccessible.
      }
    }

    if (input.includePageLinks && entries.size < input.maxUrls) {
      const parsed = parseHtmlDocument(seedDoc.text, seedDoc.url, 500, true, false);
      for (const link of parsed.links ?? []) {
        if (entries.size >= input.maxUrls) break;
        if (input.sameOriginOnly && new URL(link).origin !== origin) continue;
        if (!entries.has(link)) entries.set(link, 'link');
      }
    }

    const urls = [...entries.entries()].map(([url, source]) => ({ url, source }));
    return {
      operation: 'map' as const,
      url: validated.href,
      origin,
      totalUrls: urls.length,
      urls,
      sitemapsChecked,
      fetchedAt: new Date().toISOString(),
      tookMs: Date.now() - start,
      fromCache: false,
      provider: 'free-http' as const,
      costPolicy: 'free-only' as const,
    };
  });
}

export async function crawlSite(rawInput: z.input<typeof crawlInputSchema>, options: GatewayOptions = {}): Promise<CrawlResult> {
  const input = crawlInputSchema.parse(rawInput);
  const validated = publicUrl(input.url);
  const origin = validated.origin;
  const key = opCacheKey('crawl', {
    url: validated.href,
    maxDepth: input.maxDepth,
    maxPages: input.maxPages,
    maxTextCharsPerPage: input.maxTextCharsPerPage,
    sameOriginOnly: input.sameOriginOnly,
    respectRobotsTxt: input.respectRobotsTxt,
  });

  return runCached(key, input.bypassCache, options, async () => {
    const start = Date.now();
    const deadline = start + input.maxDurationMs;
    const queue: Array<{ url: string; depth: number }> = [{ url: validated.href, depth: 0 }];
    const visited = new Set<string>([validated.href]);
    const pages: CrawlResult['pages'] = [];
    const errors: CrawlResult['errors'] = [];
    let pagesSkipped = 0;
    let truncated = false;

    while (queue.length > 0 && pages.length < input.maxPages) {
      if (Date.now() >= deadline) {
        truncated = true;
        break;
      }
      const current = queue.shift()!;
      try {
        const remainingMs = Math.max(1000, Math.min(input.timeoutMs, deadline - Date.now()));
        const doc = await fetchPublicText(current.url, {
          timeoutMs: remainingMs,
          userAgent: options.userAgent ?? 'FreeSearchHub/1.0',
          respectRobotsTxt: input.respectRobotsTxt,
        });
        const parsed = parseHtmlDocument(doc.text, doc.url, input.maxTextCharsPerPage, true, false);
        const discovered = parsed.links ?? [];
        pages.push({
          url: doc.url,
          depth: current.depth,
          title: parsed.title,
          description: parsed.description,
          text: parsed.text,
          linksDiscovered: discovered.length,
        });
        if (current.depth < input.maxDepth) {
          for (const link of discovered) {
            if (visited.size >= input.maxPages * 4) break;
            if (input.sameOriginOnly && new URL(link).origin !== origin) {
              pagesSkipped++;
              continue;
            }
            if (!visited.has(link)) {
              visited.add(link);
              queue.push({ url: link, depth: current.depth + 1 });
            }
          }
        }
      } catch (error) {
        errors.push({ url: current.url, reason: errorMessage(error) });
      }
    }
    if (queue.length > 0 && pages.length >= input.maxPages) truncated = true;

    return {
      operation: 'crawl' as const,
      startUrl: validated.href,
      origin,
      pagesCrawled: pages.length,
      pagesSkipped,
      pages,
      errors,
      truncated,
      fetchedAt: new Date().toISOString(),
      tookMs: Date.now() - start,
      fromCache: false,
      provider: 'free-http' as const,
      costPolicy: 'free-only' as const,
    };
  });
}

export async function extractStructured(rawInput: z.input<typeof extractInputSchema>, options: GatewayOptions = {}): Promise<ExtractResult> {
  const input = extractInputSchema.parse(rawInput);
  const validatedUrl = input.url ? publicUrl(input.url).href : undefined;
  const key = opCacheKey('extract', {
    url: validatedUrl,
    htmlHash: input.html ? createHash('sha256').update(input.html).digest('hex') : undefined,
    selectors: input.selectors,
    includeJsonLd: input.includeJsonLd,
    includeMeta: input.includeMeta,
    respectRobotsTxt: input.respectRobotsTxt,
  });

  return runCached(key, input.bypassCache, options, async () => {
    const start = Date.now();
    let htmlContent = input.html ?? '';
    let finalUrl = validatedUrl;
    if (!htmlContent && validatedUrl) {
      const doc = await fetchPublicText(validatedUrl, {
        timeoutMs: input.timeoutMs,
        userAgent: options.userAgent ?? 'FreeSearchHub/1.0',
        respectRobotsTxt: input.respectRobotsTxt,
      });
      htmlContent = doc.text;
      finalUrl = doc.url;
    }

    const $ = cheerio.load(htmlContent);
    const jsonLd: unknown[] = [];
    if (input.includeJsonLd) {
      $('script[type="application/ld+json"]').each((_, el) => {
        if (jsonLd.length >= 20) return;
        const raw = $(el).text().trim();
        if (!raw) return;
        try { jsonLd.push(JSON.parse(raw)); } catch { /* ignore invalid JSON-LD */ }
      });
    }

    const openGraph: Record<string, string> = {};
    const meta: Record<string, string> = {};
    if (input.includeMeta) {
      $('meta').each((_, el) => {
        const prop = $(el).attr('property');
        const name = $(el).attr('name');
        const content = $(el).attr('content')?.trim();
        if (!content) return;
        if (prop?.startsWith('og:')) openGraph[prop] = content.slice(0, 500);
        if (name && Object.keys(meta).length < 40) meta[name.toLowerCase()] = content.slice(0, 500);
      });
    }

    const extracted: Record<string, string[]> = Object.create(null) as Record<string, string[]>;
    if (input.selectors) {
      for (const [field, selector] of Object.entries(input.selectors)) {
        if (field === '__proto__' || field === 'constructor' || field === 'prototype') continue;
        try {
          const matches: string[] = [];
          $(selector).each((_, el) => {
            if (matches.length >= 50) return;
            const text = normalizeText($(el).text(), 1000);
            if (text) matches.push(text);
          });
          extracted[field] = matches;
        } catch {
          extracted[field] = [];
        }
      }
    }

    const title = normalizeText($('title').first().text(), 300);
    const description = normalizeText(meta['description'] ?? openGraph['og:description'] ?? '', 600);
    return {
      operation: 'extract' as const,
      url: finalUrl,
      title,
      description,
      extracted,
      jsonLd,
      openGraph,
      meta,
      fetchedAt: new Date().toISOString(),
      tookMs: Date.now() - start,
      fromCache: false,
      provider: 'free-http' as const,
      costPolicy: 'free-only' as const,
    };
  });
}
