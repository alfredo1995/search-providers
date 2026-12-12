import { describe, expect, it } from 'vitest';
import { includeProviderCredentials, reconcileRecovery, type RecoverySnapshot } from '../../src/cloud/recovery';
import { ProviderCredentials } from '@/core/provider-credentials';

const until = Date.now() + 3600000;
const state = (key: string, value: unknown) => ({ key, value: JSON.stringify(value), expires_at: until });
const counter = (key: string, value: unknown) => ({ ...state(key, value), created_at: 1, updated_at: 1 });

describe('recuperação entre namespaces', () => {
  it('preserva a sessão e o novo acesso, recupera a chave antiga e soma cotas sem reiniciá-las', () => {
    const source: RecoverySnapshot = {
      state: [state('hub:settings', { consumers: [{ id: 'poker', tokenHash: 'old-hash', createdAt: '2026-12-01' }],
        providers: { langsearch: { dailyQuota: 20 } } }),
      state('hub:discovery:v1', { projects: [{ id: 'poker-project', consumerId: 'poker' }], sources: [], runs: [] })],
      counters: [counter('quota:langsearch:daily:2026-12-12', 7), counter('account:searches:2026-12-12', { total: 8, accounts: { poker: 8 } })],
    };
    const destination: RecoverySnapshot = {
      state: [state('hub:settings', { adminApiKey: 'destination-admin-key', consumers: [{ id: 'poker', tokenHash: 'new-hash',
        password: { salt: 'test-salt', hash: 'test-hash' }, createdAt: '2026-12-12' }] })],
      counters: [counter('quota:langsearch:daily:2026-12-12', 2), counter('account:searches:2026-12-12', { total: 2, accounts: { poker: 1, jobs: 1 } })],
    };
    includeProviderCredentials(source, { langsearch: {
      name: 'langsearch', enabled: true, priority: 1, maxRetries: 0, timeoutMs: 1000, apiKey: 'fixture-key',
    } });
    expect(() => reconcileRecovery(destination, source, [])).toThrow(/poker/);
    const recovered = reconcileRecovery(destination, source, ['poker']);
    expect(JSON.parse(recovered.state.find(row => row.key === 'hub:settings')!.value)).toMatchObject({
      adminApiKey: 'destination-admin-key',
      providers: { langsearch: { apiKey: 'fixture-key', dailyQuota: 20 } },
      consumers: [{ id: 'poker', tokenHash: 'new-hash', previousTokenHashes: ['old-hash'], password: { salt: 'test-salt' } }],
    });
    expect(recovered.counters.map(row => JSON.parse(row.value))).toEqual([9, { total: 10, accounts: { poker: 9, jobs: 1 } }]);
    expect(recovered.state.some(row => row.key === 'hub:discovery:v1')).toBe(true);
  });

  it('autentica a credencial cifrada com a identidade do consumidor e do provedor', () => {
    const store = new ProviderCredentials('random-test-secret-012345678901234567890');
    const value = store.encrypt('alpha', 'langsearch', 'valid-test-secret');
    expect(value).not.toContain('valid-test-secret');
    expect(store.decrypt('alpha', 'langsearch', value)).toBe('valid-test-secret');
    expect(() => store.decrypt('beta', 'langsearch', value)).toThrow();
    expect(() => store.decrypt('alpha', 'firecrawl', value)).toThrow();
  });
});
