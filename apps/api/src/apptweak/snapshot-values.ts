import { Prisma } from '@prisma/client';
import {
  normalizeText,
  type AppTweakBudgetSettings,
  type AppTweakRankValue,
} from '@asobeast/shared';
import { cacheKey, scopeKey, type Cell, type PaidCall } from './fetch-plan';
import {
  field,
  invalidResponse,
  list,
  providerDay,
  record,
  text,
} from './provider-shapes';

export interface SnapshotValue {
  cell: Cell;
  date: Date | null;
  value: Prisma.InputJsonValue | typeof Prisma.JsonNull;
  raw?: Prisma.InputJsonObject;
  empty: boolean;
}

export function snapshotsOf(call: PaidCall, result: unknown): SnapshotValue[] {
  return call.cells.map((cell) => {
    switch (cell.metric) {
      case 'volume':
      case 'difficulty':
        return keywordValue(
          cell,
          field(field(result, cell.keyword!), cell.metric),
        );
      case 'rank':
        return rankValue(
          cell,
          field(field(field(result, cell.storeAppId!), cell.keyword!), 'rank'),
        );
      case 'suggested_keywords':
        return suggestionsValue(
          cell,
          field(field(result, cell.storeAppId!), 'suggestions'),
        );
    }
  });
}

function keywordValue(cell: Cell, node: unknown): SnapshotValue {
  const data = record(node);
  const { value } = data;
  if (
    value !== null &&
    (typeof value !== 'number' ||
      !Number.isFinite(value) ||
      value < 0 ||
      value > 100)
  )
    invalidResponse();
  const date = providerDay(data.date);
  return {
    cell,
    date,
    value: value ?? Prisma.JsonNull,
    empty: value === null,
    raw: { value, date: date?.toISOString().slice(0, 10) ?? null },
  };
}

export function rankOf(node: unknown): AppTweakRankValue {
  const { value, fetch_performed: performed } = record(node);
  if (
    typeof performed !== 'boolean' ||
    (value !== null &&
      (typeof value !== 'number' ||
        !Number.isInteger(value) ||
        value < 1 ||
        value > 501))
  )
    invalidResponse();
  if (!performed) return { state: 'no_data', position: null };
  return value === null || value === 501
    ? { state: 'unranked', position: null }
    : { state: 'ranked', position: value };
}

function rankValue(cell: Cell, node: unknown): SnapshotValue {
  const value = rankOf(node);
  const data = record(node);
  const date = providerDay(data.date);
  return {
    cell,
    date,
    value,
    empty: value.state === 'no_data',
    raw: {
      value: typeof data.value === 'number' ? data.value : null,
      fetch_performed: data.fetch_performed === true,
      effective_value:
        typeof data.effective_value === 'number' &&
        Number.isFinite(data.effective_value)
          ? data.effective_value
          : null,
      date: date?.toISOString().slice(0, 10) ?? null,
    },
  };
}

function suggestionsValue(cell: Cell, node: unknown): SnapshotValue {
  const keywords = [
    ...new Set(
      list(node)
        .map((row) => normalizeText(text(field(row, 'keyword'))))
        .filter(Boolean),
    ),
  ];
  return {
    cell,
    date: null,
    value: keywords.map((keyword) => ({ keyword })),
    empty: keywords.length === 0,
  };
}

export function ttlOf(
  snapshot: SnapshotValue,
  settings: AppTweakBudgetSettings,
): number {
  if (snapshot.empty) return settings.emptyResultTtlSeconds;
  switch (snapshot.cell.metric) {
    case 'volume':
    case 'difficulty':
      return settings.keywordMetricsTtlSeconds;
    case 'rank':
      return settings.keywordRankingsTtlSeconds;
    case 'suggested_keywords':
      return settings.keywordSuggestionsTtlSeconds;
  }
}

export async function storeSnapshots(
  tx: Prisma.TransactionClient,
  snapshotValues: SnapshotValue[],
  input: {
    connectionId: string;
    workspaceId: string;
    call: PaidCall;
    settings: AppTweakBudgetSettings;
    now: Date;
  },
): Promise<string[]> {
  const { connectionId, workspaceId, call, settings, now } = input;
  if (!snapshotValues.length) return [];
  const apps = await tx.app.findMany({
    where: { id: { in: call.appIds } },
    select: { id: true },
  });
  const ids = new Set(apps.map(({ id }) => id));
  const snap = snapshotValues.filter(({ cell }) =>
    cell.appId ? ids.has(cell.appId) : ids.size > 0,
  );
  const rows = await tx.externalDataSnapshot.createManyAndReturn({
    data: snap.map((snapshot) => ({
      workspaceId,
      connectionId,
      appId: snapshot.cell.appId,
      ...snapshot.cell.market,
      keyword: snapshot.cell.keyword,
      metric: snapshot.cell.metric,
      endpoint: call.query.endpoint,
      cacheKey: cacheKey(snapshot.cell),
      scopeKey: scopeKey(snapshot.cell, snapshot.date),
      value: snapshot.value,
      raw: snapshot.raw,
      dataDate: snapshot.date,
      fetchedAt: now,
      expiresAt: new Date(+now + ttlOf(snapshot, settings) * 1_000),
    })),
    select: { id: true },
  });
  return rows.map(({ id }) => id);
}
