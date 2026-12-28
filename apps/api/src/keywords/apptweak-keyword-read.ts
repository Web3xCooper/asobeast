import {
  KeywordComparisonRow,
  Store,
  TrackedKeywordItem,
} from '@asobeast/shared';
import { PrismaService } from '../prisma/prisma.service';
import { computeOpportunity } from '../scoring/opportunity';
import { AppTweakFusion } from './apptweak-fusion';
import {
  FusionKeyword,
  keywordMarketFilters,
  readAppTweakSnapshots,
} from './apptweak-snapshots';
import { isGap } from './keyword-gaps';

export async function loadKeywordFusion(
  prisma: PrismaService,
  store: Store,
  keywords: readonly FusionKeyword[],
  rankAppIds: readonly string[] = [],
): Promise<AppTweakFusion | null> {
  const markets = keywordMarketFilters(store, keywords);
  const snapshots = await readAppTweakSnapshots(
    prisma,
    markets.flatMap((market) => [
      { ...market, appId: null, metric: { in: ['volume', 'difficulty'] } },
      ...(rankAppIds.length
        ? [
            {
              ...market,
              appId: { in: [...rankAppIds] },
              metric: 'rank' as const,
            },
          ]
        : []),
    ]),
  );
  return snapshots ? new AppTweakFusion(snapshots) : null;
}

const legacyScore = (value: number | null): number | null =>
  value === null ? null : value / 10;

export function projectTrackedScores(
  item: TrackedKeywordItem,
): TrackedKeywordItem {
  if (!item.appTweak) return item;
  const { volume, difficulty } = item.appTweak;
  return {
    ...item,
    traffic:
      volume.source === 'native' ? item.traffic : legacyScore(volume.value),
    volume: volume.value,
    difficulty:
      difficulty.source === 'native'
        ? item.difficulty
        : legacyScore(difficulty.value),
    opportunity: computeOpportunity(volume.value, difficulty.value),
  };
}

export function projectComparisonRow(
  row: KeywordComparisonRow,
  primaryId: string,
): KeywordComparisonRow {
  if (!row.appTweak) return row;
  const { metrics, ranks } = row.appTweak;
  const positionOf = (id: string) => ranks[id]?.value?.position ?? null;
  const you = positionOf(primaryId);
  const positions = Object.fromEntries(
    Object.keys(row.positions).map((id) => [id, positionOf(id)]),
  );
  return {
    ...row,
    traffic:
      metrics.volume.source === 'native'
        ? row.traffic
        : legacyScore(metrics.volume.value),
    difficulty:
      metrics.difficulty.source === 'native'
        ? row.difficulty
        : legacyScore(metrics.difficulty.value),
    you,
    positions,
    gap: isGap(you, positions),
    unchecked: [primaryId, ...Object.keys(positions)].filter(
      (id) => !ranks[id]?.value,
    ),
  };
}
