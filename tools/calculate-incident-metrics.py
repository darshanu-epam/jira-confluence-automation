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
