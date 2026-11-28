# Module 12 Completion Report

## Instruction File
- Filename: calculate-incident-metrics.agent.md

~~~~markdown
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
~~~~

## Script File
- Filename: tools/calculate-incident-metrics.py
- Language: Python

~~~~python
"""Calculate incident metrics for production defects and problems in the active sprint.

Usage:
    python tools\\calculate-incident-metrics.py --board-id 12 [--as-of 2026-11-26T18:00+05:30]
    python tools\\calculate-incident-metrics.py --mock

Scope: issues in the active sprint that are Bugs marked as production (label) or Problems.
Reads JIRA_BASE_URL, JIRA_EMAIL and JIRA_API_TOKEN from the environment or project-jira-automation\\.env.
"""

import argparse
import json
import os
import re
import sys
from datetime import datetime
from pathlib import Path
from typing import Any, Iterator

PROJECT_DIR = Path(__file__).resolve().parent.parent / "project-jira-automation"
sys.path.insert(0, str(PROJECT_DIR))

from status_report.config import ConfigError, load_jira_config  # noqa: E402
from status_report.incident_metrics import CATEGORIES, calculate_incident_metrics  # noqa: E402
from status_report.jira_client import JiraClient, JiraError  # noqa: E402
from status_report.models import normalise_issue, parse_jira_datetime  # noqa: E402
from status_report.sla import IST, Window  # noqa: E402

MOCK_FILE = PROJECT_DIR / "data" / "mock_sprint_incidents.json"
ISSUE_FIELDS = "summary,issuetype,priority,status,created,resolutiondate,assignee,labels"
PAGE_SIZE = 50
ROWS = (
    ("in_scope", "In scope (all in sprint)"),
    ("reported", "Reported (created in window)"),
    ("addressed", "Addressed"),
    ("fixed", "Fixed"),
    ("backlog_start", "Backlog at window start"),
    ("backlog_end", "Backlog at window end"),
    ("reopened", "Reopened"),
)


class JiraSprintIncidentSource:
    """Reads the active sprint and its issues, with changelog, from the Jira Agile API."""

    def __init__(self, client: JiraClient):
        self._client = client

    def active_sprint(self, board_id: int) -> dict[str, Any] | None:
        data = self._client.get(f"/rest/agile/1.0/board/{board_id}/sprint", {"state": "active"})
        sprints = sorted(data.get("values", []), key=lambda s: s.get("startDate") or "", reverse=True)
        return sprints[0] if sprints else None

    def issues(self, sprint_id: int) -> Iterator[dict[str, Any]]:
        start = 0
        while True:
            data = self._client.get(f"/rest/agile/1.0/sprint/{sprint_id}/issue",
                                    {"fields": ISSUE_FIELDS, "expand": "changelog", "startAt": start, "maxResults": PAGE_SIZE})
            issues = data.get("issues", [])
            yield from issues
            start += len(issues)
            if not issues or start >= data.get("total", 0):
                return


class MockSprintIncidentSource:
    def __init__(self, path: Path):
        self._data = json.loads(path.read_text(encoding="utf-8"))

    def active_sprint(self, board_id: int) -> dict[str, Any] | None:
        return self._data["sprint"]

    def issues(self, sprint_id: int) -> Iterator[dict[str, Any]]:
        return iter(self._data["issues"])


def sprint_window(sprint: dict[str, Any], as_of: datetime) -> Window:
    start = parse_jira_datetime(sprint["startDate"]).astimezone(IST)
    end = parse_jira_datetime(sprint["endDate"]).astimezone(IST) if sprint.get("endDate") else as_of
    return Window(start, min(end, as_of))


def _cell(entry: dict[str, Any]) -> str:
    return f"{entry['count']} ({entry['pct']:.1f}%)" if entry["pct"] is not None else f"{entry['count']} (-)"


