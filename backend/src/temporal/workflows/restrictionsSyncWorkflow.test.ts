import path from 'path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { WorkflowFailedError } from '@temporalio/client';
import { TestWorkflowEnvironment } from '@temporalio/testing';
import { Worker } from '@temporalio/worker';
import { SmtSyncStatus } from '@prisma/client';
import { restrictionsSyncWorkflow } from './restrictionsSyncWorkflow';

describe('restrictionsSyncWorkflow', () => {
  let testEnv: TestWorkflowEnvironment;

  beforeAll(async () => {
    testEnv = await TestWorkflowEnvironment.createTimeSkipping();
  });

  afterAll(async () => {
    await testEnv?.teardown();
  });

  async function runWorkflow(
    activities: Record<string, (...args: never[]) => Promise<unknown>>
  ) {
    const { client, nativeConnection } = testEnv;
    const worker = await Worker.create({
      connection: nativeConnection,
      taskQueue: 'test-restrictions-sync',
      workflowsPath: path.resolve(__dirname, './index.ts'),
      activities,
    });

    return worker.runUntil(async () =>
      client.workflow.execute(restrictionsSyncWorkflow, {
        taskQueue: 'test-restrictions-sync',
        workflowId: `test-restrictions-sync-${Date.now()}-${Math.random()}`,
        args: [],
      })
    );
  }

  it('returns skipped when restrictions sync is not configured', async () => {
    const result = await runWorkflow({
      checkRestrictionsConfigured: async () => false,
      runRestrictionsSync: async () => undefined,
      logRestrictionsSyncActivityResult: async () => undefined,
    });

    expect(result).toEqual({
      status: SmtSyncStatus.skipped,
      error: 'Restrictions sync not configured',
    });
  });

  it('runs sync successfully', async () => {
    const result = await runWorkflow({
      checkRestrictionsConfigured: async () => true,
      runRestrictionsSync: async () => undefined,
      logRestrictionsSyncActivityResult: async () => undefined,
    });

    expect(result).toEqual({
      status: SmtSyncStatus.success,
    });
  });

  it('logs error then fails the workflow when an activity fails', async () => {
    const logged: Array<{ status: SmtSyncStatus; error?: string }> = [];

    await expect(
      runWorkflow({
        checkRestrictionsConfigured: async () => true,
        runRestrictionsSync: async () => {
          throw new Error('openai unavailable');
        },
        logRestrictionsSyncActivityResult: async (status, error) => {
          logged.push({ status, error });
        },
      })
    ).rejects.toBeInstanceOf(WorkflowFailedError);

    expect(logged).toEqual([
      {
        status: SmtSyncStatus.error,
        error: 'openai unavailable',
      },
    ]);
  });
});
