import { Router } from 'express';
import { UtilityType } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { createLogger } from '../lib/logger';
import { formatLocalDate } from '../lib/timezone';
import { isSmtConfigured } from '../services/smartMeterTexas/types';
import { isWaterSmartConfigured } from '../services/waterSmart/types';
import { getWaterSmartStatus } from '../services/waterSmart/sync';
import { isAtmosConfigured } from '../services/atmosEnergy/types';
import { formatUtilityMonth } from '../services/smartMeterTexas/transform';
import { getSyncHealth } from '../services/syncHealth';

const router = Router();
const log = createLogger('utilities');

const utilityMeta: Record<
  UtilityType,
  { label: string; unit: string; currency: string }
> = {
  electricity: { label: 'Электричество', unit: 'kWh', currency: 'USD' },
  water: { label: 'Вода', unit: 'gal', currency: 'USD' },
  gas: { label: 'Газ', unit: 'CCF', currency: 'USD' },
};

/**
 * Read-only Grafana-oriented health for persistent utility sync failures.
 * Uses existing *SyncLog tables; partial counts as success.
 */
router.get('/sync-health', async (_req, res) => {
  log.debug('GET /sync-health');
  try {
    const health = await getSyncHealth();
    res.json(health);
  } catch (error) {
    log.error('Failed to fetch sync health', error);
    res.status(500).json({ error: 'Failed to fetch sync health' });
  }
});

router.get('/', async (_req, res) => {
  log.debug('GET /');
  try {
    const readings = await prisma.utilityReading.findMany({
      orderBy: [{ utilityType: 'asc' }, { month: 'asc' }],
    });
    const waterStatus = await getWaterSmartStatus();

    const result: Record<
      string,
      {
        type: UtilityType;
        label: string;
        unit: string;
        currency: string;
        connected: boolean;
        currentConsumption: number;
        currentCost: number;
        lastDataDate: string | null;
        stale: boolean | null;
        readings: Array<{ month: string; consumption: number; cost: number }>;
      }
    > = {};

    for (const type of Object.values(UtilityType)) {
      const typeReadings = readings.filter((r) => r.utilityType === type);
      const latest = typeReadings[typeReadings.length - 1];
      const meta = utilityMeta[type];

      const connected =
        type === UtilityType.electricity
          ? isSmtConfigured()
          : type === UtilityType.water
            ? isWaterSmartConfigured()
            : type === UtilityType.gas
              ? isAtmosConfigured()
              : false;

      result[type] = {
        type,
        label: meta.label,
        unit: meta.unit,
        currency: meta.currency,
        connected,
        currentConsumption: latest?.consumption ?? 0,
        currentCost: latest?.cost ?? 0,
        lastDataDate:
          type === UtilityType.water && waterStatus.lastDataDate
            ? formatLocalDate(waterStatus.lastDataDate)
            : null,
        stale: type === UtilityType.water ? waterStatus.stale : null,
        readings: typeReadings.map((r) => ({
          month: formatUtilityMonth(r.month),
          consumption: r.consumption,
          cost: r.cost,
        })),
      };
    }

    log.debug('Utilities loaded', { readingCount: readings.length });
    res.json(result);
  } catch (error) {
    log.error('Failed to fetch utilities', error);
    res.status(500).json({ error: 'Failed to fetch utilities' });
  }
});

export default router;
