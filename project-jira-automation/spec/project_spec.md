# Technical Specification: Jira/Confluence L3 Support Reporting Web Application

Status: Draft v1.1 (updated 2026-11-30 for the web application stack)
Owner: Project Manager, L3 Support (team of 20)
Project name: Jira/Confluence L3 Support Reporting Web Application
Primary user: L3 Support Project Manager (team of 20)
Report audience: Executive leadership and client representatives

## Prototype Scope Reduction (2026-11-30)

For the prototype, Outlook draft creation, email summary building, Task Scheduler
scheduling, Confluence RAID/RAG, and the private workload view are **OUT OF SCOPE**.
See [specification.md](./specification.md) and [tasks.md](./tasks.md). The PowerPoint
deck and metrics JSON are the prototype's stakeholder outputs.

## 1. Purpose and scope

Provide the L3 Support Project Manager with a local web application that generates a weekly status report from Jira Cloud and a hand-maintained Confluence RAID page. The report covers L3 incident statistics, SLA performance, sprint delivery progress, blockers, RAID items, dependencies, decisions and next steps. It is delivered as a PowerPoint deck plus an email summary for manager review each Friday. Live Outlook draft creation is deferred beyond the initial four phases.

The manager is the primary application user and retains control of all external delivery. Executives and client representatives are report recipients, not application users.

### Goals
- Replace manual weekly report preparation with a repeatable, data-driven process.
- Provide consistent, defensible numbers (clear metric definitions, SLA calculated from Jira timestamps).
- Keep the manager in control: nothing reaches stakeholders without review.

### Non-goals (version 1)
- ServiceNow integration (candidate for a later connector).
- Separate executive and client versions (one identical report for both).
- Per-person figures in the stakeholder report.
- Fully automatic sending.
- Running anywhere other than the manager's Windows laptop.
- A live dashboard (see [SPRINT_DASHBOARD_GUIDE.md](../../SPRINT_DASHBOARD_GUIDE.md) for that).

## 2. Requirements summary (interview decisions)

| Area | Decision |
|---|---|
| Data source | Jira Cloud only, including Jira Service Management. RAID/decisions come from a hand-maintained Confluence page (see 4.6) |
| Jira structure | Everything in one project, distinguished by issue type |
| Issue types | Incident, Problem, Service Request, Bug, Task, Story, Enhancement Requests |
| Bug rule | A Bug is a production incident only when the configured production marker matches; otherwise it is planned work. The exact field and accepted value are required setup. |
| SLA tracking | No formal SLA in Jira. Generator calculates SLA from timestamps using the baseline targets in 5.2 |
| Priorities | Highest = P1, High = P2, Medium = P3, Low/Lowest = P4; unknown values remain unmapped and are not defaulted to P3 |
| Workflow | To Do, In Progress, Waiting for customer, Resolved, Closed, plus Blocked |
| Planned work | Scrum sprints with story points |
| Audience | Executive leadership and client representatives, one identical report |
| Output | PowerPoint deck plus an email summary (deck attached) |
| Detail level | Aggregates, plus ticket keys and summaries only for SLA breaches and blockers |
| Per-person data | Team level only in the report; separate private per-person view for the manager |
| Trend | 2 weeks (current week vs previous week) |
| Commentary | Auto-generated from data; manager may edit it in the web application before generating final artifacts |
| Schedule and review | Report generated Friday 18:00 IST for manager review; Outlook draft creation is deferred beyond the initial four phases |
| Hosting | Manager's Windows laptop, Windows Task Scheduler |
| Email delivery | The application generates an email summary artifact; it does not create Outlook drafts or send email in the initial four phases |
| Target web stack | React 18.3.1, Vite 8.4.0, TypeScript 7.0.2, Node.js 26.13.1, npm 11.20.0, Express 5.3.0, PostgreSQL 15.20 |
| Containers | Docker Compose; PostgreSQL uses the `postgres:15.20` image |
| Existing implementation | The Python package is legacy/reference during migration; new web features use the target web stack |

## 3. Users and workflow

