import { proxyActivities } from '@temporalio/workflow';
import { SmtSyncStatus } from '@prisma/client';
import type * as activities from '../activities/waterSyncActivities';
import { SYNC_ACTIVITY_RETRY } from './activityOptions';
import { getErrorMessage } from './errorMessage';

const {
  checkWaterSmartConfigured,
  resolveWaterAccount,
  syncWaterReadings,
  logWaterSyncResult,
} = proxyActivities<typeof activities>({
  startToCloseTimeout: '2 minutes',
  retry: SYNC_ACTIVITY_RETRY,
});

export interface WaterSyncWorkflowResult {
  status: SmtSyncStatus;
  recordsCount: number;
  error?: string;
}

export async function waterSyncWorkflow(): Promise<WaterSyncWorkflowResult> {
  const configured = await checkWaterSmartConfigured();
  if (!configured) {
    return {
      status: SmtSyncStatus.skipped,
      recordsCount: 0,
      error: 'WaterSmart not configured',
    };
  }

  let recordsCount = 0;

  try {
    const account = await resolveWaterAccount();
    recordsCount += await syncWaterReadings(account.accountNumber);

    await logWaterSyncResult(SmtSyncStatus.success, recordsCount);
    return { status: SmtSyncStatus.success, recordsCount };
  } catch (error) {
    const message = getErrorMessage(error);
    await logWaterSyncResult(SmtSyncStatus.error, recordsCount, message);
    throw error;
  }
}
