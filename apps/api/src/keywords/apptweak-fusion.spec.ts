import { AppTweakFusion } from './apptweak-fusion';
import { projectComparisonRow } from './apptweak-keyword-read';
import { SavedSnapshot } from './apptweak-snapshots';

const date = new Date('2026-12-25');
const now = new Date('2026-12-28');
const keyword = { text: 'vpn', country: 'us' };
const native = { traffic: 2, difficulty: null, date };

function snapshot(fields: Partial<SavedSnapshot> = {}): SavedSnapshot {
  return {
    id: 'snapshot',
    appId: null,
    store: 'APP_STORE',
    country: 'us',
    language: 'en',
    device: 'iphone',
    keyword: 'vpn',
    metric: 'volume',
    dataDate: date,
    fetchedAt: date,
    expiresAt: now,
    value: 70,
    overrides: [],
    ...fields,
  };
}

function rank(fields: Partial<SavedSnapshot> = {}): SavedSnapshot {
  return snapshot({
    appId: 'app',
    metric: 'rank',
    value: { state: 'ranked', position: 5 },
    ...fields,
  });
}

const adopted = { id: 'override', snapshotId: 'snapshot', adoptedAt: now };

describe('AppTweakFusion', () => {
  it('prefers usable native values per field, even zero, retaining an expired comparison', () => {
    const fusion = new AppTweakFusion(
      [
        snapshot(),
        snapshot({ id: 'difficulty', metric: 'difficulty', value: 45 }),
      ],
      now,
    );
    expect(fusion.metrics(keyword, { ...native, traffic: 0 })).toMatchObject({
      volume: {
        value: 0,
        nativeMissing: false,
        source: 'native',
        stale: false,
        appTweakValue: 70,
        appTweakStale: true,
      },
      difficulty: {
        value: 45,
        nativeMissing: true,
        source: 'apptweak_gap_fill',
        dataDate: '2026-12-25',
        stale: true,
        nativeValue: null,
      },
    });
  });

  it('fills a configured keyword without a native metric and marks the other field missing', () => {
    const fusion = new AppTweakFusion(
      [snapshot({ expiresAt: new Date('2026-12-29') })],
      now,
    );
    expect(fusion.metrics(keyword, undefined)).toMatchObject({
      volume: {
        value: 70,
        nativeMissing: true,
        source: 'apptweak_gap_fill',
        stale: false,
      },
      difficulty: { value: null, source: 'none', nativeMissing: true },
    });
  });

  it('pins an override to the adopted snapshot and restores native when it is removed', () => {
    const latest = snapshot({ id: 'new', value: 95 });
    const active = new AppTweakFusion(
      [latest, snapshot({ overrides: [adopted] })],
      now,
    );
    expect(active.metrics(keyword, native).volume).toMatchObject({
      value: 70,
      source: 'apptweak_override',
      nativeValue: 20,
      appTweakSnapshotId: 'snapshot',
      override: {
        id: 'override',
        snapshotId: 'snapshot',
        adoptedAt: now.toISOString(),
      },
    });
    expect(
      new AppTweakFusion([latest], now).metrics(keyword, native).volume,
    ).toMatchObject({
      value: 20,
      source: 'native',
      appTweakValue: 95,
      override: null,
    });
  });

  it('does not use a null metric, provider no-data or 501 as a usable value', () => {
    const noData = rank({
      value: { state: 'no_data', position: null },
      overrides: [adopted],
    });
    const phantomRank = rank({ value: { state: 'ranked', position: 501 } });
    const fusion = new AppTweakFusion(
      [snapshot({ value: null, overrides: [adopted] }), noData],
      now,
    );
    expect(fusion.metrics(keyword, undefined).volume).toMatchObject({
      value: null,
      source: 'none',
      override: null,
    });
    expect(fusion.rank(keyword, 'app', undefined)).toMatchObject({
      value: null,
      source: 'none',
      nativeMissing: true,
      appTweakValue: { state: 'no_data', position: null },
      override: null,
    });
    expect(
      new AppTweakFusion([phantomRank], now).rank(keyword, 'app', undefined)
        .value,
    ).toBeNull();
  });

  it('distinguishes checked unranked from missing and overlays only the adopted UTC rank day', () => {
    const earlier = new Date('2026-12-24');
    const other = rank({
      id: 'other',
      dataDate: earlier,
      value: { state: 'unranked', position: null },
    });
    const check = { date, position: null };
    const fusion = new AppTweakFusion(
      [rank({ overrides: [adopted] }), other],
      now,
    );
    expect(
      fusion.rank(keyword, 'app', { date: now, position: 8 }),
    ).toMatchObject({ source: 'native', value: { position: 8 } });
    expect(fusion.rankPoints(keyword, 'app', [check])).toMatchObject([
      {
        date: '2026-12-24',
        value: { state: 'unranked', position: null },
        nativeMissing: true,
        source: 'apptweak_gap_fill',
      },
      {
        date: '2026-12-25',
        value: { state: 'ranked', position: 5 },
        nativeMissing: false,
        nativeValue: { state: 'unranked', position: null },
        source: 'apptweak_override',
      },
    ]);
    expect(
      new AppTweakFusion([rank()], now).rank(keyword, 'app', check),
    ).toMatchObject({
      value: { state: 'unranked', position: null },
      nativeMissing: false,
      source: 'native',
    });
  });

  it('keeps an older calibration on its own UTC day when an external check is newer', () => {
    const newest = rank({
      id: 'new',
      dataDate: now,
      value: { state: 'ranked', position: 9 },
    });
    const fusion = new AppTweakFusion(
      [newest, rank({ overrides: [adopted] })],
      now,
    );
    const nativeCheck = { date, position: 12 };
    expect(fusion.rank(keyword, 'app', nativeCheck)).toMatchObject({
      source: 'native',
      value: { position: 12 },
      appTweakValue: { position: 9 },
      override: null,
    });
    expect(fusion.rank(keyword, 'app', undefined)).toMatchObject({
      source: 'apptweak_gap_fill',
      value: { position: 9 },
      dataDate: '2026-12-28',
    });
    expect(fusion.rankPoints(keyword, 'app', [nativeCheck])).toMatchObject([
      {
        date: '2026-12-25',
        source: 'apptweak_override',
        value: { position: 5 },
      },
      {
        date: '2026-12-28',
        source: 'apptweak_gap_fill',
        value: { position: 9 },
      },
    ]);
  });

  it('only calibrates a native check on the same UTC date, regardless of time of day', () => {
    const fusion = new AppTweakFusion([rank({ overrides: [adopted] })], now);
    expect(
      fusion.rank(keyword, 'app', {
        date: new Date('2026-12-25T23:59:59Z'),
        position: 12,
      }),
    ).toMatchObject({
      source: 'apptweak_override',
      value: { position: 5 },
      nativeValue: { position: 12 },
    });
    expect(
      fusion.rank(keyword, 'app', {
        date: new Date('2026-12-24'),
        position: 12,
      }),
    ).toMatchObject({
      source: 'native',
      value: { position: 12 },
      override: null,
    });
  });

  it('keeps language and device variants separate and does not borrow from other countries', () => {
    const fusion = new AppTweakFusion(
      [
        snapshot({ language: 'es', device: 'ipad', overrides: [adopted] }),
        snapshot({ id: 'default-market', value: 44 }),
        snapshot({ metric: 'difficulty', language: 'es', device: 'ipad' }),
        snapshot({ country: 'de', language: 'de', value: 90 }),
      ],
      now,
    );
    expect(fusion.metrics(keyword, undefined)).toMatchObject({
      volume: { value: 44, override: null },
      difficulty: { value: null },
    });
    expect(
      fusion.metrics({ ...keyword, country: 'gb' }, undefined).volume.value,
    ).toBeNull();
  });

  it('projects effective values for private analysis without altering the original row', () => {
    const fusion = new AppTweakFusion(
      [snapshot(), rank({ appId: 'rival' })],
      now,
    );
    const row = {
      keywordId: 'kw',
      country: 'us',
      text: 'vpn',
      you: null,
      positions: { rival: null },
      gap: false,
      traffic: null,
      difficulty: null,
      unchecked: ['app', 'rival'],
      appTweak: {
        metrics: fusion.metrics(keyword, undefined),
        ranks: {
          app: fusion.rank(keyword, 'app', undefined),
          rival: fusion.rank(keyword, 'rival', undefined),
        },
      },
    };
    expect(projectComparisonRow(row, 'app')).toMatchObject({
      gap: true,
      traffic: 7,
      positions: { rival: 5 },
      unchecked: ['app'],
    });
    expect(row).toMatchObject({
      gap: false,
      traffic: null,
      positions: { rival: null },
    });
  });
});