1. Friday 18:00 IST: Windows Task Scheduler invokes the Node.js worker, which generates a deck, email summary and metrics artifacts for a dated report run.
2. The manager reviews the report in the React web application, adds or edits commentary, and re-runs generation if needed.
3. The manager downloads or otherwise uses the reviewed artifacts outside the application. Outlook draft creation and the Outlook bridge are deferred and are not part of this release.
4. The application does not send stakeholder email.

## 4. Data model and Jira mapping

### 4.1 Issue classification

| Group | Issue types | Treatment |
|---|---|---|
| Incidents | Incident; Bug marked as production | Incident statistics and SLA |
| Problems | Problem | Reported and closed counts, open problem list size (no incident SLA) |
| Service requests | Service Request | Counts only (reported, fixed); no incident SLA |
| Planned work | Task, Story, Enhancement Requests; Bug not marked production | Sprint progress |

Required setup: the exact production-marker field and accepted value, plus whether it also applies to Incident issue types (see section 11).

### 4.2 Priority mapping
Highest maps to P1, High to P2, Medium to P3, and Low/Lowest to P4. Unknown or missing priority values remain unmapped; do not apply a fabricated P3 fallback. A priority-dependent result is unavailable and the run is incomplete when that mapping is required.

### 4.3 Status mapping

| Status | Meaning for metrics |
|---|---|
| To Do | Initial status (not yet addressed) |
| In Progress | Addressed |
| Waiting for customer | Addressed; pauses resolution SLA only, using the union of configured intervals; response time is not paused |
| Blocked | Addressed; listed as a blocker; SLA clock keeps running |
| Resolved, Closed | Fixed (done category) |

### 4.4 Required Jira fields
Issue key, summary, issue type, priority, status and status category, created, resolution date, assignee, labels, the production marker field, story points, sprint, and changelog (status transitions).

### 4.5 Sprint data
From the Jira Agile API for the configured Scrum board: the active sprint (name, goal, start, end), its issues with story points and status category, membership-change history, and closed sprints for velocity. Sprint membership additions after sprint start define added scope; issue creation time alone does not. Missing required membership or point history makes affected metrics unavailable.

### 4.6 RAID, dependencies and decisions (OUT OF SCOPE for prototype)
Source is a Confluence page maintained by hand. It must contain one table with these columns:

| ID | Type | Description | Severity | Owner | Status | Mitigation / next step | Due |
|---|---|---|---|---|---|---|---|

Type is one of Risk, Assumption, Issue, Dependency, Decision. Severity is High, Medium or Low. The generator reads the page through the Confluence API (page ID in config), parses the table and validates columns, reporting clear errors for missing or unknown values.

## 5. Metric definitions

Reporting window: inclusive Monday 00:00 to Friday 18:00 IST for the week containing `asOf`, clipped at `asOf` when earlier. If omitted, `asOf` is the run time. Both interval endpoints are included. Reject malformed, offset-free, or future `asOf` values. The previous week uses the same inclusive interval shifted back 7 calendar days.

### 5.1 Incident metrics

| Metric | Definition |
|---|---|
| Reported | Incidents created in the window |
| Addressed | Incidents with the first configured transition out of To Do in the window, or resolved in the window |
| Fixed | Incidents resolved in the window |
| Backlog | Incidents open at window end; also shown at window start |
| Reopened | Unique incidents with at least one transition from Resolved/Closed back to an active status in the window; retain all qualifying transition provenance |
| MTTA | Mean wall-clock time from creation to the first configured transition out of To Do, for incidents created in the window |
| MTTR | Mean wall-clock time from creation to resolution, for incidents resolved in the window |
| Aging | Open incidents bucketed by age: 0-2, 3-7, 8-14, 15+ days |
| By priority | Reported, addressed, fixed, open and MTTR for P1 to P4 |
| Top categories | Top recurring categories (component or label; field to confirm) |
| Trend | Each metric shown for this week and last week with the change |

### 5.2 SLA targets (baseline, editable in config)

| Priority | Respond | Resolve | Clock |
|---|---|---|---|
| P1 | 15 min | 4 hours | 24x7 |
| P2 | 30 min | 8 hours | 24x7 |
| P3 | 4 hours | 5 business days | Business hours |
| P4 | 1 business day | 10 business days | Business hours |

