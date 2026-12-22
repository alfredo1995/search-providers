
import { createHash, randomUUID } from 'node:crypto';
import type { AppConfig, ProviderConfig, SearchQuery, SearchResponse } from '@/types';
import { resolveAppConfig } from '@/config';
import { openStorage, type StorageBackend } from '@/storage';
import { createLogger, getLogger } from '@/utils/logger';
import { ProviderFactory } from '@/providers/factory';
import { providerDefinition } from '@/providers/catalog';
import { readAccountUsage, supportedAccountUsage, type AccountProvider } from '@/providers/account-usage';
import { ProviderManager } from './provider-manager';
import { subrequestBudget, SUBREQUEST_BUDGET_LIMIT } from './subrequest-budget';
import { QuotaManager } from './quota-manager';
import { DeduplicationEngine, ResultNormalizer } from './result-processor';
import { recordSearch, reportingDay, searchRollups, type SearchRollups } from './search-rollups';
import { ProviderCredentials, personalProviderMode, personalProviderModes } from './provider-credentials';
import { RateLimiter, accountBlockedReason, accountPublic, newAccountId, normalizeAccountInput, getDefaultVisibility } from './multi-account';
import {
  attachExecution, errorMessage, resultProof, SEARCH_HISTORY_KEY, SearchExecutionError, SETTINGS_KEY, SourceDocumentError, writeState,
  type ManagedSettings, type PersonalProvider, type ProviderAccount, type ProviderAccountInput, type ProviderAttempt, type ProviderObservation, type SearchExecution, type AccountRuntimeStatus,
} from './operations';

const observationKey = (name: string) => `hub:observation:${name}`;
const searchJournalKey = 'hub:search-journal:v2';
const integratedProviders = new Set(ProviderFactory.getAvailableProviders());
const keylessProviders = new Set(['contextdev', 'exa', 'parallel', 'youcom']);
const verifiedProviders = ['firecrawl', 'tavily', 'langsearch', 'socialcrawl', 'duckduckgo', 'rss', 'atom', 'sitemap', 'hackernews', 'contextdev', 'parallel', 'youcom', 'apish', 'browserbase', 'hasdata', 'crawl4ai', 'string', 'keenable', 'tinyfish', 'valueserp', 'scrapedo', 'yep', 'zenserp', 'valyu', 'searxng'];
const defaultDailyLimits: Readonly<Record<string, number>> = { youcom: 100, langsearch: 33, socialcrawl: 5, hackernews: 100, apish: 10, browserbase: 20, hasdata: 20, crawl4ai: 20, string: 10, keenable: 200, tinyfish: 200, valueserp: 5, scrapedo: 33, yep: 10, zenserp: 2, valyu: 40, oxylabs: 10, serpapi: 250, brightdata: 200, scrapingant: 200, decodo: 200, diffbot: 100, nimble: 100, scrapfly: 100, browserless: 100, hyperbrowser: 100, crawlbase: 200, geekflare: 250, searxng: 100, google: 100, bing: 100, yahoo: 100, ask: 100 };
const defaultMonthlyLimits: Readonly<Record<string, number>> = { firecrawl: 1000, scrapedo: 1000, keenable: 100000, valyu: 1000, serpapi: 250, brightdata: 5000, scrapingant: 10000, decodo: 10000, diffbot: 10000, nimble: 5000, scrapfly: 1000, browserless: 1000, hyperbrowser: 5000, crawlbase: 5000, geekflare: 500 };
const uncappedDailyReference = 100;
const validationAgeMs = 48 * 3600000;
const probeState = 'hub:provider-probe';
const probeSources: Record<string, string> = {
  rss: 'https://nodejs.org/en/feed/blog.xml',
  atom: 'https://go.dev/blog/feed.atom',
  sitemap: 'https://nodejs.org/sitemap.xml',
};
const personalName = (consumer: string, provider: string) => `personal:${consumer}:${provider}`;
const unconfirmedBilling = /PAYGO zero.*sem confirma|recarga.*sem bloqueio|bloqueio de recarga.*não foi confirmado|plano Free.*sem confirmação/i;

function personalFailureStatus(reason: string) {
  if (unconfirmedBilling.test(reason)) return 'cost_blocked';
  if (/Authentication failed|Unauthorized|invalid api key|\b401\b|\b403\b/i.test(reason)) return 'auth_error';
  if (/\b402\b|quota exceeded|cota do provedor esgotada/i.test(reason)) return 'quota_exhausted';
  if (/\b429\b|\b5\d\d\b|timeout|timed out|econn|network/i.test(reason)) return 'temporary_error';
  return 'operational_error';
}
type DiscoveryYield = Readonly<Record<string, number>>;
const costReasons: Record<string, string> = {
  brave: 'Falta confirmar a política de cobrança da chave e a permissão de retenção de resultados',
  tavily: 'A conta precisa confirmar limite PAYGO zero e plano Researcher',
  jina: 'A modalidade de busca exige chave com cobrança e recarga verificadas',
  scraperapi: 'O saldo da conta está separado da confirmação de plano gratuito e de excedente',
  scrapingbee: 'Os créditos disponíveis podem pertencer ao período de teste',
  zenrows: 'Falta confirmar se a chave pertence ao plano gratuito sem compra de créditos',
  apify: 'Falta confirmar o plano da conta e a disponibilidade e o preço do Actor',
  zyte: 'A oferta gratuita é um teste de 30 dias e a franquia da chave está sem confirmação',
  linkup: 'Falta verificar a renovação dos créditos grátis e o bloqueio de cobrança',
  searchapi: 'O saldo informado não comprova franquia mensal ou teto zero',
  serper: 'Os créditos de entrada exigem verificação de saldo e de recarga',
  browserbase: 'A franquia existe, mas o plano e a cobrança de excedente desta chave precisam de confirmação',
  hasdata: 'Os créditos de teste precisam de verificação de cobrança e renovação',
  spider: 'A API do Spider opera em pay-as-you-go por requisição; não há franquia gratuita confirmada',
  oxylabs: 'A cota do plano Oxylabs está esgotada e a modalidade gratuita da conta não foi confirmada',
};

export class SearchEngine {
  private readonly logger = getLogger().child({ component: 'search-engine' });
  private readonly config: AppConfig;
  private readonly configuredPriority: Record<string, number>;
  private readonly providerManager: ProviderManager;
  private readonly resultNormalizer = new ResultNormalizer();
  private readonly deduplicationEngine = new DeduplicationEngine();
  private quotaManager!: QuotaManager;
  private storage!: StorageBackend;
  private initialization?: Promise<void>;
  private settings: ManagedSettings = {};
  private settingsQueue: Promise<unknown> = Promise.resolve();
  private history: SearchExecution[] = [];
  private rollups: SearchRollups = {};
  private observations = new Map<string, ProviderObservation>();
  private configured = new Set<string>();
  private accountUsage = new Map<string, Awaited<ReturnType<typeof readAccountUsage>>>();
  private accounts = new Map<string, ProviderAccount>();
  private accountRuntimes = new Map<string, { account: ProviderAccount; provider: string; config: ProviderConfig }>();
  private readonly rateLimiter = new RateLimiter();
  private readonly credentials = new ProviderCredentials();
  private readonly personal = new Map<string, { provider: string; config: ProviderConfig; entry: PersonalProvider }>();
  private runningProbe?: Promise<void>;
  private readonly inFlightSearches = new Map<string, Promise<SearchResponse>>();

  constructor(config?: Partial<AppConfig>, private readonly managed = false, private readonly storageOverride?: StorageBackend) {
    const resolved = resolveAppConfig(config);
    this.config = structuredClone(resolved);
    const order = this.config.fallback.providers;
    const ordered = new Set(order);
    this.configuredPriority = Object.fromEntries(Object.entries(this.config.providers).map(([name, provider]) => [
      name, ordered.has(name) ? order.indexOf(name) + 1 : order.length + provider.priority,
    ]));
    createLogger(this.config.server);
    this.providerManager = new ProviderManager(this.config.circuitBreaker, this.config.metrics.enabled);
  }

  initialize(): Promise<void> {
    this.initialization ??= this.load().catch(error => {
      this.initialization = undefined;
      throw error;
    });
    return this.initialization;
  }

  private async load(): Promise<void> {
    const { databaseUrl } = this.config;
    this.storage = this.storageOverride ?? await openStorage({
      path: databaseUrl.replace(/^(sqlite|json):/, ''),
      format: databaseUrl.startsWith('json:') ? 'json' : undefined,
    });
    if (this.storageOverride) await this.storage.initialize();
    this.quotaManager = new QuotaManager(this.storage, this.config.quotaResetDay);
    this.providerManager.setDependencies(this.quotaManager, this.storage);
    if (this.config.metrics.enabled) await this.storage.cleanupMetrics(this.config.metrics.retentionDays);
    if (this.managed) this.settings = await this.storage.get<ManagedSettings>(SETTINGS_KEY) ?? {};
    const journal = await this.storage.get<{ history: SearchExecution[]; rollups: SearchRollups }>(searchJournalKey);
    const savedHistory = journal?.history ?? await this.storage.get<SearchExecution[]>(SEARCH_HISTORY_KEY) ?? [];
    this.history = this.recentHistory(savedHistory);
    this.rollups = journal?.rollups ?? {};
    if (!journal) for (const run of savedHistory) recordSearch(this.rollups, run);
    for (const name of Object.keys(this.config.providers)) {
      const saved = await this.storage.get<ProviderObservation>(observationKey(name));
      if (saved) this.observations.set(name, saved);
      const account = await this.storage.get<Awaited<ReturnType<typeof readAccountUsage>>>(`hub:account:${name}`);
      if (account) this.accountUsage.set(name, account);
      await this.register(name);
    }
    for (const consumer of this.settings.consumers ?? []) await this.registerPersonalProviders(consumer);
    for (const account of this.settings.providerAccounts ?? []) await this.registerAccount(account);
  }

