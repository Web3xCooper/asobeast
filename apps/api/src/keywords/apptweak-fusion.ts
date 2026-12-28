import {
  AppTweakFusedValue,
  AppTweakKeywordFusion,
  AppTweakOverride,
  AppTweakRankFusion,
  AppTweakRankPoint,
  AppTweakRankValue,
  normalizeText,
  storefrontLanguage,
  toDifficulty100,
  toVolume,
  utcDayOf,
} from '@asobeast/shared';
import { FusionKeyword, SavedSnapshot } from './apptweak-snapshots';

interface NativeValue<T> {
  value: T | null;
  date: Date | null;
}

interface Candidate<T> {
  value: T | null;
  snapshot: SavedSnapshot;
  override: AppTweakOverride | null;
}

function day(date: Date | null | undefined): string | null {
  return date ? utcDayOf(date) : null;
}

function candidate<T>(
  snapshot: SavedSnapshot | undefined,
  value: T | null,
  adopt = true,
): Candidate<T> | undefined {
  if (!snapshot) return undefined;
  const override = adopt ? snapshot.overrides[0] : undefined;
  return {
    value,
    snapshot,
    override: override
      ? { ...override, adoptedAt: override.adoptedAt.toISOString() }
      : null,
  };
}

function fuse<T>(
  native: NativeValue<T>,
  external: Candidate<T> | undefined,
  now: Date,
  usable: (value: T) => boolean = () => true,
): AppTweakFusedValue<T> {
  const nativeMissing = native.value === null;
  const appTweakValue = external?.value ?? null;
  const available = appTweakValue !== null && usable(appTweakValue);
  const override = available ? (external?.override ?? null) : null;
  const useExternal = available && (override !== null || nativeMissing);
  const nativeDataDate = nativeMissing ? null : day(native.date);
  const appTweakDataDate = day(external?.snapshot.dataDate);
  const appTweakStale = external ? external.snapshot.expiresAt <= now : false;
  return {
    value: useExternal ? appTweakValue : native.value,
    nativeMissing,
    source: useExternal
      ? override
        ? 'apptweak_override'
        : 'apptweak_gap_fill'
      : nativeMissing
        ? 'none'
        : 'native',
    dataDate: useExternal ? appTweakDataDate : nativeDataDate,
    stale: useExternal && appTweakStale,
    nativeValue: native.value,
    nativeDataDate,
    appTweakValue,
    appTweakDataDate,
    appTweakStale,
    appTweakSnapshotId: external?.snapshot.id ?? null,
    override,
  };
}

interface NativeMetric {
  traffic: number | null;
  difficulty: number | null;
  date: Date;
}

interface NativeRank {
  position: number | null;
  date: Date;
}

function numericValue(snapshot: SavedSnapshot | undefined): number | null {
  const value = snapshot?.value;
  return typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 100
    ? value
    : null;
}

function externalRank(
  snapshot: SavedSnapshot | undefined,
): AppTweakRankValue | null {
  const value = snapshot?.value;
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  if (value.state === 'no_data' || value.state === 'unranked') {
    return { state: value.state, position: null };
  }
  const position = value.position;
  if (
    value.state !== 'ranked' ||
    typeof position !== 'number' ||
    !Number.isInteger(position) ||
    position < 1 ||
    position > 500
  )
    return null;
  return { state: 'ranked', position };
}

const usableRank = (value: AppTweakRankValue): boolean =>
  value.state !== 'no_data';

function hasRankOverride(snapshot: SavedSnapshot): boolean {
  const value = externalRank(snapshot);
  return snapshot.overrides.length > 0 && value !== null && usableRank(value);
}

function fusedRank(
  native: NativeRank | undefined,
  snapshot: SavedSnapshot | undefined,
  now: Date,
  adopt = true,
): AppTweakRankFusion {
  const value: AppTweakRankValue | null = !native
    ? null
    : native.position === null
      ? { state: 'unranked', position: null }
      : { state: 'ranked', position: native.position };
  return fuse(
    { value, date: native?.date ?? null },
    candidate(snapshot, externalRank(snapshot), adopt),
    now,
    usableRank,
  );
}

