---
description: Use tools/retrieve-sprint-stats.py to retrieve the active sprint and the last 2 closed sprints with their issues.
---

# Retrieve Sprint Stats

Retrieve sprint data with `tools/retrieve-sprint-stats.py` instead of querying Jira by hand. The tool reads the Jira Agile API and prints one table per sprint.

## When to Use

- Use when asked for current sprint status, sprint contents, story points per issue, who is working on what in a sprint, or a comparison of the current sprint with the last two closed sprints.
- Use as the data source for the Sprint Progress section of `./instructions/create-status-report.agent.md` and for the sprint tasks in `backlog.md` (`I-02`, `C-21`).
- Do not use for incident or SLA data. Use `./instructions/calculate-sla.agent.md` for that.
- Do not use for more than 3 sprints, for future sprints, or for sprint velocity trends beyond the last two closed sprints. Say so and explain the limit.

## Invocation

Run from the repository root with the project virtual environment, which has the required `requests` package:

```
.\.venv\Scripts\python tools\retrieve-sprint-stats.py --board-id <id> [--points-field <field>]
.\.venv\Scripts\python tools\retrieve-sprint-stats.py --mock
```

| Argument | Meaning | Default | Example |
|---|---|---|---|
| `--board-id` | Jira Scrum board ID | `JIRA_BOARD_ID` environment variable | `--board-id 12` |
| `--points-field` | Jira field ID holding story points | `JIRA_STORY_POINTS_FIELD`, else `customfield_10016` | `--points-field customfield_10026` |
| `--mock` | Use recorded sample data (`project-jira-automation/data/mock_sprints.json`), no Jira call | Off | `--mock` |

Credentials, never passed as arguments:

| Variable | Meaning |
|---|---|
| `JIRA_BASE_URL` | Jira Cloud URL |
| `JIRA_EMAIL` | Account email |
| `JIRA_API_TOKEN` | API token |

- Set them in the environment or in `project-jira-automation\.env` (git-ignored). Never print, log or commit them.
- Use `--mock` when credentials or a board ID are not available, and say so in the answer.
- If the board ID is unknown, ask the user. Do not guess it.
- The story points field differs between Jira projects (`Q-07` in `backlog.md`). If every issue shows `-` for story points, ask the user for the correct field ID.

## Output

One Markdown section per sprint, in this order: active sprint, then the two most recently closed sprints (newest first).

| Part | Content |
|---|---|
| Heading | `Sprint <number> (<active or closed>): <name> \| <start> to <end>` |
| Goal | Sprint goal, when set |
| Table | Key, Summary, Story Points, Status, Proposed End, Assignee |
| Total line | Issue count, total story points, number of unestimated issues |

Column rules:
- `Proposed End` is the issue due date. When an issue has none, it shows the sprint end date marked `(sprint end)`.
- `Story Points` shows `-` for unestimated issues.
- `Assignee` shows `Unassigned` when empty.
- If there is no active sprint, the output begins with `No active sprint.` and shows closed sprints only.

## Handling Errors

| Exit code | Meaning | Action |
|---|---|---|
| 0 | Success | Present the results |
| 1 | Missing credentials, Jira error, or no sprints on the board | Show the message from the tool. For `Missing required setting(s)`, ask the user to set the named variables. For an authentication error, ask the user to check `JIRA_EMAIL` and `JIRA_API_TOKEN` |
| 2 | Missing or invalid argument | Fix the argument or ask the user, then run again |

- Do not invent sprint data when the tool fails. Report the error and the next step.
- Transient Jira errors (HTTP 429 and 5xx) are retried by the tool. A final failure after retries is reported as exit code 1.

## Presenting Results

1. Start with a one-sentence summary: the active sprint number, its dates, total story points and how many are done.
2. Show the three tables exactly as printed by the tool, one per sprint, newest first. Do not drop issues or reorder rows.
3. After the tables, add a comparison table of the totals, calculated only from the tool output:

| Sprint | State | Issues | Story Points | Done Points | Unestimated |
|---|---|---|---|---|---|
| 44 | Active | 4 | 29 | 5 | 0 |

- `Done Points` is the sum of story points of issues whose status is Done, Resolved or Closed.
- State whether the data is mock or live.
- Note any caveat that applies: unestimated issues, issues with no due date shown as sprint end, or issues in Blocked status.
- Do not predict velocity or completion beyond the figures shown.
- Privacy: tables contain ticket keys, summaries and assignee names for internal use. In a stakeholder report, follow `./instructions/create-status-report.agent.md`: team-level totals only, with no per-person data and no keys or summaries outside Blockers.

## Constraints

- Never edit the tool to fit a request. If the request is outside its scope, say so.
- The tool is read-only. It never changes Jira.
- Mock data is sample data only. Never present it as real sprint results.

## Checklist

- [ ] Tool was run, not queried or estimated by hand
- [ ] Board ID and story points field confirmed, or mock mode stated
- [ ] Three tables shown (or fewer, with the reason)
- [ ] Totals comparison calculated from the tool output only
- [ ] Mock or live data stated
- [ ] No credentials in the output
