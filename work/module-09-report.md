# Module 09 Completion Report

## Tracked Files
```
.gitignore
EM_WEEKLY_STATUS_TEMPLATE.md
JIRA_SPRINT_STATUS_TEMPLATE.md
PROJECT_IDEAS.md
SPRINT_DASHBOARD_GUIDE.md
STATUS_REPORT_TEMPLATE.md
backlog.md
calculator/main.py
calculator/operations.py
hello.txt
project_spec.md
```

## Backlog Commit History
```
446a695 Add implementation backlog for weekly status report generator
```

## backlog.md Contents
~~~markdown
# Implementation Backlog: Weekly L3 Support Status Report Generator

Source: [project_spec.md](./project_spec.md) (Draft v1.0). Code lives in `project-jira-automation/`.

**Task format:** `- [ ] ID — Task` followed by `P# · size · deps`.
- Priority: **P1** = needed for the MVP, **P2** = needed for first real run, **P3** = later / deferred.
- Size: **S** ≤ half a day, **M** ≈ 1 day, **L** 2+ days.
- Tests are written alongside each feature; the Testing phase covers integration and acceptance.

**MVP milestone:** mock-data end-to-end. `generate --mock` produces `metrics.json`, a PowerPoint deck and an email (HTML + text) with no live API access. Every P1 task below is on that path.

**Deferred to P3 (per planning decision):** Confluence RAID reader and RAID/Dependencies/Decisions slides, private per-person workload command, Windows Task Scheduler setup.

---

## Phase 1: Setup

### Project scaffolding
- [x] S-01 — Create project folder structure (`status_report/`, `tests/`, `data/`, `scripts/`) · P1 · S · none
- [x] S-02 — Create `.venv`, install `requests` and `pytest`, add `requirements.txt` · P1 · S · S-01
- [ ] S-03 — Add remaining dependencies to `requirements.txt`: `python-pptx`, `PyYAML`, `tzdata`, `pywin32` (Windows only, via environment marker) · P1 · S · S-02
- [ ] S-04 — Git-ignore `data/output/`, `.env`, `.pytest_cache`; add `.env.example` with `JIRA_BASE_URL`, `JIRA_EMAIL`, `JIRA_API_TOKEN`, email recipients (no real values) · P1 · S · S-01
- [x] S-05 — Environment/secrets loader (`config.py`); token never printed or logged · P1 · S · S-01
- [ ] S-06 — Create `config/report_config.yaml` and a typed loader/validator: project key, board ID, issue-type groups, production-Bug marker, priority map, status map, SLA targets, business hours, RAG thresholds, at-risk threshold, output paths · P1 · M · S-03
- [ ] S-07 — Create optional `config/manual_notes.yaml` schema (highlights, next steps) and loader · P2 · S · S-06
- [ ] S-08 — Set up logging (file + console) with secret redaction · P2 · S · S-05

### Open questions (spec §11): resolve or confirm assumed defaults
Each is blocked on confirmation from the manager; the backlog proceeds with the assumed default, which must live in config so it is changeable without code changes.
- [ ] Q-01 — Confirm Jira project key, board ID, Confluence RAID page ID · P2 · S · none · *default: placeholders in config; mock mode unaffected*
- [ ] Q-02 — Confirm the field/label that marks a production Bug, and whether Incident issues can use it · P1 · S · none · *default: label `production` or Environment = Production*
- [ ] Q-03 — Confirm whether Waiting for customer / Blocked pause the SLA clock · P1 · S · none · *default: Waiting pauses, Blocked does not*
- [ ] Q-04 — Confirm business hours and time zone · P1 · S · none · *default: Mon–Fri 09:00–18:00 IST*
- [ ] Q-05 — Confirm how "Escalated from L2" and incident categories are recorded (field, label, component) · P3 · S · none · *default: optional, skipped in v1 unless confirmed*
- [ ] Q-06 — Confirm RAG thresholds and the 80% at-risk threshold · P2 · S · none · *default: spec §5.5*
- [ ] Q-07 — Confirm story points field name and company-managed vs team-managed project · P2 · S · none · *default: configurable field name*
- [ ] Q-08 — Confirm desktop Outlook availability, profile and recipient lists · P2 · S · none
- [ ] Q-09 — Decide read-only service account vs manager's own API token · P2 · S · none
- [ ] Q-10 — Confirm Problem / Service Request treatment (counts only in v1) · P2 · S · none · *default: counts only*
- [ ] Q-11 — Decide whether longer than 2-week trend is wanted · P3 · S · none · *default: 2 weeks*
- [ ] Q-12 — Set up the Jira board / obtain Jira instance URL and credentials (carried over from `reports/TODO.md`) · P2 · S · none

