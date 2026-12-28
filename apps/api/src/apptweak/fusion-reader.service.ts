import { Injectable } from '@nestjs/common';
import type { ExternalDataSnapshot } from '@prisma/client';
import type {
  AppTweakFusedValue,
  AppTweakMarket,
  AppTweakOverride,
  AppTweakRankValue,
  AppTweakSnapshot,
} from '@asobeast/shared';
import { PrismaService } from '../prisma/prisma.service';
import { snapshotSources, sourceFilter } from './snapshot-sources';
import { AppTweakConnectionService } from './connection.service';
import { scopeKey, type Cell } from './fetch-plan';
import { fuse, type NativeValue } from './fusion';
import { overrideView, snapshotView } from './saved-data.service';

type MetricCell = {
  market: AppTweakMarket;
  keyword: string;
  metric: 'volume' | 'difficulty';
};
type RankCell = {
  market: AppTweakMarket;
  keyword: string;
  metric: 'rank';
  appId: string;
  date: Date;
};

export interface FusionCandidate {
  snapshot: AppTweakSnapshot;
  override: AppTweakOverride | null;
}

@Injectable()
export class AppTweakFusionReader {
  constructor(
    private readonly prisma: PrismaService,
    private readonly connections: AppTweakConnectionService,
  ) {}

  async read(
    cells: (MetricCell | RankCell)[],
  ): Promise<Map<string, FusionCandidate>> {
    if (!cells.length) return new Map<string, FusionCandidate>();
    return this.prisma.withTransaction(async (tx) => {
      const ids = await snapshotSources(tx, this.connections.available);
      if (!ids.length) return new Map<string, FusionCandidate>();
      const keys = [...new Set(cells.map(fusionKey))];
      const [snapshots, overrides] = await Promise.all([
        tx.$queryRaw<ExternalDataSnapshot[]>`
          SELECT s.* FROM unnest(${keys}::text[]) AS cells(key)
          CROSS JOIN LATERAL (SELECT * FROM "ExternalDataSnapshot"
            WHERE "connectionId" = ANY(${ids}::text[]) AND "scopeKey" = cells.key
            ORDER BY "dataDate" DESC NULLS LAST, "fetchedAt" DESC, id DESC LIMIT 1) s
        `,
        tx.externalDataOverride.findMany({
          where: { connectionId: sourceFilter(ids), scopeKey: { in: keys } },
          include: { snapshot: true },
        }),
      ]);
      const result = new Map<string, FusionCandidate>();
      for (const snapshot of snapshots)
        result.set(snapshot.scopeKey, {
          snapshot: snapshotView(snapshot),
          override: null,
        });
      for (const row of overrides)
        result.set(row.scopeKey, {
          snapshot: snapshotView(row.snapshot),
          override: overrideView(row),
        });
      return result;
    });
  }
}

export const fusionKey = (input: MetricCell | RankCell): string => {
  const cell: Cell = {
    market: input.market,
    metric: input.metric,
    keyword: input.keyword,
    appId: input.metric === 'rank' ? input.appId : null,
    storeAppId: null,
  };
  return scopeKey(cell, input.metric === 'rank' ? input.date : null);
};

export function fuseMetric(
  native: NativeValue<number>,
  candidate?: FusionCandidate,
): AppTweakFusedValue<number> {
  const row = candidate?.snapshot;
  return row && (row.metric === 'volume' || row.metric === 'difficulty')
    ? fuse(native, { ...row, usable: row.value !== null }, candidate?.override)
    : fuse(native, null);
}

export function fuseRank(
  native: NativeValue<AppTweakRankValue>,
  candidate?: FusionCandidate,
): AppTweakFusedValue<AppTweakRankValue> {
  const row = candidate?.snapshot;
  return row?.metric === 'rank'
    ? fuse(
        native,
        { ...row, usable: row.value.state !== 'no_data' },
        candidate?.override,
      )
    : fuse(native, null);
}
