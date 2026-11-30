# Feature Specification: Jira/Confluence L3 Support Reporting Web Application

**Feature Branch**: Project-level specification; no feature branch assigned
**Created**: 2026-11-30
**Status**: Draft
**Input**: User-provided requirements in `spec/project_spec.md`

## Prototype Scope Reduction (2026-11-30)

To fit available time and AI capacity, the remaining delivery is a working prototype
of 12 tasks (see [tasks.md](./tasks.md)). The following are **OUT OF SCOPE
(prototype)**. Do not implement, test, or claim them as delivered:

- Outlook draft creation, the Windows Outlook bridge, draft attempt records, and the
  draft API/UI (User Story 3, UI Screen 6, FR-013, SC-003, SC-004, and the
  `outlook-drafts` endpoints).
- Email summary building: HTML and plain-text email artifacts (F5-03). The PowerPoint
  deck and metrics JSON are the stakeholder outputs.
- Task Scheduler launcher, the Friday 18:00 IST trigger, and catch-up (User Story 7;
  F7-02). Runs are triggered manually; the durable worker (F7-01) is in scope.
- Confluence RAID retrieval and RAID RAG (User Story 6; F4-01, F4-02). The deck shows
  RAID as "Out of scope for prototype", never as zero.
- Private workload view, snapshots, and API (User Story 8, UI Screen 8, FR-016, SC-013,
  F6-01, F6-02, `GET /api/v1/workload`).
- Accessibility and operational documentation, the full release gate, accuracy,
  performance, and backup/restore verification (FE-04, TEST-02 through TEST-07).
  Owner-approved retention values remain the reference for later work.

In scope: configuration, run lifecycle, Jira incident/SLA/sprint and Problem/Service
Request metrics, the PowerPoint deck and metrics JSON, commentary with review and
approval, durable worker processing, and an integrated mock run through the UI/API.

## Summary

The application helps the L3 Support Project Manager prepare a consistent weekly
support report using Jira Cloud and a manually maintained Confluence RAID page.
It calculates and explains incident, SLA, and sprint metrics; presents report
outputs for review; and produces a PowerPoint deck and email summary. The initial
four-phase implementation supports a single local Windows manager, report
review and approval, and report artifacts. Outlook draft creation is deferred
beyond those phases. The application must never send email to stakeholders
automatically.

The Project Manager is the only application principal in the initial scope;
the app is operated from the manager's local Windows machine. A locally
provisioned app credential protects this single principal; Windows-integrated
authentication, multi-user account management, and remote access are out of
scope. Executive leadership and client representatives receive the same
stakeholder report and are not application users.

## User Scenarios & Testing

### User Story 1 - Generate a defensible weekly report (Priority: P1)

As the L3 Support Project Manager, I want to generate a report from Jira data for
the current reporting week and the previous week, so that I can communicate
support performance using repeatable, traceable metrics.

**Why this priority**: Reliable collection and calculation are the foundation
for every report and review workflow.

**Independent Test**: Provide sanitized Jira fixtures and configuration, run a
single reporting period without live credentials, and verify that the generated
metrics match expected results and identify their reporting windows.

**Acceptance Scenarios**:

1. **Given** valid Jira access, required configuration, and a reporting window,
   **When** the manager starts report generation, **Then** the system collects
   the required issue and sprint data and creates a dated report run.
2. **Given** mock Jira data and no live credentials, **When** the manager runs
   mock generation, **Then** the system produces the same report artifacts and
   metrics structure as the normal workflow.
3. **Given** a completed report run, **When** the manager reviews its metrics,
   **Then** each figure is associated with its reporting window and can be
   traced to the source query and calculation.
4. **Given** required Jira data or configuration is missing or invalid,
   **When** generation is attempted, **Then** the system reports an actionable
   error and does not present an incomplete report as successful.

### User Story 2 - Review and refine a report draft (Priority: P1)

As the Project Manager, I want to review the generated report and adjust
commentary before approving it for future delivery, so that I can verify context
and accuracy before anything is prepared for delivery.

**Why this priority**: Human review is a core business safeguard and a stated
project goal.

**Independent Test**: Generate a report from mock data, open the run in the
application, edit commentary, regenerate the artifacts, and verify that the
updated commentary appears in the preview and outputs.

**Acceptance Scenarios**:

1. **Given** a completed report run, **When** the manager opens it, **Then** the
   application displays its reporting period, execution and review status,
   metrics, and current commentary revision.
2. **Given** generated commentary, **When** the manager edits and saves it,
   **Then** the changes are associated with that report run and are reflected
   in the next generated deck and email summary.
3. **Given** an earlier dated report run, **When** the manager regenerates the
   current report, **Then** the earlier run and its outputs remain available
   without being silently overwritten.
4. **Given** a generation failure, **When** the manager views the run,
   **Then** the failure is visible and the run is not presented as a completed
   report.
5. **Given** a succeeded run in `pending_review`, **When** the manager marks it
   reviewed and then approves it, **Then** its review status moves through
   `reviewed` to `approved`, with the `manager` principal and timestamp
   recorded for each current state; an `incomplete` run cannot be approved.

### User Story 3 - Create an Outlook draft for manager delivery (Deferred) — OUT OF SCOPE (prototype)

As the Project Manager, I want the reviewed email summary and deck placed in an
Outlook draft, so that I can inspect the recipient-facing content and decide
whether to send it.

**Scope**: Deferred beyond the initial four implementation phases. The story is
retained for a later scope decision; it is not an acceptance requirement for the
initial release.

**Why this matters**: The future delivery workflow requires a manager approval
point and explicitly excludes automatic sending.

**Independent Test**: Using a test Outlook profile or an approved integration
test environment, request draft creation for a reviewed mock report and verify
the draft body and attachment without sending it.

**Acceptance Scenarios**:

1. **Given** a reviewed report with a generated deck and email summary,
   **When** the manager chooses **Create Outlook draft**, **Then** a draft is
   created with the correct summary and deck attachment.
2. **Given** the Outlook integration is unavailable or rejects the request,
   **When** draft creation is attempted, **Then** the application reports the
   failure and preserves the report run for retry or review.
3. **Given** a successfully created draft, **When** the operation completes,
   **Then** the application does not send the message; the manager must send it
   manually from Outlook.

### User Story 4 - Review incident, SLA, and priority performance (Priority: P1)

As the Project Manager, I want incident and SLA results grouped by priority and
reporting period, so that I can identify breaches, risk, workload, and changes
from the previous week.

**Why this priority**: Incident and SLA performance are central report content
and require calculations that are not supplied by Jira as formal SLAs.

**Independent Test**: Run metric calculations against sanitized issues and
status-transition fixtures covering each priority and SLA outcome; compare
results with expected values.

**Acceptance Scenarios**:

1. **Given** incidents with valid creation, status-transition, priority, and
   resolution data, **When** incident metrics are calculated, **Then** reported,
   addressed, fixed, backlog, reopened, MTTA, MTTR, aging, and priority results
   follow **Domain Rules and Expected Examples** and the field definitions in
   `spec/project_spec.md`.
2. **Given** incidents in both current and previous reporting windows,
   **When** the report is generated, **Then** it shows each specified metric
   for both periods and the change between them.
3. **Given** a breach or at-risk incident, **When** the report is rendered,
   **Then** the breach details include only the specified ticket key, summary,
   priority, type, actual-versus-target values, and state.
4. **Given** a priority value not present in the configured mapping,
   **When** data is normalized, **Then** it remains unmapped, no P3 fallback is
   fabricated, and affected priority-dependent results are unavailable with a
   warning.

### User Story 5 - Review sprint delivery and blockers (Priority: P1)

As the Project Manager, I want sprint progress, pace, velocity, and blocked work
summarized, so that stakeholders can understand delivery status and obstacles.

**Why this priority**: Sprint delivery is a required part of the weekly report
and provides context alongside incident performance.

**Independent Test**: Use mock active- and closed-sprint fixtures with story
points and statuses to verify scope, completion, expected progress, pace,
velocity, and blocker calculations.

**Acceptance Scenarios**:

1. **Given** an active sprint with story points and issue statuses, **When**
   sprint metrics are calculated, **Then** planned, added, completed, and
   remaining points, completion, expected progress, pace, and blocked items are
   produced according to **Domain Rules and Expected Examples** and
   `spec/project_spec.md`.
2. **Given** the last three closed sprints, **When** the report is generated,
   **Then** current sprint velocity is compared with their average.
3. **Given** an issue is in Blocked status, **When** the report is rendered,
   **Then** it is included in the blocker section with its key and summary.
4. **Given** sprint data is unavailable, **When** report generation proceeds,
   **Then** the missing data is reported clearly and no invented sprint metric
   is shown.

### User Story 6 - Include RAID information from Confluence (Priority: P2) — OUT OF SCOPE (prototype)

