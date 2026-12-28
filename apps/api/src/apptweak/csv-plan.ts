import { parse } from 'csv-parse/sync';
import {
  type AppTweakCsvCategory,
  type AppTweakCsvCounts,
  type AppTweakCsvFile,
  type AppTweakMarket,
  type AppTweakRankValue,
  type Store,
} from '@asobeast/shared';
import { pairKey } from '../keywords/keyword-import';
import { checkKeywordText } from '../keywords/keywords.support';
import type { CsvUpload } from './csv-upload';
import { AppTweakError } from './errors';
import { marketKey, scopeKey, type Cell } from './fetch-plan';
import { marketOf } from './provider-market';
import { utcDay } from './provider-shapes';
import type { SnapshotValue } from './snapshot-values';

const core = {
  condensed_keywords_v4: [
    'App ID',
    'Date',
    'Volume',
    'Difficulty',
    'Rank',
    'Rank Status',
  ],
  keywords_rankings: ['App ID', 'Date', 'Rank', 'Rank Status'],
  keywords_stats_v2: ['App ID', 'Volume', 'Difficulty'],
  search_ads_sov: [
    'Bidding App ID',
    'Main App ID',
    'Date',
    'Volume',
    'Last 90 days SOV (%)',
  ],
  keywords_volume_history_v2: ['Date', 'Volume'],
};
type Category = keyof typeof core;
const common = ['Store', 'Device', 'Country Code', 'Language Code', 'Keyword'];
const other = {
  analytics: 'App Power',
  category_rankings_v2: 'Category ID',
  monthly_active_users: 'Monthly Active Users Estimates',
  overview: 'Metadata Type',
  reviews_stats: 'Average Rating',
  reviews: 'Body Length',
  timeline: 'Updated metadata',
  similar_apps: 'Similar App ID',
  featured_content: 'Group Title',
  featured_today: 'Story ID',
  search_ads_term: 'In Title',
};

interface Target {
  id: string;
  store: Store;
  storeAppId: string;
}

function categoryOf(header: string[], name: string): AppTweakCsvCategory {
  const has = (key: string) => header.includes(key);
  if (common.every(has)) {
    for (const category of Object.keys(core) as Category[]) {
      if (
        category === 'keywords_volume_history_v2' &&
        (has('App ID') || has('Bidding App ID'))
      )
        continue;
      if (core[category].every(has)) return category;
    }
  }
  const basename = name.split('/').at(-1)!.toLowerCase();
  const skipped = Object.keys(other) as (keyof typeof other)[];
  return (
    skipped.find((category) => has(other[category])) ??
    skipped.find((category) => basename.startsWith(category + '_')) ??
    'unknown'
  );
}

function score(text: string): number | null {
  return /^\d{1,3}(?:\.\d+)?$/.test(text) && Number(text) <= 100
    ? Number(text)
    : null;
}

function rankOf(text: string, status: string): AppTweakRankValue | null {
  const state = status.toLowerCase().replaceAll(/[_-]/g, ' ');
  if (['no data', 'not fetched', 'unknown', 'not checked'].includes(state))
    return { state: 'no_data', position: null };
  if (
    ['unranked', 'not ranked', 'out of range', 'not found'].includes(state) ||
    text === '501'
  )
    return { state: 'unranked', position: null };
  const position = Number(text);
  return /^\d{1,3}$/.test(text) && position > 0 && position <= 500
    ? { state: 'ranked', position }
    : null;
}

type Field = (name: string) => string;

function match(target: Target, category: Category, field: Field, today: Date) {
  const store = field('Store').toLowerCase().replaceAll(/[ _-]/g, '');
  const stores =
    target.store === 'APP_STORE'
      ? ['ios', 'itunes', 'appstore']
      : ['android', 'googleplay', 'playstore'];
  if (!stores.includes(store)) return;
  const id =
    category === 'search_ads_sov' ? field('Main App ID') : field('App ID');
  if (category !== 'keywords_volume_history_v2' && id !== target.storeAppId)
    return;
  const checked = checkKeywordText(field('Keyword'));
  if (!checked.ok) return;
  const day = field('Date');
  const date = category === 'keywords_stats_v2' ? today : new Date(day);
  if (
    category !== 'keywords_stats_v2' &&
    (!/^\d{4}-\d{2}-\d{2}$/.test(day) ||
      !Number.isFinite(+date) ||
      date.toISOString().slice(0, 10) !== day ||
      date.getUTCFullYear() < 2000)
  )
    return;
  try {
    const market = marketOf({
      store: target.store,
      country: field('Country Code'),
      device: field('Device').toLowerCase(),
      language: field('Language Code'),
    });
    return { market, date, keyword: checked.text };
  } catch {
    return;
  }
}

const counts = (): AppTweakCsvCounts => ({
  metrics: 0,
  rankings: 0,
  suggestions: 0,
  newKeywords: 0,
});

