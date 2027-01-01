import { afterEach, describe, expect, it } from 'vitest';
import { getWaterStaleAfterDays, isWaterDataStale } from './types';

describe('waterSmart staleness', () => {
  afterEach(() => {
    delete process.env.WATER_STALE_AFTER_DAYS;
  });

  it('defaults stale threshold to 3 days', () => {
    expect(getWaterStaleAfterDays()).toBe(3);
  });

  it('marks data stale when last reading is older than threshold', () => {
    const now = new Date('2027-01-01T12:00:00.000Z');
    const lastDataDate = new Date('2026-12-26T12:00:00.000Z');

    expect(isWaterDataStale(lastDataDate, now, 3)).toBe(true);
    expect(isWaterDataStale(lastDataDate, now, 10)).toBe(false);
  });

  it('treats missing lastDataDate as stale', () => {
    expect(isWaterDataStale(null)).toBe(true);
  });
});