  private async registerPersonalProviders(consumer: NonNullable<ManagedSettings['consumers']>[number], previous?: typeof consumer) {
    if (!this.config.server.zeroCostOnly) return;
    const names = new Set([...Object.keys(previous?.personalProviders ?? {}), ...Object.keys(consumer.personalProviders ?? {})]);
    for (const provider of names) {
      const entry = consumer.personalProviders?.[provider];
      const prior = previous?.personalProviders?.[provider];
      if (previous && prior === entry && previous.paused === consumer.paused) continue;
      const name = personalName(consumer.id, provider);
      this.personal.delete(name);
      this.providerManager.unregister(name);
      if (previous && prior?.encryptedKey !== entry?.encryptedKey) {
        this.observations.delete(name);
        await this.storage.delete(observationKey(name));
      }
      if (!entry || consumer.paused || !personalProviderMode(provider)) continue;
      try {
        const key = entry.encryptedKey && this.credentials.decrypt(consumer.id, provider, entry.encryptedKey);
        const config = this.personalConfig(provider, key, entry.enabled);
        const adapter = ProviderFactory.createProvider(provider, config);
        if (!adapter.validateConfig()) continue;
        await adapter.initialize(config);
        const observation = await this.storage.get<ProviderObservation>(observationKey(name));
        if (observation) this.observations.set(name, observation);
        this.personal.set(name, { provider, config, entry });
        this.providerManager.register(adapter, name);
      } catch {
        this.logger.warn({ provider }, 'Personal provider unavailable');
      }
    }
  }

  private personalConfig(provider: string, apiKey?: string, enabled = true): ProviderConfig {
    const config = this.providerConfig(provider);
    return { ...config, name: provider, enabled, apiKey, maxRetries: 0, baseUrl: undefined, customHeaders: undefined,
      timeoutMs: Math.min(config.timeoutMs ?? 8000, 8000), verifyFreeAccount: true,
      dailyQuota: Math.min(config.dailyQuota ?? 20, defaultDailyLimits[provider] ?? 20) };
  }

  private personalBlocked(name: string, query: SearchQuery) {
    const row = this.personal.get(name);
    if (!row || !row.config.enabled) return 'Provedor próprio indisponível';
    const category = providerDefinition(row.provider)[0];
    if (category === 'discovery' && !query.options?.sourceUrls?.length && !query.options?.includeDomains?.length) {
      return 'Informe a URL ou o domínio da fonte';
    }
    const requested = query.options?.category ?? (query.options?.sourceUrls?.length ? 'discovery' : 'search');
    if (!query.options?.provider && (category !== requested || row.provider === 'hackernews')) return 'Categoria incompatível com a consulta';
    const observation = this.observations.get(name);
    if ((observation?.cooldownUntil ?? 0) > Date.now()) return 'Provedor próprio em recuperação';
    if (observation?.error && Date.now() - Date.parse(observation.timestamp) < 3600000
      && ['auth_error', 'quota_exhausted', 'cost_blocked'].includes(personalFailureStatus(observation.error))) {
      return 'Credencial, cota ou política de cobrança temporariamente indisponível';
    }
  }

  private accountWrapper(account: ProviderAccount, provider: string) {
    return `account:${account.id}:${provider}`;
  }

  private accountReference(name: string) {
    if (!name.startsWith('account:')) return;
    const parts = name.split(':');
    if (parts.length !== 3) return;
    const [, id, provider] = parts;
    const account = this.settings.providerAccounts?.find(row => row.id === id);
    if (!account || account.provider !== provider) return;
    return { account, provider, name };
  }

  private accountConfig(account: ProviderAccount): ProviderConfig {
    const base = this.providerConfig(account.provider);
    const config = {
      ...base, name: this.accountWrapper(account, account.provider),
      apiKey: account.credentialEncrypted
        ? this.credentials.decryptAccount(account.ownerId, account.provider, account.credentialEncrypted)
        : undefined,
      priority: account.priority, maxRetries: 0,
      dailyQuota: account.dailyLimit ?? defaultDailyLimits[account.provider],
      monthlyQuota: account.monthlyLimit ?? defaultMonthlyLimits[account.provider],
      ...(this.config.server.zeroCostOnly ? { verifyFreeAccount: true } : {}),
    };
    return config;
  }

  private async registerAccount(account: ProviderAccount): Promise<boolean> {
    const name = this.accountWrapper(account, account.provider);
    this.providerManager.unregister(name);
    this.accountRuntimes.delete(name);
    this.observations.delete(name);
    await this.storage.delete(observationKey(name));
    if (!account.enabled || account.status !== 'ACTIVE' || !account.zeroCostConfirmed || !account.allowedProjects.length) return false;
    let config: ProviderConfig;
    let adapter: ReturnType<typeof ProviderFactory.createProvider>;
    try {
      config = this.accountConfig(account);
      adapter = ProviderFactory.createProvider(account.provider, config);
      if (!adapter.validateConfig()) return false;
    } catch (error) {
      this.logger.warn({ accountId: account.id, provider: account.provider, error: errorMessage(error) }, 'Account provider unavailable');
      return false;
    }
    try {
      await adapter.initialize(config);
      await this.quotaManager.initializeProvider(config);
      this.accountRuntimes.set(name, { account, provider: account.provider, config });
      this.accounts.set(account.id, account);
      this.providerManager.register(adapter, name);
      return true;
    } catch (error) {
      this.providerManager.unregister(name);
      this.accountRuntimes.delete(name);
      this.logger.warn({ accountId: account.id, provider: account.provider, error: errorMessage(error) }, 'Account provider unavailable');
      return false;
    }
  }

  private async unregisterAccount(id: string): Promise<void> {
    const runtime = [...this.accountRuntimes.values()].find(row => row.account.id === id);
    const account = runtime?.account ?? this.settings.providerAccounts?.find(row => row.id === id);
    if (!account) return;
    const name = this.accountWrapper(account, account.provider);
    this.providerManager.unregister(name);
    this.accountRuntimes.delete(name);
    this.observations.delete(name);
    await this.storage.delete(observationKey(name));
  }

  private accountAccessIssue(account: ProviderAccount, consumerId?: string, projectId?: string) {
    if (!integratedProviders.has(account.provider)) return 'Provedor sem adaptador';
    if (!Object.hasOwn(this.config.providers, account.provider)) return 'Provedor não suportado';
    if (account.status !== 'ACTIVE' || !account.enabled || !account.zeroCostConfirmed) return 'Conta aguardando confirmação de custo zero';
    if (account.visibility === 'SHARED' && !account.sharingAuthorized) return 'Compartilhamento restrito';
    if (providerDefinition(account.provider)[1] === 'required' && !account.credentialEncrypted) return 'Credencial ausente';

    // Check if consumer is authorized via allowedProjects.
    // Compartilhada geral (SHARED + sharingAuthorized + allowedProjects vazio)
    // autoriza qualquer consumidor autenticado.
    const isAuthorized = consumerId && (
      account.allowedProjects.some(project => project === consumerId || (projectId && project === projectId)) ||
      (account.visibility === 'SHARED' && account.sharingAuthorized && account.allowedProjects.length === 0)
    );
    const ownerUsername = this.settings.ownerLogin?.username?.toLowerCase();
    const isAdmin = consumerId === 'alfredo-gomes-1995' || Boolean(ownerUsername && consumerId?.toLowerCase() === ownerUsername);
    const isOwner = consumerId && account.ownerId === consumerId;

    if (!isAuthorized && !isAdmin && !isOwner) {
      return consumerId ? 'Conta não autorizada para este projeto' : 'Conta sem projeto autorizado';
    }

    return accountBlockedReason(account, consumerId);
  }

  private async accountOrder(consumerId: string, query: SearchQuery, projectId?: string): Promise<string[]> {
    if (!consumerId) return [];
    const wanted = query.options?.accountId;
    const provider = query.options?.provider;
    const accounts = (this.settings.providerAccounts ?? [])
      .filter(account => {
        if (wanted && account.id !== wanted) return false;
        if (provider && account.provider !== provider) return false;
        return !this.accountAccessIssue(account, consumerId, projectId)
          && this.accountRuntimes.has(this.accountWrapper(account, account.provider));
      })
      .map(account => ({ account, name: this.accountWrapper(account, account.provider) }))
      .sort((a, b) => a.account.priority - b.account.priority
        || a.account.provider.localeCompare(b.account.provider) || a.account.id.localeCompare(b.account.id))
      .map(row => row.name);
    return accounts;
  }

  async getAccountStatus(id: string): Promise<AccountRuntimeStatus | undefined> {
    const account = this.settings.providerAccounts?.find(row => row.id === id);
    if (!account) return undefined;
    const name = this.accountWrapper(account, account.provider);
    const runtime = this.accountRuntimes.get(name);
    const quota = runtime ? await this.quotaManager.getQuotaStatus(name, runtime.config) : undefined;
    const observation = runtime ? this.observations.get(name) : undefined;
    const issue = this.accountAccessIssue(account, account.allowedProjects[0]);
    const status: AccountRuntimeStatus['status'] = issue ? 'blocked' : quota?.isExhausted ? 'quota_exhausted'
      : observation?.error ? personalFailureStatus(observation.error) as AccountRuntimeStatus['status']
        : observation ? (observation.success ? 'available' : 'empty') : 'untested';
    return { account: accountPublic(account), status, issue, quota, observation, registered: Boolean(runtime) };
  }

