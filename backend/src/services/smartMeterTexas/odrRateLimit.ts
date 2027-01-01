import { prisma } from '../../lib/prisma';
import { createLogger } from '../../lib/logger';
import { getOdrMinIntervalMs } from './types';

const log = createLogger('smt-odr-rate-limit');

/** @deprecated Prefer getOdrMinIntervalMs(); default is now 4 hours via env. */
export const ODR_MIN_INTERVAL_MS = 4 * 60 * 60 * 1000;

export async function canRunOdrSync(esiid: string, now = Date.now()): Promise<boolean> {
  const snapshot = await prisma.electricityMeterSnapshot.findUnique({
    where: { esiid },
  });

  if (!snapshot?.readAt) {
    log.debug('ODR sync allowed: no previous snapshot', { esiid });
    return true;
  }

  const minIntervalMs = getOdrMinIntervalMs();
  const minutesSinceLastSync = Math.floor((now - snapshot.readAt.getTime()) / 60_000);
  const allowed = now - snapshot.readAt.getTime() >= minIntervalMs;
  log.debug('ODR sync rate-limit check', {
    esiid,
    allowed,
    minutesSinceLastSync,
    minIntervalHours: minIntervalMs / (60 * 60 * 1000),
  });
  return allowed;
}
