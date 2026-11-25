"""Internal models and normalisation of raw Jira issues."""

from dataclasses import dataclass, field
from datetime import datetime
from typing import Any

PRIORITY_MAP = {"Highest": "P1", "High": "P2", "Medium": "P3", "Low": "P4", "Lowest": "P4"}


@dataclass(frozen=True)
class StatusChange:
    at: datetime
    from_status: str
    to_status: str


@dataclass(frozen=True)
class Issue:
    key: str
    summary: str
    issue_type: str
    priority: str
    status: str
    status_category: str
    created: datetime
    resolved: datetime | None
    assignee: str | None
    labels: tuple[str, ...] = ()
    transitions: tuple[StatusChange, ...] = field(default=())


def parse_jira_datetime(value: str) -> datetime:
    """Parse Jira timestamps such as 2026-11-23T09:15:00.000+0530."""
    if value.endswith("Z"):
        value = value[:-1] + "+00:00"
    for fmt in ("%Y-%m-%dT%H:%M:%S.%f%z", "%Y-%m-%dT%H:%M:%S%z"):
        try:
            return datetime.strptime(value, fmt)
        except ValueError:
            continue
    return datetime.fromisoformat(value)


def normalise_issue(raw: dict[str, Any]) -> Issue:
    fields = raw["fields"]
    priority_name = (fields.get("priority") or {}).get("name", "")
    transitions = []
    for history in sorted((raw.get("changelog") or {}).get("histories", []), key=lambda h: h["created"]):
        for item in history.get("items", []):
            if item.get("field") == "status":
                transitions.append(StatusChange(parse_jira_datetime(history["created"]),
                                                item.get("fromString") or "", item.get("toString") or ""))
    status = fields["status"]
    return Issue(
        key=raw["key"],
        summary=fields.get("summary", ""),
        issue_type=fields["issuetype"]["name"],
        priority=PRIORITY_MAP.get(priority_name, "P3"),
        status=status["name"],
        status_category=(status.get("statusCategory") or {}).get("key", ""),
        created=parse_jira_datetime(fields["created"]),
        resolved=parse_jira_datetime(fields["resolutiondate"]) if fields.get("resolutiondate") else None,
        assignee=(fields.get("assignee") or {}).get("displayName"),
        labels=tuple(fields.get("labels") or ()),
        transitions=tuple(transitions),
    )
