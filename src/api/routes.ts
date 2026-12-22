import { quotaRetryResponse } from './quota-retry';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { SearchEngine } from '@/core/search-engine';
import { errorMessage, resultProof, SearchExecutionError } from '@/core/operations';
import { personalProviderMode } from '@/core/provider-credentials';
import { DiscoveryEngine, discoveryProjectSchema } from '@/discovery/engine';
import { feedbackStatus } from '@/discovery/quality';
import { publicUrl } from '@/utils/public-fetch';
import { discoveryProductivity } from '@/discovery/productivity';
import { resolveAppConfig } from '@/config';
import { getLogger } from '@/utils/logger';
import { DEFAULT_OWNER_POLICY, getOwnerType } from '@/core/multi-account';
import type { AppConfig } from '@/types';
import { supportedAccountUsage } from '@/providers/account-usage';
import { providerDefinition } from '@/providers/catalog';
import { ProviderFactory } from '@/providers/factory';
import type { StorageBackend } from '@/storage';
import { createHubUsage, type UsageTelemetryBinding } from '@/usage/hub';
import { consumerUsageRoute, usageRoutes } from '@/usage/routes';
import { createAccountControls, readAccountSession, signAccountSession } from './accounts';
import { createGatewayRoutes } from '@/gateway/routes';

const logger = getLogger().child({ component: 'api' });
const slug = z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/);
const registerInput = z.object({
  username: z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9-]{2,39}$/, 'Use de 3 a 40 letras minúsculas, números ou hífens'),
  project: z.string().trim().min(2).max(100),
  password: z.string().min(15).max(128),
}).strict();
const loginInput = z.object({
  username: z.string().trim().min(1).max(256),
  password: z.string().min(1).max(256),
  adminKey: z.string().max(2048).optional(),
}).strict();
const setupInput = z.object({
  username: z.string().trim().email('Informe um e-mail válido').max(254).toLowerCase(),
  password: z.string().min(12, 'Use pelo menos 12 caracteres').max(128),
}).strict();
const feedbackInput = z.object({
  searchId: z.string().uuid(), url: z.string().url().max(2000), status: feedbackStatus,
}).strict();
const domain = z.string().regex(/^[a-z0-9.-]+$/i).max(253);
const sourceTypes = ['rss', 'atom', 'sitemap'];
const categories = z.enum(['search', 'scraping', 'crawling', 'discovery']);
const daysByRange = { day: 1, week: 7, month: 30, year: 365, all: undefined };
const searchInput = z.object({
  query: z.string().max(500),
  provider: slug.optional(),
  options: z.object({
    provider: slug.optional(),
    accountId: z.string().regex(/^acc-[a-z0-9]{8,32}$/).optional(),
    category: categories.optional(),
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
  query, options: { ...options, provider: options.provider ?? provider, recencyDays: options.recencyDays ?? daysByRange[options.timeRange ?? 'all'] },
}))
  .refine(({ query, options }) => query.trim() || sourceTypes.includes(options.provider ?? '')
    || (!options.provider && options.sourceUrls?.length), 'Informe a consulta ou a URL da fonte');

const pageInput = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  provider: slug.optional(), project: slug.optional(), status: z.string().max(32).optional(), q: z.string().max(500).optional(),
});
const sourcePageInput = pageInput.extend({
  minScore: z.coerce.number().min(0).max(100).optional(),
  sort: z.enum(['quality', 'recent', 'useful', 'discovered', 'checked']).default('quality'),
  classification: z.string().max(32).optional(),
  availability: z.string().max(32).optional(),
});
function page<T>(items: T[], { page, limit }: z.infer<typeof pageInput>) {
  return { items: items.slice((page - 1) * limit, page * limit), total: items.length, page, limit };
}
function equal(value?: string, expected?: string) {
  if (!value || !expected) return false;
  const a = Buffer.from(value);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
const tokenHash = (token: string) => createHash('sha256').update(token).digest('hex');
function sessionSecure(request: HubRequest) {
  const proto = String(request.headers['x-forwarded-proto'] ?? '').split(',')[0]!.trim().toLowerCase();
  if (proto === 'https') return true;
  if (proto === 'http') return false;
  const host = typeof request.headers.host === 'string' ? request.headers.host : '';
  return !/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host);
}
function httpError(message: string, statusCode: number) {
  return Object.assign(new Error(message), { statusCode });
}

export interface HubRequest {
  headers: Record<string, string | string[] | undefined>;
  method: string;
  path: string;
  remoteAddress?: string;
  body?: unknown;
  query?: unknown;
  params: Record<string, string>;
  consumer?: string;
  consumerToken?: boolean;
  session?: { username: string; exp: number };
  account?: string;
}

export type HubMethod = 'GET' | 'POST' | 'PUT' | 'PATCH';
export interface HubReply {
  code(status: number): HubReply;
  send(payload: unknown): HubReply;
  header(name: string, value: string): HubReply;
}
type HubHandler = (request: HubRequest, reply: HubReply) => unknown;
export interface HubRoute { method: HubMethod; path: string; handle: HubHandler }

interface ServiceOptions {
  storage?: StorageBackend;
  scheduleDiscovery?: boolean;
  cloud?: boolean;
  usageTelemetry?: UsageTelemetryBinding;
}

const SESSION_COOKIE_NAME = 'fsh_admin_session';
const SESSION_TTL_SECONDS = 8 * 60 * 60;
const MAX_LOGIN_ATTEMPTS = 5;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const loginAttempts = new Map<string, { count: number; firstAttempt: number }>();

function cleanupLoginAttempts() {
  const now = Date.now();
  for (const [ip, data] of loginAttempts.entries()) {
    if (now - data.firstAttempt > LOGIN_WINDOW_MS) {
      loginAttempts.delete(ip);
    }
  }
}

function checkLoginRateLimit(ip: string): { allowed: boolean; retryAfter?: number } {
  cleanupLoginAttempts();
  const data = loginAttempts.get(ip);
  if (!data) return { allowed: true };
  if (data.count >= MAX_LOGIN_ATTEMPTS) {
    const retryAfter = Math.ceil((data.firstAttempt + LOGIN_WINDOW_MS - Date.now()) / 1000);
    return { allowed: false, retryAfter: Math.max(1, retryAfter) };
  }
  return { allowed: true };
}

function recordLoginAttempt(ip: string, success: boolean) {
  if (success) {
    loginAttempts.delete(ip);
    return;
  }
  const now = Date.now();
  const data = loginAttempts.get(ip);
  if (!data) {
    loginAttempts.set(ip, { count: 1, firstAttempt: now });
  } else {
    data.count += 1;
  }
}

function getSessionSecret(adminKey?: string): string {
  const secret = process.env.SESSION_SECRET;
  if (secret && secret.length >= 32) {
    return secret;
  }
  const adminApiKey = process.env.ADMIN_API_KEY || process.env.FREE_SEARCH_HUB_ADMIN_API_KEY || adminKey;
  if (!adminApiKey) {
    throw new Error('Chave administrativa ausente');
  }
  return createHash('sha256').update(adminApiKey + 'session-signing').digest('hex');
}

function getAdminCredentials() {
  const username = process.env.ADMIN_USERNAME;
  const password = process.env.ADMIN_PASSWORD;
  return username && password ? { username, password } : undefined;
}

function signSession(data: object, adminKey?: string): string {
  const secret = getSessionSecret(adminKey);
  const payload = Buffer.from(JSON.stringify(data)).toString('base64url');
  const signature = createHash('sha256').update(payload + '.' + secret).digest('base64url');
  return payload + '.' + signature;
}

function verifySession(token: string, adminKey?: string): { username: string; exp: number } | null {
  try {
    const secret = getSessionSecret(adminKey);
    const [payload, signature, extra] = token.split('.');
    if (!payload || !signature || extra !== undefined) return null;
    const expected = createHash('sha256').update(payload + '.' + secret).digest('base64url');
    const sigBuf = Buffer.from(signature);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) return null;
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString());
    if (typeof data.username !== 'string' || typeof data.exp !== 'number') return null;
    if (Date.now() > data.exp) return null;
    return data;
  } catch {
    return null;
  }
}

function parseCookies(cookieHeader: string | string[] | undefined): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!cookieHeader) return cookies;
  const header = Array.isArray(cookieHeader) ? cookieHeader.join('; ') : cookieHeader;
  for (const part of header.split(';')) {
    const [name, ...rest] = part.split('=');
    if (name && rest.length) {
      cookies[name.trim()] = rest.join('=').trim();
    }
  }
  return cookies;
}

function getClientIp(request: HubRequest): string {
  return request.remoteAddress ?? request.headers['x-forwarded-for'] as string ?? 'unknown';
}

function setSessionCookie(reply: HubReply, token: string, maxAge: number, secure = true) {
  const attrs = secure ? 'Secure; SameSite=None; Partitioned' : 'SameSite=Lax';
  reply.header('Set-Cookie', `${SESSION_COOKIE_NAME}=${token}; HttpOnly; ${attrs}; Path=/; Max-Age=${maxAge}`);
}

