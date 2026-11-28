# Implementation Backlog: Weekly L3 Support Status Report Generator

Source: [project_spec.md](./project_spec.md) (Draft v1.0). Code lives in `project-jira-automation/`.

**Task format:** `- [ ] ID — Task` followed by `P# · size · deps`.
- Priority: **P1** = needed for the MVP, **P2** = needed for first real run, **P3** = later / deferred.
- Size: **S** ≤ half a day, **M** ≈ 1 day, **L** 2+ days.
- Tests are written alongside each feature; the Testing phase covers integration and acceptance.

**MVP milestone:** mock-data end-to-end. `generate --mock` produces `metrics.json`, a PowerPoint deck and an email (HTML + text) with no live API access. Every P1 task below is on that path.

**Deferred to P3 (per planning decision):** Confluence RAID reader and RAID/Dependencies/Decisions slides, private per-person workload command, Windows Task Scheduler setup.

**Tooling tag on each task:** `MCP` — can be done (fully or in part) by calling an existing Atlassian MCP server (e.g. `mcp-atlassian`) instead of writing new code; use it to query/confirm live Jira/Confluence data during development. `custom skill` — requires project-specific code, business logic, or unattended-runtime behaviour that an MCP server cannot provide (the Task Scheduler pipeline runs headless with no MCP/agent in the loop).

**Batch-operation approaches:** Approach 1 = quick work across a few files/items (3–5 max); Approach 2 = one-time high-quality check without scripting; Approach 3 = repeatable scripted processing across many files/items where consistency matters.

---

## Phase 1: Setup

### Project scaffolding
- [x] S-01 — Create project folder structure (`status_report/`, `tests/`, `data/`, `scripts/`) · P1 · S · none · custom skill
- [x] S-02 — Create `.venv`, install `requests` and `pytest`, add `requirements.txt` · P1 · S · S-01 · custom skill
- [ ] S-03 — Add remaining dependencies to `requirements.txt`: `python-pptx`, `PyYAML`, `tzdata`, `pywin32` (Windows only, via environment marker) · P1 · S · S-02 · custom skill · GitHub issues: #1, #3, #5, #7, #9, #11, #13, #15, #17, #19, #21, #23, #25, #27, #28, #30, #32, #34
- [ ] S-04 — Git-ignore `data/output/`, `.env`, `.pytest_cache`; add `.env.example` with `JIRA_BASE_URL`, `JIRA_EMAIL`, `JIRA_API_TOKEN`, email recipients (no real values) · P1 · S · S-01 · custom skill · GitHub issues: #2, #4, #6, #8, #10, #12, #14, #16, #18, #20, #22, #24, #26, #29, #31, #33, #35, #36 · Approach 1 — only a few setup files
- [x] S-05 — Environment/secrets loader (`config.py`); token never printed or logged · P1 · S · S-01 · custom skill
- [ ] S-06 — Create `config/report_config.yaml` and a typed loader/validator: project key, board ID, issue-type groups, production-Bug marker, priority map, status map, SLA targets, business hours, RAG thresholds, at-risk threshold, output paths · P1 · M · S-03 · custom skill · GitHub issues: #37, #38, #39, #41, #43, #45, #47, #49 · Note: This issue is to be delegated to Module 19.
- [ ] S-07 — Create optional `config/manual_notes.yaml` schema (highlights, next steps) and loader · P2 · S · S-06 · custom skill · GitHub issues: #40, #42, #44, #46, #48, #50
- [ ] S-08 — Set up logging (file + console) with secret redaction · P2 · S · S-05 · custom skill

