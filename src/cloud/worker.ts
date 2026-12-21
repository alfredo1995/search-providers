import { randomUUID, timingSafeEqual } from 'node:crypto';
import axios from 'axios';
import { z } from 'zod';
import { apiError, createHubService, type HubRequest } from '@/api/routes';
import { resolveAppConfig } from '@/config';
import { useWorkerPublicFetch } from '@/utils/public-fetch';
import { readLimitedBody } from '@/utils/limited-body';
import { WorkerStorage, type ObjectStorage } from './storage';
import { includeProviderCredentials, reconcileRecovery, type RecoverySnapshot } from './recovery';

interface Fetcher {
  fetch(request: Request): Promise<Response>;
}

interface Env {
  ASSETS: Fetcher;
  HUB: { getByName(name: string): Fetcher };
  FSH_IMPORT_KEY?: string;
  USAGE_TELEMETRY?: Fetcher;
  LEGACY_HUB?: { getByName(name: string): Fetcher };
}
declare const LEGACY_EXPORT: boolean;

const bootstrapPath = '/api/admin/import-local-state';
const scheduledPath = '/internal/scheduled';
const legacySnapshotPath = '/internal/legacy-recovery-snapshot';
const recoveryPath = '/api/admin/recover-legacy';
const recoveryInput = z.object({
  apply: z.boolean().default(false),
  matchedAccounts: z.array(z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/)).max(100),
}).strict();
useWorkerPublicFetch();
axios.defaults.adapter = 'fetch';

function json(data: object, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
}

export class HubObject implements Fetcher {
  private readonly storage: WorkerStorage;
  private service?: ReturnType<typeof createHubService>;
  private requests = new Map<string, number>();
  private minute = -1;
  private recovering = false;
  private active = new Set<Promise<Response>>();

  constructor(context: { storage: ObjectStorage }, private readonly env: Env) {
    this.storage = new WorkerStorage(context.storage);
  }

  private initialize() {
    if (this.service) return this.service;
    const config = resolveAppConfig();
    this.service = createHubService({ ...config, server: { ...config.server, nodeEnv: 'production', logLevel: 'warn' } }, {
      storage: this.storage,
      scheduleDiscovery: false,
      cloud: true,
      usageTelemetry: this.env.USAGE_TELEMETRY,
    }).then(service => {
      this.storage.activate();
      return service;
    }).catch(error => {
      this.service = undefined;
      throw error;
    });
    return this.service;
  }

  private async importState(request: Request) {
    const secret = this.env.FSH_IMPORT_KEY;
    if (!secret || request.method !== 'POST') return json({ message: 'Rota indisponível' }, 404);
    const input = Buffer.from(request.headers.get('Authorization') ?? '');
    const expected = Buffer.from(`Bearer ${secret}`);
    if (input.length !== expected.length || !timingSafeEqual(input, expected)) {
      return json({ message: 'Credencial de migração inválida' }, 401);
    }
    if (this.service || this.storage.hasImport() || this.storage.isActive()) return json({ message: 'A base já foi inicializada' }, 409);
    const contents = await readLimitedBody(request.body, 12 * 1024 * 1024);
    try {
      const data: unknown = JSON.parse(contents.toString('utf8'));
      await this.storage.initialize();
      if (this.service || this.storage.hasImport() || this.storage.isActive()) return json({ message: 'A base já foi inicializada' }, 409);
      return json(this.storage.importSnapshot(data), 201);
    } catch {
      return json({ message: 'A base JSON não pôde ser importada' }, 422);
    }
  }

  private rateLimited(ip: string) {
    const now = Math.floor(Date.now() / 60000);
    if (this.minute !== now) {
      this.requests.clear();
      this.minute = now;
    }
    const requests = (this.requests.get(ip) ?? 0) + 1;
    this.requests.set(ip, requests);
    return requests > 100;
  }

  fetch(request: Request): Promise<Response> {
    const path = new URL(request.url).pathname;
    if (this.recovering) return Promise.resolve(json({ message: 'Recuperação em andamento. Tente novamente.' }, 503));
    if (path === legacySnapshotPath) return this.legacySnapshot(request);
    if (path === recoveryPath) return this.recoverLegacy(request);
    const pending = this.handleRequest(request);
    this.active.add(pending);
    return pending.finally(() => this.active.delete(pending));
  }

  private async legacySnapshot(request: Request) {
    if (typeof LEGACY_EXPORT === 'undefined' || !LEGACY_EXPORT || request.method !== 'POST') {
      return json({ message: 'Rota inexistente' }, 404);
    }
    await this.initialize();
    const data = this.storage.recoverySnapshot();
    includeProviderCredentials(data, resolveAppConfig().providers);
    return json(data);
  }

