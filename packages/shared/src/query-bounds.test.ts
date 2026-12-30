import { describe, expect, it } from 'vitest';

import { isUtcCalendarDate, QUERY_BOUNDS } from './query-bounds';

describe('QUERY_BOUNDS', () => {
  it('lets one bulk change cover every listed action', () => {
    expect(QUERY_BOUNDS.actionBulkIds.max).toBeGreaterThanOrEqual(
      QUERY_BOUNDS.actionsLimit.max,
    );
  });

  it('lets one bulk mark cover every listed review', () => {
    expect(QUERY_BOUNDS.reviewBulkIds.max).toBeGreaterThanOrEqual(
      QUERY_BOUNDS.reviewsLimit.max,
    );
  });
});

describe('isUtcCalendarDate', () => {
  it.each(['2024-02-29', '2026-12-31'])('accepts %s', (value) => {
    expect(isUtcCalendarDate(value)).toBe(true);
  });

  it.each(['2026-2-01', '2026-13-01', '2026-02-29', '2026-04-31'])(
    'rejects %s',
    (value) => {
      expect(isUtcCalendarDate(value)).toBe(false);
    },
  );
});
