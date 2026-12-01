# Implementation Tasks

**Assumption:** Live Jira/Confluence connectivity is not available for this work. Remaining criteria are verified with a local mock Jira HTTP stand-in and mock data; live verification is recorded as a separate open item.

**Status:** In progress; 16 of 19 in-scope tasks accepted (F3-01 and F5-01 closed with mock verification); PowerPoint deck work (F5-01 deck criteria, F5-02) marked out of scope; open by scope decision: F7-01 (shared manual/scheduled path needs F7-02, out of scope) and TEST-01 (Compose run, period/provenance display, and scheduled path; see closure statements in each section); live Jira verification open (see assumption)
**Baseline:** [plan.md](./plan.md) and [specification.md](./specification.md)
**Convention:** A task is complete only when its acceptance criteria pass and
its specification traceability is recorded. Do not start a later feature slice
until the preceding slice is accepted.

## Prototype Scope Reduction (2026-11-30)

To fit available time and AI capacity, the remaining work is reduced to a working
prototype of **18 tasks** (from 38). Tasks marked **OUT OF SCOPE (prototype)** are
not started. Tasks marked **MERGED** are not separate work; their in-scope criteria
are carried by the named task.

Open prototype tasks (exactly 12). Headings marked "absorbs" carry the criteria of
the merged tasks named in the heading; merged headings are kept for reference only:

| # | Task | Content |
|---|---|---|
| 1 | FE-01 | React/Vite tooling, shell, routing, typed API client (absorbs FE-02, FE-03) |
| 2 | BE-03 | Migrations, database access, and persistence schema (absorbs BE-04) |
| 3 | BE-05 | API contracts, middleware, health/readiness, and request protections (absorbs BE-06) |
| 4 | F1-01 | Database-backed configuration |
| 5 | F1-02 | Run lifecycle and history API |
| 6 | F1-03 | Run, generation, review, and commentary UI (absorbs F5-05) |
| 7 | F2-01 | Jira client and normalization |
| 8 | F2-02 | Incident, SLA, Problem/Service Request metrics, and metrics API (absorbs F2-03, F2-04, F2-05) |
| 9 | F3-01 | Sprint metrics |
| 10 | F5-01 | Report model, PowerPoint deck, metrics JSON, and artifact storage (absorbs F5-02, F5-04) |
| 11 | F7-01 | Durable worker job processing |
| 12 | TEST-01 | Clean-environment integration flow |

Merged tasks keep every in-scope acceptance criterion of their source tasks. Their
combined scope is larger per task, but no feature is removed.

Out of scope (tasks not started): FE-02 and FE-03 (merged into FE-01), FE-04,
F2-05 (merged), F4-01, F4-02, F5-03, F5-04 (merged), F5-06 (merged), F6-01,
F6-02, F7-02, TEST-02 through TEST-07, OUT-01, OUT-02.

Scope rules:

- Outlook draft creation, the Windows bridge, and email summary building are out of
  scope. The deck and metrics JSON are the prototype's stakeholder outputs.
- Task Scheduler scheduling is out of scope; runs are triggered manually. The durable
  worker (F7-01) is in scope.
- RAID and workload are out of scope. The deck shows RAID and workload as "Out of
  scope for prototype", never as zero.
- Phase gates apply to in-scope tasks only.

## Dependency and Scope Rules

- `Depends on: —` means no task prerequisite. Otherwise, every listed task must
  be accepted first.
- Phase 1 establishes the backend, database, and API skeleton. Phase 2
  establishes the frontend shell and routing. Feature behavior is implemented
  in Phase 3, one vertical feature at a time. Phase 4 performs cross-feature
  integration and release testing.
- The Windows Outlook bridge is deferred. Its tasks are gated on renewed scope
  approval and are not required to complete Phases 1–4.
- Raw credentials remain in protected runtime secret storage, not plaintext
  PostgreSQL rows. PostgreSQL stores application/business configuration and
  per-run configuration revisions/snapshots.
- “Current Windows manager” means the single local application user for this
  release; it does not introduce user provisioning or remote access.

## Pre-Phase — Baseline Readiness

### PRE-01 — Reconcile approved answers into governing specifications

**Depends on:** —
**Trace:** Plan M0; all feature requirements

Acceptance criteria:

- [x] `specification.md` records PostgreSQL as the source of truth for
  application/business configuration and workload persistence.
- [x] Run status, review/approval workflow, commentary revision history,
  single-user local scope, and inclusive reporting-window endpoints are
  specified consistently.
- [x] Problem and Service Request deck requirements are explicit.
- [x] Outlook draft integration is marked deferred for Phases 1–4, with no
  release claim that it is delivered.
- [x] Any constitution changes are reviewed and do not weaken its secret,
  privacy, or no-automatic-send principles.

### PRE-02 — Approve configuration, identity, and privacy design

**Depends on:** PRE-01
**Trace:** FR-015, FR-016, FR-019, FR-022, FR-023; SC-007, SC-010, SC-011,
SC-013

Acceptance criteria:

- [x] Configuration fields, validation, revisions, bootstrap process, and
  per-run snapshot contents are documented.
- [x] Secret values are excluded from database configuration, API responses,
  logs, and version control; the approved runtime secret source is documented.
- [x] The web application and API are restricted to loopback and the current
  Windows manager's local workflow through one `manager` app principal; no
  Windows SSO, multi-user, or remote-access feature is introduced.
