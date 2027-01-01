import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UtilityType } from '@prisma/client';
import express from 'express';
import request from 'supertest';

vi.mock('../lib/prisma', () => ({
  prisma: {
    utilityReading: {
      findMany: vi.fn(),
    },
    waterDailyReading: {
      findMany: vi.fn(),
    },
  },
}));

vi.mock('../services/waterSmart/types', () => ({
  isWaterSmartConfigured: vi.fn().mockReturnValue(false),
  getWaterSmartConfig: vi.fn().mockReturnValue(undefined),
}));

vi.mock('../services/waterSmart/sync', () => ({
  getWaterSmartStatus: vi.fn().mockResolvedValue({
    configured: false,
    lastSync: null,
    lastStatus: null,
    lastError: null,
    recordsCount: 0,
    lastDataDate: null,
    stale: false,
  }),
}));

import { prisma } from '../lib/prisma';
import { getWaterSmartStatus } from '../services/waterSmart/sync';
import waterRouter from './water';

function createApp() {
  const app = express();
  app.use(express.json());
  app.use('/api/water', waterRouter);
  return app;
}

describe('GET /api/water/bills', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(prisma.waterDailyReading.findMany).mockResolvedValue([]);
  });

  it('returns billed amounts for months with cost', async () => {
    vi.mocked(prisma.utilityReading.findMany).mockResolvedValue([
      {
        id: '1',
        utilityType: UtilityType.water,
        month: new Date('2026-04-01T00:00:00.000Z'),
        consumption: 8409.2,
        cost: 209.43,
      },
      {
        id: '2',
        utilityType: UtilityType.water,
        month: new Date('2026-05-01T00:00:00.000Z'),
        consumption: 6099.6,
        cost: 235.43,
      },
      {
        id: '3',
        utilityType: UtilityType.water,
        month: new Date('2026-06-01T00:00:00.000Z'),
        consumption: 18672.3,
        cost: 216.29,
      },
    ]);

    const response = await request(createApp()).get('/api/water/bills').expect(200);

    expect(prisma.utilityReading.findMany).toHaveBeenCalledWith({
      where: {
        utilityType: UtilityType.water,
        cost: { gt: 0 },
      },
      orderBy: { month: 'asc' },
    });
    expect(response.body).toEqual({
      connected: false,
      syncStatus: null,
      syncError: null,
      lastDataDate: null,
      stale: false,
      label: 'Вода (счет)',
      currency: 'USD',
      currentAmount: 216.29,
      readings: [
        { month: '2026-04-01', amount: 209.43 },
        { month: '2026-05-01', amount: 235.43 },
        { month: '2026-06-01', amount: 216.29 },
      ],
    });
  });

  it('returns sync success status from the latest WaterSmart sync log', async () => {
    vi.mocked(getWaterSmartStatus).mockResolvedValue({
      configured: true,
      lastSync: new Date('2026-07-05T12:00:00.000Z'),
      lastStatus: 'success',
      lastError: null,
      recordsCount: 12,
      lastDataDate: new Date('2026-12-26T12:00:00.000Z'),
      stale: true,
    });
    vi.mocked(prisma.utilityReading.findMany).mockResolvedValue([]);

    const response = await request(createApp()).get('/api/water/bills').expect(200);

    expect(response.body.syncStatus).toBe('success');
    expect(response.body.syncError).toBeNull();
    expect(response.body.stale).toBe(true);
    expect(response.body.lastDataDate).toBe('2026-12-26');
  });

  it('returns empty readings when no bills exist', async () => {
    vi.mocked(prisma.utilityReading.findMany).mockResolvedValue([]);

    const response = await request(createApp()).get('/api/water/bills').expect(200);

    expect(response.body.currentAmount).toBe(0);
    expect(response.body.readings).toEqual([]);
  });
});

describe('GET /api/water/daily', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getWaterSmartStatus).mockResolvedValue({
      configured: true,
      lastSync: new Date('2026-12-27T12:00:00.000Z'),
      lastStatus: 'success',
      lastError: null,
      recordsCount: 10,
      lastDataDate: new Date('2026-12-26T06:00:00.000Z'),
      stale: true,
    });
  });

  it('fills provider gaps as null and reports daysWithData/daysInMonth', async () => {
    vi.mocked(prisma.waterDailyReading.findMany).mockResolvedValue([
      {
        id: '1',
        accountNumber: 'acct',
        date: new Date('2026-12-08T06:00:00.000Z'),
        gallons: 120,
      },
      {
        id: '2',
        accountNumber: 'acct',
        date: new Date('2026-12-23T06:00:00.000Z'),
        gallons: 95,
      },
      {
        id: '3',
        accountNumber: 'acct',
        date: new Date('2026-12-26T06:00:00.000Z'),
        gallons: 88,
      },
    ]);

    const response = await request(createApp())
      .get('/api/water/daily?date=2026-12-15')
      .expect(200);

    expect(response.body.month).toBe('2026-12');
    expect(response.body.daysInMonth).toBe(31);
    expect(response.body.daysWithData).toBe(3);
    expect(response.body.readings).toHaveLength(31);
    expect(response.body.readings[7]).toEqual({ date: '2026-12-08', gallons: 120 });
    expect(response.body.readings[8]).toEqual({ date: '2026-12-09', gallons: null });
    expect(response.body.readings[21]).toEqual({ date: '2026-12-22', gallons: null });
    expect(response.body.readings[22]).toEqual({ date: '2026-12-23', gallons: 95 });
    expect(response.body.stale).toBe(true);
    expect(response.body.lastDataDate).toBe('2026-12-26');
  });
});