### Open questions (spec §11): resolve or confirm assumed defaults
Each is blocked on confirmation from the manager; the backlog proceeds with the assumed default, which must live in config so it is changeable without code changes.
- [ ] Q-01 — Confirm Jira project key, board ID, Confluence RAID page ID · P2 · S · none · *default: placeholders in config; mock mode unaffected* · MCP (browse live Jira/Confluence via `mcp-atlassian` to find and confirm IDs)
- [ ] Q-02 — Confirm the field/label that marks a production Bug, and whether Incident issues can use it · P1 · S · none · *default: label `production` or Environment = Production* · custom skill
- [ ] Q-03 — Confirm whether Waiting for customer / Blocked pause the SLA clock · P1 · S · none · *default: Waiting pauses, Blocked does not* · custom skill
- [ ] Q-04 — Confirm business hours and time zone · P1 · S · none · *default: Mon–Fri 09:00–18:00 IST* · custom skill
- [ ] Q-05 — Confirm how "Escalated from L2" and incident categories are recorded (field, label, component) · P3 · S · none · *default: optional, skipped in v1 unless confirmed* · custom skill
- [ ] Q-06 — Confirm RAG thresholds and the 80% at-risk threshold · P2 · S · none · *default: spec §5.5* · custom skill
- [ ] Q-07 — Confirm story points field name and company-managed vs team-managed project · P2 · S · none · *default: configurable field name* · custom skill
- [ ] Q-08 — Confirm desktop Outlook availability, profile and recipient lists · P2 · S · none · custom skill
- [ ] Q-09 — Decide read-only service account vs manager's own API token · P2 · S · none · MCP (validate candidate token's permissions interactively via `mcp-atlassian` before adding to `.env`)
- [ ] Q-10 — Confirm Problem / Service Request treatment (counts only in v1) · P2 · S · none · *default: counts only* · custom skill
- [ ] Q-11 — Decide whether longer than 2-week trend is wanted · P3 · S · none · *default: 2 weeks* · custom skill
- [ ] Q-12 — Set up the Jira board / obtain Jira instance URL and credentials (carried over from `reports/TODO.md`) · P2 · S · none · MCP (browse projects/boards live via `mcp-atlassian` to locate the right board ID)

---

## Phase 2: Core Features

### 2.1 Data layer and models
- [x] C-01 — Jira client: `POST /rest/api/3/search/jql`, token pagination, changelog expand, retry/backoff on 429/5xx, actionable auth errors · P1 · M · S-05 · custom skill (unattended pipeline; no agent/MCP in the runtime loop) · Approach 3 — repeatable paginated issue collection
- [x] C-02 — Issue model and normaliser (priority map, status transitions, labels, resolved date) · P1 · M · C-01 · custom skill · Approach 3 — normalize every fetched issue consistently
- [x] C-03 — Mock-issue loader and base `mock_issues.json` · P1 · S · C-02 · custom skill · Approach 3 — load a reusable issue dataset
- [ ] C-04 — Make normaliser configuration-driven: priority map and status map from config; unmapped priority defaults to P3 and logs a warning · P1 · S · S-06, C-02 · custom skill · Approach 3 — apply rules consistently across issues
- [ ] C-05 — Add production-marker, story points, sprint and `environment` fields to the model; classify issues into Incidents / Problems / Service Requests / Planned work (spec §4.1) · P1 · M · S-06, C-02, Q-02 · custom skill · Approach 3 — classify many issues consistently
- [ ] C-06 — Expand mock data to cover a full two-week scenario: all priorities, SLA met / breached / pending / at-risk, reopened incident, Waiting for customer, Blocked, Problem, Service Request, non-production Bug, issues spanning the window boundary · P1 · M · C-05 · custom skill · Approach 3 — maintain a repeatable multi-scenario dataset
- [ ] C-07 — Mock sprint data (active sprint, issues with points, last 3 closed sprints) · P1 · S · C-06 · custom skill · Approach 3 — keep multiple sprint fixtures consistent

