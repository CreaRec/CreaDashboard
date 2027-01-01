import { Droplets } from 'lucide-react';
import type { WaterMonthlyData } from '../../types';
import ConsumptionChart from './ConsumptionChart';
import IntegrationBadge from './IntegrationBadge';

const COLOR = '#3b82f6';

interface WaterMonthlyCardProps {
  data: WaterMonthlyData;
}

export default function WaterMonthlyCard({ data }: WaterMonthlyCardProps) {
  const latest = data.readings[data.readings.length - 1];
  const coverageLabel =
    latest?.daysWithData !== undefined && latest?.daysInMonth !== undefined
      ? `${latest.daysWithData}/${latest.daysInMonth} дн. с данными`
      : null;

  return (
    <div className="rounded-xl border border-surface-border bg-surface p-4 shadow-sm">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div
            className="flex h-8 w-8 items-center justify-center rounded-lg"
            style={{ backgroundColor: `${COLOR}18` }}
          >
            <Droplets size={16} style={{ color: COLOR }} />
          </div>
          <span className="text-sm font-medium text-gray-700">{data.label}</span>
        </div>
        <IntegrationBadge
          connected={data.connected}
          label="WaterSmart"
          syncStatus={data.syncStatus}
          syncError={data.syncError}
          stale={data.stale}
          lastDataDate={data.lastDataDate}
        />
      </div>

      <div className="mb-1 flex items-baseline gap-1">
        <span className="text-2xl font-semibold text-gray-900">
          {data.currentConsumption.toLocaleString('en-US', { maximumFractionDigits: 0 })}
        </span>
        <span className="text-sm text-gray-500">{data.unit}</span>
      </div>
      {coverageLabel && (
        <p className="mb-3 text-xs text-gray-500">{coverageLabel}</p>
      )}

      <ConsumptionChart data={data.readings} unit={data.unit} color={COLOR} />
    </div>
  );
}