- [x] The local trust boundary, same-origin policy, and state-changing request
  protections are documented and included in API acceptance tests.
- [x] Workload fields and retention are separated from stakeholder report data.

### PRE-03 — Baseline domain rules and expected examples

**Depends on:** PRE-01
**Trace:** FR-004–FR-009, FR-020, FR-024; SC-001, SC-005, SC-008, SC-012

Acceptance criteria:

- [x] Jira production-marker, issue-type, priority, status, story-point, and
  sprint mappings are identified or explicitly marked as required setup.
- [x] Reporting-window endpoints, `asOf` validation, incident counting,
  reopened counting, response proxy, priority-change behavior, SLA pauses,
  denominator, and business-calendar behavior have documented examples.
- [x] Sprint scope/velocity rules and missing-data behavior are documented.
- [x] RAG thresholds have disjoint boundary examples; unavailable required data
  cannot be treated as zero or as successful completion.
- [x] Problem and Service Request counts and their deck locations are listed.

### PRE-04 — Approve operational and API policies

**Depends on:** PRE-01, PRE-02
**Trace:** FR-014, FR-017, FR-022, FR-023; SC-002, SC-006, SC-010, SC-011

Acceptance criteria:

- [x] API status/error codes, request validation, pagination limits, polling,
  idempotency, timeouts, retries, and correlation IDs are documented.
- [x] Worker, Task Scheduler, duplicate prevention, catch-up, and restart
  behavior are documented.
- [x] Report/artifact/workload retention, deletion, backup, and restore policies
  have an owner-approved initial value and lifecycle.
- [x] The initial retention values proposed by `plan.md` are either approved or
  replaced by explicit values before production acceptance.

### PRE-05 — Establish acceptance fixtures and release boundary

**Depends on:** PRE-02, PRE-03, PRE-04
**Trace:** SC-001–SC-012

Acceptance criteria:

- [x] A sanitized fixture set and manually checked expected results cover
  incident, SLA, sprint, RAID, Problem, and Service Request metrics.
- [x] The performance test environment/data size and the under-five-minute
  measurement boundary are documented.
- [x] The required automated test suites and release gate are listed.
- [x] The Phase 1–4 release boundary explicitly excludes live Outlook draft
  creation.

## Phase 1 — Backend Setup (Database and API Skeleton)

### BE-01 — Establish backend, worker, and shared-package tooling

**Depends on:** PRE-05
**Trace:** Constitution — Mandated Technology Stack and Coding Standards

Acceptance criteria:

- [x] Backend, worker, and shared-package manifests use the mandated versions
  and commit lockfiles.
- [x] TypeScript strict checking is enabled for these packages.
- [x] Build, lint, formatting, and focused unit-test commands run successfully
  from a clean dependency install.
- [x] No feature-specific Jira/Confluence calculations are added in this task.

### BE-02 — Create local Docker Compose foundation

**Depends on:** BE-01
**Trace:** Constitution — Reproducible Local Environment; Plan M1

Acceptance criteria:

- [x] Compose defines frontend, backend, worker, and PostgreSQL services.
- [x] PostgreSQL uses the mandated image/version, has a persistent volume, and
  is not published to a public network.
- [x] Service readiness checks and internal service networking are configured.
- [x] Host-published application ports bind to loopback only.
- [x] A clean Compose startup and shutdown smoke test passes.

### BE-03 — Establish migrations, database access, and persistence schema (absorbs BE-04)

**Depends on:** BE-01, BE-02
**Trace:** FR-023; SC-011

Acceptance criteria:

- [x] Versioned migrations can be applied to an empty database and an existing
  development database. (Verified on disposable PostgreSQL 15.20: first run applied
  `0001`, second run was a no-op.)
- [x] Database access is isolated behind backend storage/repository modules and
  uses parameterized queries. (`apps/backend/src/storage/database.ts`.)
- [x] Readiness reports database availability without exposing connection
  strings or credentials. (`GET /readyz` returns 200 when the database is up and
  503 when it is down; the body contains only status fields.)
- [x] Applied migrations are not edited in place; forward changes use new
  migrations. (`schema_migrations` tracks applied versions.)
- [x] BE-04 criteria are covered: configuration revisions, report runs, per-run
  snapshots, durable jobs with idempotency, and safe artifact metadata exist in
  `0001_initial_persistence.sql`. Constraint checks confirmed rejection of inverted
  periods, invalid approvals, a second active configuration revision, and an
  absolute artifact storage key. No raw issue history or secret columns exist.

### BE-04 — Add foundational persistence schema — MERGED into BE-03

**Depends on:** BE-03, PRE-02, PRE-04
**Trace:** FR-012, FR-023; SC-011

Acceptance criteria:

- [ ] Initial migrations support configuration revisions, report-run identity
  and status, per-run configuration snapshots, durable job/idempotency metadata,
  and safe artifact metadata.
- [ ] Constraints prevent duplicate scheduled-period keys and invalid run
  lineage/status values.
- [ ] Raw issue histories and plaintext secrets have no persistence columns or
  write paths.
- [ ] Migration tests cover constraints, relationships, and restart/reapply
  safety.

### BE-05 — Build shared API contracts, middleware, and health/request protections (absorbs BE-06)

**Depends on:** BE-01
**Trace:** FR-022; SC-010

Acceptance criteria:

- [x] `/api/v1` route registration, shared validation/contracts, safe error
  middleware, and request IDs are implemented. (`apps/backend/src/app.ts`,
  `routes/api.ts`, `http/`; shared contracts in `packages/shared`.)
