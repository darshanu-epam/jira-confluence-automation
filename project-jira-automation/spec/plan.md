# Implementation Plan: Jira/Confluence L3 Support Reporting Web Application

**Status:** Draft implementation plan
**Updated:** 2026-11-30
**Baseline:** [specification.md](./specification.md), decisions recorded in
[clarify.md](./clarify.md), engineering constraints in
[constitution.md](./constitution.md), and product details in
[project_spec.md](./project_spec.md).

## Prototype Scope Reduction (2026-11-30)

To fit available time and AI capacity, the remaining delivery is a working prototype
of 12 tasks (see [tasks.md](./tasks.md)). OUT OF SCOPE (prototype):

- Outlook draft integration, the Windows bridge, and email summary building.
- Task Scheduler launcher and catch-up (Feature F7 scheduled jobs). The durable worker
  is in scope.
- Confluence RAID and RAID RAG (Feature F4).
- Private workload web/API (Feature F6).
- Accessibility/operational documentation and the full M4 release gate; only TEST-01
  remains in Phase 4.

The prototype delivers configuration, run lifecycle, Jira incident/SLA/sprint and
Problem/Service Request metrics, a PowerPoint deck and metrics JSON, commentary with
review and approval, durable worker processing, and an integrated mock run.

## 1. Purpose and Delivery Boundary

This plan organizes delivery into the four requested phases while retaining the
dependencies, safeguards, and milestones from the previous plan. The
implementation target is the React/Express/PostgreSQL web application. The
existing Python package remains legacy/reference.

Answers recorded in `clarify.md` are treated as the current planning decisions:

- PostgreSQL is the source of truth for application and report configuration.
- Workload is a manager-only web/API capability and its results are persisted.
- Run status includes `incomplete`; review and approval are explicit actions.
- The current Windows manager uses the sole `manager` application principal;
  authentication is by a locally provisioned app credential, not Windows SSO.
  Multi-user identity management is out of scope.
- Commentary edits are versioned, and permitted breach/blocker details appear
  in the metrics API/artifact.
- Reporting-window endpoints are inclusive; Problem and Service Request data
  must appear in the deck.
- `specification.md` is the product baseline.
- Detailed Outlook bridge setup is out of scope for now. Real Outlook draft
  creation is not considered delivered until that integration is brought back
  into scope and validated.

Before Phase 1, incorporate these decisions into the governing specification
and constitution. This plan does not itself amend those documents.

## 2. Planning Guardrails

1. **Configuration and secrets:** Persist application/business configuration
   in PostgreSQL with revisions and a per-run snapshot. Keep raw Jira,
   Confluence, database, and bridge credentials in protected backend runtime
   secret storage, not plaintext database rows. Store only secret references;
   never return or log secret values. If raw credentials are intended to be
   database configuration, approve a separate security design and constitution
   amendment first.
2. **Single-user deployment:** Bind application ports to `127.0.0.1` and support
   one `manager` application principal for the current Windows manager. Use a
   host-provisioned app credential in protected runtime secrets; Windows SSO,
   multi-user accounts, and remote access are out of scope. The credential file
   is restricted with Windows ACLs, while local administrators and Docker
   operators remain in the trusted host boundary. Enforce same-origin requests,
   disable permissive CORS, and protect state-changing routes against
   cross-site requests.
3. **Run and review states:** Keep execution state separate from review state.
   Run states are `queued`, `running`, `succeeded`, `incomplete`, and `failed`.
   Review states are `pending_review`, `reviewed`, and `approved`. The current
   manager explicitly marks a run reviewed, then approved. Commentary edits
   invalidate review and approval for affected output. Configuration revisions
   apply to new runs; they do not rewrite prior snapshots or invalidate prior
   run approvals.
4. **Commentary history:** Save each change as an immutable revision with
   timestamp and authenticated `manager` principal. Artifacts record the exact
   revision used. Regeneration creates a new run and never overwrites prior runs
   or artifacts.
