// Main entry point for free-search-hub package
// Public API exports for consumers

// Core engine
export {
  SearchEngine,
  getSearchEngine,
  resetSearchEngine,
  createSearchEngine,
  ProviderManager,
  CircuitBreaker,
  CircuitState,
  type CircuitBreakerStats,
  QuotaManager,
  ResultNormalizer,
  DeduplicationEngine,
} from '@/core';

// Providers
export {
  ProviderFactory,
  type SearchProvider,
  type ProviderAdapter,
  type ProviderRegistry,
  providerCapabilities,
  providerCapabilityProfile,
  providersWithCapability,
  capabilityAudit,
  type ProviderCapability,
  type ProviderCapabilityProfile,
} from '@/providers';

// Types
export * from '@/types';
export { DiscoveryEngine, discoveryProjectSchema, normalizeSourceUrl, type DiscoveryProject } from '@/discovery/engine';
export {
  createHubClient,
  createGatewayClient,
  HubApiError,
  type HubSource,
  type GatewaySearchRequest,
  type GatewayOperation,
  type GatewayDocument,
  type GatewaySearchResult,
  type GatewayProvider,
  type GatewayProvidersResult,
  type GatewayQuota,
} from '@/client';
export type { FeedbackStatus, QualityWeights } from '@/discovery/quality';

// Adapters
export * from '@/adapters';

// Configuration
export {
  ConfigurationManager,
  configurationManager,
} from '@/config';

// Storage
export {
  createStorage,
  getStorage,
  getStorageType,
  resetStorage,
  type StorageOptions,
  type StorageBackend,
  JsonStorageManager,
  SQLiteStorageManager,
} from '@/storage';