As the Project Manager, I want the report to include risks, assumptions, issues,
dependencies, and decisions from the maintained Confluence page, so that
stakeholders can see exposures and required actions in the same report.

**Why this priority**: RAID context is required for a complete report, but the
core report can be independently generated and reviewed before this integration
is available.

**Independent Test**: Parse sanitized Confluence page fixtures containing a
valid RAID table and invalid table variants; verify normalized entries and
actionable validation errors.

**Acceptance Scenarios**:

1. **Given** a configured Confluence page with a valid RAID table, **When** the
   report is generated, **Then** RAID items are included in the corresponding
   report sections.
2. **Given** the RAID table is missing required columns or contains invalid
   type/severity values, **When** it is read, **Then** the system identifies the
   specific validation problem and does not silently omit the invalid content.
3. **Given** an open high-severity risk or issue, **When** RAID exposure is
   assessed, **Then** it contributes to the configured RAG assessment.

### User Story 7 - Generate reports on a weekly schedule (Priority: P2) — OUT OF SCOPE (prototype)

As the Project Manager, I want report generation to run every Friday at 18:00
IST, so that a report run and its artifacts are ready for my review without
requiring a manual start.

**Why this priority**: Scheduling makes the workflow repeatable, but it depends
on the report generation and review paths.

**Independent Test**: Trigger the scheduled worker with a controlled clock and
mock data, and verify the dated report run, output location, and visible status.

**Acceptance Scenarios**:

1. **Given** the manager's laptop and required services are available,
   **When** the scheduled Friday 18:00 IST trigger runs, **Then** the worker
   generates a dated report run.
2. **Given** the scheduled run was missed because the laptop was unavailable,
   **When** the configured catch-up behavior runs, **Then** the system records
   the actual run time and does not overwrite prior output.
3. **Given** a required service or data source is unavailable, **When** the
   scheduled run executes, **Then** its failure is visible and no
   success-shaped partial report is produced.

### User Story 8 - Produce a private manager workload view (Priority: P3) — OUT OF SCOPE (prototype)

As the Project Manager, I want a separate private per-person workload and
throughput view, so that I can manage team capacity without disclosing
individual figures to stakeholders.

**Why this priority**: The view is useful for internal management but is
explicitly separate from stakeholder reports; it is delivered through the
manager-only web/API workflow.

**Independent Test**: Generate workload output from mock assignments and verify
that it is available only through the manager-restricted workflow and is absent
from stakeholder deck and email artifacts.

**Acceptance Scenarios**:

1. **Given** valid assignment data and manager authorization, **When** the
   manager requests the private workload view, **Then** the result is available
   only to the manager.
2. **Given** any stakeholder deck or email summary, **When** it is inspected,
   **Then** it contains no per-person workload or throughput figures.

## UI Screens

The interface is for the Project Manager. Executive and client recipients do
not log into the application. Every screen must distinguish a real zero from
data that is missing or unavailable, and display failures without presenting
partial results as successful.

### 0. Local Manager Sign-in

- Requires the single manager app credential before exposing report, workload,
  configuration-status, or state-changing operations.
- Provides sign-in and sign-out only; there is no account registration, role
  management, or password reset UI. Credential rotation is a local setup task.
- Identifies the authenticated principal as `manager`; it does not claim to
  verify the Windows account name.

### 1. Report Home and Run History

- Shows recent report runs, reporting window, run date, source mode (live/mock),
  execution status, review status, warning count, and available artifact
  indicators.
- Provides **Generate report** and navigation to a selected run.
- Shows queued, running, succeeded, incomplete, and failed execution states,
  plus pending-review, reviewed, and approved review states. Failure details
  must be actionable and must not expose credentials or raw sensitive payloads.
- Allows earlier runs to be opened without changing their stored data.

### 2. Generate Report

- Lets the manager choose live or mock data and optionally provide an
  `asOf` date/time for a reproducible reporting window.
- Shows the computed current and previous reporting windows using IST.
- Reports missing configuration or unavailable Jira/Confluence connectivity
  instead of claiming a successful run.
- Submission creates a report run and shows its progress and final status.

### 3. Report Review

- Shows the selected run's title/week, overall RAG status and its basis,
  executive summary, key messages, and data warnings.
- Provides distinct **Mark reviewed** and **Approve** actions for eligible
  succeeded runs, with the current review state and recorded `manager` principal
  and timestamps visible.
- Presents sections for sprint delivery, incident overview, SLA compliance,
  problem counts (reported, closed, and open-list size), service-request counts
  (reported and fixed), week-over-week comparison, backlog
  aging/categories, RAID, dependencies, decisions, blockers, and next steps,
  consistent with available data.
- Displays ticket keys and summaries only for SLA breaches and blockers.
- Labels unavailable data as unavailable rather than showing it as zero.

### 4. Commentary Editor

- Lets the manager edit manual highlights and next steps for the selected run.
- Shows saved/unsaved state and the last save result.
- Provides access to prior commentary revisions and identifies the revision
  used to generate each artifact.
- Offers regeneration as a new run so prior runs and artifacts remain available.

### 5. Artifact Preview and Download

- Provides preview or download for the PowerPoint deck and HTML/plain-text email
  summary, plus an audit metrics artifact where available.
- The deck's issue overview includes separately labeled Problem (reported,
  closed, open-list size) and Service Request (reported, fixed) counts.
- Shows artifact type, generation time, and associated report run.
- Does not expose filesystem paths or allow arbitrary file access.

### 6. Outlook Draft Confirmation and Result (Deferred) — OUT OF SCOPE (prototype)

- Deferred beyond the initial four phases. No draft action or live bridge is
  available in the initial release.
- If this capability is approved later, the screen must show the report run,
  approved recipient information, email summary, and attachment; draft creation
  requires an explicit manager action and must never send automatically.

### 7. Configuration and Connectivity

- Shows whether required configuration is present and valid, and the connection
  status of Jira, Confluence, and PostgreSQL. Outlook bridge status is relevant
  only if the deferred integration is later approved.
- Masks secrets and never returns their values.
- PostgreSQL is the source of truth for application and report configuration.
  Configuration and notes are managed through an approved local-only process,
  not edited in the web UI. Credentials remain in protected backend runtime
  secret storage.

### 8. Private Workload (Priority: P3) — OUT OF SCOPE (prototype)

- Shows per-person workload and throughput only to an authorized manager.
- Is visually and operationally separate from stakeholder report sections.
- Must not provide an action that adds its content to a deck or email.

### Configuration Model and Bootstrap

PostgreSQL stores the active revision and immutable revisions of all
non-secret application, reporting, integration, and workload settings. The
host-local backend administration/bootstrap process is the only configuration
write path; there is no web configuration editor and no runtime YAML override.
Changing settings creates and validates a new revision, then activates it
atomically. Rollback creates a new revision from a prior one; existing runs
continue to reference their original snapshots. A missing or invalid active
revision blocks report generation rather than falling back to an example file.

For initial setup, the manager starts PostgreSQL, applies versioned migrations,
and runs a backend-only local bootstrap command that collects non-secret
settings, validates them, and creates the first active revision. Later changes
use the same local-only administration path to create a new revision. The
command does not expose a network endpoint, and the active database revision is
the only runtime source of application/report settings.

The non-secret configuration schema covers:

- **Jira:** site URL, account identifier, project and board IDs, issue-type
  groups, production marker, field IDs for priority/status/story points/assignee/
  sprint, and normalized issue-type, priority, and status mappings.
- **Reporting and SLA:** reporting time zone and schedule, response/resolution
  targets, business-hours/calendar rules, and RAG thresholds.
- **Confluence:** RAID page ID and configured table-column mappings.
- **Workload and retention:** included aggregate fields and separate retention
  periods for workload snapshots and stakeholder report data.
- **Artifacts:** enabled output formats, storage-key policy, and retention.
  The physical storage root is a deployment setting, not a user-supplied path.
- **Operational notes:** manager-maintained non-secret notes, editable only by
  the host-local administration/bootstrap process.

Required IDs and URLs are validated for presence and format; field mappings
must resolve to configured Jira fields; targets and periods must be valid
positive values; and RAG boundaries must be valid and non-overlapping. Invalid
required settings prevent activation and generation, with safe errors that do
not echo sensitive input. Exact Jira field IDs, SLA rules, and thresholds remain
deployment inputs to be confirmed through the relevant setup tasks. Outlook
recipients and bridge settings are excluded from the initial four-phase
configuration scope.

Each run snapshot records the configuration schema version, revision ID,
capture time, and the complete effective non-secret settings actually used.
Where a runtime secret is needed, it records only a logical secret-reference
identifier, never the secret value, hash, or credential-bearing URL.