def render(sprint: dict[str, Any], window: Window, result: dict[str, Any], label: str, production_label: str) -> str:
    number = re.search(r"\d+", sprint.get("name", ""))
    columns = (*CATEGORIES, "Total")
    lines = [
        f"## Incident Metrics: Sprint {number.group() if number else sprint['id']} (active) | {label} data",
        "",
        f"Window: {window.start:%Y-%m-%d %H:%M} to {window.end:%Y-%m-%d %H:%M} IST",
        "",
        "| Metric | " + " | ".join(columns) + " |",
        "|---|" + "---|" * len(columns),
    ]
    for key, title in ROWS:
        lines.append(f"| {title} | " + " | ".join(_cell(result["metrics"][key][c]) for c in columns) + " |")
    lines += [
        "",
        f"- Each % is the share of that column's in-scope issues. Production Defects are Bugs labelled `{production_label}`; Problems are issues of type Problem.",
        "- Addressed: left To Do or resolved in the window. Fixed: moved to Resolved or Closed in the window. Reopened: moved from Resolved or Closed back to an active status in the window.",
    ]
    return "\n".join(lines)


def build_report(source: Any, board_id: int, as_of: datetime, production_label: str, label: str) -> str:
    sprint = source.active_sprint(board_id)
    if sprint is None:
        raise JiraError(f"No active sprint found for board {board_id}.")
    issues = [normalise_issue(raw) for raw in source.issues(sprint["id"])]
    window = sprint_window(sprint, as_of)
    result = calculate_incident_metrics(issues, window, production_label)
    return render(sprint, window, result, label, production_label)


def _as_of(value: str) -> datetime:
    try:
        moment = datetime.fromisoformat(value)
    except ValueError:
        raise argparse.ArgumentTypeError(f"'{value}' is not an ISO date-time, e.g. 2026-11-26T18:00+05:30")
    return moment if moment.tzinfo else moment.replace(tzinfo=IST)


