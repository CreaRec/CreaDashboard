import { proxyActivities } from '@temporalio/workflow';
import { SmtSyncStatus } from '@prisma/client';
import type * as activities from '../activities/atmosSyncActivities';
import { SYNC_ACTIVITY_RETRY } from './activityOptions';
import { getErrorMessage } from './errorMessage';

const { checkAtmosConfigured, syncGasReadings, logAtmosSyncResult } = proxyActivities<
  typeof activities
>({
  startToCloseTimeout: '2 minutes',
  retry: SYNC_ACTIVITY_RETRY,
});

export interface AtmosSyncWorkflowResult {
  status: SmtSyncStatus;
  recordsCount: number;
  error?: string;
}

export async function atmosSyncWorkflow(): Promise<AtmosSyncWorkflowResult> {
  const configured = await checkAtmosConfigured();
  if (!configured) {
    return {
      status: SmtSyncStatus.skipped,
      recordsCount: 0,
      error: 'Atmos Energy not configured',
    };
  }

  let recordsCount = 0;

  try {
    recordsCount += await syncGasReadings();
    await logAtmosSyncResult(SmtSyncStatus.success, recordsCount);
    return { status: SmtSyncStatus.success, recordsCount };
  } catch (error) {
    const message = getErrorMessage(error);
    await logAtmosSyncResult(SmtSyncStatus.error, recordsCount, message);
    throw error;
  }
}
