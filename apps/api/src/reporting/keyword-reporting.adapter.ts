import { positionWeight, type ReportConfig } from '@asobeast/shared';
import type { Prisma } from '@prisma/client';
import { toDateKey } from '../analytics/analytics.support';
import {
  dimensionsOf,
  MAX_FACTS,
  type Fact,
  type FactBatch,
  type Period,
  type ReportingApp,
} from './reporting-series';

function countTop(position: number | null, limit: number) {
  return position !== null && position <= limit ? 1 : 0;
}

function rankDimensions(
  app: ReportingApp,
  row: { date: Date; country: string; keyword: string },
) {
  return { ...dimensionsOf(row.date, app, row.country), keyword: row.keyword };
}

function visibilityValue(position: number | null) {
  return { numerator: positionWeight(position), denominator: 1 };
}

export async function readTrackedRanks(
  db: Prisma.TransactionClient,
  apps: ReportingApp[],
  period: Period,
  config: ReportConfig,
  country?: string,
): Promise<FactBatch> {
  const byId = new Map(apps.map((app) => [app.id, app]));
  const links = await db.trackedKeyword.findMany({
    where: {
      appId: { in: [...byId.keys()] },
      active: true,
      keyword: { country },
    },
    select: {
      appId: true,
      keywordId: true,
      keyword: { select: { country: true, text: true } },
    },
  });
  if (!links.length) return { facts: [], truncated: false };
  const linksByKeyword = new Map(
    links.map((link) => [`${link.appId}:${link.keywordId}`, link.keyword]),
  );
  const compare = config.metrics.includes('competitorTop10');
  const allIds = [
    ...new Set(
      apps.flatMap((app) => [app.id, ...(compare ? app.competitors : [])]),
    ),
  ];
  const rows = await db.keywordRanking.findMany({
    where: {
      appId: { in: allIds },
      keywordId: { in: [...new Set(links.map((row) => row.keywordId))] },
      date: { gte: period.from, lte: period.to },
    },
    select: { appId: true, keywordId: true, date: true, position: true },
    orderBy: [{ date: 'desc' }, { appId: 'asc' }, { keywordId: 'asc' }],
    take: MAX_FACTS + 1,
  });
  const positions = new Map(
    rows
      .slice(0, MAX_FACTS)
      .map((row) => [
        `${row.appId}:${row.keywordId}:${toDateKey(row.date)}`,
        row.position,
      ]),
  );
  const seen = new Set<string>();
  const facts: Fact[] = [];
  for (const row of rows.slice(0, MAX_FACTS)) {
    const app = byId.get(row.appId);
    const key = `${row.appId}:${row.keywordId}`;
    const link = linksByKeyword.get(key);
    if (!app || !link || (!config.dimensions.includes('date') && seen.has(key)))
      continue;
    seen.add(key);
    const positionsOfPeers = app.competitors
      .map((id) =>
        positions.get(`${id}:${row.keywordId}:${toDateKey(row.date)}`),
      )
      .filter((value) => value !== undefined);
    facts.push({
      dimensions: rankDimensions(app, {
        date: row.date,
        country: link.country,
        keyword: link.text,
      }),
      values: {
        top3: countTop(row.position, 3),
        top10: countTop(row.position, 10),
        visibility: visibilityValue(row.position),
        competitorTop10: positionsOfPeers.length
          ? Number(positionsOfPeers.some((position) => countTop(position, 10)))
          : undefined,
      },
    });
  }
  return { facts, truncated: rows.length > MAX_FACTS };
}

export function storedRank(value: Prisma.JsonValue): number | null | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return;
  if (value.state === 'unranked') return null;
  if (
    value.state === 'ranked' &&
    typeof value.position === 'number' &&
    Number.isInteger(value.position) &&
    value.position >= 1
  )
    return value.position;
}

export async function readAppTweakRanks(
  db: Prisma.TransactionClient,
  apps: ReportingApp[],
  period: Period,
  config: ReportConfig,
  country?: string,
): Promise<FactBatch> {
  const byId = new Map(apps.map((app) => [app.id, app]));
  const rows = await db.externalDataSnapshot.findMany({
    where: {
      appId: { in: [...byId.keys()] },
      metric: 'rank',
      source: 'apptweak',
      country,
      keyword: { not: null },
      dataDate: { gte: period.from, lte: period.to },
    },
    select: {
      id: true,
      appId: true,
      keyword: true,
      country: true,
      dataDate: true,
      value: true,
    },
    orderBy: [{ dataDate: 'desc' }, { fetchedAt: 'desc' }, { id: 'desc' }],
    take: MAX_FACTS + 1,
  });
  const seen = new Set<string>();
  const facts: Fact[] = [];
  for (const row of rows.slice(0, MAX_FACTS)) {
    const app = row.appId && byId.get(row.appId);
    if (!app || !row.dataDate || !row.keyword) continue;
    const key = JSON.stringify([
      row.appId,
      row.country,
      row.keyword,
      config.dimensions.includes('date') ? toDateKey(row.dataDate) : null,
    ]);
    if (seen.has(key)) continue;
    const position = storedRank(row.value);
    if (position === undefined) continue;
    seen.add(key);
    facts.push({
      dimensions: rankDimensions(app, {
        date: row.dataDate,
        country: row.country,
        keyword: row.keyword,
      }),
      values: {
        apptweakTop10: countTop(position, 10),
        apptweakVisibility: visibilityValue(position),
      },
    });
  }
  return { facts, truncated: rows.length > MAX_FACTS };
}
