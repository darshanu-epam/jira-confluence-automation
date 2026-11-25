import sys
from datetime import datetime, timedelta
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from status_report.collector import load_mock_issues  # noqa: E402
from status_report.models import Issue, StatusChange  # noqa: E402
from status_report.sla import IST, Window, calculate_sla, default_config, elapsed_minutes  # noqa: E402

CONFIG = default_config()
WINDOW = Window(datetime(2026, 11, 23, 0, 0, tzinfo=IST), datetime(2026, 11, 27, 18, 0, tzinfo=IST))


def at(day: int, hour: int, minute: int = 0) -> datetime:
    return datetime(2026, 11, day, hour, minute, tzinfo=IST)


def make(key="X-1", priority="P1", created=None, resolved=None, transitions=(), issue_type="Incident",
         status="In Progress", category="indeterminate", labels=()):
    return Issue(key, f"Summary {key}", issue_type, priority, status, category, created or at(23, 9),
                 resolved, None, tuple(labels), tuple(StatusChange(t, f, s) for t, f, s in transitions))


def test_elapsed_business_hours_skip_weekend():
    assert elapsed_minutes(at(27, 17), at(30, 10), True, CONFIG) == 120


def test_elapsed_24x7_and_paused_time_excluded():
    assert elapsed_minutes(at(23, 9), at(23, 12), False, CONFIG) == 180
    assert elapsed_minutes(at(23, 9), at(23, 12), False, CONFIG, [(at(23, 10), at(23, 11))]) == 120


def test_response_met_breached_and_unacknowledged():
    met = make("M", created=at(23, 9), transitions=[(at(23, 9, 10), "To Do", "In Progress")])
    late = make("L", created=at(23, 9), transitions=[(at(23, 9, 20), "To Do", "In Progress")])
    silent = make("S", created=at(24, 9))
    result = calculate_sla([met, late, silent], WINDOW, CONFIG)
    assert result["response"]["by_priority"]["P1"]["met"] == 1
    assert result["response"]["by_priority"]["P1"]["breached"] == 2
    assert result["response"]["overall"]["compliance_pct"] == 33.3


def test_response_pending_is_not_counted():
    pending = make("P", created=at(27, 17, 55))
    result = calculate_sla([pending], WINDOW, CONFIG)
    assert result["response"]["overall"] == {"met": 0, "breached": 0, "compliance_pct": None}


def test_resolution_met_and_breached_per_priority():
    met = make("M", "P2", created=at(23, 9), resolved=at(23, 16), status="Resolved", category="done")
    late = make("L", "P2", created=at(23, 9), resolved=at(24, 9), status="Resolved", category="done")
    result = calculate_sla([met, late], WINDOW, CONFIG)
    assert result["resolution"]["by_priority"]["P2"]["met"] == 1
    assert result["resolution"]["by_priority"]["P2"]["breached"] == 1
    breach = next(b for b in result["breaches"] if b["kind"] == "resolution")
    assert (breach["key"], breach["kind"], breach["target_minutes"], breach["state"]) == ("L", "resolution", 480, "Resolved")


def test_open_incident_past_target_is_breach_and_p3_uses_business_hours():
    open_p3 = make("O", "P3", created=at(23, 9))
    result = calculate_sla([open_p3], Window(WINDOW.start, at(30, 10)), CONFIG)
    assert result["resolution"]["by_priority"]["P3"]["breached"] == 1
    breach = next(b for b in result["breaches"] if b["kind"] == "resolution")
    assert breach["actual_minutes"] == 2760 and breach["target_minutes"] == 2700


@pytest.mark.parametrize("minutes_used, expected", [(191, 0), (192, 1), (241, 0)])
def test_at_risk_boundary(minutes_used, expected):
    end = at(25, 12)
    window = Window(at(23, 0), end)
    issue = make(created=end - timedelta(minutes=minutes_used), transitions=[(end - timedelta(minutes=minutes_used - 1), "To Do", "In Progress")])
    result = calculate_sla([issue], window, CONFIG)
    assert result["at_risk"] == expected


def test_waiting_for_customer_pauses_clock_but_blocked_does_not():
    waiting = make("W", created=at(23, 9), resolved=at(23, 15), status="Resolved", category="done", transitions=[
        (at(23, 9, 5), "To Do", "In Progress"), (at(23, 10), "In Progress", "Waiting for customer"),
        (at(23, 13), "Waiting for customer", "In Progress"), (at(23, 15), "In Progress", "Resolved")])
    blocked = make("B", created=at(23, 9), resolved=at(23, 15), status="Resolved", category="done", transitions=[
        (at(23, 9, 5), "To Do", "In Progress"), (at(23, 10), "In Progress", "Blocked"),
        (at(23, 13), "Blocked", "In Progress"), (at(23, 15), "In Progress", "Resolved")])
    result = calculate_sla([waiting, blocked], WINDOW, CONFIG)
    assert [b["key"] for b in result["breaches"] if b["kind"] == "resolution"] == ["B"]
    assert result["resolution"]["by_priority"]["P1"]["met"] == 1


def test_reopened_incident_is_treated_as_open():
    reopened = make("R", "P1", created=at(23, 9), resolved=at(23, 10), status="In Progress", category="indeterminate")
    result = calculate_sla([reopened], WINDOW, CONFIG)
    assert result["resolution"]["by_priority"]["P1"]["breached"] == 1


def test_scope_excludes_problems_and_non_production_bugs_and_includes_all_priorities():
    issues = [make("P", issue_type="Problem"), make("B", issue_type="Bug"), make("PB", issue_type="Bug", labels=["production"])]
    result = calculate_sla(issues, WINDOW, CONFIG)
    assert sorted(result["response"]["by_priority"]) == ["P1", "P2", "P3", "P4"]
    assert {b["key"] for b in result["breaches"]} == {"PB"}


def test_inconsistent_data_is_reported_not_skipped_silently():
    bad = make("BAD", created=at(24, 9), resolved=at(23, 9), status="Resolved", category="done")
    assert calculate_sla([bad], WINDOW, CONFIG)["data_warnings"] == [{"key": "BAD", "reason": "resolved before created"}]


def test_mock_data_has_no_breaches_and_previous_window_shifts_seven_days():
    result = calculate_sla(load_mock_issues(), WINDOW, CONFIG)
    assert result["breaches"] == [] and result["at_risk"] == 0
    assert result["response"]["overall"]["met"] == 2 and result["resolution"]["overall"]["met"] == 1
    assert WINDOW.previous().start == at(16, 0)
