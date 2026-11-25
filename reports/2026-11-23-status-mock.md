# Weekly Status Report: hello-genai | Week of 2026-11-23

## Overall Status

| Area | Status | Basis |
|---|---|---|
| Overall | Green | All listed areas Green (mock data) |
| SLA compliance | Green | 100.0% (Green: 95% or more) |
| Critical incidents | Green | No P1 breach, no open P1 |

## Accomplishments

| Item | Outcome | Evidence |
|---|---|---|
| Jira data fetching module | Pagination, retry, normalisation, mock loader | `status_report/`, 7 tests |
| SLA calculation | Response and resolution SLA, at-risk, breaches | `status_report/sla.py`, 14 tests |
| Backlog and instruction system | Phased task list; 3 instructions, 3 wrappers | `backlog.md`, `instructions/` |

## Incident Overview (mock data, 2026-11-23 00:00 to 2026-11-25 20:55 IST)

| Metric | This Week | Last Week | Change |
|---|---|---|---|
| Reported | 2 | 0 | +2 |
| Addressed | 2 | 0 | +2 |
| Fixed | 1 | 0 | +1 |
| Backlog (open at end) | 1 | 0 | +1 |
| MTTA (hours) | 0.8 | - | - |
| MTTR (hours) | 2.4 | - | - |

## SLA Summary (mock data, 2026-11-23 00:00 to 2026-11-25 20:55 IST)

| Priority | Response Met | Response Breached | Response % | Resolution Met | Resolution Breached | Resolution % | At Risk |
|---|---|---|---|---|---|---|---|
| P1 | 1 | 0 | 100.0% | 1 | 0 | 100.0% | - |
| P2 | 0 | 0 | - | 0 | 0 | - | - |
| P3 | 1 | 0 | 100.0% | 0 | 0 | - | - |
| P4 | 0 | 0 | - | 0 | 0 | - | - |
| Overall | 2 | 0 | 100.0% | 1 | 0 | 100.0% | 0 |

## Blockers

| Blocker | Impact | Evidence | Owner | Needed By |
|---|---|---|---|---|
| No Jira credentials | Live fetching (`I-01`) and validation (`T-27`) cannot start | `load_jira_config()` raises `ConfigError` for JIRA_BASE_URL, JIRA_EMAIL, JIRA_API_TOKEN | - | - |

## Next Week

| Action | Owner | Reference |
|---|---|---|
| Build reporting window and incident metrics | - | `C-10`, `C-12`–`C-15` |
| Confirm production-Bug marker, SLA clock pauses, business hours | - | `Q-02`–`Q-04` |
| Obtain Jira URL and API token | - | `Q-12` |
