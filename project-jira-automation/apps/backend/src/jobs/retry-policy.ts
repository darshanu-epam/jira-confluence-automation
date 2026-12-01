// Retry policy for durable report jobs. Retryable failures are transient (rate limits, server
// errors, timeouts, network faults); permanent failures (auth, invalid configuration, malformed
// data) never retry, because repeating them cannot succeed.

export type FailureClass = 'retryable' | 'permanent';

export const MAX_ATTEMPTS_LIMIT = 3;
export const BASE_BACKOFF_MS = 30_000;
export const MAX_BACKOFF_MS = 300_000;

const RETRYABLE_CODES = new Set([
  'JIRA_RATE_LIMITED',
  'JIRA_SERVER_ERROR',
  'JIRA_TIMEOUT',
  'JIRA_NETWORK',
]);

// Unknown codes are permanent: an unclassified failure must not loop.
export const classifyFailure = (code: string): FailureClass =>
  RETRYABLE_CODES.has(code) ? 'retryable' : 'permanent';

// Exponential backoff: base * 2^(attempt - 1), capped. attempt is the attempt that just failed (1-based).
export const backoffMs = (attempt: number): number => {
  if (!Number.isInteger(attempt) || attempt < 1) {
    throw new Error('attempt must be a positive integer');
  }
  return Math.min(BASE_BACKOFF_MS * 2 ** (attempt - 1), MAX_BACKOFF_MS);
};

// Decides the next state after a failed attempt.
export const decideAfterFailure = (
  code: string,
  attemptCount: number,
  maxAttempts: number,
): { next: 'retry_wait'; backoffMs: number } | { next: 'failed' } => {
  const limit = Math.min(maxAttempts, MAX_ATTEMPTS_LIMIT);
  if (classifyFailure(code) === 'permanent' || attemptCount >= limit) {
    return { next: 'failed' };
  }
  return { next: 'retry_wait', backoffMs: backoffMs(attemptCount) };
};
