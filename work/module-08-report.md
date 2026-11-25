# Module 08 Completion Report

## Tracked Files
```
.gitignore
EM_WEEKLY_STATUS_TEMPLATE.md
JIRA_SPRINT_STATUS_TEMPLATE.md
PROJECT_IDEAS.md
SPRINT_DASHBOARD_GUIDE.md
STATUS_REPORT_TEMPLATE.md
calculator/main.py
calculator/operations.py
hello.txt
project_spec.md
```

## Spec Commit History
```
c5360e3 Add sprint dashboard guide and weekly status report spec
```

## project_spec.md Contents
# Technical Specification: Weekly L3 Support Status Report Generator

Status: Draft v1.0 (from requirements interview, 2026-11-25)
Owner: Project Manager, L3 Support (team of 20)

## 1. Purpose and scope

Generate a weekly status report for executive leadership and client representatives, using data from Jira. The report covers L3 incident statistics, SLA performance, sprint delivery progress, blockers, RAID items, dependencies, decisions and next steps. It is delivered as a PowerPoint deck plus an email summary, produced as a draft every Friday for manager review before sending.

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
- A live dashboard (see `SPRINT_DASHBOARD_GUIDE.md` for that).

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
| Commentary | Auto-generated from data, plus an optional notes file edited before sending |
| Schedule and review | Draft generated Friday 18:00 IST; manager reviews; send via one command |
| Hosting | Manager's Windows laptop, Windows Task Scheduler |
| Email delivery | Outlook draft created through desktop Outlook |
| Language | Python |

## 3. Users and workflow

1. Friday 18:00 IST: Task Scheduler runs `generate`, producing a draft deck, email body and metrics file in a dated output folder.
2. Manager reviews the deck and email, adds commentary in the notes file if needed, and re-runs `generate` to refresh.
3. Manager runs `send`; the tool creates an Outlook draft with the email body and the deck attached.
4. Manager checks the draft in Outlook and presses Send.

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
Key messages and next steps are generated from the data (for example, "17 incidents fixed of 21 reported; backlog down 3 to 9"). An optional notes file (`config/manual_notes.yaml`) adds manual highlights and next steps, merged in before output.

### 6.4 Privacy rules
- Aggregates everywhere; keys and summaries only for SLA breaches and blockers.
- No per-person figures in the deck or email.
- A separate private command produces a per-person workload and throughput summary, saved locally and never attached or emailed.

## 7. Architecture

### 7.1 Components
- Jira client: search with `POST /rest/api/3/search/jql` (token pagination, `expand=changelog`); Agile endpoints for the board, sprints and sprint issues.
- Confluence client: read the RAID page body and parse its table.
- Collector: fetches and normalises data into internal models (incident, sprint issue, RAID item).
- Metrics engine: window calculation in IST, business-hours maths, SLA, aging, trend, sprint metrics and RAG.
- Narrative builder: generates key messages and next steps, merges the notes file.
- Deck builder: python-pptx.
- Email builder: HTML and text.
- Outlook sender: creates a draft with the deck attached via COM.
- CLI: `generate`, `send`, `workload` (private), with `--mock` and `--as-of` options.

### 7.2 Suggested layout
```
project-jira-automation/
  config/report_config.yaml      projects, field names, SLA targets, RAG thresholds
  config/manual_notes.yaml       optional weekly notes
  scripts/generate_report.py     CLI entry point
  status_report/                 package (clients, metrics, deck, email, outlook)
  tests/
  data/output/<date>/            deck, email, metrics.json (git-ignored)
  .env                           secrets (git-ignored)
```

### 7.3 Technology
Python; requests; python-pptx; PyYAML; python-dotenv; tzdata; pywin32 (Outlook COM); pytest.

### 7.4 Configuration and secrets
- `.env`: `JIRA_BASE_URL`, `JIRA_EMAIL`, `JIRA_API_TOKEN` (the same Atlassian token covers Confluence); email recipients.
- YAML config: project key, board ID, issue type groups, production Bug marker, priority and status maps, SLA targets and business hours, Confluence page ID, RAG thresholds, output paths.
- Secrets are never committed or logged.

## 8. Scheduling and delivery
- Windows Task Scheduler task runs weekly on Friday 18:00 (machine time zone must be IST or the trigger adjusted), with "run as soon as possible after a missed start" enabled.
- The laptop must be on or allowed to wake; otherwise the run catches up when it is next available.
- `send` creates the Outlook draft and does not send; the manager presses Send.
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
- For one real week, incident counts, SLA results and sprint figures match manual Jira checks.
- The draft is produced on Friday 18:00 IST without manual intervention.
- `send` creates an Outlook draft with correct body and attachment.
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
| 1. Foundations | Config, Jira client, models, mock data |
| 2. Metrics | Incident, SLA, aging, sprint, RAG; unit tests |
| 3. Report | Deck, email, notes file |
| 4. RAID | Confluence reader and RAID slides |
| 5. Delivery | CLI, Outlook draft, Task Scheduler setup |
| 6. Validation | One live week checked against Jira; fix gaps; first real run |
