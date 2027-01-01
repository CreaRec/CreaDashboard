/**
 * Shared activity options for utility sync workflows.
 * Auth/parse failures are not retried; transient portal/network errors still get
 * bounded exponential backoff.
 */
export const SYNC_ACTIVITY_RETRY = {
  maximumAttempts: 3,
  backoffCoefficient: 2,
  initialInterval: '5 seconds' as const,
  nonRetryableErrorTypes: [
    'SmtAuthError',
    'WaterSmartAuthError',
    'AtmosAuthError',
    'AtmosParseError',
    'ChampionAuthError',
  ],
};
