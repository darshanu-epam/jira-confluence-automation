# Feature Specification: Jira/Confluence L3 Support Reporting Web Application

**Feature Branch**: Project-level specification; no feature branch assigned
**Created**: 2026-11-30
**Status**: Draft
**Input**: User-provided requirements in `spec/project_spec.md`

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

### User Story 3 - Create an Outlook draft for manager delivery (Deferred)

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
   follow the definitions in `spec/project_spec.md`.
2. **Given** incidents in both current and previous reporting windows,
   **When** the report is generated, **Then** it shows each specified metric
   for both periods and the change between them.
3. **Given** a breach or at-risk incident, **When** the report is rendered,
   **Then** the breach details include only the specified ticket key, summary,
   priority, type, actual-versus-target values, and state.
4. **Given** a priority value not present in the configured mapping,
   **When** data is normalized, **Then** the documented fallback is applied and
   a warning is recorded.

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
   produced according to `spec/project_spec.md`.
2. **Given** the last three closed sprints, **When** the report is generated,
   **Then** current sprint velocity is compared with their average.
3. **Given** an issue is in Blocked status, **When** the report is rendered,
   **Then** it is included in the blocker section with its key and summary.
4. **Given** sprint data is unavailable, **When** report generation proceeds,
   **Then** the missing data is reported clearly and no invented sprint metric
   is shown.

### User Story 6 - Include RAID information from Confluence (Priority: P2)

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

### User Story 7 - Generate reports on a weekly schedule (Priority: P2)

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

### User Story 8 - Produce a private manager workload view (Priority: P3)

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

### 6. Outlook Draft Confirmation and Result (Deferred)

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

### 8. Private Workload (Priority: P3)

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
| `POST /api/v1/report-runs/{runId}/outlook-drafts` | Deferred; not available in the initial four phases | Reserved for a later approved Outlook integration; no draft is created in the initial release |
| `GET /api/v1/report-runs/{runId}/outlook-drafts` | Deferred; not available in the initial four phases | Reserved for a later approved Outlook integration |
| `GET /api/v1/workload?period=` | Authenticated session and reporting period | Private workload aggregate loaded from separate persisted workload records; never returns stakeholder-report content |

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

### Edge Cases

- The reporting window is clipped to the actual run time when a run occurs
  before Friday 18:00 IST; the previous-week window uses the same interval
  shifted back seven days. Both the start and end boundaries are inclusive for
  source records and metric calculations.
- Jira returns multiple pages, rate limits, transient errors, incomplete
  changelogs, or fields that are missing, null, or not mapped.
- An incident has no first status transition, has been reopened, is unresolved
  beyond its SLA target, or changes priority/status during a reporting window.
- An issue's type is Bug but its production marker is missing or ambiguous.
- A waiting-for-customer interval crosses a reporting boundary or an SLA target;
  status-pause behavior remains subject to confirmation.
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
- **FR-008**: The system MUST read and validate the configured Confluence RAID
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
- **FR-013 (Deferred beyond the initial four phases)**: If Outlook draft
  creation is approved in a later scope, the system MUST create a draft with
  the reviewed email body and deck attached only after an explicit manager
  action. The system MUST NOT send the stakeholder email automatically.
- **FR-014**: The system MUST support scheduled generation every Friday at
  18:00 IST using Windows Task Scheduler and the documented catch-up behavior.
- **FR-015**: The system MUST keep stakeholder output at team aggregate level;
  ticket keys and summaries may appear only for SLA breaches and blockers.
- **FR-016**: The system MUST persist per-person workload and throughput data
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
| `report_runs` | `id`, nullable `parent_run_id`, `period_start`, `period_end`, `source_mode` (`live`/`mock`), `trigger_kind` (`manual`/`scheduled`), execution `status` (`queued`/`running`/`succeeded`/`incomplete`/`failed`), review `review_status` (`pending_review`/`reviewed`/`approved`, default `pending_review`), `reviewed_at`, `reviewed_by`, `approved_at`, `approved_by`, `requested_at`, `started_at`, `completed_at`, safe `failure_code`, `warning_count` | A regeneration creates a new row linked to its parent. Prior runs are not overwritten. Only succeeded runs may be marked reviewed or approved; approval requires review. A content-changing commentary edit resets review status to `pending_review` and clears the current-cycle review/approval fields. App configuration changes apply to new runs and do not rewrite existing snapshots. `period_start` must be earlier than `period_end`; both reporting-window boundaries are inclusive. |
| `report_config_snapshots` | `id`, `report_run_id`, `config_revision_id`, `schema_version`, `captured_at`, full effective non-secret configuration JSON, logical secret-reference IDs | One-to-one with a run; references the active configuration revision and records the exact settings used. Secret references are identifiers only and never include values, hashes, or credential-bearing URLs. |
| `report_metrics` | `report_run_id`, `schema_version`, `generated_at`, aggregate `metrics_json` (JSONB), source-query/calculation provenance, data availability indicators | Zero or one per run; failed runs may not have metrics. Payload must not contain raw issue histories. Ticket keys and summaries are permitted only for documented SLA breach and blocker details. |
| `report_commentary_revisions` | `id`, `report_run_id`, `revision_number`, `highlights` (JSONB string array), `next_steps` (JSONB string array), `created_at`, `created_by` | Append-only revisions, ordered per run; the current revision is returned by the commentary endpoint and prior revisions remain auditable. |
| `report_artifacts` | `id`, `report_run_id`, nullable `commentary_revision_id`, `artifact_type` (`powerpoint`, `email_html`, `email_text`, `metrics`), `storage_key`, `filename`, `content_type`, `size_bytes`, `checksum`, `generated_at` | Many artifacts may belong to one run. Store content in controlled local storage; DB holds metadata and an application-controlled relative storage key, never an arbitrary user path. Each artifact identifies the commentary revision used, when applicable. |
| `workload_snapshots` | `id`, `period_start`, `period_end`, `generated_at`, `schema_version`, `members` (JSONB rows of `assignee_id`, `display_name`, `assigned_open_count`, `completed_count`, nullable `completed_story_points`), source provenance, data-availability indicators, `retention_expires_at` | Stored separately from stakeholder report records and artifacts; manager-only access. No issue keys, summaries, links, or raw source records. Proposed retention is 90 days, independently enforced and subject to owner approval before production. |
| `outlook_draft_attempts` (deferred) | `id`, `report_run_id`, `requested_at`, `completed_at`, `status`, safe `failure_code`, optional non-secret bridge reference | Not created or used in the initial four phases. If the integration is later approved, record outcome, not email body, credentials, or unnecessary recipient data; success means a draft was created, not sent. |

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
  points when available. It excludes ticket-level details. The proposed
  workload retention is 90 days, separate from the proposed 12-month report
  run/artifact retention and 30-day encrypted-backup retention; all values
  require owner approval before production.
