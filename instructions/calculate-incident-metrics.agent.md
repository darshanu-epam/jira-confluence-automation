---
description: Use tools/calculate-incident-metrics.py to calculate reported, addressed, fixed, backlog and reopened counts for production defects and problems in the active sprint.
---

# Calculate Incident Metrics

Calculate incident metrics with `tools/calculate-incident-metrics.py` instead of counting issues by hand. The tool reads the active sprint from the Jira Agile API (including each issue's status changes) and prints one table with counts and percentages.

## When to Use

- Use when asked for incident statistics, defect or problem counts, how many were reported, addressed, fixed, left in the backlog or reopened in the current sprint.
- Use as the data source for the Incident Overview section of `./instructions/create-status-report.agent.md` and for the incident metric tasks in `backlog.md` (`C-12`).
- Scope is fixed: Bugs marked as production (by label) and issues of type Problem, in the active sprint only. Issues of type Incident, Task, Story and unmarked Bugs are not counted.
- Do not use for SLA results. Use `./instructions/calculate-sla.agent.md` for that.
- Do not use for past sprints, several sprints, or MTTA and MTTR. Say so and explain the limit.
- For sprint contents (issue lists, story points), use `./instructions/retrieve-sprint-stats.agent.md`.

## Invocation

Run from the repository root with the project virtual environment, which has the required `requests` package:

```
.\.venv\Scripts\python tools\calculate-incident-metrics.py --board-id <id> [--production-label <label>] [--as-of <date-time>]
.\.venv\Scripts\python tools\calculate-incident-metrics.py --mock [--as-of <date-time>]
```

| Argument | Meaning | Default | Example |
|---|---|---|---|
| `--board-id` | Jira Scrum board ID | `JIRA_BOARD_ID` environment variable | `--board-id 12` |
| `--production-label` | Label that marks a Bug as a production defect | `production` | `--production-label prod` |
| `--as-of` | Calculation time in ISO format, IST when no offset is given | Now | `--as-of 2026-11-26T18:00+05:30` |
| `--mock` | Use recorded sample data (`project-jira-automation/data/mock_sprint_incidents.json`), no Jira call | Off | `--mock` |

Credentials, never passed as arguments:

| Variable | Meaning |
|---|---|
| `JIRA_BASE_URL` | Jira Cloud URL |
| `JIRA_EMAIL` | Account email |
| `JIRA_API_TOKEN` | API token |

- Set them in the environment or in `project-jira-automation\.env` (git-ignored). Never print, log or commit them.
- Use `--mock` when credentials or a board ID are not available, and say so in the answer.
- If the board ID or the production label is unknown, ask the user. Do not guess. The production marker is open question `Q-02` in `backlog.md`.
- Use `--as-of` when the user asks for a specific cut-off time. Without it, the window ends at the sprint end or now, whichever is earlier.

## Metric Definitions

| Metric | Definition |
|---|---|
| In scope | All production defects and problems in the active sprint |
| Reported | Created inside the window |
| Addressed | Moved out of To Do inside the window, or resolved inside the window |
| Fixed | Moved to Resolved or Closed inside the window |
| Backlog at window start | Created before the window and not Resolved or Closed at window start |
| Backlog at window end | Created by window end and not Resolved or Closed at window end |
| Reopened | Moved from Resolved or Closed back to an active status inside the window |

- Window: sprint start to sprint end, or to `--as-of` when that is earlier.
- Each percentage is the share of the in-scope issues of that column (Production Defect, Problem, Total). `In scope` is therefore always 100%.
- A percentage shows `-` when the column has no in-scope issues.

## Output

One Markdown section:

| Part | Content |
|---|---|
| Heading | `Incident Metrics: Sprint <number> (active) \| <mock or live> data` |
| Window | Start and end in IST |
| Table | Metric rows by Production Defect, Problem and Total columns, each cell `count (pct%)` |
| Notes | The basis of the percentages and the metric definitions |

## Handling Errors

| Exit code | Meaning | Action |
|---|---|---|
| 0 | Success | Present the results |
| 1 | Missing credentials, Jira error, or no active sprint on the board | Show the message from the tool. For `Missing required setting(s)`, ask the user to set the named variables. For an authentication error, ask the user to check `JIRA_EMAIL` and `JIRA_API_TOKEN`. For `No active sprint`, report that there is no active sprint and offer `retrieve-sprint-stats.agent.md` to see closed sprints |
| 2 | Missing or invalid argument (for example a bad `--as-of`) | Fix the argument or ask the user, then run again |

- Do not invent figures when the tool fails. Report the error and the next step.
- Transient Jira errors (HTTP 429 and 5xx) are retried by the tool. A final failure after retries is reported as exit code 1.

## Presenting Results

1. Start with a one-sentence summary: the sprint number, the window, and the totals for reported, fixed and backlog at window end.
2. Show the table exactly as printed by the tool. Do not drop rows or change numbers.
3. Add a short reading of the numbers, calculated only from the table:

| Question | How to answer |
|---|---|
| Is the backlog growing? | Compare `Backlog at window end` with `Backlog at window start` in the Total column |
| Are fixes keeping up? | Compare `Fixed` with `Reported` in the Total column |
| Is quality slipping? | State `Reopened` as a count and a percentage of in-scope |

- State whether the data is mock or live.
- Note any caveat that applies: no issues in a column, the production label used, or a window cut short by `--as-of`.
- Do not forecast, rank people or give advice beyond the figures shown.
- Privacy: the table is aggregate and contains no per-person data and no ticket keys. Keep it that way. For a stakeholder report, follow `./instructions/create-status-report.agent.md` for the section layout.

## Constraints

- Never edit the tool to fit a request. If the request is outside its scope, say so.
- The tool is read-only. It never changes Jira.
- A production defect is recognised by a label only. An Environment field is not read.
- Jira may cut off very long status histories, which could affect Addressed and Reopened for issues with many status changes. Mention this if numbers look inconsistent.
- Mock data is sample data only. Never present it as real results.

## Checklist

- [ ] Tool was run, not counted or estimated by hand
- [ ] Board ID and production label confirmed, or mock mode stated
- [ ] Table shown exactly as printed, with counts and percentages
- [ ] Reading of the numbers calculated from the table only
- [ ] Mock or live data stated
- [ ] No credentials, ticket keys or per-person data in the output
