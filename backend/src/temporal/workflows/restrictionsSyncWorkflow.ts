import { proxyActivities } from '@temporalio/workflow';
import { SmtSyncStatus } from '@prisma/client';
import type * as activities from '../activities/restrictionsSyncActivities';
import { SYNC_ACTIVITY_RETRY } from './activityOptions';
import { getErrorMessage } from './errorMessage';

const {
  checkRestrictionsConfigured,
  runRestrictionsSync,
  logRestrictionsSyncActivityResult,
} = proxyActivities<typeof activities>({
  startToCloseTimeout: '2 minutes',
  retry: SYNC_ACTIVITY_RETRY,
});

export interface RestrictionsSyncWorkflowResult {
  status: SmtSyncStatus;
  error?: string;
}

export async function restrictionsSyncWorkflow(): Promise<RestrictionsSyncWorkflowResult> {
  const configured = await checkRestrictionsConfigured();
  if (!configured) {
    return {
      status: SmtSyncStatus.skipped,
      error: 'Restrictions sync not configured',
    };
  }

  try {
    await runRestrictionsSync();
    await logRestrictionsSyncActivityResult(SmtSyncStatus.success);
    return { status: SmtSyncStatus.success };
  } catch (error) {
    const message = getErrorMessage(error);
    await logRestrictionsSyncActivityResult(SmtSyncStatus.error, message);
    throw error;
  }
}