5. **Workload separation:** Store workload snapshots separately from
   stakeholder metrics/artifacts. The web/API returns team-member aggregates
   only to the local manager; stakeholder outputs never include workload
   values.
6. **Worker and scheduler:** Include a worker service in Docker Compose as the
   durable job consumer. Windows Task Scheduler triggers a host-local enqueue
   command. Use idempotency and a unique reporting-period key to prevent
   duplicate scheduled runs.
7. **Outlook boundary:** Do not implement or expose a production bridge,
   recipient workflow, or draft action in these four phases. A follow-on Outlook
   milestone requires renewed scope approval and a separately validated
   Windows-host integration.
8. **Operational defaults:** API limits, errors, polling, idempotency, retries,
   timeouts, worker leases, catch-up, and recovery are specified in
   `specification.md`. The owner approved the initial retention values on
   2026-11-30: 12 months for report data/artifacts, 90 days for workload
   snapshots, and 30 days for encrypted backups. Apply these values and test
   their lifecycle before production use.

## 3. Milestone Overview

| Phase | Milestone | Depends on | Completion outcome |
|---|---|---|---|
| Pre-phase | M0 — Approved implementation baseline | None | Answers reconciled into the governing specification; outstanding inputs and acceptance rules recorded |
| 1. Backend setup | M1 — Backend and container foundation | M0 | Express, worker, Compose, health/readiness checks, and backend quality commands run locally |
| 1. Backend setup | M2 — Database and API skeleton | M1 | PostgreSQL foundation, versioned migrations, configuration baseline, API routing/contracts, and safe error handling are in place |
| 2. Frontend setup | M3 — UI skeleton and routing | M1, M2 | React application, navigation, route structure, API client shell, and accessible shared layouts are ready |
| 3. Feature implementation | F1–F7 — Vertical feature slices | M2, M3; each feature depends on prior required slices | Each feature is completed, tested, and integrated before work moves to the next feature |
| 4. Integration and testing | M4 — Integrated acceptance release | M1–M3, F1–F7 | End-to-end behavior, accuracy, privacy, performance, recovery, and release evidence pass |
| Deferred | O1 — Outlook draft integration | M4 plus renewed scope approval | Windows bridge and real Outlook draft workflow are separately implemented and accepted |

## 4. Pre-Phase — Baseline Readiness

**Milestone M0: Approved implementation baseline**

Complete these decisions before Phase 1 implementation:

- Update `specification.md` and, where required, `constitution.md` to reflect
  the Answers in `clarify.md`; remove superseded unresolved wording only after
  decisions are recorded.
- Define the PostgreSQL configuration model: editable application settings,
  configuration revisions, validation, bootstrap/upgrade path, and the
  effective per-run configuration snapshot. Keep credentials external as
  required by the constitution.
- Record the single-user local trust model, loopback-only ports, same-origin
  and CSRF policies, and attribution of review/commentary actions to the
  authenticated `manager` principal. The app credential is not Windows SSO.
- Define run/review state transitions and conditions that invalidate approval.
  A run is eligible for approval only when required data and artifacts are
  valid.
- Confirm workload fields and persistence shape. Initial view: period,
  assignee identifier/display name, assigned/open item count, completed item
  count, and completed story points when available; do not include issue
  details.
- Record the worker/scheduler architecture: Compose worker, host-local Task
  Scheduler trigger, durable job record, unique reporting-period key, bounded
  retries, one-period catch-up, and recovery after host or Docker
  unavailability.
- Establish API contract conventions: request validation, stable pagination,
  typed errors, idempotency keys, timeouts, safe error messages, and request
  correlation IDs.
- Confirm Jira project/board, Confluence page, production marker, story-point
  field, issue/status/priority mappings, and business-hours calendar. Missing
  mandatory setup must prevent a run from appearing successful.