Business hours default to Monday-Friday 09:00-18:00 IST. Weekends are excluded; public holidays are not excluded unless a configured holiday calendar is approved. These calendar rules and the target values require owner confirmation before production. A business day is the length of the configured business day.

### 5.3 SLA calculation
- Evaluate SLA outcomes at the reporting-window end (or the clipped `asOf` end). Response cases are incidents created in the window. The response proxy is the first configured transition out of To Do. A response at or before target is met; a response after target is breached. An unresponded case past target at the evaluation time is breached; one still within target is pending and excluded from the denominator.
- Resolution cases are incidents resolved in the window, plus open incidents already beyond target at the evaluation time. Open cases still within target are pending and excluded.
- Response time is not paused. Resolution elapsed time excludes the union of configured Waiting-for-customer intervals; overlapping intervals are subtracted once. Blocked time continues to count. Priority changes do not reset cumulative elapsed time: each interval uses the clock applicable to the priority during that interval, and the new priority's target applies from its change onward. Record each priority/target change and evaluate without rounding elapsed time.
- Compliance is `total met / (total met + total breached)`, shown per priority and overall; overall compliance uses pooled case counts, not an average of priority percentages. Pending cases are excluded; a zero denominator is unavailable, not 0%.
- At risk: an open incident is at risk when unrounded resolution elapsed time is at least 80% of the applicable target at the evaluation time. A result at exactly 80% is at risk.
- Breaches are listed with key, priority, type, summary, actual versus target and state.

### 5.4 Sprint metrics
Planned points are the estimates on sprint members at sprint start. Added scope is the estimate captured when each distinct issue is first added after sprint start; later re-additions do not count twice, and later removals reduce current scope but do not erase gross added scope. Re-estimation changes current committed/completed/remaining point totals but does not count as a new scope addition. Completed points are current sprint members in the configured Done category at the evaluation time; remaining points are current committed points minus completed points. Missing or incomplete membership/estimate history makes affected totals unavailable, never zero.

Expected % is elapsed sprint time divided by total sprint time, clamped to 0–100%; an unset/invalid start or end, or zero-length sprint, makes it unavailable. Pace is completion % minus expected % in percentage points, calculated before display rounding. Velocity is the mean completed points from the three most recent usable closed sprints; a sprint is usable only with complete membership, status, and required point data at close. Fewer than three usable sprints makes velocity unavailable, never zero.

### 5.5 Status (RAG) rules (defaults, editable)

| Area | Green | Amber | Red |
|---|---|---|---|
| SLA compliance | 95% or more | 90% to under 95% | under 90% |
| Critical incidents | No P1 breach or open P1 | P1 open | P1 SLA breach |
| Sprint delivery (completion minus expected, percentage points) | `>= -10` | `>= -20 and < -10` | `< -20` |
| RAID exposure (open High risks and issues) | `0` | `1–2` | `>=3` |

SLA compliance Green is `>=95%`, Amber is `>=90% and <95%`, and Red is `<90%`. A P1 breach is Red; otherwise any open P1 is Amber; otherwise Critical Incidents is Green. RAID exposure counts open High-severity Risk and Issue rows only; configured Confluence status mappings determine whether a row is open. Overall RAG is the worst area when all required areas are available. If a required area is unknown, show known area results, set overall RAG to `unknown`, and do not mark the run successful/complete. These thresholds and calendar/target defaults require owner confirmation before production.

Boundary examples: SLA `95.00%` is Green, `94.99%` and `90.00%` are Amber, and `89.99%` is Red. Sprint deviation `+5` and `-10` percentage points are Green, `-10.01` and `-19.99` are Amber, and `-20.00` is Amber while `-20.01` is Red. RAID counts `0`, `1`, `2`, and `3` are Green, Amber, Amber, and Red respectively. Missing required data is `unknown`, not a zero exposure or Green result.

### 5.6 Problem and Service Request counts
Problems are counted separately from incidents: reported means created in the reporting window, closed means transitioned to a configured terminal/Done status in the window, and open-list size is the number open at the window end. Service Requests are also separate: reported means created in the window and fixed means transitioned to a configured terminal/Done status in the window. Use the same inclusive window boundaries. These counts appear as separate rows in the deck's issue overview for both current and previous windows; they do not receive incident SLA calculations or affect incident/SLA RAG. Required issue-type and terminal-status mappings are setup inputs; missing mappings make affected counts unavailable.

