# Technical Specification: Jira/Confluence L3 Support Reporting Web Application

Status: Draft v1.1 (updated 2026-11-30 for the web application stack)
Owner: Project Manager, L3 Support (team of 20)
Project name: Jira/Confluence L3 Support Reporting Web Application
Primary user: L3 Support Project Manager (team of 20)
Report audience: Executive leadership and client representatives

## 1. Purpose and scope

Provide the L3 Support Project Manager with a local web application that generates a weekly status report from Jira Cloud and a hand-maintained Confluence RAID page. The report covers L3 incident statistics, SLA performance, sprint delivery progress, blockers, RAID items, dependencies, decisions and next steps. It is delivered as a PowerPoint deck plus an email summary, produced as a draft every Friday for manager review before creating an Outlook draft.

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
| Bug rule | A Bug is a production incident if a field value marks it (e.g. Environment = Production or a "production" label); otherwise planned work |
| SLA tracking | No formal SLA in Jira. Generator calculates SLA from timestamps using the baseline targets in 5.2 |
| Priorities | Highest = P1, High = P2, Medium = P3, Low/Lowest = P4 |
| Workflow | To Do, In Progress, Waiting for customer, Resolved, Closed, plus Blocked |
| Planned work | Scrum sprints with story points |
| Audience | Executive leadership and client representatives, one identical report |
| Output | PowerPoint deck plus an email summary (deck attached) |
| Detail level | Aggregates, plus ticket keys and summaries only for SLA breaches and blockers |
| Per-person data | Team level only in the report; separate private per-person view for the manager |
| Trend | 2 weeks (current week vs previous week) |
| Commentary | Auto-generated from data; manager may edit it in the web application before creating a draft |
| Schedule and review | Draft generated Friday 18:00 IST; manager reviews it in the web application before creating an Outlook draft |
| Hosting | Manager's Windows laptop, Windows Task Scheduler |
| Email delivery | Outlook draft created through desktop Outlook |
| Target web stack | React 18.3.1, Vite 8.4.0, TypeScript 7.0.2, Node.js 26.13.1, npm 11.20.0, Express 5.3.0, PostgreSQL 15.20 |
| Containers | Docker Compose; PostgreSQL uses the `postgres:15.20` image |
| Existing implementation | The Python package is legacy/reference during migration; new web features use the target web stack |

## 3. Users and workflow

1. Friday 18:00 IST: Windows Task Scheduler invokes the Node.js worker, which generates a draft deck, email body and metrics for a dated report run.
2. The manager reviews the report in the React web application, adds or edits commentary, and re-runs generation if needed.
3. The manager chooses **Create Outlook draft**; the backend asks the Windows-hosted Outlook bridge to create a draft with the email body and deck attached.
4. The manager checks the draft in Outlook and presses Send. The application never sends stakeholder email automatically.

## 4. Data model and Jira mapping

### 4.1 Issue classification

| Group | Issue types | Treatment |
|---|---|---|
| Incidents | Incident; Bug marked as production | Incident statistics and SLA |
| Problems | Problem | Reported and closed counts, open problem list size (no incident SLA) |
| Service requests | Service Request | Counts only (reported, fixed); no incident SLA |
| Planned work | Task, Story, Enhancement Requests; Bug not marked production | Sprint progress |

Open item: the exact field or label that marks a production Bug (see section 11).

### 4.2 Priority mapping
Highest to P1, High to P2, Medium to P3, Low and Lowest to P4. Unmapped priorities default to P3 and are logged as warnings.

### 4.3 Status mapping

| Status | Meaning for metrics |
|---|---|
| To Do | Initial status (not yet addressed) |
| In Progress | Addressed |
| Waiting for customer | Addressed; SLA clock paused (assumption, to confirm) |
| Blocked | Addressed; listed as a blocker; clock keeps running (assumption, to confirm) |
| Resolved, Closed | Fixed (done category) |

### 4.4 Required Jira fields
Issue key, summary, issue type, priority, status and status category, created, resolution date, assignee, labels, the production marker field, story points, sprint, and changelog (status transitions).

### 4.5 Sprint data
From the Jira Agile API for the team's Scrum board: the active sprint (name, goal, start, end), its issues with story points and status category, and the last 3 closed sprints for velocity. Issues created after the sprint start count as scope added (approximation).

### 4.6 RAID, dependencies and decisions
Source is a Confluence page maintained by hand. It must contain one table with these columns:

| ID | Type | Description | Severity | Owner | Status | Mitigation / next step | Due |
|---|---|---|---|---|---|---|---|

