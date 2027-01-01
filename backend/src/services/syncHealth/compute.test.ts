import { describe, expect, it } from 'vitest';
import { SmtSyncStatus } from '@prisma/client';
import { evaluateSourceHealth, type SyncLogRow } from './compute';
import { sanitizeSyncError } from './sanitize';

function hoursAgo(now: Date, hours: number): Date {
  return new Date(now.getTime() - hours * 60 * 60 * 1000);
}

function row(
  status: SmtSyncStatus,
  syncedAt: Date,
  error: string | null = null
): SyncLogRow {
  return { status, syncedAt, error };
}

describe('sanitizeSyncError', () => {
  it('returns null for empty input', () => {
    expect(sanitizeSyncError(null)).toBeNull();
    expect(sanitizeSyncError('  ')).toBeNull();
  });

  it('redacts bearer tokens and truncates to 200 chars', () => {
    const long = `Bearer secret-token ${'x'.repeat(250)}`;
    const sanitized = sanitizeSyncError(long);
    expect(sanitized).not.toBeNull();
    expect(sanitized!).toContain('Bearer [REDACTED]');
    expect(sanitized!).not.toContain('secret-token');
    expect(sanitized!.length).toBeLessThanOrEqual(200);
  });
});

describe('evaluateSourceHealth', () => {
  const now = new Date('2027-01-01T12:00:00.000Z');

  it('returns empty health when there are no logs', () => {
    expect(
      evaluateSourceHealth({
        source: 'smt',
        logsNewestFirst: [],
        thresholdHours: 6,
        minConsecutiveFailures: 3,
        now,
      })
    ).toEqual({
      source: 'smt',
      lastStatus: null,
      lastRunAt: null,
      lastSuccessAt: null,
      consecutiveFailures: 0,
      hoursSinceSuccess: null,
      thresholdHours: 6,
      failing: 0,
      lastError: null,
    });
  });

  it('maps success to ok and does not mark failing', () => {
    const result = evaluateSourceHealth({
      source: 'smt',
      logsNewestFirst: [row(SmtSyncStatus.success, hoursAgo(now, 1))],
      thresholdHours: 6,
      minConsecutiveFailures: 3,
      now,
    });

    expect(result.lastStatus).toBe('ok');
    expect(result.consecutiveFailures).toBe(0);
    expect(result.failing).toBe(0);
    expect(result.hoursSinceSuccess).toBeCloseTo(1);
  });

  it('treats partial as success for consecutiveFailures and lastSuccessAt', () => {
    const partialAt = hoursAgo(now, 2);
    const result = evaluateSourceHealth({
      source: 'smt',
      logsNewestFirst: [
        row(SmtSyncStatus.error, hoursAgo(now, 0.5), 'transient'),
        row(SmtSyncStatus.partial, partialAt, 'ODR timed out'),
        row(SmtSyncStatus.error, hoursAgo(now, 10), 'older'),
      ],
      thresholdHours: 6,
      minConsecutiveFailures: 3,
      now,
    });

    expect(result.lastStatus).toBe('error');
    expect(result.consecutiveFailures).toBe(1);
    expect(result.lastSuccessAt).toBe(partialAt.toISOString());
    expect(result.failing).toBe(0);
  });

  it('sets failing=1 when consecutiveFailures >= min and never succeeded', () => {
    const result = evaluateSourceHealth({
      source: 'water',
      logsNewestFirst: [
        row(SmtSyncStatus.error, hoursAgo(now, 1), 'portal unavailable'),
        row(SmtSyncStatus.error, hoursAgo(now, 2), 'portal unavailable'),
        row(SmtSyncStatus.error, hoursAgo(now, 3), 'portal unavailable'),
      ],
      thresholdHours: 24,
      minConsecutiveFailures: 3,
      now,
    });

    expect(result.consecutiveFailures).toBe(3);
    expect(result.lastSuccessAt).toBeNull();
    expect(result.hoursSinceSuccess).toBeNull();
    expect(result.failing).toBe(1);
    expect(result.lastError).toBe('portal unavailable');
  });

  it('sets failing=1 when consecutiveFailures >= min and hoursSinceSuccess > threshold', () => {
    const result = evaluateSourceHealth({
      source: 'smt',
      logsNewestFirst: [
        row(SmtSyncStatus.error, hoursAgo(now, 1), 'fail-3'),
        row(SmtSyncStatus.error, hoursAgo(now, 2), 'fail-2'),
        row(SmtSyncStatus.error, hoursAgo(now, 3), 'fail-1'),
        row(SmtSyncStatus.success, hoursAgo(now, 10)),
      ],
      thresholdHours: 6,
      minConsecutiveFailures: 3,
      now,
    });

    expect(result.consecutiveFailures).toBe(3);
    expect(result.hoursSinceSuccess).toBeCloseTo(10);
    expect(result.failing).toBe(1);
  });

  it('keeps failing=0 when consecutive failures are below the min', () => {
    const result = evaluateSourceHealth({
      source: 'smt',
      logsNewestFirst: [
        row(SmtSyncStatus.error, hoursAgo(now, 1), 'a'),
        row(SmtSyncStatus.error, hoursAgo(now, 2), 'b'),
        row(SmtSyncStatus.success, hoursAgo(now, 20)),
      ],
      thresholdHours: 6,
      minConsecutiveFailures: 3,
      now,
    });

    expect(result.consecutiveFailures).toBe(2);
    expect(result.failing).toBe(0);
  });

  it('keeps failing=0 when failures are recent relative to threshold', () => {
    const result = evaluateSourceHealth({
      source: 'smt',
      logsNewestFirst: [
        row(SmtSyncStatus.error, hoursAgo(now, 0.5), 'a'),
        row(SmtSyncStatus.error, hoursAgo(now, 1), 'b'),
        row(SmtSyncStatus.error, hoursAgo(now, 1.5), 'c'),
        row(SmtSyncStatus.success, hoursAgo(now, 3)),
      ],
      thresholdHours: 6,
      minConsecutiveFailures: 3,
      now,
    });

    expect(result.consecutiveFailures).toBe(3);
    expect(result.hoursSinceSuccess).toBeCloseTo(3);
    expect(result.failing).toBe(0);
  });

  it('uses > thresholdHours (equal age is not failing)', () => {
    const result = evaluateSourceHealth({
      source: 'smt',
      logsNewestFirst: [
        row(SmtSyncStatus.error, hoursAgo(now, 0.5), 'a'),
        row(SmtSyncStatus.error, hoursAgo(now, 1), 'b'),
        row(SmtSyncStatus.error, hoursAgo(now, 1.5), 'c'),
        row(SmtSyncStatus.success, hoursAgo(now, 6)),
      ],
      thresholdHours: 6,
      minConsecutiveFailures: 3,
      now,
    });

    expect(result.hoursSinceSuccess).toBeCloseTo(6);
    expect(result.failing).toBe(0);
  });
});
