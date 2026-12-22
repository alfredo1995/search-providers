import type { HubRoute, HubRequest, HubReply } from '@/api/routes';
import type { SearchEngine } from '@/core/search-engine';
import { errorMessage } from '@/core/operations';
import { quotaRetryResponse } from '@/api/quota-retry';
import { z } from 'zod';
import {
  crawlInputSchema,
  crawlSite,
  extractInputSchema,
  extractStructured,
  mapInputSchema,
  mapSite,
  scrapeInputSchema,
  scrapeUrl,
} from './operations';
import { FREE_TIER_CATALOG, OPENAPI_SPEC } from './openapi';

const slug = z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/);
const domain = z.string().regex(/^[a-z0-9.-]+$/i).max(253);
const searchV1Schema = z.object({
  query: z.string().max(500),
  provider: slug.optional(),
  options: z.object({
    provider: slug.optional(),
    accountId: z.string().regex(/^acc-[a-z0-9]{8,32}$/).optional(),
    category: z.enum(['search', 'scraping', 'crawling', 'discovery']).optional(),
    bypassCache: z.boolean().optional(),
    sourceUrls: z.array(z.string().url().max(2000)).max(10).optional(),
    maxResults: z.coerce.number().int().min(1).max(50).default(10),
    language: z.string().regex(/^[a-z]{2,3}(-[a-z]{2})?$/i).optional(),
    region: z.string().regex(/^[a-z]{2}(-[a-z]{2})?$/i).optional(),
    safeSearch: z.boolean().default(true),
    timeRange: z.enum(['day', 'week', 'month', 'year', 'all']).optional(),
    includeDomains: z.array(domain).max(25).optional(),
    excludeDomains: z.array(domain).max(25).optional(),
    recencyDays: z.coerce.number().int().min(1).max(3650).optional(),
  }).default({}),
}).transform(({ query, options, provider }) => ({
  query,
  options: { ...options, provider: options.provider ?? provider },
})).refine(
  ({ query, options }) => query.trim().length > 0 || Boolean(options.sourceUrls?.length),
  'Informe a consulta ou a URL da fonte'
);

export interface GatewayRouteDeps {
  hub: SearchEngine;
  reserveConsumerUse(id: string): Promise<boolean>;
  releaseConsumerUse(id: string): Promise<void>;
  consumerQuota(id: string): Promise<{ resetAt?: string; used?: number; limit?: number; remaining?: number } | null>;
}

const PROVIDER_CAPABILITIES: Record<string, string[]> = {
  firecrawl: ['search', 'crawl', 'scrape', 'extract', 'map'],
  crawl4ai: ['crawl', 'scrape', 'extract'],
  rss: ['search', 'discover'],
  atom: ['search', 'discover'],
  sitemap: ['search', 'map'],
};

function gatewayHttpError(error: unknown, fallbackStatus = 502) {
  if (error instanceof z.ZodError) {
    return { status: 400, payload: { error: 'validation_error', message: error.issues[0]?.message ?? 'Parâmetros inválidos', issues: error.issues } };
  }
  const msg = errorMessage(error);
  const blocked = /URL HTTP\(S\) pública|Endereço público inválido|Destino privado|robots\.txt/i.test(msg);
  return {
    status: blocked ? 403 : fallbackStatus,
    payload: { error: blocked ? 'ssrf_or_policy_blocked' : 'gateway_error', message: msg, costPolicy: 'free-only' },
  };
}

