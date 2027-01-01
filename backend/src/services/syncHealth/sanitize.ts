const MAX_ERROR_LENGTH = 200;

/**
 * Keep sync error strings short and strip common secret-bearing patterns
 * before returning them to Grafana / clients.
 */
export function sanitizeSyncError(
  error: string | null | undefined
): string | null {
  if (error == null) {
    return null;
  }

  const trimmed = error.trim();
  if (!trimmed) {
    return null;
  }

  let sanitized = trimmed
    .replace(/Bearer\s+\S+/gi, 'Bearer [REDACTED]')
    .replace(/(Authorization\s*[:=]\s*)\S+/gi, '$1[REDACTED]')
    .replace(/(Cookie\s*[:=]\s*)[^\s;]+/gi, '$1[REDACTED]')
    .replace(/(Set-Cookie\s*[:=]\s*)[^\s;]+/gi, '$1[REDACTED]')
    .replace(/((?:access|refresh|id)_?token\s*[:=]\s*)\S+/gi, '$1[REDACTED]')
    .replace(/(password\s*[:=]\s*)\S+/gi, '$1[REDACTED]')
    .replace(/(api[_-]?key\s*[:=]\s*)\S+/gi, '$1[REDACTED]')
    .replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, '[REDACTED_JWT]');

  if (sanitized.length > MAX_ERROR_LENGTH) {
    sanitized = sanitized.slice(0, MAX_ERROR_LENGTH);
  }

  return sanitized;
}
