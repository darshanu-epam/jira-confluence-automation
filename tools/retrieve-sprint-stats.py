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
