import { createHash, randomUUID } from 'node:crypto';
import type { Pool, PoolClient } from 'pg';
import type { RunStatus } from '../runs/lifecycle.js';
import type { ReportingWindow } from '../runs/reporting-window.js';

export interface ReportRun {
  id: string;
  parentRunId: string | null;
  periodStart: Date;
  periodEnd: Date;
  sourceMode: 'live' | 'mock';
  triggerKind: 'manual' | 'scheduled';
  status: RunStatus;
  reviewStatus: 'pending_review' | 'reviewed' | 'approved';
  warningCount: number;
  failureCode: string | null;
  requestedAt: Date;
}

export interface RunConfigurationSnapshot {
  configRevisionId: string;
  schemaVersion: number;
  configuration: unknown;
}

export interface CreateRunInput {
  sourceMode: 'live' | 'mock';
  window: ReportingWindow;
  parentRunId?: string;
  idempotency?: IdempotencyContext;
  snapshot: RunConfigurationSnapshot;
}

export interface IdempotencyContext {
  principalScope: string;
  endpointScope: 'report-runs:create' | 'report-runs:regenerate';
  key: string;
  fingerprint: string;
}

export class IdempotencyConflictError extends Error {
  constructor() {
    super('This Idempotency-Key was already used with a different request');
    this.name = 'IdempotencyConflictError';
  }
}

export class RunNotFoundError extends Error {
  constructor() {
    super('Report run not found');
    this.name = 'RunNotFoundError';
  }
}

export class InvalidCursorError extends Error {
  constructor() {
    super('Pagination cursor is invalid');
    this.name = 'InvalidCursorError';
  }
}

interface RunRow {
  id: string;
  parent_run_id: string | null;
  period_start: Date;
  period_end: Date;
  source_mode: 'live' | 'mock';
  trigger_kind: 'manual' | 'scheduled';
  status: RunStatus;
  review_status: 'pending_review' | 'reviewed' | 'approved';
  warning_count: number;
  failure_code: string | null;
  requested_at: Date;
}

const toRun = (row: RunRow): ReportRun => ({
  id: row.id,
  parentRunId: row.parent_run_id,
  periodStart: row.period_start,
  periodEnd: row.period_end,
  sourceMode: row.source_mode,
  triggerKind: row.trigger_kind,
  status: row.status,
  reviewStatus: row.review_status,
  warningCount: row.warning_count,
  failureCode: row.failure_code,
  requestedAt: row.requested_at,
});

const RUN_COLUMNS = `id, parent_run_id, period_start, period_end, source_mode, trigger_kind,
  status, review_status, warning_count, failure_code, requested_at`;

const hashKey = (key: string): string => createHash('sha256').update(key).digest('hex');

const insertRunWithJob = async (client: PoolClient, input: CreateRunInput): Promise<ReportRun> => {
  const runId = randomUUID();
  const inserted = await client.query<RunRow>(
    `INSERT INTO report_runs
       (id, parent_run_id, period_start, period_end, source_mode, trigger_kind, status)
     VALUES ($1, $2, $3, $4, $5, 'manual', 'queued')
     RETURNING ${RUN_COLUMNS}`,
    [runId, input.parentRunId ?? null, input.window.start, input.window.end, input.sourceMode],
  );
  const run = inserted.rows[0];
  if (!run) {
    throw new Error('Run insert returned no row');
  }

  await client.query(
    `INSERT INTO report_config_snapshots
       (report_run_id, config_revision_id, schema_version, configuration_json)
     VALUES ($1, $2, $3, $4)`,
    [
      runId,
      input.snapshot.configRevisionId,
      input.snapshot.schemaVersion,
      JSON.stringify(input.snapshot.configuration),
    ],
  );

  const idem = input.idempotency;
  await client.query(
    `INSERT INTO durable_jobs
       (id, report_run_id, job_type, trigger_kind, principal_scope, endpoint_scope,
        idempotency_key_hash, request_fingerprint, status, max_attempts)
     VALUES ($1, $2, 'report_generation', 'manual', $3, $4, $5, $6, 'queued', 3)`,
    [
      randomUUID(),
      runId,
      idem?.principalScope ?? null,
      idem?.endpointScope ?? null,
      idem ? hashKey(idem.key) : null,
      idem?.fingerprint ?? null,
    ],
  );
  return toRun(run);
};

export const createRun = async (pool: Pool, input: CreateRunInput): Promise<ReportRun> => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const run = await insertRunWithJob(client, input);
    await client.query('COMMIT');
    return run;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

// Returns the existing run for a repeated key with the same fingerprint, or null when the key
// is unused. A key reused with a different request is a conflict.
export const findRunByIdempotencyKey = async (
  pool: Pool,
  context: IdempotencyContext,
): Promise<ReportRun | null> => {
  const result = await pool.query<RunRow & { request_fingerprint: string }>(
    `SELECT r.id, r.parent_run_id, r.period_start, r.period_end, r.source_mode,
            r.trigger_kind, r.status, r.review_status, r.warning_count, r.failure_code,
            r.requested_at, j.request_fingerprint
       FROM durable_jobs j
       JOIN report_runs r ON r.id = j.report_run_id
      WHERE j.principal_scope = $1 AND j.endpoint_scope = $2 AND j.idempotency_key_hash = $3`,
    [context.principalScope, context.endpointScope, hashKey(context.key)],
  );
  const row = result.rows[0];
  if (!row) {
    return null;
  }
  if (row.request_fingerprint !== context.fingerprint) {
    throw new IdempotencyConflictError();
  }
  return toRun(row);
};

export const getRun = async (pool: Pool, runId: string): Promise<ReportRun> => {
  const result = await pool.query<RunRow>(`SELECT ${RUN_COLUMNS} FROM report_runs WHERE id = $1`, [
    runId,
  ]);
  const row = result.rows[0];
  if (!row) {
    throw new RunNotFoundError();
  }
  return toRun(row);
};

interface CursorPayload {
  requestedAt: string;
  id: string;
}

const encodeCursor = (run: ReportRun): string =>
  Buffer.from(
    JSON.stringify({
      requestedAt: run.requestedAt.toISOString(),
      id: run.id,
    } satisfies CursorPayload),
  ).toString('base64url');

const decodeCursor = (cursor: string): CursorPayload => {
  try {
    const parsed = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')) as CursorPayload;
    if (
      typeof parsed.requestedAt !== 'string' ||
      Number.isNaN(Date.parse(parsed.requestedAt)) ||
      typeof parsed.id !== 'string'
    ) {
      throw new InvalidCursorError();
    }
    return parsed;
  } catch {
    throw new InvalidCursorError();
  }
};

export interface RunPage {
  items: ReportRun[];
  nextCursor: string | null;
}

// Newest first, ordered by (requested_at, id) so the order is total and stable.
export const listRuns = async (pool: Pool, limit: number, cursor?: string): Promise<RunPage> => {
  const params: unknown[] = [limit + 1];
  let where = '';
  if (cursor !== undefined) {
    const decoded = decodeCursor(cursor);
    params.push(decoded.requestedAt, decoded.id);
    where = 'WHERE (requested_at, id) < ($2::timestamptz, $3::uuid)';
  }
  const result = await pool.query<RunRow>(
    `SELECT ${RUN_COLUMNS} FROM report_runs ${where}
      ORDER BY requested_at DESC, id DESC
      LIMIT $1`,
    params,
  );
  const hasMore = result.rows.length > limit;
  const items = result.rows.slice(0, limit).map(toRun);
  const last = items.at(-1);
  return {
    items,
    nextCursor: hasMore && last ? encodeCursor(last) : null,
  };
};