  async getAccountsStatus(): Promise<AccountRuntimeStatus[]> {
    await this.initialize();
    const statuses = await Promise.all((this.settings.providerAccounts ?? []).map(account => this.getAccountStatus(account.id)));
    return statuses.filter((row): row is AccountRuntimeStatus => row !== undefined);
  }

  /* ---------- Consumo (inventário, permissões e limites) ---------- */

  consumoMode(account: ProviderAccount): 'privada' | 'compartilhada-geral' | 'compartilhada-seletiva' | 'exclusiva' {
    if (account.visibility === 'PRIVATE' && !account.sharingAuthorized) return 'privada';
    if (account.visibility === 'SHARED' && account.sharingAuthorized) {
      if (account.allowedProjects.length === 0) return 'compartilhada-geral';
      if (account.allowedProjects.length === 1) return 'exclusiva';
      return 'compartilhada-seletiva';
    }
    return 'privada';
  }

  modoLabel(modo: 'privada' | 'compartilhada-geral' | 'compartilhada-seletiva' | 'exclusiva'): string {
    return {
      privada: 'Privada administrativa',
      'compartilhada-geral': 'Compartilhada geral',
      'compartilhada-seletiva': 'Compartilhada seletiva',
      exclusiva: 'Exclusiva',
    }[modo];
  }

  private async consumoQuotaByProvider(): Promise<Map<string, { daily: { used: number; limit: number | null; remaining: number | null; resetAt: Date }; monthly: { used: number; limit: number | null; remaining: number | null; resetAt: Date } }>> {
    await this.initialize();
    const providers = await this.getProvidersStatus();
    const map = new Map<string, { daily: { used: number; limit: number | null; remaining: number | null; resetAt: Date }; monthly: { used: number; limit: number | null; remaining: number | null; resetAt: Date } }>();
    for (const row of providers) {
      map.set(row.name, {
        daily: { used: row.quota.daily?.used ?? 0, limit: row.quota.daily?.limit ?? null, remaining: row.quota.daily?.remaining ?? null, resetAt: row.quota.daily?.resetAt ?? new Date() },
        monthly: { used: row.quota.monthly?.used ?? 0, limit: row.quota.monthly?.limit ?? null, remaining: row.quota.monthly?.remaining ?? null, resetAt: row.quota.monthly?.resetAt ?? new Date() },
      });
    }
    return map;
  }

  async consumoInventory() {
    await this.initialize();
    const accounts = await this.getAccountsStatus();
    const consumers = this.settings.consumers ?? [];
    const consumerById = new Map(consumers.map(c => [c.id, c.label ?? c.id]));
    const quotas = await this.consumoQuotaByProvider();

    const inventory = accounts.map(row => {
      const account = row.account;
      const quota = quotas.get(account.provider);
      const dailyLimit = account.dailyLimit ?? null;
      const monthlyLimit = account.monthlyLimit ?? null;
      const dailyUsed = quota?.daily.used ?? 0;
      const monthlyUsed = quota?.monthly.used ?? 0;
      const dailyConfigured = dailyLimit != null ? dailyLimit : (defaultDailyLimits[account.provider] ?? null);
      const monthlyConfigured = monthlyLimit != null ? monthlyLimit : (defaultMonthlyLimits[account.provider] ?? null);
      const dailyRemaining = dailyConfigured != null ? Math.max(0, dailyConfigured - dailyUsed) : null;
      const monthlyRemaining = monthlyConfigured != null ? Math.max(0, monthlyConfigured - monthlyUsed) : null;
      const dailyPct = dailyConfigured && dailyConfigured > 0 ? Math.min(100, Math.round(100 * dailyUsed / dailyConfigured)) : null;
      const monthlyPct = monthlyConfigured && monthlyConfigured > 0 ? Math.min(100, Math.round(100 * monthlyUsed / monthlyConfigured)) : null;
      const modo = this.consumoMode(account);
      const authorized = (account.allowedProjects ?? []).map(id => ({ id, label: consumerById.get(id) ?? id }));
      return {
        id: account.id,
        provider: account.provider,
        accountName: account.accountName,
        ownerId: account.ownerId,
        ownerName: account.ownerName,
        ownerEmail: account.ownerEmail,
        modo,
        modoLabel: this.modoLabel(modo),
        visibility: account.visibility,
        sharingAuthorized: account.sharingAuthorized,
        enabled: account.enabled,
        status: row.status ?? account.status,
        allowedProjects: account.allowedProjects ?? [],
        authorized,
        credentialHint: account.credentialHint,
        hasCredential: account.hasCredential,
        priority: account.priority,
        rateLimit: account.rateLimit,
        dailyLimit: account.dailyLimit,
        monthlyLimit: account.monthlyLimit,
        dailyConfigured,
        monthlyConfigured,
        dailyUsed,
        monthlyUsed,
        dailyRemaining,
        monthlyRemaining,
        dailyPct,
        monthlyPct,
        dailyResetAt: quota?.daily.resetAt,
        monthlyResetAt: quota?.monthly.resetAt,
        lastUsedAt: account.lastUsedAt,
        zeroCostConfirmed: account.zeroCostConfirmed,
        createdAt: account.createdAt,
        updatedAt: account.updatedAt,
      };
    });

    const total = inventory.length;
    const shared = inventory.filter(row => row.modo === 'compartilhada-geral' || row.modo === 'compartilhada-seletiva' || row.modo === 'exclusiva').length;
    const privateAdmin = inventory.filter(row => row.modo === 'privada').length;
    const exclusive = inventory.filter(row => row.modo === 'exclusiva').length;
    const dailyConsumed = inventory.reduce((t, r) => t + r.dailyUsed, 0);
    const monthlyConsumed = inventory.reduce((t, r) => t + r.monthlyUsed, 0);
    const nearExhaustion = inventory.filter(row => (row.dailyPct != null && row.dailyPct >= 80) || (row.monthlyPct != null && row.monthlyPct >= 80)).length;

    return { inventory, totals: { total, shared, private: privateAdmin, exclusive, dailyConsumed, monthlyConsumed, nearExhaustion }, modes: ['privada', 'compartilhada-geral', 'compartilhada-seletiva', 'exclusiva'] };
  }

  async consumoByConsumer(consumerId: string) {
    await this.initialize();
    const consumer = this.settings.consumers?.find(row => row.id === consumerId);
    if (!consumer) throw new Error('Consumidor inexistente');
    const accounts = await this.getAccountsStatus();
    const accessible = accounts.filter(account => {
      const issue = this.accountAccessIssue(account.account, consumerId);
      return !issue;
    }).map(account => {
      return {
        id: account.account.id,
        provider: account.account.provider,
        accountName: account.account.accountName,
        ownerId: account.account.ownerId,
        modo: this.consumoMode(account.account),
        modoLabel: this.modoLabel(this.consumoMode(account.account)),
        visibility: account.account.visibility,
        sharingAuthorized: account.account.sharingAuthorized,
        allowedProjects: account.account.allowedProjects ?? [],
        priority: account.account.priority,
        dailyLimit: account.account.dailyLimit,
        monthlyLimit: account.account.monthlyLimit,
        status: account.status,
        issue: account.issue,
        quota: account.quota,
        registered: account.registered,
      };
    });
    const personal = Object.entries(consumer.personalProviders ?? {}).map(([provider, entry]) => ({
      provider, enabled: entry.enabled, hasKey: Boolean(entry.encryptedKey), custom: Boolean(entry.custom),
    }));
    return { consumer: { id: consumer.id, label: consumer.label, paused: Boolean(consumer.paused), dailySearchLimit: consumer.dailySearchLimit }, accounts: accessible, personal };
  }

  async setAccountMode(id: string, patch: { modo: 'privada' | 'compartilhada-geral' | 'compartilhada-seletiva' | 'exclusiva'; allowedProjects?: string[] }) {
    await this.initialize();
    const now = new Date().toISOString();
    const account = this.settings.providerAccounts?.find(row => row.id === id);
    if (!account) throw new Error('Conta de provedor inexistente');
    if (!account.zeroCostConfirmed && patch.modo !== 'privada') {
      throw new Error('Somente contas confirmadas como custo zero podem ser compartilhadas');
    }
    const projects = patch.allowedProjects?.map(p => p.trim().toLowerCase()).filter(Boolean) ?? [];
    let visibility: 'PRIVATE' | 'SHARED';
    let sharingAuthorized: boolean;
    let allowedProjects: string[];
    switch (patch.modo) {
      case 'privada':
        visibility = 'PRIVATE'; sharingAuthorized = false; allowedProjects = [];
        break;
      case 'compartilhada-geral':
        visibility = 'SHARED'; sharingAuthorized = true; allowedProjects = [];
        break;
      case 'compartilhada-seletiva':
        visibility = 'SHARED'; sharingAuthorized = true; allowedProjects = projects;
        break;
      case 'exclusiva':
        visibility = 'SHARED'; sharingAuthorized = true; allowedProjects = projects.slice(0, 1);
        break;
    }
    await this.updateSettings(settings => {
      const accounts = [...(settings.providerAccounts ?? [])];
      const index = accounts.findIndex(row => row.id === id);
      if (index < 0) throw new Error('Conta de provedor inexistente');
      const updated: ProviderAccount = { ...accounts[index]!, visibility, sharingAuthorized, allowedProjects, updatedAt: now };
      accounts[index] = updated;
      return {
        ...settings,
        providerAccounts: accounts,
        audit: [...(settings.audit ?? []), { at: now, actor: 'admin', action: 'account.mode', target: id, detail: `${account.provider} → ${patch.modo}` }].slice(-200),
      };
    });
    return this.getAccountStatus(id);
  }

