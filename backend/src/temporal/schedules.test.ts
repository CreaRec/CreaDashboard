import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ScheduleNotFoundError, ScheduleOverlapPolicy } from '@temporalio/client';

const mockCreate = vi.fn();
const mockUpdate = vi.fn();
const mockDelete = vi.fn();
const mockGetHandle = vi.fn();

vi.mock('../services/smartMeterTexas/types', () => ({
  getSmtConfig: vi.fn(),
}));

vi.mock('@temporalio/client', async () => {
  const actual = await vi.importActual<typeof import('@temporalio/client')>('@temporalio/client');
  return {
    ...actual,
    Connection: {
      connect: vi.fn().mockResolvedValue({}),
    },
    Client: vi.fn().mockImplementation(() => ({
      schedule: {
        create: mockCreate,
        getHandle: mockGetHandle,
      },
    })),
  };
});

import { getSmtConfig } from '../services/smartMeterTexas/types';
import { deleteCalendarSyncSchedule, ensureSmtSyncSchedule } from './schedules';
import {
  CALENDAR_SYNC_SCHEDULE_ID,
  SMT_SYNC_SCHEDULED_WORKFLOW_ID,
  SMT_SYNC_SCHEDULE_ID,
  SMT_SYNC_WORKFLOW,
  TEMPORAL_TASK_QUEUE,
} from './config';

describe('ensureSmtSyncSchedule', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetHandle.mockReturnValue({ update: mockUpdate });
  });

  it('does nothing when SMT is not configured', async () => {
    vi.mocked(getSmtConfig).mockReturnValue(null);

    await ensureSmtSyncSchedule({
      schedule: {
        create: mockCreate,
        getHandle: mockGetHandle,
      },
    } as never);

    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('creates schedule when it does not exist', async () => {
    vi.mocked(getSmtConfig).mockReturnValue({
      username: 'user',
      password: 'pass',
      syncIntervalMinutes: 30,
    });

    await ensureSmtSyncSchedule({
      schedule: {
        create: mockCreate,
        getHandle: mockGetHandle,
      },
    } as never);

    expect(mockCreate).toHaveBeenCalledWith({
      scheduleId: SMT_SYNC_SCHEDULE_ID,
      spec: {
        intervals: [{ every: '30 minutes' }],
      },
      action: {
        type: 'startWorkflow',
        workflowType: SMT_SYNC_WORKFLOW,
        taskQueue: TEMPORAL_TASK_QUEUE,
        args: [{}],
        workflowId: SMT_SYNC_SCHEDULED_WORKFLOW_ID,
      },
      policies: {
        overlap: ScheduleOverlapPolicy.SKIP,
        catchupWindow: '1 day' as const,
        pauseOnFailure: false,
      },
    });
  });

  it('updates schedule when it already exists', async () => {
    vi.mocked(getSmtConfig).mockReturnValue({
      username: 'user',
      password: 'pass',
      syncIntervalMinutes: 45,
    });
    mockCreate.mockRejectedValue(new Error('schedule already exists'));

    await ensureSmtSyncSchedule({
      schedule: {
        create: mockCreate,
        getHandle: mockGetHandle,
      },
    } as never);

    expect(mockGetHandle).toHaveBeenCalledWith(SMT_SYNC_SCHEDULE_ID);
    expect(mockUpdate).toHaveBeenCalled();
  });
});

describe('deleteCalendarSyncSchedule', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetHandle.mockReturnValue({ delete: mockDelete });
  });

  it('deletes the legacy calendar schedule when present', async () => {
    mockDelete.mockResolvedValue(undefined);

    await deleteCalendarSyncSchedule({
      schedule: {
        create: mockCreate,
        getHandle: mockGetHandle,
      },
    } as never);

    expect(mockGetHandle).toHaveBeenCalledWith(CALENDAR_SYNC_SCHEDULE_ID);
    expect(mockDelete).toHaveBeenCalledTimes(1);
  });

  it('ignores ScheduleNotFoundError so bootstrap stays idempotent', async () => {
    mockDelete.mockRejectedValue(
      new ScheduleNotFoundError('Schedule not found', CALENDAR_SYNC_SCHEDULE_ID)
    );

    await expect(
      deleteCalendarSyncSchedule({
        schedule: {
          create: mockCreate,
          getHandle: mockGetHandle,
        },
      } as never)
    ).resolves.toBeUndefined();
  });

  it('rethrows unexpected delete failures', async () => {
    mockDelete.mockRejectedValue(new Error('temporal unavailable'));

    await expect(
      deleteCalendarSyncSchedule({
        schedule: {
          create: mockCreate,
          getHandle: mockGetHandle,
        },
      } as never)
    ).rejects.toThrow('temporal unavailable');
  });
});
