import { describe, it, expect } from 'vitest';
import { FreeQuotaRouter, toRouterCandidates, type RouterCandidate } from '@/core/free-router';

const candidate = (overrides: Partial<RouterCandidate> & { provider: string }): RouterCandidate => ({
  capabilities: ['search'],
  zeroCost: true,
  eligible: true,
  quotaExhausted: false,
  healthy: true,
  ...overrides,
});

describe('FreeQuotaRouter', () => {
  const router = new FreeQuotaRouter();
  const now = new Date('2026-01-10T00:00:00.000Z');

  it('aplica a política free-only descartando provedores com custo não confirmado', () => {
    const decision = router.plan('search', [
      candidate({ provider: 'pago', zeroCost: false }),
      candidate({ provider: 'gratis' }),
    ], { now });
    expect(decision.strategy).toBe('free-only');
    expect(decision.cost).toBe(0);
    expect(decision.candidates.map(c => c.provider)).toEqual(['gratis']);
    expect(decision.rejected).toEqual([{ provider: 'pago', reason: 'cost_not_zero' }]);
  });

  it('descarta provedores sem a operação solicitada', () => {
    const decision = router.plan('crawl', [
      candidate({ provider: 'so-busca', capabilities: ['search'] }),
      candidate({ provider: 'crawler', capabilities: ['crawl', 'scrape'] }),
    ], { now });
    expect(decision.candidates[0]!.provider).toBe('crawler');
    expect(decision.rejected).toContainEqual({ provider: 'so-busca', reason: 'unsupported_operation' });
  });

  it('respeita as permissões do cliente', () => {
    const decision = router.plan('search', [
      candidate({ provider: 'permitido' }),
      candidate({ provider: 'bloqueado' }),
    ], { now, allowedProviders: ['permitido'] });
    expect(decision.candidates.map(c => c.provider)).toEqual(['permitido']);
    expect(decision.rejected).toContainEqual({ provider: 'bloqueado', reason: 'not_permitted' });
  });

  it('descarta provedores indisponíveis e com cota esgotada', () => {
    const decision = router.plan('search', [
      candidate({ provider: 'indisponivel', eligible: false }),
      candidate({ provider: 'esgotado', quotaExhausted: true }),
      candidate({ provider: 'ok' }),
    ], { now });
    expect(decision.candidates.map(c => c.provider)).toEqual(['ok']);
    expect(decision.rejected).toContainEqual({ provider: 'indisponivel', reason: 'unavailable' });
    expect(decision.rejected).toContainEqual({ provider: 'esgotado', reason: 'quota_exhausted' });
  });

  it('prefere maior cota restante', () => {
    const decision = router.plan('search', [
      candidate({ provider: 'quase-cheio', remainingRatio: 0.05 }),
      candidate({ provider: 'folgado', remainingRatio: 0.9 }),
    ], { now });
    expect(decision.candidates[0]!.provider).toBe('folgado');
  });

  it('considera a renovação: franquia vencida volta a ser elegível', () => {
    const decision = router.plan('search', [
      candidate({ provider: 'renovado', quotaExhausted: true, renewsAt: new Date('2026-01-09T00:00:00.000Z') }),
      candidate({ provider: 'pendente', quotaExhausted: true, renewsAt: new Date('2026-02-01T00:00:00.000Z') }),
    ], { now });
    expect(decision.candidates.map(c => c.provider)).toEqual(['renovado']);
    expect(decision.rejected).toContainEqual({ provider: 'pendente', reason: 'quota_exhausted' });
  });

  it('é determinístico e desempata por nome', () => {
    const first = router.plan('search', [candidate({ provider: 'b' }), candidate({ provider: 'a' })], { now });
    const second = router.plan('search', [candidate({ provider: 'a' }), candidate({ provider: 'b' })], { now });
    expect(first.candidates.map(c => c.provider)).toEqual(['a', 'b']);
    expect(second.candidates).toEqual(first.candidates);
  });

  it('limita candidatos e expõe a melhor escolha', () => {
    const list = [candidate({ provider: 'x', remainingRatio: 0.3 }), candidate({ provider: 'y', remainingRatio: 0.8 })];
    expect(router.plan('search', list, { now, maxCandidates: 1 }).candidates).toHaveLength(1);
    expect(router.select('search', list, { now })).toBe('y');
    expect(router.select('map', list, { now })).toBeUndefined();
  });
});

describe('toRouterCandidates', () => {
  it('converte o inventário real em candidatos com capacidades do catálogo', () => {
    const [row] = toRouterCandidates([{
      name: 'tavily', status: 'available', eligible: true, healthy: true,
      quota: { remaining: 50, limit: 100, isExhausted: false, resetAt: '2026-02-01T00:00:00.000Z' },
    }]);
    expect(row!.capabilities).toEqual(['search', 'crawl', 'extract']);
    expect(row!.remainingRatio).toBe(0.5);
    expect(row!.renewsAt?.toISOString()).toBe('2026-02-01T00:00:00.000Z');
  });

  it('marca custo não confirmado e cota ilimitada', () => {
    const [row] = toRouterCandidates([{
      name: 'duckduckgo', status: 'cost_blocked', eligible: false,
      quota: { remaining: null, limit: null },
    }]);
    expect(row!.zeroCost).toBe(false);
    expect(row!.remainingRatio).toBeUndefined();
  });
});