## 6. Report content

### 6.1 Deck (16:9, native tables and charts)
1. Title (account, week, overall status)
2. Executive summary (KPI cards, status by area, key messages)
3. Sprint delivery progress
4. Issue overview: incident metrics (reported, addressed, fixed, backlog, priority, MTTA/MTTR), plus separate Problem reported/closed/open-list counts and Service Request reported/fixed counts for current and previous windows
5. SLA compliance (per-priority table, breaches, at-risk count)
6. Week-over-week comparison (this week vs last week)
7. Backlog aging and recurring categories
8. RAID: risks, assumptions and issues
9. Dependencies
10. Decisions required
11. Blockers (Blocked status items, with keys and summaries)
12. Next steps

### 6.2 Email summary (OUT OF SCOPE for prototype)
HTML body with overall status, KPI row, key messages, SLA table, top risks, decisions needed and next steps; the deck is attached. A plain-text alternative is included.

### 6.3 Commentary
Key messages and next steps are generated from the data (for example, "17 incidents fixed of 21 reported; backlog down 3 to 9"). The manager may add or edit highlights and next steps in the web application before generating final artifacts. Commentary is saved with its report run and merged into the generated outputs.

### 6.4 Privacy rules
- Aggregates everywhere; keys and summaries only for SLA breaches and blockers.
- No per-person figures in the deck or email.
- The manager-only workload view is available through the web/API and persisted in a separate PostgreSQL workload snapshot. It contains approved aggregates only and is never attached to or emailed with stakeholder reports.

## 7. Architecture

### 7.1 Components
- React 18 frontend, built with Vite: review report runs, edit commentary, inspect aggregate metrics and preview/download report artifacts.
- Express API: validates requests, exposes versioned JSON endpoints and coordinates application services; it is the only web tier permitted to access Jira, Confluence or PostgreSQL.
- PostgreSQL 15: persists application configuration, report-run metadata, review state and other explicitly approved application data. Raw Jira issue data is not retained beyond the documented need.
- Jira client: search with `POST /rest/api/3/search/jql` (token pagination, `expand=changelog`); Agile endpoints for the board, sprints and sprint issues.
- Confluence client: read the RAID page body and parse its table.
- Collector: fetches and normalises data into internal models (incident, sprint issue, RAID item).
- Metrics engine: window calculation in IST, business-hours maths, SLA, aging, trend, sprint metrics and RAG.
- Narrative builder: generates key messages and next steps, merging manager-approved commentary saved for that report run.
- Deck builder: generates the PowerPoint deck using a Node-compatible library selected during implementation.
- Email builder: generates HTML and plain-text summaries.
- Worker: consumes durable report-generation jobs; Task Scheduler invokes the host-local enqueue workflow. Workload aggregation is exposed through the manager-only web/API using shared backend services.
- Outlook bridge: deferred beyond the initial four phases; no bridge is implemented or invoked in this release.
- Shared package: contains API contracts and validation types shared by the frontend and backend.

### 7.2 Suggested layout
```
project-jira-automation/
  apps/
    frontend/
      src/
        api/
        components/
        features/{report,incidents,sla,sprint,raid,workload}/
    backend/
      src/
        integrations/{jira,confluence}/
        metrics/
        reports/{powerpoint,email}/
        routes/
        storage/
      migrations/                versioned PostgreSQL schema migrations
    worker/src/                  scheduled and on-demand report jobs
    outlook-bridge/src/          deferred future scope; not created in this release
  packages/shared/src/           shared request/response types and schemas
  config/
    report-config.yaml           field names, mappings, SLA/RAG targets
    manual-notes.example.yaml    example only; real notes are not committed
  data/output/<date>/            deck, email, metrics.json (git-ignored)
  spec/
    constitution.md              project engineering principles
    project_spec.md              requirements and architecture
  tests/web/{integration,e2e}/   web application tests
  docker-compose.yml             frontend, backend, worker and PostgreSQL services
  .env                           local secrets (git-ignored)
```