def build_parser() -> argparse.ArgumentParser:
    board_env = os.environ.get("JIRA_BOARD_ID", "")
    parser = argparse.ArgumentParser(description="Calculate incident metrics for production defects and problems in the active sprint.")
    parser.add_argument("--board-id", type=int, default=int(board_env) if board_env.isdigit() else None,
                        help="Jira Scrum board ID (or set JIRA_BOARD_ID)")
    parser.add_argument("--production-label", default="production", help="label that marks a Bug as a production defect")
    parser.add_argument("--as-of", type=_as_of, default=None, help="calculation time (ISO, IST if no offset); default now")
    parser.add_argument("--mock", action="store_true", help="use recorded sample data instead of calling Jira")
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    as_of = args.as_of or datetime.now(IST)
    try:
        if args.mock:
            source: Any = MockSprintIncidentSource(MOCK_FILE)
            board_id, label = args.board_id or 0, "mock"
        else:
            if args.board_id is None:
                print("error: --board-id is required (or set JIRA_BOARD_ID)", file=sys.stderr)
                return 2
            source, board_id, label = JiraSprintIncidentSource(JiraClient(load_jira_config())), args.board_id, "live"
        print(build_report(source, board_id, as_of, args.production_label, label))
        return 0
    except (ConfigError, JiraError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
~~~~

## Script Execution Output
```
$ python tools\calculate-incident-metrics.py --help
usage: calculate-incident-metrics.py [-h] [--board-id BOARD_ID]
                                     [--production-label PRODUCTION_LABEL]
                                     [--as-of AS_OF] [--mock]

Calculate incident metrics for production defects and problems in the active
sprint.

options:
  -h, --help            show this help message and exit
  --board-id BOARD_ID   Jira Scrum board ID (or set JIRA_BOARD_ID)
  --production-label PRODUCTION_LABEL
                        label that marks a Bug as a production defect
  --as-of AS_OF         calculation time (ISO, IST if no offset); default now
  --mock                use recorded sample data instead of calling Jira
```

---

## Instruction File
- Filename: calculate-sprint-metrics.agent.md

~~~~markdown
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
~~~~

## Script File
- Filename: tools/calculate-sprint-metrics.py
- Language: Python

~~~~python
"""Calculate sprint metrics for the active sprint: scope, completion, expected progress, pace and blocked items.

Usage:
    python tools\\calculate-sprint-metrics.py --board-id 12 [--as-of 2026-11-26T18:00+05:30]
    python tools\\calculate-sprint-metrics.py --mock

Reads JIRA_BASE_URL, JIRA_EMAIL and JIRA_API_TOKEN from the environment or project-jira-automation\\.env.
"""

import argparse
import json
import os
import re
import sys
from datetime import datetime
from pathlib import Path
from typing import Any, Iterator

PROJECT_DIR = Path(__file__).resolve().parent.parent / "project-jira-automation"
sys.path.insert(0, str(PROJECT_DIR))

from status_report.config import ConfigError, load_jira_config  # noqa: E402
from status_report.jira_client import JiraClient, JiraError  # noqa: E402
from status_report.models import parse_jira_datetime  # noqa: E402
from status_report.sla import IST  # noqa: E402
from status_report.sprint_metrics import (PACE_TOLERANCE_POINTS, calculate_sprint_metrics,  # noqa: E402
                                          normalise_sprint_issue)

MOCK_FILE = PROJECT_DIR / "data" / "mock_sprint_scope.json"
DEFAULT_POINTS_FIELD = "customfield_10016"
PAGE_SIZE = 50
SCOPE_ROWS = (
    ("planned", "Planned (created by sprint start)"),
    ("added", "Added mid-sprint"),
    ("total", "Total scope"),
    ("completed", "Completed"),
    ("remaining", "Remaining"),
    ("blocked", "Blocked"),
)


class JiraActiveSprintSource:
    """Reads the active sprint and its issues from the Jira Agile API."""

    def __init__(self, client: JiraClient, points_field: str):
        self._client = client
        self._fields = f"summary,status,created,{points_field}"

    def active_sprint(self, board_id: int) -> dict[str, Any] | None:
        data = self._client.get(f"/rest/agile/1.0/board/{board_id}/sprint", {"state": "active"})
        sprints = sorted(data.get("values", []), key=lambda s: s.get("startDate") or "", reverse=True)
        return sprints[0] if sprints else None

    def issues(self, sprint_id: int) -> Iterator[dict[str, Any]]:
        start = 0
        while True:
            data = self._client.get(f"/rest/agile/1.0/sprint/{sprint_id}/issue",
                                    {"fields": self._fields, "startAt": start, "maxResults": PAGE_SIZE})
            issues = data.get("issues", [])
            yield from issues
            start += len(issues)
            if not issues or start >= data.get("total", 0):
                return


class MockActiveSprintSource:
    def __init__(self, path: Path):
        self._data = json.loads(path.read_text(encoding="utf-8"))

    def active_sprint(self, board_id: int) -> dict[str, Any] | None:
        return self._data["sprint"]

    def issues(self, sprint_id: int) -> Iterator[dict[str, Any]]:
        return iter(self._data["issues"])


def _num(value: float) -> str:
    return f"{value:g}"


def _pct(value: float | None) -> str:
    return "-" if value is None else f"{value:.1f}%"


def _cell(text: str) -> str:
    return text.replace("|", "\\|").replace("\n", " ")


def render(sprint: dict[str, Any], start: datetime, end: datetime, as_of: datetime,
           result: dict[str, Any], label: str, blocked_status: str) -> str:
    number = re.search(r"\d+", sprint.get("name", ""))
    difference = result["difference_pts"]
    lines = [
        f"## Sprint Metrics: Sprint {number.group() if number else sprint['id']} (active) | {label} data",
        "",
        f"Sprint: {start:%Y-%m-%d %H:%M} to {end:%Y-%m-%d %H:%M} IST | As of: {as_of:%Y-%m-%d %H:%M} IST",
        "",
        "| Metric | Story Points | Issues | % of Scope |",
        "|---|---|---|---|",
    ]
    for key, title in SCOPE_ROWS:
        row = result["scope"][key]
        lines.append(f"| {title} | {_num(row['points'])} | {row['issues']} | {_pct(row['pct_of_scope'])} |")
    lines += [
        "",
        "| Pace | Value |",
        "|---|---|",
        f"| Completion % (completed points / total scope) | {_pct(result['completion_pct'])} |",
        f"| Expected % (share of sprint time elapsed) | {_pct(result['expected_pct'])} |",
        f"| Difference | {'-' if difference is None else f'{difference:+.1f} pts'} |",
        f"| Pace (tolerance +/-{_num(PACE_TOLERANCE_POINTS)} pts) | {result['pace']} |",
        "",
        "| Blocked Item | Summary | Story Points | Status |",
        "|---|---|---|---|",
    ]
    for item in result["blocked_items"]:
        points = "-" if item["points"] is None else _num(item["points"])
        lines.append(f"| {item['key']} | {_cell(item['summary'])} | {points} | {item['status']} |")
    if not result["blocked_items"]:
        lines.append("| None | - | - | - |")
    lines += [
        "",
        f"- Blocked items are open issues in status `{blocked_status}`. Unestimated issues: {result['unestimated_issues']} (counted as 0 points).",
        "- Added mid-sprint is approximated by issues created after the sprint start. Scope removed from the sprint is not captured.",
    ]
    return "\n".join(lines)


def build_report(source: Any, board_id: int, as_of: datetime, points_field: str, blocked_status: str, label: str) -> str:
    sprint = source.active_sprint(board_id)
    if sprint is None:
        raise JiraError(f"No active sprint found for board {board_id}.")
    start = parse_jira_datetime(sprint["startDate"]).astimezone(IST)
    end = parse_jira_datetime(sprint["endDate"]).astimezone(IST)
    issues = [normalise_sprint_issue(raw, points_field) for raw in source.issues(sprint["id"])]
    result = calculate_sprint_metrics(issues, start, end, as_of, blocked_status)
    return render(sprint, start, end, as_of, result, label, blocked_status)


def _as_of(value: str) -> datetime:
    try:
        moment = datetime.fromisoformat(value)
    except ValueError:
        raise argparse.ArgumentTypeError(f"'{value}' is not an ISO date-time, e.g. 2026-11-26T18:00+05:30")
    return moment if moment.tzinfo else moment.replace(tzinfo=IST)


def build_parser() -> argparse.ArgumentParser:
    board_env = os.environ.get("JIRA_BOARD_ID", "")
    parser = argparse.ArgumentParser(description="Calculate sprint metrics for the active sprint.")
    parser.add_argument("--board-id", type=int, default=int(board_env) if board_env.isdigit() else None,
                        help="Jira Scrum board ID (or set JIRA_BOARD_ID)")
    parser.add_argument("--points-field", default=os.environ.get("JIRA_STORY_POINTS_FIELD", DEFAULT_POINTS_FIELD),
                        help=f"story points field ID (default {DEFAULT_POINTS_FIELD})")
    parser.add_argument("--blocked-status", default="Blocked", help="status name that marks an issue as blocked")
    parser.add_argument("--as-of", type=_as_of, default=None, help="calculation time (ISO, IST if no offset); default now")
    parser.add_argument("--mock", action="store_true", help="use recorded sample data instead of calling Jira")
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    as_of = args.as_of or datetime.now(IST)
    try:
        if args.mock:
            source: Any = MockActiveSprintSource(MOCK_FILE)
            board_id, label = args.board_id or 0, "mock"
        else:
            if args.board_id is None:
                print("error: --board-id is required (or set JIRA_BOARD_ID)", file=sys.stderr)
                return 2
            source = JiraActiveSprintSource(JiraClient(load_jira_config()), args.points_field)
            board_id, label = args.board_id, "live"
        print(build_report(source, board_id, as_of, args.points_field, args.blocked_status, label))
        return 0
    except (ConfigError, JiraError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
~~~~

## Script Execution Output
```
$ python tools\calculate-sprint-metrics.py --help
usage: calculate-sprint-metrics.py [-h] [--board-id BOARD_ID]
                                   [--points-field POINTS_FIELD]
                                   [--blocked-status BLOCKED_STATUS]
                                   [--as-of AS_OF] [--mock]

Calculate sprint metrics for the active sprint.

options:
  -h, --help            show this help message and exit
  --board-id BOARD_ID   Jira Scrum board ID (or set JIRA_BOARD_ID)
  --points-field POINTS_FIELD
                        story points field ID (default customfield_10016)
  --blocked-status BLOCKED_STATUS
                        status name that marks an issue as blocked
  --as-of AS_OF         calculation time (ISO, IST if no offset); default now
  --mock                use recorded sample data instead of calling Jira
```

---

## Instruction File
- Filename: calculate-compound-interest.agent.md

~~~~markdown
---
description: Use tools/compound_interest.py to calculate compound interest, final amount and interest earned.
---

# Calculate Compound Interest

Calculate compound interest with `tools/compound_interest.py` instead of computing by hand. The tool uses exact decimal arithmetic and rounds to cents only at the end.

## When to Use

- Use when asked for compound interest, a future value, a final amount, or interest earned for a principal, rate, compounding frequency and time span.
- Do not use for simple interest, loan amortisation, recurring deposits, or variable rates. Say so and explain the limit.
- Do not estimate or compute mentally. Always run the tool and report its output.

## Invocation

```
python tools\compound_interest.py <principal> <rate> <compounds_per_year> <years>
```

| Argument | Meaning | Rules | Example |
|---|---|---|---|
| `principal` | Starting amount, no currency symbol or commas | Number, not negative | `15847` |
| `rate` | Annual rate in percent, not a fraction | Number, not negative | `7.34` for 7.34% |
| `compounds_per_year` | Compounding periods per year | Whole number, at least 1 | `12` monthly |
| `years` | Total time in years | Number, not negative, may be fractional | `10` |

Compounding frequency:

| Wording | `compounds_per_year` |
|---|---|
| Annually / yearly | `1` |
| Semi-annually | `2` |
| Quarterly | `4` |
| Monthly | `12` |
| Weekly | `52` |
| Daily | `365` |

Converting time to years:
- Years and months: `years + months / 12`, for example 8 years 7 months = `103 / 12`.
- Pass fractional years with at least 12 decimal places, for example `8.583333333333`, so the number of periods stays exact.
- Months only: `months / 12`. Days only: `days / 365`.

Example, 15,847 at 7.34% compounded monthly for 8 years 7 months:

```
python tools\compound_interest.py 15847 7.34 12 8.583333333333
```

Output:

```
Final amount:    29,697.95
Interest earned: 13,850.95
```

## Handling Errors

- Exit code 2 with a usage message means an argument was invalid: a non-number, a negative value, or `compounds_per_year` below 1. Fix the argument from the user's request and run again.
- If a value is missing or unclear (rate, frequency or time span), ask the user. Do not assume.
- Strip `$`, `%` and thousands separators from values before passing them.

## Presenting Results

Present the answer in this order:

1. The result first, in one sentence: final amount and total interest.
2. A table of the inputs used and the results:

| Item | Value |
|---|---|
| Principal | 15,847.00 |
| Annual rate | 7.34% |
| Compounding | Monthly (12 per year) |
| Term | 8 years 7 months (103 periods) |
| Final amount | 29,697.95 |
| Interest earned | 13,850.95 |

3. The formula on one line: `A = P × (1 + r / n)^(n × t)`.

- Copy the final amount and interest exactly from the tool output.
- Use the user's currency symbol and write amounts with thousands separators and two decimals.
- State the term in the user's own wording and give the number of compounding periods when it is a whole number.
- Mention any assumption made, such as converting months to years.
- Do not add commentary, advice or projections beyond the calculation.

## Constraints

- Never edit the tool to fit a request. If the request is outside its scope, say so.
- The tool treats a fractional number of periods as continuous growth within the period. For whole-period compounding only, use a `years` value that gives a whole number of periods.
- Amounts are rounded to cents using half-up rounding. State this when exact cents matter.

## Checklist

- [ ] Tool was run, not calculated by hand
- [ ] Rate passed as a percent, time converted to years
- [ ] Final amount and interest copied from the tool output
- [ ] Inputs and assumptions shown in the table
~~~~

## Script File
- Filename: tools/compound_interest.py
- Language: Python

~~~~python
"""Calculate compound interest: A = P * (1 + r / n) ** (n * t)."""

import argparse
import sys
from decimal import ROUND_HALF_UP, Decimal, InvalidOperation, getcontext

getcontext().prec = 40
CENT = Decimal("0.01")


def compound_interest(principal: Decimal, annual_rate_percent: Decimal, compounds_per_year: int,
                      years: Decimal) -> tuple[Decimal, Decimal]:
    """Return (final_amount, interest_earned) rounded to cents."""
    rate_per_period = annual_rate_percent / 100 / compounds_per_year
    amount = principal * (1 + rate_per_period) ** (compounds_per_year * years)
    amount = amount.quantize(CENT, rounding=ROUND_HALF_UP)
    return amount, amount - principal.quantize(CENT, rounding=ROUND_HALF_UP)


def _decimal(value: str) -> Decimal:
    try:
        number = Decimal(value)
    except InvalidOperation:
        raise argparse.ArgumentTypeError(f"'{value}' is not a number")
    if not number.is_finite():
        raise argparse.ArgumentTypeError(f"'{value}' is not a finite number")
    return number


def _non_negative(value: str) -> Decimal:
    number = _decimal(value)
    if number < 0:
        raise argparse.ArgumentTypeError("must not be negative")
    return number


def _positive_int(value: str) -> int:
    try:
        number = int(value)
    except ValueError:
        raise argparse.ArgumentTypeError(f"'{value}' is not a whole number")
    if number < 1:
        raise argparse.ArgumentTypeError("must be at least 1")
    return number


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Calculate compound interest.")
    parser.add_argument("principal", type=_non_negative, help="starting amount, e.g. 15847")
    parser.add_argument("rate", type=_non_negative, help="annual interest rate in percent, e.g. 7.34")
    parser.add_argument("compounds_per_year", type=_positive_int, help="compounding periods per year, e.g. 12")
    parser.add_argument("years", type=_non_negative, help="total years, may be fractional, e.g. 8.5833333")
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    amount, interest = compound_interest(args.principal, args.rate, args.compounds_per_year, args.years)
    print(f"Final amount:    {amount:,.2f}")
    print(f"Interest earned: {interest:,.2f}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
~~~~

## Script Execution Output
```
$ python tools\compound_interest.py --help
usage: compound_interest.py [-h] principal rate compounds_per_year years

Calculate compound interest.

positional arguments:
  principal           starting amount, e.g. 15847
  rate                annual interest rate in percent, e.g. 7.34
  compounds_per_year  compounding periods per year, e.g. 12
  years               total years, may be fractional, e.g. 8.5833333

options:
  -h, --help          show this help message and exit
```

---

## Instruction File
- Filename: retrieve-sprint-stats.agent.md

~~~~markdown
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
~~~~

## Script File
- Filename: tools/retrieve-sprint-stats.py
- Language: Python

~~~~python
"""Retrieve statistics for the active sprint and the two most recently closed sprints.

Usage:
    python tools\\retrieve-sprint-stats.py --board-id 12
    python tools\\retrieve-sprint-stats.py --mock

Reads JIRA_BASE_URL, JIRA_EMAIL and JIRA_API_TOKEN from the environment or project-jira-automation\\.env.
Prints one Markdown table per sprint: key, summary, story points, status, proposed end date, assignee.
"""

import argparse
import json
import os
import re
import sys
from pathlib import Path
from typing import Any, Iterator

PROJECT_DIR = Path(__file__).resolve().parent.parent / "project-jira-automation"
sys.path.insert(0, str(PROJECT_DIR))

from status_report.config import ConfigError, load_jira_config  # noqa: E402
from status_report.jira_client import JiraClient, JiraError  # noqa: E402
from status_report.models import parse_jira_datetime  # noqa: E402

MOCK_FILE = PROJECT_DIR / "data" / "mock_sprints.json"
DEFAULT_POINTS_FIELD = "customfield_10016"
PAGE_SIZE = 50
CLOSED_SPRINTS = 2


class JiraSprintSource:
    """Reads sprints and sprint issues from the Jira Agile API."""

    def __init__(self, client: JiraClient, points_field: str):
        self._client = client
        self._points_field = points_field

    def list_sprints(self, board_id: int) -> Iterator[dict[str, Any]]:
        start = 0
        while True:
            data = self._client.get(f"/rest/agile/1.0/board/{board_id}/sprint",
                                    {"state": "active,closed", "startAt": start, "maxResults": PAGE_SIZE})
            values = data.get("values", [])
            yield from values
            if data.get("isLast", True) or not values:
                return
            start += len(values)

    def list_issues(self, sprint_id: int) -> Iterator[dict[str, Any]]:
        fields = f"summary,status,assignee,duedate,{self._points_field}"
        start = 0
        while True:
            data = self._client.get(f"/rest/agile/1.0/sprint/{sprint_id}/issue",
                                    {"fields": fields, "startAt": start, "maxResults": PAGE_SIZE})
            issues = data.get("issues", [])
            yield from issues
            start += len(issues)
            if not issues or start >= data.get("total", 0):
                return


class MockSprintSource:
    """Serves recorded Agile API data from a JSON file."""

    def __init__(self, path: Path):
        self._data = json.loads(path.read_text(encoding="utf-8"))

    def list_sprints(self, board_id: int) -> Iterator[dict[str, Any]]:
        return iter(s for s in self._data["sprints"] if s["state"] in ("active", "closed"))

    def list_issues(self, sprint_id: int) -> Iterator[dict[str, Any]]:
        return iter(self._data["issues"].get(str(sprint_id), []))


def select_sprints(sprints: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Return the active sprint followed by the two most recently closed sprints."""
    active = sorted((s for s in sprints if s["state"] == "active"),
                    key=lambda s: s.get("startDate") or "", reverse=True)
    closed = sorted((s for s in sprints if s["state"] == "closed"),
                    key=lambda s: s.get("completeDate") or s.get("endDate") or "", reverse=True)
    return active[:1] + closed[:CLOSED_SPRINTS]


def sprint_number(sprint: dict[str, Any]) -> str:
    match = re.search(r"\d+", sprint.get("name", ""))
    return match.group() if match else str(sprint["id"])


def _date(value: str | None) -> str | None:
    return parse_jira_datetime(value).date().isoformat() if value else None


def _points(value: Any) -> str:
    return "-" if value is None else f"{float(value):g}"


def _cell(value: str) -> str:
    return value.replace("|", "\\|").replace("\n", " ")


def build_rows(issues: list[dict[str, Any]], sprint: dict[str, Any], points_field: str) -> list[dict[str, str]]:
    sprint_end = _date(sprint.get("endDate"))
    rows = []
    for issue in issues:
        fields = issue["fields"]
        due = fields.get("duedate")
        rows.append({
            "key": issue["key"],
            "summary": fields.get("summary") or "",
            "points": _points(fields.get(points_field)),
            "status": (fields.get("status") or {}).get("name", "-"),
            "end": due if due else (f"{sprint_end} (sprint end)" if sprint_end else "-"),
            "assignee": (fields.get("assignee") or {}).get("displayName", "Unassigned"),
        })
    return rows


def render_table(sprint: dict[str, Any], rows: list[dict[str, str]], label: str) -> str:
    start, end = _date(sprint.get("startDate")) or "-", _date(sprint.get("endDate")) or "-"
    lines = [f"## Sprint {sprint_number(sprint)} ({label}): {sprint.get('name', '')} | {start} to {end}", ""]
    if sprint.get("goal"):
        lines += [f"Goal: {sprint['goal']}", ""]
    lines += ["| Key | Summary | Story Points | Status | Proposed End | Assignee |", "|---|---|---|---|---|---|"]
    for row in rows:
        lines.append("| " + " | ".join(_cell(row[c]) for c in
                                       ("key", "summary", "points", "status", "end", "assignee")) + " |")
    if not rows:
        lines.append("| - | No issues in this sprint | - | - | - | - |")
    total = sum(float(r["points"]) for r in rows if r["points"] != "-")
    unestimated = sum(1 for r in rows if r["points"] == "-")
    lines += ["", f"Total: {len(rows)} issues, {total:g} story points, {unestimated} unestimated"]
    return "\n".join(lines)


def build_report(source: Any, board_id: int, points_field: str) -> str:
    selected = select_sprints(list(source.list_sprints(board_id)))
    if not selected:
        raise JiraError(f"No active or closed sprints found for board {board_id}.")
    tables = []
    if selected[0]["state"] != "active":
        tables.append("No active sprint. Showing the most recently closed sprints only.")
    for sprint in selected:
        label = "active" if sprint["state"] == "active" else "closed"
        rows = build_rows(list(source.list_issues(sprint["id"])), sprint, points_field)
        tables.append(render_table(sprint, rows, label))
    return "\n\n".join(tables)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Retrieve statistics for the active sprint and the last 2 closed sprints.")
    parser.add_argument("--board-id", type=int, default=int(os.environ["JIRA_BOARD_ID"]) if os.environ.get("JIRA_BOARD_ID", "").isdigit() else None,
                        help="Jira Scrum board ID (or set JIRA_BOARD_ID)")
    parser.add_argument("--points-field", default=os.environ.get("JIRA_STORY_POINTS_FIELD", DEFAULT_POINTS_FIELD),
                        help=f"story points field ID (default {DEFAULT_POINTS_FIELD})")
    parser.add_argument("--mock", action="store_true", help="use recorded sample data instead of calling Jira")
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    try:
        if args.mock:
            source: Any = MockSprintSource(MOCK_FILE)
            board_id = args.board_id or 0
        else:
            if args.board_id is None:
                print("error: --board-id is required (or set JIRA_BOARD_ID)", file=sys.stderr)
                return 2
            source = JiraSprintSource(JiraClient(load_jira_config()), args.points_field)
            board_id = args.board_id
        print(build_report(source, board_id, args.points_field))
        return 0
    except (ConfigError, JiraError) as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
~~~~

## Script Execution Output
```
$ python tools\retrieve-sprint-stats.py --help
usage: retrieve-sprint-stats.py [-h] [--board-id BOARD_ID]
                                [--points-field POINTS_FIELD] [--mock]

Retrieve statistics for the active sprint and the last 2 closed sprints.

options:
  -h, --help            show this help message and exit
  --board-id BOARD_ID   Jira Scrum board ID (or set JIRA_BOARD_ID)
  --points-field POINTS_FIELD
                        story points field ID (default customfield_10016)
  --mock                use recorded sample data instead of calling Jira
```
