import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NamespaceNotFoundError } from '@temporalio/client';
import { msToTs } from '@temporalio/common';

const mockDescribeNamespace = vi.fn();
const mockUpdateNamespace = vi.fn();
const mockRegisterNamespace = vi.fn();
const mockConnect = vi.fn();

vi.mock('@temporalio/client', async () => {
  const actual = await vi.importActual<typeof import('@temporalio/client')>(
    '@temporalio/client'
  );
  return {
    ...actual,
    Connection: {
      connect: (...args: unknown[]) => mockConnect(...args),
    },
  };
});

import { ensureNamespaceRetention } from './namespace';

describe('ensureNamespaceRetention', () => {
  const previousRetentionDays = process.env.TEMPORAL_RETENTION_DAYS;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.TEMPORAL_RETENTION_DAYS = '14';
    mockConnect.mockResolvedValue({
      workflowService: {
        describeNamespace: mockDescribeNamespace,
        updateNamespace: mockUpdateNamespace,
        registerNamespace: mockRegisterNamespace,
      },
    });
  });

  afterEach(() => {
    if (previousRetentionDays === undefined) {
      delete process.env.TEMPORAL_RETENTION_DAYS;
    } else {
      process.env.TEMPORAL_RETENTION_DAYS = previousRetentionDays;
    }
  });

  it('updates retention when the namespace exists with a different value', async () => {
    mockDescribeNamespace.mockResolvedValue({
      config: {
        workflowExecutionRetentionTtl: msToTs('1 day'),
      },
    });
    mockUpdateNamespace.mockResolvedValue({});

    await ensureNamespaceRetention();

    expect(mockUpdateNamespace).toHaveBeenCalledWith({
      namespace: 'default',
      config: {
        workflowExecutionRetentionTtl: msToTs('14 days'),
      },
    });
    expect(mockRegisterNamespace).not.toHaveBeenCalled();
  });

  it('is a no-op when retention already matches', async () => {
    mockDescribeNamespace.mockResolvedValue({
      config: {
        workflowExecutionRetentionTtl: msToTs('14 days'),
      },
    });

    await ensureNamespaceRetention();

    expect(mockUpdateNamespace).not.toHaveBeenCalled();
    expect(mockRegisterNamespace).not.toHaveBeenCalled();
  });

  it('registers the namespace with retention when it does not exist', async () => {
    mockDescribeNamespace.mockRejectedValue(
      new NamespaceNotFoundError('default')
    );
    mockRegisterNamespace.mockResolvedValue({});

    await ensureNamespaceRetention();

    expect(mockRegisterNamespace).toHaveBeenCalledWith({
      namespace: 'default',
      workflowExecutionRetentionPeriod: msToTs('14 days'),
    });
    expect(mockUpdateNamespace).not.toHaveBeenCalled();
  });
});
