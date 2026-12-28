import {
  AppTweakMarket,
  AppTweakSuggestionSnapshot,
  utcDayOf,
} from '@asobeast/shared';
import { PrismaService } from '../prisma/prisma.service';
import { readAppTweakSnapshots, SavedSnapshot } from './apptweak-snapshots';
import { checkKeywordText, KeywordApp } from './keywords.support';

function suggestionMarket(row: SavedSnapshot): AppTweakMarket | null {
  const { store, country, language, device } = row;
  if (store === 'APP_STORE' && (device === 'iphone' || device === 'ipad')) {
    return { store, country, language, device };
  }
  if (store === 'GOOGLE_PLAY' && device === 'android') {
    return { store, country, language, device };
  }
  return null;
}

export async function appTweakSuggestions(
  prisma: PrismaService,
  app: KeywordApp,
  country: string | undefined,
  now: Date,
): Promise<AppTweakSuggestionSnapshot[] | null> {
  const rows = await readAppTweakSnapshots(
    prisma,
    [
      {
        appId: app.id,
        store: app.store,
        ...(country ? { country } : {}),
        keyword: null,
        metric: 'suggested_keywords',
      },
    ],
    false,
    true,
  );
  return (
    rows?.flatMap((row) => {
      const market = suggestionMarket(row);
      if (!market || !Array.isArray(row.value) || row.appId !== app.id)
        return [];
      const keywords = new Set<string>();
      for (const entry of row.value) {
        if (
          !entry ||
          typeof entry !== 'object' ||
          Array.isArray(entry) ||
          typeof entry.keyword !== 'string'
        )
          continue;
        const checked = checkKeywordText(entry.keyword);
        if (checked.ok) keywords.add(checked.text);
      }
      return [
        {
          id: row.id,
          appId: app.id,
          keyword: null,
          metric: 'suggested_keywords',
          value: [...keywords].map((keyword) => ({ keyword })),
          market,
          source: 'apptweak',
          dataDate: row.dataDate ? utcDayOf(row.dataDate) : null,
          fetchedAt: row.fetchedAt.toISOString(),
          expiresAt: row.expiresAt.toISOString(),
          stale: row.expiresAt <= now,
        },
      ];
    }) ?? null
  );
}
