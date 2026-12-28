import {
  APPTWEAK_DEFAULT_FETCH_MODE,
  APPTWEAK_DEFAULT_METRICS,
  type AppTweakEstimateCounts,
  type AppTweakEstimateLine,
  type AppTweakFetchMode,
  type AppTweakMarket,
  type AppTweakMetric,
} from '@asobeast/shared';
import type { PaidQuery } from './apptweak.client';
import { PAID_PRICES, price, type PaidEndpoint } from './pricing';

export interface Cell {
  market: AppTweakMarket;
  metric: AppTweakMetric;
  appId: string | null;
  storeAppId: string | null;
  keyword: string | null;
}

export interface Candidate extends Cell {
  appIds: string[];
  native: boolean;
}

export interface PaidCall {
  query: PaidQuery;
  cells: Cell[];
  appIds: string[];
  credits: number;
}

export interface CacheHit {
  endpoint: PaidEndpoint;
  appIds: string[];
  snapshotIds: string[];
}

export interface FetchPlan {
  mode: AppTweakFetchMode;
  forceRefresh: boolean;
  lines: AppTweakEstimateLine[];
  calls: PaidCall[];
  hits: CacheHit[];
  credits: number;
  forceExtra: number;
}

export function endpointOf(metric: AppTweakMetric): PaidEndpoint {
  switch (metric) {
    case 'volume':
    case 'difficulty':
      return 'keyword_metrics';
    case 'rank':
      return 'keyword_rankings';
    case 'suggested_keywords':
      return 'keyword_suggestions';
  }
}

export const marketKey = ({
  store,
  country,
  language,
  device,
}: AppTweakMarket) => JSON.stringify([store, country, language, device]);

export const scopeKey = (cell: Cell, date: Date | null) =>
  JSON.stringify([
    marketKey(cell.market),
    cell.metric,
    cell.appId,
    cell.keyword,
    cell.metric === 'rank' ? (date?.toISOString().slice(0, 10) ?? null) : null,
  ]);

export const cacheKey = (cell: Cell) =>
  JSON.stringify([endpointOf(cell.metric), 'current', scopeKey(cell, null)]);

export function planOf(
  candidates: Candidate[],
  cached: ReadonlyMap<string, string>,
  mode = APPTWEAK_DEFAULT_FETCH_MODE as AppTweakFetchMode,
  forceRefresh = false,
): FetchPlan {
  const groups = partition(candidates, (cell) =>
    JSON.stringify([marketKey(cell.market), endpointOf(cell.metric)]),
  );
  const plan: FetchPlan = {
    mode,
    forceRefresh,
    lines: [],
    calls: [],
    hits: [],
    credits: 0,
    forceExtra: 0,
  };
  for (const cells of groups.values()) {
    const first = cells[0]!;
    const endpoint = endpointOf(first.metric);
    const line: AppTweakEstimateLine = {
      ...emptyCounts(),
      market: first.market,
      endpoint,
      metrics: sorted(cells.map(({ metric }) => metric)),
      estimatedCredits: '0',
    };
    const uniqueCells = new Map<string, Candidate>();
    for (const cell of cells) {
      const key = cacheKey(cell);
      const seen = uniqueCells.get(key);
      uniqueCells.set(
        key,
        seen
          ? {
              ...cell,
              native: seen.native || cell.native,
              appIds: sorted([...seen.appIds, ...cell.appIds]),
            }
          : cell,
      );
    }
    const objects = partition(
      [...uniqueCells]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([, cell]) => cell),
      (cell) => JSON.stringify([cell.appId, cell.keyword]),
    );
    const pending: Candidate[] = [];
    const cacheFirst: Candidate[] = [];
    for (const object of objects.values()) {
      line.selectedObjectCount++;
      const eligible = object.filter(
        (cell) => mode !== 'missing_only' || !cell.native,
      );
      const misses = eligible.filter((cell) => !cached.has(cacheKey(cell)));
      cacheFirst.push(...misses);
      const upstream = forceRefresh ? eligible : misses;
      pending.push(...upstream);
      const hits = forceRefresh
        ? []
        : eligible.filter((cell) => cached.has(cacheKey(cell)));
      if (hits.length)
        plan.hits.push({
          endpoint,
          appIds: sorted(hits.flatMap(({ appIds }) => appIds)),
          snapshotIds: sorted(hits.map((cell) => cached.get(cacheKey(cell))!)),
        });
      if (eligible.length === 0) line.skippedNativeObjectCount++;
      else if (upstream.length > 0) line.upstreamObjectCount++;
      else line.cacheHitObjectCount++;
    }
    const calls = batch(endpoint, pending);
    const credits = sumPrices(calls);
    line.upstreamRequestCount = calls.length;
    line.estimatedCredits = `${credits}`;
    plan.credits += credits;
    if (forceRefresh)
      plan.forceExtra += credits - sumPrices(batch(endpoint, cacheFirst));
    plan.calls.push(...calls);
    plan.lines.push(line);
  }
  plan.lines.sort((a, b) =>
    `${marketKey(a.market)}:${a.endpoint}`.localeCompare(
      `${marketKey(b.market)}:${b.endpoint}`,
    ),
  );
  plan.calls.sort((a, b) =>
    JSON.stringify(a.query).localeCompare(JSON.stringify(b.query)),
  );
  plan.hits.sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
  return plan;
}

