import { AsyncLocalStorage } from 'node:async_hooks';

export interface SubrequestBudget {
  count: number;
  limit: number;
}

export const subrequestBudget = new AsyncLocalStorage<SubrequestBudget>();

// Cloudflare Workers free plan allows ~50 subrequests per invocation. The
// fallback chain can otherwise cascade retries until the runtime kills the
// whole request. Track logical outbound calls per search execution and fail
// fast with a clear reason once the budget is exhausted.
export const SUBREQUEST_BUDGET_LIMIT = 30;

export function trackSubrequest(): void {
  const budget = subrequestBudget.getStore();
  if (budget && ++budget.count > budget.limit) {
    throw new Error('Orçamento de subrequests da execução excedido');
  }
}