Secrets are supplied to backend/worker processes through protected runtime
environment variables; local development may load them from a git-ignored
`.env` file with Windows ACLs limited to the manager and administrators.
`APP_MANAGER_CREDENTIAL` and the session-signing secret are provisioned the
same way and are never stored in PostgreSQL, returned by APIs, logged, or
committed. `.env.example` contains placeholders only. Database connection
credentials and deployment-only settings remain runtime environment settings,
not application/report configuration.

## API Contract

The React application communicates with the Express backend using JSON over
versioned `/api/v1` routes. The browser never calls Jira or Confluence directly.
The backend owns integration credentials, external API calls, calculations,
database access, and artifact creation. The initial four-phase scope does not
call a Windows-hosted Outlook bridge.

Timestamps exchanged through the API use ISO 8601 with an explicit UTC offset;
the UI presents reporting periods in IST. Request and response bodies must be
validated. Errors use a consistent safe shape:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "A required report configuration value is missing.",
    "details": []
  },
  "requestId": "request identifier"
}
```

The example is illustrative; it must never include secrets, raw credentials,
or unnecessary Jira/Confluence content. Publish the frontend/API only on
`127.0.0.1`; PostgreSQL remains on the internal container network. The app
authenticates one `manager` principal using the locally provisioned credential
described above; this is app-level authentication, not Windows SSO. Users with
local administrator or Docker control are within the trusted host boundary.
Loopback binding alone is not authentication.

Serve the frontend and API from one origin in the local deployment; the Vite
development server proxies `/api` to preserve same-origin behavior. Do not enable
credentialed cross-origin access or wildcard CORS. Session cookies are
`HttpOnly` and `SameSite=Strict` (and `Secure` when HTTPS is configured).
Sessions are opaque server-side records held in the single backend process,
expire after 30 minutes idle or 12 hours absolute, and are destroyed on logout
or process restart; sessions are not persisted in PostgreSQL.
Every state-changing request must use a non-GET method, include the session's
CSRF token, and pass an exact same-origin `Origin` check. Authentication
failures are rate-limited and return generic errors. These controls protect
against cross-site request forgery but do not protect against a compromised
local account or administrator.

### Application Endpoints

| Method and path | Data sent to the backend | Data returned / behavior |
|---|---|---|
| `GET /api/v1/health` | None | Unauthenticated minimal service readiness; no environment variables, credentials, or internal diagnostics |
| `POST /api/v1/auth/session` | `{ "credential": "manager credential" }` | Validates the local manager credential and creates a session; response includes a CSRF token, never the credential |
| `GET /api/v1/auth/session` | Session cookie | Authenticated principal (`manager`) and current CSRF token |
| `DELETE /api/v1/auth/session` | Session cookie and CSRF header | Invalidates the current session |
| `GET /api/v1/system/status` | Authenticated session | Configuration validation and integration/database readiness states; never returns configuration or secret values |
| `GET /api/v1/report-runs?limit=&cursor=` | Optional pagination values | Run summaries: ID, reporting window, creation time, source mode, execution and review status, warning count, and artifact availability |
| `POST /api/v1/report-runs` | `{ "sourceMode": "live" \| "mock", "asOf": "optional ISO-8601 timestamp" }` | `202 Accepted` with the new run ID, execution status, `reviewStatus: pending_review`, and computed reporting window |
| `GET /api/v1/report-runs/{runId}` | Run ID in path | Run and review status, reporting window, safe warning/error summaries, timestamps, and parent-run ID if regenerated |
| `POST /api/v1/report-runs/{runId}/regenerate` | Optional `{ "sourceMode": "live" \| "mock", "asOf": "optional ISO-8601 timestamp" }` | Creates a new linked run using prior reporting context and saved commentary unless overridden; returns `202 Accepted` and the new run ID |
| `POST /api/v1/report-runs/{runId}/review` | Authenticated session; empty body; explicit **Mark reviewed** action | Marks a succeeded run reviewed and records the `manager` principal and timestamp |
| `POST /api/v1/report-runs/{runId}/approve` | Authenticated session; empty body; explicit **Approve** action | Approves a reviewed, succeeded run and records the `manager` principal and timestamp |
| `GET /api/v1/report-runs/{runId}/metrics` | Run ID in path | Aggregate incident, SLA, sprint, RAG, and RAID metrics, reporting windows, warnings, and source-query/calculation provenance |
| `GET /api/v1/report-runs/{runId}/commentary` | Run ID in path | Current highlights, next steps, revision ID, and update time |
| `GET /api/v1/report-runs/{runId}/commentary/revisions` | Run ID in path | Append-only commentary revision history and the revision used by each artifact |
| `PUT /api/v1/report-runs/{runId}/commentary` | `{ "highlights": ["..."], "nextSteps": ["..."] }` | Validates and appends a manager commentary revision; returns saved values, revision ID, and update time |
| `GET /api/v1/report-runs/{runId}/artifacts` | Run ID in path | Artifact metadata: ID, type, filename, content type, generation time, and size; never a local filesystem path |
| `GET /api/v1/report-runs/{runId}/artifacts/{artifactId}/content` | Run and artifact IDs in path | Streams only the artifact associated with that run after access checks; never allows arbitrary path selection |
| `POST /api/v1/report-runs/{runId}/outlook-drafts` | OUT OF SCOPE (prototype); deferred, not available in the initial four phases | Reserved for a later approved Outlook integration; no draft is created in the initial release |
| `GET /api/v1/report-runs/{runId}/outlook-drafts` | OUT OF SCOPE (prototype); deferred, not available in the initial four phases | Reserved for a later approved Outlook integration |
| `GET /api/v1/workload?period=` | OUT OF SCOPE (prototype). Authenticated session and reporting period | Private workload aggregate loaded from separate persisted workload records; never returns stakeholder-report content |

All API routes except `GET /health` and `POST /auth/session` require an
authenticated manager session. Every state-changing request must pass an exact
local `Origin` check; authenticated state-changing requests must also include
the session CSRF token. Session creation is rate-limited. The backend must not
trust a caller-supplied actor identity.

`sourceMode` determines whether approved fixtures or live services are used; it
does not permit the client to provide credentials, JQL, arbitrary Confluence
content, output paths, or database queries. Unknown run IDs return not found;
invalid bodies return validation errors; unavailable integrations return
actionable service errors. Review and approval actions are recorded separately
from run execution status. Commentary updates append revisions and invalidate
review/approval for affected output. Workload results are persisted separately
from stakeholder report data. Outlook endpoints are deferred and must not be
served as active functionality in the initial four phases.

### API and Operational Limits

Successful reads and synchronous updates return `200 OK`; session logout
returns `204 No Content`; report creation and regeneration return
`202 Accepted` with a run ID and `Retry-After: 2`. `GET /health` returns `200`
when the API is ready and `503` when it is not. A readiness response contains
only safe state, not internal diagnostics.

| HTTP status | Error code | Use |
|---|---|---|
| `400` | `VALIDATION_ERROR` | Malformed JSON, invalid query/path values, or schema violations |
| `401` | `AUTHENTICATION_REQUIRED` | Missing/expired session or generic invalid login |
| `403` | `ORIGIN_OR_CSRF_REJECTED` | Origin or CSRF validation failure |
| `404` | `NOT_FOUND` | Unknown run or artifact |
| `409` | `CONFLICT` | Invalid run/review transition, stale commentary revision, idempotency-key reuse with a different request, or an active run for the same reporting period |
| `413` | `REQUEST_TOO_LARGE` | JSON request body exceeds 1 MiB |
| `422` | `CONFIGURATION_INVALID` | Well-formed request cannot run because required active configuration is invalid |
| `429` | `RATE_LIMITED` | Login or local API rate limit; include `Retry-After` when known |
| `502` | `UPSTREAM_ERROR` | Integration returns an invalid/unexpected response after bounded retries |
| `503` | `SERVICE_UNAVAILABLE` | Database, worker, or required integration is unavailable |
| `504` | `UPSTREAM_TIMEOUT` | A required upstream operation exceeded its deadline |
| `500` | `INTERNAL_ERROR` | Unexpected server failure |

Every error uses the documented JSON envelope. `details` contains only safe
field names and actionable validation codes; stack traces, raw external
payloads, credentials, local paths, and issue summaries are excluded. API
mutations require `application/json`, reject unknown properties, and validate
route IDs as opaque identifiers. Request bodies are limited to 1 MiB.
`limit` defaults to 25 and accepts integers from 1 to 100. Run history is
ordered by `created_at DESC, id DESC`; `cursor` is opaque, bound to that order,
and invalid cursors return `400`. Commentary accepts at most 20 highlights and
20 next steps, each at most 2,000 characters, with a combined text limit of
64 KiB. Workload `period` is a valid ISO week (`YYYY-Www`) in the configured
reporting time zone. `asOf` follows the offset-bearing, non-future timestamp
validation in **Domain Rules and Expected Examples**.

Report creation and regeneration require an `Idempotency-Key` containing
16-128 ASCII letters, digits, periods, underscores, or hyphens. The key is
scoped to the authenticated manager and endpoint. Repeating the same key with
the same normalized request returns the existing run ID/status (`202` while
active, `200` when terminal); using that key with a different request returns
`409`. The stored key is hashed and retained with its run. Scheduled jobs use a
unique reporting-period key in PostgreSQL,
so duplicate triggers return the existing scheduled run instead of creating
another. Commentary updates use `If-Match` with the current revision ID and an
idempotency key; a stale revision returns `409`, while an exact retry returns
the existing revision. Repeated review/approval requests for the already
reached state return the current state without adding duplicate audit events.
The client does not automatically retry non-idempotent mutations.

The UI polls a queued/running run after 2 seconds, then backs off up to 10
seconds and respects `Retry-After`; terminal states are `succeeded`,
`incomplete`, and `failed`. The API request that enqueues a run must return
within 5 seconds rather than wait for collection/rendering. A generation job
has a 15-minute hard deadline. The UI stops polling only on a terminal state
or an explicit polling/network error; it never converts a timeout into success.

Jira and Confluence calls use a 5-second connect timeout and 30-second response
timeout. Retry only transient network failures, HTTP `429`, and `5xx`, for at
most three attempts total, using exponential backoff with jitter and honoring
`Retry-After` up to 30 seconds. Do not retry authentication, validation,
permission, or malformed-data failures. A report job has at most three worker
attempts total, with 30-second then 2-minute delays; after exhaustion it
becomes `failed` if no usable report exists or `incomplete` if usable results
remain. Worker attempts reuse the same run and idempotency identity.

The backend generates a UUID request ID for every HTTP request and returns it
in the `X-Request-ID` response header and the error envelope. Enqueued jobs
retain the originating request ID and run ID for safe log correlation. Logs
may include these IDs, operation names, durations, attempt counts, and safe
error codes, but not request bodies, secrets, or raw Jira/Confluence content.

Artifact downloads stream only complete, validated artifacts associated with
the requested run; filenames are sanitized and the content type comes from
stored metadata. The maximum artifact size is 100 MiB. Byte-range requests are
not supported. Temporary or partially written files are never published as
downloadable artifacts.

### Response Data Shapes

These examples define the logical contract; exact optional fields and
serialization types are finalized during planning. `null` or an explicit
availability state must be used for unavailable values, never a fabricated
zero. Run execution status is `queued`, `running`, `succeeded`, `incomplete`, or
`failed`; review status is separate and is `pending_review`, `reviewed`, or
`approved`.

```json
{
  "items": [
    {
      "id": "report-run-id",
      "period": {
        "start": "2026-11-23T00:00:00+05:30",
        "end": "2026-11-27T18:00:00+05:30"
      },
      "sourceMode": "mock",
      "status": "succeeded",
      "reviewStatus": "pending_review",
      "warningCount": 0,
      "artifactTypes": ["powerpoint", "email_html", "email_text", "metrics"]
    }
  ],
  "nextCursor": null
}
```

The metrics response groups aggregate results by reporting window and keeps
source provenance separate from values:

```json
{
  "reportRunId": "report-run-id",
  "dataAvailability": {
    "jira": "available",
    "confluence": "available",
    "activeSprint": "available"
  },
  "currentWindow": {
    "start": "ISO-8601 timestamp",
    "end": "ISO-8601 timestamp",
    "incidents": {},
    "sla": {},
    "sprint": {},
    "problems": {},
    "serviceRequests": {},
    "raid": [],
    "rag": {}
  },
  "previousWindow": {},
  "provenance": [
    {
      "metric": "incidents.reported",
      "source": "Jira query identifier",
      "calculation": "documented metric definition"
    }
  ],
  "warnings": []
}
```

The manager-only workload response is limited to per-assignee aggregates:

```json
{
  "period": { "start": "ISO-8601 timestamp", "end": "ISO-8601 timestamp" },
  "generatedAt": "ISO-8601 timestamp",
  "members": [
    {
      "assigneeId": "Jira account identifier",
      "displayName": "Assignee display name",
      "assignedOpenCount": 0,
      "completedCount": 0,
      "completedStoryPoints": null
    }
  ]
}
```

The workload response includes no issue keys, summaries, links, or raw source
records. A null value for completed story points means the value is unavailable,
not zero.

Commentary requests use arrays of manager-entered strings; generated email,
PowerPoint, metrics, and run-status endpoints must not expose any content beyond
the fields allowed by the privacy rules. System status reports only
`available`, `unavailable`, or `invalid` and safe explanatory messages.

### Data Flow

1. The UI sends a validated generation request to the backend.
2. The backend reads the active non-secret configuration and its revision from
   PostgreSQL, obtains credentials from protected runtime secret storage, then
   collects Jira and Confluence data or uses sanitized mock fixtures.
3. The backend normalizes source records, calculates metrics and provenance,
   and stores report-run state, aggregate snapshots, and any separate restricted
   workload snapshot.
4. The backend creates dated artifacts in controlled local storage and records
   their metadata and the commentary revision used; the UI retrieves summaries
   and artifacts through the API.
5. The manager edits commentary through the API; each edit appends a revision.
   The manager explicitly marks an eligible run reviewed and then approves it.
   Regeneration creates a new run and artifacts; it does not overwrite the old
   run.
6. Outlook draft creation is deferred beyond the initial four phases. No
   Outlook bridge is called in the initial release.

## Domain Rules and Expected Examples

These rules provide a deterministic implementation baseline. Project-specific
Jira IDs, field values, status names, and Confluence mappings are required
configuration inputs, not values the implementation may guess. Numeric targets
and calendar defaults marked provisional require owner confirmation before
production. Missing required mappings or history produce unavailable results
and an `incomplete` run; they are never substituted with zero or a success-like
fallback.

### Required source mappings

Configuration must identify the Jira project and Scrum board; Incident,
Problem, Service Request, Bug, and planned-work issue types; the production
marker and accepted value; priority and status mappings; the initial To Do
status and first qualifying transition out of it; terminal/Done statuses;
story-point and sprint fields; and the Confluence RAID columns and statuses
that mean open. Exact field IDs and values remain setup inputs. Unknown
priorities stay unmapped rather than defaulting to P3. A missing optional
category/L2-escalation field is reported as unavailable; a missing required
mapping blocks successful completion of the affected metric.

### Reporting windows

`asOf` is an ISO 8601 timestamp with an explicit UTC offset. If omitted, use
the run timestamp. Reject invalid timestamps, timestamps without an offset,
and future instants. A supplied valid `asOf` selects its containing reporting
week; calculations and display use `Asia/Kolkata`. The current window is the
inclusive interval from Monday 00:00 IST through the earlier of Friday 18:00
IST and `asOf`. The previous window is the same interval shifted back seven
calendar days. Source events exactly at either endpoint are included; events
outside the interval are excluded. For backlog, the start count is the open
state immediately before the start boundary, while transitions at the start
are included in window events; the end count is the state after transitions
through the inclusive end boundary.

The evaluation time for period-scoped metrics is the current window end.
Historical sprint velocity inputs are evaluated at each sprint's close.

**Examples**

- An event at Monday 00:00 or Friday 18:00 IST is in the window; an event one
  instant after Friday 18:00 is not.
- If `asOf` is Wednesday 12:00 IST, the current window ends Wednesday at 12:00
  and the previous window ends at the corresponding Wednesday 12:00 one week
  earlier.
- A missing offset, malformed value, or `asOf = now + 1 second` is rejected;
  an earlier valid `asOf` is accepted for reproducible historical runs.

### Incident counting and duration metrics

An issue is counted at most once per metric per window, even if it has several
qualifying events. Reported incidents are unique incidents created in the
window. Addressed incidents are unique incidents whose first configured
transition out of To Do occurs in the window, or that are resolved in the
window; an issue meeting both conditions still counts once as addressed.
Fixed incidents are unique incidents resolved in the window. Backlog is
measured at the start and end boundaries as described above. Reopened counts
each unique incident once per window if it has one or more transitions from
Resolved/Closed to an active status during that window; retain all qualifying
transitions as provenance, but do not inflate the issue count.

MTTA is the mean wall-clock duration from creation to the first configured
transition out of To Do among incidents created in the window that have that
transition. An incident without that transition is not assigned a fabricated
duration; its SLA state is assessed separately. MTTR is the mean wall-clock
duration from creation to resolution among incidents resolved in the window.
Open-incident aging is evaluated at the reporting-window end. Category and
L2-escalation breakdowns are available only when their configured fields are
present and mapped.

**Examples**

- An incident that has its first qualifying To Do transition and is later
  resolved in the same window counts once in Addressed and once in Fixed.
- If an incident moves from Resolved to active twice in one window, Reopened
  increases by one for that issue; both transition events remain in provenance.

### SLA clocks, outcomes, and denominators

The provisional baseline targets are P1 response 15 minutes / resolution 4
hours (24x7), P2 30 minutes / 8 hours (24x7), P3 4 hours / 5 business days,
and P4 1 business day / 10 business days. The provisional business calendar is
Monday-Friday, 09:00-18:00 IST; weekends are excluded, and public holidays are
not excluded unless an approved holiday calendar is configured. Target values,
calendar, and any holiday exclusions require owner confirmation before
production.

The response proxy is the first configured transition out of To Do. Response
time is not paused. For resolution, subtract the union of configured
Waiting-for-customer intervals; overlapping intervals count once. Blocked time
continues to count. Priority changes do not reset cumulative elapsed time:
each interval uses the clock applicable to the priority during that interval,
and the new priority's target applies from its change onward. Record each
priority/target change and compare using unrounded elapsed values.

At the evaluation time (the reporting-window end), response outcomes are met
when the qualifying transition occurs at or before target, breached when it
occurs after target or is still absent after target, and pending when no
response has occurred but the target has not elapsed. Resolution outcomes use
incidents resolved in the window plus open incidents already beyond target at
the evaluation time; open incidents within target are pending. Pending cases
are excluded from the compliance denominator. Compliance is pooled
`met / (met + breached)` per priority and overall; do not average priority
percentages. A zero denominator is unavailable, not zero percent. An open
incident is at risk when unrounded resolution elapsed time is at least 80% of
its applicable target; exactly 80% qualifies.

**Examples**

- If the configured first transition out of To Do is To Do -> Waiting for
  customer, that transition ends the response clock; a later transition to In
  Progress does not replace the first-response timestamp.
- A qualifying response exactly at its target is met; one instant beyond target
  is breached. An unresponded case inside target is pending and excluded; once
  overdue it is breached and included.
- With the provisional P3 business clock, an incident created Friday at 16:00
  and first acknowledged Monday at 10:00 has 3 business hours elapsed
  (2 Friday hours + 1 Monday hour), so it meets the 4-hour response target.
- For a resolution clock, overlapping Waiting intervals Tuesday 13:00-15:00
  and 14:00-16:00 subtract 3 business hours, not 4. The response clock is not
  paused by either interval.
- If a P3 incident changes to P2, retain elapsed time accumulated before the
  change, use the P3 clock for that earlier interval, and use the P2 clock and
  target from the change onward; record both segments. The clock does not
  restart.
- If 19 of 20 eligible cases meet target, compliance is 95% (Green); if no
  cases are met or breached, compliance is unavailable.

### Sprint scope and velocity

Planned scope is the estimate for issues in the sprint at sprint start. Added
scope is based on each distinct issue's first sprint-membership addition after
the start, using its estimate at that addition; issue creation alone does not
add scope. Re-addition does not count twice. A removal reduces current scope
but does not erase the gross added-scope count. Re-estimation changes current
committed/completed/remaining point totals but is not itself a scope addition.
Completed points are current sprint members in the configured Done category at
the evaluation time; remaining points are current committed points minus
completed points. Missing or incomplete membership, status, or required point
history makes affected calculations unavailable, not zero.

Expected progress is elapsed sprint duration divided by total duration,
clamped to 0-100%. Missing/invalid start or end dates, or a zero-length sprint,
makes it unavailable. Pace is completion percentage minus expected percentage
in percentage points; positive values are ahead. Calculate before display
rounding. Velocity is the mean completed points of the three most recent usable
closed sprints. A sprint is usable only when membership, completion status, and
required point data are complete at close; if fewer than three usable closed
sprints exist, velocity is unavailable.

**Examples**

- An issue created before sprint start but added to the sprint after start is
  added scope; an issue created after start but never added to the sprint is
  not.
- If an issue is removed and later re-added, it contributes to gross added
  scope once; removal affects current scope, and re-estimation alone does not
  count as another addition.
- Closed sprint velocities of 20, 25, and 30 points produce an average of 25.
  If the available history contains only two usable closed sprints, velocity
  is unavailable rather than an average of two.

### RAG thresholds and unavailable data

The provisional, non-overlapping boundaries are:

| Area | Green | Amber | Red |
|---|---|---|---|
| SLA compliance | `>=95%` | `>=90% and <95%` | `<90%` |
| Critical incidents | No open P1 and no P1 breach | One or more open P1, with no P1 breach | Any P1 breach |
| Sprint pace (completion minus expected, percentage points) | `>=-10` | `>=-20 and <-10` | `<-20` |
| RAID exposure (open High Risks and Issues) | `0` | `1-2` | `>=3` |

For RAID exposure, count only open High-severity Risk and Issue rows; the
configured Confluence status mapping defines open. Overall RAG is the worst
area when all required areas are available. If any required area is unknown,
show known area statuses, set overall RAG to `unknown`, and mark the run
incomplete; never treat unknown as zero or Green.

**Boundary examples:** SLA 95.00% is Green, 94.99% and 90.00% are Amber, and
89.99% is Red. Sprint pace +5 and -10 percentage points are Green, -10.01 and
-19.99 are Amber, -20.00 is Amber, and -20.01 is Red. RAID counts 0, 1, 2, and
3 are Green, Amber, Amber, and Red. A P1 breach is Red even if other P1 cases
are open; an open P1 with no P1 breach is Amber; neither is Green.

### Problem and Service Request counts

Problems are separate from incidents: reported means created in the window,
closed means transitioned to a configured terminal/Done status in the window,
and open-list size counts Problems open at window end. Service Requests are
also separate: reported means created in the window and fixed means
transitioned to a configured terminal/Done status in the window. Use the same
inclusive reporting windows. Show these counts as separate rows in the deck's
issue overview for both current and previous windows. They do not receive
incident SLA calculations or affect incident/SLA RAG. Missing required
issue-type or terminal-status mappings makes affected counts unavailable.

## Operational Policies

### Worker and Windows Task Scheduler (OUT OF SCOPE for prototype except durable worker leases)

The worker runs as a Docker Compose service and consumes durable PostgreSQL
jobs. Windows Task Scheduler runs under the current Windows manager and invokes
a host-local PowerShell launcher every Friday at 18:00 `Asia/Kolkata` (Windows
time zone `India Standard Time`). The launcher checks the Docker daemon,
starts or reuses the PostgreSQL, backend, and worker services, waits up to 120
seconds for readiness, then invokes the backend's local enqueue command. It
does not expose an unauthenticated scheduling endpoint. A readiness failure
returns a nonzero task result and a safe operational error; it never creates a
success-shaped run.

Configure Task Scheduler to run once as soon as possible after a missed start,
ignore a new instance while one is already running, and retry a failed launcher
at most three times, five minutes apart. If several weekly starts were missed,
enqueue only the most recent missed reporting period; do not generate a burst
of stale reports. Record the intended scheduled time, reporting-period key,
actual enqueue/start times, and catch-up reason.

Enqueue is transactional and idempotent. A unique scheduled-period key allows
only one scheduled run per reporting window; duplicate triggers return the
existing run. At most one run for the same period may be queued or running.
An intentional rerun after the prior run is terminal uses the explicit
regeneration operation, creates a new linked run, and preserves earlier
artifacts. A manual request for a period that already has a queued or running
run returns `409 CONFLICT`. Manual and scheduled work use the same report
service and durable job mechanism.

Job states are `queued`, `running`, `retry_wait`, `succeeded`, `incomplete`, and
`failed`; only the last three are terminal. Each worker claims a job with a
60-second lease and renews it every 15 seconds.
On graceful stop it stops claiming new work and has up to 30 seconds to finish
or persist its attempt state. After a crash, another worker may reclaim the job
only after lease expiry; it reuses the same run and idempotency identity.
Transient integration failures receive at most three total worker attempts,
delayed by 30 seconds and then 2 minutes. Permanent configuration, permission,
validation, and unsupported-mapping failures are not retried. After attempt
exhaustion, mark the run `failed` if no usable report exists or `incomplete` if
usable results remain; preserve safe failure codes and never mark either state
approved.

### Retention, deletion, backup, and restore

The owner approved these initial retention values on 2026-11-30:

| Data class | Retention | Expiration basis |
|---|---:|---|
| Report runs, metrics/provenance, commentary revisions, configuration snapshots, artifact metadata and files | 12 months | Run completion time; use creation time for a run without a completion time |
| Manager-only workload snapshots | 90 days | Snapshot generation time, recorded in `retention_expires_at` |
| Encrypted application backups | 30 days | Backup creation time |

An automated retention job runs at least daily. At expiration, report data and
workload snapshots become unavailable to API/UI users and are removed from
PostgreSQL and controlled artifact storage. Purging is idempotent and retried
if filesystem or database deletion fails; incomplete artifact files are never
published. Database backups may retain deleted records only until their
30-day expiry, so the maximum backup residual period after live deletion is
30 days. Retention and deletion logs record counts and safe identifiers only,
not commentary, issue details, or workload member values.

Create a coordinated encrypted backup at least nightly, covering PostgreSQL
and the artifact store with a manifest and checksums so their metadata and
files can be restored together. Use authenticated encryption (AES-256-GCM or
an approved equivalent); keep the key outside the backup in protected
host-level secret storage. Do not include application credentials, signing
secrets, Jira/Confluence tokens, or database passwords in the backup. The
initial recovery objectives are RPO no greater than 24 hours and RTO no greater
than 4 hours.

Restore into an isolated Compose environment, restore the database and
artifact store from the same backup set, verify database readiness and
migrations, and verify artifact checksums before making the restored instance
available. Exercise a restore at least quarterly and before production
acceptance; record duration, integrity results, and any recovery gaps. Expired
backups are deleted by the rotation job. Physical secure erasure from SSDs or
container storage is not guaranteed and must not be claimed.

## Edge Cases

- Reporting-window and `asOf` behavior follows the explicit boundary rules
  above, including events exactly at either endpoint.
- Jira returns multiple pages, rate limits, transient errors, incomplete
  changelogs, or fields that are missing, null, or not mapped.
- An incident has no first status transition, has been reopened, is unresolved
  beyond its SLA target, or changes priority/status during a reporting window.
- An issue's type is Bug but its production marker is missing or ambiguous.
- A waiting-for-customer interval crosses a reporting boundary or SLA target;
  only its configured overlap is subtracted from resolution time, with
  overlapping pauses counted once.
- A sprint has no story points, has no closed-sprint history, or contains issues
  created after the sprint started.
- A Confluence page is unavailable, has no RAID table, repeats headers, or
  contains unknown types, severities, or empty required values.
- Generated metrics are valid but PowerPoint or email rendering fails; the run
  must be marked failed or incomplete, not complete.
- A run with usable results but one or more missing non-critical outputs is
  `incomplete` and cannot be approved; a run with a required pipeline failure
  and no usable report is `failed`.
- A manager edits commentary after review; the run's review and approval state
  returns to pending review, while prior revisions and artifacts remain
  attributable to their original inputs. Configuration changes apply to new
  runs and do not rewrite existing snapshots.
- Outlook bridge availability and duplicate draft behavior are deferred with
  Outlook draft creation beyond the initial four phases.
- The manager retries generation; prior dated report runs remain intact.
- The laptop is off or asleep at the scheduled time; catch-up behavior is
  controlled by Windows Task Scheduler.
- The system encounters no incidents, no SLA cases, no active sprint, or no RAID
  items; it must distinguish a true zero from unavailable data.

## Requirements

### Functional Requirements

- **FR-001**: The system MUST provide the L3 Support Project Manager a web
  workflow to generate, review, and manage weekly report runs.
- **FR-002**: The system MUST collect Jira Cloud issue, changelog, board, sprint,
  and sprint-issue data required by `spec/project_spec.md`.
- **FR-003**: The system MUST support mock-data generation without live Jira or
  Confluence credentials.
- **FR-004**: The system MUST calculate incident counts, backlog, reopened
  incidents, MTTA, MTTR, aging, priority breakdowns, and week-over-week changes
  using the documented metric definitions.
- **FR-005**: The system MUST calculate response and resolution SLA outcomes,
  compliance, at-risk cases, and breaches using configured targets and clock
  rules.
- **FR-006**: The system MUST calculate sprint planned, added, completed, and
  remaining points; completion and expected percentages; pace; velocity; and
  blockers when the source data is available.
- **FR-007**: The system MUST normalize issue types, production markers,
  priorities, statuses, and status transitions according to documented
  configuration and mappings.
- **FR-008 (OUT OF SCOPE for prototype)**: The system MUST read and validate the configured Confluence RAID
  table, and report actionable errors for invalid or missing required content.
- **FR-009**: The system MUST calculate area and overall RAG statuses using
  configured thresholds and clearly expose the basis for each status.
- **FR-010**: The system MUST create dated report runs containing metrics and
  generate a 16:9 PowerPoint deck and HTML and plain-text email summaries.
- **FR-011**: The system MUST track execution status separately from review
  status; provide explicit **Mark reviewed** and **Approve** actions for
  succeeded runs; and record the authenticated `manager` principal and
  timestamp for each action. Only a succeeded run may be approved. Commentary
  edits MUST be saved as revisions and invalidate review/approval of the
  affected run.
- **FR-012**: The system MUST preserve earlier report runs and outputs when a
  report is regenerated.
- **FR-013 (OUT OF SCOPE for prototype; deferred beyond the initial four phases)**: If Outlook draft
  creation is approved in a later scope, the system MUST create a draft with
  the reviewed email body and deck attached only after an explicit manager
  action. The system MUST NOT send the stakeholder email automatically.
- **FR-014 (OUT OF SCOPE for prototype)**: The system MUST support scheduled generation every Friday at
  18:00 IST using Windows Task Scheduler and the documented catch-up behavior.
- **FR-015**: The system MUST keep stakeholder output at team aggregate level;
  ticket keys and summaries may appear only for SLA breaches and blockers.
- **FR-016 (OUT OF SCOPE for prototype)**: The system MUST persist per-person workload and throughput data
  separately from stakeholder report data and expose it only through the
  authorized manager-only web/API view. It MUST NOT include this data in
  stakeholder artifacts.
- **FR-017**: The system MUST report collection, validation, calculation,
  rendering, persistence, and scheduling failures clearly. Outlook integration
  failures apply only if the deferred capability is later approved.
- **FR-018**: The system MUST make reported figures auditable by retaining the
  relevant query/calculation provenance in report metrics.
- **FR-019**: The system MUST prevent secrets from appearing in frontend
  responses, stakeholder output, logs, database configuration, or
  version-controlled files. Jira/Confluence tokens, database credentials, the
  manager credential, and session-signing secret MUST come from protected
  backend runtime environment settings; local development may use a
  git-ignored `.env` file.
- **FR-020**: The system MUST distinguish source data that is zero, missing,
  invalid, or unavailable; it MUST NOT substitute fabricated values.
- **FR-021**: The system MUST provide the UI screens and states defined in
  **UI Screens**, including run history, generation, review, commentary,
  artifacts, configuration/connectivity, and the restricted workload view.
  Outlook draft confirmation is deferred and MUST NOT be presented as an
  available initial-release action.
- **FR-022**: The system MUST expose application operations through the
  `/api/v1` endpoints defined in **API Contract**, validate data at boundaries,
  require the authenticated single-manager session for private operations, and
  enforce same-origin and CSRF protections for state changes. It MUST use safe
  consistent error responses.
- **FR-023**: The system MUST use PostgreSQL as the source of truth for
  non-secret application/report configuration and persist configuration
  revisions through a host-local bootstrap/admin process, validate each
  revision before activation, and capture the full effective non-secret
  settings and revision ID in each run snapshot. It MUST persist report-run
  metadata, aggregate metrics, commentary revisions, artifact metadata, and
  separate manager-only workload snapshots using the data model below. It MUST
  NOT persist raw credentials, raw Jira issue histories, or manager
  authentication secrets. Outlook draft-attempt records are deferred with that
  integration.
- **FR-024**: The system MUST report Problem and Service Request counts as
  specified in `spec/project_spec.md` in the PowerPoint deck's issue overview:
  Problem reported and closed counts plus open-list size, and Service Request
  reported and fixed counts. It MUST NOT apply incident SLA calculations to
  those issue groups.

### Key Entities

- **Report Run**: One generation attempt for a reporting period, with run time,
  period boundaries, status, warnings/errors, and links to generated artifacts.
- **Reporting Window**: The current or previous week interval used to select and
  calculate metrics.
- **Issue**: A Jira work item with key, type, priority, status, timestamps,
  labels/production marker, sprint data, and status transitions.
- **Incident Metrics**: Aggregated reported, addressed, fixed, backlog,
  reopened, MTTA, MTTR, aging, priority, and trend values.
- **SLA Result**: Response or resolution result for an applicable incident,
  including target, elapsed time, outcome, and any allowed breach details.
- **Sprint Summary**: Sprint-level scope, points, completion, pace, velocity, and
  blocker information.
- **RAID Item**: A Confluence record with ID, type, description, severity, owner,
  status, mitigation/next step, and due date.
- **Report Artifact**: A dated PowerPoint deck, email summary, or metrics file
  created for a report run.
- **Manager Commentary Revision**: An immutable manager-authored revision of
  highlights or next steps associated with a report run and included in
  artifacts generated from that revision.
- **Workload Summary**: Private per-person workload/throughput information
  persisted separately, restricted to the Project Manager, and excluded from
  stakeholder artifacts.

### Persisted Data Model

This is the logical PostgreSQL model. Exact SQL types, indexes, constraints,
migrations, and additional operational tables are implementation decisions for
the plan. PostgreSQL is the source of truth for non-secret application and
report configuration. Credentials and other secret values remain in protected
backend runtime secret storage and are never persisted as plaintext
configuration. Actor fields store the authenticated `manager` principal, not a
claimed Windows username.

| Record | Key fields to persist | Relationships and constraints |
|---|---|---|
| `app_configuration_revisions` | `id`, `revision_number`, `schema_version`, non-secret `configuration_json` (JSONB), `validation_status`, `created_at`, `created_by` (`manager`), `activated_at`, `is_active` | PostgreSQL is authoritative. Revisions are immutable; a new revision is recorded for each approved change and is activated only after full validation. No credentials or secret values. |
| `report_runs` | `id`, nullable `parent_run_id`, `period_start`, `period_end`, `source_mode` (`live`/`mock`), `trigger_kind` (`manual`/`scheduled`), execution `status` (`queued`/`running`/`succeeded`/`incomplete`/`failed`), review `review_status` (`pending_review`/`reviewed`/`approved`, default `pending_review`), `reviewed_at`, `reviewed_by`, `approved_at`, `approved_by`, `requested_at`, `started_at`, `completed_at`, safe `failure_code`, `warning_count` | A regeneration creates a new row linked to its parent. Prior runs are not overwritten. Only succeeded runs may be marked reviewed or approved; approval requires review. A content-changing commentary edit resets review status to `pending_review` and clears the current-cycle review/approval fields. App configuration changes apply to new runs and do not rewrite existing snapshots. `period_start` must be earlier than `period_end`; both reporting-window boundaries are inclusive. Full run data expires 12 months after `completed_at`, or `requested_at` if it never completes. |
| `durable_jobs` | `id`, `report_run_id`, `job_type`, `trigger_kind`, nullable `scheduled_period_key`, nullable `principal_scope`, nullable `endpoint_scope`, nullable `idempotency_key_hash`, nullable `request_fingerprint`, `status` (`queued`/`running`/`retry_wait`/`succeeded`/`incomplete`/`failed`), `attempt_count`, `max_attempts`, `lease_expires_at`, `next_attempt_at`, `created_at`, `updated_at`, safe `last_failure_code` | Each job references one run. Unique `(trigger_kind, scheduled_period_key)` prevents duplicate scheduled periods. API idempotency is unique on `(principal_scope, endpoint_scope, idempotency_key_hash)`; `principal_scope` identifies the authenticated manager and `endpoint_scope` distinguishes creation from regeneration. Reusing a key with a different request fingerprint conflicts. A job retry reuses its run ID. At most one run for a period may be queued or running. |
| `report_config_snapshots` | `id`, `report_run_id`, `config_revision_id`, `schema_version`, `captured_at`, full effective non-secret configuration JSON, logical secret-reference IDs | One-to-one with a run; references the active configuration revision and records the exact settings used. Secret references are identifiers only and never include values, hashes, or credential-bearing URLs. |
| `report_metrics` | `report_run_id`, `schema_version`, `generated_at`, aggregate `metrics_json` (JSONB), source-query/calculation provenance, data availability indicators | Zero or one per run; failed runs may not have metrics. Payload must not contain raw issue histories. Ticket keys and summaries are permitted only for documented SLA breach and blocker details. |
| `report_commentary_revisions` | `id`, `report_run_id`, `revision_number`, `highlights` (JSONB string array), `next_steps` (JSONB string array), `created_at`, `created_by` | Append-only revisions, ordered per run; the current revision is returned by the commentary endpoint and prior revisions remain auditable. |
| `report_artifacts` | `id`, `report_run_id`, nullable `commentary_revision_id`, `artifact_type` (`powerpoint`, `email_html`, `email_text`, `metrics`), `storage_key`, `filename`, `content_type`, `size_bytes`, `checksum`, `generated_at`, `availability` (`available`/`expired`/`purge_pending`) | Many artifacts may belong to one run. Store content in controlled local storage; DB holds metadata and an application-controlled relative storage key, never an arbitrary user path. Publish only complete, validated artifacts as `available`; each identifies the commentary revision used, when applicable. Artifact expiry follows its run's 12-month retention. |
| `workload_snapshots` (OUT OF SCOPE for prototype) | `id`, `period_start`, `period_end`, `generated_at`, `schema_version`, `members` (JSONB rows of `assignee_id`, `display_name`, `assigned_open_count`, `completed_count`, nullable `completed_story_points`), source provenance, data-availability indicators, `retention_expires_at` | Stored separately from stakeholder report records and artifacts; manager-only access. No issue keys, summaries, links, or raw source records. The owner-approved initial retention is 90 days from generation, independently enforced. |
| `outlook_draft_attempts` (OUT OF SCOPE; deferred) | `id`, `report_run_id`, `requested_at`, `completed_at`, `status`, safe `failure_code`, optional non-secret bridge reference | Not created or used in the initial four phases. If the integration is later approved, record outcome, not email body, credentials, or unnecessary recipient data; success means a draft was created, not sent. |

#### Persistence and Privacy Rules

- Persist non-secret configuration revisions, report-run metadata, approved
  aggregate metrics/provenance, commentary revisions, artifact metadata, and
  separately protected workload snapshots required by the workflow.
- Do not persist Jira, Confluence, or PostgreSQL credentials, raw Jira
  changelogs, or full raw source payloads.
- Store issue keys and summaries only where the report specification permits:
  SLA breaches and blockers. Protect those details with manager-only access.
- Workload snapshots are stored separately from stakeholder report records and
  artifacts, are manager-only, and are never included in stakeholder outputs.
- Workload persistence is limited to the configured period, assignee display
  identifier/name, assigned-open count, completed count, and completed story
  points when available. It excludes ticket-level details. The owner-approved
  workload retention is 90 days, separate from the approved 12-month report
  run/artifact retention and 30-day encrypted-backup retention.
- Artifact files reside in dated, controlled output storage. The database row
  references an artifact without granting arbitrary filesystem access.
- Execution status and review status are distinct. Completed metrics,
  configuration snapshots, commentary revisions, and artifacts remain
  attributable to the run and inputs that produced them. Regeneration creates a
  separate run.
- Retention and deletion periods are applied by data class using the
  owner-approved values in **Operational Policies**. Deletion must also cover
  workload snapshots in backups after the 30-day backup lifecycle.

## Success Criteria

### Measurable Outcomes

- **SC-001**: For a reporting week with available source data, the generated
  incident, SLA, and sprint figures match manually verified Jira results.
- **SC-002**: A complete weekly report run for one reporting week finishes in
  under five minutes, excluding time spent waiting for external service
  availability.
- **SC-003 (OUT OF SCOPE for prototype; deferred beyond the initial four phases)**: If Outlook draft
  creation is approved in a later scope, the manager can review a generated
  report and create a draft containing the correct email body and deck
  attachment.
- **SC-004 (OUT OF SCOPE for prototype)**: No stakeholder email is sent by the application without a
  subsequent manual send action by the manager in Outlook.
- **SC-005**: Every reported metric can be traced to its reporting window,
  source query, and calculation in the run's audit data.
- **SC-006**: All required automated unit, parser, integration, and mock report
  tests pass before a release candidate is accepted.
- **SC-007**: Inspection of stakeholder deck and email artifacts finds no
  per-person data and no ticket keys or summaries except for SLA breaches and
  blockers.
- **SC-008**: Invalid or unavailable required source data always yields a visible
  warning or failure; no test case produces an unmarked partial-success report.
- **SC-009**: Each UI screen described in **UI Screens** presents the defined
  primary data and actions, including empty, loading, unavailable, and failure
  states where applicable.
- **SC-010**: Automated API tests verify each endpoint's request validation,
  response shape, manager-session access control, exact-origin and CSRF
  protections, login rate limiting, documented HTTP/error codes, pagination,
  polling, idempotency, timeout/retry behavior, and request correlation without
  live Jira or Confluence credentials.
- **SC-011**: Persistence tests verify report-run relationships, regeneration
  lineage, separate review and execution states, configuration validation and
  revision activation, complete per-run snapshots, commentary revision
  history, durable-job idempotency and restart recovery, workload/report
  expiration, deletion, coordinated backup/restore and artifact checksums, and
  exclusion of credentials and raw Jira issue histories.
- **SC-012**: Problem and Service Request metrics appear in their specified
  report locations and are not incorrectly classified as incident SLA results.
- **SC-013 (OUT OF SCOPE for prototype)**: Workload snapshots are persisted separately, are accessible only
  through the manager-only web/API view, expire under their owner-approved
  90-day retention policy, and are absent from stakeholder artifacts.

## Acceptance Fixtures and Release Gate

### Sanitized Fixtures and Expected Results

Acceptance inputs are deterministic synthetic records only. Use `SYN-` IDs,
fictional users, and test-only Jira/Confluence mappings; do not copy production
keys, names, descriptions, credentials, or payloads into fixtures. The
following expected results are manually checked against **Domain Rules and
Expected Examples** and are the canonical regression baseline:

| Fixture | Synthetic inputs | Expected results |
|---|---|---|
| Incident window | Window `2026-11-23T00:00+05:30` through `2026-11-27T18:00+05:30`. `SYN-I-01` is created Monday 09:00, first leaves To Do Tuesday 10:00, resolves Wednesday 12:00, and reopens Thursday 09:00. `SYN-I-02` is created Thursday 17:00 and remains open without a qualifying response. | Reported `2`; addressed `1`; fixed `1`; reopened `1`; MTTA `25 hours`; MTTR `51 hours`; backlog `0` at window start and `2` at window end. `SYN-I-01` is counted once in Addressed despite both its transition and resolution. |
| SLA outcomes | `SYN-SLA-P1-MET`: P1 created Monday 09:00, responds 09:10, resolves 10:00. `SYN-SLA-P1-BREACH`: P1 created Monday 09:00, no response, still open at Friday 18:00. Separate clock case `SYN-SLA-P3-BIZ` responds Monday 10:00 after creation Friday 16:00. | First P1 meets response and resolution; second P1 breaches both at evaluation. Each P1 compliance is `1/2 = 50%` and P1 RAG is Red. The P3 response elapsed time is 3 business hours and meets its 4-hour target. The overlap case in the domain examples subtracts 3 business hours, not 4; zero eligible cases yields unavailable compliance. |
| Sprint scope | Sprint duration is 10 equal test days; evaluate at day 5. Start members are `SYN-S-01` (8 points) and `SYN-S-02` (5). `SYN-S-03` (3) and `SYN-S-04` (2) are added after start; `SYN-S-03` is removed and re-added, and `SYN-S-04` is removed. `SYN-S-01` (8) is Done at evaluation; `SYN-S-02` and `SYN-S-03` remain current. `SYN-S-05` is created after start but never added. | Planned `13`; gross added `5`; current committed `16`; completed `8`; remaining `8`; expected progress `50%`; completion `50%`; pace `0` percentage points (Green). Re-addition adds no scope twice; removed `SYN-S-04` is not current scope; `SYN-S-05` is excluded. Closed-sprint values `20`, `25`, `30` produce velocity `25`; only two usable closed sprints produce unavailable velocity. |
| RAID exposure | Snapshot contains three open High Risk/Issue rows, one closed High Risk row, one open Medium Risk row, and one open High Change Request row. | Only the three open High Risk/Issue rows count; exposure `3`, Red. Boundary counts `0`, `1`, `2`, `3` map to Green, Amber, Amber, Red. |
| Problem and Service Request | Previous window: Problem `SYN-P-03` and Service Request `SYN-R-01` are created and remain open. Current window: Problems `SYN-P-01` (created and Done), `SYN-P-02` (created and open), and `SYN-P-03` (Done); Service Requests `SYN-R-02` (created and Done) and `SYN-R-03` (created and open), with `SYN-R-01` also transitioning to Done. | Previous: Problems reported `1`, closed `0`, open at end `1`; Service Requests reported `1`, fixed `0`. Current: Problems reported `2`, closed `2`, open at end `1`; Service Requests reported `2`, fixed `2`. None receives incident SLA or affects incident/SLA RAG. |

RAG boundary tests also assert SLA `95.00%` Green, `94.99%` and `90.00%`
Amber, `89.99%` Red; sprint pace `-10` Green, `-10.01` and `-20` Amber,
`-20.01` Red; and required unavailable input produces overall `unknown`, not
zero or Green. Compare counts and timestamps exactly and compare calculated
values before display rounding.

### Performance Measurement Profile

Use the Windows 11 x64 manager host with Docker Desktop on WSL 2, SSD-backed
storage, and a benchmark allocation of 4 vCPU and 8 GiB RAM to WSL 2/Docker.
Record the actual CPU, host memory, storage, Docker allocation, and application
build with every result; a result from a smaller allocation is diagnostic, not
a passing baseline. The deterministic mock dataset contains at least 5,000
Jira issues, 50,000 changelog/transition events, and 500 Confluence RAID rows,
including the current and previous report windows and three closed sprints.
Generate and persist the full deck, HTML and text email summaries, and
`metrics.json`.

Measure from API acceptance of the run through terminal run status and all
validated artifacts being available. Include queue delay, collection and
normalization, calculations, database writes, and artifact rendering. Exclude
only measured time blocked on Jira/Confluence network responses or their
`Retry-After` delays; the mock benchmark has no such wait and therefore
subtracts zero. The end-to-end report run must complete in under five minutes.

### Required Automated Suites and Release Gate

The release candidate must pass strict type checking, lint, formatting, and
automated tests for: domain/unit calculations and fixture boundaries;
Jira/Confluence parsing and pagination; API contracts, validation, and local
authentication/security; migrations and persistence; worker leases, retries,
idempotency, and scheduling; artifact generation and privacy; frontend
components, accessibility, and end-to-end workflows; and Compose startup and
cross-service integration. Tests use synthetic fixtures and do not require live
Jira, Confluence, or Outlook credentials.

Accept a Phase 1–4 release only when all required suites pass, fixture results
match this baseline, the authorized historical-period comparison is signed off
with discrepancies resolved, the performance profile passes, and privacy,
recovery, and user-acceptance evidence is recorded. No critical or high
severity release blocker or unmarked partial-success result may remain.
Live Outlook draft creation is explicitly outside this release: do not ship or
expose an active draft action, Outlook bridge, or draft-creation API endpoint.
Email artifacts may be generated for manager review, but the application must
not send stakeholder email.

## Assumptions

- Jira Cloud, including Jira Service Management, is the only issue source for
  version 1; Confluence is the source for RAID data.
- All report recipients receive the same report; separate executive and client
  variants are out of scope.
- The initial deployment is local to the manager's Windows machine and has one
  `manager` application principal authenticated with a locally provisioned app
  credential. This is not Windows SSO. The credential file is ACL-restricted to
  the manager and administrators; local administrators and Docker operators
  are within the trusted host boundary. Multi-user account management and
  remote access are out of scope. The API binds to loopback and enforces the
  constitution's authentication and authorization requirements.
- Windows Task Scheduler is available for scheduled generation. Desktop
  Outlook is required only if the deferred Outlook integration is later
  approved.
- PostgreSQL is the source of truth for non-secret application/report
  configuration, report runs and review state, and separate manager-only
  workload snapshots. Each run captures the configuration revision it used;
  the owner-approved initial retention is 12 months for report data/artifacts,
  90 days for workload snapshots, and 30 days for encrypted backups.
- React, Node.js, Express, PostgreSQL, Docker, and Outlook integration versions
  and architecture are governed by `spec/project_spec.md` and
  `spec/constitution.md`, not selected by this feature specification.
- Jira project key, board ID, Confluence page ID, exact production-Bug marker,
  priority/status mappings, and story-point field will be supplied through
  configuration after confirmation.
- The initial production-Bug marker may be a configured field or label; the
  exact field and whether it applies to Incident issue types need confirmation.
- The provisional business calendar is Monday-Friday, 09:00-18:00 IST; weekends
  are excluded and holidays are excluded only when an approved holiday calendar
  is configured.
- The provisional SLA rules pause resolution only during configured Waiting
  intervals, do not pause response or Blocked time, and union overlapping
  Waiting intervals; owner confirmation is required before production.
- Existing Python modules are legacy/reference during migration and are not the
  target implementation for new web application features.

## Needs Clarification

- Supply the exact production-marker field/value and confirm whether it also
  identifies production Incidents.
- Confirm the provisional SLA target values, Monday-Friday 09:00-18:00 IST
  calendar, and whether a holiday calendar must be configured.
- Confirm the proposed rules that Waiting for customer pauses resolution only,
  response is not paused, Blocked time continues to count, and overlapping
  Waiting intervals are unioned.
- Confirm the proposed priority-change behavior and the 80% at-risk threshold.
- Which Jira field contains story points, and is the Scrum board company-managed
  or team-managed?
- Which Jira field (component, label, or another field) defines incident
  categories and L2 escalations; these breakdowns remain optional when not
  configured.
- Supply exact Jira issue-type, priority, status/Done, first-response transition,
  sprint-membership, and Confluence RAID open-status mappings. The rules are
  specified, but deployment-specific IDs and names are not yet known.
- Confirm the proposed SLA, sprint, and RAID RAG thresholds before production.
- For the deferred Outlook integration, which Outlook profile and recipient
  list should be used when creating drafts?
