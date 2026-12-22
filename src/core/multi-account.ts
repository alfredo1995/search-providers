import { randomBytes } from 'node:crypto';
import type { ProviderAccount, ProviderAccountInput, PublicProviderAccount, ManagedSettings } from './operations';

export const OWNER_ID = 'alfredo-gomes-1995';
export const OWNER_NAME = 'Alfredo';
export const CLIENT_ID = 'netao-freeroll';
export const CLIENT_NAME = 'Netão Freeroll';

export type OwnerType = 'admin' | 'neto-freeroll' | 'client';

export const OWNER_TYPE_ADMIN: OwnerType = 'admin';
export const OWNER_TYPE_NETO_FREEROLL: OwnerType = 'neto-freeroll';
export const OWNER_TYPE_CLIENT: OwnerType = 'client';

export const DEFAULT_OWNER_POLICY: ManagedSettings['ownerPolicy'] = {
  'alfredo-gomes-1995': { defaultProviderVisibility: 'PRIVATE', ownerType: 'admin' },
  'netao-freeroll': { defaultProviderVisibility: 'SHARED', ownerType: 'neto-freeroll' },
  'netaofreeroll': { defaultProviderVisibility: 'SHARED', ownerType: 'neto-freeroll' },
};

export function getDefaultVisibility(ownerId: string, settings?: ManagedSettings): 'PRIVATE' | 'SHARED' {
  const policy = settings?.ownerPolicy?.[ownerId];
  if (policy) return policy.defaultProviderVisibility;
  if (ownerId === 'alfredo-gomes-1995') return 'PRIVATE';
  if (ownerId === 'netao-freeroll' || ownerId === 'netaofreeroll') return 'SHARED';
  return 'PRIVATE';
}

export function getOwnerType(ownerId: string, settings?: ManagedSettings): OwnerType {
  const normalized = ownerId.trim().toLowerCase();
  const policy = settings?.ownerPolicy?.[normalized] ?? settings?.ownerPolicy?.[ownerId];
  if (policy) return policy.ownerType;
  if (normalized === OWNER_ID || (settings?.ownerLogin?.username && normalized === settings.ownerLogin.username.toLowerCase())) {
    return 'admin';
  }
  if (normalized === 'netao-freeroll' || normalized === 'netaofreeroll') return 'neto-freeroll';
  return 'client';
}

const ACCOUNT_ID = /^acc-[a-z0-9]{8,32}$/;

export function newAccountId(): string {
  let id = '';
  do {
    id = `acc-${randomBytes(6).toString('hex')}`;
  } while (ACCOUNT_ID.test(id) === false);
  return id;
}

export function maskSecret(value?: string): string | undefined {
  if (!value) return undefined;
  return `••••${value.slice(-4)}`;
}

export function normalizeAccountInput(input: ProviderAccountInput): ProviderAccountInput {
  const accessMode = input.accessMode;
  let visibility: 'PRIVATE' | 'SHARED' = input.visibility ?? 'PRIVATE';
  let sharingAuthorized = input.sharingAuthorized ?? false;
  let allowedProjects = [...new Set(input.allowedProjects.map(project => project.trim().toLowerCase()))]
    .filter(project => project.length > 0);

  if (accessMode) {
    switch (accessMode) {
      case 'PRIVADA':
        visibility = 'PRIVATE';
        sharingAuthorized = false;
        allowedProjects = [];
        break;
      case 'COMPARTILHADA_GERAL':
        visibility = 'SHARED';
        sharingAuthorized = true;
        allowedProjects = [];
        break;
      case 'COMPARTILHADA_SELETIVA':
        visibility = 'SHARED';
        sharingAuthorized = true;
        break;
      case 'EXCLUSIVA':
        visibility = 'SHARED';
        sharingAuthorized = true;
        allowedProjects = allowedProjects.slice(0, 1);
        break;
    }
  }

  return {
    ...input,
    accountName: input.accountName.trim(),
    ownerId: input.ownerId.trim().toLowerCase(),
    ownerName: input.ownerName.trim(),
    ownerEmail: input.ownerEmail?.trim().toLowerCase(),
    allowedProjects,
    priority: input.priority ?? 100,
    rateLimit: input.rateLimit ?? 1,
    metadata: input.metadata,
    visibility,
    sharingAuthorized,
  };
}

export function canAccessAccount(account: ProviderAccount, consumerId: string): boolean {
  if (account.status !== 'ACTIVE' || !account.enabled) return false;
  if (!account.allowedProjects.includes(consumerId)) return false;
  if (account.visibility === 'SHARED' && !account.sharingAuthorized) return false;
  return true;
}

export function accountBlockedReason(account: ProviderAccount, consumerId?: string): string | undefined {
  if (account.status === 'REVOKED') return 'Conta revogada';
  if (account.status === 'COST_BLOCKED') return 'Custo zero não confirmado para esta conta';
  if (account.status === 'SHARING_RESTRICTED') return 'Compartilhamento restrito ou revogado';
  if (account.status === 'PENDING') return 'Conta aguardando confirmação';
  if (!account.enabled) return 'Conta desativada';
  if (consumerId && !canAccessAccount(account, consumerId)) return 'Conta não autorizada para este projeto';
  if (!consumerId && !account.allowedProjects.length) return 'Conta sem projeto autorizado';
  return undefined;
}

export function accountQuota(account: ProviderAccount, dailyUsed: number, monthlyUsed: number) {
  return {
    daily: account.dailyLimit ? { used: dailyUsed, limit: account.dailyLimit, remaining: Math.max(0, account.dailyLimit - dailyUsed) } : undefined,
    monthly: account.monthlyLimit ? { used: monthlyUsed, limit: account.monthlyLimit, remaining: Math.max(0, account.monthlyLimit - monthlyUsed) } : undefined,
  };
}

export function nextMidnightUtc(from = new Date()): Date {
  const reset = new Date(from);
  reset.setUTCHours(24, 0, 0, 0);
  return reset;
}

export function accountPublic(account: ProviderAccount, extra: Record<string, unknown> = {}): PublicProviderAccount {
  const publicAccount = { ...account };
  delete publicAccount.credentialEncrypted;
  return {
    ...publicAccount,
    hasCredential: Boolean(account.credentialEncrypted),
    credentialHint: account.credentialHint,
    ...extra,
  } as PublicProviderAccount;
}

export function audit(settings: { audit?: unknown[] }, actor: string, action: string, target: string, detail?: string) {
  return [...(settings.audit ?? []), { at: new Date().toISOString(), actor, action, target, detail }].slice(-200);
}

export class RateLimiter {
  private readonly buckets = new Map<string, { tokens: number; updated: number }>();

  async acquire(key: string, ratePerSecond: number, cost = 1): Promise<void> {
    const rate = Math.max(0.05, ratePerSecond);
    const capacity = Math.max(1, Math.ceil(rate));
    const now = Date.now();
    const bucket = this.buckets.get(key) ?? { tokens: capacity, updated: now };
    bucket.tokens = Math.min(capacity, bucket.tokens + ((now - bucket.updated) / 1000) * rate);
    bucket.updated = now;
    this.buckets.set(key, bucket);
    if (bucket.tokens >= cost) {
      bucket.tokens -= cost;
      return;
    }
    const waitMs = Math.ceil(((cost - bucket.tokens) / rate) * 1000);
    await new Promise(resolve => setTimeout(resolve, waitMs));
    const refreshed = Date.now();
    bucket.tokens = Math.min(capacity, bucket.tokens + ((refreshed - bucket.updated) / 1000) * rate);
    bucket.updated = refreshed;
    bucket.tokens -= cost;
  }
}