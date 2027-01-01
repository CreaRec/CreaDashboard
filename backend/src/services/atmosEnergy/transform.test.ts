import { describe, expect, it } from 'vitest';
import {
  billingHistoryHtml,
  buildMonthlyXlsBuffer,
  buildRecentMonthlyXlsBuffer,
  recentBillingHistoryHtml,
} from '../../mocks/atmosResponses';
import {
  estimateCost,
  mergeMonthlyAndBilling,
  parseBillingHistoryFromHtml,
  parseMonthlyXls,
} from './transform';

describe('atmosEnergy transform', () => {
  it('parses monthly XLS rows', () => {
    const buffer = buildMonthlyXlsBuffer();
    const readings = parseMonthlyXls(buffer);

    expect(readings).toHaveLength(3);
    expect(readings[0].consumption).toBe(42.5);
    expect(readings[0].month.toISOString()).toBe('2026-04-01T00:00:00.000Z');
    expect(readings[2].consumption).toBe(9.8);
  });

  it('parses Due Date rows from #BillingHistoryTable only', () => {
    const entries = parseBillingHistoryFromHtml(billingHistoryHtml);

    expect(entries).toHaveLength(3);
    expect(entries[0].amountUsd).toBe(87.42);
    expect(entries[0].dueDate.toISOString()).toBe('2026-04-30T00:00:00.000Z');
    expect(entries[2].amountUsd).toBe(38.95);
    expect(entries.some((entry) => entry.amountUsd === 999.99)).toBe(false);
  });

  it('ignores payment tables and HTML without BillingHistoryTable', () => {
    const paymentOnly = `<table id="PaymentHistoryTable"><tr><td>01/13/2027</td><td>$184.95</td></tr></table>`;
    expect(parseBillingHistoryFromHtml(paymentOnly)).toEqual([]);
  });

  it('merges monthly consumption with billing amounts by Charge Date near Due Date', () => {
    const buffer = buildMonthlyXlsBuffer();
    const monthlyReadings = parseMonthlyXls(buffer);
    const billingEntries = parseBillingHistoryFromHtml(billingHistoryHtml);

    const merged = mergeMonthlyAndBilling(monthlyReadings, billingEntries);

    expect(merged).toHaveLength(3);
    expect(merged[0]).toMatchObject({ consumption: 42.5, cost: 87.42 });
    expect(merged[0].month.toISOString()).toBe('2026-04-01T00:00:00.000Z');
    expect(merged[2]).toMatchObject({ consumption: 9.8, cost: 38.95 });
  });

  it('assigns verified recent bills to Charge Date months (not Due Date months)', () => {
    const monthlyReadings = parseMonthlyXls(buildRecentMonthlyXlsBuffer());
    const billingEntries = parseBillingHistoryFromHtml(recentBillingHistoryHtml);
    const merged = mergeMonthlyAndBilling(monthlyReadings, billingEntries);

    expect(merged).toHaveLength(4);
    expect(merged.map((row) => row.month.toISOString().slice(0, 7))).toEqual([
      '2026-09',
      '2026-10',
      '2026-11',
      '2026-12',
    ]);

    expect(merged.find((row) => row.month.toISOString().startsWith('2026-12'))).toMatchObject({
      consumption: 75,
      cost: 184.95,
    });
    expect(merged.find((row) => row.month.toISOString().startsWith('2026-11'))).toMatchObject({
      consumption: 11,
      cost: 67.25,
    });
    expect(merged.find((row) => row.month.toISOString().startsWith('2026-10'))).toMatchObject({
      consumption: 8,
      cost: 55.06,
    });
    expect(merged.find((row) => row.month.toISOString().startsWith('2026-09'))).toMatchObject({
      consumption: 5,
      cost: 49.58,
    });
    expect(merged.some((row) => row.month.toISOString().startsWith('2027-01'))).toBe(false);
  });

  it('does not create months from unmatched due dates alone', () => {
    const monthlyReadings = parseMonthlyXls(buildRecentMonthlyXlsBuffer());
    const unmatched = [
      {
        dueDate: new Date(Date.UTC(2027, 5, 1)),
        amountUsd: 12.34,
      },
    ];

    const merged = mergeMonthlyAndBilling(monthlyReadings, unmatched);

    expect(merged).toHaveLength(4);
    expect(merged.every((row) => row.cost === 0)).toBe(true);
    expect(merged.some((row) => row.month.toISOString().startsWith('2027-06'))).toBe(false);
  });

  it('estimates cost when billing amount is missing', () => {
    const buffer = buildMonthlyXlsBuffer();
    const monthlyReadings = parseMonthlyXls(buffer);

    const merged = mergeMonthlyAndBilling(monthlyReadings, [], 1.25);

    expect(merged[0].cost).toBe(estimateCost(42.5, 1.25));
    expect(merged[2].cost).toBe(estimateCost(9.8, 1.25));
  });
});
