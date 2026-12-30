import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { ConfigService } from '@nestjs/config';
import type { ReportConfig } from '@asobeast/shared';
import { addDays, utcToday } from '../src/analytics/analytics.support';
import { IsolationMonitor } from '../src/common/tenancy/isolation-monitor.service';
import { WorkspaceContext } from '../src/common/tenancy/workspace-context';
import { type Env, validateEnv } from '../src/config/env';
import { PrismaService } from '../src/prisma/prisma.service';
import { DashboardLayoutService } from '../src/reporting/dashboard-layout.service';
import { DashboardsService } from '../src/reporting/dashboards.service';
import { ReportingQueryService } from '../src/reporting/reporting-query.service';
import { ReportsService } from '../src/reporting/reports.service';
import { StudioTransaction } from '../src/reporting/studio-transaction.service';
import { assertTestDatabase } from './helpers/test-database';
import { testDb } from './helpers/test-db';

const ids = [`reporting-${randomUUID()}`, `reporting-${randomUUID()}`] as const;
const context = new WorkspaceContext();
const config = new ConfigService<Env, true>(
  validateEnv({ ...process.env, DATABASE_POOL_MAX: 5 }),
);
const db = new PrismaService(config, context, new IsolationMonitor());
const transaction = new StudioTransaction(db, context);
const dashboards = new DashboardsService(db, transaction);
const reports = new ReportsService(db, transaction);
const layouts = new DashboardLayoutService(transaction);
const reporting = new ReportingQueryService(db);
const raw = testDb();
const inFirst = <T>(work: () => Promise<T>) => context.run(ids[0], work);
const inSecond = <T>(work: () => Promise<T>) => context.run(ids[1], work);

beforeAll(async () => {
  assertTestDatabase(process.env.DATABASE_URL);
  execFileSync('pnpm', ['prisma', 'migrate', 'deploy'], {
    cwd: join(__dirname, '..'),
    env: { ...process.env },
    stdio: 'ignore',
  });
  await raw.workspace.createMany({ data: ids.map((id) => ({ id, name: id })) });
});

afterAll(async () => {
  await raw.workspace.deleteMany({ where: { id: { in: [...ids] } } });
  await Promise.all([raw.$disconnect(), db.onApplicationShutdown()]);
});

