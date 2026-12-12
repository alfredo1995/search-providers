import type { AppConfig } from '@/types';
import { SEARCH_HISTORY_KEY, SETTINGS_KEY, STATE_TTL, type ManagedSettings, type SearchExecution } from '@/core/operations';
import { recordSearch, type SearchRollups } from '@/core/search-rollups';
import type { DiscoveryState } from '@/discovery/engine';

export interface ManagedRow { key: string; value: string; expires_at: number }
export interface CounterRow extends ManagedRow { created_at: number; updated_at: number }
export interface RecoverySnapshot { state: ManagedRow[]; counters: CounterRow[] }
const journalKey = 'hub:search-journal:v2';
const discoveryKey = 'hub:discovery:v1';
type Journal = { history: SearchExecution[]; rollups: SearchRollups };
type AccountCounter = { total: number; accounts: Record<string, number> };

function union<T>(legacy: T[], current: T[], identity: (entry: T) => string): T[] {
  return [...new Map([...legacy, ...current].map(row => [identity(row), row])).values()];
}

export function includeProviderCredentials(snapshot: RecoverySnapshot, providers: AppConfig['providers']) {
  const row = snapshot.state.find(row => row.key === SETTINGS_KEY);
  if (!row) throw new Error('Configuração de origem ausente');
  const settings = JSON.parse(row.value) as ManagedSettings;
  settings.providers = { ...settings.providers };
  for (const [name, { apiKey, actorId }] of Object.entries(providers)) {
    if (apiKey || actorId) settings.providers[name] = { apiKey, actorId, ...settings.providers[name] };
  }
  row.value = JSON.stringify(settings);
}

