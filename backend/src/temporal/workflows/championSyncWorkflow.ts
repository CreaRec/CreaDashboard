import { proxyActivities } from '@temporalio/workflow';
import { SmtSyncStatus } from '@prisma/client';
import type * as activities from '../activities/championSyncActivities';
import { SYNC_ACTIVITY_RETRY } from './activityOptions';
import { getErrorMessage } from './errorMessage';

const { checkChampionConfigured, syncElectricityBillCosts, logChampionSyncResult } =
  proxyActivities<typeof activities>({
    startToCloseTimeout: '3 minutes',
    retry: SYNC_ACTIVITY_RETRY,
  });

export interface ChampionSyncWorkflowResult {
  status: SmtSyncStatus;
  recordsCount: number;
  error?: string;
}

export async function championSyncWorkflow(): Promise<ChampionSyncWorkflowResult> {
  const configured = await checkChampionConfigured();
  if (!configured) {
    return {
      status: SmtSyncStatus.skipped,
      recordsCount: 0,
      error: 'Champion Energy not configured',
    };
  }

  let recordsCount = 0;

  try {
    recordsCount += await syncElectricityBillCosts();
    await logChampionSyncResult(SmtSyncStatus.success, recordsCount);
    return { status: SmtSyncStatus.success, recordsCount };
  } catch (error) {
    const message = getErrorMessage(error);
    await logChampionSyncResult(SmtSyncStatus.error, recordsCount, message);
    throw error;
  }
}