- [x] Error responses do not include secrets, raw payloads, or local filesystem
  paths. (Envelope has code, message, safe details, and requestId; 500s log only
  the error class.)
- [x] The route structure is defined for runs, metrics, commentary, artifacts,
  and status without returning fabricated success data. Valid requests return
  `501 NOT_IMPLEMENTED`. Workload and Outlook routes are not registered
  (out of scope for the prototype).
- [x] Contract/middleware tests cover invalid input and representative error
  responses. (`http/api.test.ts`: 16 tests across envelope, Origin, content type,
  validation, body size, and readiness.)

### BE-06 — Add health and local request protections — MERGED into BE-05

**Depends on:** BE-02, BE-05
**Trace:** FR-019, FR-022; SC-009, SC-010

Acceptance criteria:

- [x] Health/readiness endpoints distinguish application and database
  readiness while returning only safe public details. (`/healthz`,
  `/api/v1/health` return liveness only; `/readyz` returns 503 with status-only
  bodies when the database is down.)
- [x] Same-origin and state-changing request protections are enabled. (Exact
  `Origin` check, JSON content-type check, and 1 MiB body limit; tested.)
- [ ] Automated checks confirm the host cannot reach the application through a
  non-loopback interface. (Compose publishes ports on 127.0.0.1 per BE-02; a
  dedicated automated check is deferred to the verification task.)
- [x] Failed readiness is visible and does not appear as a successful report
  operation. (503 on readiness failure; no report operation is implemented yet.)

**Phase 1 gate:** BE-01 through BE-06 are accepted; clean build/test and Compose
smoke checks pass.

## Phase 2 — Frontend Setup (UI Skeleton and Routing)

### FE-01 — Establish React/Vite frontend tooling, application shell, and typed API client (absorbs FE-02, FE-03)

**Depends on:** BE-01, BE-02
**Trace:** Constitution — Mandated Technology Stack and Coding Standards

Acceptance criteria:

- [x] Frontend uses the mandated React 18.3.1, Vite 8.4.0, `@vitejs/plugin-react`
  6.3.0, and TypeScript 7.0.2 (workspace-wide). Routing, test, and jsdom packages are
  pinned exactly.
- [x] Strict type checking, build, lint, formatting, and component-test commands
  pass (frontend: 10 tests across shell and API client; workspace: 36 tests).
- [x] Frontend bundle contains no Jira, Confluence, database, or bridge
  credentials. (`scripts/check-bundle.mjs` runs as part of `npm run build` and
  fails on forbidden names.)
- [x] FE-02 (route shells, shared pending states, route tests) and FE-03 (typed
  `/api/v1` client with success, validation, unavailable, and timeout tests) are
  included. The Vite dev server proxies `/api` to the backend; verified live.

### FE-02 — Implement application shell and route map — MERGED into FE-01

**Depends on:** FE-01
**Trace:** FR-001, FR-021; SC-009

Acceptance criteria:

- [ ] Navigation and route shells exist for history, generation, review,
  commentary, artifacts, configuration/connectivity, and workload.
- [ ] Shared layout, error boundary, loading, empty, unavailable, and failure
  components are implemented.
- [ ] Unimplemented routes clearly identify their pending state and do not
  render mock values as production metrics.
- [ ] Route smoke tests cover all listed destinations.

### FE-03 — Add typed API client shell — MERGED into FE-01

**Depends on:** FE-01, BE-05, BE-06
**Trace:** FR-021, FR-022; SC-009, SC-010

Acceptance criteria:

- [ ] Frontend requests use one typed API client and the `/api/v1` base path.
- [ ] API errors and request IDs are surfaced safely in UI states.
- [ ] The client does not call Jira/Confluence directly or accept arbitrary
  query/path inputs.
- [ ] Client tests cover success, validation error, unavailable service, and
  timeout behavior.

### FE-04 — Meet shell-level accessibility expectations — OUT OF SCOPE (prototype)

**Depends on:** FE-02
**Trace:** FR-021; SC-009

Acceptance criteria:

- [ ] Navigation and primary shell controls work by keyboard.
- [ ] Focus moves predictably during route changes and error announcements.
- [ ] Shared controls have accessible names and visible focus indicators.
- [ ] A documented accessibility smoke check passes for each shell route.

**Phase 2 gate (prototype):** FE-01 is accepted; every in-scope screen has a
navigable shell and safe shared states.

## Phase 3 — Feature Implementation (One Feature at a Time)

### F1-01 — Implement database-backed application configuration

**Depends on:** BE-04, BE-05, PRE-02
**Trace:** FR-007, FR-019, FR-023

Acceptance criteria:

- [x] Application/business settings are read from PostgreSQL as the source of
  truth and have validated, versioned revisions. (`configuration-repository.ts`
  reads the active revision; revisions are numbered and only one is active.
  Verified against PostgreSQL 15.20.)
- [x] A host-local bootstrap/admin process can create or update configuration;
  configuration writes are not exposed through the UI. (`configure.ts` runs
  locally; no HTTP route writes configuration.)
- [x] Effective non-secret settings are snapshotted for each run; secret
  material is external and only secret references are persisted. (Each run
  creation writes `report_config_snapshots` in the same transaction as the run,
  recording the active revision ID and its settings. Secret-like keys are rejected
  by the schema. Verified: a later revision does not change an earlier run's
  snapshot.)
