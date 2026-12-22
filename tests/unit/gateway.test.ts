import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createServer } from '@/api/server';
import { ProviderFactory } from '@/providers/factory';
import type { AppConfig, ProviderConfig, SearchResponse } from '@/types';

const adminHeaders = { authorization: 'Bearer administrator-test-key-32-chars-minimum' };
const consumerHeaders = { authorization: 'Bearer consumer-test-key' };

const providerCfg = (name: string, priority: number): ProviderConfig => ({
  name,
  priority,
  enabled: true,
  maxRetries: 0,
  timeoutMs: 1000,
});

describe('Free Search & Crawl Gateway (/v1/*)', () => {
  let directory: string;
  let server: Awaited<ReturnType<typeof createServer>>;
  let config: Partial<AppConfig>;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'fsh-gateway-'));
    config = {
      databaseUrl: `json:${join(directory, 'data.json')}`,
      server: {
        host: '127.0.0.1',
        port: 3000,
        nodeEnv: 'test',
        logLevel: 'silent',
        apiKey: 'consumer-test-key',
        adminApiKey: 'administrator-test-key-32-chars-minimum',
      },
      providers: {
        duckduckgo: providerCfg('duckduckgo', 1),
        firecrawl: providerCfg('firecrawl', 2),
      },
      fallback: { providers: ['duckduckgo', 'firecrawl'], maxFallbacks: 2, cooldownMs: 500, respectRetryAfter: true },
    };
    server = await createServer(config);
  });

  afterEach(async () => {
    await server?.close();
    vi.restoreAllMocks();
    await rm(directory, { recursive: true, force: true });
  });

  it('exposes public OpenAPI 3.1.0 spec and health endpoint with all 5 operations', async () => {
    const specRes = await server.inject({ method: 'GET', url: '/v1/openapi.json' });
    expect(specRes.statusCode).toBe(200);
    const spec = specRes.json();
    expect(spec.openapi).toBe('3.1.0');
    expect(Object.keys(spec.paths)).toEqual(expect.arrayContaining([
      '/v1/search', '/v1/scrape', '/v1/map', '/v1/crawl', '/v1/extract',
      '/v1/providers', '/v1/quotas', '/v1/usage', '/v1/health', '/v1/free-tiers/catalog', '/v1/free-tiers/monitor',
    ]));

    const healthRes = await server.inject({ method: 'GET', url: '/v1/health' });
    expect([200, 503]).toContain(healthRes.statusCode);
    const health = healthRes.json();
    expect(health.policy).toBe('free-only');
    expect(Object.keys(health.operations)).toEqual(['search', 'scrape', 'map', 'crawl', 'extract']);
  });

  it('requires authentication on protected /v1/* endpoints', async () => {
    for (const [method, url, payload] of [
      ['POST', '/v1/search', { query: 'test' }],
      ['POST', '/v1/scrape', { url: 'https://example.com' }],
      ['POST', '/v1/map', { url: 'https://example.com' }],
      ['POST', '/v1/crawl', { url: 'https://example.com' }],
      ['POST', '/v1/extract', { html: '<title>Hello</title>' }],
      ['GET', '/v1/providers', undefined],
      ['GET', '/v1/quotas', undefined],
      ['GET', '/v1/usage', undefined],
      ['GET', '/v1/free-tiers/catalog', undefined],
      ['GET', '/v1/free-tiers/monitor', undefined],
    ] as const) {
      const res = await server.inject({ method, url, payload });
      expect(res.statusCode, `${method} ${url}`).toBe(401);
    }
  });

  it('returns provider counts, local free-http engine, and auditable free-tier catalog without secrets', async () => {
    const provRes = await server.inject({ method: 'GET', url: '/v1/providers', headers: consumerHeaders });
    expect(provRes.statusCode).toBe(200);
    const provBody = provRes.json();
    expect(provBody.policy).toBe('free-only');
    expect(provBody.counts.cataloged).toBe(2);
    expect(provBody.counts.integrated).toBe(2);
    expect(provBody.localEngines.some((e: { name: string }) => e.name === 'free-http')).toBe(true);
    expect(JSON.stringify(provBody)).not.toContain('consumer-test-key');
    expect(JSON.stringify(provBody)).not.toContain('administrator-test-key');

    const catRes = await server.inject({ method: 'GET', url: '/v1/free-tiers/catalog', headers: consumerHeaders });
    expect(catRes.statusCode).toBe(200);
    expect(catRes.json().autoSignupEnabled).toBe(false);
    expect(catRes.json().items.length).toBeGreaterThan(0);

    const mon1 = await server.inject({ method: 'GET', url: '/v1/free-tiers/monitor', headers: consumerHeaders });
    expect(mon1.statusCode).toBe(200);
    expect(mon1.json().intervalHours).toBe(24);
    expect(mon1.json().fromCache).toBe(false);

    const mon2 = await server.inject({ method: 'GET', url: '/v1/free-tiers/monitor', headers: consumerHeaders });
    expect(mon2.statusCode).toBe(200);
    expect(mon2.json().fromCache).toBe(true);
  });

  it('returns quotas without summing incompatible units and isolated usage metrics', async () => {
    const quotaRes = await server.inject({ method: 'GET', url: '/v1/quotas', headers: adminHeaders });
    expect(quotaRes.statusCode).toBe(200);
    expect(quotaRes.json().note).toContain('unidades distintas');
    expect(Array.isArray(quotaRes.json().providers)).toBe(true);

    const usageRes = await server.inject({ method: 'GET', url: '/v1/usage', headers: adminHeaders });
    expect(usageRes.statusCode).toBe(200);
    expect(usageRes.json().estimated).toBe(true);
    expect(typeof usageRes.json().cacheHitRate).toBe('number');
  });

  it('extracts structured selectors, JSON-LD, and OpenGraph from inline HTML and caches repeat calls', async () => {
    const html = `
      <!doctype html>
      <html>
        <head>
          <title>Gateway Test Page</title>
          <meta name="description" content="Desc sample" />
          <meta property="og:title" content="OG Gateway" />
          <script type="application/ld+json">{"@type":"WebPage","name":"Gateway"}</script>
        </head>
        <body>
          <h1>Heading One</h1>
          <li class="item">Alpha</li>
          <li class="item">Beta</li>
        </body>
      </html>
    `;
    const payload = {
      html,
      selectors: {
        title: 'h1',
        items: 'li.item',
        __proto__: 'body',
      },
      includeJsonLd: true,
      includeMeta: true,
    };

    const first = await server.inject({ method: 'POST', url: '/v1/extract', headers: consumerHeaders, payload });
    expect(first.statusCode).toBe(200);
    const body1 = first.json();
    expect(body1.fromCache).toBe(false);
    expect(body1.title).toBe('Gateway Test Page');
    expect(body1.description).toBe('Desc sample');
    expect(body1.openGraph['og:title']).toBe('OG Gateway');
    expect(body1.jsonLd).toEqual([{ '@type': 'WebPage', name: 'Gateway' }]);
    expect(body1.extracted.title).toEqual(['Heading One']);
    expect(body1.extracted.items).toEqual(['Alpha', 'Beta']);
    expect(Object.prototype.hasOwnProperty.call(body1.extracted, '__proto__')).toBe(false);

    const second = await server.inject({ method: 'POST', url: '/v1/extract', headers: consumerHeaders, payload });
    expect(second.statusCode).toBe(200);
    expect(second.json().fromCache).toBe(true);
  });

  it('blocks SSRF targets across scrape, map, crawl, and extract with HTTP 403', async () => {
    const targets = [
      'http://127.0.0.1:3000/api/admin/settings',
      'http://169.254.169.254/latest/meta-data/',
      'http://[::1]/secret',
      'https://user:pass@example.com/',
      'https://example.com:8443/internal',
      'http://localhost/admin',
    ];
    for (const url of targets) {
      for (const endpoint of ['/v1/scrape', '/v1/map', '/v1/crawl', '/v1/extract']) {
        const res = await server.inject({
          method: 'POST',
          url: endpoint,
          headers: consumerHeaders,
          payload: { url },
        });
        expect(res.statusCode, `${endpoint} should block ${url}`).toBe(403);
        expect(res.json().error).toBe('ssrf_or_policy_blocked');
      }
    }
  });

  it('validates /v1/search input and returns consistent 400 error payload', async () => {
    const res = await server.inject({
      method: 'POST',
      url: '/v1/search',
      headers: consumerHeaders,
      payload: { query: '   ' },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe('validation_error');
  });

  it('caches explicit provider searches via /v1/search and isolates consumer /v1/usage', async () => {
    const searchMock = vi.fn().mockResolvedValue({
      results: [{ id: '1', title: 'Result A', url: 'https://example.com/a', snippet: 'Snippet', source: 'web', provider: 'duckduckgo' }],
      provider: 'duckduckgo',
      query: 'gateway cache',
      tookMs: 5,
      page: 1,
      perPage: 5,
      fromCache: false,
    } satisfies SearchResponse);
    vi.spyOn(ProviderFactory, 'createProvider').mockReturnValue({
      name: 'duckduckgo',
      displayName: 'DuckDuckGo',
      requiresApiKey: false,
      freeTierLimits: {},
      initialize: vi.fn().mockResolvedValue(undefined),
      search: searchMock,
      healthCheck: vi.fn().mockResolvedValue({ provider: 'duckduckgo', healthy: true, lastCheck: new Date(), consecutiveFailures: 0, circuitOpen: false }),
      getQuotaStatus: vi.fn().mockResolvedValue({ provider: 'duckduckgo', used: 0, limit: Infinity, remaining: Infinity, resetAt: new Date(), isExhausted: false }),
      validateConfig: vi.fn().mockReturnValue(true),
      getConfig: vi.fn().mockReturnValue(providerCfg('duckduckgo', 1)),
      updateConfig: vi.fn(),
      shutdown: vi.fn().mockResolvedValue(undefined),
    });

    const localServer = await createServer({
      ...config,
      databaseUrl: `json:${join(directory, 'cache-v1.json')}`,
    });
    try {
      const first = await localServer.inject({
        method: 'POST',
        url: '/v1/search',
        headers: consumerHeaders,
        payload: { query: 'Gateway   Cache', provider: 'duckduckgo', options: { maxResults: 5 } },
      });
      expect(first.statusCode).toBe(200);
      expect(first.json().fromCache).toBe(false);

      const second = await localServer.inject({
        method: 'POST',
        url: '/v1/search',
        headers: consumerHeaders,
        payload: { query: '  gateway cache  ', options: { provider: 'duckduckgo', maxResults: 5 } },
      });
      expect(second.statusCode).toBe(200);
      expect(second.json().fromCache).toBe(true);
      expect(searchMock).toHaveBeenCalledTimes(1);

      const usage = await localServer.inject({ method: 'GET', url: '/v1/usage', headers: adminHeaders });
      expect(usage.json().cachedSearches).toBe(1);
      expect(usage.json().cacheHitRate).toBe(0.5);
    } finally {
      await localServer.close();
    }
  });

  it('isolates /v1/usage and /v1/quotas for authenticated consumer tokens', async () => {
    const createRes = await server.inject({
      method: 'POST',
      url: '/api/admin/consumers',
      headers: adminHeaders,
      payload: { id: 'tenant-alpha', label: 'Tenant Alpha' },
    });
    expect(createRes.statusCode).toBe(200);
    const token = createRes.json().apiKey as string;
    expect(token).toMatch(/^fsh_/);

    const patchRes = await server.inject({
      method: 'PATCH',
      url: '/api/admin/consumers/tenant-alpha',
      headers: adminHeaders,
      payload: { dailySearchLimit: 10 },
    });
    expect(patchRes.statusCode).toBe(200);

    const quotaRes = await server.inject({
      method: 'GET',
      url: '/v1/quotas',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(quotaRes.statusCode).toBe(200);
    expect(quotaRes.json().providers).toBeUndefined();
    expect(quotaRes.json().consumer.limit).toBe(10);

    const usageRes = await server.inject({
      method: 'GET',
      url: '/v1/usage',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(usageRes.statusCode).toBe(200);
    expect(usageRes.json().consumer).toBe('tenant-alpha');
    expect(usageRes.json().searchesByConsumer).toBeUndefined();
  });
});
