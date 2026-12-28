import type {
  ReportConfig,
  ReportingAnnotation,
  Store,
} from '@asobeast/shared';
import type { Prisma } from '@prisma/client';
import { addDays, toDateKey } from '../analytics/analytics.support';
import {
  eventsOfMarket,
  HOME_EVENTS,
  HOME_LISTING,
  listingIn,
} from '../apps/listing';
import {
  dimensionsOf,
  factBatch,
  MAX_FACTS,
  type FactBatch,
  type Period,
  type ReportingApp,
} from './reporting-series';

const TIMELINE_LIMIT = 60;

export function listingCompletion(
  store: Store,
  listing: {
    title: string;
    description: string;
    subtitle: string | null;
    subtitleUnread: boolean;
    summary: string | null;
  },
) {
  const fields = [listing.title, listing.description];
  if (store === 'GOOGLE_PLAY') fields.push(listing.summary ?? '');
  if (store === 'APP_STORE' && !listing.subtitleUnread)
    fields.push(listing.subtitle ?? '');
  return {
    numerator: fields.filter((field) => field.trim()).length,
    denominator: fields.length,
  };
}

function reviewTheme(text: string) {
  if (/crash|freez|slow|bug|error|闪退|卡顿|崩溃|报错/i.test(text))
    return 'reliability';
  if (/charg|refund|payment|price|subscription|付款|退款|订阅|收费/i.test(text))
    return 'payments';
  if (/login|sign.?in|account|password|登录|账号|密码/i.test(text))
    return 'account';
  if (/support|customer service|客服|支持/i.test(text)) return 'support';
  return 'other';
}

async function reviewFacts(
  db: Prisma.TransactionClient,
  apps: ReportingApp[],
  period: Period,
  country?: string,
): Promise<FactBatch> {
  const byId = new Map(
    apps
      .filter((app) => !country || country === app.country)
      .map((app) => [app.id, app]),
  );
  const rows = await db.review.findMany({
    where: {
      appId: { in: [...byId.keys()] },
      reviewedAt: { gte: period.from, lt: addDays(period.to, 1) },
    },
    select: {
      id: true,
      appId: true,
      reviewedAt: true,
      repliedAt: true,
      score: true,
      title: true,
      text: true,
    },
    orderBy: [{ reviewedAt: 'desc' }, { id: 'asc' }],
    take: MAX_FACTS + 1,
  });
  return factBatch(rows, (row) => {
    const app = byId.get(row.appId);
    if (!app || !row.reviewedAt || row.score > 2) return;
    const pending =
      row.repliedAt === null || row.repliedAt >= addDays(period.to, 1);
    return {
      dimensions: {
        ...dimensionsOf(row.reviewedAt, app, app.country),
        theme: reviewTheme(`${row.title ?? ''} ${row.text}`),
      },
      values: { negativeUnreplied: Number(pending) },
    };
  });
}