function batch(endpoint: PaidEndpoint, pending: Candidate[]): PaidCall[] {
  if (endpoint === 'keyword_metrics') {
    const byMetric = [...partition(pending, ({ metric }) => metric).values()];
    const requests = byMetric.flatMap((cells) =>
      chunks(cells, PAID_PRICES[endpoint].maxKeywords),
    );
    const sameKeywords = partition(requests, (cells) =>
      JSON.stringify(sorted(cells.map(({ keyword }) => keyword!))),
    );
    return [...sameKeywords.values()].map((group) =>
      callOf(endpoint, group.flat()),
    );
  }
  const apps = partition(pending, (cell) => cell.storeAppId!);
  if (endpoint === 'keyword_suggestions') {
    return chunks([...apps.values()], PAID_PRICES[endpoint].maxApps).map(
      (slice) => callOf(endpoint, slice.flat()),
    );
  }
  const keywords = [...apps.values()].flatMap((app) =>
    chunks(
      [...partition(app, (cell) => cell.keyword!).values()],
      PAID_PRICES[endpoint].maxKeywords,
    ).map((slice) => slice.flat()),
  );
  const rectangles = partition(keywords, (cells) =>
    sorted(cells.map(({ keyword }) => keyword!)).join(','),
  );
  return [...rectangles.values()].flatMap((matches) =>
    chunks(matches, PAID_PRICES[endpoint].maxApps).map((slice) =>
      callOf(endpoint, slice.flat()),
    ),
  );
}

function callOf(endpoint: PaidEndpoint, candidates: Candidate[]): PaidCall {
  const market = candidates[0]!.market;
  const apps = sorted(
    candidates.flatMap(({ storeAppId }) => (storeAppId ? [storeAppId] : [])),
  );
  const keywords = sorted(
    candidates.flatMap(({ keyword }) => (keyword ? [keyword] : [])),
  );
  const metrics = sorted(candidates.map(({ metric }) => metric));
  return {
    query: { endpoint, market, apps, keywords, metrics },
    cells: candidates.map(({ market, metric, appId, storeAppId, keyword }) => ({
      market,
      metric,
      appId,
      storeAppId,
      keyword,
    })),
    appIds: sorted(candidates.flatMap(({ appIds }) => appIds)),
    credits: price(endpoint, metrics.length, apps.length),
  };
}

export function sorted<T extends string>(values: T[]): T[] {
  return [...new Set(values)].sort();
}

function partition<T>(
  items: T[],
  keyOf: (item: T) => string,
): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  return groups;
}

export function chunks<T>(items: T[], size: number): T[][] {
  const groups: T[][] = [];
  for (let i = 0; i < items.length; i += size)
    groups.push(items.slice(i, i + size));
  return groups;
}

function sumPrices(calls: PaidCall[]): number {
  return calls.reduce((total, call) => total + call.credits, 0);
}

export function countsOf(plan: FetchPlan): AppTweakEstimateCounts {
  const totals = emptyCounts();
  for (const line of plan.lines)
    for (const key of Object.keys(totals) as (keyof AppTweakEstimateCounts)[])
      totals[key] += line[key];
  return totals;
}

function emptyCounts(): AppTweakEstimateCounts {
  return {
    selectedObjectCount: 0,
    skippedNativeObjectCount: 0,
    cacheHitObjectCount: 0,
    upstreamObjectCount: 0,
    upstreamRequestCount: 0,
  };
}

export const selectedMetrics = (metrics?: AppTweakMetric[]): AppTweakMetric[] =>
  sorted(metrics ?? [...APPTWEAK_DEFAULT_METRICS]);