  private async recoverLegacy(request: Request) {
    if (!this.env.LEGACY_HUB || request.method !== 'POST') return json({ message: 'Rota inexistente' }, 404);
    if (!request.headers.get('Authorization')?.startsWith('Bearer ')) return json({ message: 'Informe a chave administrativa' }, 401);
    const service = await this.initialize();
    const auth: HubRequest = { path: '/api/admin/session', method: 'GET', headers: { authorization: request.headers.get('Authorization')! },
      remoteAddress: '127.0.0.1', query: {}, params: {} };
    service.authorize(auth);
    if (!auth.session) return json({ message: 'Informe a chave administrativa' }, 403);
    if (this.recovering || this.storage.hasRecoveredLegacy()) return json({ message: 'Recuperação em andamento ou já aplicada' }, 409);
    this.recovering = true;
    try {
      const data = recoveryInput.parse(JSON.parse((await readLimitedBody(request.body, 16384)).toString('utf8')));
      await Promise.allSettled(this.active);
      const legacy = await this.env.LEGACY_HUB.getByName('primary').fetch(new Request('https://hub.internal' + legacySnapshotPath, { method: 'POST' }));
      if (!legacy.ok) return json({ message: 'Base anterior indisponível' }, 502);
      const plan = reconcileRecovery(this.storage.recoverySnapshot(), await legacy.json() as RecoverySnapshot, data.matchedAccounts);
      if (data.apply) {
        this.storage.restoreLegacy(plan);
        this.service = undefined;
      }
      return json({ applied: data.apply, searches: plan.searches, consumers: plan.consumers });
    } catch (error) {
      if (error instanceof z.ZodError || error instanceof SyntaxError) return json({ message: 'Dados de recuperação inválidos' }, 400);
      // The reconciliation snapshot contains secrets. Never log its contents or raw storage errors.
      return json({ message: 'A reconciliação das bases não pôde ser concluída' }, 409);
    } finally {
      this.recovering = false;
    }
  }

  private async handleRequest(request: Request) {
    const url = new URL(request.url);
    const headers = new Headers({ 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', Vary: 'Origin' });
    const send = (status: number, data?: object) => data === undefined || request.method === 'HEAD'
      ? new Response(null, { status, headers }) : Response.json(data, { status, headers });
    let routePath: string | undefined;
    try {
      if (url.pathname === bootstrapPath) return await this.importState(request);
      if (this.env.FSH_IMPORT_KEY && !this.storage.hasImport() && !this.storage.isActive()) {
        return json({ message: 'Migração aguardando a base JSON' }, 503);
      }
      const service = await this.initialize();
      if (url.pathname === scheduledPath) {
        try {
          await service.discovery.runDue();
          await service.probeDue();
        }
        finally { await service.usage.sync('cron'); }
        await this.storage.cleanupExpired();
        return new Response(null, { status: 204 });
      }
      const origin = request.headers.get('Origin');
      if (origin && service.origins().includes(origin)) {
        headers.set('Access-Control-Allow-Origin', origin);
        if (request.method === 'OPTIONS') {
          headers.set('Access-Control-Allow-Methods', 'GET, HEAD, POST, PUT, PATCH');
          headers.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
          return send(204);
        }
      }
      const remoteAddress = request.headers.get('CF-Connecting-IP') ?? '127.0.0.1';
      if (this.rateLimited(remoteAddress)) return send(429, { message: 'Limite de requisições atingido' });
      const match = this.matchRoute(service.routes, url, request.method);
      routePath = match?.route.path;
      const adapted: HubRequest = {
        path: routePath ?? url.pathname, method: request.method, remoteAddress,
        headers: Object.fromEntries(request.headers), query: Object.fromEntries(url.searchParams), params: match?.params ?? {},
      };
      const failure = service.authorize(adapted);
      if (failure) return send(failure.status, { message: failure.message });
      if (!match) return send(404, { message: 'Rota inexistente' });
      const payload = await readLimitedBody(request.body, 262144);
      if (payload.length) {
        if (!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json')) {
          return send(415, { message: 'Use Content-Type application/json' });
        }
        try { adapted.body = JSON.parse(payload.toString('utf8')); }
        catch { return send(400, { message: 'Corpo JSON inválido' }); }
      }
      let status = 200;
      let sent: object | undefined;
      const reply = {
        code(value: number) { status = value; return reply; },
        send(payload: object) { sent = payload; return reply; },
        header(name: string, value: string) { headers.set(name, value); return reply; },
      };
      const data = await match.route.handle(adapted, reply);
      return send(status, sent ?? data as object | undefined);
    } catch (error) {
      const { status, payload } = apiError(error, { id: randomUUID(), method: request.method, route: routePath });
      return send(status, payload);
    }
  }

  private matchRoute(routes: Awaited<ReturnType<typeof createHubService>>['routes'], url: URL, method: string) {
    const segments = url.pathname.split('/');
    const verb = method === 'HEAD' ? 'GET' : method;
    for (const route of routes) {
      const pattern = route.path.split('/');
      if (route.method !== verb || pattern.length !== segments.length) continue;
      if (!pattern.every((part, index) => part.startsWith(':') || part === segments[index])) continue;
      const params = Object.fromEntries(pattern.flatMap((part, index) =>
        part.startsWith(':') ? [[part.slice(1), decodeURIComponent(segments[index]!)]] : []));
      return { route, params };
    }
  }
}

export default {
  fetch(request: Request, env: Env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/v1/')) {
      return env.HUB.getByName('primary').fetch(request);
    }
    if (url.pathname === '/admin' || url.pathname.startsWith('/admin/')) url.pathname = '/';
    if (url.pathname === '/consumer-login') url.pathname = '/login';
    if (url.pathname === '/login') return env.ASSETS.fetch(new Request(url, request));
    return env.ASSETS.fetch(new Request(url, request));
  },
  async scheduled(_event: unknown, env: Env) {
    const result = await env.HUB.getByName('primary').fetch(new Request('https://hub.internal' + scheduledPath, { method: 'POST' }));
    if (!result.ok && result.status !== 503) throw new Error(`Hub cron failed (${result.status})`);
  },
};
