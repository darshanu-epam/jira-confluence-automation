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
