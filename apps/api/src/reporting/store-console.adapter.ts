import type { Prisma } from '@prisma/client';
import {
  completeThrough,
  PLAY_ALL_MARKETS,
} from '../store-connect/store-funnel';
import {
  dimensionsOf,
  factBatch,
  MAX_FACTS,
  type FactBatch,
  type Period,
  type ReportingApp,
} from './reporting-series';

const ORGANIC = new Set(['organic']);
const PAID = new Set(['paid', 'ads']);

export function consoleMeasurements(
  row: {
    pageType: string;
    pageViews: number;
    gets: number;
    impressions: number;
    sourceType: string;
  },
  play: boolean,
) {
  const pageViews = row.pageType === 'productPage' ? row.pageViews : 0;
  return {
    impressions: play ? pageViews : row.impressions,
    pageViews,
    downloads: row.gets,
    conversion: { numerator: row.gets, denominator: pageViews },
    organic:
      ORGANIC.has(row.sourceType) ||
      (play && ['search', 'browse'].includes(row.sourceType))
        ? row.gets
        : undefined,
    paid: PAID.has(row.sourceType) ? row.gets : undefined,
  };
}

export async function readStoreConsole(
  db: Prisma.TransactionClient,
  apps: ReportingApp[],
  period: Period,
  country: string | undefined,
  byCountry: boolean,
  now: Date,
): Promise<FactBatch> {
  const byId = new Map(apps.map((app) => [app.id, app]));
  const ios = apps
    .filter((app) => app.store === 'APP_STORE')
    .map((app) => app.id);
  const play = apps
    .filter((app) => app.store === 'GOOGLE_PLAY')
    .map((app) => app.id);
  const completed = new Date(`${completeThrough(now)}T00:00:00.000Z`);
  const rows = await db.storeFunnelDay.findMany({
    where: {
      date: {
        gte: period.from,
        lte: period.to < completed ? period.to : completed,
      },
      country,
      OR: [
        { appId: { in: ios } },
        {
          appId: { in: play },
          territory:
            country || byCountry ? { not: PLAY_ALL_MARKETS } : PLAY_ALL_MARKETS,
        },
      ],
    },
    select: {
      id: true,
      appId: true,
      country: true,
      date: true,
      sourceType: true,
      pageType: true,
      pageViews: true,
      gets: true,
      impressions: true,
    },
    orderBy: [{ date: 'desc' }, { id: 'asc' }],
    take: MAX_FACTS + 1,
  });
  return factBatch(rows, (row) => {
    const app = byId.get(row.appId);
    if (!app) return;
    return {
      dimensions: {
        ...dimensionsOf(row.date, app, row.country),
        source: row.sourceType,
      },
      values: consoleMeasurements(row, app.store === 'GOOGLE_PLAY'),
    };
  });
}
