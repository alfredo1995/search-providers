import type {
  SearchQuery,
  SearchResult,
  SearchResponse,
  ProviderConfig,
  ProviderQuotaStatus,
  ProviderHealthStatus,
} from '@/types';
import type { ProviderCapability } from './capabilities';

export type { ProviderConfig } from '@/types';
export type { ProviderCapability } from './capabilities';

/**
 * Contrato padronizado das operações de extração.
 *
 * `search` já existe via {@link ProviderAdapter.search}. As operações crawl, scrape,
 * extract e map compartilham o mesmo envelope para permitir roteamento uniforme.
 */
export interface OperationRequest {
  /** URL alvo (crawl, scrape, extract, map) ou consulta textual. */
  target: string;
  /** Consulta textual opcional para operações de extração estruturada. */
  query?: string;
  maxResults?: number;
  options?: Record<string, unknown>;
}

export interface OperationResultItem {
  url: string;
  title?: string;
  content?: string;
  metadata?: Record<string, unknown>;
}

export interface OperationResponse {
  provider: string;
  operation: ProviderCapability;
  results: OperationResultItem[];
  tookMs: number;
  usage?: Record<string, unknown>;
}

export interface SearchProvider {
  readonly name: string;
  readonly displayName: string;
  readonly requiresApiKey: boolean;
  readonly freeTierLimits: {
    monthly?: number;
    daily?: number;
    requestsPerSecond?: number;
  };

  initialize(config: ProviderConfig): Promise<void>;
  search(query: SearchQuery): Promise<SearchResponse>;
  healthCheck(): Promise<ProviderHealthStatus>;
  getQuotaStatus(): Promise<ProviderQuotaStatus>;
  validateConfig(): boolean;
  getConfig(): ProviderConfig;
  updateConfig(config: ProviderConfig): void;
  shutdown(): Promise<void>;
}

export interface ProviderAdapter {
  readonly providerName: string;
  /** Operações efetivamente implementadas pelo adaptador. Predefinição: `['search']`. */
  readonly capabilities?: readonly ProviderCapability[];
  search(query: SearchQuery): Promise<SearchResponse>;
  crawl?(request: OperationRequest): Promise<OperationResponse>;
  scrape?(request: OperationRequest): Promise<OperationResponse>;
  extract?(request: OperationRequest): Promise<OperationResponse>;
  map?(request: OperationRequest): Promise<OperationResponse>;
  healthCheck(config: ProviderConfig): Promise<ProviderHealthStatus>;
  getQuotaStatus(config: ProviderConfig): Promise<ProviderQuotaStatus>;
  normalizeResults(rawResults: unknown[]): SearchResult[];
  validateResult(result: SearchResult): boolean;
  updateConfig(config: ProviderConfig): void;
}

export interface ProviderRegistry {
  register(provider: SearchProvider): void;
  unregister(name: string): void;
  get(name: string): SearchProvider | undefined;
  getAll(): SearchProvider[];
  getEnabled(): SearchProvider[];
  getByPriority(): SearchProvider[];
}