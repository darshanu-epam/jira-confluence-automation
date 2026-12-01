import type { Pool } from 'pg';
import { processOnce, type JobWork } from '../../backend/src/jobs/processor.js';
import { recoverExpiredLeases } from '../../backend/src/jobs/queue.js';

// Polls for due jobs and processes them one at a time. Manual and scheduled jobs share this path.
// Each cycle first recovers jobs abandoned by a crashed worker, then claims at most one job.

export interface WorkerStatus {
  status: 'idle' | 'busy' | 'stopped';
  lastCycleAt: string | null;
  lastOutcome: string | null;
}

export interface LoopOptions {
  pool: Pool;
  work: JobWork;
  workerId: string;
  pollMs: number;
  now?: () => Date;
}

export interface WorkerLoop {
  status(): WorkerStatus;
  runOnce(): Promise<string | null>;
  start(): void;
  stop(): Promise<void>;
}

export const createWorkerLoop = (options: LoopOptions): WorkerLoop => {
  const now = options.now ?? (() => new Date());
  let state: WorkerStatus = { status: 'idle', lastCycleAt: null, lastOutcome: null };
  let timer: NodeJS.Timeout | null = null;
  let inFlight: Promise<unknown> = Promise.resolve();
  let stopping = false;

  const runOnce = async (): Promise<string | null> => {
    await recoverExpiredLeases(options.pool, now());
    state = { ...state, status: 'busy' };
    try {
      const outcome = await processOnce({
        pool: options.pool,
        work: options.work,
        workerId: options.workerId,
        now,
      });
      state = { status: 'idle', lastCycleAt: now().toISOString(), lastOutcome: outcome };
      return outcome;
    } catch {
      // A cycle failure stops nothing: the job's lease expires and recovery requeues it. Only a fixed
      // code is kept, because error messages may contain configuration or payload details.
      state = { status: 'idle', lastCycleAt: now().toISOString(), lastOutcome: 'cycle_error' };
      return 'cycle_error';
    }
  };

  const tick = () => {
    if (stopping) return;
    inFlight = runOnce().finally(() => {
      if (!stopping) timer = setTimeout(tick, options.pollMs);
    });
  };

  return {
    status: () => ({ ...state }),
    runOnce,
    start() {
      stopping = false;
      tick();
    },
    async stop() {
      stopping = true;
      if (timer) clearTimeout(timer);
      await inFlight;
      state = { ...state, status: 'stopped' };
    },
  };
};
