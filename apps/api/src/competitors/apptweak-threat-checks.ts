import { Store } from '@asobeast/shared';
import { AppTweakFusion } from '../keywords/apptweak-fusion';
import {
  keywordMarketFilters,
  readAppTweakSnapshots,
} from '../keywords/apptweak-snapshots';
import { PrismaService } from '../prisma/prisma.service';
import { utcDay } from '../rankings/rankings.support';
import { GapRow, RecentChecks, ThreatReadScope } from './competitor-gap-lists';
import { Check } from './competitor-threats';

export async function effectiveThreatChecks(
  prisma: PrismaService,
  rows: readonly GapRow[],
  read: ThreatReadScope & { store: Store; since: string; today: string },
  native: RecentChecks,
): Promise<RecentChecks> {
  const { appIds, store, since, today } = read;
  if (appIds.length < 2) return native;
  const keywordIds = new Set(read.keywordIds);
  const keywords = rows
    .map(({ row }) => row)
    .filter(({ keywordId }) => keywordIds.has(keywordId));
  const snapshots = await readAppTweakSnapshots(
    prisma,
    keywordMarketFilters(store, keywords).map((market) => ({
      ...market,
      appId: { in: appIds },
      metric: 'rank',
      dataDate: { gte: utcDay(since), lte: utcDay(today) },
    })),
    true,
  );
  if (!snapshots?.length) return native;
  const fusion = new AppTweakFusion(snapshots);
  return new Map(
    keywords.map((keyword) => [
      keyword.keywordId,
      new Map(
        appIds.map((appId) => {
          const checks = native.get(keyword.keywordId)?.get(appId) ?? [];
          const byDay = new Map<string, Check>(
            checks.map((check) => [check.date, check]),
          );
          const points = fusion.rankPoints(
            keyword,
            appId,
            checks.map((check) => ({ ...check, date: utcDay(check.date) })),
          );
          for (const { date, value, source } of points) {
            if (
              value &&
              (source === 'apptweak_override' || source === 'apptweak_gap_fill')
            ) {
              byDay.set(date, { date, position: value.position });
            }
          }
          return [
            appId,
            [...byDay.values()].sort((a, b) => b.date.localeCompare(a.date)),
          ];
        }),
      ),
    ]),
  );
}
