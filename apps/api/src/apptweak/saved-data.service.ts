import { Injectable } from '@nestjs/common';
import { Prisma, type ExternalDataSnapshot } from '@prisma/client';
import {
  normalizeText,
  type AppTweakMarket,
  type AppTweakOverride,
  type AppTweakRankValue,
  type AppTweakSavedDataQuery,
  type AppTweakSavedDataResponse,
  type AppTweakSnapshot,
  type AppTweakSuggestedKeyword,
} from '@asobeast/shared';
import { PrismaService } from '../prisma/prisma.service';
import { BudgetStore, stateOf } from './budget.store';
import { AppTweakConnectionService } from './connection.service';
import { AppTweakError } from './errors';
import { appTarget } from './local-target';
import { languageOf } from './provider-market';

@Injectable()
export class AppTweakSavedDataService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly budgets: BudgetStore,
    private readonly connections: AppTweakConnectionService,
  ) {}

  read(query: AppTweakSavedDataQuery): Promise<AppTweakSavedDataResponse> {
    return this.prisma.withTransaction(async (tx) => {
      const app = await appTarget(tx, query.appId);
      const { connection } = await stateOf(tx);
      if (!connection || !this.connections.available)
        return { items: [], nextCursor: null };
      const country = query.country?.toLowerCase();
      const keyword =
        query.keyword === undefined ? undefined : normalizeText(query.keyword);
      const language = query.language
        ? languageOf(query.language, country ?? app.country)
        : null;
      if (query.language && !language) return { items: [], nextCursor: null };
      const limit = query.limit ?? 50;
      const cursor = query.cursor
        ? await tx.externalDataSnapshot.findFirst({
            where: { id: query.cursor, connectionId: connection.id },
            select: { id: true, fetchedAt: true },
          })
        : null;
      if (query.cursor && !cursor) return { items: [], nextCursor: null };
      const rows = await tx.$queryRaw<ExternalDataSnapshot[]>(Prisma.sql`
        SELECT latest.* FROM (
          SELECT DISTINCT ON (s."scopeKey") s.* FROM "ExternalDataSnapshot" s
          WHERE s."connectionId" = ${connection.id} AND s.store = ${app.store}::"Store"
          AND (s."appId" = ${app.id} OR (s."appId" IS NULL AND EXISTS (
            SELECT 1 FROM "TrackedKeyword" t JOIN "Keyword" k ON k.id = t."keywordId"
            WHERE t."appId" = ${app.primaryAppId ?? app.id} AND k.store = s.store AND k.country = s.country AND k.text = s.keyword
          )))
          ${country ? Prisma.sql`AND s.country = ${country}` : Prisma.empty}
          ${language ? Prisma.sql`AND s.language = ${language}` : Prisma.empty}
          ${query.device ? Prisma.sql`AND s.device = ${query.device}::"ExternalDataDevice"` : Prisma.empty}
          ${keyword !== undefined ? Prisma.sql`AND s.keyword = ${keyword}` : Prisma.empty}
          ${query.metric ? Prisma.sql`AND s.metric = ${query.metric}::"ExternalDataMetric"` : Prisma.empty}
          ORDER BY s."scopeKey", s."fetchedAt" DESC, s.id DESC
        ) latest
        ${cursor ? Prisma.sql`WHERE (latest."fetchedAt", latest.id) < (${cursor.fetchedAt}, ${cursor.id})` : Prisma.empty}
        ORDER BY latest."fetchedAt" DESC, latest.id DESC LIMIT ${limit + 1}
      `);
      return {
        items: rows.slice(0, limit).map((row) => snapshotView(row)),
        nextCursor: rows.length > limit ? rows[limit - 1]!.id : null,
      };
    });
  }

  adopt(snapshotId: string, actor: string): Promise<AppTweakOverride> {
    return this.budgets.locked(async (tx, workspaceId) => {
      const { connection } = await stateOf(tx);
      if (!connection || !this.connections.available)
        throw new AppTweakError('SNAPSHOT_NOT_FOUND');
      const snapshot = await tx.externalDataSnapshot.findFirst({
        where: { id: snapshotId, connectionId: connection.id },
      });
      if (!snapshot) throw new AppTweakError('SNAPSHOT_NOT_FOUND');
      const view = snapshotView(snapshot);
      if (
        view.metric === 'suggested_keywords' ||
        view.value === null ||
        (view.metric === 'rank' &&
          (view.value.state === 'no_data' || !view.dataDate))
      )
        throw new AppTweakError('NON_CALIBRATABLE_SNAPSHOT');
      const existing = await tx.externalDataOverride.findFirst({
        where: { connectionId: connection.id, scopeKey: snapshot.scopeKey },
      });
      const data = {
        snapshotId,
        adoptedByUserId: actor,
        adoptedAt: new Date(),
      };
      const row = existing
        ? await tx.externalDataOverride.update({
            where: { id: existing.id },
            data,
          })
        : await tx.externalDataOverride.create({
            data: {
              ...data,
              workspaceId,
              connectionId: connection.id,
              scopeKey: snapshot.scopeKey,
            },
          });
      return overrideView(row);
    });
  }

  restore(id: string): Promise<void> {
    return this.budgets.locked(async (tx) => {
      const { connection } = await stateOf(tx);
      if (!connection || !this.connections.available)
        throw new AppTweakError('OVERRIDE_NOT_FOUND');
      const result = await tx.externalDataOverride.deleteMany({
        where: { id, connectionId: connection.id },
      });
      if (!result.count) throw new AppTweakError('OVERRIDE_NOT_FOUND');
    });
  }
}

export function overrideView(row: {
  id: string;
  snapshotId: string;
  adoptedAt: Date;
}): AppTweakOverride {
  return {
    id: row.id,
    snapshotId: row.snapshotId,
    adoptedAt: row.adoptedAt.toISOString(),
  };
}

export function snapshotView(
  row: ExternalDataSnapshot,
  now = new Date(),
): AppTweakSnapshot {
  const market = {
    store: row.store,
    device: row.device,
    country: row.country,
    language: row.language,
  } as AppTweakMarket;
  const base = {
    id: row.id,
    market,
    source: 'apptweak' as const,
    dataDate: row.dataDate?.toISOString().slice(0, 10) ?? null,
    fetchedAt: row.fetchedAt.toISOString(),
    expiresAt: row.expiresAt.toISOString(),
    stale: row.expiresAt <= now,
  };
  switch (row.metric) {
    case 'volume':
    case 'difficulty':
      return {
        ...base,
        metric: row.metric,
        appId: null,
        keyword: row.keyword!,
        value: typeof row.value === 'number' ? row.value : null,
      };
    case 'rank':
      return {
        ...base,
        metric: row.metric,
        appId: row.appId!,
        keyword: row.keyword!,
        value: row.value as unknown as AppTweakRankValue,
      };
    case 'suggested_keywords':
      return {
        ...base,
        metric: row.metric,
        appId: row.appId!,
        keyword: null,
        value: row.value as unknown as AppTweakSuggestedKeyword[],
      };
  }
}
