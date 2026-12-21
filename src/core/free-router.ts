import type { ProviderCapability } from '@/providers/capabilities';
import { providerCapabilityProfile } from '@/providers/capabilities';

/** Estratégia suportada pelo gateway. O custo marginal é sempre zero. */
export type RouterStrategy = 'free-only';

export interface RouterCandidate {
  provider: string;
  capabilities: readonly ProviderCapability[];
  /** `false` quando a cobrança do provedor não está confirmadamente bloqueada. */
  zeroCost: boolean;
  /** Provedor habilitado, configurado e liberado pela política de custo zero. */
  eligible: boolean;
  quotaExhausted: boolean;
  /** Estado de saúde usado como sinal de qualidade (não elimina o candidato). */
  healthy: boolean;
  /** Cota restante normalizada 0..1; `undefined` quando ilimitada ou desconhecida. */
  remainingRatio?: number;
  /** Fração de sucesso observada 0..1 (opcional). */
  successRate?: number;
  /** Latência média observada em milissegundos (opcional). */
  latencyMs?: number;
  /** Instante de renovação da franquia; ao ser atingido a cota volta ao máximo. */
  renewsAt?: Date;
}

export type RouterRejectionReason =
  | 'not_permitted'
  | 'unsupported_operation'
  | 'cost_not_zero'
  | 'unavailable'
  | 'quota_exhausted';

export interface RouterPlanOptions {
  /** Provedores autorizados ao cliente; vazio/omitido libera todo o pool. */
  allowedProviders?: readonly string[];
  /** Instante de referência para cálculo de renovação. */
  now?: Date;
  /** Limite de candidatos retornados no plano. */
  maxCandidates?: number;
}

export interface RouterDecision {
  operation: ProviderCapability;
  strategy: RouterStrategy;
  cost: 0;
  /** Candidatos elegíveis ordenados do melhor para o pior. */
  candidates: Array<{ provider: string; score: number }>;
  rejected: Array<{ provider: string; reason: RouterRejectionReason }>;
}

export interface RouterWeights {
  quota: number;
  success: number;
  renewal: number;
  latency: number;
  health: number;
}

export const defaultRouterWeights: RouterWeights = { quota: 0.4, success: 0.2, renewal: 0.15, latency: 0.15, health: 0.1 };
const renewalWindowMs = 30 * 24 * 60 * 60 * 1000;
const latencyCeilingMs = 8000;

const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));

/**
 * Motor de seleção de provedores do gateway gratuito.
 *
 * Aplica a política obrigatória `free-only`: candidatos com custo não confirmado
 * como zero ou sem operação compatível são descartados. A ordenação considera
 * cota disponível, renovação, qualidade, latência e saúde. A execução e a reserva
 * atômica de cota continuam a cargo do motor de busca e do gerenciador de cotas.
 */
export class FreeQuotaRouter {
  constructor(private readonly weights: RouterWeights = defaultRouterWeights) {}

  /** Efetiva a cota considerando a renovação: cota vencida volta ao máximo. */
  private effectiveRatio(candidate: RouterCandidate, now: Date): number {
    if (candidate.renewsAt && candidate.renewsAt.getTime() <= now.getTime()) return 1;
    return clamp(candidate.remainingRatio ?? 1);
  }

  private score(candidate: RouterCandidate, now: Date): number {
    const quota = this.effectiveRatio(candidate, now);
    const success = clamp(candidate.successRate ?? 0.5);
    const renewal = candidate.renewsAt
      ? clamp(1 - (candidate.renewsAt.getTime() - now.getTime()) / renewalWindowMs)
      : 0.3;
    const latency = candidate.latencyMs != null ? clamp(1 - candidate.latencyMs / latencyCeilingMs) : 0.5;
    const health = candidate.healthy ? 1 : 0.4;
    const { quota: wq, success: ws, renewal: wr, latency: wl, health: wh } = this.weights;
    return Math.round((quota * wq + success * ws + renewal * wr + latency * wl + health * wh) * 100);
  }

  private rejection(candidate: RouterCandidate, operation: ProviderCapability, allowed?: Set<string>): RouterRejectionReason | undefined {
    if (allowed && !allowed.has(candidate.provider)) return 'not_permitted';
    if (!candidate.capabilities.includes(operation)) return 'unsupported_operation';
    if (!candidate.zeroCost) return 'cost_not_zero';
    if (!candidate.eligible) return 'unavailable';
    if (candidate.quotaExhausted) return 'quota_exhausted';
    return undefined;
  }

  /** Efetiva a renovação: candidato com franquia vencida volta ao estado renovado. */
  private renewed(candidate: RouterCandidate, now: Date): RouterCandidate {
    return candidate.renewsAt && candidate.renewsAt.getTime() <= now.getTime()
      ? { ...candidate, quotaExhausted: false }
      : candidate;
  }

  plan(operation: ProviderCapability, candidates: readonly RouterCandidate[], options: RouterPlanOptions = {}): RouterDecision {
    const now = options.now ?? new Date();
    const allowed = options.allowedProviders ? new Set(options.allowedProviders) : undefined;
    const scored: Array<{ provider: string; score: number }> = [];
    const rejected: Array<{ provider: string; reason: RouterRejectionReason }> = [];

    for (const raw of candidates) {
      const candidate = this.renewed(raw, now);
      const reason = this.rejection(candidate, operation, allowed);
      if (reason) { rejected.push({ provider: candidate.provider, reason }); continue; }
      scored.push({ provider: candidate.provider, score: this.score(candidate, now) });
    }

    scored.sort((a, b) => b.score - a.score || a.provider.localeCompare(b.provider));
    return {
      operation,
      strategy: 'free-only',
      cost: 0,
      candidates: options.maxCandidates ? scored.slice(0, options.maxCandidates) : scored,
      rejected,
    };
  }

  /** Provedor preferencial para a operação, ou `undefined` se nenhum for elegível. */
  select(operation: ProviderCapability, candidates: readonly RouterCandidate[], options: RouterPlanOptions = {}): string | undefined {
    return this.plan(operation, candidates, { ...options, maxCandidates: 1 }).candidates[0]?.provider;
  }
}

export interface ProviderInventoryRow {
  name: string;
  status: string;
  eligible: boolean;
  healthy?: boolean;
  circuitBreaker?: string;
  quota?: { remaining?: number | null; limit?: number | null; isExhausted?: boolean; resetAt?: string | Date };
}

/** Converte o inventário real do Hub em candidatos do roteador. */
export function toRouterCandidates(rows: readonly ProviderInventoryRow[]): RouterCandidate[] {
  return rows.map(row => {
    const remaining = row.quota?.remaining;
    const limit = row.quota?.limit;
    const finite = typeof limit === 'number' && Number.isFinite(limit) && limit > 0;
    const resetAt = row.quota?.resetAt;
    return {
      provider: row.name,
      capabilities: providerCapabilityProfile(row.name).capabilities,
      zeroCost: row.status !== 'cost_blocked',
      eligible: row.eligible,
      quotaExhausted: Boolean(row.quota?.isExhausted),
      healthy: row.healthy ?? row.status === 'available',
      remainingRatio: finite && typeof remaining === 'number' ? clamp(remaining / limit) : undefined,
      renewsAt: resetAt ? new Date(resetAt) : undefined,
    } satisfies RouterCandidate;
  });
}