### 2.2 Metrics engine
- [ ] C-10 — Reporting window calculation in IST: Monday 00:00 → Friday 18:00, end clipped to run time, previous week shifted by 7 days, `--as-of` support · P1 · M · S-06 · custom skill
- [x] C-11 — Business-hours and 24x7 elapsed-time calculator, with pausable intervals (Waiting for customer), per config · P1 · L · C-10, Q-03, Q-04 · custom skill
- [ ] C-12 — Incident metrics: reported, addressed, fixed, backlog (start and end of window), reopened · P1 · M · C-05, C-10 · custom skill · Approach 3 — aggregate many incident records
- [ ] C-13 — MTTA and MTTR · P1 · S · C-12, C-11 · custom skill · Approach 3 — calculate across incident timelines
- [ ] C-14 — By-priority breakdown (reported, addressed, fixed, open, MTTR for P1–P4) · P1 · S · C-12, C-13 · custom skill · Approach 3 — group many incidents by priority
- [ ] C-15 — Aging buckets for open incidents (0–2, 3–7, 8–14, 15+ days) · P1 · S · C-12 · custom skill · Approach 3 — classify the open-incident set
- [x] C-16 — Response SLA: met / breached / still-in-target (excluded) per spec §5.3 · P1 · M · C-11, C-12 · custom skill · Approach 3 — evaluate response times across incidents
- [x] C-17 — Resolution SLA: resolved in window plus open past target; compliance % per priority and overall · P1 · M · C-16 · custom skill · Approach 3 — aggregate resolution results by priority
- [x] C-18 — At-risk incidents (≥ 80% of resolution target used) and breach list (key, priority, type, summary, actual vs target, state) · P1 · S · C-17 · custom skill · Approach 3 — identify and report all matching incidents
- [ ] C-19 — Problem and Service Request counts (reported, closed/fixed, open problems) · P2 · S · C-05, C-10 · custom skill · Approach 3 — count across issue groups
- [ ] C-20 — Week-over-week trend: each metric for this week and last week with change · P1 · M · C-12–C-17 · custom skill · Approach 3 — compare multiple metrics across two windows
- [ ] C-21 — Sprint metrics: planned, added mid-sprint, completed, remaining, completion %, expected %, pace (Ahead / On track / Behind, ±10 pts), blocked items · P1 · M · C-07, C-10 · custom skill · Approach 3 — aggregate sprint issues and changes
- [ ] C-22 — Velocity versus average of last 3 closed sprints · P3 · S · C-21 · custom skill · Approach 3 — compare multiple sprint datasets
- [ ] C-23 — Top recurring categories (component or label) · P3 · S · C-12, Q-05 · custom skill · Approach 3 — rank categories across incidents
- [ ] C-24 — RAG engine: SLA compliance, critical incidents, sprint delivery, RAID exposure (RAID defaults to Green/“n/a” until RAID is built); overall = worst of areas; thresholds from config · P1 · M · C-17, C-21, S-06 · custom skill · Approach 3 — combine several reporting areas
- [ ] C-25 — Write `metrics.json` for audit, including the JQL used for each figure · P1 · M · C-12–C-24 · custom skill · Approach 3 — serialize all metric results and queries

