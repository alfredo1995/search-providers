export { SearchEngine, getSearchEngine, resetSearchEngine, createSearchEngine } from '@/core/search-engine';
export { ProviderManager } from '@/core/provider-manager';
export { CircuitBreaker, CircuitState, type CircuitBreakerStats } from '@/core/circuit-breaker';
export { QuotaManager } from '@/core/quota-manager';
export { ResultNormalizer, DeduplicationEngine } from '@/core/result-processor';
export {
  FreeQuotaRouter,
  toRouterCandidates,
  defaultRouterWeights,
  type RouterStrategy,
  type RouterCandidate,
  type RouterRejectionReason,
  type RouterPlanOptions,
  type RouterDecision,
  type RouterWeights,
  type ProviderInventoryRow,
} from '@/core/free-router';