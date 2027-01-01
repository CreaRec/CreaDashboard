export const SYNC_HEALTH_SOURCES = [
  'smt',
  'champion',
  'water',
  'atmos',
  'restrictions',
] as const;

export type SyncHealthSourceId = (typeof SYNC_HEALTH_SOURCES)[number];

export type SyncHealthLastStatus = 'ok' | 'partial' | 'error';

export interface SyncHealthSource {
  source: SyncHealthSourceId;
  lastStatus: SyncHealthLastStatus | null;
  lastRunAt: string | null;
  lastSuccessAt: string | null;
  consecutiveFailures: number;
  hoursSinceSuccess: number | null;
  thresholdHours: number;
  failing: 0 | 1;
  lastError: string | null;
}

export interface SyncHealthResponse {
  sources: SyncHealthSource[];
}

const DEFAULT_THRESHOLD_HOURS: Record<SyncHealthSourceId, number> = {
  smt: 6,
  water: 24,
  champion: 48,
  atmos: 48,
  restrictions: 48,
};

const THRESHOLD_ENV_KEYS: Record<SyncHealthSourceId, string> = {
  smt: 'SYNC_HEALTH_THRESHOLD_HOURS_SMT',
  water: 'SYNC_HEALTH_THRESHOLD_HOURS_WATER',
  champion: 'SYNC_HEALTH_THRESHOLD_HOURS_CHAMPION',
  atmos: 'SYNC_HEALTH_THRESHOLD_HOURS_ATMOS',
  restrictions: 'SYNC_HEALTH_THRESHOLD_HOURS_RESTRICTIONS',
};

function parsePositiveNumber(raw: string | undefined, fallback: number): number {
  if (raw === undefined || raw.trim() === '') {
    return fallback;
  }

  const parsed = Number.parseFloat(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return fallback;
  }

  return parsed;
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (raw === undefined || raw.trim() === '') {
    return fallback;
  }

  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 1) {
    return fallback;
  }

  return parsed;
}

export function getSyncFailingMinConsecutive(): number {
  return parsePositiveInt(process.env.SYNC_FAILING_MIN_CONSECUTIVE, 3);
}

export function getSyncHealthThresholdHours(
  source: SyncHealthSourceId
): number {
  return parsePositiveNumber(
    process.env[THRESHOLD_ENV_KEYS[source]],
    DEFAULT_THRESHOLD_HOURS[source]
  );
}