### 2.3 Narrative and report outputs
- [ ] C-30 — Narrative builder: key messages and next steps generated from metrics (e.g. "17 incidents fixed of 21 reported; backlog down 3 to 9") · P1 · M · C-20, C-24 · custom skill · Approach 3 — synthesize the full metric set consistently
- [ ] C-31 — Merge manual notes file into highlights and next steps · P2 · S · C-30, S-07 · custom skill · Approach 1 — combine a small number of inputs
- [ ] C-32 — Deck foundation: 16:9 layout, theme, helper functions for native tables, charts and KPI cards · P1 · M · S-03 · custom skill
- [ ] C-33 — Slide 1: Title (account, week, overall status) · P1 · S · C-32, C-24 · custom skill
- [ ] C-34 — Slide 2: Executive summary (KPI cards, status by area, key messages) · P1 · M · C-32, C-30 · custom skill · Approach 3 — consolidate several KPI areas
- [ ] C-35 — Slide 3: Sprint delivery progress · P1 · M · C-32, C-21 · custom skill · Approach 3 — summarize sprint issue data
- [ ] C-36 — Slide 4: Incident overview (reported / addressed / fixed / backlog, priority table, MTTA/MTTR) · P1 · M · C-32, C-14 · custom skill · Approach 3 — combine incident metrics and breakdowns
- [ ] C-37 — Slide 5: SLA compliance (per-priority table, breaches with keys and summaries, at-risk count) · P1 · M · C-32, C-18 · custom skill · Approach 3 — assemble multiple SLA results
- [ ] C-38 — Slide 6: Week-over-week comparison (comparison chart and table) · P1 · M · C-32, C-20 · custom skill · Approach 3 — compare a metric set across weeks
- [ ] C-39 — Slide 7: Backlog aging and recurring categories (categories portion P3) · P2 · M · C-32, C-15 · custom skill · Approach 3 — group and rank multiple incidents
- [ ] C-40 — Slide 11: Blockers (Blocked items with keys and summaries) · P1 · S · C-32, C-21 · custom skill · Approach 3 — render the full blocked-item list
- [ ] C-41 — Slide 12: Next steps · P1 · S · C-32, C-30 · custom skill
- [ ] C-41 — Slide 12: Next steps · P1 · S · C-32, C-30 · custom skill · Approach 3 — derive actions from multiple metrics
- [ ] C-42 — Email builder: HTML body (status, KPI row, key messages, SLA table, next steps) plus plain-text alternative · P1 · M · C-30, C-37 · custom skill · Approach 3 — assemble several report data sections
- [ ] C-43 — Privacy guard: aggregates only; keys and summaries limited to SLA breaches and blockers; no assignee/per-person data anywhere in deck or email; automated check · P1 · M · C-33–C-42 · custom skill · Approach 3 — scan all generated report files consistently
- [ ] C-44 — Dated output folder `data/output/<date>/` (re-runs overwrite same-day draft only, never a previous week) · P1 · S · C-25 · custom skill · Approach 3 — manage the complete multi-file output set
- [ ] C-45 — CLI `generate --mock [--as-of DATE]` wiring window → metrics → narrative → deck + email + metrics.json (`scripts/generate_report.py`) · P1 · M · C-25, C-34, C-42, C-44 · **MVP complete** · custom skill · Approach 3 — repeatable end-to-end multi-output pipeline

### 2.4 Deferred core features
- [ ] C-50 — RAID model and table parser/validator (columns, Type, Severity values; clear errors for missing/unknown values) using a recorded sample page · P3 · M · S-06 · custom skill (parser logic; MCP can help source the sample page, see D-09) · Approach 3 — validate every row and allowed value consistently
- [ ] C-51 — Slide 8: RAID risks, assumptions and issues · P3 · M · C-32, C-50 · custom skill · Approach 3 — render multiple RAID records
- [ ] C-52 — Slide 9: Dependencies · P3 · S · C-32, C-50 · custom skill · Approach 3 — render the complete dependency list
- [ ] C-53 — Slide 10: Decisions required, plus top risks / decisions in the email · P3 · S · C-32, C-42, C-50 · custom skill · Approach 3 — aggregate RAID decisions across outputs
- [ ] C-54 — RAID exposure feeds RAG (0 / 1–2 / 3+ open High risks or issues) · P3 · S · C-24, C-50 · custom skill · Approach 3 — count and classify all open RAID items
- [ ] C-55 — Private `workload` command: per-person workload and throughput summary saved locally, never attached or emailed · P3 · M · C-05, C-10 · custom skill · Approach 3 — aggregate work items across people

---

## Phase 3: Integration

### 3.1 Live Jira
- [ ] I-01 — Collector for live data: JQL builders for incidents (current + previous window + open backlog), problems, service requests; fields list from config · P2 · M · C-04, C-05, Q-01 · custom skill (unattended pipeline; no agent/MCP in the runtime loop) · Approach 3 — collect multiple issue groups and windows
- [ ] I-02 — Agile API: board lookup, active sprint, sprint issues with points and status category, last 3 closed sprints · P2 · L · C-01, Q-07 · custom skill · Approach 3 — fetch many issues across multiple sprints
- [ ] I-03 — Collector writes recorded raw payloads (redacted) for use as test fixtures · P2 · S · I-01, I-02 · custom skill · Approach 3 — save a consistent set of payload fixtures
- [ ] I-04 — Live mode in CLI (`generate` without `--mock`); fail clearly and never emit a partial report silently if any fetch fails · P2 · M · I-01, I-02, C-45 · custom skill · Approach 3 — repeatable multi-source report pipeline
- [ ] I-05 — Performance check: full run for a week of data under 5 minutes · P2 · S · I-04 · custom skill · Approach 3 — measure a realistic large dataset

