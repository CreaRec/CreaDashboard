import { describe, expect, it } from 'vitest';
import { parseLocalDate } from '../../lib/timezone';
import { buildMonthDailySeries } from './coverage';

describe('waterSmart coverage', () => {
  it('builds a full-month series with null gaps for missing provider days', () => {
    const series = buildMonthDailySeries(parseLocalDate('2026-12-01'), [
      { date: parseLocalDate('2026-12-08'), gallons: 10 },
      { date: parseLocalDate('2026-12-23'), gallons: 20 },
      { date: parseLocalDate('2026-12-26'), gallons: 30 },
    ]);

    expect(series.month).toBe('2026-12');
    expect(series.daysInMonth).toBe(31);
    expect(series.daysWithData).toBe(3);
    expect(series.readings[8].gallons).toBeNull();
    expect(series.readings[7].gallons).toBe(10);
    expect(series.readings[25].gallons).toBe(30);
  });
});