  async setAccountLimits(id: string, patch: { dailyLimit?: number | null; monthlyLimit?: number | null }) {
    await this.initialize();
    const now = new Date().toISOString();
    const account = this.settings.providerAccounts?.find(row => row.id === id);
    if (!account) throw new Error('Conta de provedor inexistente');
    if (patch.dailyLimit != null && patch.dailyLimit < 1) throw new Error('Limite diário inválido');
    if (patch.monthlyLimit != null && patch.monthlyLimit < 1) throw new Error('Limite mensal inválido');
    await this.updateSettings(settings => {
      const accounts = [...(settings.providerAccounts ?? [])];
      const index = accounts.findIndex(row => row.id === id);
      if (index < 0) throw new Error('Conta de provedor inexistente');
      const updated: ProviderAccount = {
        ...accounts[index]!,
        dailyLimit: patch.dailyLimit === undefined ? accounts[index]!.dailyLimit : (patch.dailyLimit ?? undefined),
        monthlyLimit: patch.monthlyLimit === undefined ? accounts[index]!.monthlyLimit : (patch.monthlyLimit ?? undefined),
        updatedAt: now,
      };
      accounts[index] = updated;
      return {
        ...settings,
        providerAccounts: accounts,
        audit: [...(settings.audit ?? []), { at: now, actor: 'admin', action: 'account.limits', target: id, detail: `diário=${patch.dailyLimit ?? accounts[index]!.dailyLimit} mensal=${patch.monthlyLimit ?? accounts[index]!.monthlyLimit}` }].slice(-200),
      };
    });
    return this.getAccountStatus(id);
  }

  async createAccount(raw: ProviderAccountInput) {
    await this.initialize();
    const now = new Date().toISOString();
    const input = normalizeAccountInput(raw);
    const defaultVisibility = getDefaultVisibility(input.ownerId, this.managedSettings());
    const account: ProviderAccount = {
      id: newAccountId(),
      provider: input.provider,
      ownerId: input.ownerId,
      ownerName: input.ownerName,
      ownerEmail: input.ownerEmail,
      accountName: input.accountName,
      credentialEncrypted: raw.apiKey
        ? this.credentials.encryptAccount(input.ownerId, input.provider, raw.apiKey)
        : undefined,
      credentialHint: raw.apiKey ? `••••${raw.apiKey.slice(-4)}` : undefined,
      enabled: true,
      status: input.zeroCostConfirmed ? 'ACTIVE' : 'PENDING',
      visibility: input.visibility ?? defaultVisibility,
      sharingAuthorized: input.sharingAuthorized ?? (defaultVisibility === 'SHARED'),
      zeroCostConfirmed: Boolean(input.zeroCostConfirmed),
      priority: input.priority ?? 100,
      rateLimit: input.rateLimit ?? 1,
      dailyLimit: input.dailyLimit,
      monthlyLimit: input.monthlyLimit,
      allowedProjects: input.allowedProjects,
      metadata: input.metadata,
      createdAt: now,
      updatedAt: now,
    };
    await this.updateSettings(settings => ({
      ...settings,
      providerAccounts: [...(settings.providerAccounts ?? []), account],
      audit: [...(settings.audit ?? []), { at: now, actor: 'admin', action: 'account.create', target: account.id,
        detail: `${account.provider} · ${account.accountName} · ${account.visibility}` }].slice(-200),
    }));
    return this.getAccountStatus(account.id);
  }

  async updateAccount(id: string, patch: Partial<ProviderAccount> & { apiKey?: string; clearCredential?: boolean }) {
    await this.initialize();
    const now = new Date().toISOString();
    const current = this.settings.providerAccounts?.find(row => row.id === id);
    if (!current) throw new Error('Conta de provedor inexistente');
    const ownerChanged = patch.ownerId && patch.ownerId.trim().toLowerCase() !== current.ownerId;
    const providerChanged = patch.provider && patch.provider !== current.provider;
    if ((ownerChanged || providerChanged) && !patch.apiKey && !patch.clearCredential) {
      throw new Error('Informe a chave ao alterar owner ou provedor');
    }
    await this.updateSettings(settings => {
      const accounts = [...(settings.providerAccounts ?? [])];
      const index = accounts.findIndex(row => row.id === id);
      if (index < 0) throw new Error('Conta de provedor inexistente');
      const existing = accounts[index]!;
      const changes: Partial<ProviderAccount> = { ...patch } as Partial<ProviderAccount>;
      delete (changes as Partial<ProviderAccount> & { apiKey?: string }).apiKey;
      delete (changes as Partial<ProviderAccount> & { clearCredential?: boolean }).clearCredential;
      if (changes.dailyLimit === null) changes.dailyLimit = undefined;
      if (changes.monthlyLimit === null) changes.monthlyLimit = undefined;
      const credentialEncrypted = patch.clearCredential ? undefined
        : patch.apiKey ? this.credentials.encryptAccount(existing.ownerId, existing.provider, patch.apiKey)
          : existing.credentialEncrypted;
      const credentialHint = patch.clearCredential ? undefined
        : patch.apiKey ? `••••${patch.apiKey.slice(-4)}` : existing.credentialHint;
      const updated: ProviderAccount = {
        ...existing, ...changes, credentialEncrypted, credentialHint, updatedAt: now,
      };
      accounts[index] = updated;
      return { ...settings, providerAccounts: accounts, audit: [...(settings.audit ?? []), { at: now, actor: 'admin',
        action: 'account.update', target: id, detail: patch.status ?? patch.enabled === false ? 'alteração de conta' : 'dados da conta' }].slice(-200) };
    });
    return this.getAccountStatus(id);
  }

  async revokeAccount(id: string) {
    await this.initialize();
    const now = new Date().toISOString();
    await this.updateSettings(settings => {
      const accounts = [...(settings.providerAccounts ?? [])];
      if (!accounts.some(row => row.id === id)) throw new Error('Conta de provedor inexistente');
      return { ...settings, providerAccounts: accounts.map(row => row.id === id ? {
        ...row, status: 'REVOKED' as const, enabled: false, updatedAt: now,
      } : row), audit: [...(settings.audit ?? []), { at: now, actor: 'admin', action: 'account.revoke',
        target: id, detail: 'conta revogada' }].slice(-200) };
    });
    return this.getAccountStatus(id);
  }

  private async personalOrder(consumer: string, names: string[], query: SearchQuery) {
    const rows = await Promise.all(names.map(async name => {
      const entry = this.personal.get(name);
      const quota = entry && await this.quotaManager.getQuotaStatus(name, entry.config);
      const observation = this.observations.get(name);
      const latency = (observation?.averageLatencyMs ?? 1500) / 1000;
      const failure = (observation?.consecutiveFailures ?? 0) * 3;
      const cost = entry?.config.apiKey ? 1 : 0;
      return { name, score: latency + failure + cost, available: Boolean(entry && !this.personalBlocked(name, query)
        && !quota?.isExhausted && this.providerManager.isCircuitAvailable(name)) };
    }));
    return rows.filter(row => row.available && row.name.startsWith('personal:' + consumer + ':'))
      .sort((a, b) => a.score - b.score).map(row => row.name);
  }

  async personalProviderStatus(consumerId: string) {
    const account = this.settings.consumers?.find(row => row.id === consumerId);
    const providers = await Promise.all(Object.entries(account?.personalProviders ?? {}).map(async ([provider, entry]) => {
      const name = personalName(consumerId, provider);
      const runtime = this.personal.get(name);
      const observation = this.observations.get(name);
      const quota = runtime && await this.quotaManager.getQuotaStatus(name, runtime.config);
      const status = entry.custom ? (entry.enabled ? 'unimplemented' : 'disabled')
        : !entry.enabled ? 'disabled' : !runtime ? 'unconfigured' : quota?.isExhausted ? 'quota_exhausted'
        : observation?.error ? personalFailureStatus(observation.error)
          : (observation?.cooldownUntil ?? 0) > Date.now() || !this.providerManager.isCircuitAvailable(name) ? 'temporary_error'
            : !observation ? 'untested' : !observation.results ? 'empty'
              : Date.now() - Date.parse(observation.timestamp) <= validationAgeMs ? 'available' : 'stale';
      return { provider, enabled: entry.enabled, hasKey: Boolean(entry.encryptedKey), quota, status,
        custom: entry.custom, lastSeen: observation?.timestamp, lastError: observation?.error, available: status === 'available' };
    }));
    return { providers, preference: account?.providerPreference ?? 'automatic', canStoreKeys: this.credentials.available, modes: personalProviderModes };
  }

  async canSearchWeb(consumerId: string) {
    const account = this.settings.consumers?.find(row => row.id === consumerId);
    const query = { query: 'documentação oficial' };
    const names = Object.keys(account?.personalProviders ?? {}).map(provider => personalName(consumerId, provider));
    if ((await this.personalOrder(consumerId, names, query)).length) return true;
    return account?.providerPreference !== 'personal_only' && (await this.fallbackPlan(query)).effectiveOrder.length > 0;
  }