Type is one of Risk, Assumption, Issue, Dependency, Decision. Severity is High, Medium or Low. The generator reads the page through the Confluence API (page ID in config), parses the table and validates columns, reporting clear errors for missing or unknown values.

## 5. Metric definitions

Reporting window: Monday 00:00 to Friday 18:00 IST (end clipped to run time if earlier). The previous week uses the same window shifted back 7 days.

### 5.1 Incident metrics

| Metric | Definition |
|---|---|
| Reported | Incidents created in the window |
| Addressed | Incidents with first transition out of To Do in the window, or resolved in the window |
| Fixed | Incidents resolved in the window |
| Backlog | Incidents open at window end; also shown at window start |
| Reopened | Incidents that moved from Resolved/Closed back to an active status |
| MTTA | Mean time from created to first status change |
| MTTR | Mean time from created to resolved, for incidents fixed in the window |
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

Business hours default to Monday to Friday 09:00 to 18:00 IST (to confirm). A business day is the length of that day.

### 5.3 SLA calculation
- Response SLA: incidents created in the window. Met if first response (first status change) occurs within target; breached if it exceeds target, including incidents still unacknowledged past target. Incidents still inside target are not counted.
- Resolution SLA: incidents resolved in the window, plus open incidents already beyond target at window end.
- Elapsed time uses the priority's clock and excludes time spent in Waiting for customer.
- Compliance % is met divided by counted, shown per priority and overall.
- At risk: open incidents that have used at least 80% of their resolution target.
- Breaches are listed with key, priority, type, summary, actual versus target and state.

### 5.4 Sprint metrics
Planned points, points added mid-sprint, completed points, remaining points, completion %, expected % (share of sprint time elapsed), pace (Ahead / On track / Behind with a 10 point tolerance), velocity versus the average of the last 3 sprints, and blocked items.

### 5.5 Status (RAG) rules (defaults, editable)

| Area | Green | Amber | Red |
|---|---|---|---|
| SLA compliance | 95% or more | 90% to under 95% | under 90% |
| Critical incidents | No P1 breach or open P1 | P1 open | P1 SLA breach |
| Sprint delivery | within -10 pts of expected | -10 to -20 | worse than -20 |
| RAID exposure | no open High risks/issues | 1 to 2 | 3 or more |

Overall status is the worst of the areas. Thresholds to be confirmed.

## 6. Report content

### 6.1 Deck (16:9, native tables and charts)
1. Title (account, week, overall status)
2. Executive summary (KPI cards, status by area, key messages)
3. Sprint delivery progress
4. Incident overview (reported, addressed, fixed, backlog, priority table, MTTA/MTTR)
5. SLA compliance (per-priority table, breaches, at-risk count)
6. Week-over-week comparison (this week vs last week)
7. Backlog aging and recurring categories
8. RAID: risks, assumptions and issues
9. Dependencies
10. Decisions required
11. Blockers (Blocked status items, with keys and summaries)
12. Next steps

### 6.2 Email summary
HTML body with overall status, KPI row, key messages, SLA table, top risks, decisions needed and next steps; the deck is attached. A plain-text alternative is included.

### 6.3 Commentary
Key messages and next steps are generated from the data (for example, "17 incidents fixed of 21 reported; backlog down 3 to 9"). The manager may add or edit highlights and next steps in the web application before creating the Outlook draft. Commentary is saved with its report run and merged into the generated outputs.

### 6.4 Privacy rules
- Aggregates everywhere; keys and summaries only for SLA breaches and blockers.
- No per-person figures in the deck or email.
- The manager-only workload view is available through the web/API and persisted in a separate PostgreSQL workload snapshot. It contains approved aggregates only and is never attached to or emailed with stakeholder reports.

## 7. Architecture

### 7.1 Components
- React 18 frontend, built with Vite: review report runs, edit commentary, inspect aggregate metrics and initiate draft creation.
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
- Outlook bridge: a Windows-hosted Node.js process creates an Outlook desktop draft through COM. It is not run in the Linux containers used by Docker Desktop.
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
    outlook-bridge/src/          Windows-hosted Outlook COM adapter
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
| Outlook integration | Windows desktop Outlook via a separate host-side COM bridge |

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
- Use TypeScript for frontend, backend, worker, Outlook bridge and shared application code; enable strict type checking and avoid `any` unless an exception is documented.
- Use PascalCase for React component files and component/type/class names (`ReportSummary.tsx`, `ReportSummary`). Use camelCase for functions, variables and methods; custom React hooks use the `use` prefix.
- Use kebab-case for non-component module filenames and feature directories. Tests use `*.test.ts` or `*.test.tsx` and sit beside the module or in the matching `tests/web/` area.
- Organize frontend code by feature under `apps/frontend/src/features/`; place reusable UI in `components/` and HTTP client code in `api/`.
- Keep Express routing and HTTP concerns in `apps/backend/src/routes/`; Jira and Confluence access belongs in `integrations/`; calculations belong in `metrics/`; report rendering belongs in `reports/`; database access and repositories belong in `storage/`; versioned SQL migrations belong in `apps/backend/migrations/`.
- Keep the worker as an orchestration/entry-point layer. Reuse backend application services instead of duplicating metrics or integration logic.
- Share only transport contracts, validation schemas and genuinely common types through `packages/shared/`; do not import backend implementation into the frontend.
- Format consistently, lint changed files, validate API inputs at boundaries, and propagate errors with actionable context. Do not silently swallow exceptions or log credentials or sensitive Jira content.

