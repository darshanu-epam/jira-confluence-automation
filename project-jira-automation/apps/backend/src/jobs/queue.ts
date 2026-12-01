import type { Pool, PoolClient } from 'pg';
import { decideAfterFailure } from './retry-policy.js';

// Durable job queue on PostgreSQL. A job is claimed under a lease; the worker renews the lease
// while it runs. An expired lease means the worker is gone, so the job is recovered.

export const LEASE_MS = 120_000;

export interface ClaimedJob {
  id: string;
  reportRunId: string;
  attemptCount: number;
  maxAttempts: number;
}

interface JobRow {
  id: string;
  report_run_id: string;
  attempt_count: number;
  max_attempts: number;
}

const toClaimed = (row: JobRow): ClaimedJob => ({
  id: row.id,
  reportRunId: row.report_run_id,
  attemptCount: row.attempt_count,
  maxAttempts: row.max_attempts,
});

// Claims one due job. SKIP LOCKED lets concurrent workers claim different jobs without waiting.
export const claimNextJob = async (
  pool: Pool,
  now: Date,
  workerId: string,
): Promise<ClaimedJob | null> => {
  const leaseExpiresAt = new Date(now.getTime() + LEASE_MS);
  const result = await pool.query<JobRow>(
    `UPDATE durable_jobs
        SET status = 'running',
            attempt_count = attempt_count + 1,
            lease_expires_at = $3,
            lease_owner = $2,
            updated_at = $1
      WHERE id = (
        SELECT id FROM durable_jobs
         WHERE (status = 'queued' OR (status = 'retry_wait' AND next_attempt_at <= $1))
           AND attempt_count < max_attempts
         ORDER BY created_at
         FOR UPDATE SKIP LOCKED
         LIMIT 1
      )
      RETURNING id, report_run_id, attempt_count, max_attempts`,
    [now, workerId, leaseExpiresAt],
  );
  const row = result.rows[0];
  return row ? toClaimed(row) : null;
};

// Extends the lease only while this worker still owns it. Returns false when ownership was lost.
export const heartbeat = async (
  pool: Pool,
  jobId: string,
  workerId: string,
  now: Date,
): Promise<boolean> => {
  const result = await pool.query(
    `UPDATE durable_jobs
        SET lease_expires_at = $3, updated_at = $4
      WHERE id = $1 AND status = 'running' AND lease_owner = $2`,
    [jobId, workerId, new Date(now.getTime() + LEASE_MS), now],
  );
  return (result.rowCount ?? 0) === 1;
};

// Records a failed attempt. Retryable failures go to retry_wait with backoff; permanent or
// exhausted failures become terminal. Ownership is checked so a stale worker cannot overwrite state.
export const recordFailure = async (
  pool: Pool,
  job: { id: string; workerId: string; attemptCount: number; maxAttempts: number },
  failureCode: string,
  now: Date,
): Promise<'retry_wait' | 'failed' | 'lost'> => {
  const decision = decideAfterFailure(failureCode, job.attemptCount, job.maxAttempts);
  if (decision.next === 'retry_wait') {
    const nextAt = new Date(now.getTime() + decision.backoffMs);
    const result = await pool.query(
      `UPDATE durable_jobs
          SET status = 'retry_wait', next_attempt_at = $4, last_failure_code = $3,
              lease_expires_at = NULL, lease_owner = NULL, updated_at = $5
        WHERE id = $1 AND status = 'running' AND lease_owner = $2`,
      [job.id, job.workerId, failureCode, nextAt, now],
    );
    return (result.rowCount ?? 0) === 1 ? 'retry_wait' : 'lost';
  }
  const result = await pool.query(
    `UPDATE durable_jobs
        SET status = 'failed', last_failure_code = $3,
            lease_expires_at = NULL, lease_owner = NULL, updated_at = $4
      WHERE id = $1 AND status = 'running' AND lease_owner = $2`,
    [job.id, job.workerId, failureCode, now],
  );
  return (result.rowCount ?? 0) === 1 ? 'failed' : 'lost';
};

// Marks a job terminal after its run completed. Ownership is checked.
export const completeJob = async (
  client: PoolClient | Pool,
  job: { id: string; workerId: string },
  status: 'succeeded' | 'incomplete' | 'failed',
  now: Date,
): Promise<boolean> => {
  const result = await client.query(
    `UPDATE durable_jobs
        SET status = $3, lease_expires_at = NULL, lease_owner = NULL, updated_at = $4
      WHERE id = $1 AND status = 'running' AND lease_owner = $2`,
    [job.id, job.workerId, status, now],
  );
  return (result.rowCount ?? 0) === 1;
};

// Requeues jobs whose lease expired (abandoned by a crashed worker). The job keeps its
// report_run_id, so recovery never creates a second report for the same run.
export const recoverExpiredLeases = async (pool: Pool, now: Date): Promise<number> => {
  const result = await pool.query(
    `UPDATE durable_jobs
        SET status = 'queued', lease_expires_at = NULL, lease_owner = NULL, updated_at = $1
      WHERE status = 'running' AND lease_expires_at < $1
        AND attempt_count < max_attempts`,
    [now],
  );
  return result.rowCount ?? 0;
};
