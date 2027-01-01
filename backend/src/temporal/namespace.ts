import { Connection, NamespaceNotFoundError } from '@temporalio/client';
import type { WorkflowService } from '@temporalio/client';
import { msToTs, optionalTsToMs } from '@temporalio/common';
import { createLogger } from '../lib/logger';
import {
  TEMPORAL_ADDRESS,
  TEMPORAL_NAMESPACE,
  getTemporalRetentionDays,
} from './config';

const log = createLogger('temporal-namespace');

type WorkflowServiceHost = {
  workflowService: WorkflowService;
};

function retentionDuration(days: number) {
  return msToTs(`${days} days`);
}

function retentionMs(days: number): number {
  return days * 24 * 60 * 60 * 1000;
}

async function resolveWorkflowService(
  host?: WorkflowServiceHost | Connection
): Promise<WorkflowService> {
  if (host && 'workflowService' in host) {
    return host.workflowService;
  }

  const connection = await Connection.connect({ address: TEMPORAL_ADDRESS });
  return connection.workflowService;
}

/**
 * Ensures TEMPORAL_NAMESPACE exists with TEMPORAL_RETENTION_DAYS history retention.
 * Idempotent: create when missing, update only when the retention differs.
 */
export async function ensureNamespaceRetention(
  host?: WorkflowServiceHost | Connection
): Promise<void> {
  const days = getTemporalRetentionDays();
  const desiredMs = retentionMs(days);
  const retention = retentionDuration(days);
  const workflowService = await resolveWorkflowService(host);

  try {
    const described = await workflowService.describeNamespace({
      namespace: TEMPORAL_NAMESPACE,
    });
    const currentMs = optionalTsToMs(
      described.config?.workflowExecutionRetentionTtl ?? undefined
    );

    if (currentMs !== undefined && Math.abs(currentMs - desiredMs) < 1000) {
      log.debug('Namespace retention already configured', {
        namespace: TEMPORAL_NAMESPACE,
        retentionDays: days,
      });
      return;
    }

    await workflowService.updateNamespace({
      namespace: TEMPORAL_NAMESPACE,
      config: {
        workflowExecutionRetentionTtl: retention,
      },
    });
    log.info('Namespace retention updated', {
      namespace: TEMPORAL_NAMESPACE,
      retentionDays: days,
      previousRetentionMs: currentMs ?? null,
    });
  } catch (error) {
    if (!(error instanceof NamespaceNotFoundError)) {
      throw error;
    }

    await workflowService.registerNamespace({
      namespace: TEMPORAL_NAMESPACE,
      workflowExecutionRetentionPeriod: retention,
    });
    log.info('Namespace created with retention', {
      namespace: TEMPORAL_NAMESPACE,
      retentionDays: days,
    });
  }
}