export function createGatewayRoutes(deps: GatewayRouteDeps): HubRoute[] {
  const { hub, reserveConsumerUse, releaseConsumerUse, consumerQuota } = deps;
  const routes: HubRoute[] = [];
  const register = (method: HubRoute['method']) => (path: string, handle: HubRoute['handle']) => {
    routes.push({ method, path, handle });
  };
  const get = register('GET');
  const post = register('POST');

  const guardConsumerQuota = async (request: HubRequest, reply: HubReply) => {
    if (!request.consumer) return true;
    if (await reserveConsumerUse(request.consumer)) return true;
    const quota = await consumerQuota(request.consumer).catch(() => null);
    const { resetAt, retryAfter } = quotaRetryResponse(quota?.resetAt);
    reply.header('Retry-After', String(retryAfter)).header('Cache-Control', 'no-store').code(429).send({
      message: 'Cota diária atingida. Renovação às 00:00 UTC.',
      code: 'DAILY_QUOTA_EXHAUSTED',
      resetAt,
    });
    return false;
  };

  get('/v1/openapi.json', async () => OPENAPI_SPEC);

  get('/v1/health', async (_request, reply) => {
    const health = await hub.healthCheck();
    reply.code(health.status === 'unhealthy' ? 503 : 200);
    return {
      ...health,
      version: '1.1.0',
      policy: 'free-only',
      operations: {
        search: health.webSearchHealthy > 0 ? 'operational' : 'degraded',
        scrape: 'operational',
        map: 'operational',
        crawl: 'operational',
        extract: 'operational',
      },
      engine: 'free-http+search-router',
    };
  });

  get('/v1/free-tiers/catalog', async () => ({
    policy: 'free-only',
    autoSignupEnabled: false,
    items: FREE_TIER_CATALOG,
  }));

  get('/v1/free-tiers/monitor', async () => {
    const storage = hub.storageBackend();
    const monitorKey = 'cache:gateway:v1:free-tier-monitor';
    const cached = await storage?.getCache<{ checkedAt: string; nextCheckAfter: string; items: unknown[]; alerts: unknown[] }>(monitorKey).catch(() => null);
    if (cached) return { policy: 'free-only', autoSignupEnabled: false, intervalHours: 24, fromCache: true, ...cached };

    const statuses = await hub.getProvidersStatus();
    const byName = new Map(statuses.map(s => [s.name, s]));
    const checkedAt = new Date().toISOString();
    const nextCheckAfter = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const items = FREE_TIER_CATALOG.map(entry => {
      const live = byName.get(entry.name);
      const isLocal = entry.name === 'free-http';
      const state = isLocal ? 'available' : live?.status ?? 'untracked';
      const risk = live?.status === 'cost_blocked' ? 'high'
        : live?.status === 'temporarily_unavailable' ? 'medium'
          : entry.quarantineRisk;
      const quarantined = risk === 'high' || live?.status === 'cost_blocked';
      return {
        name: entry.name,
        operations: entry.operations,
        policy: entry.policy,
        liveStatus: state,
        risk,
        quarantined,
        docsUrl: entry.docsUrl,
        lastReviewed: entry.lastReviewed,
      };
    });
    const alerts = items.filter(item => item.quarantined || item.liveStatus === 'temporarily_unavailable' || item.liveStatus === 'needs_validation');
    const snapshot = { checkedAt, nextCheckAfter, items, alerts };
    await storage?.setCache(monitorKey, snapshot, 24 * 60 * 60).catch(() => undefined);
    return { policy: 'free-only', autoSignupEnabled: false, intervalHours: 24, fromCache: false, ...snapshot };
  });

  get('/v1/providers', async request => {
    const providers = await hub.getProvidersStatus();
    const mapped = providers.map(p => ({
      name: p.name,
      category: p.category,
      operations: PROVIDER_CAPABILITIES[p.name] ?? [p.category === 'scraping' ? 'scrape' : p.category === 'crawling' ? 'crawl' : 'search'],
      integrated: p.integrated,
      configured: p.configured,
      eligible: p.eligible,
      healthy: p.healthy,
      operational: p.status === 'available',
      status: p.status,
      accessMode: p.accessMode,
      lastCheckedAt: p.observation?.timestamp ?? null,
      origin: p.configured ? 'runtime-config' : 'catalog',
      ...(request.consumer ? {} : { reason: p.reason }),
    }));
    return {
      policy: 'free-only',
      counts: {
        cataloged: mapped.length,
        integrated: mapped.filter(p => p.integrated).length,
        configured: mapped.filter(p => p.configured).length,
        eligible: mapped.filter(p => p.eligible).length,
        healthy: mapped.filter(p => p.healthy).length,
        operational: mapped.filter(p => p.operational).length,
      },
      localEngines: [
        { name: 'free-http', operations: ['scrape', 'crawl', 'extract', 'map'], status: 'available', operational: true, accessMode: 'free-only' },
      ],
      providers: mapped,
    };
  });

  get('/v1/quotas', async request => {
    const providers = await hub.getProvidersStatus();
    if (request.consumer) {
      return {
        policy: 'free-only',
        note: 'Franquias com unidades distintas não são somadas.',
        consumer: await consumerQuota(request.consumer),
      };
    }
    return {
      policy: 'free-only',
      note: 'Franquias com unidades distintas não são somadas.',
      providers: providers.map(p => ({
        name: p.name,
        status: p.status,
        unit: p.quota.monthly?.limit != null || p.quota.daily?.limit != null ? 'requests' : 'unknown',
        daily: p.quota.daily ?? null,
        monthly: p.quota.monthly ?? null,
        state: p.quota.state ?? 'unknown',
        verifiedAt: p.observation?.timestamp ?? null,
      })),
    };
  });

  get('/v1/usage', async request => {
    const metrics = await hub.getMetrics();
    const history = hub.searchHistory();
    if (request.consumer) {
      const ownHistory = history.filter(row => row.consumer === request.consumer);
      const cached = ownHistory.filter(row => row.fromCache).length;
      return {
        consumer: request.consumer,
        totalSearches: ownHistory.length,
        successfulSearches: ownHistory.filter(row => row.status === 'success').length,
        cachedSearches: cached,
        cacheHitRate: ownHistory.length ? Number((cached / ownHistory.length).toFixed(4)) : 0,
        estimatedRequestsSaved: cached,
        estimated: true,
        quota: await consumerQuota(request.consumer),
      };
    }
    return {
      policy: 'free-only',
      totalSearches: metrics.totalSearches,
      successfulSearches: metrics.successfulSearches,
      failedSearches: metrics.failedSearches,
      cachedSearches: metrics.cachedSearches,
      cacheHitRate: metrics.totalSearches ? Number((metrics.cachedSearches / metrics.totalSearches).toFixed(4)) : 0,
      fallbacks: metrics.fallbacks,
      averageLatencyMs: metrics.averageLatencyMs,
      searchesByConsumer: metrics.searchesByConsumer,
      providerBreakdown: metrics.providerBreakdown,
      estimatedRequestsSaved: metrics.cachedSearches,
      estimated: true,
    };
  });

  post('/v1/search', async (request, reply) => {
    let input: z.output<typeof searchV1Schema>;
    try {
      input = searchV1Schema.parse(request.body);
    } catch (error) {
      const formatted = gatewayHttpError(error, 400);
      return reply.code(formatted.status).send(formatted.payload);
    }
    if (!await guardConsumerQuota(request, reply)) return;
    try {
      const result = await hub.search(input, {
        consumer: request.consumer,
        channel: request.consumerToken ? 'external' : request.account ? 'dashboard' : undefined,
      });
      if (request.consumer && result.fromCache) await releaseConsumerUse(request.consumer).catch(() => undefined);
      return { operation: 'search', costPolicy: 'free-only', ...result };
    } catch (error) {
      if (request.consumer) await releaseConsumerUse(request.consumer).catch(() => undefined);
      throw error;
    }
  });

  post('/v1/scrape', async (request, reply) => {
    if (!await guardConsumerQuota(request, reply)) return;
    try {
      const input = scrapeInputSchema.parse(request.body);
      const result = await scrapeUrl(input, { storage: hub.storageBackend() });
      if (request.consumer && result.fromCache) await releaseConsumerUse(request.consumer).catch(() => undefined);
      return result;
    } catch (error) {
      if (request.consumer) await releaseConsumerUse(request.consumer).catch(() => undefined);
      const formatted = gatewayHttpError(error);
      return reply.code(formatted.status).send(formatted.payload);
    }
  });

  post('/v1/map', async (request, reply) => {
    if (!await guardConsumerQuota(request, reply)) return;
    try {
      const input = mapInputSchema.parse(request.body);
      const result = await mapSite(input, { storage: hub.storageBackend() });
      if (request.consumer && result.fromCache) await releaseConsumerUse(request.consumer).catch(() => undefined);
      return result;
    } catch (error) {
      if (request.consumer) await releaseConsumerUse(request.consumer).catch(() => undefined);
      const formatted = gatewayHttpError(error);
      return reply.code(formatted.status).send(formatted.payload);
    }
  });

  post('/v1/crawl', async (request, reply) => {
    if (!await guardConsumerQuota(request, reply)) return;
    try {
      const input = crawlInputSchema.parse(request.body);
      const result = await crawlSite(input, { storage: hub.storageBackend() });
      if (request.consumer && result.fromCache) await releaseConsumerUse(request.consumer).catch(() => undefined);
      return result;
    } catch (error) {
      if (request.consumer) await releaseConsumerUse(request.consumer).catch(() => undefined);
      const formatted = gatewayHttpError(error);
      return reply.code(formatted.status).send(formatted.payload);
    }
  });

  post('/v1/extract', async (request, reply) => {
    if (!await guardConsumerQuota(request, reply)) return;
    try {
      const input = extractInputSchema.parse(request.body);
      const result = await extractStructured(input, { storage: hub.storageBackend() });
      if (request.consumer && result.fromCache) await releaseConsumerUse(request.consumer).catch(() => undefined);
      return result;
    } catch (error) {
      if (request.consumer) await releaseConsumerUse(request.consumer).catch(() => undefined);
      const formatted = gatewayHttpError(error);
      return reply.code(formatted.status).send(formatted.payload);
    }
  });

  return routes;
}
