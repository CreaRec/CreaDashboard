import { beforeEach, describe, expect, it, vi } from 'vitest';
import express from 'express';
import request from 'supertest';

vi.mock('../services/syncHealth', () => ({
  getSyncHealth: vi.fn(),
}));

import { getSyncHealth } from '../services/syncHealth';
import utilitiesRouter from './utilities';

function createApp() {
  const app = express();
  app.use('/api/utilities', utilitiesRouter);
  return app;
}

describe('GET /api/utilities/sync-health', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns sync health payload', async () => {
    vi.mocked(getSyncHealth).mockResolvedValue({
      sources: [
        {
          source: 'smt',
          lastStatus: 'error',
          lastRunAt: '2027-01-01T12:00:00.000Z',
          lastSuccessAt: '2026-12-31T12:00:00.000Z',
          consecutiveFailures: 3,
          hoursSinceSuccess: 24,
          thresholdHours: 6,
          failing: 1,
          lastError: 'portal unavailable',
        },
      ],
    });

    const response = await request(createApp())
      .get('/api/utilities/sync-health')
      .expect(200);

    expect(response.body).toEqual({
      sources: [
        {
          source: 'smt',
          lastStatus: 'error',
          lastRunAt: '2027-01-01T12:00:00.000Z',
          lastSuccessAt: '2026-12-31T12:00:00.000Z',
          consecutiveFailures: 3,
          hoursSinceSuccess: 24,
          thresholdHours: 6,
          failing: 1,
          lastError: 'portal unavailable',
        },
      ],
    });
  });

  it('returns 500 when health lookup fails', async () => {
    vi.mocked(getSyncHealth).mockRejectedValue(new Error('db down'));

    const response = await request(createApp())
      .get('/api/utilities/sync-health')
      .expect(500);

    expect(response.body).toEqual({ error: 'Failed to fetch sync health' });
  });
});
