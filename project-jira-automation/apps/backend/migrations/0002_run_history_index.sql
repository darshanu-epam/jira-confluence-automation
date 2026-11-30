-- Supports stable, bounded run history: newest first with a unique tie-breaker.
CREATE INDEX report_runs_history_idx ON report_runs (requested_at DESC, id DESC);

-- A run's idempotency record is keyed by principal, endpoint, and hashed key.
-- Duplicate submissions return the existing run instead of creating another.
CREATE INDEX durable_jobs_run_idx ON durable_jobs (report_run_id);