### 7.3 Technology

| Component | Version / baseline |
|---|---|
| React and React DOM | 18.3.1 |
| Vite | 8.4.0 |
| `@vitejs/plugin-react` | 6.3.0 |
| TypeScript | 7.0.2; strict type checking enabled |
| Node.js | 26.13.1 |
| npm | 11.20.0; commit the lockfile and use `npm ci` for reproducible installs |
| Express | 5.3.0 |
| PostgreSQL | 15.20, run from the `postgres:15.20` Docker image |
| Container runtime/orchestration baseline | Docker Desktop 4.100.1, Engine 29.9.3, Docker Compose 5.7.1 |
| Outlook integration | Deferred beyond the initial four phases; no live draft capability in this release |

Pin application dependencies in package manifests and lockfiles. Patch and security
updates must be reviewed and tested before adoption; do not silently change major
versions.

### 7.4 Configuration and secrets
- PostgreSQL is the source of truth for non-secret application/report settings and immutable configuration revisions: Jira site/account identifiers, project and board IDs, issue/field mappings, SLA/business-hours rules, Confluence page/table mappings, RAG thresholds, workload fields, and retention settings.
- A host-local backend bootstrap/admin process validates and writes configuration revisions. YAML files are sanitized examples only and are not runtime overrides; configuration notes are editable only through the local process.
- `.env` is local and git-ignored. It may supply runtime-only secrets such as the Jira/Confluence API token, PostgreSQL credentials, the single-manager app credential, and session-signing secret. Outlook bridge credentials are added only if that later scope is approved. `.env.example` contains placeholders only.
- The manager credential is used for one `manager` app principal; it is not Windows SSO. Restrict `.env` with Windows ACLs. The app binds to loopback, uses same-origin requests, and applies CSRF protection to authenticated state changes.
- PostgreSQL credentials are available only to backend/worker services; never expose them or Atlassian credentials to the browser. Secrets are never committed, returned by an API, or logged.

### 7.5 Coding standards and file organization
- Use TypeScript for frontend, backend, worker and shared application code; any future, separately approved Outlook bridge must follow the same strict type checking and avoid `any` unless an exception is documented.
- Use PascalCase for React component files and component/type/class names (`ReportSummary.tsx`, `ReportSummary`). Use camelCase for functions, variables and methods; custom React hooks use the `use` prefix.
- Use kebab-case for non-component module filenames and feature directories. Tests use `*.test.ts` or `*.test.tsx` and sit beside the module or in the matching `tests/web/` area.
- Organize frontend code by feature under `apps/frontend/src/features/`; place reusable UI in `components/` and HTTP client code in `api/`.
- Keep Express routing and HTTP concerns in `apps/backend/src/routes/`; Jira and Confluence access belongs in `integrations/`; calculations belong in `metrics/`; report rendering belongs in `reports/`; database access and repositories belong in `storage/`; versioned SQL migrations belong in `apps/backend/migrations/`.
- Keep the worker as an orchestration/entry-point layer. Reuse backend application services instead of duplicating metrics or integration logic.
- Share only transport contracts, validation schemas and genuinely common types through `packages/shared/`; do not import backend implementation into the frontend.
- Format consistently, lint changed files, validate API inputs at boundaries, and propagate errors with actionable context. Do not silently swallow exceptions or log credentials or sensitive Jira content.

## 8. Scheduling and delivery (OUT OF SCOPE for prototype; manual runs only)
- Docker Compose runs the React frontend, Express API, worker and PostgreSQL 15.20. PostgreSQL uses a persistent volume, health checks, and versioned migrations.
- Windows Task Scheduler invokes a host-local PowerShell launcher each Friday at 18:00 using the `India Standard Time` zone. The launcher checks Docker readiness, starts or reuses PostgreSQL/backend/worker services, waits up to 120 seconds for readiness, and uses a local backend enqueue command rather than an unauthenticated scheduling endpoint.
- Enable "run as soon as possible after a missed start," ignore overlapping launcher instances, and retry a failed launcher at most three times, five minutes apart. If several weekly runs were missed, enqueue only the latest missed reporting period.
- The laptop must be on or allowed to wake; otherwise the latest missed period is enqueued when the launcher next runs. A unique scheduled-period key prevents duplicate scheduled runs; an intentional rerun creates a linked report run.
- The manager reviews and approves generated artifacts in the web application. The application does not expose a draft-creation action or endpoint, and the Outlook bridge is not included in this release.
- A future Outlook bridge requires renewed scope approval and a separate specification and release gate; it must run on the Windows host, not in Linux containers.
- Regeneration creates a linked report run and preserves prior runs and artifacts.

