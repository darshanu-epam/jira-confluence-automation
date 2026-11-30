"""Sprint metrics: scope, progress and pace for one sprint (spec/project_spec.md §5.4)."""

from dataclasses import dataclass
from datetime import datetime
from typing import Any

from .models import parse_jira_datetime

PACE_TOLERANCE_POINTS = 10.0


@dataclass(frozen=True)
class SprintIssue:
    key: str
    summary: str
    points: float | None
    status: str
    done: bool
    created: datetime


def normalise_sprint_issue(raw: dict[str, Any], points_field: str) -> SprintIssue:
    fields = raw["fields"]
    status = fields.get("status") or {}
    points = fields.get(points_field)
    return SprintIssue(
        key=raw["key"],
        summary=fields.get("summary") or "",
        points=float(points) if points is not None else None,
        status=status.get("name", ""),
        done=(status.get("statusCategory") or {}).get("key") == "done",
        created=parse_jira_datetime(fields["created"]),
    )


def _pct(part: float, whole: float) -> float | None:
    return round(100 * part / whole, 1) if whole else None


def elapsed_pct(start: datetime, end: datetime, as_of: datetime) -> float:
    """Share of sprint time elapsed, clipped to 0-100."""
    if as_of <= start:
        return 0.0
    if as_of >= end:
        return 100.0
    return round(100 * (as_of - start) / (end - start), 1)


def pace(completion_pct: float | None, expected_pct: float, tolerance: float = PACE_TOLERANCE_POINTS) -> str:
    if completion_pct is None:
        return "n/a"
    difference = completion_pct - expected_pct
    if difference > tolerance:
        return "Ahead"
    if difference < -tolerance:
        return "Behind"
    return "On track"


def calculate_sprint_metrics(issues: list[SprintIssue], start: datetime, end: datetime, as_of: datetime,
                             blocked_status: str = "Blocked") -> dict[str, Any]:
    """Planned = issues created by sprint start; added = issues created after it (approximation)."""
    groups = {
        "planned": [i for i in issues if i.created <= start],
        "added": [i for i in issues if i.created > start],
        "total": issues,
        "completed": [i for i in issues if i.done],
        "remaining": [i for i in issues if not i.done],
        "blocked": [i for i in issues if i.status == blocked_status and not i.done],
    }
    points = {name: sum(i.points or 0 for i in group) for name, group in groups.items()}
    scope = points["total"]
    completion = _pct(points["completed"], scope)
    expected = elapsed_pct(start, end, as_of)
    return {
        "scope": {name: {"points": points[name], "issues": len(group), "pct_of_scope": _pct(points[name], scope)}
                  for name, group in groups.items()},
        "completion_pct": completion,
        "expected_pct": expected,
        "difference_pts": round(completion - expected, 1) if completion is not None else None,
        "pace": pace(completion, expected),
        "unestimated_issues": sum(1 for i in issues if i.points is None),
        "blocked_items": [{"key": i.key, "summary": i.summary, "points": i.points, "status": i.status}
                          for i in groups["blocked"]],
    }
