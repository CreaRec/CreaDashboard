import { prisma } from '../../lib/prisma';
import { evaluateSourceHealth, type SyncLogRow } from './compute';
import { sanitizeSyncError } from './sanitize';
import {
  getSyncFailingMinConsecutive,
  getSyncHealthThresholdHours,
  SYNC_HEALTH_SOURCES,
  type SyncHealthResponse,
  type SyncHealthSource,
  type SyncHealthSourceId,
} from './types';

const LOG_LOOKBACK = 100;

async function loadLogs(source: SyncHealthSourceId): Promise<SyncLogRow[]> {
  switch (source) {
    case 'smt':
      return prisma.smtSyncLog.findMany({
        orderBy: { syncedAt: 'desc' },
        take: LOG_LOOKBACK,
        select: { status: true, syncedAt: true, error: true },
      });
    case 'champion':
      return prisma.championSyncLog.findMany({
        orderBy: { syncedAt: 'desc' },
        take: LOG_LOOKBACK,
        select: { status: true, syncedAt: true, error: true },
      });
    case 'water':
      return prisma.waterSyncLog.findMany({
        orderBy: { syncedAt: 'desc' },
        take: LOG_LOOKBACK,
        select: { status: true, syncedAt: true, error: true },
      });
    case 'atmos':
      return prisma.gasSyncLog.findMany({
        orderBy: { syncedAt: 'desc' },
        take: LOG_LOOKBACK,
        select: { status: true, syncedAt: true, error: true },
      });
    case 'restrictions':
      return prisma.restrictionsSyncLog.findMany({
        orderBy: { syncedAt: 'desc' },
        take: LOG_LOOKBACK,
        select: { status: true, syncedAt: true, error: true },
      });
  }
}

export async function getSyncHealth(
  now: Date = new Date()
): Promise<SyncHealthResponse> {
  const minConsecutiveFailures = getSyncFailingMinConsecutive();

  const sources = await Promise.all(
    SYNC_HEALTH_SOURCES.map(async (source) => {
      const logsNewestFirst = await loadLogs(source);
      return evaluateSourceHealth({
        source,
        logsNewestFirst,
        thresholdHours: getSyncHealthThresholdHours(source),
        minConsecutiveFailures,
        now,
      });
    })
  );

  return { sources };
}

export { evaluateSourceHealth } from './compute';
export { sanitizeSyncError } from './sanitize';
export {
  getSyncFailingMinConsecutive,
  getSyncHealthThresholdHours,
  SYNC_HEALTH_SOURCES,
};
export type { SyncHealthResponse, SyncHealthSource, SyncHealthSourceId };
