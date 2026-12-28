import { Prisma } from '@prisma/client';
import { normalizeText, Store } from '@asobeast/shared';
import { PrismaService } from '../prisma/prisma.service';

const snapshotFields = {
  id: true,
  appId: true,
  store: true,
  country: true,
  language: true,
  device: true,
  keyword: true,
  metric: true,
  dataDate: true,
  fetchedAt: true,
  expiresAt: true,
  value: true,
  overrides: { select: { id: true, snapshotId: true, adoptedAt: true } },
} satisfies Prisma.ExternalDataSnapshotSelect;

export type SavedSnapshot = Prisma.ExternalDataSnapshotGetPayload<{
  select: typeof snapshotFields;
}>;

export interface FusionKeyword {
  country: string;
  text: string;
}

export function keywordMarketFilters(
  store: Store,
  keywords: readonly FusionKeyword[],
): Prisma.ExternalDataSnapshotWhereInput[] {
  const byCountry = new Map<string, Set<string>>();
  for (const { country, text } of keywords) {
    const words = byCountry.get(country) ?? new Set<string>();
    words.add(normalizeText(text));
    byCountry.set(country, words);
  }
  return [...byCountry].map(([country, words]) => ({
    store,
    country,
    device: store === 'APP_STORE' ? { in: ['iphone', 'ipad'] } : 'android',
    keyword: { in: [...words] },
  }));
}

export async function readAppTweakSnapshots(
  prisma: PrismaService,
  filters: readonly Prisma.ExternalDataSnapshotWhereInput[],
  byRankDay = false,
): Promise<SavedSnapshot[] | null> {
  if (!filters.length) return null;
  return prisma.withTransaction(
    async (tx) => {
      const budget = await tx.externalDataBudget.findFirst({
        where: { activeConnection: { status: { not: 'disconnected' } } },
        select: { activeConnectionId: true },
      });
      if (!budget?.activeConnectionId) return null;

      const where = {
        connectionId: budget.activeConnectionId,
        source: 'apptweak',
        OR: [...filters],
      } satisfies Prisma.ExternalDataSnapshotWhereInput;
      const current = await tx.externalDataSnapshot.findMany({
        where,
        select: { ...snapshotFields, scopeKey: true },
        distinct: [
          'appId',
          'store',
          'country',
          'language',
          'device',
          'keyword',
          'metric',
          ...(byRankDay ? (['dataDate'] as const) : []),
        ],
        orderBy: [
          { dataDate: { sort: 'desc', nulls: 'last' } },
          { fetchedAt: 'desc' },
          { id: 'desc' },
        ],
      });
      if (!current.length) return current;
      const adopted = await tx.externalDataSnapshot.findMany({
        where: {
          ...where,
          ...(!byRankDay && {
            scopeKey: { in: current.map(({ scopeKey }) => scopeKey) },
          }),
          overrides: { some: {} },
        },
        select: snapshotFields,
      });
      const currentIds = new Set(current.map(({ id }) => id));
      return [...current, ...adopted.filter(({ id }) => !currentIds.has(id))];
    },
    { isolationLevel: 'RepeatableRead' },
  );
}
