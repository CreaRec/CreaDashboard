import { SmtSyncStatus } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { isWaterDataStale, isWaterSmartConfigured } from './types';

export async function getLatestWaterDailyDate(): Promise<Date | null> {
  const latest = await prisma.waterDailyReading.findFirst({
    orderBy: { date: 'desc' },
    select: { date: true },
  });
  return latest?.date ?? null;
}

export async function getWaterSmartStatus() {
  const configured = isWaterSmartConfigured();
  const lastLog = await prisma.waterSyncLog.findFirst({
    orderBy: { syncedAt: 'desc' },
  });
  const lastDataDate = await getLatestWaterDailyDate();
  const stale = configured ? isWaterDataStale(lastDataDate) : false;

  return {
    configured,
    lastSync: lastLog?.syncedAt ?? null,
    lastStatus: lastLog?.status ?? null,
    lastError: lastLog?.error ?? null,
    recordsCount: lastLog?.recordsCount ?? 0,
    lastDataDate,
    stale,
  };
}

export type WaterSmartSyncResult = {
  status: SmtSyncStatus;
  recordsCount: number;
  error?: string;
};
