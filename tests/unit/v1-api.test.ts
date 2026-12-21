import { describe, it, expect } from 'vitest';
import { registerV1Routes, openapiDocument, type V1Deps } from '@/api/v1';
import type { HubRequest, HubReply } from '@/api/routes';
import type { SearchResponse } from '@/types';

interface Captured { method: string; path: string; handler: (request: HubRequest, reply: HubReply) => unknown }

function makeReply() {
  const state = { code: 200, headers: {} as Record<string, string>, body: undefined as unknown };
  const reply: HubReply = {
    code(value) { state.code = value; return reply; },
    header(name, value) { state.headers[name] = value; return reply; },
    send(payload) { state.body = payload; return reply; },
  };
  return { reply, state };
}

const searchResponse = (overrides: Partial<SearchResponse> = {}): SearchResponse => ({
  results: [{ id: '1', title: 'T', url: 'https://ex.com', snippet: 'S', source: 'web', provider: 'tavily' }],
  provider: 'tavily', query: 'q', tookMs: 12, page: 1, perPage: 10, fromCache: false, ...overrides,
});

function harness(overrides: Partial<V1Deps> = {}) {
  const routes: Captured[] = [];
  const deps: V1Deps = {
    authenticate: () => 'hub',
    reserve: async () => true,
    release: async () => {},
    quota: async () => null,
    search: async () => searchResponse(),
    inventory: async () => [],
    usage: async () => ({ searches: 1 }),
    health: async () => ({ status: 'healthy' }),
    ...overrides,
  };
  registerV1Routes({ get: (path, handler) => routes.push({ method: 'GET', path, handler }),
    post: (path, handler) => routes.push({ method: 'POST', path, handler }) }, deps);
  const invoke = async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
    const route = routes.find(entry => entry.method === method && entry.path === path);
    if (!route) throw new Error(`rota ausente: ${method} ${path}`);
    const { reply, state } = makeReply();
    const request = { headers, method, path, params: {}, body } as HubRequest;
    const result = await route.handler(request, reply);
    return { state, result, request };
  };
  return { routes, invoke };
}

describe('API pública v1', () => {
  it('registra os endpoints padronizados', () => {
    const { routes } = harness();
    const paths = routes.map(route => `${route.method} ${route.path}`).sort();
    expect(paths).toEqual([
      'GET /v1/health', 'GET /v1/openapi.json', 'GET /v1/providers', 'GET /v1/quotas', 'GET /v1/usage',
      'POST /v1/crawl', 'POST /v1/extract', 'POST /v1/map', 'POST /v1/scrape', 'POST /v1/search',
    ].sort());
  });

  it('publica a documentação OpenAPI 3.1', () => {
    const spec = openapiDocument();
    expect(spec.openapi).toBe('3.1.0');
    expect(Object.keys(spec.paths)).toEqual(expect.arrayContaining(['/search', '/crawl', '/scrape', '/extract', '/map']));
  });

  it('responde search com envelope normalizado e custo zero', async () => {
    const { invoke } = harness();
    const { state } = await invoke('POST', '/v1/search', { query: 'Remote software engineering opportunities' });
    expect(state.code).toBe(200);
    expect(state.body).toMatchObject({ provider: 'tavily', total: 1, cached: false, cost: 0 });
    expect((state.body as { results: unknown[] }).results).toHaveLength(1);
    expect(state.headers['X-Free-Cost']).toBe('0');
  });

  it('exige custo zero e estratégia free-only', async () => {
    const { invoke } = harness();
    await expect(invoke('POST', '/v1/search', { query: 'x', max_cost: 5 })).rejects.toThrow(/custo zero/i);
    await expect(invoke('POST', '/v1/search', { query: 'x', strategy: 'paid' })).rejects.toBeTruthy();
  });

  it('devolve 429 quando a cota do consumidor se esgota', async () => {
    const { invoke } = harness({ authenticate: () => 'acc-abcdefgh12345678', reserve: async () => false });
    const { state } = await invoke('POST', '/v1/search', { query: 'x' });
    expect(state.code).toBe(429);
    expect(state.body).toMatchObject({ code: 'DAILY_SEARCH_QUOTA_EXHAUSTED', cost: 0 });
    expect(state.headers['Retry-After']).toBeDefined();
  });

  it('expõe provedores com capacidades e ordem de roteamento', async () => {
    const { invoke } = harness({ inventory: async () => [
      { name: 'tavily', status: 'available', eligible: true, healthy: true, quota: { remaining: 80, limit: 100 } },
      { name: 'duckduckgo', status: 'available', eligible: true, healthy: true, quota: {} },
    ] });
    const { state } = await invoke('GET', '/v1/providers');
    const body = state.body as { count: number; providers: Array<{ name: string; capabilities: string[] }>; routing: Record<string, string[]> };
    expect(body.count).toBe(2);
    expect(body.providers.find(p => p.name === 'tavily')!.capabilities).toEqual(['search', 'crawl', 'extract']);
    expect(body.routing.extract).toContain('tavily');
  });

  it('protege o consumo por consumidor', async () => {
    const { invoke } = harness({ authenticate: request => (request.headers.authorization ? 'acc-1' : 'hub') });
    await expect(invoke('GET', '/v1/usage')).rejects.toThrow(/consumidor/i);
    const { state } = await invoke('GET', '/v1/usage', undefined, { authorization: 'Bearer fsh_x' });
    expect(state.body).toMatchObject({ consumer: 'acc-1' });
  });

  it('captura e estrutura páginas sem custo', async () => {
    const html = '<html><head><title>Doc</title><meta name="description" content="d"></head>'
      + '<body><h1>Título</h1><a href="/a">a</a><a href="https://other.com/b">b</a><p>texto</p></body></html>';
    const { invoke } = harness({ fetchText: async (url) => ({ status: 200, text: html, url }) });
    const scrape = await invoke('POST', '/v1/scrape', { url: 'https://ex.com' });
    expect(scrape.state.body).toMatchObject({ title: 'Doc', cost: 0 });
    const extract = await invoke('POST', '/v1/extract', { url: 'https://ex.com' });
    expect((extract.state.body as { headings: string[] }).headings).toContain('Título');
    const map = await invoke('POST', '/v1/map', { url: 'https://ex.com' });
    expect((map.state.body as { urls: string[] }).urls).toEqual(expect.arrayContaining(['https://ex.com/a']));
  });
});
