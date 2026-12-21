import { z } from 'zod';
import { load } from 'cheerio';
import { publicUrl, fetchPublicText, type PublicFetchOptions } from '@/utils/public-fetch';
import { providerCapabilityList, providerCapabilityProfile } from '@/providers/capabilities';
import { FreeQuotaRouter, toRouterCandidates, type ProviderInventoryRow } from '@/core/free-router';
import { quotaRetryResponse } from './quota-retry';
import type { HubRequest, HubReply } from './routes';
import type { SearchQuery, SearchResponse } from '@/types';

const searchBody = z.object({
  query: z.string().trim().min(1).max(500),
  provider: z.string().trim().min(1).max(64).default('auto'),
  strategy: z.literal('free-only').default('free-only'),
  max_results: z.coerce.number().int().min(1).max(50).default(10),
  max_cost: z.coerce.number().min(0).default(0),
  fallback: z.boolean().default(true),
  category: z.enum(['search', 'scraping', 'crawling', 'discovery']).optional(),
}).strict();

const urlBody = z.object({
  url: z.string().url().max(2000),
  respect_robots: z.boolean().default(true),
  timeout_ms: z.coerce.number().int().min(1000).max(30000).default(12000),
}).strict();

const scrapeBody = urlBody.extend({ format: z.enum(['text', 'html']).default('text') }).strict();
const extractBody = urlBody.extend({ max_links: z.coerce.number().int().min(1).max(200).default(50) }).strict();
const mapBody = urlBody.extend({ limit: z.coerce.number().int().min(1).max(1000).default(200) }).strict();
const crawlBody = urlBody.extend({
  max_pages: z.coerce.number().int().min(1).max(10).default(1),
  same_origin: z.boolean().default(true),
}).strict();

export interface V1Deps {
  /** Autentica a requisição, define `request.consumer` e devolve a identidade. */
  authenticate: (request: HubRequest) => string;
  reserve: (consumer: string) => Promise<boolean>;
  release: (consumer: string) => Promise<void>;
  quota: (consumer: string) => Promise<{ resetAt?: string | Date } | null>;
  /** Executa a busca reutilizando o mesmo fluxo e as mesmas cotas do /api. */
  search: (input: SearchQuery, request: HubRequest, reply: HubReply) => Promise<SearchResponse>;
  inventory: () => Promise<ProviderInventoryRow[]>;
  usage: (consumer?: string) => Promise<unknown>;
  health: () => Promise<unknown>;
  /** Permite injetar o transporte público em testes; usa o fetch seguro por padrão. */
  fetchText?: (url: string, options: PublicFetchOptions) => Promise<{ status: number; text: string; url: string }>;
}

export interface V1Server {
  get: (path: string, handler: (request: HubRequest, reply: HubReply) => unknown) => void;
  post: (path: string, handler: (request: HubRequest, reply: HubReply) => unknown) => void;
}

const httpError = (message: string, statusCode: number) => Object.assign(new Error(message), { statusCode });

