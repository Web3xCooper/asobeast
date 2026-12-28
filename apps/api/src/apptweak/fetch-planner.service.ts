import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  normalizeText,
  type AppTweakFetchEstimateRequest,
  type AppTweakFetchTarget,
  type AppTweakMarket,
  type AppTweakMetric,
} from '@asobeast/shared';
import { newestMetrics, type NewestMetric } from '../keywords/newest-metrics';
import { AppTweakError } from './errors';
import {
  cacheKey,
  planOf,
  selectedMetrics,
  sorted,
  type Candidate,
  type FetchPlan,
} from './fetch-plan';
import { marketOf } from './provider-market';
import { utcDay } from './provider-shapes';

const MAX_CELLS = 2_000;
const MAX_PROVIDER_KEYWORD_BYTES = 250;

@Injectable()
export class FetchPlanner {
  async build(
    tx: Prisma.TransactionClient,
    connectionId: string,
    input: AppTweakFetchEstimateRequest,
    now: Date,
  ): Promise<FetchPlan> {
    const metrics = selectedMetrics(input.metrics);
    const candidates: Candidate[] = [];
    const mode = input.mode ?? 'missing_only';
    for (const target of input.targets) {
      const market = marketOf(target.market);
      candidates.push(
        ...(await this.target(
          tx,
          target,
          market,
          metrics,
          mode === 'selected' || mode === 'verify',
          now,
        )),
      );
      if (candidates.length > MAX_CELLS)
        throw new AppTweakError('INVALID_TARGET');
    }
    const cached = await this.cached(
      tx,
      connectionId,
      sorted(candidates.map(cacheKey)),
      now,
    );
    return planOf(candidates, cached, mode, input.forceRefresh);
  }

  private async target(
    tx: Prisma.TransactionClient,
    target: AppTweakFetchTarget,
    market: AppTweakMarket,
    metrics: AppTweakMetric[],
    needsSelection: boolean,
    now: Date,
  ): Promise<Candidate[]> {
    const app = await tx.app.findFirst({
      where: { id: target.appId, store: market.store },
      select: { id: true, primaryAppId: true, storeAppId: true, country: true },
    });
    if (!app) throw new AppTweakError('TARGET_NOT_FOUND');
    const selected = target.keywords?.map(normalizeText);
    const keywordMetrics = metrics.filter(
      (metric) => metric !== 'suggested_keywords',
    );
    if (needsSelection && keywordMetrics.length && !selected?.length)
      throw new AppTweakError('INVALID_TARGET');
    const tracked = await tx.trackedKeyword.findMany({
      where: {
        appId: app.primaryAppId ?? app.id,
        keyword: {
          country: market.country,
          store: market.store,
          text: selected ? { in: selected } : undefined,
        },
      },
      select: { keyword: { select: { id: true, text: true } } },
      take: MAX_CELLS + 1,
    });
    if ((market.country !== app.country || selected?.length) && !tracked.length)
      throw new AppTweakError('TARGET_NOT_FOUND');
    if (
      selected?.some(
        (keyword) => !tracked.some((row) => row.keyword.text === keyword),
      )
    )
      throw new AppTweakError('TARGET_NOT_FOUND');
    if (tracked.length * keywordMetrics.length > MAX_CELLS)
      throw new AppTweakError('INVALID_TARGET');
    const ids = tracked.map(({ keyword }) => keyword.id);
    const nativeMetrics = metrics.some(
      (metric) => metric === 'volume' || metric === 'difficulty',
    )
      ? await newestMetrics(tx, ids)
      : new Map<string, NewestMetric>();
    const rankRows = metrics.includes('rank')
      ? await tx.keywordRanking.findMany({
          where: { appId: app.id, keywordId: { in: ids }, date: utcDay(now) },
          select: { keywordId: true },
        })
      : [];
    const nativeRanks = new Set(rankRows.map(({ keywordId }) => keywordId));
    const result: Candidate[] = [];
    for (const { keyword } of tracked)
      for (const metric of keywordMetrics) {
        if (
          keyword.text.includes(',') ||
          Buffer.byteLength(keyword.text) > MAX_PROVIDER_KEYWORD_BYTES
        )
          throw new AppTweakError('INVALID_TARGET');
        const native = nativeMetrics.get(keyword.id);
        result.push({
          market,
          metric,
          appId: metric === 'rank' ? app.id : null,
          storeAppId: metric === 'rank' ? app.storeAppId : null,
          keyword: keyword.text,
          appIds: [app.id],
          native:
            metric === 'rank'
              ? nativeRanks.has(keyword.id)
              : (metric === 'volume' ? native?.traffic : native?.difficulty) !=
                null,
        });
      }
    if (metrics.includes('suggested_keywords')) {
      const native = await tx.keywordDiscovery.findFirst({
        where: {
          appId: app.id,
          keyword: { country: market.country },
          dismissedAt: null,
        },
        select: { appId: true },
      });
      result.push({
        market,
        metric: 'suggested_keywords',
        appId: app.id,
        storeAppId: app.storeAppId,
        keyword: null,
        appIds: [app.id],
        native: native !== null,
      });
    }
    return result;
  }

  private async cached(
    tx: Prisma.TransactionClient,
    connectionId: string,
    keys: string[],
    now: Date,
  ): Promise<Map<string, string>> {
    if (!keys.length) return new Map();
    const rows = await tx.$queryRaw<{ key: string; id: string }[]>`
      SELECT keys.key, snapshot.id
      FROM unnest(${keys}::text[]) keys(key)
      CROSS JOIN LATERAL (
        SELECT id, "expiresAt" FROM "ExternalDataSnapshot"
        WHERE "connectionId" = ${connectionId} AND "cacheKey" = keys.key
        ORDER BY "fetchedAt" DESC, id DESC LIMIT 1
      ) snapshot
      WHERE snapshot."expiresAt" > ${now}
    `;
    return new Map(rows.map(({ key, id }) => [key, id]));
  }
}
