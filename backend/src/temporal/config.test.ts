import { afterEach, describe, expect, it } from 'vitest';
import { getTemporalRetentionDays } from './config';

describe('getTemporalRetentionDays', () => {
  const previous = process.env.TEMPORAL_RETENTION_DAYS;

  afterEach(() => {
    if (previous === undefined) {
      delete process.env.TEMPORAL_RETENTION_DAYS;
    } else {
      process.env.TEMPORAL_RETENTION_DAYS = previous;
    }
  });

  it('defaults to 14 days', () => {
    delete process.env.TEMPORAL_RETENTION_DAYS;
    expect(getTemporalRetentionDays()).toBe(14);
  });

  it('parses a positive integer from env', () => {
    process.env.TEMPORAL_RETENTION_DAYS = '21';
    expect(getTemporalRetentionDays()).toBe(21);
  });

  it('rejects invalid values', () => {
    process.env.TEMPORAL_RETENTION_DAYS = '0';
    expect(() => getTemporalRetentionDays()).toThrow(/positive integer/);
  });
});
