import { describe, it, expect } from 'vitest';
import { quotaRetryResponse } from '../../src/api/quota-retry';
describe('consumer quota Retry-After', () => {
  const now = Date.parse('2026-12-20T23:59:30.250Z');
  it('uses a future authoritative reset and rounds up', () => {
    expect(quotaRetryResponse('2026-12-21T00:00:10Z', now)).toEqual({
      resetAt: '2026-12-21T00:00:10.000Z', retryAfter: 40,
    });
  });
  it('uses next UTC midnight when unavailable, invalid or expired', () => {
    for (const value of [undefined, 'invalid', '2026-12-20T00:00:00Z']) {
      expect(quotaRetryResponse(value, now)).toEqual({
        resetAt: '2026-12-21T00:00:00.000Z', retryAfter: 30,
      });
    }
  });
});
