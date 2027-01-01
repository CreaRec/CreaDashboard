import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UtilityType } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { parseLocalDate } from '../../lib/timezone';
import {
  shouldRunOdr,
  syncIntervalReadings,
  syncMonthlyReadings,
} from './smtSyncActivities';

vi.mock('../../lib/prisma', () => ({
  prisma: {
    utilityReading: {
      upsert: vi.fn(),
    },
    electricityIntervalReading: {
      upsert: vi.fn(),
    },
  },
}));

vi.mock('../../services/smartMeterTexas/portalClient', () => ({
  createPortalClient: vi.fn(),
}));

vi.mock('../../services/smartMeterTexas/types', async () => {
  const actual = await vi.importActual<
    typeof import('../../services/smartMeterTexas/types')
  >('../../services/smartMeterTexas/types');
  return {
    ...actual,
    getSmtConfig: vi.fn(() => ({
      username: 'user',
      password: 'pass',
      esiid: 'esiid-1',
      electricityRatePerKwh: 0.12,
      syncIntervalMinutes: 60,
      odrMinIntervalHours: 4,
      odrMaxWaitMs: 180_000,
      odrPollIntervalMs: 15_000,
      intervalLookbackDays: 5,
    })),
    isSmtConfigured: vi.fn(() => true),
    getIntervalLookbackDays: vi.fn(() => 5),
  };
});

vi.mock('../../services/championEnergy/types', () => ({
  isChampionConfigured: vi.fn(() => false),
}));

vi.mock('../../services/smartMeterTexas/odrRateLimit', () => ({
  canRunOdrSync: vi.fn(),
}));

vi.mock('@temporalio/activity', () => ({
  Context: {
    current: () => ({
      heartbeat: vi.fn(),
    }),
  },
}));

import { createPortalClient } from '../../services/smartMeterTexas/portalClient';
import { isChampionConfigured } from '../../services/championEnergy/types';
import { canRunOdrSync } from '../../services/smartMeterTexas/odrRateLimit';

describe('syncMonthlyReadings', () => {
  const month = new Date(Date.UTC(2026, 4, 1));

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(createPortalClient).mockReturnValue({
      fetchMonthly: vi.fn().mockResolvedValue([{ month, consumption: 512 }]),
    } as never);
    vi.mocked(prisma.utilityReading.upsert).mockResolvedValue({} as never);
  });

  it('stores estimated cost when Champion is not configured', async () => {
    vi.mocked(isChampionConfigured).mockReturnValue(false);

    await syncMonthlyReadings('esiid-1');

    expect(prisma.utilityReading.upsert).toHaveBeenCalledWith({
      where: {
        utilityType_month: {
          utilityType: UtilityType.electricity,
          month,
        },
      },
      update: {
        consumption: 512,
        cost: 61.44,
      },
      create: {
        utilityType: UtilityType.electricity,
        month,
        consumption: 512,
        cost: 61.44,
      },
    });
  });

  it('preserves bill costs when Champion is configured', async () => {
    vi.mocked(isChampionConfigured).mockReturnValue(true);

    await syncMonthlyReadings('esiid-1');

    expect(prisma.utilityReading.upsert).toHaveBeenCalledWith({
      where: {
        utilityType_month: {
          utilityType: UtilityType.electricity,
          month,
        },
      },
      update: {
        consumption: 512,
      },
      create: {
        utilityType: UtilityType.electricity,
        month,
        consumption: 512,
        cost: 0,
      },
    });
  });
});

describe('shouldRunOdr', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('skips ODR when a recent successful read is within the cadence window', async () => {
    vi.mocked(canRunOdrSync).mockResolvedValue(false);

    await expect(shouldRunOdr('esiid-1', false)).resolves.toBe(false);
    expect(canRunOdrSync).toHaveBeenCalledWith('esiid-1');
  });

  it('runs ODR when forced even if recently synced', async () => {
    vi.mocked(canRunOdrSync).mockResolvedValue(false);

    await expect(shouldRunOdr('esiid-1', true)).resolves.toBe(true);
    expect(canRunOdrSync).not.toHaveBeenCalled();
  });
});

describe('syncIntervalReadings', () => {
  const lateDay = parseLocalDate('2026-07-02');
  const lateTimestamp = new Date('2026-07-02T12:00:00.000Z');

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.APP_TIMEZONE = 'America/Chicago';
    vi.useFakeTimers();
    vi.setSystemTime(parseLocalDate('2026-07-06'));

    vi.mocked(createPortalClient).mockReturnValue({
      fetchIntervals: vi.fn().mockImplementation(async (_esiid: string, start: Date) => {
        if (start.getTime() <= lateDay.getTime()) {
          return [{ timestamp: lateTimestamp, kwh: 0.42 }];
        }
        return [];
      }),
    } as never);
    vi.mocked(prisma.electricityIntervalReading.upsert).mockResolvedValue({} as never);
  });

  afterEach(() => {
    vi.useRealTimers();
    delete process.env.APP_TIMEZONE;
  });

  it('backfills a late-published day inside the rolling lookback window', async () => {
    const count = await syncIntervalReadings('esiid-1');

    expect(count).toBe(1);
    expect(prisma.electricityIntervalReading.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          esiid_timestamp: {
            esiid: 'esiid-1',
            timestamp: lateTimestamp,
          },
        },
        create: {
          esiid: 'esiid-1',
          timestamp: lateTimestamp,
          kwh: 0.42,
        },
      })
    );
  });

  it('upserts by esiid+timestamp so re-fetches stay idempotent', async () => {
    await syncIntervalReadings('esiid-1');
    await syncIntervalReadings('esiid-1');

    const upsertCalls = vi.mocked(prisma.electricityIntervalReading.upsert).mock.calls;
    expect(upsertCalls).toHaveLength(2);
    for (const [args] of upsertCalls) {
      expect(args.where).toEqual({
        esiid_timestamp: {
          esiid: 'esiid-1',
          timestamp: lateTimestamp,
        },
      });
    }
  });
});