- Record remaining metric rules and example calculations; do not silently
  infer Jira fields or workflow semantics.
- Mark Outlook bridge details as deferred and revise release acceptance so
  these four phases do not claim to satisfy real Outlook draft delivery.
- Apply the owner-approved retention settings, data deletion lifecycle, and
  backup/restore objectives recorded in `specification.md`.

**Recommended defaults to record and test:**

- Normalize timestamps to instants and calculate/display reporting windows in
  `Asia/Kolkata`; include both approved endpoints and test exact boundary
  timestamps. Reject invalid or future `asOf` values.
- Count a Jira incident once per reporting window for issue-level totals; count
  a reopened issue once per window while retaining transition provenance.
- Treat the first configured transition out of To Do as the response/
  acknowledgement proxy. Make the mapping explicit and fail configuration
  validation if it cannot be identified.
- Apply priority changes prospectively without resetting elapsed SLA time;
  record the priority and target used at each evaluation point.
- Pause resolution elapsed time during configured Waiting-for-customer
  intervals; response time ends at the first qualifying response. Keep Blocked
  time running unless an approved SLA policy says otherwise.
- Exclude pending cases still within target from SLA compliance denominators;
  show a zero denominator as unavailable, not zero percent.
- Calculate sprint scope added from Jira sprint-membership changes after sprint
  start, not issue creation alone. Do not invent velocity when there are fewer
  than three usable closed sprints or story points are missing.
- Use non-overlapping RAG ranges: SLA Green `>=95%`, Amber `>=90% and <95%`,
  Red `<90%`; sprint Green deviation `>=-10`, Amber `>=-20 and <-10`, Red
  `<-20`; RAID Green `0`, Amber `1–2`, Red `>=3`. Apply the most severe
  applicable status. Required unavailable data is `unknown` and cannot produce
  a successful complete report.
- Treat unconfigured optional fields as unavailable with a clear warning;
  distinguish them from actual zero values.

**M0 exit criteria:**

- No contradictory run, review, configuration, workload, or release-scope
  requirements remain in the governing documents.
- Every remaining external input has an owner, validation rule, and failure
  behavior.
- Metric formulas and RAG boundaries have examples with expected results.

## 5. Phase 1 — Backend Setup (Database and API Skeleton)

**Goal:** Establish the server-side foundation, persistence, and stable API
scaffolding before implementing report features.

### M1 — Backend and Container Foundation

- Establish backend, worker, and shared-package manifests/lockfiles using the
  mandated Node.js, npm, Express, and TypeScript versions.
- Enable strict TypeScript checks and add build, lint, formatting, and unit-test
  commands.
- Configure Docker Compose with frontend, backend, worker, and PostgreSQL
  services; add service health/readiness checks, persistent database storage,
  internal networking, and loopback-only host port bindings.
- Add development environment examples and sanitized fixtures. Keep secrets,
  generated reports, and customer data out of version control. Materialize
  test fixtures from the canonical synthetic inputs and expected results in
  `specification.md`; do not use production data as committed fixtures.
- Implement minimal backend liveness/readiness checks without exposing
  environment variables or internal diagnostics.
- Keep the Outlook bridge outside Linux containers and outside this phase's
  delivery scope.

### M2 — Database and API Skeleton

- Add versioned foundational migrations for application configuration and
  revisions, report-run identity/status, per-run configuration snapshots, and
  durable job/idempotency metadata. Add feature-specific tables in Phase 3.
- Add connection handling, migration execution, readiness checks, parameterized
  persistence boundaries, and a documented development bootstrap path.
- Implement the `/api/v1` routing structure, shared request/response contracts,
  request validation/error middleware, request IDs, and safe status codes.
- Add the minimal health/system-readiness endpoints. Establish route modules
  and API contract documentation for report runs, metrics, commentary, artifacts,
  and workload; implement feature behavior in Phase 3.
