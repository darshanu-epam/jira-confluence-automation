import { fileURLToPath } from 'node:url';
import { Pool } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { applyMigrations, loadMigrations } from '../storage/database.js';
import {
  BASE_BACKOFF_MS,
  MAX_BACKOFF_MS,
  backoffMs,
  classifyFailure,
  decideAfterFailure,
} from './retry-policy.js';
import {
  LEASE_MS,
  claimNextJob,
  completeJob,
  heartbeat,
  recordFailure,
  recoverExpiredLeases,
} from './queue.js';
import { JobFailureError, processOnce } from './processor.js';
import { sprintCollectionWork } from './sprint-work.js';

describe('retry policy', () => {
  it('classifies transient Jira faults as retryable and everything else as permanent', () => {
    expect(classifyFailure('JIRA_RATE_LIMITED')).toBe('retryable');
    expect(classifyFailure('JIRA_SERVER_ERROR')).toBe('retryable');
    expect(classifyFailure('JIRA_AUTH')).toBe('permanent');
    expect(classifyFailure('CONFIGURATION_INVALID')).toBe('permanent');
    expect(classifyFailure('SOMETHING_UNKNOWN')).toBe('permanent');
  });

  it('backs off exponentially and never exceeds the cap', () => {
    expect(backoffMs(1)).toBe(BASE_BACKOFF_MS);
    expect(backoffMs(2)).toBe(BASE_BACKOFF_MS * 2);
    expect(backoffMs(20)).toBe(MAX_BACKOFF_MS);
    expect(() => backoffMs(0)).toThrow();
  });

  it('never retries a permanent failure, and stops at the attempt limit', () => {
    expect(decideAfterFailure('JIRA_AUTH', 1, 3)).toEqual({ next: 'failed' });
    expect(decideAfterFailure('JIRA_RATE_LIMITED', 3, 3)).toEqual({ next: 'failed' });
    expect(decideAfterFailure('JIRA_RATE_LIMITED', 1, 3)).toEqual({
      next: 'retry_wait',
      backoffMs: BASE_BACKOFF_MS,
    });
  });

  it('caps max attempts at three even if the row allows more', () => {
    expect(decideAfterFailure('JIRA_RATE_LIMITED', 3, 10)).toEqual({ next: 'failed' });
  });
});

const databaseUrl = process.env.TEST_DATABASE_URL;
const describeWithDatabase = databaseUrl ? describe : describe.skip;