  async testPersonalProvider(consumer: string, provider: string, credential?: string, sourceUrl?: string) {
    const mode = personalProviderMode(provider);
    if (!mode || (mode === 'none' && credential)) throw Object.assign(new Error('Modalidade indisponível a custo zero'), { statusCode: 422 });
    const name = personalName(consumer, provider);
    const saved = this.personal.get(name)?.config.apiKey;
    const key = credential ?? saved;
    if (mode === 'required' && !key) throw Object.assign(new Error('Informe a chave do provedor'), { statusCode: 422 });
    const config = this.personalConfig(provider, key);
    const sourceUrls = sourceUrl ? [sourceUrl] : undefined;
    if (providerDefinition(provider)[0] === 'discovery' && !sourceUrls) {
      throw Object.assign(new Error('Informe a URL pública da fonte'), { statusCode: 422 });
    }
    const adapter = ProviderFactory.createProvider(provider, config);
    const start = Date.now();
    try {
      if (!await this.quotaManager.reserve({ ...config, name }, true)
        || (!key && !await this.quotaManager.reserve(this.providerConfig(provider), true))) {
        throw Object.assign(new Error('Cota do provedor esgotada'), { statusCode: 429 });
      }
      await adapter.initialize(config);
      const response = await adapter.search({ query: sourceUrls ? '' : 'TypeScript official documentation', options: { maxResults: 3, sourceUrls } });
      const count = response.results.filter(row => /^https?:\/\//i.test(row.url) && row.title?.trim()).length;
      if (!credential || credential === saved) await this.observe({ provider: name, status: count ? 'success' : 'empty', latencyMs: Date.now() - start }, count);
      return { success: count > 0, status: count > 0 ? 'available' : 'empty', count, latencyMs: Date.now() - start };
    } catch (error) {
      const reason = this.personalError(errorMessage(error), key);
      if (!credential || credential === saved) await this.observe({ provider: name, status: 'error', latencyMs: Date.now() - start, reason }, 0);
      return { success: false, status: personalFailureStatus(reason ?? ''), count: 0, latencyMs: Date.now() - start, reason };
    } finally {
      await adapter.shutdown();
    }
  }

  savePersonalCredential(consumer: string, provider: string, value: string) {
    return this.credentials.encrypt(consumer, provider, value);
  }

  private personalError(reason?: string, key?: string) {
    return reason && key ? reason.replaceAll(key, '[redacted]') : reason;
  }

  private providerConfig(name: string): ProviderConfig {
    const provider = this.config.providers[name]!;
    const overrides = this.settings.providers?.[name];
    const priority = this.managed ? this.configuredPriority[name]! : provider.priority;
    const configured = { ...provider, priority, ...overrides, name };
    const ceiling = this.config.server.zeroCostOnly ? defaultDailyLimits[name] : undefined;
    const monthlyCeiling = this.config.server.zeroCostOnly ? defaultMonthlyLimits[name] : undefined;
    return {
      ...configured,
      ...(this.config.server.zeroCostOnly ? { maxRetries: 0 } : {}),
      ...(ceiling ? { dailyQuota: Math.min(configured.dailyQuota ?? ceiling, ceiling) } : {}),
      ...(monthlyCeiling ? { monthlyQuota: Math.min(configured.monthlyQuota ?? monthlyCeiling, monthlyCeiling) } : {}),
    };
  }

  private async register(name: string): Promise<void> {
    this.configured.delete(name);
    this.providerManager.unregister(name);
    try {
      const stored = this.providerConfig(name);
      const source = providerDefinition(name)[0] === 'discovery' ? this.config.discovery : undefined;
      const config = {
        ...stored, userAgent: source?.userAgent, respectRobotsTxt: source?.respectRobotsTxt,
        ...(this.config.server.zeroCostOnly && verifiedProviders.includes(name)
          ? { verifyFreeAccount: true, baseUrl: undefined, customHeaders: undefined } : {}),
        ...(this.config.server.zeroCostOnly && (keylessProviders.has(name) || name === 'hackernews')
          ? { apiKey: undefined, baseUrl: undefined, customHeaders: undefined } : {}),
      };
      const provider = ProviderFactory.createProvider(name, config);
      if (!provider.validateConfig()) return;
      await provider.initialize(config);
      if (config.enabled) await this.quotaManager.initializeProvider(config);
      this.configured.add(name);
      this.providerManager.register(provider);
    } catch (error) {
      this.logger.warn({ provider: name, error: errorMessage(error) }, 'Provider initialization failed');
    }
  }

  private safeToCall(config: ProviderConfig): boolean {
    if (!this.config.server.zeroCostOnly) return true;
    const [, authentication] = providerDefinition(config.name);
    if (authentication === 'none' || keylessProviders.has(config.name)) return true;
    return verifiedProviders.includes(config.name);
  }

  private blocked(name: string, query: SearchQuery, consumerId?: string, projectId?: string): string | undefined {
    const account = this.accountReference(name);
    if (account) return this.accountAccessIssue(account.account, consumerId, projectId);
    if (!Object.hasOwn(this.config.providers, name)) return 'Provedor inexistente';
    const config = this.providerConfig(name);
    if (!config.enabled) return 'Desabilitado';
    if (!this.configured.has(name)) return 'Configuração obrigatória ausente';
    if (!this.safeToCall(config)) return costReasons[name] ?? 'Limite de cobrança zero da conta sem confirmação pela API';
    const category = providerDefinition(name)[0];
    const hasSource = Boolean(query.options?.sourceUrls?.length || query.options?.includeDomains?.length);
    const requestedCategory = query.options?.category ?? (query.options?.sourceUrls?.length ? 'discovery' : 'search');
    if (this.managed && !query.options?.provider && category !== requestedCategory) return 'Categoria incompatível com a consulta';
    if (category === 'discovery' && !hasSource) return 'Informe a URL ou o domínio da fonte';
    if (this.managed && name === 'apify' && !query.options?.provider) return 'Actor Apify requer seleção individual';
    if (this.managed && name === 'hackernews' && !query.options?.provider) return 'Índice Hacker News requer seleção individual';
    const previousError = this.observations.get(name)?.error ?? '';
    if (this.managed && !query.options?.provider) {
      const observation = this.observations.get(name);
      const elapsed = Date.now() - Date.parse(observation?.timestamp ?? '');
      if (elapsed < 3600000 && !keylessProviders.has(name) && /Authentication failed|\b401\b|\b403\b/i.test(previousError)) {
        return 'Falha de autenticação. Reavaliação em até uma hora.';
      }
      if (elapsed < 3600000 && /\b402\b|quota exceeded/i.test(previousError)) return 'Franquia externa temporariamente esgotada';
      if (elapsed < 3600000 && unconfirmedBilling.test(previousError)) return 'Aguardando nova validação da política de cobrança';
    }
    const until = this.observations.get(name)?.cooldownUntil ?? 0;
    if (until > Date.now()) return `Aguarde até ${new Date(until).toISOString()}`;
    return undefined;
  }

  fallbackOrder(): string[] {
    if (this.settings.fallbackOrder) {
      return [...new Set([...this.settings.fallbackOrder, ...Object.keys(this.config.providers)])];
    }
    if (!this.managed && this.config.fallback.providers.length) return this.config.fallback.providers;
    const score = (name: string) => {
      const observation = this.observations.get(name);
      return observation ? (1 - observation.successes / observation.executions) * 10000 + observation.averageLatencyMs : 0;
    };
    return Object.keys(this.config.providers).sort((a, b) =>
      this.providerConfig(a).priority - this.providerConfig(b).priority || score(a) - score(b)
    );
  }

  async fallbackPlan(query: SearchQuery, discoveryYield?: DiscoveryYield) {
    await this.initialize();
    const order = this.fallbackOrder();
    const entries = await Promise.all(order.map(async (name, index) => {
      const config = this.providerConfig(name);
      const observation = this.observations.get(name);
      const quota = await this.quotaManager.getQuotaStatus(name, config);
      const reason = this.blocked(name, query)
        ?? (!this.providerManager.isCircuitAvailable(name) ? 'Circuit breaker aberto' : undefined)
        ?? (quota.isExhausted ? 'Cota local esgotada' : undefined);
      const remaining = Math.min(...[quota.daily, quota.monthly].map(period => period?.limit ? (period.remaining ?? 0) / period.limit : 1));
      const uncappedUse = quota.daily?.limit == null
        ? Math.min((quota.daily?.used ?? 0) / (defaultDailyLimits[name] ?? uncappedDailyReference), 1)
        : 0;
      const attempts = observation?.executions ?? 0;
      const successes = observation?.successes ?? 0;
      const failures = (attempts - successes) / (attempts + 3);
      const empty = (successes - (observation?.usefulSearches ?? successes)) / (attempts + 3);
      const latency = Math.min((observation?.averageLatencyMs ?? 0) / 1000, 5) * attempts / (attempts + 3);
      const metered = ['firecrawl', 'tavily', 'socialcrawl', 'apish', 'browserbase', 'hasdata', 'crawl4ai'].includes(name);
      const useful = Math.min((observation?.usefulResults ?? 0) / (attempts + 3), 8);
      const novelty = Math.min(discoveryYield?.[name] ?? 0, 2);
      const streak = Math.min(observation?.consecutiveFailures ?? 0, 5);
      const factors = [
        { label: 'Falhas no histórico', impact: 12 * failures },
        { label: 'Buscas sem resultados úteis', impact: 8 * empty },
        { label: 'Latência medida', impact: latency },
        { label: 'Cota consumida', impact: 3 * (1 - remaining) },
        { label: 'Consumo diário acumulado', impact: 2 * uncappedUse },
        { label: 'Uso de créditos', impact: Number(metered) },
        { label: 'Falhas consecutivas', impact: 2 * streak },
        { label: 'Histórico de resultados úteis', impact: -useful / 2 },
        { label: 'Rendimento para o projeto', impact: -4 * novelty },
        { label: 'Saldo externo e reserva da operação', impact: this.usagePriority?.(name, Boolean(discoveryYield)) ?? 0 },
      ];
      return { name, reason, preference: index, factors, adjustment: factors.reduce((sum, factor) => sum + factor.impact, 0) };
    }));
    const eligible = entries.filter(entry => !entry.reason);
    const scores = new Map(eligible.map((entry, index) => [entry.name, index + entry.adjustment]));
    eligible.sort((a, b) => scores.get(a.name)! - scores.get(b.name)! || a.preference - b.preference);
    const ranked = eligible.map(entry => entry.name);
    return {
      order,
      effectiveOrder: eligible.slice(0, this.config.fallback.maxFallbacks).map(entry => entry.name),
      candidates: entries.map(entry => entry.reason ? entry.name : ranked.shift()!),
      skipped: entries.flatMap(({ name, reason }) => reason ? [{ name, reason }] : []),
      priorityReasons: Object.fromEntries(entries.map(({ name, reason, preference, factors }) => {
        const reasons = factors.filter(factor => factor.impact !== 0)
          .sort((a, b) => Math.abs(b.impact) - Math.abs(a.impact)).slice(0, 2)
          .map(({ label, impact }) => label + (impact < 0 ? ' favorece' : ' reduz'));
        return [name, reason ?? ['Posição configurada ' + (preference + 1), ...reasons].join(' · ')];
      })),
    };
  }

  private cacheKey({ query, options }: SearchQuery, scope?: string): string {
    const normalizedQuery = query.trim().replace(/\s+/g, ' ').toLowerCase();
    const values = [
      normalizedQuery, options?.provider ?? 'auto', options?.maxResults ?? 10, options?.language, options?.region,
      options?.safeSearch ?? true, options?.timeRange, options?.recencyDays,
      [...(options?.includeDomains ?? [])].sort(), [...(options?.excludeDomains ?? [])].sort(),
    ];
    if (options?.accountId) values.push(options.accountId);
    if (options?.category && options.category !== 'search') values.push(options.category);
    if (scope) values.push(scope);
    return 'cache:search:v3:' + createHash('sha256').update(JSON.stringify(values)).digest('hex');
  }

  async search(query: SearchQuery, attribution?: Pick<SearchExecution, 'consumer' | 'project' | 'channel'>, discoveryYield?: DiscoveryYield): Promise<SearchResponse> {
    await this.initialize();
    const start = Date.now();
    const { query: original, options } = query;
    const selected = options?.provider;
    const execution: SearchExecution = {
      id: randomUUID(), timestamp: new Date(start).toISOString(), query: original, requestedProvider: selected ?? 'auto',
      results: 0, beforeDeduplication: 0, latencyMs: 0, status: 'error', fromCache: false, fallbacks: 0, attempts: [],
      channel: attribution?.project ? 'discovery' : undefined,
      ...attribution,
    };
    const consumerId = attribution?.consumer ?? '';
    const account = consumerId ? this.settings.consumers?.find(row => row.id === consumerId) : undefined;
    const preference = account ? account.providerPreference : undefined;
    const personalNames = account ? Object.keys(account.personalProviders ?? {})
      .filter(provider => account.personalProviders?.[provider]?.enabled && (!selected || selected === provider))
      .map(provider => personalName(account.id, provider)) : [];
    const accountNames = account ? await this.accountOrder(account.id, query, attribution?.project) : [];
    const cache = this.config.cache.enabled && preference !== 'personal_only' && personalNames.length === 0
      && !accountNames.length && !options?.bypassCache && !options?.sourceUrls?.length;
    const cacheScope = options?.accountId ? `account:${options.accountId}` : undefined;
    const key = this.cacheKey(query, cacheScope);
    let response: SearchResponse;
    let joinedInFlight = false;
    let resolveInFlight: ((res: SearchResponse) => void) | undefined;
    let rejectInFlight: ((err: unknown) => void) | undefined;
    try {
      const cached = cache ? await this.storage.getCache<SearchResponse>(key).catch(() => null) : null;
      if (cached) {
        response = { ...cached, query: original, fromCache: true };
        execution.beforeDeduplication = cached.execution?.beforeDeduplication ?? cached.results.length;
      } else if (cache && this.inFlightSearches.has(key)) {
        const shared = await this.inFlightSearches.get(key)!;
        response = { ...shared, query: original, fromCache: true };
        execution.beforeDeduplication = shared.execution?.beforeDeduplication ?? shared.results.length;
        joinedInFlight = true;
      } else {
        if (cache) {
          const flight = new Promise<SearchResponse>((resolve, reject) => {
            resolveInFlight = resolve;
            rejectInFlight = reject;
          });
          // Avoid unhandled rejection if no concurrent waiter subscribes.
          flight.catch(() => undefined);
          this.inFlightSearches.set(key, flight);
        }
        const plan = this.managed ? await this.fallbackPlan(query, discoveryYield) : undefined;
        const baseShared = selected ? [selected] : plan?.candidates ?? this.fallbackOrder();
        const shared = options?.accountId ? accountNames
          : [...accountNames, ...baseShared.filter(name => !accountNames.includes(name))];
        const personal = account && personalNames.length ? await this.personalOrder(account.id, personalNames, query) : [];
        const maxFallbacks = options?.accountId ? 1 : selected && !personal.length ? 1 : this.config.fallback.maxFallbacks;
        const firstShared = shared.find(name => !this.blocked(name, query, account?.id, attribution?.project)
          && this.providerManager.isCircuitAvailable(name));
        const sharedLatency = firstShared && this.observations.get(firstShared)?.averageLatencyMs;
        const firstPersonal = personal[0] && this.observations.get(personal[0]);
        const personalFirst = preference === 'prefer_personal' || (preference !== 'prefer_shared'
          && (!firstShared || Boolean(firstPersonal && firstPersonal.success && firstPersonal.averageLatencyMs <= (sharedLatency || 1500))));
        const preferred = personalFirst ? personal : shared;
        const alternate = personalFirst ? shared : personal;
        const order = options?.accountId ? accountNames
          : preference === 'personal_only' ? personal : personal.length
            ? [...preferred.slice(0, Math.max(1, maxFallbacks - 1)), ...alternate, ...preferred.slice(Math.max(1, maxFallbacks - 1))] : shared;
        const observed = new Map<string, { raw: number; useful: number; usage?: SearchResponse['usage'] }>();
        const outcome = await subrequestBudget.run({ count: 0, limit: SUBREQUEST_BUDGET_LIMIT }, () =>
          this.providerManager.executeWithFallback(
          async (provider, name) => {
            const own = this.personal.get(name);
            let raw: SearchResponse;
            try { raw = await provider.search(query); }
            catch (error) {
              if (!own || error instanceof SourceDocumentError) throw error;
              throw new Error(this.personalError(errorMessage(error), own.config.apiKey));
            }
            const valid = raw.results.filter(result => {
              try {
                const url = new URL(result.url);
                return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password && result.title.trim();
              } catch { return false; }
            });
            const normalized = this.resultNormalizer.normalize(valid, provider.name, options);
            const results = this.deduplicationEngine.deduplicate(normalized).slice(0, options?.maxResults ?? 10);
            observed.set(name, { raw: raw.results.length, useful: results.length, usage: raw.usage });
            return results;
          },
          order,
          maxFallbacks,
          execution.attempts,
          name => name.startsWith('personal:') ? this.personalBlocked(name, query)
            : this.blocked(name, query, account?.id, attribution?.project),
          Boolean(this.config.server.zeroCostOnly),
          attempt => this.observe(attempt, observed.get(attempt.provider)?.useful ?? 0),
          results => this.managed && (!selected || personal.length > 0) && results.length === 0,
          async name => {
            const own = this.personal.get(name);
            if (own) return Boolean(own.config.apiKey) || this.quotaManager.reserve(this.providerConfig(own.provider), true);
            const account = this.accountReference(name);
            if (account) {
              await this.rateLimiter.acquire(`${account.account.id}:${account.provider}`, account.account.rateLimit);
              return true;
            }
            return true;
          },
        ));
        execution.beforeDeduplication = observed.get(outcome.provider)?.raw ?? 0;
        execution.usage = observed.get(outcome.provider)?.usage;
        const own = this.personal.get(outcome.provider);
        const chosen = this.accountReference(outcome.provider);
        if (own) execution.credentialScope = 'personal';
        if (chosen) {
          execution.accountId = chosen.account.id;
          execution.credentialScope = 'account';
        } else if (options?.accountId) execution.accountId = options.accountId;
        response = {
          results: outcome.result, provider: own?.provider ?? chosen?.provider ?? outcome.provider, query: original, tookMs: 0,
          totalResults: outcome.result.length, page: 1, perPage: options?.maxResults ?? 10, fromCache: false, usage: execution.usage,
        };
      }
    } catch (error) {
      if (resolveInFlight || rejectInFlight) {
        this.inFlightSearches.delete(key);
        rejectInFlight?.(error);
      }
      const skipped = execution.attempts.find(row => row.status === 'skipped');
      const reason = execution.attempts.some(row => row.status === 'error')
        ? errorMessage(error)
        : selected ? skipped?.reason ?? errorMessage(error) : 'Nenhum provedor elegível para a consulta';
      execution.error = reason;
      await this.finish(execution, start);
      throw new SearchExecutionError(reason, execution);
    }

    execution.provider = response.provider;
    execution.results = response.results.length;
    execution.status = response.results.length ? 'success' : 'empty';
    execution.fromCache = response.fromCache;
    if (execution.consumer) execution.resultProofs = response.results.map(result => resultProof(result.url));
    await this.finish(execution, start);
    response = attachExecution({ ...response, tookMs: execution.latencyMs }, execution);
    if (cache && !response.fromCache && response.results.length) {
      await this.storage.setCache(key, response, this.config.cache.ttlSeconds).catch(() => undefined);
    }
    if (resolveInFlight && !joinedInFlight) {
      this.inFlightSearches.delete(key);
      resolveInFlight(response);
    }
    return response;
  }

  private recentHistory(history: SearchExecution[]): SearchExecution[] {
    const cutoff = new Date(Date.now() - this.config.metrics.retentionDays * 86400000).toISOString();
    return history.filter(item => item.timestamp >= cutoff).slice(-5000);
  }

  private async finish(execution: SearchExecution, start: number): Promise<void> {
    execution.latencyMs = Date.now() - start;
    execution.attempts = execution.attempts.map(attempt => {
      if (attempt.provider.startsWith('personal:')) {
        return { ...attempt, provider: attempt.provider.split(':').at(-1)!, credentialScope: 'personal' };
      }
      const account = this.accountReference(attempt.provider);
      if (account) return { ...attempt, provider: account.provider, accountId: account.account.id,
        account: account.account.id, credentialScope: 'account' };
      return attempt;
    });
    execution.fallbacks = Math.max(0, execution.attempts.filter(row => row.status !== 'skipped').length - 1);
    if (!this.managed && !this.config.metrics.enabled) return;
    this.history = this.recentHistory([...this.history, execution]);
    recordSearch(this.rollups, execution);
    const cutoff = reportingDay(Date.now() - 400 * 86400000);
    for (const day of Object.keys(this.rollups)) if (day < cutoff) delete this.rollups[day];
    await writeState(this.storage, searchJournalKey, { history: this.history, rollups: this.rollups });
  }

  private async observe(attempt: ProviderAttempt, count: number): Promise<void> {
    const previous = this.observations.get(attempt.provider);
    const timestamp = new Date().toISOString();
    const success = attempt.status === 'success' || attempt.status === 'empty';
    const latency = attempt.latencyMs ?? 0;
    const retryAfter = Number(/retry after (\d+)ms/i.exec(attempt.reason ?? '')?.[1] ?? 0);
    const failuresAreTemporary = /429|\b5\d\d\b|timeout|econn|network|timed out/i.test(attempt.reason ?? '')
      || keylessProviders.has(attempt.provider) && /\b403\b|perfil gratuito/.test(attempt.reason ?? '');
    const consecutiveFailures = success ? 0 : (previous?.consecutiveFailures ?? 0) + 1;
    const cooldown = failuresAreTemporary && this.config.server.zeroCostOnly
      ? Math.max(Math.min(3600000, this.config.fallback.cooldownMs * 2 ** Math.min(consecutiveFailures - 1, 7)),
        this.config.fallback.respectRetryAfter && Number.isFinite(retryAfter) ? retryAfter : 0)
      : 0;
    if (success) attempt.usefulResults = count;
    const executions = (previous?.executions ?? 0) + 1;
    const record: ProviderObservation = {
      timestamp, success, results: success ? count : undefined, latencyMs: latency, error: attempt.reason,
      lastSuccess: success ? timestamp : previous?.lastSuccess,
      lastError: success ? previous?.lastError : attempt.reason,
      cooldownUntil: cooldown ? Date.now() + cooldown : undefined,
      executions, successes: (previous?.successes ?? 0) + Number(success),
      usefulSearches: (previous?.usefulSearches ?? previous?.successes ?? 0) + Number(attempt.status === 'success'),
      usefulResults: (previous?.usefulResults ?? 0) + count,
      consecutiveFailures, lastUsefulAt: count ? timestamp : previous?.lastUsefulAt,
      averageLatencyMs: ((previous?.averageLatencyMs ?? 0) * (executions - 1) + latency) / executions,
    };
    this.observations.set(attempt.provider, record);
    await writeState(this.storage, observationKey(attempt.provider), record);
  }

  async getProvidersStatus() {
    await this.initialize();
    return Promise.all(Object.keys(this.config.providers).map(async name => {
      const config = this.providerConfig(name);
      const [category, authentication, documentation] = providerDefinition(name);
      const configured = this.configured.has(name);
      const integrated = configured || integratedProviders.has(name);
      const quota = await this.quotaManager.getQuotaStatus(name, config);
      const observation = this.observations.get(name);
      const circuitBreaker = this.providerManager.getCircuitBreakerState(name) ?? 'unknown';
      const cooldown = Boolean(observation?.cooldownUntil && observation.cooldownUntil > Date.now());
      const eligible = config.enabled && configured && this.safeToCall(config);
      const lastUseful = observation?.lastUsefulAt ?? (observation?.results ? observation.timestamp : undefined);
      const validatedRecently = Boolean(lastUseful && Date.now() - Date.parse(lastUseful) <= validationAgeMs);
      let status = 'untested';
      if (!config.enabled) status = 'disabled';
      else if (!integrated) status = 'unimplemented';
      else if (!configured) status = 'unconfigured';
      else if (!this.safeToCall(config)) status = 'cost_blocked';
      else if (quota.isExhausted) status = 'quota_exhausted';
      else if (circuitBreaker === 'open' && !this.providerManager.isCircuitAvailable(name)) status = 'circuit_open';
      else if (cooldown) status = 'temporary_error';
      else if (observation?.success && observation.results && validatedRecently) status = 'available';
      else if (observation?.success && observation.results) status = 'stale';
      else if (observation?.success) status = 'empty';
      else if (unconfirmedBilling.test(observation?.error ?? '')) status = 'cost_blocked';
      else if (/Authentication failed|\b401\b|\b403\b/i.test(observation?.error ?? '')) status = 'auth_error';
      else if (/\b402\b|quota exceeded/i.test(observation?.error ?? '')) status = 'quota_exhausted';
      else if (observation) status = /429|\b5\d\d\b|timeout|econn|network|timed out/i.test(observation.error ?? '') ? 'temporary_error' : 'operational_error';
      const quotaState = !configured ? 'unconfigured' : status === 'quota_exhausted' ? 'exhausted'
        : Number.isFinite(quota.limit) ? 'limited' : authentication === 'none' ? 'unlimited' : 'unknown';
      const reason = status === 'unimplemented' ? 'Entrada de catálogo sem adaptador disponível'
        : status === 'cost_blocked' ? observation?.error ?? costReasons[name] ?? 'Limite de cobrança zero da conta sem confirmação pela API'
        : status === 'unconfigured' ? 'Credencial ou configuração obrigatória ausente'
          : status === 'quota_exhausted' ? quota.isExhausted ? 'Cota local esgotada' : 'Franquia do provedor esgotada'
            : status === 'disabled' ? 'Desabilitado nas configurações'
              : cooldown ? `Aguarde até ${new Date(observation!.cooldownUntil!).toISOString()}`
                : observation?.error;
      return {
        name, category, authentication, documentation, status, integrated, configured, eligible, validatedRecently,
        capability: name === 'hackernews' ? 'specialized_search' : category === 'search' ? 'web_search'
          : category === 'discovery' ? name : category,
        hasCredential: Boolean(config.apiKey),
        priority: config.priority, enabled: config.enabled, healthy: status === 'available', circuitBreaker,
        quota: { ...quota, state: quotaState, account: this.accountUsage.get(name) }, observation, reason, freeOnly: Boolean(config.freeOnly),
        canReadAccount: supportedAccountUsage.some(provider => provider === name) && Boolean(config.apiKey),
        actorId: name === 'apify' ? config.actorId : undefined,
        accessMode: this.config.server.zeroCostOnly
          ? verifiedProviders.includes(name) ? 'verified-free' : keylessProviders.has(name) ? 'keyless-free' : undefined
          : undefined,
      };
    }));
  }

  async updateSettings(update: (settings: ManagedSettings) => ManagedSettings): Promise<void> {
    await this.initialize();
    const next = this.settingsQueue.catch(() => undefined).then(async () => {
      const before = this.settings;
      const after = update(before);
      await writeState(this.storage, SETTINGS_KEY, after);
      this.settings = after;
      for (const name of Object.keys(this.config.providers)) {
        const previous = before.providers?.[name];
        const current = after.providers?.[name];
        if (previous === current) continue;
        if (previous?.apiKey !== current?.apiKey || previous?.actorId !== current?.actorId) {
          this.observations.delete(name);
          this.accountUsage.delete(name);
          await this.storage.delete(observationKey(name));
          await this.storage.delete(`hub:account:${name}`);
        }
        await this.register(name);
      }
      if (before.consumers !== after.consumers) {
        for (const consumer of after.consumers ?? []) {
          const previous = before.consumers?.find(row => row.id === consumer.id);
          if (consumer.personalProviders !== previous?.personalProviders || consumer.paused !== previous?.paused) {
            await this.registerPersonalProviders(consumer, previous);
          }
        }
      }
      if (before.providerAccounts !== after.providerAccounts || before.providers !== after.providers) {
        for (const account of after.providerAccounts ?? []) await this.registerAccount(account);
        for (const account of before.providerAccounts ?? []) {
          if (!(after.providerAccounts ?? []).some(row => row.id === account.id)) await this.unregisterAccount(account.id);
        }
      }
      if (before.providers !== after.providers || before.fallbackOrder !== after.fallbackOrder) await this.clearCache();
      await this.storage.flush?.();
    });
    this.settingsQueue = next;
    await next;
  }

  managedSettings(): ManagedSettings { return this.settings; }
  private usagePriority?: (provider: string, background: boolean) => number;
  setUsagePriority(priority: (provider: string, background: boolean) => number) { this.usagePriority = priority; }
  async readProviderAccount(name: AccountProvider, timeout?: number) {
    const config = this.providerConfig(name);
    if (!config.apiKey) throw Object.assign(new Error('Credencial ausente'), { statusCode: 409 });
    return readAccountUsage(name, config.apiKey, timeout ?? config.timeoutMs);
  }
  async refreshAccountUsage(name: AccountProvider) {
    const account = await this.readProviderAccount(name);
    await writeState(this.storage, `hub:account:${name}`, account);
    this.accountUsage.set(name, account);
    return account;
  }

  probeDue(): Promise<void> {
    this.runningProbe ??= this.probeProvider().finally(() => { this.runningProbe = undefined; });
    return this.runningProbe;
  }

  private async probeProvider() {
    const now = Date.now();
    const prior = await this.storage.get<number>(probeState);
    if (prior && now - prior < 3600000) return;
    const inventory = (await this.getProvidersStatus()).filter(row => row.eligible && !row.quota.isExhausted
      && !['circuit_open', 'quota_exhausted'].includes(row.status) && (row.observation?.cooldownUntil ?? 0) <= now
      && (row.category === 'search' || Object.hasOwn(probeSources, row.name))
      && now - (row.observation ? Date.parse(row.observation.timestamp) : 0) >= 6 * 3600000);
    inventory.sort((left, right) => (left.observation?.timestamp ?? '').localeCompare(right.observation?.timestamp ?? ''));
    const candidate = inventory[0];
    if (!candidate) return;
    await writeState(this.storage, probeState, now);
    const source = probeSources[candidate.name];
    try {
      await this.search({ query: source ? '' : candidate.name === 'hackernews' ? 'TypeScript' : 'TypeScript documentation',
        options: { provider: candidate.name, maxResults: 3, sourceUrls: source ? [source] : undefined } });
    } catch (error) {
      if (!(error instanceof SearchExecutionError)) throw error;
    }
  }
  storageBackend(): StorageBackend { return this.storage; }
  searchHistory(): SearchExecution[] { return this.recentHistory(this.history).slice().reverse(); }

  async enableProvider(name: string): Promise<boolean> { return this.setEnabled(name, true); }
  async disableProvider(name: string): Promise<boolean> { return this.setEnabled(name, false); }

  private async setEnabled(name: string, enabled: boolean): Promise<boolean> {
    if (!Object.hasOwn(this.config.providers, name)) return false;
    if (this.managed) {
      await this.updateSettings(settings => ({
        ...settings, providers: { ...settings.providers, [name]: { ...settings.providers?.[name], enabled } },
      }));
    } else {
      this.config.providers[name]!.enabled = enabled;
      await this.register(name);
    }
    return true;
  }

  async resetFallback(): Promise<void> {
    await this.updateSettings(settings => ({ ...settings, fallbackOrder: undefined }));
    for (const name of Object.keys(this.config.providers)) {
      this.providerManager.resetCircuitBreaker(name);
      const record = this.observations.get(name);
      if (!record?.cooldownUntil) continue;
      const updated = { ...record, cooldownUntil: undefined };
      this.observations.set(name, updated);
      await writeState(this.storage, observationKey(name), updated);
    }
  }

  async clearCache(): Promise<number> { return this.storage?.clearCache() ?? 0; }
  async invalidateCacheKey(query: SearchQuery): Promise<void> { await this.storage?.deleteCache(this.cacheKey(query)); }

  async healthCheck(inventory?: Awaited<ReturnType<SearchEngine['getProvidersStatus']>>) {
    inventory ??= await this.getProvidersStatus();
    const legacy = !this.managed && !this.config.server.zeroCostOnly ? await this.providerManager.healthCheckAll() : undefined;
    const legacyHealthy = legacy?.filter(item => item.healthy).length ?? 0;
    const providers = inventory.length;
    const eligibleProviders = inventory.filter(item => item.eligible).length;
    const inventoryHealthy = inventory.filter(item => item.healthy).length;
    const eligibleHealthy = inventory.filter(item => item.eligible && item.healthy).length;
    const costBlocked = inventory.filter(item => item.status === 'cost_blocked').length;
    const unconfigured = inventory.filter(item => item.status === 'unconfigured').length;
    const unimplemented = inventory.filter(item => item.status === 'unimplemented').length;
    const disabled = inventory.filter(item => item.status === 'disabled').length;
    const webSearchHealthy = inventory.filter(item => item.healthy && item.capability === 'web_search').length;
    const webSearchEligible = inventory.filter(item => item.eligible && item.capability === 'web_search').length;
    const hasWebSearch = webSearchHealthy > 0;
    const configured = inventory.filter(item => item.configured).length;
    const temporarilyUnavailable = inventory.filter(item => ['temporary_error', 'circuit_open', 'quota_exhausted'].includes(item.status)).length;
    const needsValidation = inventory.filter(item => item.eligible && !item.validatedRecently).length;
    const missingCredentials = inventory.filter(item => item.integrated && item.authentication === 'required' && !item.hasCredential).length;
    const reference = { eligibleProviders: 25, healthyProviders: 4, webSearchHealthy: 2 };
    const capacityReduced = this.managed && (eligibleProviders < reference.eligibleProviders
      || inventoryHealthy < reference.healthyProviders || webSearchHealthy < reference.webSearchHealthy);

    let status: 'healthy' | 'degraded' | 'unhealthy' | 'unknown';

    if (legacy !== undefined) {
      if (legacyHealthy === providers && providers > 0) {
        status = 'healthy';
      } else if (legacyHealthy > 0 || eligibleProviders > 0) {
        status = 'degraded';
      } else {
        status = 'unhealthy';
      }
    } else if (!hasWebSearch) {
      status = eligibleProviders ? 'unhealthy' : 'unknown';
    } else {
      const severeCapacityLoss = eligibleHealthy < 3;
      status = severeCapacityLoss || webSearchHealthy < 2 ? 'degraded' : 'healthy';
    }

    return {
      status,
      providers,
      healthyProviders: legacy !== undefined ? legacyHealthy : inventoryHealthy,
      eligibleProviders,
      eligibleHealthy,
      costBlocked,
      unconfigured,
      unimplemented,
      disabled,
      configured,
      temporarilyUnavailable,
      needsValidation,
      missingCredentials,
      capacity: { reduced: capacityReduced, reference, validationHours: validationAgeMs / 3600000 },
      hasWebSearch,
      webSearchHealthy,
      webSearchEligible,
      timestamp: new Date()
    };
  }

  async getMetrics(consumer?: string) {
    await this.initialize();
    const history = this.searchHistory().filter(run => !consumer || run.consumer === consumer);
    const providerBreakdown: Record<string, {
      searches: number; successes: number; failures: number; avgLatencyMs: number; lastExecutionAt: string;
    }> = {};
    for (const run of history) {
      for (const attempt of run.attempts) {
        if (attempt.status === 'skipped') continue;
        const row = providerBreakdown[attempt.provider] ??= {
          searches: 0, successes: 0, failures: 0, avgLatencyMs: 0, lastExecutionAt: run.timestamp,
        };
        row.avgLatencyMs = (row.avgLatencyMs * row.searches + (attempt.latencyMs ?? 0)) / ++row.searches;
        if (attempt.status !== 'error') row.successes++; else row.failures++;
      }
    }
    const totalSearches = history.length;
    const successfulSearches = history.filter(run => run.status === 'success').length;
    const searchesByConsumer: Record<string, number> = Object.create(null);
    const searchesByProject: Record<string, number> = Object.create(null);
    for (const run of history) {
      if (run.consumer) searchesByConsumer[run.consumer] = (searchesByConsumer[run.consumer] ?? 0) + 1;
      if (run.project) searchesByProject[run.project] = (searchesByProject[run.project] ?? 0) + 1;
    }
    return {
      totalSearches, successfulSearches, failedSearches: history.filter(run => run.status === 'error').length,
      emptySearches: history.filter(run => run.status === 'empty').length,
      cachedSearches: history.filter(run => run.fromCache).length,
      providerAttempts: Object.values(providerBreakdown).reduce((sum, row) => sum + row.searches, 0),
      fallbacks: history.reduce((sum, run) => sum + run.fallbacks, 0),
      averageLatencyMs: totalSearches ? history.reduce((sum, run) => sum + run.latencyMs, 0) / totalSearches : 0,
      providerBreakdown, searchesByConsumer, searchesByProject,
      aggregates: searchRollups(this.rollups, consumer),
    };
  }

  async shutdown(): Promise<void> {
    await this.settingsQueue.catch(() => undefined);
    await this.providerManager.shutdown();
    await this.storage?.close();
    this.initialization = undefined;
  }

  getConfig(): AppConfig { return this.config; }
}

let searchEngineInstance: SearchEngine | null = null;

export function getSearchEngine(config?: Partial<AppConfig>): SearchEngine {
  searchEngineInstance ??= new SearchEngine(config);
  return searchEngineInstance;
}

export function resetSearchEngine(): void { searchEngineInstance = null; }

export async function createSearchEngine(config?: Partial<AppConfig>): Promise<SearchEngine> {
  const engine = new SearchEngine(config);
  await engine.initialize();
  return engine;
}