---

## Phase 2: Core Features

### 2.1 Data layer and models
- [x] C-01 — Jira client: `POST /rest/api/3/search/jql`, token pagination, changelog expand, retry/backoff on 429/5xx, actionable auth errors · P1 · M · S-05
- [x] C-02 — Issue model and normaliser (priority map, status transitions, labels, resolved date) · P1 · M · C-01
- [x] C-03 — Mock-issue loader and base `mock_issues.json` · P1 · S · C-02
- [ ] C-04 — Make normaliser configuration-driven: priority map and status map from config; unmapped priority defaults to P3 and logs a warning · P1 · S · S-06, C-02
- [ ] C-05 — Add production-marker, story points, sprint and `environment` fields to the model; classify issues into Incidents / Problems / Service Requests / Planned work (spec §4.1) · P1 · M · S-06, C-02, Q-02
- [ ] C-06 — Expand mock data to cover a full two-week scenario: all priorities, SLA met / breached / pending / at-risk, reopened incident, Waiting for customer, Blocked, Problem, Service Request, non-production Bug, issues spanning the window boundary · P1 · M · C-05
- [ ] C-07 — Mock sprint data (active sprint, issues with points, last 3 closed sprints) · P1 · S · C-06

### 2.2 Metrics engine
- [ ] C-10 — Reporting window calculation in IST: Monday 00:00 → Friday 18:00, end clipped to run time, previous week shifted by 7 days, `--as-of` support · P1 · M · S-06
- [ ] C-11 — Business-hours and 24x7 elapsed-time calculator, with pausable intervals (Waiting for customer), per config · P1 · L · C-10, Q-03, Q-04
- [ ] C-12 — Incident metrics: reported, addressed, fixed, backlog (start and end of window), reopened · P1 · M · C-05, C-10
- [ ] C-13 — MTTA and MTTR · P1 · S · C-12, C-11
- [ ] C-14 — By-priority breakdown (reported, addressed, fixed, open, MTTR for P1–P4) · P1 · S · C-12, C-13
- [ ] C-15 — Aging buckets for open incidents (0–2, 3–7, 8–14, 15+ days) · P1 · S · C-12
- [ ] C-16 — Response SLA: met / breached / still-in-target (excluded) per spec §5.3 · P1 · M · C-11, C-12
- [ ] C-17 — Resolution SLA: resolved in window plus open past target; compliance % per priority and overall · P1 · M · C-16
- [ ] C-18 — At-risk incidents (≥ 80% of resolution target used) and breach list (key, priority, type, summary, actual vs target, state) · P1 · S · C-17
- [ ] C-19 — Problem and Service Request counts (reported, closed/fixed, open problems) · P2 · S · C-05, C-10
- [ ] C-20 — Week-over-week trend: each metric for this week and last week with change · P1 · M · C-12–C-17
- [ ] C-21 — Sprint metrics: planned, added mid-sprint, completed, remaining, completion %, expected %, pace (Ahead / On track / Behind, ±10 pts), blocked items · P1 · M · C-07, C-10
- [ ] C-22 — Velocity versus average of last 3 closed sprints · P3 · S · C-21
- [ ] C-23 — Top recurring categories (component or label) · P3 · S · C-12, Q-05
- [ ] C-24 — RAG engine: SLA compliance, critical incidents, sprint delivery, RAID exposure (RAID defaults to Green/“n/a” until RAID is built); overall = worst of areas; thresholds from config · P1 · M · C-17, C-21, S-06
- [ ] C-25 — Write `metrics.json` for audit, including the JQL used for each figure · P1 · M · C-12–C-24