- Implement API-level same-origin protections and keep the service bound to
  loopback for the single-user deployment.
- Ensure database service credentials and Jira/Confluence credentials are
  available only to backend/worker runtime processes and never returned to the
  frontend.

**Phase 1 exit criteria:**

- Clean install, build, lint, and test commands succeed.
- Compose starts the backend, worker, frontend shell, and PostgreSQL with
  readiness checks; PostgreSQL is not exposed publicly.
- Initial migrations apply to a clean database and an existing development
  database.
- Health and error-contract tests pass; no API route returns fabricated
  success-shaped data for unimplemented behavior.

## 6. Phase 2 — Frontend Setup (UI Skeleton and Routing)

**Goal:** Establish the React application structure and navigation without
pretending feature behavior is complete.

### M3 — UI Skeleton and Routing

- Create the Vite/React/TypeScript frontend using the mandated versions and
  strict type checking.
- Set up application layout, navigation, route definitions, error boundary,
  loading/empty/error primitives, and a typed API-client shell.
- Add route shells for report history, generate report, report review,
  commentary, artifacts, configuration/connectivity, and private workload.
- Provide clear placeholder states for routes whose feature is not implemented;
  never show empty values as real zero metrics.
- Establish shared page components, accessible labels/focus behavior, and
  keyboard-operable navigation.
- Add frontend unit/component tests for routing, layout, and shared states.

**Phase 2 exit criteria:**

- Every screen in `specification.md` has a reachable route and consistent
  navigation.
- Frontend can check backend readiness and render loading, unavailable, and
  error states safely.
- Route/accessibility smoke tests pass; feature routes do not expose mock
  success data as production results.

## 7. Phase 3 — Feature Implementation (One Feature at a Time)

**Goal:** Implement end-to-end vertical slices in the order below. Each feature
must complete its database/API/backend/UI changes and focused tests before the
next feature begins. Reuse shared domain services and contracts; do not create
parallel implementations for the worker and API.

### Feature F1 — Configuration and Report-Run Foundation

- Make PostgreSQL the source of truth for application/business configuration.
  Add configuration revision history, validation, host-local bootstrap/admin
  operations, and effective per-run snapshots.
- Keep raw credentials external and store only secret references. Do not expose
  configuration writes through the web UI unless separately approved.
- Implement run creation, queued/running/succeeded/incomplete/failed states,
  run history, lineage, idempotency, and safe status/error details.
- Implement controlled local artifact metadata/storage-key conventions,
  checksums, and retention metadata.

**Feature gate:** Configuration revisions and run lifecycle are covered by
migration, API, and persistence tests; failures cannot be presented as complete.

### Feature F2 — Jira Collection, Incidents, SLA, Problems, and Service Requests

- Implement Jira pagination, explicit field selection, bounded timeouts,
  transient retry/backoff, rate-limit handling, schema validation, and typed
  normalized records.
- Implement incident classification, production marker and mapping validation,
  incident counts, backlog, reopened, MTTA/MTTR, aging, priority breakdowns,
  and week-over-week comparison.
- Implement response/resolution SLA calculations, at-risk cases, breaches, and
  provenance under the M0-approved clock and priority rules.
- Implement Problem and Service Request counts without incident SLA treatment;
  make all specified counts available to report rendering.
- Add sanitized fixtures for missing fields, unknown mappings, multiple pages,
  incomplete changelogs, empty weeks, and boundary timestamps.

**Feature gate:** Golden tests cover metrics by period/priority and verify
permitted breach details; unknown data remains unavailable/warned rather than
being fabricated.

### Feature F3 — Sprint Metrics

- Implement active/closed sprint and issue collection, board/story-point
  configuration validation, planned/added/completed/remaining points,
  completion/expected progress, pace, velocity, and blocked-item aggregation.
- Use sprint membership changes for added scope; show velocity as unavailable
  when the approved minimum history or points are missing.