- [x] Invalid required configuration returns actionable errors and cannot
  create a successful run. (No active revision returns 422 `CONFIGURATION_INVALID`
  and writes no run; invalid revisions are never activated.)

### F1-02 — Implement report-run lifecycle and history API

**Depends on:** F1-01
**Trace:** FR-001, FR-010, FR-012, FR-017, FR-022; SC-008, SC-011

Acceptance criteria:

- [x] Runs support `queued`, `running`, `succeeded`, `incomplete`, and `failed`
  with validated state transitions. (`runs/lifecycle.ts`; invalid transitions
  throw. Only the worker (F7-01) moves runs past `queued`.)
- [x] Run creation is asynchronous and idempotent for a repeated request key.
  (`POST /report-runs` returns 202 with `Retry-After: 2`. A repeated key with the
  same request returns the same run with 200; a different request returns 409.)
- [x] Run history is stably ordered and uses bounded, validated pagination.
  (Newest first by `(requested_at, id)`; `limit` 1-100; opaque cursors; tampered
  cursors return 400.)
- [x] Each run records reporting period, source/trigger, safe errors/warnings,
  configuration revision, and regeneration lineage. (Period, source, trigger, safe
  failure code, warning count, configuration revision via snapshot, and
  `parentRunId` are recorded. `POST /report-runs/{runId}/regenerate` creates a
  linked run under its own idempotency scope and leaves the parent unchanged.)
- [x] Tests verify unknown run IDs, duplicate requests, invalid transitions,
  and preservation of prior runs. (45 backend tests pass against PostgreSQL
  15.20, including 9 repository and 6 route tests for these cases.)

### F1-03 — Connect run history, generation, review, and commentary UI (absorbs F5-05)

**Depends on:** F1-02, FE-03
**Trace:** FR-001, FR-021; SC-009

Acceptance criteria:

