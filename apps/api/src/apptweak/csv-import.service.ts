import { Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import type {
  AppTweakCsvConfirmation,
  AppTweakCsvPreview,
  AppTweakCsvResult,
} from '@asobeast/shared';
import { OnDemandLimiter } from '../auth/on-demand.limiter';
import { KeywordPairTracker } from '../keywords/keyword-pair-tracker';
import { PrismaService } from '../prisma/prisma.service';
import { lockBudget, settingsOf } from './budget.store';
import { CsvPlan } from './csv-plan';
import { csvFiles, type CsvUpload } from './csv-upload';
import { AppTweakError } from './errors';
import { cacheKey, chunks, endpointOf, scopeKey } from './fetch-plan';
import { utcDay } from './provider-shapes';
import { ttlOf } from './snapshot-values';

async function csvSource(
  tx: Prisma.TransactionClient,
  workspaceId: string,
  now: Date,
) {
  await lockBudget(tx, workspaceId);
  const budget = await tx.externalDataBudget.findFirst();
  const settings = settingsOf(budget);
  if (budget?.csvConnectionId)
    return { connectionId: budget.csvConnectionId, settings };
  const { id } = await tx.externalDataConnection.create({
    data: {
      workspaceId,
      status: 'disconnected',
      credentialFingerprint: 'csv',
      verifiedAt: now,
      disconnectedAt: now,
    },
    select: { id: true },
  });
  if (budget)
    await tx.externalDataBudget.updateMany({ data: { csvConnectionId: id } });
  else
    await tx.externalDataBudget.create({
      data: { workspaceId, csvConnectionId: id },
    });
  return { connectionId: id, settings };
}

async function save(
  tx: Prisma.TransactionClient,
  app: { id: string; workspaceId: string },
  plan: CsvPlan,
) {
  const now = new Date();
  const { workspaceId } = app;
  const target = await tx.app.findFirst({
    where: { id: app.id, primaryAppId: null },
    select: { id: true },
  });
  if (!target) throw new AppTweakError('TARGET_NOT_FOUND');
  const { connectionId, settings } = await csvSource(tx, workspaceId, now);
  for (const batch of chunks(plan.snapshots(), 1000)) {
    await tx.externalDataSnapshot.createMany({
      data: batch.map((snapshot) => {
        const { cell, date, value } = snapshot;
        return {
          workspaceId,
          connectionId,
          ...cell.market,
          appId: cell.appId,
          keyword: cell.keyword,
          metric: cell.metric,
          endpoint: endpointOf(cell.metric),
          cacheKey: cacheKey(cell),
          scopeKey: scopeKey(cell, date),
          value,
          raw: { importedForAppId: app.id, ...snapshot.raw },
          dataDate: date,
          fetchedAt: now,
          expiresAt: new Date(+now + ttlOf(snapshot, settings) * 1000),
        };
      }),
    });
  }
}

@Injectable()
export class CsvImportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pairs: KeywordPairTracker,
    private readonly limiter: OnDemandLimiter,
  ) {}

  async preview(
    appId: string,
    files: CsvUpload[],
  ): Promise<AppTweakCsvPreview> {
    return (await this.prepare(appId, files)).preview;
  }

  async import(
    input: AppTweakCsvConfirmation,
    files: CsvUpload[],
  ): Promise<AppTweakCsvResult> {
    const { app, plan, preview, additions } = await this.prepare(
      input.appId,
      files,
    );
    if (preview.previewId !== input.previewId)
      throw new AppTweakError('CSV_PREVIEW_CHANGED');
    const write = (tx: Prisma.TransactionClient) => save(tx, app, plan);
    let tracked = 0;
    if (input.trackKeywords && additions.length) {
      tracked = await this.pairs.write(app, additions, write, () =>
        this.limiter.consume('refresh'),
      );
    } else if (plan.keywords.size) {
      await this.prisma.withTransaction(write);
    }
    return { ...plan.totals, tracked, creditCost: '0' };
  }

  private async prepare(appId: string, uploads: CsvUpload[]) {
    const app = await this.prisma.app.findFirst({
      where: { id: appId, primaryAppId: null },
      select: {
        id: true,
        workspaceId: true,
        store: true,
        storeAppId: true,
        country: true,
        defaultLocalization: true,
      },
    });
    if (!app) throw new AppTweakError('TARGET_NOT_FOUND');
    const today = utcDay();
    const hash = createHash('sha256').update(
      JSON.stringify([app.workspaceId, app.id, app.storeAppId, today]),
    );
    const plan = new CsvPlan(app, today);
    for (const file of await csvFiles(uploads)) {
      hash
        .update(JSON.stringify([file.originalname, file.buffer.length]))
        .update(file.buffer);
      plan.add(file);
    }
    const words = [...plan.keywords.values()];
    const {
      plan: { additions, results },
    } = await this.pairs.plan(
      app,
      words.map(({ country, keyword }) => ({ country, keyword })),
      app.country,
    );
    for (const { candidate } of additions)
      words[candidate.index].file.newKeywords++;
    plan.totals.newKeywords = additions.length;
    const preview: AppTweakCsvPreview = {
      ...plan.totals,
      appId,
      storeAppId: app.storeAppId,
      files: plan.files,
      previewId: hash
        .update(JSON.stringify(results.map((row) => row.status)))
        .digest('hex'),
      overQuota: results.filter((row) => row.status === 'overQuota').length,
      estimatedCredits: '0',
    };
    return { app, plan, preview, additions };
  }
}
