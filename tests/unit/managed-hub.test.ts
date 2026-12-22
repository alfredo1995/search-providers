import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createServer } from '@/api/server';
import { ProviderFactory } from '@/providers/factory';
import { normalizeSourceUrl } from '@/discovery/engine';
import { FirecrawlSearchProvider } from '@/adapters/firecrawl-adapter';
import { TavilySearchProvider } from '@/adapters/tavily-adapter';
import { YouComSearchProvider } from '@/adapters/youcom-adapter';
import { LangSearchProvider } from '@/adapters/langsearch-adapter';
import { SocialCrawlProvider } from '@/adapters/socialcrawl-adapter';
import { ApishProvider } from '@/adapters/apish-adapter';
import axios from 'axios';
import type { AppConfig, ProviderConfig, SearchQuery } from '@/types';

const consumer = { authorization: 'Bearer consumer-test-key' };
const provider = (name: string, priority: number): ProviderConfig =>
  ({ name, priority, enabled: true, maxRetries: 0, timeoutMs: 1000 });
const providers = {
  duckduckgo: provider('duckduckgo', 1), firecrawl: provider('firecrawl', 2),
  brave: { ...provider('brave', 0), apiKey: 'local-fake', monthlyQuota: 100 },
  rss: provider('rss', 3),
};

function extractSessionCookie(setCookie: string | string[] | undefined): string | undefined {
  const arr = Array.isArray(setCookie) ? setCookie : [setCookie];
  const cookie = arr.find(c => c.startsWith('fsh_admin_session='));
  return cookie?.split(';')[0];
}

