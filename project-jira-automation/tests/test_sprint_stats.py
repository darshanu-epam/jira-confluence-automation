import importlib.util
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(ROOT / "project-jira-automation"))
spec = importlib.util.spec_from_file_location("retrieve_sprint_stats", ROOT / "tools" / "retrieve-sprint-stats.py")
sprint_stats = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sprint_stats)


class FakeClient:
    def __init__(self, responses):
        self.responses = list(responses)
        self.calls = []

    def get(self, path, params=None):
        self.calls.append((path, dict(params or {})))
        return self.responses.pop(0)


def test_selects_active_then_two_latest_closed():
    sprints = [
        {"id": 1, "state": "closed", "completeDate": "2026-09-01T00:00:00.000Z"},
        {"id": 3, "state": "closed", "completeDate": "2026-11-01T00:00:00.000Z"},
        {"id": 2, "state": "closed", "completeDate": "2026-10-01T00:00:00.000Z"},
        {"id": 4, "state": "active", "startDate": "2026-11-02T00:00:00.000Z"},
    ]
    assert [s["id"] for s in sprint_stats.select_sprints(sprints)] == [4, 3, 2]


def test_sprint_listing_and_issues_follow_pagination():
    client = FakeClient([
        {"values": [{"id": 1}], "isLast": False},
        {"values": [{"id": 2}], "isLast": True},
        {"issues": [{"key": "A"}], "total": 2},
        {"issues": [{"key": "B"}], "total": 2},
    ])
    source = sprint_stats.JiraSprintSource(client, "customfield_10016")
    assert [s["id"] for s in source.list_sprints(7)] == [1, 2]
    assert [i["key"] for i in source.list_issues(2)] == ["A", "B"]
    assert client.calls[1][1]["startAt"] == 1 and client.calls[3][1]["startAt"] == 1


def test_mock_report_has_three_sprint_tables_with_fallbacks():
    report = sprint_stats.build_report(sprint_stats.MockSprintSource(sprint_stats.MOCK_FILE), 0, "customfield_10016")
    assert report.count("| Key | Summary | Story Points | Status | Proposed End | Assignee |") == 3
    assert "## Sprint 44 (active)" in report and "Sprint 41" not in report
    assert "| L3-224 | Encryption integration | 13 | Blocked | 2026-11-26 | Unassigned |" in report
    assert "2026-11-27 (sprint end)" in report and "handling" in report and "\\|" in report
    assert "Total: 3 issues, 13 story points, 1 unestimated" in report


def test_no_active_sprint_is_stated():
    class Source:
        def list_sprints(self, board_id):
            return iter([{"id": 9, "name": "Sprint 9", "state": "closed", "completeDate": "2026-10-01T00:00:00.000Z"}])

        def list_issues(self, sprint_id):
            return iter([])

    report = sprint_stats.build_report(Source(), 1, "customfield_10016")
    assert report.startswith("No active sprint.") and "No issues in this sprint" in report