### 2.3 Narrative and report outputs
- [ ] C-30 — Narrative builder: key messages and next steps generated from metrics (e.g. "17 incidents fixed of 21 reported; backlog down 3 to 9") · P1 · M · C-20, C-24
- [ ] C-31 — Merge manual notes file into highlights and next steps · P2 · S · C-30, S-07
- [ ] C-32 — Deck foundation: 16:9 layout, theme, helper functions for native tables, charts and KPI cards · P1 · M · S-03
- [ ] C-33 — Slide 1: Title (account, week, overall status) · P1 · S · C-32, C-24
- [ ] C-34 — Slide 2: Executive summary (KPI cards, status by area, key messages) · P1 · M · C-32, C-30
- [ ] C-35 — Slide 3: Sprint delivery progress · P1 · M · C-32, C-21
- [ ] C-36 — Slide 4: Incident overview (reported / addressed / fixed / backlog, priority table, MTTA/MTTR) · P1 · M · C-32, C-14
- [ ] C-37 — Slide 5: SLA compliance (per-priority table, breaches with keys and summaries, at-risk count) · P1 · M · C-32, C-18
- [ ] C-38 — Slide 6: Week-over-week comparison (comparison chart and table) · P1 · M · C-32, C-20
- [ ] C-39 — Slide 7: Backlog aging and recurring categories (categories portion P3) · P2 · M · C-32, C-15
- [ ] C-40 — Slide 11: Blockers (Blocked items with keys and summaries) · P1 · S · C-32, C-21
- [ ] C-41 — Slide 12: Next steps · P1 · S · C-32, C-30
- [ ] C-42 — Email builder: HTML body (status, KPI row, key messages, SLA table, next steps) plus plain-text alternative · P1 · M · C-30, C-37
- [ ] C-43 — Privacy guard: aggregates only; keys and summaries limited to SLA breaches and blockers; no assignee/per-person data anywhere in deck or email; automated check · P1 · M · C-33–C-42
- [ ] C-44 — Dated output folder `data/output/<date>/` (re-runs overwrite same-day draft only, never a previous week) · P1 · S · C-25
- [ ] C-45 — CLI `generate --mock [--as-of DATE]` wiring window → metrics → narrative → deck + email + metrics.json (`scripts/generate_report.py`) · P1 · M · C-25, C-34, C-42, C-44 · **MVP complete**

### 2.4 Deferred core features
- [ ] C-50 — RAID model and table parser/validator (columns, Type, Severity values; clear errors for missing/unknown values) using a recorded sample page · P3 · M · S-06
- [ ] C-51 — Slide 8: RAID risks, assumptions and issues · P3 · M · C-32, C-50
- [ ] C-52 — Slide 9: Dependencies · P3 · S · C-32, C-50
- [ ] C-53 — Slide 10: Decisions required, plus top risks / decisions in the email · P3 · S · C-32, C-42, C-50
- [ ] C-54 — RAID exposure feeds RAG (0 / 1–2 / 3+ open High risks or issues) · P3 · S · C-24, C-50
- [ ] C-55 — Private `workload` command: per-person workload and throughput summary saved locally, never attached or emailed · P3 · M · C-05, C-10

---

## Phase 3: Integration

### 3.1 Live Jira
- [ ] I-01 — Collector for live data: JQL builders for incidents (current + previous window + open backlog), problems, service requests; fields list from config · P2 · M · C-04, C-05, Q-01
- [ ] I-02 — Agile API: board lookup, active sprint, sprint issues with points and status category, last 3 closed sprints · P2 · L · C-01, Q-07
- [ ] I-03 — Collector writes recorded raw payloads (redacted) for use as test fixtures · P2 · S · I-01, I-02
- [ ] I-04 — Live mode in CLI (`generate` without `--mock`); fail clearly and never emit a partial report silently if any fetch fails · P2 · M · I-01, I-02, C-45
- [ ] I-05 — Performance check: full run for a week of data under 5 minutes · P2 · S · I-04

### 3.2 Delivery
- [ ] I-10 — Outlook sender via COM: create a draft with HTML body, plain-text fallback and the deck attached; never sends · P2 · M · C-42, Q-08
- [ ] I-11 — CLI `send` command: picks the latest (or `--date`) output folder, validates files exist, creates the draft · P2 · S · I-10, C-45
- [ ] I-12 — Recipients from `.env`/config; missing recipients produce a clear error · P2 · S · I-10

### 3.3 Deferred integration
- [ ] I-20 — Confluence client: fetch RAID page body by page ID using the same Atlassian token · P3 · M · C-01, C-50, Q-01
- [ ] I-21 — Wire RAID into `generate` (live and mock) · P3 · S · I-20, C-51–C-54
- [ ] I-22 — Windows Task Scheduler setup script: weekly Friday 18:00, "run as soon as possible after a missed start", wake-to-run option, documented IST machine time zone requirement · P3 · M · I-04

---

## Phase 4: Testing

