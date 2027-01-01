import { afterEach, describe, expect, it } from 'vitest';
import { parseLocalDate } from '../../lib/timezone';
import {
  chunkDatesIntoRanges,
  getIntervalLookupDates,
  getIntervalSyncWindowDates,
  INTERVAL_FALLBACK_DAYS,
  resolveIntervalSyncRanges,
  SMT_INTERVAL_MAX_DAYS_PER_REQUEST,
} from './intervals';

describe('getIntervalLookupDates', () => {
  const today = parseLocalDate('2026-07-06');

  it('returns only the requested date when date param is provided', () => {
    expect(getIntervalLookupDates('2026-07-04', today)).toEqual([
      parseLocalDate('2026-07-04'),
    ]);
  });

  it('returns today and previous days when no date param is provided', () => {
    const dates = getIntervalLookupDates(null, today);

    expect(dates).toHaveLength(INTERVAL_FALLBACK_DAYS);
    expect(dates[0]).toEqual(today);
    expect(dates[1]).toEqual(parseLocalDate('2026-07-05'));
    expect(dates[2]).toEqual(parseLocalDate('2026-07-04'));
  });
});

describe('interval sync window', () => {
  const today = parseLocalDate('2026-07-06');

  afterEach(() => {
    delete process.env.SMT_INTERVAL_LOOKBACK_DAYS;
  });

  it('builds a rolling lookback that includes a late-published day', () => {
    const dates = getIntervalSyncWindowDates(5, today);

    expect(dates).toEqual([
      parseLocalDate('2026-07-06'),
      parseLocalDate('2026-07-05'),
      parseLocalDate('2026-07-04'),
      parseLocalDate('2026-07-03'),
      parseLocalDate('2026-07-02'),
    ]);
  });

  it('chunks ranges to the SMT per-request day cap', () => {
    const dates = getIntervalSyncWindowDates(10, today);
    const ranges = chunkDatesIntoRanges(dates, SMT_INTERVAL_MAX_DAYS_PER_REQUEST);

    expect(ranges).toEqual([
      {
        start: parseLocalDate('2026-06-27'),
        end: parseLocalDate('2026-07-03'),
      },
      {
        start: parseLocalDate('2026-07-04'),
        end: parseLocalDate('2026-07-06'),
      },
    ]);
  });

  it('uses one request for the default 5-day window', () => {
    expect(resolveIntervalSyncRanges(5, today)).toEqual([
      {
        start: parseLocalDate('2026-07-02'),
        end: parseLocalDate('2026-07-06'),
      },
    ]);
  });
});
