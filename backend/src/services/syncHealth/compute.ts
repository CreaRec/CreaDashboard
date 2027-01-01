import { SmtSyncStatus } from '@prisma/client';
import { sanitizeSyncError } from './sanitize';
import type {
  SyncHealthLastStatus,
  SyncHealthSource,
  SyncHealthSourceId,
} from './types';

export interface SyncLogRow {
  status: SmtSyncStatus;
  syncedAt: Date;
  error: string | null;
}

function mapLastStatus(status: SmtSyncStatus): SyncHealthLastStatus | null {
  switch (status) {
    case SmtSyncStatus.success:
      return 'ok';
    case SmtSyncStatus.partial:
      return 'partial';
    case SmtSyncStatus.error:
      return 'error';
    case SmtSyncStatus.skipped:
      // Skipped is not written by current workflows; treat as non-failure.
      return 'ok';
    default:
      return null;
  }
}

function isSuccessStatus(status: SmtSyncStatus): boolean {
  return status === SmtSyncStatus.success || status === SmtSyncStatus.partial;
}

function hoursBetween(later: Date, earlier: Date): number {
  return (later.getTime() - earlier.getTime()) / (60 * 60 * 1000);
}

/**
 * Derive Grafana-facing sync health for one source from newest-first log rows.
 * `partial` counts as success for consecutiveFailures / lastSuccessAt.
 */
export function evaluateSourceHealth(input: {
  source: SyncHealthSourceId;
  logsNewestFirst: SyncLogRow[];
  thresholdHours: number;
  minConsecutiveFailures: number;
  now?: Date;
}): SyncHealthSource {
  const now = input.now ?? new Date();
  const logs = input.logsNewestFirst;

  if (logs.length === 0) {
    return {
      source: input.source,
      lastStatus: null,
      lastRunAt: null,
      lastSuccessAt: null,
      consecutiveFailures: 0,
      hoursSinceSuccess: null,
      thresholdHours: input.thresholdHours,
      failing: 0,
      lastError: null,
    };
  }

  const newest = logs[0];
  let consecutiveFailures = 0;
  for (const row of logs) {
    if (row.status === SmtSyncStatus.error) {
      consecutiveFailures += 1;
      continue;
    }
    if (isSuccessStatus(row.status) || row.status === SmtSyncStatus.skipped) {
      break;
    }
  }

  const lastSuccess = logs.find((row) => isSuccessStatus(row.status));
  const lastSuccessAt = lastSuccess?.syncedAt ?? null;
  const hoursSinceSuccess =
    lastSuccessAt == null ? null : hoursBetween(now, lastSuccessAt);

  const persistentByAge =
    lastSuccessAt == null ||
    (hoursSinceSuccess != null && hoursSinceSuccess > input.thresholdHours);

  const failing: 0 | 1 =
    consecutiveFailures >= input.minConsecutiveFailures && persistentByAge
      ? 1
      : 0;

  return {
    source: input.source,
    lastStatus: mapLastStatus(newest.status),
    lastRunAt: newest.syncedAt.toISOString(),
    lastSuccessAt: lastSuccessAt?.toISOString() ?? null,
    consecutiveFailures,
    hoursSinceSuccess,
    thresholdHours: input.thresholdHours,
    failing,
    lastError: sanitizeSyncError(newest.error),
  };
}
