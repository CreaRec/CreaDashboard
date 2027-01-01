import { afterEach, describe, expect, it } from 'vitest';
import {
  getSyncFailingMinConsecutive,
  getSyncHealthThresholdHours,
} from './types';

describe('sync health env config', () => {
  const keys = [
    'SYNC_FAILING_MIN_CONSECUTIVE',
    'SYNC_HEALTH_THRESHOLD_HOURS_SMT',
    'SYNC_HEALTH_THRESHOLD_HOURS_WATER',
    'SYNC_HEALTH_THRESHOLD_HOURS_CHAMPION',
    'SYNC_HEALTH_THRESHOLD_HOURS_ATMOS',
    'SYNC_HEALTH_THRESHOLD_HOURS_RESTRICTIONS',
  ] as const;

  const previous = Object.fromEntries(
    keys.map((key) => [key, process.env[key]])
  );

  afterEach(() => {
    for (const key of keys) {
      const value = previous[key];
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  });

  it('uses documented defaults', () => {
    for (const key of keys) {
      delete process.env[key];
    }

    expect(getSyncFailingMinConsecutive()).toBe(3);
    expect(getSyncHealthThresholdHours('smt')).toBe(6);
    expect(getSyncHealthThresholdHours('water')).toBe(24);
    expect(getSyncHealthThresholdHours('champion')).toBe(48);
    expect(getSyncHealthThresholdHours('atmos')).toBe(48);
    expect(getSyncHealthThresholdHours('restrictions')).toBe(48);
  });

  it('reads overrides from env', () => {
    process.env.SYNC_FAILING_MIN_CONSECUTIVE = '5';
    process.env.SYNC_HEALTH_THRESHOLD_HOURS_SMT = '12';

    expect(getSyncFailingMinConsecutive()).toBe(5);
    expect(getSyncHealthThresholdHours('smt')).toBe(12);
  });
});
