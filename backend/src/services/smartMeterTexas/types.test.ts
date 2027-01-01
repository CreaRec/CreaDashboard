import { afterEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_INTERVAL_LOOKBACK_DAYS,
  DEFAULT_ODR_MAX_WAIT_MS,
  DEFAULT_ODR_MIN_INTERVAL_HOURS,
  DEFAULT_ODR_POLL_INTERVAL_MS,
  getIntervalLookbackDays,
  getOdrMaxPolls,
  getOdrMaxWaitMs,
  getOdrMinIntervalHours,
  getOdrPollIntervalMs,
} from './types';

describe('SMT config helpers', () => {
  afterEach(() => {
    delete process.env.SMT_ODR_MIN_INTERVAL_HOURS;
    delete process.env.SMT_ODR_MAX_WAIT_MS;
    delete process.env.SMT_ODR_POLL_INTERVAL_MS;
    delete process.env.SMT_INTERVAL_LOOKBACK_DAYS;
  });

  it('uses documented defaults', () => {
    expect(getOdrMinIntervalHours()).toBe(DEFAULT_ODR_MIN_INTERVAL_HOURS);
    expect(getOdrMaxWaitMs()).toBe(DEFAULT_ODR_MAX_WAIT_MS);
    expect(getOdrPollIntervalMs()).toBe(DEFAULT_ODR_POLL_INTERVAL_MS);
    expect(getIntervalLookbackDays()).toBe(DEFAULT_INTERVAL_LOOKBACK_DAYS);
    expect(getOdrMaxPolls()).toBe(13);
  });

  it('derives ODR poll count from wait budget and interval', () => {
    process.env.SMT_ODR_MAX_WAIT_MS = '60000';
    process.env.SMT_ODR_POLL_INTERVAL_MS = '15000';
    expect(getOdrMaxPolls()).toBe(5);
  });
});