## 8. Scheduling and delivery
- Docker Compose runs the React frontend, Express API, worker and PostgreSQL 15.20. PostgreSQL uses a persistent volume, health checks, and versioned migrations.
- Windows Task Scheduler invokes the worker weekly on Friday 18:00 IST (machine time zone must be IST or the trigger adjusted), with "run as soon as possible after a missed start" enabled.
- The laptop must be on or allowed to wake; otherwise the run catches up when it is next available.
- The manager reviews the generated report in the web application. **Create Outlook draft** creates a desktop Outlook draft only; the manager presses Send.
- The Outlook bridge runs on the Windows host, not in the Linux containers. It must authenticate requests and be restricted to the local application.
- Draft folders are dated, so re-runs never overwrite a previous week.

## 9. Non-functional requirements
- Reliability: retry transient API failures (HTTP 429 and 5xx) with backoff; fail with clear, actionable messages; never emit a partial report silently.
- Accuracy: every figure traceable to a defined JQL query and stored in `metrics.json` for audit.
- Performance: a full run for one week of data completes in under 5 minutes.
- Security: token stored in `.env` with least privilege (read-only account); output folder git-ignored; no secrets in logs.
- Maintainability: configuration-driven mappings, so changes to statuses or SLAs need no code change.

## 10. Testing and acceptance

### Testing
- Unit tests for window maths, business-hours elapsed time, SLA met/breach/pending, aging, trend and RAG.
- Parser tests using recorded Jira and Confluence sample payloads.
- Mock-data mode to build a full deck and email without API access.
- Deck smoke test (slide count, no empty tables) and manual visual check in PowerPoint.

### Acceptance criteria
- Docker Compose starts the frontend, backend, worker and PostgreSQL services with health checks and persistent database storage.
- The React frontend can review generated reports and manager-only workload data through validated Express API endpoints.
- For one real week, incident counts, SLA results and sprint figures match manual Jira checks.
- The worker produces the scheduled draft on Friday 18:00 IST without manual intervention when the laptop and required services are available.
- The manager can create an Outlook draft with the correct body and deck attachment; the application never sends it automatically.
- Internal-only data and per-person figures never appear in the deck or email.

## 11. Open questions and assumptions to confirm

1. Jira project key, board ID and Confluence RAID page ID.
2. The exact field or label that marks a production Bug, and whether it is also usable for Incident issues.
3. Whether Waiting for customer and Blocked pause the SLA clock (assumed: Waiting pauses, Blocked does not).
4. Business hours and time zone for the business-hours SLAs (assumed Mon to Fri, 09:00 to 18:00 IST).
5. How "Escalated from L2" and incident categories are recorded in Jira (field, label or component); both are optional in v1.
6. RAG thresholds and the 80% at-risk threshold.
7. Story points field name and whether the project is company-managed or team-managed.
8. Whether desktop Outlook is installed and which profile to use; recipient lists.
9. A read-only Atlassian service account or the manager's own API token.
10. Treatment of Problem and Service Request items in the deck (counts only in v1).
11. With a 2-week trend, charts are comparisons rather than long trends; revisit if longer history is wanted.

## 12. Delivery plan

| Phase | Outcome |
|---|---|
| 1. Foundations | Docker Compose, PostgreSQL schema/migrations, React and Express foundations, configuration, Jira client, shared models and mock data |
| 2. Metrics | Incident, SLA, aging, sprint, RAG; unit tests |
| 3. Report | PowerPoint and email generation, React review UI, manager-edited commentary |
| 4. RAID | Confluence reader and RAID slides |
| 5. Delivery | Node.js worker, Windows Outlook bridge, Task Scheduler setup |
| 6. Validation | One live week checked against Jira; fix gaps; first real run |
