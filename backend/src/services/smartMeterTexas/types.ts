export const SMT_BASE_URL = 'https://www.smartmetertexas.com';
export const SMT_API_BASE = `${SMT_BASE_URL}/api`;
export const SMT_AUTH_ENDPOINT = `${SMT_BASE_URL}/commonapi/user/authenticate`;

export const SMT_CLIENT_HEADERS: Record<string, string> = {
  accept: 'application/json, text/plain, */*',
  'accept-language': 'en-US,en;q=0.9',
  'cache-control': 'no-cache',
  'content-type': 'application/json',
  origin: SMT_BASE_URL,
  pragma: 'no-cache',
  referer: `${SMT_BASE_URL}/home`,
};

/** Default wait between ODR status polls. */
export const DEFAULT_ODR_POLL_INTERVAL_MS = 15_000;
/** Default total ODR wait budget (first poll is immediate). */
export const DEFAULT_ODR_MAX_WAIT_MS = 180_000;
/** Default minimum age of the last successful ODR before requesting another. */
export const DEFAULT_ODR_MIN_INTERVAL_HOURS = 4;
/** Default rolling window for interval usage sync. */
export const DEFAULT_INTERVAL_LOOKBACK_DAYS = 5;
/** SMT interval API typically caps a single request around 7 days. */
export const SMT_INTERVAL_MAX_DAYS_PER_REQUEST = 7;
/** Hard cap for lookback configuration. */
export const MAX_INTERVAL_LOOKBACK_DAYS = 30;

/** @deprecated Prefer getOdrPollIntervalMs(); kept for older imports/tests. */
export const ODR_POLL_INTERVAL_MS = DEFAULT_ODR_POLL_INTERVAL_MS;
/** @deprecated Prefer getOdrMaxPolls(); historical 45s budget (~4 polls). */
export const ODR_MAX_POLLS = 4;

export const TOKEN_TTL_MS = 14 * 60 * 1000;

export class SmtApiError extends Error {
  constructor(
    message: string,
    public readonly statusCode?: number
  ) {
    super(message);
    this.name = 'SmtApiError';
  }
}

export class SmtAuthError extends SmtApiError {
  constructor(message = 'Invalid Smart Meter Texas credentials') {
    super(message, 401);
    this.name = 'SmtAuthError';
  }
}

export interface SmtMeter {
  esiid: string;
  meterNumber: string;
  address: string;
}

export interface SmtMonthlyReading {
  month: Date;
  consumption: number;
}

export interface SmtIntervalReading {
  timestamp: Date;
  kwh: number;
}

export interface SmtCurrentReading {
  readingKwh: number;
  readAt: Date;
}

export interface SmtConfig {
  username: string;
  password: string;
  esiid?: string;
  electricityRatePerKwh?: number;
  syncIntervalMinutes: number;
  odrMinIntervalHours: number;
  odrMaxWaitMs: number;
  odrPollIntervalMs: number;
  intervalLookbackDays: number;
}

function parsePositiveNumber(raw: string | undefined, fallback: number): number {
  if (raw === undefined || raw.trim() === '') {
    return fallback;
  }

  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0) {
    return fallback;
  }

  return value;
}

export function getOdrMinIntervalHours(): number {
  return parsePositiveNumber(
    process.env.SMT_ODR_MIN_INTERVAL_HOURS,
    DEFAULT_ODR_MIN_INTERVAL_HOURS
  );
}

export function getOdrMinIntervalMs(): number {
  return getOdrMinIntervalHours() * 60 * 60 * 1000;
}

export function getOdrPollIntervalMs(): number {
  return Math.floor(
    parsePositiveNumber(process.env.SMT_ODR_POLL_INTERVAL_MS, DEFAULT_ODR_POLL_INTERVAL_MS)
  );
}

export function getOdrMaxWaitMs(): number {
  return Math.floor(
    parsePositiveNumber(process.env.SMT_ODR_MAX_WAIT_MS, DEFAULT_ODR_MAX_WAIT_MS)
  );
}

/**
 * Number of status polls for an ODR. The first poll runs immediately; remaining
 * polls are spaced by getOdrPollIntervalMs() until the max wait budget is spent.
 */
export function getOdrMaxPolls(): number {
  const pollIntervalMs = getOdrPollIntervalMs();
  const maxWaitMs = getOdrMaxWaitMs();
  return Math.max(1, Math.floor(maxWaitMs / pollIntervalMs) + 1);
}

export function getIntervalLookbackDays(): number {
  const days = Math.floor(
    parsePositiveNumber(
      process.env.SMT_INTERVAL_LOOKBACK_DAYS,
      DEFAULT_INTERVAL_LOOKBACK_DAYS
    )
  );
  return Math.min(days, MAX_INTERVAL_LOOKBACK_DAYS);
}

export function getSmtConfig(): SmtConfig | null {
  const username = process.env.SMT_USERNAME?.trim();
  const password = process.env.SMT_PASSWORD?.trim();

  if (!username || !password) {
    return null;
  }

  const rateRaw = process.env.ELECTRICITY_RATE_PER_KWH?.trim();
  const electricityRatePerKwh = rateRaw ? Number(rateRaw) : undefined;

  return {
    username,
    password,
    esiid: process.env.SMT_ESIID?.trim() || undefined,
    electricityRatePerKwh:
      electricityRatePerKwh !== undefined && !Number.isNaN(electricityRatePerKwh)
        ? electricityRatePerKwh
        : undefined,
    syncIntervalMinutes: Number(process.env.SMT_SYNC_INTERVAL_MINUTES ?? 60),
    odrMinIntervalHours: getOdrMinIntervalHours(),
    odrMaxWaitMs: getOdrMaxWaitMs(),
    odrPollIntervalMs: getOdrPollIntervalMs(),
    intervalLookbackDays: getIntervalLookbackDays(),
  };
}

export function isSmtConfigured(): boolean {
  return getSmtConfig() !== null;
}