### 3.2 Delivery
- [ ] I-10 — Outlook sender via COM: create a draft with HTML body, plain-text fallback and the deck attached; never sends · P2 · M · C-42, Q-08 · custom skill · Approach 3 — repeatedly assemble multiple email artifacts
- [ ] I-11 — CLI `send` command: picks the latest (or `--date`) output folder, validates files exist, creates the draft · P2 · S · I-10, C-45 · custom skill · Approach 3 — validate and attach the complete file set
- [ ] I-12 — Recipients from `.env`/config; missing recipients produce a clear error · P2 · S · I-10 · custom skill · Approach 1 — check a few configuration values

### 3.3 Deferred integration
- [ ] I-20 — Confluence client: fetch RAID page body by page ID using the same Atlassian token · P3 · M · C-01, C-50, Q-01 · custom skill (unattended pipeline requires a direct REST client, not an MCP tool call)
- [ ] I-21 — Wire RAID into `generate` (live and mock) · P3 · S · I-20, C-51–C-54 · custom skill · Approach 3 — integrate multiple RAID records in both modes
- [ ] I-22 — Windows Task Scheduler setup script: weekly Friday 18:00, "run as soon as possible after a missed start", wake-to-run option, documented IST machine time zone requirement · P3 · M · I-04 · custom skill

---

## Phase 4: Testing

### Unit tests (written with each feature; listed here as completion criteria)
- [x] T-01 — Jira client pagination, retry, auth error; mock loader; config errors · P1 · M · C-01–C-03 · custom skill · Approach 3 — automate checks across pages and response cases
- [ ] T-02 — Window maths: normal week, run before Friday 18:00 (clipped end), `--as-of`, month/year boundaries, previous-week shift · P1 · M · C-10 · custom skill · Approach 3 — run a repeatable date-boundary matrix
- [x] T-03 — Business-hours elapsed time: within a day, across weekend, across multiple days, paused intervals, 24x7 clock · P1 · M · C-11 · custom skill · Approach 3 — test multiple elapsed-time scenarios consistently
- [x] T-04 — SLA: met, breached, still-pending, unacknowledged past target, at-risk boundary (79% / 80%), all four priorities · P1 · M · C-16–C-18 · custom skill · Approach 3 — automate the multi-case SLA matrix
- [ ] T-05 — Aging bucket boundaries (2/3, 7/8, 14/15 days) and trend/change calculation · P1 · S · C-15, C-20 · custom skill · Approach 3 — test all bucket edges and trend cases
- [ ] T-06 — RAG thresholds at each boundary, overall = worst, config overrides · P1 · S · C-24 · custom skill · Approach 3 — exercise every threshold and override
- [ ] T-07 — Sprint metrics and pace tolerance boundaries · P1 · S · C-21 · custom skill · Approach 3 — automate multiple sprint metric cases
- [ ] T-08 — Narrative generation and manual-notes merge · P2 · S · C-30, C-31 · custom skill · Approach 1 — review a small number of inputs
- [ ] T-09 — Classification: production Bug vs planned Bug, unmapped priority warning · P1 · S · C-04, C-05 · custom skill · Approach 3 — run consistent classification cases
- [ ] T-10 — Parser tests with recorded Jira payloads (search, changelog, Agile) · P2 · M · I-03 · MCP (pull real sample payloads via `mcp-atlassian`, then redact, to build realistic fixtures) · Approach 3 — validate multiple payload formats repeatably
- [ ] T-11 — RAID parser: valid table, missing column, unknown Type/Severity · P3 · S · C-50 · custom skill · Approach 3 — test multiple tables and validation failures