describeWithDatabase('durable job queue (PostgreSQL)', () => {
  let pool: Pool;
  const now = new Date('2026-11-27T12:00:00+05:30');

  beforeAll(async () => {
    pool = new Pool({ connectionString: databaseUrl });
    await applyMigrations(
      pool,
      await loadMigrations(fileURLToPath(new URL('../../migrations', import.meta.url))),
    );
  });

  beforeEach(async () => {
    await pool.query('TRUNCATE durable_jobs, report_config_snapshots, report_runs CASCADE');
  });

  afterAll(async () => {
    await pool.end();
  });

  const seedJob = async () => {
    const run = await pool.query<{ id: string }>(
      `INSERT INTO report_runs (id, period_start, period_end, source_mode, trigger_kind, status)
       VALUES (gen_random_uuid(), $1, $2, 'mock', 'manual', 'queued') RETURNING id`,
      [new Date('2026-11-23T00:00:00+05:30'), new Date('2026-11-27T18:00:00+05:30')],
    );
    const job = await pool.query<{ id: string }>(
      `INSERT INTO durable_jobs (id, report_run_id, job_type, trigger_kind, status, max_attempts)
       VALUES (gen_random_uuid(), $1, 'report_generation', 'manual', 'queued', 3) RETURNING id`,
      [run.rows[0]?.id],
    );
    return { runId: run.rows[0]?.id as string, jobId: job.rows[0]?.id as string };
  };

  it('claims a queued job once; a second worker gets nothing while the lease is held', async () => {
    const { jobId } = await seedJob();
    const first = await claimNextJob(pool, now, 'worker-a');
    const second = await claimNextJob(pool, now, 'worker-b');
    expect(first?.id).toBe(jobId);
    expect(first?.attemptCount).toBe(1);
    expect(second).toBeNull();
  });

  it('renews the lease only for the owning worker', async () => {
    const { jobId } = await seedJob();
    await claimNextJob(pool, now, 'worker-a');
    expect(await heartbeat(pool, jobId, 'worker-a', now)).toBe(true);
    expect(await heartbeat(pool, jobId, 'worker-b', now)).toBe(false);
  });

  it('recovers an abandoned job after its lease expires without creating a second run', async () => {
    const { jobId, runId } = await seedJob();
    await claimNextJob(pool, now, 'worker-a');
    const later = new Date(now.getTime() + LEASE_MS + 1000);

    expect(await recoverExpiredLeases(pool, later)).toBe(1);
    const reclaimed = await claimNextJob(pool, later, 'worker-b');

    expect(reclaimed?.id).toBe(jobId);
    expect(reclaimed?.reportRunId).toBe(runId);
    const runs = await pool.query('SELECT count(*)::int AS n FROM report_runs');
    expect(runs.rows[0]?.n).toBe(1);
  });

  it('rejects a stale worker that lost its lease from overwriting state', async () => {
    const { jobId } = await seedJob();
    const claimed = await claimNextJob(pool, now, 'worker-a');
    const later = new Date(now.getTime() + LEASE_MS + 1000);
    await recoverExpiredLeases(pool, later);
    await claimNextJob(pool, later, 'worker-b');

    expect(await completeJob(pool, { id: jobId, workerId: 'worker-a' }, 'succeeded', later)).toBe(
      false,
    );
    expect(claimed).not.toBeNull();
  });

  it('moves a retryable failure to retry_wait, and a permanent one to failed', async () => {
    const { jobId } = await seedJob();
    const claimed = await claimNextJob(pool, now, 'worker-a');
    if (!claimed) throw new Error('expected a claimed job');
    const outcome = await recordFailure(
      pool,
      { id: jobId, workerId: 'worker-a', attemptCount: claimed.attemptCount, maxAttempts: 3 },
      'JIRA_RATE_LIMITED',
      now,
    );
    expect(outcome).toBe('retry_wait');
    const row = await pool.query(
      'SELECT status, last_failure_code FROM durable_jobs WHERE id = $1',
      [jobId],
    );
    expect(row.rows[0]).toMatchObject({
      status: 'retry_wait',
      last_failure_code: 'JIRA_RATE_LIMITED',
    });
  });

  it('processes a job end to end and records the terminal run status', async () => {
    const { runId } = await seedJob();
    const outcome = await processOnce({
      pool,
      workerId: 'worker-a',
      now: () => now,
      work: { execute: async () => 'succeeded' },
    });
    expect(outcome).toBe('succeeded');
    const run = await pool.query('SELECT status FROM report_runs WHERE id = $1', [runId]);
    expect(run.rows[0]?.status).toBe('succeeded');
  });

  it('retries a transient failure and fails the run once attempts are exhausted', async () => {
    const { runId } = await seedJob();
    const work = {
      execute: async () => {
        throw new JobFailureError('JIRA_SERVER_ERROR', 'Jira unavailable');
      },
    };
    const retryAt = now;
    expect(await processOnce({ pool, workerId: 'worker-a', now: () => retryAt, work })).toBe(
      'retry_wait',
    );

    // Each retry waits out its backoff, so the clock advances past the cap before every attempt.
    const later = new Date(retryAt.getTime() + MAX_BACKOFF_MS + 1);
    expect(await processOnce({ pool, workerId: 'worker-a', now: () => later, work })).toBe(
      'retry_wait',
    );
    const evenLater = new Date(later.getTime() + MAX_BACKOFF_MS + 1);
    expect(await processOnce({ pool, workerId: 'worker-a', now: () => evenLater, work })).toBe(
      'failed',
    );
    const run = await pool.query('SELECT status FROM report_runs WHERE id = $1', [runId]);
    expect(run.rows[0]?.status).toBe('failed');
  });

  it('fails the sprint step permanently and stores no metrics when Jira credentials are missing', async () => {
    const { runId } = await seedJob();
    const previous = { ...process.env };
    delete process.env.JIRA_SITE_URL;
    delete process.env.JIRA_EMAIL;
    delete process.env.JIRA_API_TOKEN;
    try {
      const outcome = await processOnce({
        pool,
        workerId: 'worker-a',
        now: () => now,
        work: sprintCollectionWork(pool, () => now),
      });
      expect(outcome).toBe('failed');
      const metrics = await pool.query(
        'SELECT count(*)::int AS n FROM report_metrics WHERE report_run_id = $1',
        [runId],
      );
      expect(metrics.rows[0]?.n).toBe(0);
      const job = await pool.query('SELECT last_failure_code FROM durable_jobs');
      expect(job.rows[0]?.last_failure_code).toBe('JIRA_CREDENTIALS_MISSING');
    } finally {
      process.env = previous;
    }
  });

  it('marks the run failed immediately on a permanent failure', async () => {
    const { runId } = await seedJob();
    const work = {
      execute: async () => {
        throw new JobFailureError('JIRA_AUTH', 'bad token');
      },
    };
    expect(await processOnce({ pool, workerId: 'worker-a', now: () => now, work })).toBe('failed');
    const run = await pool.query('SELECT status FROM report_runs WHERE id = $1', [runId]);
    expect(run.rows[0]?.status).toBe('failed');
  });
});
