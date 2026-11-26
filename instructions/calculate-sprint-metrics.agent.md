---
description: Use tools/calculate-sprint-metrics.py to calculate scope, completion, expected progress, pace and blocked items for the active sprint.
---

# Calculate Sprint Metrics

Calculate sprint metrics with `tools/calculate-sprint-metrics.py` instead of summing story points by hand. The tool reads the active sprint and its issues from the Jira Agile API and prints tables with counts, percentages and pace.

## When to Use

- Use when asked how the current sprint is going: planned and added scope, completed and remaining points, completion %, whether the team is ahead or behind, and what is blocked.
- Use as the data source for the Sprint Progress section of `./instructions/create-status-report.agent.md` and for the sprint metrics task in `backlog.md` (`C-21`).
- Scope is fixed: the active sprint only, measured in story points.
- Do not use for incident or defect counts. Use `./instructions/calculate-incident-metrics.agent.md` for that.
- Do not use for SLA results. Use `./instructions/calculate-sla.agent.md` for that.
- Do not use for issue-level lists of the last three sprints or past sprints. Use `./instructions/retrieve-sprint-stats.agent.md` for that.
- Do not use for velocity against the last 3 closed sprints. The tool does not calculate it (`C-22`). Say so and explain the limit.

## Invocation

Run from the repository root with the project virtual environment, which has the required `requests` package:

```
.\.venv\Scripts\python tools\calculate-sprint-metrics.py --board-id <id> [--points-field <field>] [--blocked-status <status>] [--as-of <date-time>]
.\.venv\Scripts\python tools\calculate-sprint-metrics.py --mock [--as-of <date-time>]
```

| Argument | Meaning | Default | Example |
|---|---|---|---|
| `--board-id` | Jira Scrum board ID | `JIRA_BOARD_ID` environment variable | `--board-id 12` |
| `--points-field` | Jira field ID holding story points | `JIRA_STORY_POINTS_FIELD`, else `customfield_10016` | `--points-field customfield_10026` |
| `--blocked-status` | Status name that marks an issue as blocked | `Blocked` | `--blocked-status "On Hold"` |
| `--as-of` | Calculation time in ISO format, IST when no offset is given | Now | `--as-of 2026-11-26T18:00+05:30` |
| `--mock` | Use recorded sample data (`project-jira-automation/data/mock_sprint_scope.json`), no Jira call | Off | `--mock` |

Credentials, never passed as arguments:

| Variable | Meaning |
|---|---|
| `JIRA_BASE_URL` | Jira Cloud URL |
| `JIRA_EMAIL` | Account email |
| `JIRA_API_TOKEN` | API token |

- Set them in the environment or in `project-jira-automation\.env` (git-ignored). Never print, log or commit them.
- Use `--mock` when credentials or a board ID are not available, and say so in the answer.
- If the board ID is unknown, ask the user. Do not guess it.
- The story points field differs between Jira projects (`Q-07` in `backlog.md`). If every issue is unestimated and total scope is 0, ask the user for the correct field ID.
- Use `--as-of` when the user asks for a specific cut-off time. Without it, the calculation uses the current time.

## Metric Definitions

| Metric | Definition |
|---|---|
| Planned | Points of issues created at or before the sprint start |
| Added mid-sprint | Points of issues created after the sprint start (approximation) |
| Total scope | Planned plus added |
| Completed | Points of issues in a Done status category |
| Remaining | Total scope minus completed |
| Blocked | Points of open issues in the blocked status. Included in remaining |
| % of Scope | Each row's points divided by total scope points |
| Completion % | Completed points divided by total scope points |
| Expected % | Share of sprint time elapsed, from sprint start to sprint end, clipped to 0–100% |
| Difference | Completion % minus Expected %, in points |
| Pace | Ahead when the difference is above +10, Behind when below -10, otherwise On track. Exactly ±10 is On track |

- Unestimated issues count as 0 points and appear in the issue count. The tool reports how many there are.
- When total scope is 0, percentages show `-` and pace shows `n/a`.

## Output

One Markdown section with three tables:

| Part | Content |
|---|---|
| Heading | `Sprint Metrics: Sprint <number> (active) \| <mock or live> data` |
| Dates | Sprint start and end, and the as-of time, in IST |
| Scope table | Planned, Added mid-sprint, Total scope, Completed, Remaining, Blocked: Story Points, Issues, % of Scope |
| Pace table | Completion %, Expected %, Difference, Pace |
| Blocked items table | Key, Summary, Story Points, Status; a `None` row when nothing is blocked |
| Notes | The blocked status used, the unestimated count, and the added-scope approximation |

## Handling Errors

| Exit code | Meaning | Action |
|---|---|---|
| 0 | Success | Present the results |
| 1 | Missing credentials, Jira error, or no active sprint on the board | Show the message from the tool. For `Missing required setting(s)`, ask the user to set the named variables. For an authentication error, ask the user to check `JIRA_EMAIL` and `JIRA_API_TOKEN`. For `No active sprint`, report that there is no active sprint and offer `retrieve-sprint-stats.agent.md` to see closed sprints |
| 2 | Missing or invalid argument (for example a bad `--as-of`) | Fix the argument or ask the user, then run again |

- Do not invent figures when the tool fails. Report the error and the next step.
- Transient Jira errors (HTTP 429 and 5xx) are retried by the tool. A final failure after retries is reported as exit code 1.

## Presenting Results

1. Start with a one-sentence summary: the sprint number, completion % against expected %, and the pace.
2. Show the three tables exactly as printed by the tool. Do not drop rows or change numbers.
3. Add a short reading of the numbers, calculated only from the tables:

| Question | How to answer |
|---|---|
| Is the scope stable? | State added mid-sprint points and their % of scope |
| Is delivery on pace? | State the difference in points and the pace, with the tolerance |
| What is at risk? | State blocked points and their % of scope, and the number of blocked items |

- State whether the data is mock or live.
- Note any caveat that applies: unestimated issues, the added-scope approximation, a custom blocked status or points field, or a cut-off set by `--as-of`.
- Do not forecast the sprint outcome, rank people or give advice beyond the figures shown.
- Privacy: the tables are aggregate except the blocked items table, which lists keys and summaries. Keep it that way, and never add assignee names. For a stakeholder report, follow `./instructions/create-status-report.agent.md`: keys and summaries only in Blockers.

## Constraints

- Never edit the tool to fit a request. If the request is outside its scope, say so.
- The tool is read-only. It never changes Jira.
- Scope removed from the sprint after it started is not captured.
- Mock data is sample data only. Never present it as real results.

## Checklist

- [ ] Tool was run, not summed or estimated by hand
- [ ] Board ID, points field and blocked status confirmed, or mock mode stated
- [ ] Three tables shown exactly as printed
- [ ] Reading of the numbers calculated from the tables only
- [ ] Mock or live data stated
- [ ] No credentials or assignee names in the output