function isSameOriginMutation(request: HubRequest, allowedOrigins: string[]): boolean {
  if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) return true;
  if (request.headers['x-requested-with']) return true;
  const originHeader = request.headers.origin;
  const origin = Array.isArray(originHeader) ? originHeader[0] : originHeader;
  if (!origin) return true;
  if (allowedOrigins.includes(origin)) return true;
  try {
    const originHost = new URL(origin).host.toLowerCase();
    const forwardedHost = String(request.headers['x-forwarded-host'] ?? '').split(',')[0]!.trim().toLowerCase();
    const host = typeof request.headers.host === 'string' ? request.headers.host.trim().toLowerCase() : '';
    return Boolean((forwardedHost && originHost === forwardedHost) || (host && originHost === host));
  } catch {
    return false;
  }
}

export async function createHubService(config?: Partial<AppConfig>, options: ServiceOptions = {}) {
  const app = resolveAppConfig(config);
  const hub = new SearchEngine({ ...app, server: { ...app.server, zeroCostOnly: true } }, true, options.storage);
  await hub.initialize();
  const key = () => hub.managedSettings().apiKey ?? app.server.apiKey;
  const admin = () => hub.managedSettings().adminApiKey ?? app.server.adminApiKey;
  const origins = () => hub.managedSettings().allowedOrigins ?? app.server.allowedOrigins ?? [];
  if (!key() || !admin()) {
    await hub.updateSettings(saved => ({
      ...saved,
      ...(!key() ? { apiKey: randomBytes(32).toString('base64url') } : {}),
      ...(!admin() ? { adminApiKey: randomBytes(32).toString('base64url') } : {}),
    }));
  }
  const envAdminKey = app.server.adminApiKey;
  if (envAdminKey && hub.managedSettings().adminApiKey !== envAdminKey) {
    await hub.updateSettings(saved => ({ ...saved, adminApiKey: envAdminKey }));
  }
  const accounts = createAccountControls(hub.storageBackend());
  const consumerById = (id: string) => hub.managedSettings().consumers?.find(row => row.id === id);
  const usage = await createHubUsage(hub, async project => {
    const consumer = project.consumer && consumerById(project.consumer);
    return consumer && (consumer.password || consumer.dailySearchLimit)
      ? accounts.quota(consumer.id, consumer.dailySearchLimit) : null;
  }, options.cloud === true, options.usageTelemetry);
  hub.setUsagePriority((provider, background) => {
    const settings = usage.settings();
    if (settings.mode !== 'automatic') return 0;
    const ratio = usage.providerBalance(provider);
    if (ratio === undefined) return 0;
    const priority = settings.prioritizeProviders ? -3 * ratio : 0;
    const reserve = background && ratio < settings.reservePercent / 100 ? 6 : 0;
    return priority + reserve;
  });
  const projectAccount = (id: string) => {
    const consumer = consumerById(id);
    return consumer?.password && !consumer.paused ? consumer : undefined;
  };
  const reserveProjectUse = (id: string) => {
    const consumer = consumerById(id);
    return consumer?.password || consumer?.dailySearchLimit ? accounts.reserveSearch(id, consumer.dailySearchLimit) : Promise.resolve(true);
  };
  const releaseProjectUse = (id: string) => {
    const consumer = consumerById(id);
    return consumer?.password || consumer?.dailySearchLimit ? accounts.releaseSearch(id) : Promise.resolve();
  };
  const reserveDiscoveryUse = (id: string) => {
    const consumer = consumerById(id);
    if (!(consumer?.password || consumer?.dailySearchLimit)) return Promise.resolve(true);
    const limit = Math.max(1, (consumer.dailySearchLimit ?? 20) - 2);
    return accounts.reserveSearch(id, limit);
  };
  const discovery = new DiscoveryEngine(hub, {
    active: id => !consumerById(id)?.paused,
    reserve: reserveDiscoveryUse,
    release: releaseProjectUse,
    resetAt: async id => (await accounts.quota(id)).resetAt,
    useCache: () => usage.settings().mode === 'automatic' && usage.settings().reuseDiscoveryCache,
    slowDiscovery: () => usage.settings().mode === 'automatic' && usage.settings().slowDiscovery,
  });
  await discovery.initialize(options.scheduleDiscovery);
  const routes = usageRoutes(usage, () => (hub.managedSettings().consumers ?? []).map(row => row.id));
  const register = (method: HubMethod) => (path: string, handle: HubHandler) => { routes.push({ method, path, handle }); };
  const server = { get: register('GET'), post: register('POST'), put: register('PUT'), patch: register('PATCH') };

  function authorize(request: HubRequest) {
    const { path } = request;
    if (!path.startsWith('/api/') && !path.startsWith('/v1/')) return;
    if (['/api/health', '/api/admin/login', '/api/admin/logout', '/api/admin/setup-status', '/api/admin/setup', '/api/login', '/api/register', '/v1/health', '/v1/openapi.json'].includes(path)) return;

    const cookies = parseCookies(request.headers.cookie);
    const sessionToken = cookies[SESSION_COOKIE_NAME];
    const accountRoute = path === '/api/account' || path.startsWith('/api/account/');
    const usagePath = path.startsWith('/api/usage/');
    const consumerRoute = request.method === 'POST' && ['/api/search', '/api/feedback', '/api/discovery/run', '/v1/search', '/v1/scrape', '/v1/map', '/v1/crawl', '/v1/extract'].includes(path)
      || ['GET', 'HEAD'].includes(request.method) && ['/api/metrics', '/api/sources', '/api/discovery/status', '/api/providers', '/api/consumer/providers', '/v1/providers', '/v1/quotas', '/v1/usage', '/v1/free-tiers/catalog', '/v1/free-tiers/monitor'].includes(path)
      || usagePath && consumerUsageRoute(path, request.method);
    const auth = request.headers.authorization;
    const provided = typeof auth === 'string' && auth.startsWith('Bearer ') ? auth.slice(7) : undefined;
    if (sessionToken) {
      const session = accountRoute ? null : verifySession(sessionToken, admin());
      if (session) {
        if (!provided && !isSameOriginMutation(request, origins())) {
          return { status: 403, message: 'Origem da requisição inválida' };
        }
        request.session = session;
        return;
      }
      const account = readAccountSession(sessionToken, getSessionSecret(admin()));
      if (account && projectAccount(account)) {
        if (!provided && !isSameOriginMutation(request, origins())) {
          return { status: 403, message: 'Origem da requisição inválida' };
        }
        request.account = account;
        if (accountRoute || (consumerRoute && !provided)) {
          request.consumer = account;
          return;
        }
      }
    }

    if (accountRoute) return { status: 401, message: 'Entre na sua conta de projeto' };
    if (path === '/api/admin/session') {
      if (equal(provided, admin())) request.session = { username: 'Administrador', exp: 0 };
      return;
    }
    const privileged = usagePath || path.startsWith('/api/admin/') || ['/api/history', '/api/logs'].includes(path)
      || (request.method !== 'GET' && path.startsWith('/api/providers/'));
    if (equal(provided, admin()) || (!privileged && equal(provided, key()))) return;
    if (provided?.startsWith('fsh_') && consumerRoute) {
      const hash = tokenHash(provided);
      const consumer = hub.managedSettings().consumers?.find(row => !row.paused && (equal(row.tokenHash, hash) ||
        row.previousTokenHashes?.some(previous => equal(previous, hash)) ||
        Boolean(row.validationKey && row.validationKey.expiresAt > Date.now() && equal(row.validationKey.tokenHash, hash))));
      if (consumer) {
        request.consumer = consumer.id;
        request.consumerToken = true;
        return;
      }
    }
    return {
      status: provided && privileged ? 403 : 401,
      message: privileged ? 'Informe a chave administrativa' : 'Informe uma chave válida do Hub',
    };
  }

  function startAccountSession(id: string, reply: HubReply, request: HubRequest) {
    const token = signAccountSession(id, Date.now() + SESSION_TTL_SECONDS * 1000, getSessionSecret(admin()));
    setSessionCookie(reply, token, SESSION_TTL_SECONDS, sessionSecure(request));
    return { authenticated: true, username: id, role: 'account' };
  }

  async function login(request: HubRequest, reply: HubReply, allowAccounts: boolean) {
    const ip = getClientIp(request);
    const rateLimit = checkLoginRateLimit(ip);
    if (!rateLimit.allowed) {
      return reply.code(429).send({ message: `Muitas tentativas. Tente novamente em ${rateLimit.retryAfter} segundos.` });
    }

    const input = loginInput.parse(request.body);

    let success = false;
    try {
      const credentials = getAdminCredentials();
      const owner = hub.managedSettings().ownerLogin;
      const environmentAdmin = credentials && equal(input.username, credentials.username) && equal(input.password, credentials.password);
      const ownerAdmin = owner && equal(input.username.toLowerCase(), owner.username)
        && (!input.adminKey || equal(input.adminKey, admin()))
        && await accounts.matchesPassword(input.password, owner.password);
      if (environmentAdmin || ownerAdmin) {
        success = true;
        const sessionData = { username: input.username, exp: Date.now() + SESSION_TTL_SECONDS * 1000 };
        const signedToken = signSession(sessionData, admin());
        setSessionCookie(reply, signedToken, SESSION_TTL_SECONDS, sessionSecure(request));
        return allowAccounts ? { authenticated: true, username: sessionData.username, role: 'admin' }
          : { authenticated: true, username: sessionData.username, sessionToken: signedToken };
      }
      if (allowAccounts) {
        const account = projectAccount(input.username.toLowerCase());
        if (await accounts.matchesPassword(input.password, account?.password) && account) {
          success = true;
          return startAccountSession(account.id, reply, request);
        }
      }
    } finally {
      recordLoginAttempt(ip, success);
    }
    return reply.code(401).send({ message: 'Credenciais inválidas' });
  }
  let setupPending = false;
  const needsAdminSetup = () => !getAdminCredentials() && !hub.managedSettings().ownerLogin;
  server.get('/api/admin/setup-status', async () => ({ needsSetup: needsAdminSetup() }));
  server.post('/api/admin/setup', async (request, reply) => {
    if (!isSameOriginMutation(request, origins())) {
      return reply.code(403).send({ message: 'Origem da requisição inválida' });
    }
    if (!needsAdminSetup() || setupPending) {
      return reply.code(409).send({ message: 'O administrador já está configurado.' });
    }
    const input = setupInput.parse(request.body);
    setupPending = true;
    try {
      const password = await accounts.hashPassword(input.password);
      await hub.updateSettings(saved => {
        if (saved.ownerLogin || getAdminCredentials()) {
          throw httpError('O administrador já está configurado.', 409);
        }
        return {
          ...saved,
          ownerLogin: { username: input.username, password },
          ownerPolicy: {
            ...DEFAULT_OWNER_POLICY,
            ...(saved.ownerPolicy ?? {}),
            [input.username]: { defaultProviderVisibility: 'PRIVATE', ownerType: 'admin' },
          },
        };
      });
      const sessionData = { username: input.username, exp: Date.now() + SESSION_TTL_SECONDS * 1000 };
      const signedToken = signSession(sessionData, admin());
      setSessionCookie(reply, signedToken, SESSION_TTL_SECONDS, sessionSecure(request));
      return reply.code(201).send({ authenticated: true, username: input.username, role: 'admin' });
    } finally {
      setupPending = false;
    }
  });
  server.post('/api/admin/login', (request, reply) => login(request, reply, false));
  server.post('/api/login', (request, reply) => login(request, reply, true));
  server.post('/api/register', async (request, reply) => {
    const { username, project, password } = registerInput.parse(request.body);
    if (!accounts.reserveSignup(getClientIp(request))) {
      throw httpError('Limite de cadastros atingido. Tente novamente na próxima hora.', 429);
    }
    if (['admin', 'administrador', getAdminCredentials()?.username.toLowerCase(), hub.managedSettings().ownerLogin?.username.toLowerCase()].includes(username)) {
      throw httpError('Escolha outro nome de usuário', 409);
    }
    if (hub.managedSettings().consumers?.some(row => row.id === username)) {
      throw httpError('Esse nome de usuário já está em uso', 409);
    }
    if (discovery.projects().some(row => row.id === username)) {
      throw httpError('Identificador de descoberta indisponível', 409);
    }
    const credentials = await accounts.hashPassword(password);
    const apiKey = `fsh_${randomBytes(32).toString('base64url')}`;
    const tokenHashValue = tokenHash(apiKey);
    const keyHint = 'fsh_••••' + apiKey.slice(-4);
    const projectId = username;
    const now = new Date().toISOString();
    const consumerEntry = {
      id: username,
      label: project,
      createdAt: now,
      password: credentials,
      tokenHash: tokenHashValue,
      keyHint,
      keyCreatedAt: now,
      dailySearchLimit: 20,
      providerPreference: 'automatic' as const,
      personalProviders: {} as Record<string, { encryptedKey?: string; enabled: boolean }>,
    };
    const discoveryProject = {
      id: projectId,
      topic: project,
      queries: ['documentação oficial', 'tutorial', 'guia', 'exemplos', 'boas práticas'],
      autoQueries: true,
      keywords: [],
      domains: [],
      preferredDomains: undefined,
      excludedDomains: undefined,
      negativeKeywords: undefined,
      categories: undefined,
      relatedTerms: undefined,
      languages: ['pt-BR', 'en'],
      regions: ['BR', 'US'],
      sourceTypes: ['web', 'rss', 'atom', 'sitemap', 'html'] as ('rss' | 'atom' | 'sitemap' | 'web' | 'html' | 'api')[],
      monitorMinutes: 60,
      maxQueries: 3,
      minQuality: 50,
      qualityWeights: undefined,
      adaptiveSchedule: true,
      paused: false,
      webhookUrl: undefined,
      seeds: [],
      intervalMinutes: 30,
      maxResults: 10,
      minRelevance: 0,
      language: 'pt-BR',
      searchProvider: undefined,
      consumerId: username,
    };
    await hub.updateSettings(saved => {
      const consumers = saved.consumers ?? [];
      if (consumers.some(row => row.id === username)) throw httpError('Esse nome de usuário já está em uso', 409);
      return {
        ...saved,
        consumers: [...consumers, consumerEntry],
      };
    });
    try {
      await discovery.saveProject(discoveryProject, { createOnly: true });
    } catch (error) {
      await hub.updateSettings(saved => ({ ...saved, consumers: saved.consumers?.filter(row => row.tokenHash !== tokenHashValue) }));
      throw error;
    }
    reply.header('Cache-Control', 'no-store').code(201);
    const sessionResult = startAccountSession(username, reply, request);
    return { ...sessionResult, apiKey, projectId };
  });

  server.post('/api/admin/logout', async (request, reply) => {
    setSessionCookie(reply, '', 0, sessionSecure(request));
    return { success: true };
  });

  server.get('/api/admin/session', async request => {
    if (request.session) {
      return { authenticated: true, username: request.session.username, role: 'admin' };
    }
    if (request.account) return { authenticated: false, projectAccount: true };
    return { authenticated: false };
  });

  server.post('/api/admin/session', async (request, reply) => {
    const auth = request.headers.authorization;
    if (typeof auth === 'string' && auth.startsWith('Bearer ') && equal(auth.slice(7), admin())) {
      const username = 'Administrador';
      setSessionCookie(reply, signSession({ username, exp: Date.now() + SESSION_TTL_SECONDS * 1000 }, admin()), SESSION_TTL_SECONDS, sessionSecure(request));
      return { authenticated: true, username };
    }
    throw httpError('Entre com a chave administrativa', 403);
  });

  server.get('/api/health', async (_request, reply) => {
    const state = await hub.healthCheck();
    const scheduler = usage.schedulerStatus();
    const cronActive = scheduler.lastCronAt ? Date.now() - Date.parse(scheduler.lastCronAt) < 10 * 60000 : false;
    const status = state.status === 'healthy' && options.cloud && !cronActive ? 'degraded' : state.status;
    reply.code(status === 'unhealthy' ? 503 : 200);
    return { ...state, status, dependencies: {
      storage: 'available', authentication: key() && admin() ? 'configured' : 'unconfigured',
      discovery: 'initialized', telemetry: { bindingConfigured: Boolean(options.usageTelemetry),
        cronActive: options.cloud ? cronActive : null, ...scheduler },
    } };
  });
  server.post('/api/search', async (request, reply) => {
    const input = searchInput.parse(request.body);
    if (request.consumer && !await reserveProjectUse(request.consumer)) {
      // A rejeição de cota não executa a busca nem altera o limite. Informe ao
      // consumidor o instante real de renovação para evitar novas tentativas.
      const quota = await accounts.quota(request.consumer, consumerById(request.consumer)?.dailySearchLimit)
        .catch(() => null);
      const { resetAt, retryAfter } = quotaRetryResponse(quota?.resetAt);
      return reply.header('Retry-After', String(retryAfter))
        .header('Cache-Control', 'no-store')
        .code(429)
        .send({
          message: 'Cota diária de pesquisas atingida. A cota é renovada às 00:00 UTC.',
          code: 'DAILY_SEARCH_QUOTA_EXHAUSTED',
          resetAt,
        });
    }
    try {
      return await hub.search(input, { consumer: request.consumer,
        channel: request.consumerToken ? 'external' : request.account ? 'dashboard' : undefined });
    } catch (error) {
      if (request.consumer) await releaseProjectUse(request.consumer).catch(() => undefined);
      throw error;
    }
  });
  server.post('/api/account/connection', async request => {
    const account = projectAccount(request.account!)!;
    const { apiKey } = z.object({ apiKey: z.string().trim().max(180).optional() }).strict().parse(request.body ?? {});
    const hash = apiKey ? tokenHash(apiKey) : undefined;
    const verified = equal(hash, account.tokenHash) || account.previousTokenHashes?.some(previous => equal(previous, hash));
    if (apiKey && !verified) throw httpError('A chave não pertence a este consumidor ou está inativa', 403);
    const [quota, searchReady] = await Promise.all([
      accounts.quota(account.id, account.dailySearchLimit), hub.canSearchWeb(account.id),
    ]);
    return { consumer: account.id, authenticated: true, authentication: verified ? 'api_key' : 'account_session',
      permissions: ['search', 'metrics', 'sources', 'discovery'], quota, searchReady };
  });
  server.get('/api/account', async request => {
    const account = projectAccount(request.account!);
    if (!account) throw httpError('Conta de projeto inexistente', 404);
    const { id, label, tokenHash: existingHash, keyHint } = account;
    const [metrics, quota, providerStatuses, personal] = await Promise.all([
      hub.getMetrics(id), accounts.quota(id, account.dailySearchLimit), hub.getProvidersStatus(), hub.personalProviderStatus(id),
    ]);
    const projects = discovery.projects().filter(row => row.consumerId === id);
    const project = projects[0];
    const scope = new Set(projects.map(row => row.id));
    const history = hub.searchHistory().filter(row => row.consumer === id);
    const external = history.find(row => row.channel === 'external');
    const dashboard = history.find(row => row.channel === 'dashboard' && row.status !== 'error');
    const sources = discovery.sources().filter(row => scope.has(row.project));
    const lastDiscovery = discovery.runs().find(row => scope.has(row.project) && row.ended)?.ended;
    const resultCost = history.flatMap(row => typeof row.usage?.cost === 'number' ? [row.usage.cost] : []);
    return { id, label, hasKey: Boolean(existingHash), keyHint: existingHash ? keyHint ?? 'fsh_••••••••' : undefined,
      keyCreatedAt: account.keyCreatedAt,
      metrics, quota, project, sharedAvailable: providerStatuses.filter(row => row.healthy).length,
      personalActive: personal.providers.filter(row => row.enabled).length,
      sources: { total: sources.length, valid: sources.filter(row => row.availability === 'available').length, lastDiscovery },
      history: history.slice(0, 10).map(({ id, timestamp, query, status, provider, results, channel }) =>
        ({ id, timestamp, query, status, provider, results, channel })),
      external: external ? { at: external.timestamp, active: Date.now() - Date.parse(external.timestamp) < 7 * 86400000 } : undefined,
      lastDashboardSearch: dashboard?.timestamp, cost: resultCost.length ? resultCost.reduce((a, b) => a + b, 0) : null };
  });
  const personalKey = z.string().trim().min(8).max(2048).regex(/^\S+$/);
  const customProvider = z.object({
    label: z.string().trim().min(1).max(80).optional(),
    baseUrl: z.string().trim().url().max(500).optional(),
    integration: z.enum(['openai-compatible', 'rest', 'graphql', 'custom']).optional(),
    authMethod: z.enum(['bearer', 'header', 'query', 'none']).optional(),
    dailyLimit: z.number().int().min(1).max(1000000).optional(),
    monthlyLimit: z.number().int().min(1).max(100000000).optional(),
    notes: z.string().trim().max(500).optional(),
  }).strict();
  const validateCustomProvider = (custom: z.infer<typeof customProvider>) => {
    if (!custom.baseUrl) return;
    let url: URL;
    try { url = publicUrl(custom.baseUrl); }
    catch { throw httpError('Endereço do provedor inválido ou não público', 422); }
    if (url.protocol !== 'https:') throw httpError('O endpoint do provedor exige HTTPS', 422);
  };
  const validatePersonal = (name: string, apiKey?: string) => {
    const mode = personalProviderMode(name);
    if (!mode || (mode === 'none' && apiKey)) throw httpError('Provedor indisponível nessa modalidade a custo zero', 422);
    return mode;
  };
  server.get('/api/account/providers', request => hub.personalProviderStatus(request.account!));
  server.put('/api/account/provider-preference', async request => {
    const { preference } = z.object({
      preference: z.enum(['automatic', 'prefer_personal', 'prefer_shared', 'personal_only']),
    }).strict().parse(request.body);
    await hub.updateSettings(saved => ({ ...saved, consumers: saved.consumers?.map(row => row.id === request.account
      ? { ...row, providerPreference: preference } : row) }));
    return { preference };
  });
  async function saveAccountProvider(consumer: string, provider: string, { apiKey, enabled, remove, custom }:
    { apiKey?: string; enabled?: boolean; remove?: boolean; custom?: z.infer<typeof customProvider> }) {
    const stored = hub.managedSettings().consumers?.find(row => row.id === consumer)?.personalProviders?.[provider];
    const effectiveCustom = custom ?? stored?.custom;
    if (effectiveCustom) { if (custom) validateCustomProvider(custom); }
    else validatePersonal(provider, apiKey);
    if (apiKey && !(await hub.personalProviderStatus(consumer)).canStoreKeys) {
      throw httpError('Armazenamento protegido de credenciais indisponível', 503);
    }
    const encrypted = apiKey && hub.savePersonalCredential(consumer, provider, apiKey);
    await hub.updateSettings(saved => ({ ...saved, consumers: saved.consumers?.map(row => {
      if (row.id !== consumer) return row;
      const providers = { ...row.personalProviders };
      if (remove) {
        delete providers[provider];
      } else {
        const existing = providers[provider];
        const encryptedKey = encrypted || existing?.encryptedKey;
        if (!effectiveCustom && personalProviderMode(provider) === 'required' && !encryptedKey) {
          throw httpError('Informe a chave do provedor', 422);
        }
        providers[provider] = { enabled: enabled ?? existing?.enabled ?? true, encryptedKey,
          ...(effectiveCustom ? { custom: effectiveCustom } : {}) };
      }
      return { ...row, personalProviders: providers };
    }) }));
  }
  server.put('/api/account/providers/:provider', async request => {
    const consumer = request.account!;
    const provider = slug.parse(request.params.provider);
    const changes = z.object({
      apiKey: personalKey.optional(), enabled: z.boolean().optional(), remove: z.literal(true).optional(),
      custom: customProvider.optional(),
    }).strict().parse(request.body);
    const existingCustom = hub.managedSettings().consumers
      ?.find(row => row.id === consumer)?.personalProviders?.[provider]?.custom;
    if (!changes.custom && !existingCustom && !personalProviderMode(provider)) {
      throw httpError('Provedor indisponível para esta conta', 422);
    }
    await saveAccountProvider(consumer, provider, changes);
    return hub.personalProviderStatus(consumer);
  });
  server.post('/api/account/providers/:provider/test', async request => {
    const consumer = request.account!;
    const provider = slug.parse(request.params.provider);
    const { apiKey, sourceUrl } = z.object({ apiKey: personalKey.optional(), sourceUrl: z.string().url().max(2000).optional() })
      .strict().parse(request.body ?? {});
    const stored = hub.managedSettings().consumers?.find(row => row.id === consumer)?.personalProviders?.[provider];
    if (stored?.custom) {
      return { success: false, status: 'unimplemented', count: 0, latencyMs: 0,
        reason: 'Integração pendente: o provedor foi registrado, mas ainda não possui adaptador compatível.' };
    }
    validatePersonal(provider, apiKey);
    if (!await reserveProjectUse(consumer)) throw httpError('Cota diária de pesquisas atingida', 429);
    try {
      return await hub.testPersonalProvider(consumer, provider, apiKey, sourceUrl);
    } catch (error) {
      await releaseProjectUse(consumer).catch(() => undefined);
      throw error;
    }
  });
  server.put('/api/account/project', async request => {
    const consumerId = request.account!;
    const existing = discovery.projects().find(row => row.consumerId === consumerId);
    const projectId = existing?.id ?? consumerId;
    if (!existing && discovery.projects().some(row => row.id === projectId)) {
      throw httpError('Identificador de descoberta indisponível', 409);
    }
    const project = discoveryProjectSchema.parse({
      ...(request.body as object), id: projectId, consumerId, searchProvider: existing?.searchProvider, maxQueries: existing?.maxQueries ?? 1,
    });
    if (project.intervalMinutes && project.intervalMinutes < 30 && project.intervalMinutes !== existing?.intervalMinutes) {
      throw httpError('Use um intervalo de pelo menos 30 minutos', 422);
    }
    if (project.seeds.length > 1 && JSON.stringify(project.seeds) !== JSON.stringify(existing?.seeds)) {
      throw httpError('Informe até uma nova semente por projeto', 422);
    }
    return discovery.saveProject(project);
  });
  server.post('/api/account/key', async (request, reply) => {
    const { replace } = z.object({ replace: z.boolean().default(false) }).strict().parse(request.body ?? {});
    const apiKey = `fsh_${randomBytes(32).toString('base64url')}`;
    await hub.updateSettings(saved => {
      const consumers = saved.consumers ?? [];
      const account = consumers.find(row => row.id === request.account && row.password);
      if (!account) throw httpError('Conta de projeto inexistente', 404);
      if (account.tokenHash && !replace) throw httpError('O projeto já tem uma chave ativa', 409);
      return { ...saved, consumers: consumers.map(row => row.id === account.id
        ? { ...row, tokenHash: tokenHash(apiKey), keyHint: 'fsh_••••' + apiKey.slice(-4),
          keyCreatedAt: new Date().toISOString(), previousTokenHashes: undefined } : row) };
    });
    reply.header('Cache-Control', 'no-store');
    return { apiKey };
  });

  const providerCatalog = Object.entries(hub.getConfig().providers).map(([name, _config]) => {
    const [category, authentication, documentation] = providerDefinition(name);
    const mode = personalProviderMode(name);
    return {
      name,
      label: name.charAt(0).toUpperCase() + name.slice(1).replace(/([A-Z])/g, ' $1').replace(/^./, c => c.toUpperCase()),
      category,
      authentication,
      documentation,
      mode: mode ?? 'unsupported',
      requiresSource: mode !== undefined && category === 'discovery',
      requiresAdditionalConfiguration: name === 'apify',
      hasAdapter: ProviderFactory.getAvailableProviders().includes(name),
      defaultDailyLimit: mode === 'required' || mode === 'optional' ? 20 : 0,
    };
  });
  server.get('/api/account/provider-catalog', async () => {
    const status = new Map((await hub.getProvidersStatus()).map(row => [row.name, row.status]));
    return { providers: providerCatalog.map(row => ({ ...row, sharedStatus: status.get(row.name) })) };
  });

  server.post('/api/account/connect-provider', async (request, reply) => {
    const consumer = request.account!;
    const input = z.object({
      provider: slug, providerName: z.string().trim().min(1).max(80).optional(),
      apiKey: personalKey.optional(), sourceUrl: z.string().url().max(2000).optional(),
      custom: customProvider.optional(),
    }).strict().parse(request.body);
    const { apiKey, sourceUrl } = input;
    const name = input.provider === 'other' ? input.providerName?.toLowerCase().replace(/[^a-z0-9]/g, '') : input.provider;
    const entry = providerCatalog.find(row => row.name === name);
    const rejected = (status: string, message: string) => {
      reply.code(422);
      return { success: false, saved: false, status, message };
    };
    if (!entry && input.provider === 'other' && name && input.custom) {
      validateCustomProvider(input.custom);
      if (apiKey && !(await hub.personalProviderStatus(consumer)).canStoreKeys) {
        throw httpError('Armazenamento protegido de credenciais indisponível', 503);
      }
      await saveAccountProvider(consumer, name, { apiKey, enabled: true, custom: input.custom });
      return { success: false, saved: true, pendingIntegration: true, provider: name,
        status: 'unimplemented', message: 'Provedor registrado como pendente de integração: ainda não há adaptador compatível.' };
    }
    if (entry?.requiresAdditionalConfiguration) {
      return rejected('configuration_required', 'O Apify exige um Actor configurado e uma franquia gratuita verificada pela administração.');
    }
    if (!entry || entry.mode === 'unsupported') {
      const state = entry && (await hub.getProvidersStatus()).find(row => row.name === entry.name);
      return state?.status === 'cost_blocked'
        ? rejected('cost_blocked', 'Conexão bloqueada pela política de custo zero.')
        : rejected('unsupported', 'Provedor não suportado para conexão individual. Consulte o catálogo.');
    }
    if (entry.requiresSource && !sourceUrl) return rejected('configuration_required', 'Informe a URL pública da fonte para validar a conexão.');
    if (entry.mode === 'required' && !apiKey) return rejected('configuration_required', 'Este provedor requer uma API Key.');
    validatePersonal(entry.name, apiKey);
    if (!await reserveProjectUse(consumer)) throw httpError('Cota diária de pesquisas atingida', 429);
    await saveAccountProvider(consumer, entry.name, { apiKey, enabled: true });
    let test;
    try {
      test = await hub.testPersonalProvider(consumer, entry.name, apiKey, sourceUrl);
    } catch (error) {
      await releaseProjectUse(consumer).catch(() => undefined);
      throw error;
    }
    return { success: test.success, saved: true, provider: entry.name, status: test.status, test };
  });

  server.get('/api/account/shared-providers', async () => {
    const providers = await hub.getProvidersStatus();
    return { providers: providers.filter(row => row.eligible && !row.status.startsWith('cost_blocked'))
      .map(({ name, category, capability, status, eligible, healthy, quota, observation, accessMode }) =>
        ({ name, category, capability, status, eligible, healthy, quota: quota?.daily?.limit ? { limit: quota.daily.limit, remaining: quota.daily.remaining } : undefined, observation: observation ? { timestamp: observation.timestamp, success: observation.success, results: observation.results } : undefined, accessMode })) };
  });

  const inventory = async (request: HubRequest) => {
    const providers = await hub.getProvidersStatus();
    return { providers: request.consumer ? providers.map(({ name, category, capability, status, eligible, healthy }) =>
      ({ name, category, capability, status, eligible, healthy })) : providers };
  };
  server.get('/api/providers', inventory);
  server.get('/api/providers/status', inventory);
  server.get('/api/providers/quotas', async () => ({
    quotas: (await hub.getProvidersStatus()).map(row => ({ name: row.name, ...row.quota })),
  }));
  server.get('/api/consumer/providers', async request => {
    if (!request.consumer) throw httpError('Use a chave ou a sessão do consumidor', 403);
    const consumerId = request.consumer;
    const accounts = await hub.getAccountsStatus();
    const providers = await hub.getProvidersStatus();
    const settings = hub.managedSettings();
    const consumer = settings.consumers?.find(c => c.id === consumerId);
    
    // Meus provedores: accounts where ownerId === consumerId
    const myAccounts = accounts.filter(row => row.account.ownerId === consumerId);
    
    // Provedores compartilhados: SHARED accounts from netaofreeroll that allow this consumer
    const sharedAccounts = accounts.filter(row => 
      row.account.visibility === 'SHARED' && 
      row.account.ownerId === 'netaofreeroll' && 
      row.account.sharingAuthorized &&
      row.account.allowedProjects.includes(consumerId)
    );
    
    // Also include keyless providers as shared
    const keylessProviders = ['contextdev', 'exa', 'parallel', 'youcom', 'duckduckgo', 'rss', 'atom', 'sitemap', 'hackernews'];
    const sharedProviderNames = new Set(sharedAccounts.map(a => a.account.provider));
    for (const name of keylessProviders) {
      const provider = providers.find(p => p.name === name);
      if (provider && provider.eligible) sharedProviderNames.add(name);
    }
    
    const formatAccount = (row: typeof accounts[0]) => ({
      name: row.account.provider,
      accountName: row.account.accountName,
      accountId: row.account.id,
      status: row.status,
      visibility: row.account.visibility,
      ownerId: row.account.ownerId,
      ownerName: row.account.ownerName,
      capabilities: providerDefinition(row.account.provider)[2] ?? [],
      quota: row.quota,
      hasCredential: row.account.hasCredential,
    });
    
    return {
      myProviders: myAccounts.map(formatAccount),
      sharedProviders: Array.from(sharedProviderNames).map(name => {
        const account = [...myAccounts, ...sharedAccounts].find(a => a.account.provider === name);
        const provider = providers.find(p => p.name === name);
        return {
          name,
          status: account?.status ?? provider?.status ?? 'unconfigured',
          capabilities: providerDefinition(name)[2] ?? [],
          quota: account?.quota ?? provider?.quota,
          hasCredential: account?.account.hasCredential ?? false,
          isKeyless: keylessProviders.includes(name),
        };
      }),
      consumer: consumer ? { id: consumer.id, label: consumer.label, providerPreference: consumer.providerPreference } : null,
    };
  });
  server.get('/api/metrics', async request => {
    const metrics = await hub.getMetrics(request.consumer);
    const feedback = discovery.feedback(request.consumer);
    const accepted = feedback.filter(row => row.status === 'accepted' || row.status === 'converted').length;
    return { ...metrics, feedback: { evaluated: feedback.length, accepted, rejected: feedback.length - accepted } };
  });
  const scopedProjects = (request: HubRequest, selected?: string) => discovery.projects()
    .filter(row => (!request.consumer || row.consumerId === request.consumer) && (!selected || row.id === selected));
  const sourceListing = async (request: HubRequest) => {
    const query = sourcePageInput.parse(request.query);
    const scope = new Set(scopedProjects(request, query.project).map(row => row.id));
    const rows = discovery.sources(query.project).filter(row => scope.has(row.project) &&
      (!query.status || row.quality.classification === query.status || row.availability === query.status) &&
      (!query.classification || row.quality.classification === query.classification) &&
      (!query.availability || row.availability === query.availability) &&
      (!query.provider || row.provider === query.provider) &&
      (query.minScore === undefined || row.quality.score >= query.minScore) &&
      (!query.q || `${row.title} ${row.url} ${row.domain ?? ''}`.toLowerCase().includes(query.q.toLowerCase())));
    return page(rows.sort((a, b) => {
      const byQuality = b.quality.score - a.quality.score;
      const byDate = b.lastSeen.localeCompare(a.lastSeen);
      if (query.sort === 'recent') return byDate || byQuality;
      if (query.sort === 'useful') return b.usefulResults - a.usefulResults || byQuality || byDate;
      if (query.sort === 'discovered') return b.firstSeen.localeCompare(a.firstSeen) || byQuality || byDate;
      if (query.sort === 'checked') return (b.lastChecked ?? '').localeCompare(a.lastChecked ?? '') || byDate || byQuality;
      return byQuality || byDate;
    }), query);
  };
  server.get('/api/sources', sourceListing);
  server.get('/api/discovery/status', async request => {
    const query = pageInput.parse(request.query);
    const projects = scopedProjects(request, query.project);
    const scope = new Set(projects.map(row => row.id));
    return { projects, runs: page(discovery.runs(query.project).filter(row => scope.has(row.project)), query) };
  });
  server.post('/api/discovery/run', async request => {
    const { project: requested } = z.object({ project: slug.optional() }).strict().parse(request.body ?? {});
    const scope = scopedProjects(request, requested);
    if (!scope.length) throw httpError('Projeto inexistente', 404);
    if (scope.length > 1) throw httpError('Informe o identificador do projeto', 422);
    return discovery.run(scope[0]!.id);
  });
  server.post('/api/feedback', async request => {
    if (!request.consumer) throw httpError('Use a chave ou a sessão do consumidor', 403);
    const batch = z.union([feedbackInput, z.object({ items: z.array(feedbackInput).min(1).max(50) }).strict()]).parse(request.body);
    const events = 'items' in batch ? batch.items : [batch];
    const searchIds = new Set(events.map(row => row.searchId));
    const runs = new Map(hub.searchHistory().filter(row => row.consumer === request.consumer && searchIds.has(row.id)).map(row => [row.id, row]));
    const records = events.map(({ searchId, url, status }) => {
      try { publicUrl(url); } catch { throw httpError('URL de resultado inválida', 422); }
      const run = runs.get(searchId);
      if (!run?.resultProofs?.includes(resultProof(url))) throw httpError('Resultado inexistente para este consumidor', 404);
      return { execution: run, url, status };
    });
    const result = await discovery.recordFeedbackBatch(records);
    return 'items' in batch ? { items: result } : result[0];
  });

  for (const action of ['enable', 'disable'] as const) {
    server.post(`/api/providers/:provider/${action}`, async request => {
      const name = request.params.provider!;
      const success = await (action === 'enable' ? hub.enableProvider(name) : hub.disableProvider(name));
      if (!success) throw httpError('Provedor inexistente', 404);
      return { success };
    });
  }

  const cap = z.number().int().nonnegative().max(1000000000);
  const accountIdParam = z.string().regex(/^acc-[a-z0-9]{8,32}$/);
  const accessModeEnum = z.enum(['PRIVADA', 'COMPARTILHADA_GERAL', 'COMPARTILHADA_SELETIVA', 'EXCLUSIVA']);
  const accountCreateInput = z.object({
    provider: slug,
    ownerId: z.string().trim().min(1).max(100),
    ownerName: z.string().trim().min(1).max(120),
    ownerEmail: z.string().email().max(254).optional(),
    accountName: z.string().trim().min(1).max(120),
    apiKey: z.string().trim().min(1).max(2048).optional(),
    accessMode: accessModeEnum.optional(),
    visibility: z.enum(['PRIVATE', 'SHARED']).default('PRIVATE'),
    priority: z.number().int().min(0).max(10000).default(100),
    rateLimit: z.number().int().min(1).max(10000).default(1),
    dailyLimit: z.number().int().min(1).max(1000000).optional(),
    monthlyLimit: z.number().int().min(1).max(100000000).optional(),
    allowedProjects: z.array(slug).max(100).optional().default([]),
    sharingAuthorized: z.boolean().default(false),
    zeroCostConfirmed: z.boolean().default(false),
    metadata: z.record(z.string(), z.unknown()).optional(),
  }).strict();
  const accountUpdateInput = z.object({
    ownerId: z.string().trim().min(1).max(100).optional(),
    ownerName: z.string().trim().min(1).max(120).optional(),
    ownerEmail: z.string().email().max(254).nullish().transform(value => value ?? undefined),
    accountName: z.string().trim().min(1).max(120).optional(),
    apiKey: z.string().trim().min(1).max(2048).optional(),
    clearCredential: z.boolean().optional(),
    accessMode: accessModeEnum.optional(),
    visibility: z.enum(['PRIVATE', 'SHARED']).optional(),
    enabled: z.boolean().optional(),
    status: z.enum(['PENDING', 'ACTIVE', 'COST_BLOCKED', 'SHARING_RESTRICTED', 'REVOKED']).optional(),
    priority: z.number().int().min(0).max(10000).optional(),
    rateLimit: z.number().int().min(1).max(10000).optional(),
    dailyLimit: z.number().int().min(1).max(1000000).nullable().optional().transform(value => value ?? undefined),
    monthlyLimit: z.number().int().min(1).max(100000000).nullable().optional().transform(value => value ?? undefined),
    allowedProjects: z.array(slug).max(100).optional(),
    sharingAuthorized: z.boolean().optional(),
    zeroCostConfirmed: z.boolean().optional(),
    metadata: z.record(z.string(), z.unknown()).optional(),
  }).strict().refine(value => value.status !== 'ACTIVE' || value.zeroCostConfirmed === true,
    'Ativar uma conta exige confirmação explícita de custo zero');
  const providerInput = z.object({
    apiKey: z.string().trim().max(2048).optional(), actorId: z.string().trim().max(256).optional(),
    priority: z.number().int().min(0).max(10000).optional(), dailyQuota: cap.optional(), monthlyQuota: cap.optional(),
    enabled: z.boolean().optional(), freeOnly: z.boolean().optional(),
  }).strict();
  server.patch('/api/providers/:provider', async request => {
    const name = request.params.provider!;
    if (!Object.hasOwn(hub.getConfig().providers, name)) throw httpError('Provedor inexistente', 404);
    const patch = providerInput.parse(request.body);
    await hub.updateSettings(saved => ({
      ...saved,
      providers: { ...saved.providers, [name]: {
        ...saved.providers?.[name], ...patch,
        ...(patch.apiKey !== undefined ? { freeOnly: patch.freeOnly === true } : {}),
      } },
    }));
    return (await hub.getProvidersStatus()).find(row => row.name === name);
  });
  server.post('/api/providers/:provider/test', async request => {
    const parsed = searchInput.parse({ ...(request.body as object), provider: request.params.provider });
    return hub.search({ ...parsed, options: { ...parsed.options, provider: request.params.provider } });
  });
  server.post('/api/providers/:provider/account', async request => {
    const name = z.enum(supportedAccountUsage).parse(request.params.provider);
    try { return await hub.refreshAccountUsage(name); }
    catch (error) { throw httpError(errorMessage(error), 502); }
  });

  server.get('/api/admin/settings', async () => ({ apiKey: key(), adminApiKey: admin(), allowedOrigins: origins(),
    audit: (hub.managedSettings().audit ?? []).slice(-50) }));
  server.put('/api/admin/owner-login', async request => {
    const auth = request.headers.authorization;
    if (!request.session && (typeof auth !== 'string' || !equal(auth, `Bearer ${admin()}`))) {
      throw httpError('Informe a chave administrativa', 403);
    }
    const input = z.object({ username: z.string().email().max(254).toLowerCase(), password: z.string().min(12).max(128) })
      .strict().parse(request.body);
    const password = await accounts.hashPassword(input.password);
    await hub.updateSettings(saved => ({
      ...saved,
      ownerLogin: { username: input.username, password },
      ownerPolicy: {
        ...DEFAULT_OWNER_POLICY,
        ...(saved.ownerPolicy ?? {}),
        [input.username]: { defaultProviderVisibility: 'PRIVATE', ownerType: 'admin' },
      },
    }));
    return { username: input.username, requiresAdminKey: false };
  });
  server.get('/api/admin/consumers', async () => ({
    consumers: (hub.managedSettings().consumers ?? []).filter(row => !row.removedAt)
      .map(({ id, label, createdAt, paused, dailySearchLimit, password }) => (
        { id, label, createdAt, paused: Boolean(paused), dailySearchLimit, hasPassword: Boolean(password) })),
  }));
  server.post('/api/admin/consumers', async request => {
    const input = z.object({ id: slug, label: z.string().trim().min(1).max(100) }).strict().parse(request.body);
    const apiKey = `fsh_${randomBytes(32).toString('base64url')}`;
    const row = { ...input, createdAt: new Date().toISOString() };
    await hub.updateSettings(saved => {
      const consumers = saved.consumers ?? [];
      if (consumers.some(entry => entry.id === row.id)) throw httpError('Consumidor já cadastrado', 409);
      return { ...saved, consumers: [...consumers, { ...row, tokenHash: tokenHash(apiKey), keyHint: 'fsh_••••' + apiKey.slice(-4) }] };
    });
    return { ...row, apiKey };
  });
server.patch('/api/admin/consumers/:id', async request => {
    const id = slug.parse(request.params.id);
    if (id === 'admin') throw httpError('A conta administrativa não pode ser removida', 403);
    const patch = z.object({ label: z.string().trim().min(1).max(100).optional(), paused: z.boolean().optional(),
      remove: z.literal(true).optional(), dailySearchLimit: z.number().int().min(1).max(1000000).nullable().optional() })
      .strict().parse(request.body);
    await hub.updateSettings(saved => {
      const consumers = saved.consumers ?? [];
      if (!consumers.some(row => row.id === id && !row.removedAt)) throw httpError('Consumidor inexistente', 404);
      return { ...saved, consumers: consumers.map(row => row.id !== id ? row : {
        ...row, label: patch.label ?? row.label, paused: patch.remove ? true : patch.paused ?? row.paused,
        removedAt: patch.remove ? new Date().toISOString() : undefined,
        dailySearchLimit: patch.dailySearchLimit === undefined ? row.dailySearchLimit : patch.dailySearchLimit ?? undefined,
      }), audit: patch.remove
? [...(saved.audit ?? []), { at: new Date().toISOString(), actor: 'admin', action: 'consumer.remove',
          target: id, detail: patch.label ?? consumers.find(row => row.id === id)?.label }].slice(-200)
        : saved.audit };
    });
    return { success: true };
  });
  server.post('/api/admin/consumers/batch-remove', async request => {
    const input = z.object({ ids: z.array(slug).min(1).max(100) }).strict().parse(request.body);
    const ids = input.ids;
    if (ids.includes('admin')) throw httpError('A conta administrativa não pode ser removida', 403);
    const results: Array<{ id: string; success: boolean; error?: string }> = [];
    await hub.updateSettings(saved => {
      const consumers = saved.consumers ?? [];
      const now = new Date().toISOString();
      const audit = [...(saved.audit ?? [])];
      const nextConsumers = consumers.map(row => {
        if (!ids.includes(row.id) || row.removedAt) return row;
        const existing = consumers.find(r => r.id === row.id);
        audit.push({ at: now, actor: 'admin', action: 'consumer.remove', target: row.id, detail: existing?.label });
        results.push({ id: row.id, success: true });
        return { ...row, paused: true, removedAt: now };
      });
      const notFound = ids.filter(id => !consumers.some(row => row.id === id && !row.removedAt));
      for (const id of notFound) results.push({ id, success: false, error: 'Consumidor inexistente ou já removido' });
      return {
        ...saved,
        consumers: nextConsumers,
        audit: audit.slice(-200),
      };
    });
    return { results };
  });
  server.get('/api/admin/availability', async () => {
    const providers = await hub.getProvidersStatus();
    const health = await hub.healthCheck(providers);
    const grouped: Record<string, Array<{
      name: string; status: string; healthy: boolean; circuitBreaker: string;
      reason: string | undefined; quota: { state: string; limit: number | null; remaining: number | null; daily?: { limit: number | null; remaining: number | null } };
      observation: { error: string | undefined; cooldownUntil: number | undefined; success: boolean; lastUsefulAt: string | undefined } | undefined;
      priority: number; enabled: boolean; configured: boolean; integrated: boolean;
    }>> = {};
    for (const row of providers) {
      const group = ['available', 'disabled', 'unconfigured', 'untested', 'unchecked'].includes(row.status) ? row.status
        : ['quota_exhausted', 'circuit_open', 'cost_blocked'].includes(row.status) ? 'restricted'
        : 'unavailable';
      (grouped[group] ??= []).push({
        name: row.name, status: row.status, healthy: row.healthy, circuitBreaker: row.circuitBreaker,
        reason: row.reason,
        quota: { state: row.quota.state, limit: row.quota.limit ?? null, remaining: row.quota.remaining ?? null,
          daily: row.quota.daily ? { limit: row.quota.daily.limit ?? null, remaining: row.quota.daily.remaining ?? null } : undefined },
        observation: row.observation ? {
          error: row.observation.error, cooldownUntil: row.observation.cooldownUntil, success: row.observation.success,
          lastUsefulAt: row.observation.lastUsefulAt,
        } : undefined,
        priority: row.priority, enabled: row.enabled, configured: row.configured, integrated: row.integrated,
      });
    }
    const order = ['available', 'restricted', 'unavailable', 'disabled', 'unconfigured', 'untested', 'unchecked'];
    return { providers, grouped, health, order };
  });
  server.get('/api/admin/accounts', async () => {
    const accounts = await hub.getAccountsStatus();
    const settings = hub.managedSettings();
    const ownerPolicy = settings.ownerPolicy ?? {};
    return { 
      accounts: accounts.map(row => ({
        ...row,
        account: {
          ...row.account,
          ownerType: row.account.ownerId ? getOwnerType(row.account.ownerId, settings) : 'unknown',
        }
      })),
      ownerPolicy 
    };
  });
  server.post('/api/admin/accounts', async request => {
    const input = accountCreateInput.parse(request.body);
    if (providerDefinition(input.provider)[1] === 'required' && !input.apiKey) {
      throw httpError('Informe a chave do provedor', 422);
    }
    return hub.createAccount(input);
  });
  server.get('/api/admin/accounts/:id', async request => {
    const id = accountIdParam.parse(request.params.id);
    return hub.getAccountStatus(id) ?? httpError('Conta de provedor inexistente', 404);
  });
  server.patch('/api/admin/accounts/:id', async request => {
    const id = accountIdParam.parse(request.params.id);
    return hub.updateAccount(id, accountUpdateInput.parse(request.body));
  });
  server.post('/api/admin/accounts/:id/revoke', async request => {
    const id = accountIdParam.parse(request.params.id);
    return hub.revokeAccount(id);
  });
  server.get('/api/admin/consumo/inventory', async () => hub.consumoInventory());
  server.get('/api/admin/consumo/by-consumer/:id', async request => {
    const id = slug.parse(request.params.id);
    return hub.consumoByConsumer(id);
  });
  server.patch('/api/admin/accounts/:id/mode', async request => {
    const id = accountIdParam.parse(request.params.id);
    const input = z.object({
      modo: z.enum(['privada', 'compartilhada-geral', 'compartilhada-seletiva', 'exclusiva']),
      allowedProjects: z.array(slug).optional(),
    }).strict().parse(request.body);
    return hub.setAccountMode(id, input);
  });
  server.patch('/api/admin/accounts/:id/limits', async request => {
    const id = accountIdParam.parse(request.params.id);
    const input = z.object({
      dailyLimit: z.number().int().min(1).optional().nullable(),
      monthlyLimit: z.number().int().min(1).optional().nullable(),
    }).strict().parse(request.body);
    return hub.setAccountLimits(id, input);
  });
  server.put('/api/admin/consumers/:id/password', async request => {
    const id = slug.parse(request.params.id);
    const { password } = z.object({ password: z.string().min(15).max(128) }).strict().parse(request.body);
    const credentials = await accounts.hashPassword(password);
    await hub.updateSettings(saved => {
      const consumers = saved.consumers ?? [];
      if (!consumers.some(row => row.id === id && !row.removedAt)) throw httpError('Consumidor inexistente', 404);
      return { ...saved, consumers: consumers.map(row => row.id === id ? { ...row, password: credentials } : row) };
    });
    return { id, passwordSet: true };
  });
  server.post('/api/admin/consumers/:id/validation-key', async request => {
    const id = slug.parse(request.params.id);
    const apiKey = `fsh_${randomBytes(32).toString('base64url')}`;
    const expiresAt = Date.now() + 15 * 60000;
    const validationKey = { tokenHash: tokenHash(apiKey), expiresAt };
    await hub.updateSettings(saved => {
      const consumers = saved.consumers ?? [];
      const consumer = consumers.find(row => row.id === id);
      if (!consumer || consumer.paused) throw httpError('Consumidor inexistente ou pausado', 404);
      if (consumer.validationKey && consumer.validationKey.expiresAt > Date.now()) {
        throw httpError('O consumidor já possui uma chave de validação vigente', 409);
      }
      return { ...saved, consumers: consumers.map(row => row.id === id ? { ...row, validationKey } : row) };
    });
    return { id, apiKey, expiresAt: new Date(expiresAt).toISOString() };
  });
  const credential = z.string().trim().min(12).max(2048).regex(/^\S+$/);
  server.put('/api/admin/keys', async request => {
    const input = z.object({ apiKey: credential.optional(), adminApiKey: credential.optional() }).strict().parse(request.body);
    await hub.updateSettings(saved => {
      if (equal(input.apiKey ?? key(), input.adminApiKey ?? admin())) throw httpError('Use chaves distintas', 400);
      return { ...saved, ...input };
    });
    return { success: true };
  });
  const origin = z.string().url().refine(value => /^https?:\/\//.test(value) && new URL(value).origin === value, 'Use uma origem HTTP(S) sem caminho');
  server.put('/api/admin/origins', async request => {
    const input = z.object({ origins: z.array(origin).max(50) }).parse(request.body);
    await hub.updateSettings(saved => ({ ...saved, allowedOrigins: [...new Set(input.origins)] }));
    return { success: true };
  });
  server.get('/api/admin/dashboard', async () => {
    const providers = await hub.getProvidersStatus();
    const metrics = await hub.getMetrics();
    const fallback = await hub.fallbackPlan({ query: '', options: { category: 'search' } });
    const history = hub.searchHistory();
    const zone = 'America/Sao_Paulo';
    const dayFormat = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' });
    const dayKey = (timestamp: string) => dayFormat.format(new Date(timestamp));
    const days = new Map<string, { date: string; searches: number; success: number; empty: number; error: number;
      cached: number; fallbacks: number; latencySum: number; latencyCount: number }>();
    const dayList: string[] = [];
    const now = Date.now();
    for (let index = 29; index >= 0; index--) {
      const key = dayFormat.format(new Date(now - index * 86400000));
      dayList.push(key);
      days.set(key, { date: key, searches: 0, success: 0, empty: 0, error: 0, cached: 0, fallbacks: 0, latencySum: 0, latencyCount: 0 });
    }
    const providerStats = new Map<string, { name: string; searches: number; successes: number; cached: number;
      fallbacks: number; latencySum: number; latencyCount: number }>();
    const availability = new Map<string, number>();
    const hourFormat = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', hourCycle: 'h23' });
    const hours = new Map<string, { hour: string; searches: number; success: number; empty: number; error: number;
      cached: number; fallbacks: number; latencySum: number; latencyCount: number }>();
    for (let index = 23; index >= 0; index--) {
      const at = new Date(now - index * 3600000);
      const key = dayFormat.format(at) + ' ' + hourFormat.format(at);
      hours.set(key, { hour: key, searches: 0, success: 0, empty: 0, error: 0, cached: 0, fallbacks: 0, latencySum: 0, latencyCount: 0 });
    }
    for (const row of history) {
      const stamp = Date.parse(row.timestamp);
      if (Number.isFinite(stamp) && now - stamp <= 24 * 3600000) {
        const at = new Date(stamp);
        const bucket = hours.get(dayFormat.format(at) + ' ' + hourFormat.format(at));
        if (bucket) {
          bucket.searches++;
          if (row.status === 'success') bucket.success++;
          else if (row.status === 'empty') bucket.empty++;
          else bucket.error++;
          if (row.fromCache) bucket.cached++;
          bucket.fallbacks += row.fallbacks ?? 0;
          if (typeof row.latencyMs === 'number') { bucket.latencySum += row.latencyMs; bucket.latencyCount++; }
        }
      }
      const day = days.get(dayKey(row.timestamp));
      if (day) {
        day.searches++;
        if (row.status === 'success') day.success++;
        else if (row.status === 'empty') day.empty++;
        else day.error++;
        if (row.fromCache) day.cached++;
        day.fallbacks += row.fallbacks ?? 0;
        if (typeof row.latencyMs === 'number') { day.latencySum += row.latencyMs; day.latencyCount++; }
      }
      const name = row.provider ?? row.requestedProvider;
      if (name && name !== 'auto') {
        const stat = providerStats.get(name) ?? { name, searches: 0, successes: 0, cached: 0, fallbacks: 0, latencySum: 0, latencyCount: 0 };
        stat.searches++;
        if (row.status === 'success') stat.successes++;
        if (row.fromCache) stat.cached++;
        stat.fallbacks += row.fallbacks ?? 0;
        if (typeof row.latencyMs === 'number') { stat.latencySum += row.latencyMs; stat.latencyCount++; }
        providerStats.set(name, stat);
      }
    }
    for (const row of providers) {
      const group = ['available', 'disabled', 'unconfigured', 'untested', 'unchecked'].includes(row.status) ? row.status
        : ['quota_exhausted', 'circuit_open', 'cost_blocked'].includes(row.status) ? 'restricted'
        : 'unavailable';
      availability.set(group, (availability.get(group) ?? 0) + 1);
    }
    const accounts = await hub.getAccountsStatus();
    
    // Calculate active projects (consumers with dailySearchLimit or password, not paused)
    const consumers = hub.managedSettings().consumers ?? [];
    const activeProjects = consumers.filter(c => !c.paused && (c.dailySearchLimit || c.password)).length;
    
    // Calculate available free quotas from eligible providers
    let availableQuotas = 0;
    const availableQuotasDetails = [];
    for (const provider of providers) {
      if (!provider.integrated) continue;
      if (provider.status === 'available' || provider.status === 'untested' || provider.status === 'unchecked') {
        const daily = provider.quota?.daily;
        const monthly = provider.quota?.monthly;
        let providerAvailable = 0;
        let detail = '';
        if (daily?.limit != null && daily.remaining != null) {
          providerAvailable += daily.remaining;
          detail += `diária: ${daily.remaining}/${daily.limit}`;
        }
        if (monthly?.limit != null && monthly.remaining != null) {
          providerAvailable += monthly.remaining;
          detail += (detail ? ' · ' : '') + `mensal: ${monthly.remaining}/${monthly.limit}`;
        }
        if (daily?.limit == null && monthly?.limit == null) {
          providerAvailable = Infinity;
          detail = 'ilimitada';
        }
        if (providerAvailable > 0 && providerAvailable !== Infinity) {
          availableQuotas += providerAvailable;
          availableQuotasDetails.push({ name: provider.name, available: providerAvailable, detail });
        } else if (providerAvailable === Infinity) {
          availableQuotasDetails.push({ name: provider.name, available: 'ilimitada', detail });
        }
      }
    }
    
    return {
      providers, accounts,
      activeProjects,
      availableQuotas,
      availableQuotasDetails,
      accountSummary: {
        total: accounts.length,
        active: accounts.filter(row => row.status === 'available' || row.status === 'empty' || row.status === 'untested').length,
        blocked: accounts.filter(row => row.status === 'blocked').length,
        shared: accounts.filter(row => row.account.visibility === 'SHARED').length,
      },
      metrics, health: await hub.healthCheck(providers), fallback,
      analytics: {
        hours: [...hours.values()].map(row => ({ ...row,
          latencyMs: row.latencyCount ? Math.round(row.latencySum / row.latencyCount) : null })),
        days: dayList.map(key => {
          const row = days.get(key)!;
          return { ...row, latencyMs: row.latencyCount ? Math.round(row.latencySum / row.latencyCount) : null };
        }),
        providers: [...providerStats.values()].map(row => ({
          ...row, successRate: row.searches ? row.successes / row.searches : null,
          avgLatencyMs: row.latencyCount ? Math.round(row.latencySum / row.latencyCount) : null,
        })).sort((a, b) => b.searches - a.searches),
        availability: Object.fromEntries(availability),
        quotas: providers.filter(row => row.integrated).map(row => ({
          name: row.name, status: row.status,
          daily: row.quota?.daily?.limit != null ? { used: row.quota.daily.used, limit: row.quota.daily.limit } : null,
          monthly: row.quota?.monthly?.limit != null ? { used: row.quota.monthly.used, limit: row.quota.monthly.limit } : null,
        })),
      },
      lastScheduledRun: discovery.runs().filter(run => run.trigger === 'scheduled')
        .reduce<{ started: string; status: string } | undefined>((latest, run) =>
          !latest || latest.started < run.started ? { started: run.started, status: run.status } : latest, undefined),
      productivity: discoveryProductivity(discovery, history, hub.managedSettings().consumers ?? [], metrics.aggregates.daily),
    };
  });
  server.get('/api/admin/fallback', async request => {
    const { category } = z.object({ category: categories.default('search') }).parse(request.query);
    const { order, effectiveOrder, skipped } = await hub.fallbackPlan({
      query: '', options: { category, ...(category === 'discovery' ? { sourceUrls: ['https://example.org/'] } : {}) },
    });
    const lastSuccess = hub.searchHistory().find(run => run.requestedProvider === 'auto' && !run.fromCache &&
      run.status === 'success' && run.provider);
    return { order, effectiveOrder, skipped, category, lastSuccess: lastSuccess &&
      { provider: lastSuccess.provider, timestamp: lastSuccess.timestamp } };
  });
  server.put('/api/admin/fallback', async request => {
    const { order } = z.object({ order: z.array(slug).min(1).max(100) }).parse(request.body);
    if (order.some(name => !Object.hasOwn(hub.getConfig().providers, name))) throw httpError('Provedor inexistente na ordem', 400);
    await hub.updateSettings(saved => ({ ...saved, fallbackOrder: [...new Set(order)] }));
    return { order: hub.fallbackOrder() };
  });
  server.post('/api/admin/fallback/reset', async () => {
    await hub.resetFallback();
    return { order: hub.fallbackOrder() };
  });
  server.get('/api/history', async request => {
    const query = pageInput.parse(request.query);
    return page(hub.searchHistory().filter(run => (!query.provider || [run.provider, run.requestedProvider].includes(query.provider))
      && (!query.status || run.status === query.status) && (!query.q || run.query.toLowerCase().includes(query.q.toLowerCase()))), query);
  });
  server.get('/api/logs', async request => {
    const query = pageInput.parse(request.query);
    const entries = hub.searchHistory().flatMap(run => run.attempts.map(attempt => ({ id: run.id, timestamp: run.timestamp, ...attempt })));
    return page(entries.filter(row => (!query.provider || query.provider === row.provider)
      && (!query.status || query.status === row.status) && (!query.q || (row.reason ?? '').toLowerCase().includes(query.q.toLowerCase()))), query);
  });

  server.get('/api/admin/sources/summary', async () => {
    const sources = discovery.sources();
    const weekAgo = Date.now() - 7 * 86400000;
    return {
      total: sources.length,
      recent: sources.filter(row => Date.parse(row.firstSeen) >= weekAgo).length,
      available: sources.filter(row => row.availability === 'available').length,
      unavailable: sources.filter(row => row.availability && row.availability !== 'available').length,
      permanent: sources.filter(row => row.kind === 'source').length,
      items: sources.filter(row => row.kind !== 'source').length,
    };
  });
  server.get('/api/discovery/projects', async () => ({ projects: discovery.projects() }));
  server.put('/api/discovery/projects', async request => discovery.saveProject(discoveryProjectSchema.parse(request.body)));
  server.post('/api/discovery/projects/:id/run', async request => discovery.run(slug.parse(request.params.id)));
  server.get('/api/discovery/sources', sourceListing);
  server.get('/api/discovery/runs', async request => {
    const query = pageInput.parse(request.query);
    return page(discovery.runs(query.project).filter(row => !query.status || row.status === query.status), query);
  });
  let localSync: ReturnType<typeof usage.sync> | undefined;
  const usageTimer = options.scheduleDiscovery !== false ? setInterval(() => {
    localSync = usage.sync('local');
    void localSync.catch(() => logger.warn('Falha na coleta agendada de consumo'));
  }, 60000).unref() : undefined;
  const close = async () => {
    clearInterval(usageTimer);
    await localSync?.catch(() => undefined);
    await discovery.close();
    await hub.shutdown();
  };
  routes.push(...createGatewayRoutes({
    hub,
    reserveConsumerUse: reserveProjectUse,
    releaseConsumerUse: releaseProjectUse,
    consumerQuota: async id => {
      const consumer = consumerById(id);
      if (!consumer || !(consumer.password || consumer.dailySearchLimit)) return null;
      return accounts.quota(id, consumer.dailySearchLimit);
    },
  }));
  return { routes, authorize, origins, close, discovery, usage, probeDue: () => hub.probeDue() };
}

export function apiError(error: unknown, request: { method: string; route?: string; id: string }) {
  if (error instanceof z.ZodError) return { status: 400, payload: { message: 'Dados inválidos', issues: error.issues } };
  if (error instanceof SearchExecutionError) return { status: 503, payload: { message: error.message, execution: error.execution } };
  const code = (error as { statusCode?: number } | null)?.statusCode;
  const status = typeof code === 'number' && code >= 400 && code < 600 ? code : 500;
  if (status >= 500) logger.error({ error: errorMessage(error), method: request.method,
    route: request.route, requestId: request.id, status }, 'Request failed');
  return { status, payload: status === 500
    ? { message: 'O Hub não conseguiu concluir a operação. Tente novamente', requestId: request.id }
    : { message: errorMessage(error) } };
}