## 9. Non-functional requirements
- Reliability: Jira and Confluence calls use 5-second connect and 30-second response timeouts; retry transient network failures, HTTP 429 and 5xx for at most three attempts with jittered backoff and capped `Retry-After`. Worker retries are bounded, use the same run identity, and fail with clear, actionable messages; never emit a partial report silently.
- Accuracy: every figure traceable to a defined JQL query and stored in `metrics.json` for audit.
- Performance: a full run for one week of data completes in under 5 minutes.
- Security: token stored in `.env` with least privilege (read-only account); output folder git-ignored; no secrets in logs.
- Maintainability: configuration-driven mappings, so changes to statuses or SLAs need no code change.
- Data lifecycle: the owner-approved initial retention is 12 months for report data/artifacts, 90 days for workload snapshots, and 30 days for encrypted backups. Nightly coordinated database/artifact backups target RPO <=24 hours and RTO <=4 hours; restore and retention behavior are defined in `specification.md`.

## 10. Testing and acceptance

### Testing
- Unit tests for window maths, business-hours elapsed time, SLA met/breach/pending, aging, trend and RAG.
- Parser tests using synthetic or sanitized Jira and Confluence fixtures; never commit production payloads.
- Mock-data mode and the canonical synthetic acceptance fixtures to build a full deck and email without API access.
- Deck smoke test (slide count, no empty tables) and manual visual check in PowerPoint.

### Acceptance criteria
- Docker Compose starts the frontend, backend, worker and PostgreSQL services with health checks and persistent database storage.
- The React frontend can review generated reports and manager-only workload data through validated Express API endpoints.
- For one explicitly authorized historical week, incident counts, SLA results and sprint figures match signed-off manual Jira checks.
- The worker produces the scheduled report run and artifacts on Friday 18:00 IST without manual intervention when the laptop and required services are available.
- Outlook draft creation is explicitly out of scope: no bridge, active UI action, or API endpoint is shipped. The application never sends stakeholder email.
- Internal-only data and per-person figures never appear in the deck or email.

## 11. Open questions and assumptions to confirm

1. Jira project key, board ID and Confluence RAID page ID.
2. The exact field/value that marks a production Bug, and whether it also applies to Incident issues.
3. Confirm the proposed SLA behavior: Waiting for customer pauses resolution only; Blocked and response clocks continue running.
4. Confirm the proposed Monday-Friday, 09:00-18:00 IST calendar and whether a holiday calendar must be configured.
5. How "Escalated from L2" and incident categories are recorded in Jira (field, label or component); both are optional in v1.
6. Confirm the proposed RAG thresholds and 80% at-risk threshold.
7. Story points field name and whether the project is company-managed or team-managed.
8. For any separately approved future Outlook scope, whether desktop Outlook is installed and which profile and recipient lists to use.
9. A read-only Atlassian service account or the manager's own API token.
10. Confirm the required Jira terminal/Done status mappings for Problem and Service Request counts.
11. With a 2-week trend, charts are comparisons rather than long trends; revisit if longer history is wanted.

## 12. Delivery plan

| Phase | Outcome |
|---|---|
| 1. Backend setup | Database, migrations, backend/API and worker skeleton, configuration, and shared contracts |
| 2. Frontend setup | React UI skeleton, routing, and API integration shell |
| 3. Feature implementation | Implement one feature at a time: integrations, metrics, report artifacts, review, RAID, workload, and scheduling |
| 4. Integration and testing | Run required automated suites, verify sanitized fixtures and authorized historical results, benchmark, and pass the release gate |

Live Outlook draft creation and sending are excluded from all four phases and
require renewed scope approval and a separate follow-on milestone.