### Integration and acceptance
- [ ] T-20 — Deck smoke test: expected slide count, no empty tables, no placeholder text · P1 · S · C-45 · custom skill · Approach 3 — scan all slides and tables automatically
- [ ] T-21 — Privacy test: scan deck, email and `metrics.json` outputs for assignee names and for ticket keys outside breaches/blockers · P1 · S · C-43 · custom skill · Approach 3 — scan every generated file consistently
- [ ] T-22 — End-to-end mock run in CI-style test: `generate --mock --as-of` produces all expected files · P1 · S · C-45 · custom skill · Approach 3 — verify the repeatable multi-file pipeline
- [ ] T-23 — Golden-file test: fixed mock data yields stable `metrics.json` (hand-verified once) · P1 · M · C-25, C-06 · custom skill · Approach 2 — one-time high-quality review without scripting
- [ ] T-24 — Failure-mode tests: Jira down, bad token, partial fetch → clear error and no partial output · P2 · S · I-04 · custom skill · Approach 3 — repeat the full failure-case matrix
- [ ] T-25 — Manual visual check of the deck in PowerPoint (layout, overflow, chart legibility) · P1 · S · C-45 · custom skill · Approach 2 — one-time detailed visual review
- [ ] T-26 — Outlook draft check: correct body, attachment, not sent (manual, on the target laptop) · P2 · S · I-11 · custom skill · Approach 1 — quick check of a few draft artifacts
- [ ] T-27 — Live validation: for one real week, incident counts, SLA results and sprint figures match manual Jira checks; fix gaps · P2 · L · I-04 · MCP (cross-check `metrics.json` against live Jira via `mcp-atlassian` queries instead of manual UI checks) · Approach 2 — one-time high-quality live cross-check
- [ ] T-28 — Task Scheduler run produces a draft unattended at Friday 18:00 IST · P3 · M · I-22 · custom skill

---

## Phase 5: Documentation

- [ ] D-01 — Update `project-jira-automation/README.md`: purpose, layout, setup, running `generate`/`send`, `--mock`, `--as-of` · P1 · S · C-45 · custom skill
- [ ] D-02 — Document configuration: every key in `report_config.yaml`, `manual_notes.yaml`, `.env` (without secrets) · P2 · S · S-06, S-07 · custom skill · Approach 1 — review a few configuration files
- [ ] D-03 — Metric definitions and SLA rules reference (derived from spec §5) with the confirmed answers to the open questions · P2 · S · Q-01–Q-11 · custom skill
- [ ] D-04 — Weekly runbook: Friday workflow (review, edit notes, re-run, `send`, check Outlook draft) · P2 · S · I-11 · custom skill
- [ ] D-05 — Troubleshooting guide: auth failures, rate limits, missing fields, Outlook COM errors, time-zone mismatch · P2 · S · I-04, I-10 · custom skill
- [ ] D-06 — Security notes: read-only token, `.env` handling, git-ignored output, privacy rules · P2 · S · C-43 · custom skill
- [ ] D-07 — Update `project_spec.md` status and §11 with resolved decisions; link this backlog · P2 · S · Q-01–Q-11 · custom skill
- [ ] D-08 — Task Scheduler setup guide · P3 · S · I-22 · custom skill
- [ ] D-09 — RAID Confluence page format guide for the page maintainer · P3 · S · C-50 · MCP (fetch a real RAID page via `mcp-atlassian`'s `confluence_get_page` to document the actual table structure)

---

## Suggested order of work

1. **MVP (all P1):** S-03, S-04, S-06 → Q-02/03/04 confirmations → C-04–C-07 → C-10, C-11 → C-12–C-18, C-20, C-21, C-24, C-25 → C-30, C-32–C-38, C-40–C-45 → T-20–T-23, T-25, D-01.
2. **First real run (P2):** I-01–I-05, I-10–I-12, C-19, C-31, C-39, T-10, T-24, T-26, T-27, remaining docs.
3. **Later (P3):** RAID (C-50–C-54, I-20, I-21), `workload` command (C-55), Task Scheduler (I-22), velocity (C-22), categories (C-23).

## Progress snapshot

Already done: S-01, S-02, S-05, C-01, C-02, C-03, C-11, C-16, C-17, C-18, T-01, T-03, T-04 (data fetching in `status_report/`, SLA calculation in `status_report/sla.py`).
