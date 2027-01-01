export type SyncStatus = 'success' | 'error' | 'skipped' | 'partial' | null;

export function getIntegrationDotClass(
  connected: boolean,
  syncStatus: SyncStatus,
  stale?: boolean | null
): string {
  if (!connected) {
    return 'bg-gray-300';
  }

  if (syncStatus === 'error') {
    return 'bg-red-500';
  }

  if (stale) {
    return 'bg-amber-500';
  }

  if (syncStatus === 'success') {
    return 'bg-emerald-500';
  }

  if (syncStatus === 'partial' || syncStatus === 'skipped') {
    return 'bg-amber-400';
  }

  return 'bg-gray-300';
}

export function getIntegrationStatusTitle(
  connected: boolean,
  syncStatus: SyncStatus,
  syncError: string | null | undefined,
  options?: { stale?: boolean | null; lastDataDate?: string | null }
): string | undefined {
  if (!connected) {
    return 'Интеграция не настроена';
  }

  if (syncStatus === 'error') {
    return syncError ?? 'Ошибка синхронизации';
  }

  if (options?.stale) {
    return options.lastDataDate
      ? `Данные устарели (последние: ${options.lastDataDate})`
      : 'Данные устарели';
  }

  if (syncStatus === 'partial') {
    return syncError
      ? `Синхронизация с предупреждением: ${syncError}`
      : 'Синхронизация с предупреждением';
  }

  if (syncStatus === 'success') {
    return options?.lastDataDate
      ? `Синхронизация работает (данные до ${options.lastDataDate})`
      : 'Синхронизация работает';
  }

  if (syncStatus === 'skipped') {
    return 'Последняя синхронизация пропущена';
  }

  return 'Ожидание первой синхронизации';
}