- Add fixtures for no active sprint, no story points, issues added/removed,
  incomplete sprint history, and exact RAG boundaries.

**Feature gate:** Expected sprint calculations and missing-data behavior pass
focused domain/API tests.

### Feature F4 — Confluence RAID and RAG

- Implement Confluence page retrieval and strict RAID table parsing/validation
  for required columns, allowed types/severities, and empty values.
- Calculate RAID exposure and area/overall RAG using the approved non-overlapping
  thresholds; expose the basis and source availability.
- Define report behavior for invalid/missing RAID data as approved in M0;
  distinguish unavailable from zero exposure.

**Feature gate:** Valid/invalid page fixtures, RAG boundaries, and required/
optional source behavior pass tests.

### Feature F5 — Report Artifacts, Review, and Commentary

- Build a versioned report model and generate 16:9 PowerPoint, HTML email,
  plain-text email, and metrics JSON artifacts.
- Include all Problem and Service Request counts in the deck. Include ticket
  keys/summaries only for allowed SLA breach and blocker details in the
  stakeholder report and metrics API/artifact.
- Implement report review and approval states, explicit **Mark reviewed** and
  **Approve** actions, and server-side eligibility checks.
- Persist append-only commentary revisions. Editing commentary marks affected
  artifacts stale and clears review/approval; regenerated output is linked to
  the exact revision used and does not overwrite prior runs.
- Complete report history/review/commentary/artifact-preview/download UI routes
  and API behavior. Keep the Outlook action absent or disabled while integration
  is deferred.
- Write artifacts atomically, checksum them, and prevent arbitrary file access.

**Feature gate:** Mock generation, review-state transitions, commentary
revision lineage, stale-artifact handling, download access, and privacy scans
pass tests.

### Feature F6 — Private Workload Web/API

- Implement a manager-only workload view/API with a validated reporting period.
- Persist workload snapshots separately with schema version, provenance,
  availability, timestamps, and retention metadata.
- Include only period, assignee display identifier, assigned/open count,
  completed count, and completed story points when reliable.
- Keep workload isolated from stakeholder metrics, deck/email generation,
  status endpoints, and shared artifact downloads.

**Feature gate:** Persistence, access boundary, retention, and stakeholder
exclusion tests pass.

### Feature F7 — Scheduled Jobs and Worker Resilience

- Implement the worker as a Compose service consuming durable report jobs with
  leases/heartbeats, bounded retries, and explicit terminal failures.
- Implement a host-local Task Scheduler launcher that verifies Docker/Compose
  readiness and enqueues the reporting-period job.
- Use one idempotent key per reporting period; prevent concurrent duplicate
  runs and preserve retries as attempts for the same scheduled intent.
- Define catch-up as one run for the latest missed reporting period; do not
  launch an unbounded burst for every missed week. Record scheduled time,
  actual start time, and catch-up reason.
- Ensure manual and scheduled jobs use the same domain/application service.

**Feature gate:** Controlled-clock tests cover on-time, catch-up, duplicate
trigger, concurrency, unavailable Docker/database, worker restart, and exhausted
retry behavior.

**Phase 3 exit criteria:**

- Each feature gate has passed before the next feature is marked complete.
- Each feature is traceable to specification user stories, FRs, and SCs.
- No live credentials are required by feature tests; real customer data is not
  committed or used in fixtures.
- Feature completion does not imply full application acceptance; cross-feature
  verification remains in Phase 4.

## 8. Phase 4 — Integration and Testing

**Goal:** Verify the complete in-scope application across containers, API,
database, worker, UI, reports, and scheduled operation.

### M4 — Integrated Acceptance Release

#### Integration sequence

1. Start a clean Compose environment; apply migrations and verify readiness.
2. Generate a mock report through the UI/API and follow it through the worker,
   database, metrics, commentary, and artifact storage.
