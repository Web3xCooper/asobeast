import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  REPORT_AGGREGATIONS,
  REPORT_CHARTS,
  REPORT_METRICS,
  REPORT_TEMPLATES,
  type ReportConfig,
  type ReportMetric,
  type ReportingCatalog,
  type ReportingQueryInput,
  type ReportingResult,
} from '@asobeast/shared';
import type { Prisma } from '@prisma/client';
import {
  addDays,
  startOfUtcDay,
  toDateKey,
} from '../analytics/analytics.support';
import { PrismaService } from '../prisma/prisma.service';
import {
  readAppTweakRanks,
  readTrackedRanks,
} from './keyword-reporting.adapter';
import { readQuality, readTimeline } from './quality-reporting.adapter';
import {
  reportingPeriod,
  verifyFilters,
  verifyReport,
} from './reporting-config';
import {
  type FactBatch,
  type Period,
  reportingApps,
  rollupFacts,
  type ReportingApp,
} from './reporting-series';
import { readStoreConsole } from './store-console.adapter';

const TRACKED_RANKS = new Set<ReportMetric>([
  'top3',
  'top10',
  'visibility',
  'competitorTop10',
]);
const metricIds = Object.keys(REPORT_METRICS) as ReportMetric[];

async function readFacts(
  tx: Prisma.TransactionClient,
  apps: ReportingApp[],
  period: Period,
  config: ReportConfig,
  now: Date,
): Promise<FactBatch> {
  const { country } = config.filters;
  const sources = new Set(
    config.metrics.map((metric) => REPORT_METRICS[metric][0]),
  );
  const batches = await Promise.all([
    sources.has('store_console')
      ? readStoreConsole(
          tx,
          apps,
          period,
          country,
          config.dimensions.includes('country'),
          now,
        )
      : undefined,
    sources.has('apptweak')
      ? readAppTweakRanks(tx, apps, period, config, country)
      : undefined,
    config.metrics.some((metric) => TRACKED_RANKS.has(metric))
      ? readTrackedRanks(tx, apps, period, config, country)
      : undefined,
    config.metrics.some(
      (metric) =>
        REPORT_METRICS[metric][0] === 'asobeast' && !TRACKED_RANKS.has(metric),
    )
      ? readQuality(tx, apps, period, config, country)
      : undefined,
  ]);
  return {
    facts: batches.flatMap((batch) => batch?.facts ?? []),
    truncated: batches.some((batch) => batch?.truncated),
  };
}

async function resolveConfig(
  tx: Prisma.TransactionClient,
  input: ReportingQueryInput,
): Promise<ReportConfig> {
  if (Boolean(input.reportId) === Boolean(input.config)) {
    throw new BadRequestException(
      'Provide one saved report or one preview configuration.',
    );
  }
  const report = input.reportId
    ? await tx.report.findUnique({
        where: { id: input.reportId },
        select: { configJson: true },
      })
    : undefined;
  if (input.reportId && !report)
    throw new NotFoundException('Report not found.');
  const base = input.config ?? (report?.configJson as unknown as ReportConfig);
  const dashboard = input.dashboardId
    ? await tx.dashboard.findUnique({
        where: { id: input.dashboardId },
        select: { globalFiltersJson: true },
      })
    : undefined;
  if (input.dashboardId && !dashboard)
    throw new NotFoundException('Dashboard not found.');
  if (input.filters) await verifyFilters(tx, input.filters);
  if (input.config) await verifyReport(tx, input.config);
  const global = (input.filters ??
    dashboard?.globalFiltersJson) as ReportingQueryInput['filters'];
  return {
    ...base,
    filters: {
      ...base.filters,
      ...Object.fromEntries(
        Object.entries(global ?? {}).filter(([, value]) => value !== undefined),
      ),
    },
  };
}

@Injectable()
export class ReportingQueryService {
  constructor(private readonly db: PrismaService) {}

  async catalog(): Promise<ReportingCatalog> {
    const apps = await this.db.withTransaction((tx) => reportingApps(tx));
    return {
      charts: REPORT_CHARTS,
      templates: REPORT_TEMPLATES,
      aggregations: REPORT_AGGREGATIONS,
      apps: apps.map(({ id, name, store, country }) => ({
        id,
        name,
        store,
        country,
      })),
      metrics: metricIds.map((id) => {
        const [source, unit, dimensions] = REPORT_METRICS[id];
        return { id, source, unit, dimensions };
      }),
    };
  }

  query(input: ReportingQueryInput): Promise<ReportingResult> {
    return this.db.withTransaction(async (tx) => {
      const config = await resolveConfig(tx, input);
      const now = startOfUtcDay(new Date());
      const period = reportingPeriod(config.filters.dateRange, now);
      const span =
        Math.round((period.to.getTime() - period.from.getTime()) / 86_400_000) +
        1;
      const previousPeriod = {
        from: addDays(period.from, -span),
        to: addDays(period.from, -1),
      };
      const apps = await reportingApps(
        tx,
        config.filters.appId,
        config.filters.store,
      );
      const empty: FactBatch = { facts: [], truncated: false };
      const range = { from: toDateKey(period.from), to: toDateKey(period.to) };
      if (!apps.length) {
        const { totals } = rollupFacts(empty, config);
        return {
          range,
          totals,
          previous: totals,
          rows: [],
          annotations: [],
          truncated: false,
        };
      }
      const [facts, previousFacts, annotations] = await Promise.all([
        readFacts(tx, apps, period, config, now),
        config.dimensions.length
          ? empty
          : readFacts(tx, apps, previousPeriod, config, addDays(now, -span)),
        config.dimensions.includes('date')
          ? readTimeline(tx, apps, period, config.filters.country)
          : [],
      ]);
      const current = rollupFacts(facts, config);
      const previous = rollupFacts(previousFacts, config);
      return {
        range,
        ...current,
        previous: previous.totals,
        annotations,
        truncated: current.truncated || previous.truncated,
      };
    });
  }
}
