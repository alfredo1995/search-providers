/** The consumer quota renews at midnight UTC. Never retry before the reported reset. */
export function quotaRetryResponse(reportedResetAt?: string, now = Date.now()) {
  const date = new Date(now);
  const nextMidnight = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + 1);
  const reportedReset = reportedResetAt ? Date.parse(reportedResetAt) : NaN;
  const resetTime = Number.isFinite(reportedReset) && reportedReset > now ? reportedReset : nextMidnight;
  return {
    resetAt: new Date(resetTime).toISOString(),
    retryAfter: Math.max(1, Math.ceil((resetTime - now) / 1000)),
  };
}
