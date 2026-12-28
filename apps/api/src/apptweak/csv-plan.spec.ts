import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { APPTWEAK_CSV_BYTES } from '@asobeast/shared';
import { CsvPlan } from './csv-plan';
import { csvFiles } from './csv-upload';

const uploadFixture = (name: string) => ({
  originalname: name,
  buffer: readFileSync(
    join(__dirname, '../../test/fixtures/apptweak-csv', name),
  ),
});

const today = new Date('2026-12-28T00:00:00Z');
const target = { id: 'app-a', store: 'APP_STORE', storeAppId: '123' } as const;

async function fromExport() {
  const plan = new CsvPlan(target, today);
  const files = await csvFiles([uploadFixture('export.zip')]);
  for (const file of files) plan.add(file);
  return plan;
}

it('recognizes the five real BOM headers and identifies all eleven skipped exports', async () => {
  const plan = await fromExport();
  expect(
    plan.files.filter((file) => !file.skipped).map((file) => file.category),
  ).toEqual([
    'condensed_keywords_v4',
    'keywords_rankings',
    'keywords_stats_v2',
    'keywords_volume_history_v2',
    'search_ads_sov',
  ]);
  expect(
    plan.files.filter((file) => file.skipped).map((file) => file.category),
  ).toEqual([
    'analytics',
    'category_rankings_v2',
    'featured_content',
    'featured_today',
    'monthly_active_users',
    'overview',
    'reviews',
    'reviews_stats',
    'search_ads_term',
    'similar_apps',
    'timeline',
  ]);
  expect(plan.totals).toEqual({
    metrics: 7,
    rankings: 3,
    suggestions: 1,
    newKeywords: 0,
  });
  const ads = plan.files.find((file) => file.category === 'search_ads_sov');
  expect(ads).toMatchObject({ ignoredRows: 1, suggestions: 1 });
  expect(ads?.ignoredColumns).toEqual(
    expect.arrayContaining(['Main App Name', 'Last 90 days SOV (%)']),
  );
});

it('keeps historical days and uses the selected app rather than the bidding app', async () => {
  const plan = await fromExport();
  const snapshots = plan.snapshots();
  const find = (metric: string, keyword: string | null) =>
    snapshots.filter(
      ({ cell }) => cell.metric === metric && cell.keyword === keyword,
    );
  expect(
    find('volume', 'habit plan').map(({ date, value }) => [
      date?.toISOString().slice(0, 10),
      value,
    ]),
  ).toEqual([
    ['2026-12-28', 31],
    ['2026-12-24', 22],
    ['2026-12-25', 29],
  ]);
  expect(
    find('rank', 'habit plan').map(({ cell, value }) => [cell.appId, value]),
  ).toEqual([
    ['app-a', { state: 'ranked', position: 9 }],
    ['app-a', { state: 'unranked', position: null }],
    ['app-a', { state: 'no_data', position: null }],
  ]);
  expect(find('difficulty', 'focus timer')[0]?.cell.market).toMatchObject({
    country: 'gb',
    language: 'en',
    device: 'ipad',
  });
  expect(find('suggested_keywords', null)[0]).toMatchObject({
    cell: { appId: 'app-a' },
    value: [{ keyword: 'daily routine' }],
  });
  expect([...plan.keywords.values()].map(({ keyword }) => keyword)).toEqual([
    'habit plan',
    'focus timer',
    'daily routine',
  ]);
});

it('recognizes a renamed standalone CSV and ignores an unknown header', async () => {
  const plan = new CsvPlan(target, today);
  const data = {
    ...uploadFixture('keywords_stats_v2.csv'),
    originalname: 'renamed.csv',
  };
  for (const file of await csvFiles([
    data,
    { originalname: 'unknown.csv', buffer: Buffer.from('Column\nvalue') },
  ]))
    plan.add(file);
  expect(
    plan.files.map(({ category, skipped }) => [category, skipped]),
  ).toEqual([
    ['keywords_stats_v2', false],
    ['unknown', true],
  ]);
});

it.each(['unsafe-path.zip', 'entry-limit.zip', 'size-limit.zip'])(
  'rejects unsafe or oversized ZIP %s',
  async (name) => {
    await expect(csvFiles([uploadFixture(name)])).rejects.toMatchObject({
      code: 'INVALID_CSV',
    });
  },
);

it('rejects oversized uploads and malformed UTF-8', async () => {
  await expect(
    csvFiles([
      {
        originalname: 'large.csv',
        buffer: Buffer.alloc(APPTWEAK_CSV_BYTES + 1),
      },
    ]),
  ).rejects.toMatchObject({ code: 'INVALID_CSV' });
  const plan = new CsvPlan(target, today);
  expect(() =>
    plan.add({ originalname: 'broken.csv', buffer: Buffer.from([0xff, 0xfd]) }),
  ).toThrow('INVALID_CSV');
});
