import { cacheKey, countsOf, planOf, type Candidate } from './fetch-plan';
import { fuse } from './fusion';
import { providerLanguage } from './provider-market';

const market = {
  store: 'APP_STORE',
  country: 'us',
  language: 'en-US',
  device: 'iphone',
} as const;
const kw = (
  keyword: string,
  metric: Candidate['metric'],
  native = false,
): Candidate => ({
  keyword,
  metric,
  native,
  market,
  appId: null,
  storeAppId: null,
  appIds: ['app'],
});

it('prices 10 keywords × two metrics as two credits in one request', () => {
  const cells = Array.from({ length: 10 }, (_, index) => [
    kw(`word ${index}`, 'volume'),
    kw(`word ${index}`, 'difficulty'),
  ]).flat();
  const plan = planOf(cells, new Map());
  expect(plan.credits).toBe(2);
  expect(plan.calls).toHaveLength(1);
  expect(plan.calls[0]!.query.keywords).toHaveLength(10);
  expect(
    planOf(
      [...cells, kw('extra word', 'volume'), kw('extra word', 'difficulty')],
      new Map(),
    ).credits,
  ).toBe(4);
});

it('partitions native skips, complete cache hits and partially cached upstream objects', () => {
  const fresh = kw('fresh', 'difficulty');
  const partialVolume = kw('partial', 'volume');
  const cached = new Map([
    [cacheKey(fresh), 'cached'],
    [cacheKey(partialVolume), 'partial'],
  ]);
  const cells = [
    kw('native', 'volume', true),
    fresh,
    partialVolume,
    kw('partial', 'difficulty'),
  ];
  const plan = planOf(cells, cached);
  expect(countsOf(plan)).toEqual({
    selectedObjectCount: 3,
    skippedNativeObjectCount: 1,
    cacheHitObjectCount: 1,
    upstreamObjectCount: 1,
    upstreamRequestCount: 1,
  });
  expect(plan.calls[0]!.query).toMatchObject({
    keywords: ['partial'],
    metrics: ['difficulty'],
  });
  expect(plan.hits).toHaveLength(2);
  expect(planOf(cells, cached, 'missing_only', true)).toMatchObject({
    credits: 2,
    forceExtra: 1,
    forceRefresh: true,
  });
  expect(planOf([fresh], cached, 'verify')).toMatchObject({
    credits: 0,
    calls: [],
  });
});

it('deduplicates market keywords and groups ranking calls without broadening the selected rectangle', () => {
  const rank = (appId: string, keyword: string): Candidate => ({
    ...kw(keyword, 'rank'),
    appId,
    storeAppId: appId,
    appIds: [appId],
  });
  const cells = [
    rank('first', 'alpha'),
    rank('second', 'alpha'),
    rank('first', 'beta'),
    rank('second', 'beta'),
    rank('third', 'alpha'),
  ];
  const plan = planOf(cells, new Map());
  expect(plan.credits).toBe(3);
  expect(plan.calls.map(({ query }) => query.apps)).toEqual([
    ['first', 'second'],
    ['third'],
  ]);
  expect(plan.calls[1]!.query.keywords).toEqual(['alpha']);
  const metric = kw('alpha', 'volume');
  expect(
    planOf([metric, { ...metric, appIds: ['other'] }], new Map()).calls[0]!
      .appIds,
  ).toEqual(['app', 'other']);
});

it('uses native first, allows adoption of an immutable candidate, and restores native precedence', () => {
  const native = { value: 17, dataDate: '2026-12-01' };
  const external = {
    id: 'pick',
    dataDate: '2026-12-02',
    value: 33,
    usable: true,
    stale: true,
  };
  const adopted = {
    id: 'override',
    snapshotId: 'pick',
    adoptedAt: '2026-12-03',
  };
  expect(fuse(native, external)).toMatchObject({
    source: 'native',
    value: 17,
    appTweakValue: 33,
    stale: false,
    appTweakStale: true,
  });
  expect(fuse(native, external, adopted)).toMatchObject({
    source: 'apptweak_override',
    value: 33,
    stale: true,
    override: adopted,
  });
  expect(fuse({ ...native, value: null }, external)).toMatchObject({
    source: 'apptweak_gap_fill',
    value: 33,
    nativeMissing: true,
  });
  expect(
    fuse({ ...native, value: null }, { ...external, usable: false }),
  ).toMatchObject({ source: 'none', value: null });
});

it('maps the provider-specific US language codes without changing Play English and Spanish', () => {
  expect(providerLanguage(market)).toBe('us');
  expect(providerLanguage({ ...market, language: 'es-US' })).toBe('sp');
  expect(
    providerLanguage({ ...market, store: 'GOOGLE_PLAY', device: 'android' }),
  ).toBe('en');
});