- Artifact files reside in dated, controlled output storage. The database row
  references an artifact without granting arbitrary filesystem access.
- Execution status and review status are distinct. Completed metrics,
  configuration snapshots, commentary revisions, and artifacts remain
  attributable to the run and inputs that produced them. Regeneration creates a
  separate run.
- Retention and deletion periods are applied by data class; the proposed values
  require owner approval before production use. Deletion must also cover
  workload snapshots in backups after the approved backup lifecycle.

## Success Criteria

### Measurable Outcomes

- **SC-001**: For a reporting week with available source data, the generated
  incident, SLA, and sprint figures match manually verified Jira results.
- **SC-002**: A complete weekly report run for one reporting week finishes in
  under five minutes, excluding time spent waiting for external service
  availability.
- **SC-003 (Deferred beyond the initial four phases)**: If Outlook draft
  creation is approved in a later scope, the manager can review a generated
  report and create a draft containing the correct email body and deck
  attachment.
- **SC-004**: No stakeholder email is sent by the application without a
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
  protections, login rate limiting, and documented error behavior without live
  Jira or Confluence credentials.
- **SC-011**: Persistence tests verify report-run relationships, regeneration
  lineage, separate review and execution states, configuration validation and
  revision activation, complete per-run snapshots, commentary revision
  history, workload expiration, artifact metadata association, and exclusion of
  credentials and raw Jira issue histories.
- **SC-012**: Problem and Service Request metrics appear in their specified
  report locations and are not incorrectly classified as incident SLA results.
- **SC-013**: Workload snapshots are persisted separately, are accessible only
  through the manager-only web/API view, expire under their separate proposed
  90-day retention policy, and are absent from stakeholder artifacts.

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
  proposed report/artifact retention is 12 months, workload retention is 90
  days, and encrypted backup retention is 30 days. The owner must approve or
  replace these values before production.
- React, Node.js, Express, PostgreSQL, Docker, and Outlook integration versions
  and architecture are governed by `spec/project_spec.md` and
  `spec/constitution.md`, not selected by this feature specification.
- Jira project key, board ID, Confluence page ID, exact production-Bug marker,
  priority/status mappings, and story-point field will be supplied through
  configuration after confirmation.
- The initial production-Bug marker may be a configured field or label; the
  exact field and whether it applies to Incident issue types need confirmation.
- Business hours default to Monday-Friday, 09:00-18:00 IST; confirm this
  schedule and whether holidays are excluded.
- Waiting for customer is assumed to pause the SLA clock and Blocked is assumed
  not to pause it; both rules require stakeholder confirmation.
- Existing Python modules are legacy/reference during migration and are not the
  target implementation for new web application features.

## Needs Clarification

- Which exact Jira field or label identifies a production Bug, and does it also
  identify production Incidents?
- Do SLA business-hour calculations exclude public holidays, and what calendar
  should be used?
- Does Waiting for customer pause both response and resolution SLA clocks, and
  how should multiple waiting intervals be handled?
- Should Blocked status always keep the SLA clock running?
- Which Jira field contains story points, and is the Scrum board company-managed
  or team-managed?
- Which Jira field (component, label, or another field) defines incident
  categories and L2 escalations?
- Confirm or replace the proposed retention periods (12 months for report runs
  and artifacts, 90 days for workload snapshots, and 30 days for encrypted
  backups) before production use.
- For the deferred Outlook integration, which Outlook profile and recipient
  list should be used when creating drafts?
- Are the default RAG thresholds and 80% SLA at-risk threshold approved?
