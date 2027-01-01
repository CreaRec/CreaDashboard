import {
  formatLocalDate,
  getLocalDateParts,
  parseLocalDate,
} from '../../lib/timezone';

export type WaterDailyPoint = {
  date: string;
  gallons: number | null;
};

export function daysInLocalMonth(anchorDate: Date): number {
  const parts = getLocalDateParts(anchorDate);
  return new Date(Date.UTC(parts.year, parts.month, 0)).getUTCDate();
}

export function buildMonthDailySeries(
  anchorDate: Date,
  readings: Array<{ date: Date; gallons: number }>
): {
  month: string;
  daysInMonth: number;
  daysWithData: number;
  readings: WaterDailyPoint[];
} {
  const parts = getLocalDateParts(anchorDate);
  const daysInMonth = daysInLocalMonth(anchorDate);
  const byDate = new Map(
    readings.map((reading) => [formatLocalDate(reading.date), reading.gallons])
  );

  const series: WaterDailyPoint[] = [];
  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = `${parts.year}-${String(parts.month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    series.push({
      date,
      gallons: byDate.has(date) ? (byDate.get(date) as number) : null,
    });
  }

  const daysWithData = series.filter((point) => point.gallons !== null).length;
  const month = formatLocalDate(
    parseLocalDate(`${parts.year}-${String(parts.month).padStart(2, '0')}-01`)
  ).slice(0, 7);

  return { month, daysInMonth, daysWithData, readings: series };
}

export function monthCoverageFromDailyDates(
  month: Date,
  dailyDates: Date[]
): { daysInMonth: number; daysWithData: number } {
  const daysInMonth = daysInLocalMonth(month);
  const monthKey = formatLocalDate(month).slice(0, 7);
  const daysWithData = new Set(
    dailyDates
      .map((date) => formatLocalDate(date))
      .filter((date) => date.startsWith(monthKey))
  ).size;

  return { daysInMonth, daysWithData };
}
