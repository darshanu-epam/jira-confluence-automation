import importlib.util
import sys
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(ROOT / "project-jira-automation"))

from status_report.sla import IST  # noqa: E402
from status_report.sprint_metrics import calculate_sprint_metrics, elapsed_pct, pace  # noqa: E402
from status_report.sprint_metrics import SprintIssue  # noqa: E402

spec = importlib.util.spec_from_file_location("calculate_sprint_metrics", ROOT / "tools" / "calculate-sprint-metrics.py")
tool = importlib.util.module_from_spec(spec)
spec.loader.exec_module(tool)

START = datetime(2026, 11, 16, 9, 30, tzinfo=IST)
END = datetime(2026, 11, 27, 18, 0, tzinfo=IST)
AS_OF = datetime(2026, 11, 26, 18, 0, tzinfo=IST)


def test_mock_sprint_metrics():
    report = tool.build_report(tool.MockActiveSprintSource(tool.MOCK_FILE), 0, AS_OF, "customfield_10016", "Blocked", "mock")
    assert "| Planned (created by sprint start) | 29 | 4 | 78.4% |" in report
    assert "| Added mid-sprint | 8 | 3 | 21.6% |" in report
    assert "| Completed | 18 | 3 | 48.6% |" in report and "| Remaining | 19 | 4 | 51.4% |" in report
    assert "| Blocked | 13 | 1 | 35.1% |" in report
    assert "| Expected % (share of sprint time elapsed) | 91.2% |" in report
    assert "| Difference | -42.6 pts |" in report and "| Behind |" in report.split("Pace (tolerance")[1]
    assert "| L3-224 | Encryption integration | 13 | Blocked |" in report


def test_pace_boundaries_are_inclusive_on_track():
    assert pace(60.0, 50.0) == "On track" and pace(40.0, 50.0) == "On track"
    assert pace(60.1, 50.0) == "Ahead" and pace(39.9, 50.0) == "Behind"
    assert pace(None, 50.0) == "n/a"


def test_elapsed_pct_is_clipped():
    assert elapsed_pct(START, END, datetime(2026, 11, 1, tzinfo=IST)) == 0.0
    assert elapsed_pct(START, END, datetime(2026, 12, 1, tzinfo=IST)) == 100.0


def test_empty_sprint_has_no_percentages_and_blocked_done_issue_is_not_blocked():
    empty = calculate_sprint_metrics([], START, END, AS_OF)
    assert empty["completion_pct"] is None and empty["pace"] == "n/a" and empty["blocked_items"] == []
    done_blocked = SprintIssue("X-1", "s", 3.0, "Blocked", True, START)
    assert calculate_sprint_metrics([done_blocked], START, END, AS_OF)["blocked_items"] == []


def test_scope_added_only_when_created_after_start():
    at_start = SprintIssue("A", "s", 2.0, "To Do", False, START)
    after = SprintIssue("B", "s", 3.0, "To Do", False, datetime(2026, 11, 16, 9, 31, tzinfo=IST))
    scope = calculate_sprint_metrics([at_start, after], START, END, AS_OF)["scope"]
    assert scope["planned"]["points"] == 2 and scope["added"]["points"] == 3


def test_no_active_sprint_raises_clear_error():
    class Source:
        def active_sprint(self, board_id):
            return None

    try:
        tool.build_report(Source(), 5, AS_OF, "customfield_10016", "Blocked", "live")
    except tool.JiraError as exc:
        assert "No active sprint" in str(exc)
    else:
        raise AssertionError("expected JiraError")