### Unit tests (written with each feature; listed here as completion criteria)
- [x] T-01 — Jira client pagination, retry, auth error; mock loader; config errors · P1 · M · C-01–C-03
- [ ] T-02 — Window maths: normal week, run before Friday 18:00 (clipped end), `--as-of`, month/year boundaries, previous-week shift · P1 · M · C-10
- [ ] T-03 — Business-hours elapsed time: within a day, across weekend, across multiple days, paused intervals, 24x7 clock · P1 · M · C-11
- [ ] T-04 — SLA: met, breached, still-pending, unacknowledged past target, at-risk boundary (79% / 80%), all four priorities · P1 · M · C-16–C-18
- [ ] T-05 — Aging bucket boundaries (2/3, 7/8, 14/15 days) and trend/change calculation · P1 · S · C-15, C-20
- [ ] T-06 — RAG thresholds at each boundary, overall = worst, config overrides · P1 · S · C-24
- [ ] T-07 — Sprint metrics and pace tolerance boundaries · P1 · S · C-21
- [ ] T-08 — Narrative generation and manual-notes merge · P2 · S · C-30, C-31
- [ ] T-09 — Classification: production Bug vs planned Bug, unmapped priority warning · P1 · S · C-04, C-05
- [ ] T-10 — Parser tests with recorded Jira payloads (search, changelog, Agile) · P2 · M · I-03
- [ ] T-11 — RAID parser: valid table, missing column, unknown Type/Severity · P3 · S · C-50

### Integration and acceptance
- [ ] T-20 — Deck smoke test: expected slide count, no empty tables, no placeholder text · P1 · S · C-45
- [ ] T-21 — Privacy test: scan deck, email and `metrics.json` outputs for assignee names and for ticket keys outside breaches/blockers · P1 · S · C-43
- [ ] T-22 — End-to-end mock run in CI-style test: `generate --mock --as-of` produces all expected files · P1 · S · C-45
- [ ] T-23 — Golden-file test: fixed mock data yields stable `metrics.json` (hand-verified once) · P1 · M · C-25, C-06
- [ ] T-24 — Failure-mode tests: Jira down, bad token, partial fetch → clear error and no partial output · P2 · S · I-04
- [ ] T-25 — Manual visual check of the deck in PowerPoint (layout, overflow, chart legibility) · P1 · S · C-45
- [ ] T-26 — Outlook draft check: correct body, attachment, not sent (manual, on the target laptop) · P2 · S · I-11
- [ ] T-27 — Live validation: for one real week, incident counts, SLA results and sprint figures match manual Jira checks; fix gaps · P2 · L · I-04
- [ ] T-28 — Task Scheduler run produces a draft unattended at Friday 18:00 IST · P3 · M · I-22

---

## Phase 5: Documentation

- [ ] D-01 — Update `project-jira-automation/README.md`: purpose, layout, setup, running `generate`/`send`, `--mock`, `--as-of` · P1 · S · C-45
- [ ] D-02 — Document configuration: every key in `report_config.yaml`, `manual_notes.yaml`, `.env` (without secrets) · P2 · S · S-06, S-07
- [ ] D-03 — Metric definitions and SLA rules reference (derived from spec §5) with the confirmed answers to the open questions · P2 · S · Q-01–Q-11
- [ ] D-04 — Weekly runbook: Friday workflow (review, edit notes, re-run, `send`, check Outlook draft) · P2 · S · I-11
- [ ] D-05 — Troubleshooting guide: auth failures, rate limits, missing fields, Outlook COM errors, time-zone mismatch · P2 · S · I-04, I-10
- [ ] D-06 — Security notes: read-only token, `.env` handling, git-ignored output, privacy rules · P2 · S · C-43
- [ ] D-07 — Update `project_spec.md` status and §11 with resolved decisions; link this backlog · P2 · S · Q-01–Q-11
- [ ] D-08 — Task Scheduler setup guide · P3 · S · I-22
- [ ] D-09 — RAID Confluence page format guide for the page maintainer · P3 · S · C-50

---

## Suggested order of work

1. **MVP (all P1):** S-03, S-04, S-06 → Q-02/03/04 confirmations → C-04–C-07 → C-10, C-11 → C-12–C-18, C-20, C-21, C-24, C-25 → C-30, C-32–C-38, C-40–C-45 → T-20–T-23, T-25, D-01.
2. **First real run (P2):** I-01–I-05, I-10–I-12, C-19, C-31, C-39, T-10, T-24, T-26, T-27, remaining docs.
3. **Later (P3):** RAID (C-50–C-54, I-20, I-21), `workload` command (C-55), Task Scheduler (I-22), velocity (C-22), categories (C-23).

## Progress snapshot

Already done: S-01, S-02, S-05, C-01, C-02, C-03, T-01 (initial data-fetching module in `project-jira-automation/status_report/`).
~~~