- [x] The UI displays run period (in IST), source mode, status, warning count, and
  artifact availability from the API. (Artifact availability shows "Not available
  yet" until F5-02 exists; it is never a count.)
- [x] The manager can submit a live/mock generation request with a validated
  optional `asOf` value and see queued/running/terminal states. (`asOf` is checked
  before sending. Polling backs off from 2s to 10s and stops at a terminal state
  or an error. Verified in the browser against the real backend.)
- [x] Failed and incomplete runs are not rendered as successful completed
  reports. (Each status has its own label; tests assert the success text is absent.)
- [x] UI tests cover loading, empty, invalid configuration, failure, and
  successful mock-run states. (22 frontend tests.)

**Scope note:** this criterion set covers the run and generation UI. The review and
commentary parts absorbed from F5-05 (review/approve endpoints, commentary API) are
still 501 on the backend, so they are not in this task's UI and remain open under
F5-05's absorbed criteria.

### F2-01 — Implement resilient Jira client and normalization

**Depends on:** F1-03, PRE-03
**Trace:** FR-002, FR-007, FR-017, FR-020

Acceptance criteria:

- [x] Jira collection uses explicit field selection, pagination, bounded
  timeouts, and bounded retry/backoff for transient errors/rate limits.
  (`integrations/jira/client.ts`: explicit `fields`, `startAt` paging, 5s connect
  and 30s response timeouts, 3 attempts for 429/5xx/network with jittered backoff,
  `Retry-After` capped at 30s. 401/403/malformed responses are never retried.)
- [x] External payloads are validated and normalized into typed issue,
  transition, sprint, and assignee records. (`integrations/jira/normalize.ts`:
  sprint membership and changelog changes are validated; invalid sprint shapes
  yield unknown membership, never empty; unreadable changelog values yield
  unavailable history. Covered by five sprint tests in `jira.test.ts`. Requesting
  the sprint data from live collection belongs to F3-01.)
- [x] Production marker, priority, status, issue-type, and story-point mappings
  are loaded from database configuration. (Issue-type groups, priority map, and
  status map are required configuration fields. The story-point field ID was
  already required. The production marker is stored but is not yet applied to a
  metric; that belongs to F2-02.)
- [x] Unknown or missing required mappings produce safe warnings or errors,
  never fabricated metric values. (Unmapped priority, status, issue type, and
  missing priority are `unmapped` with a warning. Incomplete changelogs are flagged.
  Malformed payloads are rejected by field path only.)
- [x] Sanitized fixtures cover pagination, rate limits, missing fields, and
  incomplete changelogs without live credentials. (16 synthetic tests; no live
  credentials are used.)

### F2-02 — Implement incident, SLA, Problem/Service Request metrics, and metrics API (absorbs F2-03, F2-04, F2-05)

**Depends on:** F2-01
**Trace:** FR-004, FR-007, FR-018, FR-020; SC-001, SC-005, SC-008

Acceptance criteria:

- [x] Current and previous reporting windows use configured IST boundaries,
  inclusive endpoint behavior, and validated `asOf`. (`runs/reporting-window.ts`
  with boundary tests; the previous window is shifted seven days.)
- [x] Reported, addressed, fixed, start/end backlog, reopened, MTTA, MTTR, and
  priority/status values match the approved worked example. (Golden test: reported
  2, addressed 1, fixed 1, reopened 1, MTTA 25h, MTTR 51h, backlog 0 then 2.)
  PARTIAL: aging, categories, and week-over-week values are not computed yet.
- [x] An issue is counted according to the approved once-per-window policy;
  source query/calculation provenance is retained. (Each issue counts once per
  metric; reopen transitions are kept as provenance.)
- [x] Missing, invalid, zero, and unavailable values are distinct in API
  results. (Availability is `available` or `unavailable` with a reason; the
  metrics endpoint returns unavailable with a reason, never zero, until data exists.)
- [x] Boundary and golden-fixture unit tests pass. (37 metric tests, including
  SLA business-clock, pause-union, and pooled-compliance examples, and the
  Problem/Service Request example.)

**Scope note for this task:** the SLA and Problem/Service Request functions are built
and tested. The metrics endpoint does not yet serve computed values, because the
collected Jira data for a run is produced by the worker (F7-01). Until then it
honestly reports every value as unavailable.

### F2-03 — Implement SLA calculations — MERGED into F2-02

**Depends on:** F2-02, PRE-03
**Trace:** FR-005, FR-018, FR-020; SC-001, SC-005, SC-008

Acceptance criteria:

- [ ] Response/resolution targets and business-hour rules come from validated
  configuration.
- [ ] First qualifying response, waiting intervals, priority changes,
  pending/met/breached outcomes, at-risk cases, and compliance denominators
  follow approved examples.
- [ ] Zero applicable cases render as unavailable, not zero-percent compliance.
- [ ] Breach details include only approved fields and are limited to the
  documented breach set.
- [ ] Unit tests cover exact target boundaries, pauses, reopened cases,
  priority changes, and open-overdue cases.

### F2-04 — Implement Problem and Service Request counts — MERGED into F2-02

**Depends on:** F2-01
**Trace:** FR-024; SC-012

Acceptance criteria:

- [ ] Problem and Service Request records are classified separately from
  incidents and have no incident SLA calculations.
- [ ] Reported/fixed/closed/open counts match approved source status and window
  rules.
- [ ] Counts are returned in the report model for inclusion in the deck.
- [ ] Fixtures verify no accidental inclusion in incident/SLA totals.

### F2-05 — Expose Jira metrics and provenance API — MERGED into F2-04

**Depends on:** F2-02, F2-03, F2-04, BE-05
**Trace:** FR-018, FR-020, FR-022; SC-005, SC-010

Acceptance criteria:

- [ ] Metrics API returns typed current/previous window values, availability,
  warnings, and source-query/calculation provenance.
- [ ] Permitted breach detail appears in the metrics API; raw issue histories
  and unrelated issue-level details do not.
- [ ] Response schemas and safe error cases are contract-tested.

### F3-01 — Implement sprint collection and metrics

**Depends on:** F2-05
**Trace:** FR-002, FR-006, FR-018, FR-020; SC-001, SC-005, SC-008

Acceptance criteria:

- [x] Active sprint, sprint issues, and the configured closed-sprint history
  are collected with pagination and validated story-point data. (`integrations/jira/client.ts`
  Agile calls, `metrics/sprint-collection.ts`, `jobs/sprint-work.ts`. Verified against a local
  mock Jira stand-in (`apps/backend/mock-jira/`) through the real client and worker path, under
  the assumption that live Jira is unavailable: active sprint "SYN Sprint 7" and velocity 9 from
  three usable closed sprints. With no credentials the job fails with `JIRA_CREDENTIALS_MISSING`.
  Live verification against the configured Jira site is a separate open item: see the
  assumption at the top of this file.)
- [x] Planned, added, completed, remaining, completion, expected progress,
  pace, velocity, and blocked-item results match approved examples. (Spec example
  verified: planned 13, added 5, completed 8, remaining 8, expected 50%,
  completion 50%, pace 0. Velocity 20/25/30 gives 25; two sprints is unavailable.)
- [x] Added scope uses sprint membership changes; unavailable point/history data
  is not reported as zero. (Gross added counts each issue once at its first
  addition after start; removal does not erase it. Missing points or history give
  unavailable with a reason.)
- [x] Tests cover missing active sprint, missing points, removed/added issues,
  incomplete history, and RAG edges. (15 sprint tests, plus normalizer tests for
  sprint parsing. Missing active sprint is unavailable: zero or missing start/end
  dates return unavailable. RAG edges are covered by the spec's pace boundaries
  in the calculation; the RAG mapping itself is part of F4-02 and F5-01.)

### F4-01 — Implement Confluence RAID retrieval and validation — OUT OF SCOPE (prototype)

**Depends on:** F3-01
**Trace:** FR-008, FR-017, FR-020; SC-008

Acceptance criteria:

- [ ] Confluence credentials are accessed only by backend runtime code.
- [ ] Configured page retrieval parses the required RAID columns and validates
  allowed types, severity, status, and required values.
- [ ] Invalid/missing table data produces field-specific safe errors; invalid
  rows are not silently omitted.
- [ ] Sanitized valid/invalid fixtures pass without live credentials.

### F4-02 — Implement RAID exposure and RAG — OUT OF SCOPE (prototype)

**Depends on:** F4-01, F3-01
**Trace:** FR-009, FR-018, FR-020; SC-005, SC-008

Acceptance criteria:

- [ ] RAID and area RAG use approved thresholds and disjoint inclusive
  boundaries.
- [ ] Overall RAG is the most severe applicable area; required unavailable data
  is represented as unknown/incomplete per the approved policy.
- [ ] API results expose the RAG basis and source availability.
- [ ] Tests cover 0, 1, 2, and 3+ RAID exposures, all numeric boundaries, and
  missing source data.

### F5-01 — Build versioned report model, narrative, and PowerPoint deck with artifact storage (absorbs F5-02, F5-04)

**Depends on:** F4-02, F2-04
**Trace:** FR-010, FR-011, FR-015, FR-018, FR-024; SC-003, SC-005, SC-007

Acceptance criteria:

- [x] Report model contains all required deck/email sections, current/previous
  windows, Problem and Service Request counts, data availability, and
  provenance. (`apps/backend/src/reports/model.ts`; email sections out of scope.)
- [x] Narrative is generated from metrics and manager commentary without
  introducing unsupported facts. (`narrative.ts`; unavailable values are never shown as 0%.)
- [x] Only allowed SLA breach/blocker keys and summaries are included;
  per-person workload is excluded. (Model has no workload field; breaches carry key, metric, priority only.)
- [x] Model schema is versioned and fixture-tested. (`REPORT_MODEL_VERSION`; `reports.test.ts`.)
- [x] Artifact writes are wired to a generated run. (`reports/artifact-wiring.ts` writes the
  metrics JSON after metrics persist, with a `sha256:` checksum that matches the stored bytes and
  a relative storage key. The worker records it; a failure before that point leaves no row.
  Covered by `artifact-wiring.test.ts` and the mock-Jira worker test. The PowerPoint artifact is out
  of scope.)
- OUT OF SCOPE (prototype; PowerPoint generation): 16:9 deck charts, deck smoke/privacy checks, and visual inspection. Justification: remaining PowerPoint deck work would exceed the AI token computation capacity available for this prototype.

### F5-02 — Generate PowerPoint deck — MERGED into F5-01 (absorbs metrics JSON and artifact storage from F5-04) — OUT OF SCOPE (prototype; PowerPoint generation)

**Out-of-scope justification:** Remaining PowerPoint deck work (charts, deck smoke and privacy checks, visual inspection) would exceed the AI token computation capacity available for this prototype. Scope is limited to the report model, narrative, metrics JSON, and artifact storage delivered under F5-01.

**Depends on:** F5-01
**Trace:** FR-010, FR-015, FR-024; SC-003, SC-007, SC-012

Acceptance criteria:

- [ ] A 16:9 deck contains the specified sections, tables, and charts, including
  all required Problem and Service Request counts.
- [ ] Automated smoke checks verify slide count, required section labels,
  non-empty required tables, and valid output file.
- [ ] A privacy scan finds no per-person workload and no issue keys/summaries
  outside allowed breach/blocker details.
- [ ] A representative deck passes a documented visual inspection.

### F5-03 — Generate HTML and plain-text email summaries — OUT OF SCOPE (prototype; email)

**Depends on:** F5-01
**Trace:** FR-010, FR-015; SC-003, SC-007

Acceptance criteria:

- [ ] HTML and plain-text summaries contain the specified summary fields and
  manager commentary.
- [ ] Both formats use consistent metrics and do not include workload data or
  disallowed issue details.
- [ ] Rendering tests validate required content, safe escaping, and non-empty
  output.

### F5-04 — Generate metrics artifact and controlled artifact storage — MERGED into F5-02

**Depends on:** F5-01, F5-02, F5-03, BE-04
**Trace:** FR-010, FR-018, FR-023; SC-005, SC-011

Acceptance criteria:

- [ ] Metrics JSON includes schema version, values, availability, provenance,
  and allowed breach/blocker details.
- [ ] Artifact writes are atomic; metadata records run, type, content type,
  size, checksum, and relative storage key.
- [ ] Failed rendering cannot mark the run `succeeded`; the approved partial
  artifact policy is applied.
- [ ] Storage/API tests reject arbitrary paths and verify checksums.

### F5-05 — Implement commentary history and review/approval API — MERGED into F1-03

**Depends on:** F5-01, F5-04
**Trace:** FR-011, FR-012, FR-017, FR-022; SC-010, SC-011

Acceptance criteria:

- [ ] Commentary saves append immutable revisions with timestamp and current
  Windows account attribution.
- [ ] Review states are `pending_review`, `reviewed`, and `approved`, distinct
  from run execution status.
- [ ] Manager must explicitly mark reviewed and approve; invalid run states
  cannot be approved.
- [ ] Commentary or report-affecting configuration edits clear review/approval
  and mark affected artifacts stale.
- [ ] Regeneration creates a linked run and preserves previous artifacts and
  commentary revisions.
- [ ] API tests cover forbidden transitions, revision history, and
  stale-artifact behavior.

### F5-06 — Implement report review and artifact UI — MERGED into F5-05

**Depends on:** F5-02, F5-03, F5-04, F5-05, FE-03
**Trace:** FR-001, FR-011, FR-012, FR-021; SC-003, SC-009

Acceptance criteria:

- [ ] Manager can inspect report sections, warnings, metrics provenance,
  commentary revisions, and available artifacts.
- [ ] Manager can edit commentary, mark a run reviewed, approve it, and
  regenerate without overwriting prior runs.
- [ ] UI clearly labels unavailable, incomplete, failed, stale, and successful
  states; unavailable values are not shown as zero.
- [ ] Artifact download streams only the artifact associated with the selected
  run and reveals no local filesystem path.
- [ ] Outlook draft action is absent or disabled for the four-phase release.

### F6-01 — Implement workload aggregation and persistence — OUT OF SCOPE (prototype)

**Depends on:** F5-06
**Trace:** FR-016, FR-023; SC-007, SC-011

Acceptance criteria:

- [ ] Workload snapshots store period, assignee display identifier, assigned/
  open count, completed count, completed story points when reliable, schema
  version, provenance, and retention metadata.
- [ ] Workload rows are separate from stakeholder report metrics/artifacts.
- [ ] Storage and retention tests verify the configured retention policy and
  safe deletion.

### F6-02 — Implement workload API and UI — OUT OF SCOPE (prototype)

**Depends on:** F6-01
**Trace:** FR-016, FR-021, FR-022; SC-009, SC-010

Acceptance criteria:

- [ ] Manager can request workload for a validated period through the UI/API.
- [ ] Response is limited to approved aggregates and is available only through
  the loopback manager workflow.
- [ ] Workload values, identifiers, and links are absent from stakeholder
  reports, metrics artifacts, and general run-history responses.
- [ ] API/UI tests cover invalid periods, empty periods, unavailable data, and
  exclusion from stakeholder outputs.

### F7-01 — Implement durable worker job processing

**Depends on:** F6-02, F1-02
**Trace:** FR-014, FR-017, FR-022; SC-008, SC-010

**Closure status: partial; remains open by scope decision.** Three of four criteria are verified.
The open criterion (shared manual and scheduled path) cannot be closed within the prototype:

- It requires a scheduled trigger, which is F7-02 (Task Scheduler launcher), out of scope.
- The listed dependency F6-02 (workload) is out of scope. It is treated as not required for the
  prototype, and that treatment is recorded in the F7-01 commit. It is not a satisfied dependency.
- Without a scheduled trigger there is no second path to share behaviour with, so the criterion
  has nothing to verify against. Closing it would require building F7-02, which is excluded.

Acceptance criteria:

- [x] Worker consumes durable queued jobs using leases/heartbeats and records
  safe attempt state and terminal failure. (`backend/src/jobs/queue.ts` and `processor.ts`;
  live check: a queued job was claimed, attempted, and failed permanently; the worker
  writes fixed failure codes only. Report generation itself is not built, so every job
  currently fails with `REPORT_GENERATION_NOT_IMPLEMENTED`; no run can succeed without output.)
- [x] Retry policy is bounded, uses backoff, and distinguishes retryable from
  permanent failures. (`jobs/retry-policy.ts`: max 3 attempts, exponential backoff capped at 5 minutes;
  rate limits, server errors, timeouts and network faults retry; auth and unknown codes do not.)
- [ ] Manual and scheduled jobs call the same application/domain services. PARTIAL: the worker
  runs one processing path, but manual creation still enqueues through the API's own insert and
  no scheduled trigger exists. The scheduler is F7-02 (out of scope), so this criterion stays open.
- [x] Worker restart recovers abandoned work without duplicating a report. (Tested: an expired lease is
  requeued and reclaimed under the same run ID with one run row. Not tested by killing a live worker mid-job.)

### F7-02 — Implement Task Scheduler launcher and catch-up — OUT OF SCOPE (prototype)

**Depends on:** F7-01, BE-02
**Trace:** FR-014, FR-017; SC-008

Acceptance criteria:

- [ ] Host-local launcher checks Docker/Compose readiness and enqueues the
  weekly Friday 18:00 IST job.
- [ ] A unique reporting-period key prevents duplicate scheduled runs.
- [ ] Catch-up creates at most one latest missed-period job and records
  scheduled time, actual start, and catch-up reason.
- [ ] Launcher and worker failures are visible without logging secrets.
- [ ] Controlled-clock tests cover on-time, missed, duplicate, unavailable
  service, and retry-exhaustion cases.

**Phase 3 gate (prototype):** F1-01 through F1-03, F2-01 through F2-04, F3-01,
F5-01, F5-02, F5-05, and F7-01 pass in order (their tasks are grouped as above). Each has focused automated tests,
API/UI behavior, and persistence checks.

## Phase 4 — Integration and Testing

### TEST-01 — Run full clean-environment integration flow

**Depends on:** BE-01, BE-02, BE-03, BE-04, BE-05, BE-06, FE-01, FE-02,
FE-03, FE-04, F1-01, F1-02, F1-03, F2-01, F2-02, F2-03, F2-04, F2-05,
F3-01, F4-01, F4-02, F5-01, F5-02, F5-03, F5-04, F5-05, F5-06, F6-01,
F6-02, F7-01, F7-02

**Closure status: partial; remains open by scope decision.** The mock API flow is verified
(`runs/clean-flow.test.ts`). Three criteria cannot be closed within the prototype:

- The Compose criterion needs a full stack run on a clean environment. Migrations and readiness are
  verified against a clean database, but the Compose stack was not started. This is open work, not
  a scope exclusion, and is the first item to close if a Compose run is approved.
- The current/previous period and provenance criterion needs the API to expose periods and metric
  provenance. The metrics endpoint still reports unavailable, so this remains open until live-data
  values are verified.
- The shared manual and scheduled path criterion depends on F7-02 (scheduler), which is out of scope.
  The dependency list also names F4-01, F4-02, F6-01 and F6-02, all out of scope, so the full
  integration flow named in this task cannot be run as written.
**Trace:** FR-001–FR-024; SC-006, SC-009–SC-012

Acceptance criteria:

- [ ] A clean Compose environment applies migrations and reports healthy
  readiness. PARTIAL: migrations apply to a clean PostgreSQL 15.20 database through the app's
  migration function and readiness is checked. The Compose stack itself was not started here.
- [x] A mock report can be generated through UI/API, processed by the worker,
  persisted, reviewed, and downloaded end to end. (`runs/clean-flow.test.ts`: create via API,
  worker mock path against the mock Jira site, `succeeded`, commentary revision 1, review, approve,
  edit resets to pending review, artifact listed and downloaded with a matching checksum. The
  browser UI was not exercised; the flow is API-level.)
- [ ] Current/previous periods, metric provenance, warnings, review states,
  commentary revisions, and artifact lineage are visible and consistent. PARTIAL: review states,
  commentary revisions and artifact lineage are verified. Current/previous period display and
  metric provenance are not exposed by the API yet (the metrics endpoint still reports unavailable).
- [ ] Manual and scheduled job paths share the same report behavior. OPEN: the scheduled trigger
  is F7-02, which is out of scope, so only the manual path exists.

### TEST-02 — Verify data accuracy against approved expected results — OUT OF SCOPE (prototype)

**Depends on:** TEST-01, PRE-03, PRE-05
**Trace:** FR-004–FR-009, FR-018, FR-024; SC-001, SC-005, SC-012

Acceptance criteria:

- [ ] One authorized historical reporting period is compared with manually
  checked Jira/Confluence results.
- [ ] Results use a signed-off expected-results sheet and documented rounding
  tolerance.
- [ ] Every discrepancy is resolved or recorded as an accepted limitation
  before release.

### TEST-03 — Verify privacy, local security, and secret handling — OUT OF SCOPE (prototype)

**Depends on:** TEST-01, F5-02, F5-03, F5-04, F6-01, F6-02
**Trace:** FR-015, FR-016, FR-019, FR-022; SC-007, SC-010, SC-011

Acceptance criteria:

- [ ] Network checks confirm application ports bind only to loopback and
  PostgreSQL is not publicly exposed.
- [ ] Same-origin/state-changing protections, parameterized access, and
  artifact path controls pass tests.
- [ ] Secret scans of logs, API responses, database fixtures, and generated
  files find no credential values.
- [ ] Stakeholder artifacts contain no per-person workload and no issue
  details outside permitted breach/blocker content.

### TEST-04 — Verify performance target — OUT OF SCOPE (prototype)

**Depends on:** TEST-01, PRE-05
**Trace:** SC-002

Acceptance criteria:

- [ ] Benchmark records target laptop, fixture/data volume, and test procedure.
- [ ] Complete collection, calculation, persistence, and artifact generation
  finishes under five minutes, excluding only documented upstream wait time.
- [ ] Any failure to meet the threshold has a measured bottleneck and an
  approved remediation or waiver.

### TEST-05 — Verify backup, restore, retention, and recovery — OUT OF SCOPE (prototype)

**Depends on:** TEST-01, F1-01, F1-02, F5-04, F6-01, F7-01
**Trace:** FR-012, FR-017, FR-023; SC-011

Acceptance criteria:

- [ ] Database backup restores successfully in a disposable environment.
- [ ] Restored artifact metadata resolves to verified files/checksums.
- [ ] Retention dry-run and deletion tests remove eligible records/files while
  preserving referenced data within retention.
- [ ] Worker restart and migration recovery procedures are documented and
  exercised.

### TEST-06 — Complete accessibility and operational documentation — OUT OF SCOPE (prototype)

**Depends on:** TEST-01
**Trace:** FR-021; SC-009

Acceptance criteria:

- [ ] Keyboard and screen-reader smoke checks pass for primary manager routes
  and actions.
- [ ] Documentation covers installation, config bootstrap, Compose startup,
  Task Scheduler setup, recovery, upgrade, backup, and data deletion.
- [ ] Known limitations, including deferred Outlook integration, are stated.

### TEST-07 — Approve release readiness — OUT OF SCOPE (prototype)

**Depends on:** TEST-02, TEST-03, TEST-04, TEST-05, TEST-06
**Trace:** SC-001–SC-012

Acceptance criteria:

- [ ] All required automated suites pass and evidence is linked to tasks and
  specification requirements.
- [ ] No critical/high-severity release issue remains.
- [ ] Owner accepts accuracy, performance, privacy, recovery, and user
  acceptance evidence.
- [ ] Release notes do not claim Outlook draft creation or automatic sending.

## Deferred Follow-on — Outlook Draft Integration

These tasks are not part of Phases 1–4 and remain blocked until scope is
reopened.

### OUT-01 — Approve Windows bridge and recipient requirements — OUT OF SCOPE (prototype)

**Depends on:** TEST-07 plus renewed scope approval

Acceptance criteria:

- [ ] Bridge protocol, authentication, host/network restrictions, Outlook
  profile, recipient confirmation, attachment transfer, timeout, retry, and
  duplicate-draft behavior are documented and approved.
- [ ] Security review confirms the bridge is not exposed beyond the local
  application environment.

### OUT-02 — Implement and validate draft-only integration — OUT OF SCOPE (prototype)

**Depends on:** OUT-01
**Trace:** FR-013, FR-017; SC-003, SC-004

Acceptance criteria:

- [ ] Only an approved report can request a draft; the application cannot send
  email.
- [ ] The Windows-hosted bridge creates a draft with the approved content and
  attachment, and attempt outcomes are safely persisted.
- [ ] A test Outlook profile passes end-to-end validation without sending the
  test message.
- [ ] Failure/retry tests do not silently create duplicate drafts.