describe('HTTP e operação persistente do Hub', () => {
  let directory: string;
  let server: Awaited<ReturnType<typeof createServer>>;
  let config: Partial<AppConfig>;
  const search = (query: string, options = {}) => server.inject({
    method: 'POST', url: '/api/search', headers: consumer, payload: { query, options },
  });

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'fsh-managed-'));
    process.env.ADMIN_USERNAME = 'admin';
    process.env.ADMIN_PASSWORD = 'FreeSearchHub2026!Admin';
    process.env.ADMIN_API_KEY = 'administrator-test-key-32-chars-minimum';
    config = {
      databaseUrl: `sqlite:${join(directory, 'data.db')}`,
      server: { host: '127.0.0.1', port: 3000, nodeEnv: 'test', logLevel: 'silent', apiKey: 'consumer-test-key', adminApiKey: 'administrator-test-key-32-chars-minimum' },
      providers,
      fallback: { providers: [], maxFallbacks: 4, cooldownMs: 1500, respectRetryAfter: true },
    };
  });

  afterEach(async () => {
    await server?.close();
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    delete process.env.ADMIN_USERNAME;
    delete process.env.ADMIN_PASSWORD;
    delete process.env.ADMIN_API_KEY;
    await rm(directory, { recursive: true, force: true });
  });

  const registration = (username: string) => ({
    method: 'POST' as const, url: '/api/register',
    payload: { username, project: 'Documentação oficial', password: 'acceptance-in-isolated-storage' },
  });
  const registerAccount = async (username: string) => {
    const reply = await server.inject(registration(username));
    expect(reply.statusCode).toBe(201);
    return { cookie: extractSessionCookie(reply.headers['set-cookie']), key: reply.json().apiKey as string };
  };

  it('entrega a chave assim que cadastra, inicializa o projeto e persiste a identidade sem revelar a chave depois', async () => {
    server = await createServer(config);
    const { cookie, key } = await registerAccount('onboarding-aceite');
    const state = await server.inject({ url: '/api/account', headers: { cookie } });
    expect(state.json()).toMatchObject({
      id: 'onboarding-aceite', hasKey: true, keyCreatedAt: expect.any(String),
      keyHint: 'fsh_••••' + key.slice(-4),
      project: { id: 'onboarding-aceite', consumerId: 'onboarding-aceite', autoQueries: true, nextRun: expect.any(String) },
      quota: { used: 0, limit: 20, remaining: 20, resetAt: expect.any(String) },
      metrics: { totalSearches: 0 }, history: [], sources: { total: 0 },
    });
    expect(state.body).not.toContain(key);
    const authorization = 'Bearer ' + key;
    const metrics = await server.inject({ url: '/api/metrics', headers: { authorization } });
    expect(metrics.statusCode).toBe(200);
    await server.close();
    server = await createServer(config);
    const login = await server.inject({ ...registration('onboarding-aceite'), url: '/api/login',
      payload: { username: 'onboarding-aceite', password: 'acceptance-in-isolated-storage' } });
    expect(login.statusCode).toBe(200);
    const connection = await server.inject({ method: 'POST', url: '/api/account/connection',
      headers: { cookie: extractSessionCookie(login.headers['set-cookie']) }, payload: { apiKey: key } });
    expect(connection.json()).toMatchObject({ consumer: 'onboarding-aceite', authentication: 'api_key' });
  });

  it('serializa cadastros concorrentes do mesmo usuário sem duplicar a conta ou o projeto', async () => {
    server = await createServer(config);
    const results = await Promise.all([server.inject(registration('mesma-conta')), server.inject(registration('mesma-conta'))]);
    expect(results.map(row => row.statusCode).sort()).toEqual([201, 409]);
    const catalog = await server.inject({ url: '/api/discovery/projects',
      headers: { authorization: 'Bearer administrator-test-key-32-chars-minimum' } });
    expect(catalog.json().projects.filter((row: { id: string }) => row.id === 'mesma-conta')).toHaveLength(1);
  });

  it('reserva o projeto existente quando seu identificador coincide com um novo cadastro', async () => {
    server = await createServer(config);
    const seed = await server.inject({ method: 'PUT', url: '/api/discovery/projects',
      headers: { authorization: 'Bearer administrator-test-key-32-chars-minimum' },
      payload: { id: 'conta-reservada', topic: 'Projeto legado', queries: ['preservar legado'] } });
    expect(seed.statusCode).toBe(200);
    expect((await server.inject(registration('conta-reservada'))).statusCode).toBe(409);
    const catalog = await server.inject({ url: '/api/discovery/projects',
      headers: { authorization: 'Bearer administrator-test-key-32-chars-minimum' } });
    expect(catalog.json().projects).toContainEqual(expect.objectContaining({ id: 'conta-reservada', topic: 'Projeto legado' }));
  });

  it('permite rotacionar somente a chave da própria conta e preserva a autenticação de outro consumidor', async () => {
    server = await createServer(config);
    const older = await registerAccount('rotacao-isolada');
    const other = await registerAccount('outra-conta');
    const check = (key: string) => server.inject({ url: '/api/metrics', headers: { authorization: 'Bearer ' + key } });
    const rotate = await server.inject({ method: 'POST', url: '/api/account/key', headers: { cookie: older.cookie }, payload: { replace: true } });
    expect(rotate.statusCode).toBe(200);
    expect((await check(older.key)).statusCode).toBe(401);
    expect((await check(rotate.json().apiKey)).statusCode).toBe(200);
    expect((await check(other.key)).statusCode).toBe(200);
  });

  it('representa o catálogo completo e distingue conexão sem chave, configuração adicional, custo e provedor desconhecido', async () => {
    config.server = { ...config.server!, zeroCostOnly: true };
    delete config.providers;
    const original = ProviderFactory.createProvider.bind(ProviderFactory);
    vi.spyOn(ProviderFactory, 'createProvider').mockImplementation((name, adapterConfig) => {
      const adapter = original(name, adapterConfig);
      if (name === 'hackernews') vi.spyOn(adapter, 'search').mockResolvedValue({
        results: [{ id: 'public-story', title: 'Typescript', url: 'https://example.org/story', provider: name, source: 'web' }],
        provider: name, query: 'Typescript', tookMs: 1, totalResults: 1, page: 1, perPage: 1, fromCache: false,
      });
      return adapter;
    });
    server = await createServer(config);
    const { cookie } = await registerAccount('catalogo-aceite');
    const call = (payload: object) => server.inject({ method: 'POST', url: '/api/account/connect-provider', headers: { cookie }, payload });
    const catalog = await server.inject({ url: '/api/account/provider-catalog', headers: { cookie } });
    const entries = catalog.json().providers;
    expect(entries).toHaveLength(53);
    expect(entries).toContainEqual(expect.objectContaining({ name: 'rss', mode: 'none', requiresSource: true }));
    expect((await call({ provider: 'rss' })).json()).toMatchObject({ success: false, saved: false, status: 'configuration_required' });
    expect((await call({ provider: 'apify' })).json()).toMatchObject({ success: false, saved: false, status: 'configuration_required' });
    expect((await call({ provider: 'other', providerName: 'Desconhecido' })).json()).toMatchObject({ success: false, status: 'unsupported' });
    expect((await call({ provider: 'other', providerName: 'Hacker News' })).json())
      .toMatchObject({ success: true, provider: 'hackernews', status: 'available', test: { count: 1 } });
    expect((await server.inject({ url: '/api/account', headers: { cookie } })).json().quota.used).toBe(1);
  });

  it('permite uma conta de provedor compartilhada e bloqueia acesso após revogação', async () => {
    config.server = { ...config.server!, zeroCostOnly: true };
    delete config.providers;
    const original = ProviderFactory.createProvider.bind(ProviderFactory);
    vi.spyOn(ProviderFactory, 'createProvider').mockImplementation((name, adapterConfig) => {
      const adapter = original(name, adapterConfig);
      if (name === 'hackernews') vi.spyOn(adapter, 'search').mockResolvedValue({
        results: [{ id: 'account-result', title: 'TypeScript', url: 'https://example.org/account', provider: name, source: 'web' }],
        provider: name, query: 'TypeScript', tookMs: 1, totalResults: 1, page: 1, perPage: 1, fromCache: false,
      });
      return adapter;
    });
    server = await createServer(config);
    const admin = { authorization: 'Bearer administrator-test-key-32-chars-minimum' };
    const created = await server.inject({ method: 'POST', url: '/api/admin/accounts', headers: admin, payload: {
      provider: 'hackernews', ownerId: 'owner', ownerName: 'Owner', accountName: 'Owner Hacker News',
      allowedProjects: ['account-consumer'], zeroCostConfirmed: true,
    } });
    expect(created.statusCode).toBe(200);
    expect(created.json()).toMatchObject({ registered: true, account: expect.objectContaining({
      provider: 'hackernews', visibility: 'PRIVATE', hasCredential: false,
    }) });
    expect(created.body).not.toContain('credentialEncrypted');
    const { cookie } = await registerAccount('account-consumer');
    const query = await server.inject({ method: 'POST', url: '/api/search', headers: { cookie },
      payload: { query: 'TypeScript', options: { provider: 'hackernews', accountId: created.json().account.id } } });
    expect(query.statusCode).toBe(200);
    expect(query.json().execution).toMatchObject({ accountId: created.json().account.id, credentialScope: 'account' });
    const other = await registerAccount('other-consumer');
    const denied = await server.inject({ method: 'POST', url: '/api/search', headers: { cookie: other.cookie },
      payload: { query: 'TypeScript', options: { provider: 'hackernews', accountId: created.json().account.id } } });
    expect(denied.statusCode).toBe(503);
    const revoked = await server.inject({ method: 'POST', url: `/api/admin/accounts/${created.json().account.id}/revoke`, headers: admin });
    expect(revoked.statusCode).toBe(200);
    expect(revoked.json().status).toBe('blocked');
    const after = await server.inject({ method: 'POST', url: '/api/search', headers: { cookie },
      payload: { query: 'TypeScript', options: { provider: 'hackernews', accountId: created.json().account.id } } });
    expect(after.statusCode).toBe(503);
  });

  it('registra falhas de autenticação, transitoriedade e política de custo sem reportar sucesso ou revelar credenciais', async () => {
    vi.stubEnv('BYOK_ENCRYPTION_KEY', 'test-only-cryptographic-secret-0123456789');
    config.server = { ...config.server!, zeroCostOnly: true };
    config.providers = { ...providers, langsearch: provider('langsearch', 4) };
    const original = ProviderFactory.createProvider.bind(ProviderFactory);
    const failures: Record<string, string> = {
      'invalid-credential': 'Authentication failed (401)',
      'temporary-upstream': 'HTTP 503',
      'unverified-billing': 'Limite PAYGO zero sem confirmação',
    };
    vi.spyOn(ProviderFactory, 'createProvider').mockImplementation((name, adapterConfig) => {
      const adapter = original(name, adapterConfig);
      if (name === 'langsearch') vi.spyOn(adapter, 'search').mockImplementation(async () => {
        const key = adapter.getConfig().apiKey ?? '';
        throw new Error(failures[key] + ' ' + key);
      });
      return adapter;
    });
    server = await createServer(config);
    const { cookie } = await registerAccount('falhas-aceite');
    for (const [apiKey, status] of [['invalid-credential', 'auth_error'], ['temporary-upstream', 'temporary_error'],
      ['unverified-billing', 'cost_blocked']]) {
      const reply = await server.inject({ method: 'POST', url: '/api/account/connect-provider',
        headers: { cookie }, payload: { provider: 'langsearch', apiKey } });
      expect(reply.json()).toMatchObject({ success: false, saved: true, status });
      expect(reply.body).not.toContain(apiKey);
      const list = await server.inject({ url: '/api/account/providers', headers: { cookie } });
      expect(list.json().providers).toContainEqual(expect.objectContaining({ status, available: false, hasKey: true }));
      expect(list.body).not.toContain(apiKey);
    }
    const blocked = await server.inject({ method: 'POST', url: '/api/account/connect-provider',
      headers: { cookie }, payload: { provider: 'brave' } });
    expect(blocked.json()).toMatchObject({ success: false, saved: false, status: 'cost_blocked' });
    expect((await server.inject({ url: '/api/account', headers: { cookie } })).json().quota.used).toBe(3);
  });

  it('preserva o histórico e a preferência do consumidor após desativar e remover seu provedor', async () => {
    config.server = { ...config.server!, zeroCostOnly: true };
    delete config.providers;
    const original = ProviderFactory.createProvider.bind(ProviderFactory);
    vi.spyOn(ProviderFactory, 'createProvider').mockImplementation((name, adapterConfig) => {
      const adapter = original(name, adapterConfig);
      if (name === 'hackernews') vi.spyOn(adapter, 'search').mockResolvedValue({
        results: [{ id: 'hn-result', title: 'TypeScript', url: 'https://news.ycombinator.com/item?id=1', provider: name, source: 'web' }],
        provider: name, query: 'TypeScript', tookMs: 1, totalResults: 1, page: 1, perPage: 1, fromCache: false,
      });
      return adapter;
    });
    server = await createServer(config);
    const { cookie } = await registerAccount('provedor-proprio');
    const headers = { cookie };
    const providerRoute = '/api/account/providers/hackernews';
    const connected = await server.inject({ method: 'POST', url: '/api/account/connect-provider', headers,
      payload: { provider: 'hackernews' } });
    expect(connected.json()).toMatchObject({ status: 'available' });
    expect((await server.inject({ method: 'PUT', url: '/api/account/provider-preference', headers,
      payload: { preference: 'personal_only' } })).statusCode).toBe(200);
    const query = await server.inject({ method: 'POST', url: '/api/search', headers,
      payload: { query: 'TypeScript', options: { provider: 'hackernews' } } });
    expect(query.json()).toMatchObject({ execution: { credentialScope: 'personal', channel: 'dashboard' } });
    const change = (payload: object) => server.inject({ method: 'PUT', url: providerRoute, headers, payload });
    expect((await change({ enabled: false })).json().providers[0]).toMatchObject({ enabled: false, status: 'disabled' });
    expect((await change({ enabled: true })).json().providers[0]).toMatchObject({ enabled: true, status: 'available' });
    expect((await change({ remove: true })).json().providers).toEqual([]);
    await server.close();
    server = await createServer(config);
    expect((await server.inject({ url: '/api/account/providers', headers })).json()).toMatchObject({
      preference: 'personal_only', providers: [],
    });
    const account = await server.inject({ url: '/api/account', headers });
    expect(account.json()).toMatchObject({ quota: { used: 2 }, metrics: { totalSearches: 1 },
      history: [expect.objectContaining({ id: query.json().execution.id, provider: 'hackernews' })] });
  });

  it('isola projeto, fontes, histórico e cota do Discovery entre contas do onboarding', async () => {
    server = await createServer(config);
    const owner = { cookie: (await registerAccount('descoberta-propria')).cookie };
    const guest = { cookie: (await registerAccount('descoberta-isolada')).cookie };
    const id = 'descoberta-propria';
    const status = (headers: typeof owner) => server.inject({ url: '/api/discovery/status?project=' + id, headers });
    const run = (headers: typeof owner) => server.inject({ method: 'POST', url: '/api/discovery/run', headers,
      payload: { project: id } });
    expect((await status(owner)).json().projects).toMatchObject([{ id, consumerId: id }]);
    expect((await status(guest)).json()).toMatchObject({ projects: [], runs: { items: [] } });
    expect((await run(guest)).statusCode).toBe(404);
    expect((await server.inject({ url: '/api/sources?project=' + id, headers: guest })).json()).toMatchObject({ items: [], total: 0 });
    expect((await server.inject({ url: '/api/account', headers: guest })).json()).toMatchObject({
      project: { id: 'descoberta-isolada' }, quota: { used: 0 }, metrics: { totalSearches: 0 }, history: [],
    });
    expect((await server.inject({ url: '/api/account', headers: owner })).json().quota.used).toBe(0);
  });

  it('isola chaves próprias, reutiliza o motor no fallback e registra a pesquisa por chave externa', async () => {
    vi.stubEnv('BYOK_ENCRYPTION_KEY', 'test-only-cryptographic-secret-0123456789');
    config.providers = { ...providers, langsearch: provider('langsearch', 3) };
    const original = ProviderFactory.createProvider.bind(ProviderFactory);
    const sent: string[] = [];
    const credential = 'langsearch-secret-for-only-one-consumer';
    vi.spyOn(ProviderFactory, 'createProvider').mockImplementation((name, originalConfig) => {
      const mock = original(name, originalConfig);
      vi.spyOn(mock, 'search').mockImplementation(async query => {
        if (name === 'langsearch') {
          sent.push(mock.getConfig().apiKey!);
          if (query.query === 'fallback') throw new Error('Timeout');
        }
        return { results: [{ id: 'r1', title: 'Documentação', url: 'https://typescriptlang.org/docs/', snippet: 'TypeScript', provider: name, source: 'web' }],
          provider: name, query: query.query, tookMs: 1, totalResults: 1, page: 1, perPage: 1, fromCache: false };
      });
      return mock;
    });
    server = await createServer(config);
    const register = async (username: string, remoteAddress: string) => {
      const response = await server.inject({ method: 'POST', url: '/api/register', remoteAddress,
        payload: { username, project: username, password: 'example-password-strong' } });
      expect(response.statusCode).toBe(201);
      return { cookie: extractSessionCookie(response.headers['set-cookie']) };
    };
    const alice = await register('auditoria-a', '192.0.2.10');
    const bob = await register('auditoria-b', '192.0.2.11');
    const put = (url: string, payload: object) => server.inject({ method: 'PUT', url, headers: alice, payload });
    const own = '/api/account/providers/langsearch';
    const draft = await server.inject({ method: 'POST', url: own + '/test', headers: alice, payload: { apiKey: credential } });
    expect(draft.json()).toMatchObject({ success: true, count: 1 });
    const saved = await put(own, { apiKey: credential });
    expect(saved.statusCode).toBe(200);
    expect(saved.body).not.toContain(credential);
    expect((await put('/api/account/providers/brave', { apiKey: credential })).statusCode).toBe(422);
    expect((await server.inject({ url: '/api/account/providers', headers: bob })).json().providers).toEqual([]);
    expect((await put('/api/account/provider-preference', { preference: 'prefer_personal' })).statusCode).toBe(200);
    const key = await server.inject({ method: 'POST', url: '/api/account/key', headers: alice, payload: { replace: true } });
    const token = key.json().apiKey;
    const check = await server.inject({ method: 'POST', url: '/api/account/connection', headers: alice, payload: { apiKey: token } });
    expect(check.json()).toMatchObject({ consumer: 'auditoria-a', authentication: 'api_key' });
    const execute = (query: string) => server.inject({ method: 'POST', url: '/api/search',
      headers: { authorization: 'Bearer ' + token }, payload: { query } });
    expect((await execute('success')).json()).toMatchObject({ provider: 'langsearch',
      execution: { credentialScope: 'personal', channel: 'external' } });
    const fallback = (await execute('fallback')).json();
    expect(fallback.provider).not.toBe('langsearch');
    expect(fallback.execution.fallbacks).toBeGreaterThan(0);
    expect(sent).toEqual([credential, credential, credential]);
    expect((await server.inject({ url: '/api/account', headers: alice })).json()).toMatchObject({
      quota: { used: 3 }, external: { active: true }, personalActive: 1,
    });
    await server.close();
    server = await createServer(config);
    const persisted = (await server.inject({ url: '/api/account/providers', headers: alice })).json();
    expect(persisted.providers[0]).toMatchObject({ provider: 'langsearch', hasKey: true, quota: { daily: { used: 3 } } });
    expect((await put(own, { remove: true })).json().providers).toEqual([]);
  });

  it('valida a sessão administrativa via cookie', async () => {
    server = await createServer(config);
    const url = '/api/admin/session';
    // Sem sessão - não autenticado
    expect((await server.inject({ url })).statusCode).toBe(200);
    expect((await server.inject({ url })).json()).toEqual({ authenticated: false });
    // Login com credenciais corretas
    const login = await server.inject({
      method: 'POST', url: '/api/admin/login',
      payload: { username: 'admin', password: 'FreeSearchHub2026!Admin' }
    });
    expect(login.statusCode).toBe(200);
    expect(login.json()).toEqual({ authenticated: true, username: 'admin', sessionToken: expect.any(String) });
    const cookie = extractSessionCookie(login.headers['set-cookie']);
    expect(cookie).toBeDefined();
    // Sessão válida com cookie
    const verified = await server.inject({ url, headers: { cookie } });
    expect(verified.statusCode).toBe(200);
    expect(verified.json()).toEqual({ authenticated: true, username: 'admin', role: 'admin' });
    expect(verified.headers['cache-control']).toBe('no-store');
    expect((await server.inject({ url: '/api/discovery/projects', headers: { cookie } })).statusCode).toBe(200);
    const exchange = await server.inject({ method: 'POST', url, headers: { authorization: 'Bearer ' + config.server!.adminApiKey } });
    expect(exchange.statusCode).toBe(200);
    expect(extractSessionCookie(exchange.headers['set-cookie'])).toBeDefined();
    // Logout
    const logout = await server.inject({ method: 'POST', url: '/api/admin/logout', headers: { cookie } });
    expect(logout.statusCode).toBe(200);
    expect(logout.json()).toEqual({ success: true });
    const logoutCookie = extractSessionCookie(logout.headers['set-cookie']);
    // Após logout - não autenticado
    const afterLogout = await server.inject({ url, headers: { cookie: logoutCookie } });
    expect(afterLogout.json()).toEqual({ authenticated: false });
    for (const asset of ['/app.js', '/styles.css', '/login.html', '/consumer-login']) {
      expect((await server.inject({ url: asset })).headers['cache-control']).toBe('no-cache');
    }
  });

  it('registra os tokens do LangSearch e pede somente os snippets', async () => {
    const adapter = new LangSearchProvider();
    adapter.updateConfig({ ...provider('langsearch', 1), apiKey: 'example-langsearch-key' });
    const outgoing = vi.spyOn(adapter['client'], 'request').mockResolvedValue({ data: {
      code: 200, data: { webPages: { value: [{ name: 'Node', url: 'https://nodejs.org', snippet: 'Docs' }] } },
      usage: { input_tokens: 3, output_tokens: 25 },
    } });
    const result = await adapter.search({ query: 'Node.js', options: { maxResults: 3 } });
    expect(result).toMatchObject({ usage: { tokens: 28 }, results: [{ url: 'https://nodejs.org', snippet: 'Docs' }] });
    expect(outgoing).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ contents: { text: false }, count: 3 }) }));
  });

  it('confirma a recarga desligada e limita a API.SH a uma página de créditos gratuitos', async () => {
    const adapter = new ApishProvider();
    adapter.updateConfig({ ...provider('apish', 1), apiKey: 'apish-test-key', verifyFreeAccount: true });
    const status = { free_credits: 1000, payg_credits: 0, plan_credits: 0, plan: null, unlimited: false };
    const mcp = (auto_topup: object | null) => ({ data: { id: 1, result: { structuredContent: { ...status, auto_topup } } } });
    const request = vi.spyOn(adapter['client'], 'request').mockResolvedValueOnce(mcp({ enabled: true }));
    await expect(adapter.search({ query: 'TypeScript' })).rejects.toThrow(/recarga/);
    expect(request).toHaveBeenCalledTimes(1);
    request.mockResolvedValueOnce(mcp(null)).mockResolvedValueOnce({ data: { credits_used: 3,
      results: [{ title: 'TypeScript', url: 'https://www.typescriptlang.org/docs/', snippet: 'Official docs' }] } });
    const search = await adapter.search({ query: 'TypeScript', options: { maxResults: 20 } });
    expect(request.mock.calls[2]?.[0]).toMatchObject({ url: '/google/v1/search', params: { limit: 10, fast: true },
      maxRedirects: 0 });
    expect(search).toMatchObject({ usage: { credits: 3 }, results: [{ url: 'https://www.typescriptlang.org/docs/' }] });
  });

  it('cadastra uma conta, isola a chave e registra feedback idempotente', async () => {
    const factory = ProviderFactory.createProvider.bind(ProviderFactory);
    vi.spyOn(ProviderFactory, 'createProvider').mockImplementation((name, config) => {
      const adapter = factory(name, config);
      adapter.search = async ({ query }) => ({
        results: [{ id: 'sample', title: 'TypeScript Docs', url: 'https://www.typescriptlang.org/docs/', snippet: 'Referência', source: 'web', provider: name }],
        provider: name, query, tookMs: 1, page: 1, perPage: 1, fromCache: false,
      });
      return adapter;
    });
    server = await createServer(config);
    const payload = { username: 'sample-project', project: 'Sample project', password: 'a-local-test-password' };
    const signup = await server.inject({ method: 'POST', url: '/api/register', payload });
    expect(signup.statusCode).toBe(201);
    const cookie = extractSessionCookie(signup.headers['set-cookie']);
    expect(cookie).toBeDefined();
    expect((await server.inject({ url: '/api/admin/dashboard', headers: { cookie } })).statusCode).toBe(401);
    const login = await server.inject({ method: 'POST', url: '/api/login', payload: { username: payload.username, password: payload.password } });
    expect(login.json()).toMatchObject({ role: 'account', authenticated: true });
    const issue = await server.inject({ method: 'POST', url: '/api/account/key', headers: { cookie }, payload: { replace: true } });
    const headers = { authorization: 'Bearer ' + issue.json().apiKey };
    const response = await server.inject({ method: 'POST', url: '/api/search', headers,
      payload: { query: 'TypeScript docs', options: { provider: 'duckduckgo' } } });
    const result = response.json();
    const body = { searchId: result.execution.id, url: result.results[0].url, status: 'converted' };
    const feedback = () => server.inject({ url: '/api/feedback', method: 'POST', headers, payload: body });
    expect((await feedback()).statusCode).toBe(200);
    expect((await feedback()).statusCode).toBe(200);
    expect((await server.inject({ url: '/api/feedback', method: 'POST', headers, payload: { ...body, url: 'https://example.org/' } })).statusCode).toBe(404);
    expect((await server.inject({ url: '/api/metrics', headers })).json()).toMatchObject({
      totalSearches: 1, searchesByConsumer: { 'sample-project': 1 }, feedback: { accepted: 1, evaluated: 1 },
    });
    expect((await server.inject({ url: '/api/account', headers: { cookie } })).json()).toMatchObject({
      id: 'sample-project', quota: { used: 1, remaining: 19 },
    });
    expect((await server.inject({ url: '/api/account', headers })).statusCode).toBe(401);
  });

  it('autoriza uma chave temporária sem substituir a chave do consumidor', async () => {
    server = await createServer(config);
    const authorization = { authorization: 'Bearer ' + config.server!.adminApiKey };
    const created = await server.inject({ method: 'POST', url: '/api/admin/consumers', headers: authorization,
      payload: { id: 'jobs', label: 'Jobs' } });
    const url = '/api/admin/consumers/jobs/validation-key';
    const issue = await server.inject({ method: 'POST', url, headers: authorization });
    expect(issue.statusCode).toBe(200);
    const scoped = { authorization: 'Bearer ' + issue.json().apiKey };
    expect((await server.inject({ url: '/api/metrics', headers: scoped })).json().totalSearches).toBe(0);
    expect((await server.inject({ url: '/api/admin/dashboard', headers: scoped })).statusCode).toBe(403);
    expect((await server.inject({ method: 'POST', url, headers: authorization })).statusCode).toBe(409);
    vi.spyOn(Date, 'now').mockReturnValue(Date.parse(issue.json().expiresAt) + 1);
    expect((await server.inject({ url: '/api/metrics', headers: scoped })).statusCode).toBe(401);
    expect((await server.inject({
      url: '/api/metrics', headers: { authorization: 'Bearer ' + created.json().apiKey },
    })).statusCode).toBe(200);
  });

  it('define a senha de um consumidor e isola seu acesso às próprias informações', async () => {
    server = await createServer(config);
    const authorization = { authorization: 'Bearer ' + config.server!.adminApiKey };
    for (const [id, label] of [['jobs', 'Jobs'], ['poker', 'Poker']] as const) {
      expect((await server.inject({ method: 'POST', url: '/api/admin/consumers', headers: authorization,
        payload: { id, label } })).statusCode).toBe(200);
    }
    const projects = [
      { id: 'jobs-fontes', consumerId: 'jobs', topic: 'Vagas', queries: ['vagas remotas'], intervalMinutes: null },
      { id: 'poker-fontes', consumerId: 'poker', topic: 'Freerolls', queries: ['freerolls'], intervalMinutes: null },
    ];
    for (const project of projects) {
      expect((await server.inject({ method: 'PUT', url: '/api/discovery/projects', headers: authorization,
        payload: project })).statusCode).toBe(200);
    }
    const password = 'senha-do-consumidor-jobs';
    expect((await server.inject({ method: 'PUT', url: '/api/admin/consumers/jobs/password',
      payload: { password } })).statusCode).toBe(401);
    expect((await server.inject({ method: 'PUT', url: '/api/admin/consumers/jobs/password', headers: authorization,
      payload: { password } })).json()).toMatchObject({ id: 'jobs', passwordSet: true });
    expect((await server.inject({ method: 'PUT', url: '/api/admin/consumers/poker/password', headers: authorization,
      payload: { password: 'senha-do-consumidor-poker' } })).statusCode).toBe(200);
    const loginHttp = await server.inject({ method: 'POST', url: '/api/login',
      headers: { 'x-forwarded-proto': 'http' }, payload: { username: 'jobs', password } });
    expect(loginHttp.json()).toMatchObject({ role: 'account', authenticated: true });
    expect(String(loginHttp.headers['set-cookie'])).not.toContain('Secure');
    const login = await server.inject({ method: 'POST', url: '/api/login', headers: { 'x-forwarded-proto': 'https' },
      payload: { username: 'jobs', password } });
    expect(String(login.headers['set-cookie'])).toContain('Secure');
    const cookie = extractSessionCookie(login.headers['set-cookie']);
    expect(cookie).toBeDefined();
    expect((await server.inject({ url: '/api/account', headers: { cookie } })).json())
      .toMatchObject({ id: 'jobs', label: 'Jobs' });
    for (const url of ['/api/admin/settings', '/api/admin/consumers', '/api/admin/dashboard']) {
      expect((await server.inject({ url, headers: { cookie } })).statusCode).toBe(401);
    }
    expect((await server.inject({ method: 'PUT', url: '/api/admin/consumers/poker/password', headers: { cookie },
      payload: { password: 'outra-senha-de-consumidor' } })).statusCode).toBe(401);
    const status = await server.inject({ url: '/api/discovery/status', headers: { cookie } });
    expect(status.json().projects.map((row: { id: string }) => row.id)).toEqual(['jobs-fontes']);
    expect((await server.inject({ url: '/api/sources?project=poker-fontes', headers: { cookie } })).json())
      .toMatchObject({ total: 0 });
    expect((await server.inject({ method: 'POST', url: '/api/login',
      payload: { username: 'jobs', password: 'senha-errada-de-consumidor' } })).statusCode).toBe(401);
    expect((await server.inject({ method: 'POST', url: '/api/admin/session',
      headers: { 'x-hub-local': '1' } })).statusCode).toBe(403);
  });

  it('bloqueia a pesquisa SocialCrawl sem comprovar recarga desligada e saldo', async () => {
    const adapter = new SocialCrawlProvider();
    adapter.updateConfig({ ...provider('socialcrawl', 1), apiKey: 'example-socialcrawl-key', verifyFreeAccount: true });
    const outgoing = vi.spyOn(adapter['client'], 'request');
    const balance = vi.spyOn(axios, 'get');
    balance.mockResolvedValue({ data: { data: { balance: 80, auto_recharge: { enabled: false, has_card: true } } } });
    await expect(adapter.search({ query: 'Node.js' })).rejects.toThrow('sem bloqueio');
    balance.mockResolvedValue({ data: { data: { balance: 1, auto_recharge: { enabled: false, has_card: false } } } });
    await expect(adapter.search({ query: 'Node.js' })).rejects.toThrow('402');
    expect(outgoing).not.toHaveBeenCalled();
    balance.mockResolvedValue({ data: { data: { balance: 80, auto_recharge: { enabled: false, has_card: false } } } });
    outgoing.mockResolvedValue({ data: {
      data: { items: [{ page: { title: 'Node', url: 'https://nodejs.org', description: 'Docs' } }] }, credits_used: 2,
    } });
    expect(await adapter.search({ query: 'Node.js', options: { maxResults: 50 } }))
      .toMatchObject({ usage: { credits: 2 }, results: [{ url: 'https://nodejs.org' }] });
    expect(outgoing).toHaveBeenCalledWith(expect.objectContaining({ url: '/v1/web/search', params: expect.objectContaining({ limit: 10 }) }));
  });

  it('mantém inventário, autorização, fallback, cache e histórico coerentes após reiniciar', async () => {
    const factory = ProviderFactory.createProvider.bind(ProviderFactory);
    const mocked = new Map<string, ReturnType<typeof vi.fn>>();
    vi.spyOn(ProviderFactory, 'createProvider').mockImplementation((name, config) => {
      const adapter = factory(name, config);
      const search = vi.fn(async ({ query }: SearchQuery) => {
        if (name === 'duckduckgo' && query === 'fallback') throw new Error('Rate limited (429), retry after 30000ms');
        const result = { id: '1', title: 'Official result', url: 'https://example.com/docs', snippet: 'Docs', source: 'web', provider: name };
        return { results: [result, { ...result, id: '2', url: result.url + '?utm_source=feed' }],
          provider: name, query, tookMs: 1, page: 1, perPage: 2, fromCache: false };
      });
      adapter.search = search;
      mocked.set(name, search);
      return adapter;
    });
    server = await createServer(config);
    // Login admin
    const login = await server.inject({
      method: 'POST', url: '/api/admin/login',
      payload: { username: 'admin', password: 'FreeSearchHub2026!Admin' }
    });
    expect(login.statusCode).toBe(200);
    const adminSetCookie = login.headers['set-cookie'];
    const adminCookie = extractSessionCookie(adminSetCookie);
    const adminHeaders = { cookie: adminCookie };
    expect((await server.inject({ method: 'POST', url: '/api/providers/brave/enable' })).statusCode).toBe(401);
    expect((await server.inject({ method: 'POST', url: '/api/providers/brave/enable', headers: consumer })).statusCode).toBe(403);
    expect((await server.inject({ method: 'GET', url: '/api/admin/settings', headers: consumer })).statusCode).toBe(403);
    expect((await server.inject({ method: 'POST', url: '/api/admin/session', headers: { 'x-hub-local': '1', origin: 'https://example.com' } })).statusCode).toBe(403);
    expect((await search('invalid', { maxResults: 51 })).statusCode).toBe(400);
    const response = await search('fallback');
    expect(response.statusCode, response.body).toBe(200);
    expect(response.json()).toMatchObject({ provider: 'firecrawl', execution: { beforeDeduplication: 2, results: 1, fallbacks: 1 } });
    expect(response.json().execution.attempts.map((row: { status: string }) => row.status)).toEqual(['skipped', 'error', 'success']);
    expect(mocked.get('brave')).not.toHaveBeenCalled();
    expect(mocked.get('rss')).not.toHaveBeenCalled();

    const again = await search('fallback');
    expect(again.json()).toMatchObject({ fromCache: true, execution: { attempts: [], fallbacks: 0 } });
    expect(again.json().execution.id).not.toEqual(response.json().execution.id);

    const targeted = await search('fallback', { provider: 'firecrawl', timeRange: 'week' });
    expect(targeted.json()).toMatchObject({ fromCache: false, provider: 'firecrawl' });
    expect(targeted.json().execution.attempts).toHaveLength(1);
    expect(mocked.get('firecrawl')).toHaveBeenLastCalledWith(expect.objectContaining({
      options: expect.objectContaining({ timeRange: 'week', recencyDays: 7 }),
    }));
    const absent = await search('fallback', { provider: 'brave' });
    expect(absent.statusCode).toBe(503);
    expect(absent.json().execution.attempts).toHaveLength(1);

    const dashboard = (await server.inject({ url: '/api/admin/dashboard', headers: adminHeaders })).json();
    expect(dashboard.providers).toHaveLength(4);
    expect(dashboard.metrics).toMatchObject({ totalSearches: 4, successfulSearches: 3, failedSearches: 1,
      providerAttempts: 3, cachedSearches: 1, fallbacks: 1 });
    expect(dashboard.fallback.priorityReasons.firecrawl).toContain('Posição configurada');
    expect(dashboard.providers.find((row: { name: string }) => row.name === 'duckduckgo').quota.daily.used).toBe(1);
    expect((await server.inject({ method: 'PATCH', url: '/api/providers/duckduckgo', headers: adminHeaders,
      payload: { priority: 9, enabled: false } })).statusCode).toBe(200);
    expect((await server.inject({ method: 'PUT', url: '/api/admin/origins', headers: adminHeaders,
      payload: { origins: ['https://example.com'] } })).statusCode).toBe(200);
    expect((await server.inject({ url: '/api/health', headers: { origin: 'https://example.com' } })).headers['access-control-allow-origin']).toBe('https://example.com');
    await server.close();
    server = await createServer(config);
    // Login again after restart
    const login2 = await server.inject({
      method: 'POST', url: '/api/admin/login',
      payload: { username: 'admin', password: 'FreeSearchHub2026!Admin' }
    });
    const adminSetCookie2 = login2.headers['set-cookie'];
    const adminCookie2 = extractSessionCookie(adminSetCookie2);
    const adminHeaders2 = { cookie: adminCookie2 };
    const history = await server.inject({ url: '/api/history?provider=firecrawl&limit=1', headers: adminHeaders2 });
    expect(history.json()).toMatchObject({ total: 3, page: 1, limit: 1 });
    expect(history.json().items).toHaveLength(1);
    const inventory = (await server.inject({ url: '/api/providers', headers: consumer })).json().providers;
    expect(inventory).toContainEqual(expect.objectContaining({ name: 'duckduckgo', priority: 9, status: 'disabled' }));
    expect((await server.inject({ url: '/api/admin/settings', headers: adminHeaders2 })).json().allowedOrigins).toEqual(['https://example.com']);
  });

  it('bloqueia reservas simultâneas depois que uma tentativa falha e consome a cota', async () => {
    const factory = ProviderFactory.createProvider.bind(ProviderFactory);
    const attempted = vi.fn().mockRejectedValue(new Error('HTTP 503'));
    vi.spyOn(ProviderFactory, 'createProvider').mockImplementation((name, config) => {
      const adapter = factory(name, config);
      adapter.search = attempted;
      return adapter;
    });
    config.providers = { duckduckgo: { ...providers.duckduckgo, dailyQuota: 1, monthlyQuota: 4 } };
    server = await createServer(config);
    const first = search('one', { provider: 'duckduckgo' });
    const second = search('two', { provider: 'duckduckgo' });
    expect((await Promise.all([first, second])).map(row => row.statusCode)).toEqual([503, 503]);
    expect(attempted).toHaveBeenCalledTimes(1);
    const row = (await server.inject({ url: '/api/providers/quotas', headers: consumer })).json().quotas[0];
    expect(row).toMatchObject({ state: 'exhausted', daily: { used: 1, remaining: 0 }, monthly: { used: 1, remaining: 3 } });
  });

  it('atribui métricas à chave individual e preserva o cache compartilhado após reiniciar', async () => {
    const factory = ProviderFactory.createProvider.bind(ProviderFactory);
    const execute = vi.fn(async ({ query }: SearchQuery) => ({
      provider: 'duckduckgo', query, tookMs: 1, totalResults: 1, page: 1, perPage: 10, fromCache: false,
      results: [{ id: '1', title: 'Docs', url: 'https://example.org/docs', snippet: 'Docs', source: 'web' }],
    }));
    vi.spyOn(ProviderFactory, 'createProvider').mockImplementation((name, options) => {
      const adapter = factory(name, options);
      adapter.search = execute;
      return adapter;
    });
    config.providers = { duckduckgo: providers.duckduckgo };
    server = await createServer(config);
    // Login admin
    const login = await server.inject({
      method: 'POST', url: '/api/admin/login',
      payload: { username: 'admin', password: 'FreeSearchHub2026!Admin' }
    });
    expect(login.statusCode).toBe(200);
    const adminSetCookie = login.headers['set-cookie'];
    const adminCookie = extractSessionCookie(adminSetCookie);
    const adminHeaders = { cookie: adminCookie };
    const createConsumer = async (id: string) => {
      const result = await server.inject({
        method: 'POST', url: '/api/admin/consumers', headers: adminHeaders, payload: { id, label: id },
      });
      expect(result.statusCode).toBe(200);
      return { authorization: 'Bearer ' + result.json().apiKey };
    };
    const a = await createConsumer('consumer-a');
    const b = await createConsumer('consumer-b');
    expect((await server.inject({ url: '/api/admin/settings', headers: a })).statusCode).toBe(403);
    expect((await server.inject({ url: '/api/discovery/projects', headers: a })).statusCode).toBe(401);
    const registered = (await server.inject({ url: '/api/admin/consumers', headers: adminHeaders })).json().consumers;
    expect(registered).toHaveLength(2);
    expect(registered[0]).not.toHaveProperty('apiKey');
    expect(registered[0]).not.toHaveProperty('tokenHash');

    const query = { query: 'Documentação' };
    const first = await server.inject({ method: 'POST', url: '/api/search', headers: a, payload: query });
    expect(first.json()).toMatchObject({ fromCache: false, execution: { consumer: 'consumer-a' } });
    await server.close();
    server = await createServer(config);
    const second = await server.inject({ method: 'POST', url: '/api/search', headers: b, payload: query });
    expect(second.json()).toMatchObject({ fromCache: true, execution: { consumer: 'consumer-b' } });
    expect(execute).toHaveBeenCalledTimes(1);
    expect((await server.inject({ url: '/api/metrics', headers: b })).json())
      .toMatchObject({ totalSearches: 1, searchesByConsumer: { 'consumer-b': 1 } });
  });

  it('registra auditoria na remoção de consumidor e expõe analytics do dashboard', async () => {
    server = await createServer(config);
    const login = await server.inject({ method: 'POST', url: '/api/admin/login',
      payload: { username: 'admin', password: 'FreeSearchHub2026!Admin' } });
    const adminHeaders = { cookie: extractSessionCookie(login.headers['set-cookie']) };
    const created = await server.inject({ method: 'POST', url: '/api/admin/consumers', headers: adminHeaders,
      payload: { id: 'removable', label: 'Descartável' } });
    expect(created.statusCode).toBe(200);
    const removed = await server.inject({ method: 'PATCH', url: '/api/admin/consumers/removable',
      headers: adminHeaders, payload: { remove: true } });
    expect(removed.statusCode).toBe(200);
    const settings = (await server.inject({ url: '/api/admin/settings', headers: adminHeaders })).json();
    expect(settings.audit).toContainEqual(expect.objectContaining({ action: 'consumer.remove', target: 'removable' }));
    const listed = (await server.inject({ url: '/api/admin/consumers', headers: adminHeaders })).json().consumers;
    expect(listed.some((row: { id: string }) => row.id === 'removable')).toBe(false);
    const stale = await server.inject({ method: 'POST', url: '/api/search',
      headers: { authorization: 'Bearer ' + created.json().apiKey }, payload: { query: 'docs' } });
    expect(stale.statusCode).not.toBe(200);
    const dashboard = (await server.inject({ url: '/api/admin/dashboard', headers: adminHeaders })).json();
    expect(dashboard.analytics).toMatchObject({ providers: expect.any(Array), quotas: expect.any(Array),
      availability: expect.any(Object) });
    expect(dashboard.analytics.days).toHaveLength(30);
    expect(dashboard.analytics.hours).toHaveLength(24);
    await server.close();
  });

  it('usa somente a categoria solicitada e mantém o bloqueio de custo com a declaração local', async () => {
    const factory = ProviderFactory.createProvider.bind(ProviderFactory);
    const attempted: string[] = [];
    vi.spyOn(ProviderFactory, 'createProvider').mockImplementation((name, cfg) => {
      const adapter = factory(name, cfg);
      adapter.search = async ({ query }) => {
        attempted.push(name);
        return {
          provider: name, query, tookMs: 1, totalResults: 1, page: 1, perPage: 10, fromCache: false,
          results: [{ id: name, title: 'Docs', url: 'https://example.org/docs', snippet: 'Docs', source: 'web', provider: name }],
        };
      };
      return adapter;
    });
    config.providers = { ...providers, brave: { ...providers.brave, freeOnly: true } };
    server = await createServer(config);
    expect((await search('query')).json().provider).toBe('duckduckgo');
    expect((await search('', { sourceUrls: ['https://example.org/feed.xml'] })).json().provider).toBe('rss');
    expect((await search('query', { category: 'scraping' })).statusCode).toBe(503);
    expect((await search('query', { provider: 'brave' })).statusCode).toBe(503);
    expect(attempted).toEqual(['duckduckgo', 'rss']);
  });

  it('pesquisa no perfil gratuito do You.com sem autenticação e ignora eventos de notificação', async () => {
    const adapter = new YouComSearchProvider();
    adapter.updateConfig({ ...provider('youcom', 1), apiKey: undefined });
    const data = { results: { web: [{ title: 'Docs', url: 'https://example.org/docs' }] } };
    const outgoing = vi.spyOn(adapter['client'], 'request').mockResolvedValue({
      data: 'event: message\ndata: {"method":"notifications/message"}\n\n' +
        'event: message\ndata: ' + JSON.stringify({ id: 1, result: { content: [{ type: 'text', text: JSON.stringify(data) }] } }) + '\n\n',
    });
    expect((await adapter.search({ query: 'documentation' })).results).toHaveLength(1);
    expect(outgoing).toHaveBeenCalledWith(expect.objectContaining({
      url: 'https://api.you.com/mcp/free', method: 'post',
      headers: { Accept: 'application/json, text/event-stream' },
    }));
  });

  it('exige confirmação explícita de PAYGO zero antes de pesquisar na Tavily', async () => {
    const adapter = new TavilySearchProvider();
    adapter.updateConfig({ ...provider('tavily', 1), apiKey: 'test-credential', verifyFreeAccount: true });
    const account = { current_plan: 'Researcher', plan_usage: 2, plan_limit: 1000, paygo_usage: 0 };
    vi.spyOn(axios, 'get')
      .mockResolvedValueOnce({ data: { account: { ...account, paygo_limit: null } } })
      .mockResolvedValueOnce({ data: { account: { ...account, paygo_limit: 0 } } });
    const outgoing = vi.spyOn(adapter['client'], 'request').mockResolvedValue({ data: { results: [] } });
    await expect(adapter.search({ query: 'documentation' })).rejects.toThrow('PAYGO zero');
    expect(outgoing).not.toHaveBeenCalled();
    await adapter.search({ query: 'documentation' });
    expect(outgoing).toHaveBeenCalledOnce();
  });

  it('normaliza fontes de forma determinística e rejeita esquemas privados', () => {
    expect(normalizeSourceUrl('/article?z=2&utm_source=test&a=1#tag', 'https://example.com/'))
      .toBe('https://example.com/article?a=1&z=2');
    expect(() => normalizeSourceUrl('http://localhost:3000/internal')).toThrow();
    expect(() => normalizeSourceUrl('http://127.0.0.1/internal')).toThrow();
    expect(() => normalizeSourceUrl('file:///tmp/local')).toThrow();
  });

  it('só envia a credencial Firecrawl quando a franquia gratuita cobre toda a busca', async () => {
    const adapter = new FirecrawlSearchProvider();
    const credential = 'test-credential';
    adapter.updateConfig({ ...providers.firecrawl, verifyFreeAccount: true, apiKey: credential });
    const account = { billingPeriodStart: new Date(Date.now() - 3600000).toISOString(),
      billingPeriodEnd: new Date(Date.now() + 3600000).toISOString() };
    const usage = vi.spyOn(axios, 'get').mockResolvedValueOnce({ data: { data: { ...account, planCredits: 5000, remainingCredits: 200 } } })
      .mockResolvedValueOnce({ data: { data: { ...account, planCredits: 1000, remainingCredits: 2 } } })
      .mockResolvedValueOnce({ data: { data: { ...account, planCredits: 1000, remainingCredits: 4 } } });
    const outgoing = vi.spyOn(adapter['client'], 'request').mockResolvedValue({
      data: { success: true, data: { web: [{ title: 'Result', url: 'https://example.com/' }] } },
    });
    const search = { query: 'documentation', options: { maxResults: 11 } };
    await adapter.search(search);
    await adapter.search(search);
    await adapter.search(search);
    expect(usage).toHaveBeenCalledTimes(3);
    expect(outgoing.mock.calls.map(([request]) => request?.headers?.Authorization)).toEqual([
      undefined, undefined, `Bearer ${credential}`,
    ]);
  });

  it('remove múltiplos consumidores em lote com resultados individuais e proteção de admin', async () => {
    server = await createServer(config);
    const login = await server.inject({ method: 'POST', url: '/api/admin/login',
      payload: { username: 'admin', password: 'FreeSearchHub2026!Admin' } });
    const adminHeaders = { cookie: extractSessionCookie(login.headers['set-cookie']) };
    await server.inject({ method: 'POST', url: '/api/admin/consumers', headers: adminHeaders,
      payload: { id: 'batch-a', label: 'Lote A' } });
    await server.inject({ method: 'POST', url: '/api/admin/consumers', headers: adminHeaders,
      payload: { id: 'batch-b', label: 'Lote B' } });
    await server.inject({ method: 'POST', url: '/api/admin/consumers', headers: adminHeaders,
      payload: { id: 'batch-c', label: 'Lote C' } });

    const removed = await server.inject({ method: 'POST', url: '/api/admin/consumers/batch-remove',
      headers: adminHeaders, payload: { ids: ['batch-a', 'batch-b', 'batch-c'] } });
    expect(removed.statusCode).toBe(200);
    const body = removed.json();
    expect(body.results).toHaveLength(3);
    expect(body.results.every((r: { success: boolean }) => r.success)).toBe(true);

    const listed = (await server.inject({ url: '/api/admin/consumers', headers: adminHeaders })).json().consumers;
    expect(listed).toHaveLength(0);
    const settings = (await server.inject({ url: '/api/admin/settings', headers: adminHeaders })).json();
    expect(settings.audit.filter((a: { action: string }) => a.action === 'consumer.remove')).toHaveLength(3);

    const adminBlocked = await server.inject({ method: 'POST', url: '/api/admin/consumers/batch-remove',
      headers: adminHeaders, payload: { ids: ['admin'] } });
    expect(adminBlocked.statusCode).toBe(403);

    const mixed = await server.inject({ method: 'POST', url: '/api/admin/consumers/batch-remove',
      headers: adminHeaders, payload: { ids: ['batch-a', 'inexistente', 'admin'] } });
    expect(mixed.statusCode).toBe(403);

    await server.close();
  });
});