3. Verify current/previous reporting windows, inclusive endpoints, source
   availability, metric provenance, and expected RAG.
4. Review and approve the run; edit commentary and confirm revision tracking,
   stale artifact handling, and safe regeneration.
5. Generate and inspect deck/email/metrics outputs, including Problem and
   Service Request data, allowed breach/blocker detail, and exclusion of private
   workload.
6. Generate and inspect a workload snapshot through the manager-only UI/API;
   verify its separate persistence and retention.
7. Exercise scheduled and manual job flows with duplicate, retry, catch-up,
   worker restart, and unavailable-service cases.

#### Required test and acceptance evidence

- **Automated tests:** unit/domain, Jira/Confluence parser, API contract,
  migration/persistence, artifact generation, frontend component/e2e, worker,
  and Compose smoke tests pass against the sanitized fixtures and manually
  checked expected results in `specification.md`.
- **Accuracy:** Verify the synthetic fixture results, then compare one
  explicitly authorized historical period against manually checked
  Jira/Confluence results using a signed-off expected-results sheet; record
  and resolve discrepancies.
- **Performance:** Benchmark the environment, dataset size, and timing boundary
  defined in `specification.md`. Include queueing, collection, calculations,
  persistence, and artifact generation in the under-five-minute measure;
  exclude only measured upstream wait time.
- **Privacy/security:** Verify loopback binding, same-origin protections, safe
  errors, secret redaction, parameterized queries, database boundaries, storage
  path controls, and absence of workload/unauthorized issue details in
  stakeholder artifacts.
- **Recovery/operations:** Test database backup/restore, migration recovery,
  artifact checksums, retention cleanup, and worker restart in a disposable
  environment.
- **Accessibility:** Verify keyboard navigation, focus handling, status/error
  announcements, and readable tables on primary manager workflows.
- **Documentation:** Provide local installation/configuration bootstrap,
  startup, Task Scheduler setup, recovery, upgrade, backup, and data deletion
  instructions.

**Phase 4 exit criteria:**

- Required automated suites pass; accuracy, performance, privacy, recovery, and
  user acceptance evidence is recorded.
- No critical/high-severity release issue remains.
- Known limitations are visible; no Outlook bridge, active draft-creation
  action, or draft-creation API endpoint is included or claimed.

## 9. Deferred Follow-on — Outlook Draft Integration (OUT OF SCOPE for prototype)

**Milestone O1: Windows Outlook draft integration (not in the four phases)**

Start only after the user reopens scope and approves environment and recipient
requirements. Define the Windows-host bridge protocol, local authentication,
network restrictions, Outlook profile, recipient confirmation, attachment
transfer, timeout/retry behavior, and duplicate-draft reconciliation. Implement
the bridge outside Linux containers, require an approved report run, persist
safe attempt outcomes, and prove that the application cannot send mail.
Validate with a test Outlook profile; never send the test message.

**Release gate:** Update the specification and acceptance criteria, then pass an
authorized end-to-end draft test before enabling **Create Outlook draft**.

## 10. Cross-Phase Quality and Traceability

- Every requirement maps to a phase/feature milestone and an automated or
  documented acceptance check.
- TypeScript strict checks, lint, formatting, and focused tests pass within
  each feature slice; Phase 4 runs the complete integration suite.
- Automated tests do not require live Jira, Confluence, or Outlook credentials.
- External integrations use bounded timeouts/retries and visible, safe failure
  states.
- No raw Jira histories, credentials, or per-person workload values enter
  stakeholder artifacts.
- Applied database migrations are changed only by adding a new migration.
- Generated files/local data remain ignored by version control; secrets are
  never committed.
- A milestone is not complete based on a mock alone when its stated outcome
  requires real-environment compatibility; limitations are recorded explicitly.
- Track issues/tasks by phase and feature, mapped to the relevant user story,
  FR, SC, and test evidence in `specification.md`. Record deviations as reviewed
  specification changes.
