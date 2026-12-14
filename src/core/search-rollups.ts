import type { SearchExecution } from './operations';

export interface SearchCounts {
  searches: number;
  successful: number;
  results: number;
  empty?: number;
  errors?: number;
  fallbacks?: number;
  latencySum?: number;
  latencyCount?: number;
}

interface Day {
  total: SearchCounts;
  consumers: Record<string, SearchCounts>;
  providers: Record<string, SearchCounts>;
}

export type SearchRollups = Record<string, Day>;
const formatter = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' });
export const reportingDay = (date: string | number) => formatter.format(new Date(date));
const empty = (): SearchCounts => ({ searches: 0, successful: 0, results: 0, empty: 0, errors: 0, fallbacks: 0, latencySum: 0, latencyCount: 0 });

function add(target: SearchCounts, counts: SearchCounts) {
  target.searches += counts.searches;
  target.successful += counts.successful;
  target.results += counts.results;
  target.empty = (target.empty ?? 0) + (counts.empty ?? 0);
  target.errors = (target.errors ?? 0) + (counts.errors ?? 0);
  target.fallbacks = (target.fallbacks ?? 0) + (counts.fallbacks ?? 0);
  target.latencySum = (target.latencySum ?? 0) + (counts.latencySum ?? 0);
  target.latencyCount = (target.latencyCount ?? 0) + (counts.latencyCount ?? 0);
}

function at(bucket: Record<string, SearchCounts>, key: string) {
  return Object.hasOwn(bucket, key) ? bucket[key]! : bucket[key] = empty();
}

export function recordSearch(rollups: SearchRollups, run: SearchExecution) {
  const key = reportingDay(run.timestamp);
  const day = rollups[key] ??= { total: empty(), consumers: {}, providers: {} };
  const counts: SearchCounts = { searches: 1, successful: Number(run.status === 'success'), results: run.results,
    empty: Number(run.status === 'empty'), errors: Number(run.status === 'error'), fallbacks: run.fallbacks ?? 0,
    latencySum: Number.isFinite(run.latencyMs) ? run.latencyMs : 0,
    latencyCount: Number.isFinite(run.latencyMs) ? 1 : 0 };
  add(day.total, counts);
  if (run.consumer) add(at(day.consumers, run.consumer), counts);
  if (run.provider && !run.fromCache) add(at(day.providers, run.provider), counts);
}

export function searchRollups(rollups: SearchRollups, consumer?: string, now = Date.now()) {
  const daily = Object.entries(rollups).sort(([a], [b]) => a.localeCompare(b)).map(([date, row]) => ({
    date, ...(consumer ? Object.hasOwn(row.consumers, consumer) ? row.consumers[consumer]! : empty() : row.total),
  })).filter(row => row.searches);
  const group = (week: boolean) => {
    const groups = new Map<string, SearchCounts>();
    for (const row of daily) {
      const date = new Date(row.date + 'T00:00:00Z');
      if (week) date.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7);
      const key = week ? date.toISOString().slice(0, 10) : row.date.slice(0, 7);
      const counts = groups.get(key) ?? empty();
      add(counts, row);
      groups.set(key, counts);
    }
    return [...groups].map(([date, counts]) => ({ date, ...counts }));
  };
  const today = rollups[reportingDay(now)];
  return { daily, weekly: group(true), monthly: group(false), todayByProvider: consumer ? undefined : today?.providers };
}
