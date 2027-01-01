export const TEMPORAL_ADDRESS = process.env.TEMPORAL_ADDRESS ?? 'localhost:7233';
export const TEMPORAL_NAMESPACE = process.env.TEMPORAL_NAMESPACE ?? 'default';
export const TEMPORAL_TASK_QUEUE = process.env.TEMPORAL_TASK_QUEUE ?? 'smt-sync';

/** Workflow history retention in days (default 14). Read at call time for tests/deploy. */
export function getTemporalRetentionDays(): number {
  const raw = process.env.TEMPORAL_RETENTION_DAYS;
  if (raw === undefined || raw.trim() === '') {
    return 14;
  }

  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 1) {
    throw new Error(
      `TEMPORAL_RETENTION_DAYS must be a positive integer, got: ${raw}`
    );
  }

  return parsed;
}

export const SMT_SYNC_SCHEDULE_ID = 'smt-sync-schedule';
export const SMT_SYNC_WORKFLOW = 'smtSyncWorkflow';
export const SMT_SYNC_SCHEDULED_WORKFLOW_ID = 'smt-sync-scheduled';
export const WATER_SYNC_SCHEDULE_ID = 'water-sync-schedule';
export const WATER_SYNC_WORKFLOW = 'waterSyncWorkflow';
export const WATER_SYNC_SCHEDULED_WORKFLOW_ID = 'water-sync-scheduled';
export const ATMOS_SYNC_SCHEDULE_ID = 'atmos-sync-schedule';
export const ATMOS_SYNC_WORKFLOW = 'atmosSyncWorkflow';
export const ATMOS_SYNC_SCHEDULED_WORKFLOW_ID = 'atmos-sync-scheduled';
export const CHAMPION_SYNC_SCHEDULE_ID = 'champion-sync-schedule';
export const CHAMPION_SYNC_WORKFLOW = 'championSyncWorkflow';
export const CHAMPION_SYNC_SCHEDULED_WORKFLOW_ID = 'champion-sync-scheduled';
export const RESTRICTIONS_SYNC_SCHEDULE_ID = 'restrictions-sync-schedule';
export const RESTRICTIONS_SYNC_WORKFLOW = 'restrictionsSyncWorkflow';
export const RESTRICTIONS_SYNC_SCHEDULED_WORKFLOW_ID = 'restrictions-sync-scheduled';
/** Legacy Apple Calendar schedule; deleted on worker bootstrap if still present. */
export const CALENDAR_SYNC_SCHEDULE_ID = 'calendar-sync-schedule';
