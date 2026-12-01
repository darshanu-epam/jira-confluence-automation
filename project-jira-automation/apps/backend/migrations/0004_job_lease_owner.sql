-- Records which worker holds a job's lease. State changes check this owner so a stale worker
-- whose lease expired cannot overwrite the state set by the worker that recovered the job.
ALTER TABLE durable_jobs ADD COLUMN lease_owner TEXT;

CREATE INDEX durable_jobs_due_idx ON durable_jobs (status, next_attempt_at);
