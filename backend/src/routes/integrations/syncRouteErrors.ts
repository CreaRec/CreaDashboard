import { WorkflowFailedError } from '@temporalio/client';
import { ActivityFailure } from '@temporalio/common';
import type { Response } from 'express';

function getWorkflowFailureMessage(error: WorkflowFailedError): string {
  const cause = error.cause;
  if (cause instanceof ActivityFailure && cause.cause instanceof Error) {
    return cause.cause.message;
  }
  if (cause instanceof Error && cause.message) {
    return cause.message;
  }
  return error.message || 'Sync workflow failed';
}

/**
 * Maps Temporal client errors for manual /sync endpoints.
 * WorkflowFailed means the sync ran and failed (DB error status already recorded).
 */
export function sendSyncRouteError(
  res: Response,
  error: unknown,
  log: { error: (message: string, error?: unknown) => void },
  label: string
): void {
  if (error instanceof WorkflowFailedError) {
    const message = getWorkflowFailureMessage(error);
    log.error(`Manual ${label} sync failed`, error);
    res.status(502).json({
      status: 'error',
      error: message,
    });
    return;
  }

  log.error(`Failed to sync ${label} data`, error);
  res.status(503).json({ error: 'Temporal is unavailable or sync failed to start' });
}
