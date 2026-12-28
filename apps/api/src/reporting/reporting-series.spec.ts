import type { ReportConfig } from '@asobeast/shared';
import { rollupFacts } from './reporting-series';
import { consoleMeasurements } from './store-console.adapter';

const config: ReportConfig = {
  metrics: ['conversion', 'downloads'],
  aggregation: 'avg',
  dimensions: ['country'],
  filters: {},
};

function observation(country: string, gets: number, pageViews: number) {
  return {
    dimensions: { country },
    values: consoleMeasurements(
      {
        gets,
        pageViews,
        pageType: 'productPage',
        impressions: 100,
        sourceType: 'all',
      },
      false,
    ),
  };
}

describe('reporting rollups', () => {
  it('weights conversion by page views within each group and across all groups', () => {
    const facts = [
      observation('us', 1, 2),
      observation('us', 20, 100),
      observation('gb', 5, 10),
    ];
    const result = rollupFacts({ facts, truncated: false }, config);
    expect(result.totals).toEqual({ conversion: 26 / 112, downloads: 26 / 3 });
    expect(result.rows).toContainEqual({
      dimensions: { country: 'us' },
      values: { conversion: 21 / 102, downloads: 21 / 2 },
    });
  });

  it('keeps an empty source and a zero denominator distinct from measured zero downloads', () => {
    expect(rollupFacts({ facts: [], truncated: false }, config)).toEqual({
      totals: { conversion: null, downloads: null },
      rows: [],
      truncated: false,
    });
    expect(
      rollupFacts(
        { facts: [observation('us', 0, 0)], truncated: false },
        config,
      ).totals,
    ).toEqual({ conversion: null, downloads: 0 });
    expect(
      rollupFacts(
        { facts: [observation('us', 0, 100)], truncated: false },
        config,
      ).totals.conversion,
    ).toBe(0);
  });

  it('uses Play visitors for impressions without treating ads and referrals as paid downloads', () => {
    const referrer = consoleMeasurements(
      {
        gets: 6,
        pageViews: 45,
        pageType: 'productPage',
        impressions: 0,
        sourceType: 'referrer',
      },
      true,
    );
    expect(referrer).toMatchObject({
      impressions: 45,
      paid: undefined,
      organic: undefined,
    });
  });
});
