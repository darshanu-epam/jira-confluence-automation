import type { Pool } from 'pg';
import { assertTransition, type RunStatus } from '../runs/lifecycle.js';
import { claimNextJob, completeJob, heartbeat, recordFailure, type ClaimedJob } from './queue.js';

// Runs one claimed job. Manual and scheduled jobs both go through here, so they share one code
// path. The report work itself is injected: this module owns job and run state, not report content.

export interface JobWork {
  // Returns the terminal run status, or throws a failure whose code decides retry vs permanent.
  execute(job: ClaimedJob): Promise<'succeeded' | 'incomplete' | 'failed'>;
}

export interface ProcessorOptions {
  pool: Pool;
  work: JobWork;
  workerId: string;
  now?: () => Date;
}

export class JobFailureError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'JobFailureError';
    this.code = code;
  }
}

const setRunStatus = async (
  pool: Pool,
  runId: string,
  from: RunStatus,
  to: RunStatus,
  now: Date,
) => {
  assertTransition(from, to);
  await pool.query(
    `UPDATE report_runs SET status = $2, started_at = COALESCE(started_at, $3),
            completed_at = CASE WHEN $2 IN ('succeeded','incomplete','failed') THEN $3 ELSE completed_at END
      WHERE id = $1 AND status = $4`,
    [runId, to, now, from],
  );
};

// Processes at most one job. Returns the outcome, or null when no job was due.
export const processOnce = async (options: ProcessorOptions): Promise<string | null> => {
  const now = options.now ?? (() => new Date());
  const job = await claimNextJob(options.pool, now(), options.workerId);
  if (!job) return null;

  // A retry attempt finds its run already running, so only the first attempt moves queued -> running.
  if (job.attemptCount === 1) {
    await setRunStatus(options.pool, job.reportRunId, 'queued', 'running', now());
  }
  // Keeps the lease alive while the work runs; a failed renewal means ownership was lost.
  const beat = await heartbeat(options.pool, job.id, options.workerId, now());
  if (!beat) return 'lost';

  try {
    const outcome = await options.work.execute(job);
    await setRunStatus(options.pool, job.reportRunId, 'running', outcome, now());
    await completeJob(options.pool, { id: job.id, workerId: options.workerId }, outcome, now());
    return outcome;
  } catch (error) {
    const code = error instanceof JobFailureError ? error.code : 'JOB_UNEXPECTED';
    const result = await recordFailure(
      options.pool,
      {
        id: job.id,
        workerId: options.workerId,
        attemptCount: job.attemptCount,
        maxAttempts: job.maxAttempts,
      },
      code,
      now(),
    );
    if (result === 'failed') {
      await setRunStatus(options.pool, job.reportRunId, 'running', 'failed', now());
    }
    return result;
  }
};