function parsePage(html: string, baseUrl: string) {
  const $ = load(html);
  $('script, style, noscript, template').remove();
  const title = $('title').first().text().trim();
  const description = $('meta[name="description"]').attr('content')?.trim();
  const headings = $('h1, h2, h3').map((_, element) => $(element).text().replace(/\s+/g, ' ').trim())
    .get().filter(Boolean).slice(0, 100);
  const text = $('body').text().replace(/\s+/g, ' ').trim().slice(0, 40000);
  const links = $('a[href]').map((_, element) => $(element).attr('href')).get();
  const urls: string[] = [];
  for (const href of links) {
    try { urls.push(publicUrl(href, baseUrl).href.replace(/#.*$/, '')); } catch { /* ignora links inválidos */ }
  }
  return { title, description, headings, text, urls: [...new Set(urls)] };
}

function searchBodyToOptions(body: z.infer<typeof searchBody>): SearchQuery {
  return {
    query: body.query,
    options: {
      provider: body.provider === 'auto' ? undefined : body.provider,
      category: body.category,
      maxResults: body.max_results,
    },
  };
}

function searchEnvelope(response: SearchResponse) {
  return {
    provider: response.provider,
    query: response.query,
    results: response.results.map(result => ({
      title: result.title,
      url: result.url,
      snippet: result.snippet,
      score: result.score,
      published_at: result.publishedAt ? new Date(result.publishedAt).toISOString() : undefined,
      source: result.source,
    })),
    total: response.totalResults ?? response.results.length,
    took_ms: response.tookMs,
    cached: response.fromCache,
    cost: 0,
  };
}

/** Registra a API pública padronizada v1 sem alterar as rotas /api existentes. */
export function registerV1Routes(server: V1Server, deps: V1Deps): void {
  const fetchText = deps.fetchText ?? fetchPublicText;
  const router = new FreeQuotaRouter();
  const cacheable = (reply: HubReply) => reply.header('X-Free-Cost', '0');

  server.post('/v1/search', async (request, reply) => {
    const consumer = deps.authenticate(request);
    const body = searchBody.parse(request.body);
    if (body.max_cost !== 0) throw httpError('O gateway opera exclusivamente com custo zero (max_cost deve ser 0)', 400);
    if (consumer !== 'admin' && consumer !== 'hub' && !await deps.reserve(consumer)) {
      const quota = await deps.quota(consumer).catch(() => null);
      const { resetAt, retryAfter } = quotaRetryResponse(typeof quota?.resetAt === 'string' ? quota.resetAt : quota?.resetAt?.toISOString());
      return reply.header('Retry-After', String(retryAfter)).header('Cache-Control', 'no-store').code(429).send({
        message: 'Cota diária de pesquisas atingida.', code: 'DAILY_SEARCH_QUOTA_EXHAUSTED', resetAt, cost: 0,
      });
    }
    try {
      const response = await deps.search(searchBodyToOptions(body), request, reply);
      return cacheable(reply).header('Cache-Control', 'no-store').send(searchEnvelope(response));
    } catch (error) {
      if (consumer !== 'admin' && consumer !== 'hub') await deps.release(consumer).catch(() => undefined);
      throw error;
    }
  });

  server.post('/v1/scrape', async (request, reply) => {
    deps.authenticate(request);
    const body = scrapeBody.parse(request.body);
    const page = await fetchText(body.url, { timeoutMs: body.timeout_ms, respectRobotsTxt: body.respect_robots });
    if (page.status < 200 || page.status >= 300) throw httpError(`A origem respondeu HTTP ${page.status}`, 502);
    const parsed = parsePage(page.text, page.url);
    return cacheable(reply).send({
      url: body.url, final_url: page.url, title: parsed.title,
      description: parsed.description,
      content: body.format === 'html' ? page.text : parsed.text,
      length: (body.format === 'html' ? page.text : parsed.text).length, cost: 0,
    });
  });

  server.post('/v1/extract', async (request, reply) => {
    deps.authenticate(request);
    const body = extractBody.parse(request.body);
    const page = await fetchText(body.url, { timeoutMs: body.timeout_ms, respectRobotsTxt: body.respect_robots });
    if (page.status < 200 || page.status >= 300) throw httpError(`A origem respondeu HTTP ${page.status}`, 502);
    const parsed = parsePage(page.text, page.url);
    return cacheable(reply).send({
      url: body.url, final_url: page.url, title: parsed.title, description: parsed.description,
      headings: parsed.headings, links: parsed.urls.slice(0, body.max_links), text: parsed.text, cost: 0,
    });
  });

  server.post('/v1/map', async (request, reply) => {
    deps.authenticate(request);
    const body = mapBody.parse(request.body);
    const page = await fetchText(body.url, { timeoutMs: body.timeout_ms, respectRobotsTxt: body.respect_robots });
    if (page.status < 200 || page.status >= 300) throw httpError(`A origem respondeu HTTP ${page.status}`, 502);
    const sitemap = /<urlset|<sitemapindex/i.test(page.text);
    const urls = sitemap
      ? [...new Set([...page.text.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map(match => match[1]!))]
      : parsePage(page.text, page.url).urls;
    const origin = new URL(page.url).origin;
    return cacheable(reply).send({
      url: body.url, origin, count: Math.min(urls.length, body.limit), urls: urls.slice(0, body.limit), cost: 0,
    });
  });

  server.post('/v1/crawl', async (request, reply) => {
    deps.authenticate(request);
    const body = crawlBody.parse(request.body);
    const origin = publicUrl(body.url).origin;
    const seen = new Set<string>([body.url]);
    const queue = [body.url];
    const pages: Array<{ url: string; title: string; length: number }> = [];
    while (queue.length && pages.length < body.max_pages) {
      const target = queue.shift()!;
      const page = await fetchText(target, { timeoutMs: body.timeout_ms, respectRobotsTxt: body.respect_robots });
      if (page.status < 200 || page.status >= 300) continue;
      const parsed = parsePage(page.text, page.url);
      pages.push({ url: page.url, title: parsed.title, length: parsed.text.length });
      if (!body.same_origin) continue;
      for (const link of parsed.urls) {
        if (seen.has(link) || new URL(link).origin !== origin) continue;
        seen.add(link);
        queue.push(link);
      }
    }
    return cacheable(reply).send({ url: body.url, pages: pages.length, results: pages, cost: 0 });
  });

  server.get('/v1/providers', async (request, reply) => {
    deps.authenticate(request);
    const inventory = await deps.inventory();
    const candidates = toRouterCandidates(inventory);
    return cacheable(reply).send({
      count: inventory.length,
      providers: inventory.map(row => ({
        name: row.name,
        status: row.status,
        capabilities: providerCapabilityProfile(row.name).capabilities,
        eligible: row.eligible,
        healthy: row.healthy ?? row.status === 'available',
        free: row.status !== 'cost_blocked',
      })),
      routing: Object.fromEntries(providerCapabilityList.map(operation => [
        operation, router.plan(operation, candidates).candidates.map(candidate => candidate.provider),
      ])),
    });
  });

  server.get('/v1/quotas', async (request, reply) => {
    deps.authenticate(request);
    const inventory = await deps.inventory();
    return cacheable(reply).send({
      providers: inventory.map(row => ({
        name: row.name,
        remaining: row.quota?.remaining ?? null,
        limit: row.quota?.limit ?? null,
        exhausted: Boolean(row.quota?.isExhausted),
        renews_at: row.quota?.resetAt ? new Date(row.quota.resetAt).toISOString() : null,
      })),
    });
  });

  server.get('/v1/usage', async (request, reply) => {
    const consumer = deps.authenticate(request);
    if (consumer === 'admin' || consumer === 'hub') throw httpError('Informe a chave do consumidor para consultar o consumo', 403);
    return reply.header('Cache-Control', 'no-store').send({ consumer, usage: await deps.usage(consumer) });
  });

  server.get('/v1/health', async (_request, reply) => {
    const state = await deps.health();
    return reply.header('Cache-Control', 'no-store').send({ cost: 0, ...state as object });
  });

  server.get('/v1/openapi.json', (_request, reply) => reply
    .header('Cache-Control', 'no-store')
    .send(openapiDocument()));
}

/** Documento OpenAPI 3.1 do gateway. */
export function openapiDocument() {
  const operationBody = {
    type: 'object',
    required: ['url'],
    properties: {
      url: { type: 'string', format: 'uri' },
      respect_robots: { type: 'boolean', default: true },
      timeout_ms: { type: 'integer', default: 12000 },
    },
  } as const;
  return {
    openapi: '3.1.0',
    info: {
      title: 'Search Providers — Free Search & Crawl Gateway',
      version: '1.0.0',
      description: 'Uma única API para pesquisar, rastrear e extrair dados da internet distribuindo o consumo entre franquias gratuitas. Custo marginal sempre zero.',
    },
    servers: [{ url: '/v1' }],
    security: [{ bearerAuth: [] }],
    components: {
      securitySchemes: {
        bearerAuth: { type: 'http', scheme: 'bearer', description: 'Chave do consumidor (fsh_) ou chave do Hub' },
      },
    },
    paths: {
      '/search': { post: { summary: 'Pesquisa web', operationId: 'search', requestBody: { required: true, content: { 'application/json': {
        schema: { type: 'object', required: ['query'], properties: {
          query: { type: 'string' },
          provider: { type: 'string', default: 'auto' },
          strategy: { type: 'string', enum: ['free-only'], default: 'free-only' },
          max_results: { type: 'integer', default: 10 },
          max_cost: { type: 'number', default: 0 },
          fallback: { type: 'boolean', default: true },
        } } } } }, responses: { '200': { description: 'Resultados normalizados' }, '429': { description: 'Cota diária esgotada' } } } },
      '/crawl': { post: { summary: 'Rastreamento', operationId: 'crawl', requestBody: { required: true, content: { 'application/json': { schema: operationBody } } }, responses: { '200': { description: 'Páginas rastreadas' } } } },
      '/scrape': { post: { summary: 'Captura de conteúdo', operationId: 'scrape', requestBody: { required: true, content: { 'application/json': { schema: operationBody } } }, responses: { '200': { description: 'Conteúdo capturado' } } } },
      '/extract': { post: { summary: 'Extração estruturada', operationId: 'extract', requestBody: { required: true, content: { 'application/json': { schema: operationBody } } }, responses: { '200': { description: 'Dados estruturados' } } } },
      '/map': { post: { summary: 'Mapeamento de URLs', operationId: 'map', requestBody: { required: true, content: { 'application/json': { schema: operationBody } } }, responses: { '200': { description: 'URLs mapeadas' } } } },
      '/providers': { get: { summary: 'Provedores disponíveis', operationId: 'listProviders', responses: { '200': { description: 'Catálogo com capacidades e ordem de roteamento' } } } },
      '/quotas': { get: { summary: 'Franquias disponíveis', operationId: 'listQuotas', responses: { '200': { description: 'Cotas por provedor' } } } },
      '/usage': { get: { summary: 'Consumo do cliente', operationId: 'getUsage', responses: { '200': { description: 'Consumo do consumidor autenticado' } } } },
      '/health': { get: { summary: 'Saúde operacional', operationId: 'health', security: [], responses: { '200': { description: 'Estado operacional' } } } },
    },
  } as const;
}
