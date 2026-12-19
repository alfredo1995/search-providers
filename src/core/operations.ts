import { createHash } from 'node:crypto';
import type { ProviderConfig, ProviderQuotaStatus, SearchResponse } from '@/types';
import type { StorageBackend } from '@/storage';

export interface ProviderAttempt {
  provider: string;
  status: 'success' | 'empty' | 'error' | 'skipped';
  reason?: string;
  latencyMs?: number;
  usefulResults?: number;
  sourceError?: boolean;
  credentialScope?: 'personal' | 'account';
  account?: string;
  accountId?: string;
}

export interface SearchExecution {
  id: string;
  timestamp: string;
  query: string;
  requestedProvider: string;
  provider?: string;
  accountId?: string;
  credentialScope?: 'personal' | 'account';
  consumer?: string;
  project?: string;
  channel?: 'external' | 'dashboard' | 'discovery';
  results: number;
  beforeDeduplication: number;
  latencyMs: number;
  status: 'success' | 'empty' | 'error';
  fromCache: boolean;
  fallbacks: number;
  error?: string;
  attempts: ProviderAttempt[];
  usage?: Record<string, unknown>;
  resultProofs?: string[];
}

export const resultProof = (url: string) => createHash('sha256').update(url).digest('hex').slice(0, 32);

export interface ProviderObservation {
  timestamp: string;
  success: boolean;
  results?: number;
  latencyMs: number;
  error?: string;
  lastSuccess?: string;
  lastError?: string;
  cooldownUntil?: number;
  executions: number;
  successes: number;
  usefulSearches?: number;
  usefulResults?: number;
  consecutiveFailures?: number;
  lastUsefulAt?: string;
  averageLatencyMs: number;
}

export type ProviderOverrides = Partial<Pick<ProviderConfig, 'enabled' | 'priority' | 'apiKey' | 'actorId' | 'dailyQuota' | 'monthlyQuota' | 'freeOnly'>>;
export type ProviderPreference = 'automatic' | 'prefer_personal' | 'prefer_shared' | 'personal_only';
export interface PersonalProviderCustom {
  label?: string;
  baseUrl?: string;
  integration?: string;
  authMethod?: 'bearer' | 'header' | 'query' | 'none';
  dailyLimit?: number;
  monthlyLimit?: number;
  notes?: string;
}
export interface PersonalProvider {
  encryptedKey?: string;
  enabled: boolean;
  custom?: PersonalProviderCustom;
}
export type AccountVisibility = 'PRIVATE' | 'SHARED';
export type AccountStatus = 'PENDING' | 'ACTIVE' | 'COST_BLOCKED' | 'SHARING_RESTRICTED' | 'REVOKED';
export interface ProviderAccount {
  id: string;
  provider: string;
  ownerId: string;
  ownerName: string;
  ownerEmail?: string;
  accountName: string;
  credentialEncrypted?: string;
  credentialHint?: string;
  enabled: boolean;
  status: AccountStatus;
  visibility: AccountVisibility;
  priority: number;
  rateLimit: number;
  dailyLimit?: number;
  monthlyLimit?: number;
  allowedProjects: string[];
  sharingAuthorized: boolean;
  zeroCostConfirmed: boolean;
  metadata?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  lastUsedAt?: string;
  lastError?: string;
}
export interface ProviderAccountInput {
  provider: string;
  ownerId: string;
  ownerName: string;
  ownerEmail?: string;
  accountName: string;
  apiKey?: string;
  accessMode?: 'PRIVADA' | 'COMPARTILHADA_GERAL' | 'COMPARTILHADA_SELETIVA' | 'EXCLUSIVA';
  visibility?: AccountVisibility;
  priority?: number;
  rateLimit?: number;
  dailyLimit?: number;
  monthlyLimit?: number;
  allowedProjects: string[];
  sharingAuthorized?: boolean;
  zeroCostConfirmed?: boolean;
  metadata?: Record<string, unknown>;
}
export type PublicProviderAccount = Omit<ProviderAccount, 'credentialEncrypted'> & { hasCredential: boolean };
export interface AccountRuntimeStatus {
  account: PublicProviderAccount;
  status: 'blocked' | 'available' | 'empty' | 'untested' | 'quota_exhausted';
  issue?: string;
  quota?: ProviderQuotaStatus;
  observation?: ProviderObservation;
  registered: boolean;
}
export interface ManagedSettings {
  apiKey?: string;
  adminApiKey?: string;
  allowedOrigins?: string[];
  ownerLogin?: { username: string; password: { salt: string; hash: string } };
  fallbackOrder?: string[];
  providers?: Record<string, ProviderOverrides>;
  consumers?: Array<{
    id: string;
    label: string;
    tokenHash?: string;
    keyHint?: string;
    keyCreatedAt?: string;
    previousTokenHashes?: string[];
    createdAt: string;
    validationKey?: { tokenHash: string; expiresAt: number };
    password?: { salt: string; hash: string };
    paused?: boolean;
    removedAt?: string;
    dailySearchLimit?: number;
    providerPreference?: ProviderPreference;
    personalProviders?: Record<string, PersonalProvider>;
    ownerType?: 'admin' | 'neto-freeroll' | 'client';
  }>;
  ownerPolicy?: Record<string, { defaultProviderVisibility: 'PRIVATE' | 'SHARED'; ownerType: 'admin' | 'neto-freeroll' | 'client' }>;
  providerAccounts?: ProviderAccount[];
  audit?: Array<{ at: string; actor: string; action: string; target: string; detail?: string }>;
}

export const STATE_TTL = 100 * 365 * 24 * 60 * 60;
export const SETTINGS_KEY = 'hub:settings';
export const SEARCH_HISTORY_KEY = 'hub:search-history';

export async function writeState(storage: StorageBackend, key: string, value: unknown): Promise<void> {
  await storage.set(key, value, STATE_TTL);
  await storage.flush?.();
}

export class SearchExecutionError extends Error {
  constructor(message: string, readonly execution: SearchExecution) {
    super(message);
  }
}

export class SourceDocumentError extends Error {}

export function attachExecution(response: SearchResponse, execution: SearchExecution): SearchResponse {
  return { ...response, execution };
}

export function errorMessage(error: unknown): string {
  return (error instanceof Error ? error.message : String(error))
    .replace(/https?:\/\/[^\s)]+/gi, address => address.split(/[?#]/)[0]!)
    .replace(/(?:Bearer\s+|(?:api[-_]?key|token|password)\s*[:=]\s*)[^\s&,]+/gi, '[redacted]')
    .slice(0, 500);
}
