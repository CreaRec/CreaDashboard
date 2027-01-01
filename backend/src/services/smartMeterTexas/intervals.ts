import { addLocalDays, parseLocalDate, todayLocal } from '../../lib/timezone';
import {
  DEFAULT_INTERVAL_LOOKBACK_DAYS,
  getIntervalLookbackDays,
  SMT_INTERVAL_MAX_DAYS_PER_REQUEST,
} from './types';

export const INTERVAL_FALLBACK_DAYS = 7;

export type IntervalDateRange = {
  start: Date;
  end: Date;
};

export function getIntervalLookupDates(
  dateParam: string | null,
  today: Date = todayLocal()
): Date[] {
  if (dateParam) {
    return [parseLocalDate(dateParam)];
  }

  const dates: Date[] = [];
  let date = today;

  for (let index = 0; index < INTERVAL_FALLBACK_DAYS; index += 1) {
    dates.push(date);
    date = addLocalDays(date, -1);
  }

  return dates;
}

/** Rolling window of local calendar days ending at `today` (inclusive). Newest first. */
export function getIntervalSyncWindowDates(
  lookbackDays: number = getIntervalLookbackDays(),
  today: Date = todayLocal()
): Date[] {
  const days = Math.max(1, Math.floor(lookbackDays));
  const dates: Date[] = [];

  for (let index = 0; index < days; index += 1) {
    dates.push(addLocalDays(today, -index));
  }

  return dates;
}

/**
 * Chunk consecutive dates into inclusive ranges that fit SMT's per-request day cap.
 * Input order does not matter; ranges are returned oldest → newest.
 */
export function chunkDatesIntoRanges(
  dates: Date[],
  maxDaysPerRequest: number = SMT_INTERVAL_MAX_DAYS_PER_REQUEST
): IntervalDateRange[] {
  if (dates.length === 0) {
    return [];
  }

  const maxDays = Math.max(1, Math.floor(maxDaysPerRequest));
  const sorted = [...dates].sort((left, right) => left.getTime() - right.getTime());
  const ranges: IntervalDateRange[] = [];

  let rangeStart = sorted[0];
  let rangeEnd = sorted[0];
  let daysInRange = 1;

  for (let index = 1; index < sorted.length; index += 1) {
    if (daysInRange < maxDays) {
      rangeEnd = sorted[index];
      daysInRange += 1;
      continue;
    }

    ranges.push({ start: rangeStart, end: rangeEnd });
    rangeStart = sorted[index];
    rangeEnd = sorted[index];
    daysInRange = 1;
  }

  ranges.push({ start: rangeStart, end: rangeEnd });
  return ranges;
}

export function resolveIntervalSyncRanges(
  lookbackDays: number = getIntervalLookbackDays(),
  today: Date = todayLocal(),
  maxDaysPerRequest: number = SMT_INTERVAL_MAX_DAYS_PER_REQUEST
): IntervalDateRange[] {
  return chunkDatesIntoRanges(
    getIntervalSyncWindowDates(lookbackDays, today),
    maxDaysPerRequest
  );
}

export { DEFAULT_INTERVAL_LOOKBACK_DAYS, SMT_INTERVAL_MAX_DAYS_PER_REQUEST };