const keyOf = (
  keyword: FusionKeyword,
  appId: string | null,
  metric: SavedSnapshot['metric'],
): string =>
  JSON.stringify([keyword.country, normalizeText(keyword.text), appId, metric]);

const marketKey = (
  { country, text }: FusionKeyword,
  metric: SavedSnapshot['metric'],
): string => JSON.stringify([country, normalizeText(text), metric === 'rank']);

function preferredMarket(a: SavedSnapshot, b: SavedSnapshot): number {
  const language = storefrontLanguage(a.country);
  const languageOrder =
    Number(b.language === language) - Number(a.language === language);
  const deviceOrder = Number(a.device === 'ipad') - Number(b.device === 'ipad');
  return languageOrder || deviceOrder || a.language.localeCompare(b.language);
}

export class AppTweakFusion {
  private readonly cells = new Map<string, SavedSnapshot[]>();

  constructor(
    snapshots: readonly SavedSnapshot[],
    private readonly now = new Date(),
  ) {
    const markets = new Map<string, SavedSnapshot>();
    for (const row of snapshots) {
      if (row.keyword === null) continue;
      const key = marketKey(
        { country: row.country, text: row.keyword },
        row.metric,
      );
      const previous = markets.get(key);
      if (!previous || preferredMarket(row, previous) < 0)
        markets.set(key, row);
    }
    for (const row of snapshots) {
      if (row.keyword === null) continue;
      const keyword = { country: row.country, text: row.keyword };
      const market = markets.get(marketKey(keyword, row.metric));
      if (market?.language !== row.language || market.device !== row.device)
        continue;
      const key = keyOf(keyword, row.appId, row.metric);
      const cell = this.cells.get(key) ?? [];
      cell.push(row);
      this.cells.set(key, cell);
    }
  }

  metrics(
    keyword: FusionKeyword,
    native: NativeMetric | undefined,
  ): AppTweakKeywordFusion {
    const read = (
      metric: 'volume' | 'difficulty',
      nativeValue: number | null,
    ) => {
      const rows = this.cells.get(keyOf(keyword, null, metric)) ?? [];
      const snapshot =
        rows.find(
          (row) => row.overrides.length && numericValue(row) !== null,
        ) ?? rows[0];
      return fuse(
        { value: nativeValue, date: native?.date ?? null },
        candidate(snapshot, numericValue(snapshot)),
        this.now,
      );
    };
    return {
      volume: read(
        'volume',
        native?.traffic == null ? null : toVolume(native.traffic),
      ),
      difficulty: read(
        'difficulty',
        native?.difficulty == null ? null : toDifficulty100(native.difficulty),
      ),
    };
  }

  rank(
    keyword: FusionKeyword,
    appId: string,
    native: NativeRank | undefined,
  ): AppTweakRankFusion {
    const rows = this.ranks(keyword, appId);
    const latest = rows[0];
    const latestDay = day(latest?.dataDate);
    const adopted =
      latestDay && (!native || day(native.date) === latestDay)
        ? rows.find(
            (row) => day(row.dataDate) === latestDay && hasRankOverride(row),
          )
        : undefined;
    return fusedRank(native, adopted || latest, this.now, Boolean(adopted));
  }

  rankPoints(
    keyword: FusionKeyword,
    appId: string,
    native: readonly NativeRank[],
  ): AppTweakRankPoint[] {
    const nativeDays = new Map(native.map((row) => [utcDayOf(row.date), row]));
    const days = new Map<string, SavedSnapshot>();
    for (const snapshot of this.ranks(keyword, appId)) {
      if (!snapshot.dataDate) continue;
      const date = utcDayOf(snapshot.dataDate);
      if (!days.has(date) || hasRankOverride(snapshot))
        days.set(date, snapshot);
    }
    return [...days]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, snapshot]) => ({
        date,
        ...fusedRank(nativeDays.get(date), snapshot, this.now),
      }));
  }

  private ranks(keyword: FusionKeyword, appId: string): SavedSnapshot[] {
    return this.cells.get(keyOf(keyword, appId, 'rank')) ?? [];
  }
}