describe('reporting studio with PostgreSQL', () => {
  it('seeds two dashboards once when two readers arrive together', async () => {
    const [left, right] = await Promise.all([
      inFirst(() => dashboards.list()),
      inFirst(() => dashboards.list()),
    ]);
    expect(left).toEqual(right);
    expect(left.map(({ templateKey }) => templateKey).sort()).toEqual([
      'executive',
      'quality',
    ]);
    expect(left.filter(({ isDefault }) => isDefault)).toHaveLength(1);
    expect(left.every(({ widgets }) => widgets.length > 0)).toBe(true);
    const library = await inFirst(() => reports.list());
    expect(new Set(library.map(({ templateKey }) => templateKey)).size).toBe(
      library.length,
    );
  });

  it('hides foreign definitions and rejects foreign references in a layout', async () => {
    const [own] = await inFirst(() => dashboards.list());
    const [foreign] = await inSecond(() => dashboards.list());
    const [foreignReport] = await inSecond(() => reports.list());
    await expect(
      inFirst(() => reporting.query({ reportId: foreignReport.id })),
    ).rejects.toMatchObject({ status: 404 });
    await expect(
      inFirst(() =>
        reporting.query({
          reportId: own.widgets[0].reportId,
          dashboardId: foreign.id,
        }),
      ),
    ).rejects.toMatchObject({ status: 404 });
    await expect(
      inFirst(() =>
        layouts.save(own.id, {
          version: own.layoutVersion,
          widgets: [
            { reportId: foreignReport.id, layout: own.widgets[0].layout },
          ],
        }),
      ),
    ).rejects.toMatchObject({ status: 404 });
    expect(await inFirst(() => dashboards.list())).toContainEqual(own);
  });

  it('reads complete Play days within seven days and keeps country and source files separate', async () => {
    const workspaceId = ids[0];
    const app = await raw.app.create({
      data: {
        workspaceId,
        store: 'GOOGLE_PLAY',
        storeAppId: 'com.example.reporting',
        name: 'Play fixture',
      },
    });
    const date = addDays(utcToday(), -3);
    const day = {
      workspaceId,
      appId: app.id,
      date,
      processingDate: date,
      pageType: 'productPage',
    };
    await raw.storeFunnelDay.createMany({
      data: [
        {
          ...day,
          territory: 'all',
          sourceType: 'search',
          pageViews: 100,
          gets: 20,
        },
        {
          ...day,
          territory: 'all',
          sourceType: 'referrer',
          pageViews: 10,
          gets: 2,
        },
        {
          ...day,
          territory: 'us',
          country: 'us',
          sourceType: 'all',
          pageViews: 80,
          gets: 8,
        },
      ],
    });
    const config = {
      metrics: ['impressions', 'downloads', 'conversion', 'organic', 'paid'],
      aggregation: 'sum',
      dimensions: [],
      filters: { appId: app.id, dateRange: { days: 7 } },
    } satisfies ReportConfig;
    await expect(
      inFirst(() => reporting.query({ config })),
    ).resolves.toMatchObject({
      totals: {
        impressions: 110,
        downloads: 22,
        conversion: 0.2,
        organic: 20,
        paid: null,
      },
    });
    await expect(
      inFirst(() => reporting.query({ config, filters: { country: 'us' } })),
    ).resolves.toMatchObject({
      totals: {
        impressions: 80,
        downloads: 8,
        conversion: 0.1,
        organic: null,
        paid: null,
      },
    });
  });

  it('queries the local AppTweak snapshot source and returns honest nulls for an empty workspace', async () => {
    const fetch = jest
      .spyOn(globalThis, 'fetch')
      .mockRejectedValue(new Error('Unexpected external request'));
    try {
      const catalog = await inSecond(() => reporting.catalog());
      expect(catalog.apps).toEqual([]);
      const result = await inSecond(() =>
        reporting.query({
          config: {
            metrics: ['apptweakTop10'],
            aggregation: 'sum',
            dimensions: ['keyword'],
            filters: {},
          },
        }),
      );
      expect(result).toMatchObject({
        totals: { apptweakTop10: null },
        rows: [],
        annotations: [],
        truncated: false,
      });
      expect(fetch).not.toHaveBeenCalled();
      const workspaceId = ids[1];
      const app = await raw.app.create({
        data: {
          workspaceId,
          store: 'APP_STORE',
          storeAppId: '123456789',
          name: 'Reporting fixture',
        },
      });
      const connection = await raw.externalDataConnection.create({
        data: {
          workspaceId,
          verifiedAt: new Date(),
          credentialFingerprint: 'csv-fixture',
          status: 'disconnected',
          disconnectedAt: new Date(),
        },
      });
      const dataDate = new Date();
      dataDate.setUTCHours(0, 0, 0, 0);
      await raw.externalDataSnapshot.create({
        data: {
          workspaceId,
          appId: app.id,
          connectionId: connection.id,
          store: app.store,
          country: 'us',
          language: 'en',
          device: 'iphone',
          keyword: 'reporting fixture',
          metric: 'rank',
          endpoint: 'keyword_rankings',
          cacheKey: 'fixture',
          scopeKey: 'fixture',
          dataDate,
          expiresAt: new Date(),
          value: { state: 'ranked', position: 2 },
        },
      });
      const preview = {
        config: {
          metrics: ['apptweakTop10'],
          aggregation: 'sum',
          dimensions: ['keyword'],
          filters: {},
        },
      } as const;
      const query = {
        config: {
          ...preview.config,
          metrics: [...preview.config.metrics],
          dimensions: [...preview.config.dimensions],
        },
      };
      await expect(
        inSecond(() => reporting.query(query)),
      ).resolves.toMatchObject({
        totals: { apptweakTop10: 1 },
        rows: [{ dimensions: { keyword: 'reporting fixture' } }],
      });
      await expect(
        inFirst(() => reporting.query(query)),
      ).resolves.toMatchObject({ totals: { apptweakTop10: null }, rows: [] });
      expect(fetch).not.toHaveBeenCalled();
    } finally {
      fetch.mockRestore();
    }
  });
});