async function listingFacts(
  db: Prisma.TransactionClient,
  apps: ReportingApp[],
  period: Period,
  config: ReportConfig,
  country?: string,
): Promise<FactBatch> {
  const appById = new Map(apps.map((app) => [app.id, app]));
  const rows = await db.appSnapshot.findMany({
    where: {
      OR: apps.map((app) => ({
        appId: app.id,
        ...(country ? listingIn(app.country, country) : HOME_LISTING),
      })),
      capturedAt: { gte: period.from, lt: addDays(period.to, 1) },
    },
    select: {
      appId: true,
      id: true,
      country: true,
      title: true,
      subtitle: true,
      subtitleUnread: true,
      summary: true,
      description: true,
      ratingAvg: true,
      capturedAt: true,
    },
    orderBy: [{ capturedAt: 'desc' }, { id: 'asc' }],
    take: MAX_FACTS + 1,
  });
  const locs = config.metrics.includes('localizations')
    ? await db.appLocalization.findMany({
        where: {
          appId: { in: [...appById.keys()] },
          createdAt: { lt: addDays(period.to, 1) },
        },
        select: { appId: true, createdAt: true },
      })
    : [];
  const locsByApp = new Map<string, Date[]>();
  for (const row of locs) {
    const days = locsByApp.get(row.appId) ?? [];
    days.push(row.createdAt);
    locsByApp.set(row.appId, days);
  }
  const seen = new Set<string>();
  return factBatch(rows, (row) => {
    const app = appById.get(row.appId);
    if (!app) return;
    const day = toDateKey(row.capturedAt);
    const key = `${row.appId}:${config.dimensions.includes('date') ? day : ''}`;
    if (seen.has(key)) return;
    seen.add(key);
    return {
      dimensions: dimensionsOf(row.capturedAt, app, row.country ?? app.country),
      values: {
        rating: row.country === null ? (row.ratingAvg ?? undefined) : undefined,
        metadata: listingCompletion(app.store, row),
        localizations:
          row.country === null
            ? (locsByApp
                .get(row.appId)
                ?.filter((date) => toDateKey(date) <= day).length ?? 0) + 1
            : undefined,
      },
    };
  });
}

export async function readQuality(
  db: Prisma.TransactionClient,
  apps: ReportingApp[],
  period: Period,
  config: ReportConfig,
  country?: string,
): Promise<FactBatch> {
  const batches = await Promise.all([
    config.metrics.includes('negativeUnreplied')
      ? reviewFacts(db, apps, period, country)
      : undefined,
    config.metrics.some(
      (metric) =>
        metric === 'rating' ||
        metric === 'metadata' ||
        metric === 'localizations',
    )
      ? listingFacts(db, apps, period, config, country)
      : undefined,
  ]);
  return {
    facts: batches.flatMap((batch) => batch?.facts ?? []),
    truncated: batches.some((batch) => batch?.truncated),
  };
}

export async function readTimeline(
  db: Prisma.TransactionClient,
  apps: ReportingApp[],
  period: Period,
  country?: string,
): Promise<ReportingAnnotation[]> {
  const byId = new Map(apps.map((app) => [app.id, app]));
  const [changes, annotations] = await Promise.all([
    db.changeEvent.findMany({
      where: {
        OR: apps.map((app) => ({
          appId: app.id,
          ...(country ? eventsOfMarket(app.country, country) : HOME_EVENTS),
        })),
        field: {
          in: [
            'version',
            'title',
            'subtitle',
            'summary',
            'description',
            'whatsNew',
            'screenshots',
            'icon',
          ],
        },
        capturedAt: { gte: period.from, lt: addDays(period.to, 1) },
      },
      select: { appId: true, capturedAt: true, field: true, after: true },
      orderBy: [{ capturedAt: 'desc' }, { id: 'asc' }],
      take: TIMELINE_LIMIT,
    }),
    db.appAnnotation.findMany({
      where: {
        appId: { in: [...byId.keys()] },
        date: { gte: period.from, lte: period.to },
        OR: country ? [{ market: country }, { market: null }] : undefined,
      },
      select: { appId: true, date: true, label: true },
      orderBy: [{ date: 'desc' }, { id: 'asc' }],
      take: TIMELINE_LIMIT,
    }),
  ]);
  const markers: ReportingAnnotation[] = [
    ...changes.map((row): ReportingAnnotation => ({
      date: toDateKey(row.capturedAt),
      app: byId.get(row.appId)?.name ?? row.appId,
      kind: row.field === 'version' ? 'version' : 'metadata',
      label:
        row.field === 'version' ? (row.after ?? '').slice(0, 80) : row.field,
    })),
    ...annotations.map((row): ReportingAnnotation => ({
      date: toDateKey(row.date),
      app: byId.get(row.appId)?.name ?? row.appId,
      kind: 'note',
      label: row.label,
    })),
  ];
  return markers
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, TIMELINE_LIMIT);
}
