"""Incident metrics for production defects and problems in a window (spec/project_spec.md §5.1)."""

from datetime import datetime
from typing import Any

from .models import Issue
from .sla import Window

PRODUCTION_DEFECT = "Production Defect"
PROBLEM = "Problem"
CATEGORIES = (PRODUCTION_DEFECT, PROBLEM)
RESOLVED_STATUSES = frozenset({"Resolved", "Closed"})
METRICS = ("in_scope", "reported", "addressed", "fixed", "backlog_start", "backlog_end", "reopened")


def classify(issue: Issue, production_label: str = "production") -> str | None:
    """Return the category for an in-scope issue, or None when the issue is out of scope."""
    if issue.issue_type == PROBLEM:
        return PROBLEM
    if issue.issue_type == "Bug" and production_label in issue.labels:
        return PRODUCTION_DEFECT
    return None


def status_at(issue: Issue, when: datetime) -> str:
    status = issue.transitions[0].from_status if issue.transitions else issue.status
    for change in issue.transitions:
        if change.at > when:
            break
        status = change.to_status
    return status


def _in(window: Window, value: datetime | None) -> bool:
    return value is not None and window.start <= value <= window.end


def _flags(issue: Issue, window: Window) -> dict[str, bool]:
    resolved_in_window = any(c.to_status in RESOLVED_STATUSES and _in(window, c.at) for c in issue.transitions)
    if not issue.transitions and issue.status in RESOLVED_STATUSES:
        resolved_in_window = _in(window, issue.resolved)
    left_to_do = any(c.from_status == "To Do" and _in(window, c.at) for c in issue.transitions)
    return {
        "in_scope": True,
        "reported": _in(window, issue.created),
        "addressed": left_to_do or resolved_in_window,
        "fixed": resolved_in_window,
        "backlog_start": issue.created < window.start and status_at(issue, window.start) not in RESOLVED_STATUSES,
        "backlog_end": issue.created <= window.end and status_at(issue, window.end) not in RESOLVED_STATUSES,
        "reopened": any(c.from_status in RESOLVED_STATUSES and c.to_status not in RESOLVED_STATUSES
                        and _in(window, c.at) for c in issue.transitions),
    }


def pct(count: int, total: int) -> float | None:
    return round(100 * count / total, 1) if total else None


def calculate_incident_metrics(issues: list[Issue], window: Window, production_label: str = "production") -> dict[str, Any]:
    counts = {c: dict.fromkeys(METRICS, 0) for c in (*CATEGORIES, "Total")}
    for issue in issues:
        category = classify(issue, production_label)
        if category is None:
            continue
        for metric, hit in _flags(issue, window).items():
            if hit:
                counts[category][metric] += 1
                counts["Total"][metric] += 1
    result: dict[str, Any] = {"window": {"start": window.start.isoformat(), "end": window.end.isoformat()},
                              "metrics": {}}
    for metric in METRICS:
        result["metrics"][metric] = {
            column: {"count": counts[column][metric], "pct": pct(counts[column][metric], counts[column]["in_scope"])}
            for column in counts
        }
    return result
