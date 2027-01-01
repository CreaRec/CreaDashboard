import { ActivityFailure, proxyActivities } from '@temporalio/workflow';
import { SmtSyncStatus } from '@prisma/client';
import type * as activities from '../activities/smtSyncActivities';

function getErrorMessage(error: unknown): string {
  if (error instanceof ActivityFailure && error.cause instanceof Error) {
    return error.cause.message;
  }

  if (error instanceof Error) {
    return error.message;
  }

  return 'Unknown sync error';
}

const {
  checkSmtConfigured,
  resolveMeter,
  syncMonthlyReadings,
  syncIntervalReadings,
  shouldRunOdr,
  logSyncResult,
} = proxyActivities<typeof activities>({
  startToCloseTimeout: '3 minutes',
  retry: {
    maximumAttempts: 3,
    backoffCoefficient: 2,
    initialInterval: '5 seconds',
  },
});

// ODR waits up to ~3 minutes with heartbeats; avoid retries so we do not
// submit another on-demand read after a timeout. Hourly schedule uses SKIP.
const { syncOnDemandReading } = proxyActivities<typeof activities>({
  startToCloseTimeout: '5 minutes',
  heartbeatTimeout: '45 seconds',
  retry: {
    maximumAttempts: 1,
  },
});

export interface SmtSyncWorkflowInput {
  forceOdr?: boolean;
}

export interface SmtSyncWorkflowResult {
  status: SmtSyncStatus;
  recordsCount: number;
  error?: string;
}

export async function smtSyncWorkflow(
  input: SmtSyncWorkflowInput = {}
): Promise<SmtSyncWorkflowResult> {
  const configured = await checkSmtConfigured();
  if (!configured) {
    return {
      status: SmtSyncStatus.skipped,
      recordsCount: 0,
      error: 'SMT not configured',
    };
  }

  let recordsCount = 0;

  try {
    const meter = await resolveMeter();
    recordsCount += await syncMonthlyReadings(meter.esiid);
    recordsCount += await syncIntervalReadings(meter.esiid);

    let odrWarning: string | undefined;
    try {
      const runOdr = await shouldRunOdr(meter.esiid, input.forceOdr === true);
      if (runOdr) {
        recordsCount += await syncOnDemandReading(meter);
      }
    } catch (odrError) {
      odrWarning = getErrorMessage(odrError);
    }

    if (odrWarning) {
      await logSyncResult(SmtSyncStatus.partial, recordsCount, odrWarning);
      return {
        status: SmtSyncStatus.partial,
        recordsCount,
        error: odrWarning,
      };
    }

    await logSyncResult(SmtSyncStatus.success, recordsCount);
    return { status: SmtSyncStatus.success, recordsCount };
  } catch (error) {
    const message = getErrorMessage(error);
    await logSyncResult(SmtSyncStatus.error, recordsCount, message);
    return { status: SmtSyncStatus.error, recordsCount, error: message };
  }
}