export class CsvPlan {
  readonly files: AppTweakCsvFile[] = [];
  readonly totals = counts();
  readonly keywords = new Map<
    string,
    { keyword: string; country: string; file: AppTweakCsvFile }
  >();
  private readonly values = new Map<string, SnapshotValue>();
  private readonly suggestions = new Map<
    string,
    { market: AppTweakMarket; words: Set<string> }
  >();
  private rows = 0;

  constructor(
    private readonly target: Target,
    private readonly today = utcDay(),
  ) {}

  snapshots(): SnapshotValue[] {
    return [
      ...this.values.values(),
      ...Array.from(this.suggestions.values(), ({ market, words }) => ({
        cell: this.cell(market, 'suggested_keywords', null),
        date: this.today,
        value: Array.from(words, (keyword) => ({ keyword })),
        empty: false,
      })),
    ];
  }

  add({ originalname: name, buffer }: CsvUpload): void {
    try {
      const text = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
      const options = {
        skip_empty_lines: true,
        trim: true,
        max_record_size: 65536,
      };
      const [header = []] = parse(text, { ...options, to: 1 });
      if (header.length > 256 || header.some((key) => key.length > 256))
        throw new AppTweakError('INVALID_CSV');
      const category = categoryOf(header, name);
      const skipped = !Object.hasOwn(core, category);
      const file: AppTweakCsvFile = {
        name,
        category,
        skipped,
        ignoredColumns: [],
        markets: [],
        ignoredRows: 0,
        ...counts(),
      };
      this.files.push(file);
      if (skipped) return;
      const kind = category as Category;
      const used = new Set([...common, ...core[kind]]);
      file.ignoredColumns = header.filter((column) => !used.has(column));
      if (kind === 'search_ads_sov')
        file.ignoredColumns.push('Bidding App ID', 'Last 90 days SOV (%)');
      const columns = new Map(header.map((field, index) => [field, index]));
      if (columns.size !== header.length || text.includes('\0'))
        throw new AppTweakError('INVALID_CSV');
      const markets = new Map<string, AppTweakMarket>();
      parse(text, {
        ...options,
        from: 2,
        on_record: (row: string[]) => {
          if (++this.rows > 100000) throw new AppTweakError('INVALID_CSV');
          const field = (key: string) =>
            (row[columns.get(key) ?? -1] ?? '').trim();
          const matched = match(this.target, kind, field, this.today);
          if (!matched || !this.record(file, kind, matched, field))
            file.ignoredRows++;
          else markets.set(marketKey(matched.market), matched.market);
          return null;
        },
      });
      file.markets = [...markets.values()];
    } catch {
      throw new AppTweakError('INVALID_CSV');
    }
  }

  private cell(
    market: AppTweakMarket,
    metric: Cell['metric'],
    keyword: string | null,
  ): Cell {
    const scoped = metric === 'rank' || metric === 'suggested_keywords';
    return {
      market,
      metric,
      keyword,
      appId: scoped ? this.target.id : null,
      storeAppId: scoped ? this.target.storeAppId : null,
    };
  }

  private record(
    file: AppTweakCsvFile,
    kind: Category,
    { keyword, date, market }: NonNullable<ReturnType<typeof match>>,
    field: Field,
  ): boolean {
    let usable = false;
    const add = (
      metric: Cell['metric'],
      value: number | AppTweakRankValue | null,
    ) => {
      if (value === null) return;
      usable = true;
      const cell = this.cell(market, metric, keyword);
      const key = JSON.stringify([scopeKey(cell, date), date]);
      if (this.values.has(key)) return;
      const counter = metric === 'rank' ? 'rankings' : 'metrics';
      this.values.set(key, {
        cell,
        date,
        value,
        raw: { csvCategory: kind },
        empty: typeof value !== 'number' && value.state === 'no_data',
      });
      file[counter]++;
      this.totals[counter]++;
    };
    if (kind !== 'keywords_rankings') add('volume', score(field('Volume')));
    if (kind === 'condensed_keywords_v4' || kind === 'keywords_stats_v2')
      add('difficulty', score(field('Difficulty')));
    if (kind === 'condensed_keywords_v4' || kind === 'keywords_rankings')
      add('rank', rankOf(field('Rank'), field('Rank Status')));
    if (kind === 'search_ads_sov') {
      usable = true;
      const key = marketKey(market);
      const group = this.suggestions.get(key) ?? {
        market,
        words: new Set<string>(),
      };
      if (!group.words.has(keyword)) {
        group.words.add(keyword);
        this.suggestions.set(key, group);
        this.totals.suggestions++;
        file.suggestions++;
      }
    }
    const key = pairKey(market.country, keyword);
    if (usable && !this.keywords.has(key))
      this.keywords.set(key, { keyword, country: market.country, file });
    if (this.values.size > 50000 || this.keywords.size > 5000)
      throw new AppTweakError('INVALID_CSV');
    return usable;
  }
}
