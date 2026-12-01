import type { Pool } from 'pg';
import { getRun } from '../storage/run-repository.js';

// Review, approval, and commentary persistence. Schema rules still apply: review needs a succeeded
// run, and commentary is append-only with increasing revision numbers.

export class ReviewStateError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'ReviewStateError';
    this.code = code;
  }
}

export interface CommentaryRevision {
  revisionNumber: number;
  highlights: string[];
  nextSteps: string[];
  createdAt: string;
}

export interface ArtifactView {
  id: string;
  artifactType: 'powerpoint' | 'metrics';
  filename: string;
  contentType: string;
  sizeBytes: number;
  checksum: string;
  generatedAt: string;
}

export const markReviewed = async (pool: Pool, runId: string, now: Date): Promise<void> => {
  const run = await getRun(pool, runId);
  if (run.status !== 'succeeded') {
    throw new ReviewStateError('RUN_NOT_SUCCEEDED', 'Only succeeded runs can be reviewed');
  }
  if (run.reviewStatus !== 'pending_review') {
    throw new ReviewStateError('INVALID_REVIEW_TRANSITION', 'The run is not pending review');
  }
  await pool.query(
    `UPDATE report_runs SET review_status = 'reviewed', reviewed_at = $2, reviewed_by = 'manager'
      WHERE id = $1 AND review_status = 'pending_review'`,
    [runId, now],
  );
};

export const approveRun = async (pool: Pool, runId: string, now: Date): Promise<void> => {
  const run = await getRun(pool, runId);
  if (run.reviewStatus !== 'reviewed') {
    throw new ReviewStateError('INVALID_REVIEW_TRANSITION', 'Only reviewed runs can be approved');
  }
  await pool.query(
    `UPDATE report_runs SET review_status = 'approved', approved_at = $2, approved_by = 'manager'
      WHERE id = $1 AND review_status = 'reviewed'`,
    [runId, now],
  );
};

// Commentary edits clear review and approval, so a changed report must be reviewed again.
export const saveCommentary = async (
  pool: Pool,
  runId: string,
  input: { highlights: string[]; nextSteps: string[] },
  now: Date,
): Promise<CommentaryRevision> => {
  await getRun(pool, runId);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const next = await client.query<{ n: number }>(
      `SELECT COALESCE(MAX(revision_number), 0) + 1 AS n
         FROM report_commentary_revisions WHERE report_run_id = $1`,
      [runId],
    );
    const revisionNumber = Number(next.rows[0]?.n ?? 1);
    await client.query(
      `INSERT INTO report_commentary_revisions
         (report_run_id, revision_number, highlights, next_steps, created_at)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        runId,
        revisionNumber,
        JSON.stringify(input.highlights),
        JSON.stringify(input.nextSteps),
        now,
      ],
    );
    await client.query(
      `UPDATE report_runs SET review_status = 'pending_review', reviewed_at = NULL, reviewed_by = NULL,
              approved_at = NULL, approved_by = NULL
        WHERE id = $1 AND review_status <> 'pending_review'`,
      [runId],
    );
    await client.query('COMMIT');
    return { revisionNumber, ...input, createdAt: now.toISOString() };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

export const latestCommentary = async (
  pool: Pool,
  runId: string,
): Promise<CommentaryRevision | null> => {
  await getRun(pool, runId);
  const result = await pool.query<{
    revision_number: number;
    highlights: string[];
    next_steps: string[];
    created_at: Date;
  }>(
    `SELECT revision_number, highlights, next_steps, created_at
       FROM report_commentary_revisions
      WHERE report_run_id = $1
      ORDER BY revision_number DESC
      LIMIT 1`,
    [runId],
  );
  const row = result.rows[0];
  return row
    ? {
        revisionNumber: row.revision_number,
        highlights: row.highlights,
        nextSteps: row.next_steps,
        createdAt: row.created_at.toISOString(),
      }
    : null;
};

export const listArtifacts = async (pool: Pool, runId: string): Promise<ArtifactView[]> => {
  await getRun(pool, runId);
  const result = await pool.query<{
    id: string;
    artifact_type: 'powerpoint' | 'metrics';
    filename: string;
    content_type: string;
    size_bytes: string;
    checksum: string;
    generated_at: Date;
  }>(
    `SELECT id, artifact_type, filename, content_type, size_bytes, checksum, generated_at
       FROM report_artifacts WHERE report_run_id = $1 ORDER BY generated_at`,
    [runId],
  );
  return result.rows.map((row) => ({
    id: row.id,
    artifactType: row.artifact_type,
    filename: row.filename,
    contentType: row.content_type,
    sizeBytes: Number(row.size_bytes),
    checksum: row.checksum,
    generatedAt: row.generated_at.toISOString(),
  }));
};

// Returns the storage key for an artifact that belongs to this run only; another run's artifact
// is treated as not found.
export const artifactStorageKey = async (
  pool: Pool,
  runId: string,
  artifactId: string,
): Promise<{ storageKey: string; contentType: string; filename: string } | null> => {
  const result = await pool.query<{ storage_key: string; content_type: string; filename: string }>(
    'SELECT storage_key, content_type, filename FROM report_artifacts WHERE id = $1 AND report_run_id = $2',
    [artifactId, runId],
  );
  const row = result.rows[0];
  return row
    ? { storageKey: row.storage_key, contentType: row.content_type, filename: row.filename }
    : null;
};
