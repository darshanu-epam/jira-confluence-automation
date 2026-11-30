CREATE TABLE app_configuration_revisions (
  id BIGSERIAL PRIMARY KEY,
  revision_number INTEGER NOT NULL UNIQUE CHECK (revision_number > 0),
  schema_version INTEGER NOT NULL CHECK (schema_version > 0),
  configuration_json JSONB NOT NULL,
  validation_status TEXT NOT NULL CHECK (validation_status IN ('valid', 'invalid')),
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  created_by TEXT NOT NULL DEFAULT 'manager' CHECK (created_by = 'manager'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  activated_at TIMESTAMPTZ
);

CREATE UNIQUE INDEX app_configuration_one_active
  ON app_configuration_revisions (is_active) WHERE is_active;

CREATE TABLE report_runs (
  id UUID PRIMARY KEY,
  parent_run_id UUID REFERENCES report_runs (id),
  period_start TIMESTAMPTZ NOT NULL,
  period_end TIMESTAMPTZ NOT NULL,
  source_mode TEXT NOT NULL CHECK (source_mode IN ('live', 'mock')),
  trigger_kind TEXT NOT NULL CHECK (trigger_kind IN ('manual', 'scheduled')),
  status TEXT NOT NULL CHECK (status IN ('queued', 'running', 'succeeded', 'incomplete', 'failed')),
  review_status TEXT NOT NULL DEFAULT 'pending_review'
    CHECK (review_status IN ('pending_review', 'reviewed', 'approved')),
  reviewed_at TIMESTAMPTZ,
  reviewed_by TEXT CHECK (reviewed_by IS NULL OR reviewed_by = 'manager'),
  approved_at TIMESTAMPTZ,
  approved_by TEXT CHECK (approved_by IS NULL OR approved_by = 'manager'),
  requested_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  failure_code TEXT,
  warning_count INTEGER NOT NULL DEFAULT 0 CHECK (warning_count >= 0),
  CHECK (period_start < period_end),
  CHECK (parent_run_id IS NULL OR parent_run_id <> id),
  CHECK (review_status = 'pending_review' OR status = 'succeeded'),
  CHECK (review_status <> 'approved' OR reviewed_at IS NOT NULL)
);

CREATE TABLE report_config_snapshots (
  id BIGSERIAL PRIMARY KEY,
  report_run_id UUID NOT NULL UNIQUE REFERENCES report_runs (id) ON DELETE RESTRICT,
  config_revision_id BIGINT NOT NULL REFERENCES app_configuration_revisions (id),
  schema_version INTEGER NOT NULL CHECK (schema_version > 0),
  captured_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  configuration_json JSONB NOT NULL,
  secret_reference_ids TEXT[] NOT NULL DEFAULT '{}'
);

CREATE TABLE durable_jobs (
  id UUID PRIMARY KEY,
  report_run_id UUID NOT NULL REFERENCES report_runs (id) ON DELETE RESTRICT,
  job_type TEXT NOT NULL CHECK (job_type IN ('report_generation')),
  trigger_kind TEXT NOT NULL CHECK (trigger_kind IN ('manual', 'scheduled')),
  scheduled_period_key TEXT,
  principal_scope TEXT,
  endpoint_scope TEXT,
  idempotency_key_hash TEXT,
  request_fingerprint TEXT,
  status TEXT NOT NULL CHECK (
    status IN ('queued', 'running', 'retry_wait', 'succeeded', 'incomplete', 'failed')
  ),
  attempt_count INTEGER NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  max_attempts INTEGER NOT NULL DEFAULT 3 CHECK (max_attempts BETWEEN 1 AND 3),
  lease_expires_at TIMESTAMPTZ,
  next_attempt_at TIMESTAMPTZ,
  last_failure_code TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT durable_jobs_scheduled_key_unique UNIQUE (trigger_kind, scheduled_period_key),
  CONSTRAINT durable_jobs_idempotency_unique
    UNIQUE (principal_scope, endpoint_scope, idempotency_key_hash),
  CHECK (attempt_count <= max_attempts),
  CHECK ((idempotency_key_hash IS NULL) = (principal_scope IS NULL)),
  CHECK ((idempotency_key_hash IS NULL) = (endpoint_scope IS NULL))
);

CREATE UNIQUE INDEX durable_jobs_one_active_per_period
  ON durable_jobs (scheduled_period_key)
  WHERE scheduled_period_key IS NOT NULL AND status IN ('queued', 'running', 'retry_wait');

CREATE TABLE report_metrics (
  report_run_id UUID PRIMARY KEY REFERENCES report_runs (id) ON DELETE RESTRICT,
  schema_version INTEGER NOT NULL CHECK (schema_version > 0),
  generated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  metrics_json JSONB NOT NULL,
  provenance_json JSONB NOT NULL,
  data_availability_json JSONB NOT NULL
);

CREATE TABLE report_commentary_revisions (
  id BIGSERIAL PRIMARY KEY,
  report_run_id UUID NOT NULL REFERENCES report_runs (id) ON DELETE RESTRICT,
  revision_number INTEGER NOT NULL CHECK (revision_number > 0),
  highlights JSONB NOT NULL CHECK (jsonb_typeof(highlights) = 'array'),
  next_steps JSONB NOT NULL CHECK (jsonb_typeof(next_steps) = 'array'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by TEXT NOT NULL DEFAULT 'manager' CHECK (created_by = 'manager'),
  UNIQUE (report_run_id, revision_number)
);

CREATE TABLE report_artifacts (
  id UUID PRIMARY KEY,
  report_run_id UUID NOT NULL REFERENCES report_runs (id) ON DELETE RESTRICT,
  commentary_revision_id BIGINT REFERENCES report_commentary_revisions (id),
  artifact_type TEXT NOT NULL CHECK (artifact_type IN ('powerpoint', 'metrics')),
  storage_key TEXT NOT NULL UNIQUE CHECK (storage_key !~ '^/' AND storage_key !~ '\.\.'),
  filename TEXT NOT NULL,
  content_type TEXT NOT NULL,
  size_bytes BIGINT NOT NULL CHECK (size_bytes >= 0),
  checksum TEXT NOT NULL CHECK (checksum ~ '^sha256:[0-9a-f]{64}$'),
  generated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  availability TEXT NOT NULL DEFAULT 'available'
    CHECK (availability IN ('available', 'expired', 'purge_pending'))
);
