import type {
  ReportConfig,
  ReportDimension,
  ReportMetric,
  ReportingRow,
  ReportingValues,
  Store,
} from '@asobeast/shared';
import type { Prisma } from '@prisma/client';
import { toDateKey } from '../analytics/analytics.support';

export const MAX_FACTS = 60_000;
export const MAX_ROWS = 500;

export type ReportingApp = {
  id: string;
  name: string;
  store: Store;
  country: string;
  competitors: string[];
};
export type Period = { from: Date; to: Date };
export type Dimensions = Partial<Record<ReportDimension, string>>;
export type Measurement = number | { numerator: number; denominator: number };
export interface Fact {
  dimensions: Dimensions;
  values: Partial<Record<ReportMetric, Measurement>>;
}
export interface FactBatch {
  facts: Fact[];
  truncated: boolean;
}

export function factBatch<T>(
  rows: T[],
  map: (row: T) => Fact | Fact[] | undefined,
): FactBatch {
  return {
    facts: rows.slice(0, MAX_FACTS).flatMap((row) => map(row) ?? []),
    truncated: rows.length > MAX_FACTS,
  };
}

export function dimensionsOf(
  date: Date,
  app: ReportingApp,
  country?: string | null,
): Dimensions {
  return {
    date: toDateKey(date),
    app: app.name,
    store: app.store,
    country: country ?? 'unknown',
  };
}

const ALWAYS_AVERAGE = new Set<ReportMetric>(['rating', 'localizations']);

interface Cell {
  sum: number;
  count: number;
  denominator: number;
  ratio: boolean;
}

type Rollup = Map<ReportMetric, Cell>;

function accumulate(rollup: Rollup, { values }: Fact, metrics: ReportMetric[]) {
  for (const metric of metrics) {
    const value = values[metric];
    if (value === undefined) continue;
    const cell = rollup.get(metric) ?? {
      sum: 0,
      count: 0,
      denominator: 0,
      ratio: false,
    };
    cell.count++;
    if (typeof value === 'number') {
      cell.sum += value;
    } else {
      cell.sum += value.numerator;
      cell.denominator += value.denominator;
      cell.ratio = true;
    }
    rollup.set(metric, cell);
  }
}

function valuesOf(rollup: Rollup, config: ReportConfig): ReportingValues {
  return Object.fromEntries(
    config.metrics.map((metric) => {
      const cell = rollup.get(metric);
      if (!cell) return [metric, null];
      const value = cell.ratio
        ? cell.denominator > 0
          ? cell.sum / cell.denominator
          : null
        : config.aggregation === 'avg' || ALWAYS_AVERAGE.has(metric)
          ? cell.sum / cell.count
          : cell.sum;
      return [metric, value];
    }),
  );
}

export function rollupFacts(batch: FactBatch, config: ReportConfig) {
  const overall: Rollup = new Map();
  const groups = new Map<string, { dimensions: Dimensions; rollup: Rollup }>();
  for (const fact of batch.facts) {
    if (!config.metrics.some((metric) => fact.values[metric] !== undefined))
      continue;
    accumulate(overall, fact, config.metrics);
    if (!config.dimensions.length) continue;
    const dimensions = Object.fromEntries(
      config.dimensions.map((key) => [key, fact.dimensions[key] ?? 'unknown']),
    );
    const key = JSON.stringify(dimensions);
    const group = groups.get(key) ?? { dimensions, rollup: new Map() };
    accumulate(group.rollup, fact, config.metrics);
    groups.set(key, group);
  }
  const totals = valuesOf(overall, config);
  const byDate = config.dimensions[0] === 'date';
  const rows: ReportingRow[] = [...groups.entries()]
    .sort(([a, left], [b, right]) =>
      byDate
        ? a.localeCompare(b)
        : (right.rollup.get(config.metrics[0])?.sum ?? 0) -
            (left.rollup.get(config.metrics[0])?.sum ?? 0) ||
          a.localeCompare(b),
    )
    .slice(0, MAX_ROWS)
    .map(([, group]) => ({
      dimensions: group.dimensions,
      values: valuesOf(group.rollup, config),
    }));
  if (!config.dimensions.length && overall.size)
    rows.push({ dimensions: {}, values: totals });
  return { totals, rows, truncated: batch.truncated || groups.size > MAX_ROWS };
}

export async function reportingApps(
  db: Pick<Prisma.TransactionClient, 'app'>,
  appId?: string,
  store?: Store,
): Promise<ReportingApp[]> {
  const rows = await db.app.findMany({
    where: { id: appId, store, isCompetitor: appId ? undefined : false },
    orderBy: [{ name: 'asc' }, { id: 'asc' }],
    select: {
      id: true,
      name: true,
      store: true,
      country: true,
      storeAppId: true,
      competitors: { select: { id: true } },
    },
  });
  const names = new Map<string, number>();
  for (const row of rows) {
    const name = row.name ?? row.storeAppId;
    names.set(name, (names.get(name) ?? 0) + 1);
  }
  return rows.map(
    ({ id, name, store: appStore, country, storeAppId, competitors }) => ({
      id,
      name:
        (names.get(name ?? storeAppId) ?? 0) > 1
          ? `${name ?? storeAppId} (${storeAppId})`
          : (name ?? storeAppId),
      store: appStore,
      country,
      competitors: competitors.map((row) => row.id),
    }),
  );
}
