"""SLA calculation for incidents (see instructions/calculate-sla.agent.md and spec/project_spec.md §5.2-5.3)."""

from dataclasses import dataclass, field
from datetime import datetime, time, timedelta, timezone
from typing import Any

from .models import Issue

IST = timezone(timedelta(hours=5, minutes=30))
PRIORITIES = ("P1", "P2", "P3", "P4")
Interval = tuple[datetime, datetime]


@dataclass(frozen=True)
class Window:
    start: datetime
    end: datetime

    def previous(self) -> "Window":
        return Window(self.start - timedelta(days=7), self.end - timedelta(days=7))


@dataclass(frozen=True)
class Target:
    respond_minutes: int
    resolve_minutes: int
    business_hours: bool


@dataclass(frozen=True)
class SlaConfig:
    business_open: time = time(9, 0)
    business_close: time = time(18, 0)
    workdays: frozenset[int] = frozenset({0, 1, 2, 3, 4})
    paused_statuses: frozenset[str] = frozenset({"Waiting for customer"})
    at_risk_threshold: float = 0.8
    production_label: str = "production"
    targets: dict[str, Target] = field(default_factory=dict)

    @property
    def business_day_minutes(self) -> int:
        return (self.business_close.hour - self.business_open.hour) * 60 + (
            self.business_close.minute - self.business_open.minute)


def default_config() -> SlaConfig:
    base = SlaConfig()
    day = base.business_day_minutes
    targets = {
        "P1": Target(15, 4 * 60, False),
        "P2": Target(30, 8 * 60, False),
        "P3": Target(4 * 60, 5 * day, True),
        "P4": Target(day, 10 * day, True),
    }
    return SlaConfig(targets=targets)


def in_scope(issue: Issue, config: SlaConfig) -> bool:
    return issue.issue_type == "Incident" or (
        issue.issue_type == "Bug" and config.production_label in issue.labels)


def _subtract(intervals: list[Interval], cuts: list[Interval]) -> list[Interval]:
    result = intervals
    for cut_start, cut_end in cuts:
        remaining: list[Interval] = []
        for start, end in result:
            if cut_end <= start or cut_start >= end:
                remaining.append((start, end))
                continue
            if cut_start > start:
                remaining.append((start, cut_start))
            if cut_end < end:
                remaining.append((cut_end, end))
        result = remaining
    return result


def _clock_intervals(start: datetime, end: datetime, business_hours: bool, config: SlaConfig) -> list[Interval]:
    if not business_hours:
        return [(start, end)]
    intervals: list[Interval] = []
    day = start.astimezone(IST).date()
    last_day = end.astimezone(IST).date()
    while day <= last_day:
        if day.weekday() in config.workdays:
            opens = datetime.combine(day, config.business_open, tzinfo=IST)
            closes = datetime.combine(day, config.business_close, tzinfo=IST)
            lo, hi = max(opens, start), min(closes, end)
            if lo < hi:
                intervals.append((lo, hi))
        day += timedelta(days=1)
    return intervals


def elapsed_minutes(start: datetime, end: datetime, business_hours: bool, config: SlaConfig,
                    paused: list[Interval] | None = None) -> float:
    """Minutes on the priority clock between two instants, excluding paused intervals."""
    if end <= start:
        return 0.0
    intervals = _subtract(_clock_intervals(start, end, business_hours, config), paused or [])
    return sum((b - a).total_seconds() for a, b in intervals) / 60


def paused_intervals(issue: Issue, config: SlaConfig, end: datetime) -> list[Interval]:
    current = issue.transitions[0].from_status if issue.transitions else issue.status
    since = issue.created
    timeline: list[tuple[datetime, datetime, str]] = []
    for change in issue.transitions:
        timeline.append((since, change.at, current))
        current, since = change.to_status, change.at
    timeline.append((since, max(end, since), current))
    return [(a, b) for a, b, status in timeline if status in config.paused_statuses and a < b]


def first_response(issue: Issue) -> datetime | None:
    return next((c.at for c in issue.transitions if c.from_status == "To Do"), None)


def _pct(met: int, breached: int) -> float | None:
    return round(100 * met / (met + breached), 1) if met + breached else None


def _summary(counts: dict[str, dict[str, int]]) -> dict[str, Any]:
    by_priority = {p: {**counts[p], "compliance_pct": _pct(counts[p]["met"], counts[p]["breached"])}
                   for p in PRIORITIES}
    met = sum(c["met"] for c in counts.values())
    breached = sum(c["breached"] for c in counts.values())
    return {"overall": {"met": met, "breached": breached, "compliance_pct": _pct(met, breached)},
            "by_priority": by_priority}


def calculate_sla(issues: list[Issue], window: Window, config: SlaConfig | None = None) -> dict[str, Any]:
    config = config or default_config()
    response = {p: {"met": 0, "breached": 0} for p in PRIORITIES}
    resolution = {p: {"met": 0, "breached": 0} for p in PRIORITIES}
    breaches: list[dict[str, Any]] = []
    at_risk = 0
    warnings: list[dict[str, str]] = []

    def record_breach(issue: Issue, kind: str, actual: float, target: int) -> None:
        breaches.append({"key": issue.key, "priority": issue.priority, "issue_type": issue.issue_type,
                         "summary": issue.summary, "kind": kind, "actual_minutes": round(actual),
                         "target_minutes": target, "state": issue.status})

    for issue in issues:
        if not in_scope(issue, config):
            continue
        if issue.created > window.end:
            continue
        target = config.targets[issue.priority]
        resolved = issue.resolved if issue.status_category == "done" else None
        if resolved is not None and resolved < issue.created:
            warnings.append({"key": issue.key, "reason": "resolved before created"})
            continue
        if resolved is not None and resolved > window.end:
            resolved = None
        paused = paused_intervals(issue, config, window.end)

        if window.start <= issue.created <= window.end:
            responded = first_response(issue)
            if responded is not None and responded > window.end:
                responded = None
            if responded is not None:
                actual = elapsed_minutes(issue.created, responded, target.business_hours, config, paused)
                outcome = "met" if actual <= target.respond_minutes else "breached"
            else:
                actual = elapsed_minutes(issue.created, window.end, target.business_hours, config, paused)
                outcome = "breached" if actual > target.respond_minutes else None
            if outcome:
                response[issue.priority][outcome] += 1
                if outcome == "breached":
                    record_breach(issue, "response", actual, target.respond_minutes)

        if resolved is not None and window.start <= resolved <= window.end:
            actual = elapsed_minutes(issue.created, resolved, target.business_hours, config, paused)
            outcome = "met" if actual <= target.resolve_minutes else "breached"
            resolution[issue.priority][outcome] += 1
            if outcome == "breached":
                record_breach(issue, "resolution", actual, target.resolve_minutes)
        elif resolved is None:
            actual = elapsed_minutes(issue.created, window.end, target.business_hours, config, paused)
            if actual > target.resolve_minutes:
                resolution[issue.priority]["breached"] += 1
                record_breach(issue, "resolution", actual, target.resolve_minutes)
            elif actual >= config.at_risk_threshold * target.resolve_minutes:
                at_risk += 1

    breaches.sort(key=lambda b: (b["priority"], -(b["actual_minutes"] - b["target_minutes"])))
    return {
        "window": {"start": window.start.isoformat(), "end": window.end.isoformat()},
        "response": _summary(response),
        "resolution": _summary(resolution),
        "at_risk": at_risk,
        "breaches": breaches,
        "data_warnings": warnings,
        "assumptions": {"paused_statuses": sorted(config.paused_statuses),
                        "at_risk_threshold": config.at_risk_threshold},
    }
