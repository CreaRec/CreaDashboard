import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../lib/prisma', () => ({
  prisma: {
    electricityMeterSnapshot: {
      findUnique: vi.fn(),
    },
  },
}));

import { prisma } from '../../lib/prisma';
import { canRunOdrSync, ODR_MIN_INTERVAL_MS } from './odrRateLimit';

describe('odrRateLimit', () => {
  beforeEach(() => {
    vi.mocked(prisma.electricityMeterSnapshot.findUnique).mockReset();
    delete process.env.SMT_ODR_MIN_INTERVAL_HOURS;
  });

  afterEach(() => {
    delete process.env.SMT_ODR_MIN_INTERVAL_HOURS;
  });

  it('allows first ODR sync when no snapshot exists', async () => {
    vi.mocked(prisma.electricityMeterSnapshot.findUnique).mockResolvedValue(null);
    await expect(canRunOdrSync('esiid-1', 1_000)).resolves.toBe(true);
  });

  it('blocks ODR sync within the configured cadence window', async () => {
    vi.mocked(prisma.electricityMeterSnapshot.findUnique).mockResolvedValue({
      id: '1',
      esiid: 'esiid-1',
      readingKwh: 100,
      readAt: new Date(10_000),
      updatedAt: new Date(10_000),
    });

    await expect(canRunOdrSync('esiid-1', 10_000 + 3 * 60 * 60 * 1000)).resolves.toBe(false);
  });

  it('allows ODR sync after the default 4 hour cadence', async () => {
    vi.mocked(prisma.electricityMeterSnapshot.findUnique).mockResolvedValue({
      id: '1',
      esiid: 'esiid-1',
      readingKwh: 100,
      readAt: new Date(10_000),
      updatedAt: new Date(10_000),
    });

    await expect(
      canRunOdrSync('esiid-1', 10_000 + ODR_MIN_INTERVAL_MS)
    ).resolves.toBe(true);
  });

  it('respects SMT_ODR_MIN_INTERVAL_HOURS overrides', async () => {
    process.env.SMT_ODR_MIN_INTERVAL_HOURS = '1';
    vi.mocked(prisma.electricityMeterSnapshot.findUnique).mockResolvedValue({
      id: '1',
      esiid: 'esiid-1',
      readingKwh: 100,
      readAt: new Date(10_000),
      updatedAt: new Date(10_000),
    });

    await expect(canRunOdrSync('esiid-1', 10_000 + 60 * 60 * 1000)).resolves.toBe(true);
    await expect(canRunOdrSync('esiid-1', 10_000 + 30 * 60 * 1000)).resolves.toBe(false);
  });
});