export function reconcileRecovery(current: RecoverySnapshot, legacy: RecoverySnapshot, matchedAccounts: string[]) {
  const currentState = new Map(current.state.map(row => [row.key, row]));
  const legacyState = new Map(legacy.state.map(row => [row.key, row]));
  const state = new Map(legacyState);
  const read = <T>(rows: Map<string, ManagedRow>, key: string) => {
    const row = rows.get(key);
    return row ? JSON.parse(row.value) as T : undefined;
  };
  const put = (key: string, value: unknown) => state.set(key, {
    key, value: JSON.stringify(value), expires_at: Date.now() + STATE_TTL * 1000,
  });
  for (const [key, row] of currentState) state.set(key, row);
  const before = read<ManagedSettings>(legacyState, SETTINGS_KEY);
  const after = read<ManagedSettings>(currentState, SETTINGS_KEY);
  if (!before || !after) throw new Error('Configuração das duas bases é obrigatória');
  const consumers = new Map((before.consumers ?? []).map(row => [row.id, row]));
  for (const row of after.consumers ?? []) {
    const old = consumers.get(row.id);
    if (!old) { consumers.set(row.id, row); continue; }
    if (!matchedAccounts.includes(row.id)) throw new Error('Consumidor em ambas as bases requer confirmação: ' + row.id);
    const hashes = new Set([old.tokenHash, ...old.previousTokenHashes ?? [], ...row.previousTokenHashes ?? []]);
    const tokenHash = row.tokenHash ?? old.tokenHash;
    hashes.delete(tokenHash);
    hashes.delete(undefined);
    const limits = [row.dailySearchLimit, old.dailySearchLimit].filter((limit): limit is number => limit !== undefined);
    consumers.set(row.id, {
      ...old, ...row, createdAt: [old.createdAt, row.createdAt].sort()[0]!,
      password: row.password ?? old.password, tokenHash, previousTokenHashes: [...hashes] as string[],
      paused: old.paused || row.paused, removedAt: old.removedAt ?? row.removedAt,
      dailySearchLimit: limits.length ? Math.min(...limits) : undefined,
    });
  }
  const providers = { ...before.providers };
  for (const [name, overrides] of Object.entries(after.providers ?? {})) {
    const saved = providers[name];
    providers[name] = { ...saved, ...overrides, apiKey: saved?.apiKey ?? overrides.apiKey, actorId: saved?.actorId ?? overrides.actorId };
  }
  put(SETTINGS_KEY, {
    ...before, ...after, consumers: [...consumers.values()], providers,
    allowedOrigins: [...new Set([...before.allowedOrigins ?? [], ...after.allowedOrigins ?? []])],
  });

  const journal = (rows: Map<string, ManagedRow>): Journal => {
    const saved = read<Journal>(rows, journalKey);
    if (saved) return saved;
    const history = read<SearchExecution[]>(rows, SEARCH_HISTORY_KEY) ?? [];
    const rollups: SearchRollups = {};
    for (const run of history) recordSearch(rollups, run);
    return { history, rollups };
  };
  const oldJournal = journal(legacyState);
  const newJournal = journal(currentState);
  const oldIds = new Set(oldJournal.history.map(row => row.id));
  const history = union(oldJournal.history, newJournal.history, row => row.id).sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  const rollups = oldJournal.rollups;
  // The destination's journal starts at the deployment boundary. Reject a truncated destination journal
  // rather than undercount usage that cannot be reconstructed from its retained search records.
  if (Object.values(newJournal.rollups).reduce((sum, row) => sum + row.total.searches, 0) !== newJournal.history.length) {
    throw new Error('O histórico da base de destino está incompleto');
  }
  for (const run of newJournal.history) if (!oldIds.has(run.id)) recordSearch(rollups, run);
  put(journalKey, { history, rollups });

  const oldDiscovery = read<DiscoveryState>(legacyState, discoveryKey);
  const newDiscovery = read<DiscoveryState>(currentState, discoveryKey);
  if (oldDiscovery && newDiscovery) {
    for (const row of newDiscovery.projects) {
      const previous = oldDiscovery.projects.find(item => item.id === row.id);
      if (previous && previous.consumerId !== row.consumerId) throw new Error('Projeto de descoberta com titularidade divergente');
    }
    put(discoveryKey, {
      projects: union(oldDiscovery.projects, newDiscovery.projects, row => row.id),
      sources: union(oldDiscovery.sources, newDiscovery.sources, row => JSON.stringify([row.project, row.url])),
      runs: union(oldDiscovery.runs, newDiscovery.runs, row => row.id).sort((a, b) => a.started.localeCompare(b.started)),
      feedback: union(oldDiscovery.feedback ?? [], newDiscovery.feedback ?? [], row => JSON.stringify([row.searchId, row.url])),
    });
  }
  for (const [key, row] of legacyState) {
    if (key.startsWith('hub:observation:') || key.startsWith('hub:account:')) {
      const name = key.split(':').at(-1)!;
      if (before.providers?.[name]?.apiKey !== after.providers?.[name]?.apiKey) state.set(key, row);
    }
  }

  const counters = new Map(legacy.counters.map(row => [row.key, row]));
  for (const row of current.counters) {
    const old = counters.get(row.key);
    if (!old) { counters.set(row.key, row); continue; }
    let value = row.value;
    if (row.key.startsWith('quota:')) value = String(Number(old.value) + Number(row.value));
    if (row.key.startsWith('account:searches:')) {
      const legacyUsage = JSON.parse(old.value) as AccountCounter;
      const currentUsage = JSON.parse(row.value) as AccountCounter;
      const accounts = Object.fromEntries([...new Set([...Object.keys(legacyUsage.accounts), ...Object.keys(currentUsage.accounts)])]
        .map(id => [id, (Object.hasOwn(legacyUsage.accounts, id) ? legacyUsage.accounts[id]! : 0)
          + (Object.hasOwn(currentUsage.accounts, id) ? currentUsage.accounts[id]! : 0)]));
      value = JSON.stringify({ total: legacyUsage.total + currentUsage.total, accounts });
    }
    counters.set(row.key, { ...row, value, expires_at: Math.max(row.expires_at, old.expires_at) });
  }
  return { state: [...state.values()], counters: [...counters.values()], searches: history.length, consumers: consumers.size };
}
