import importlib.util
import sys
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(ROOT / "project-jira-automation"))

from status_report.incident_metrics import calculate_incident_metrics, classify, status_at  # noqa: E402
from status_report.models import normalise_issue  # noqa: E402
from status_report.sla import IST, Window  # noqa: E402

spec = importlib.util.spec_from_file_location("calculate_incident_metrics", ROOT / "tools" / "calculate-incident-metrics.py")
tool = importlib.util.module_from_spec(spec)
spec.loader.exec_module(tool)

AS_OF = datetime(2026, 11, 26, 18, 0, tzinfo=IST)


def mock_issues():
    source = tool.MockSprintIncidentSource(tool.MOCK_FILE)
    return [normalise_issue(raw) for raw in source.issues(44)], source.active_sprint(0)


def counts(result, metric):
    return {col: result["metrics"][metric][col]["count"] for col in ("Production Defect", "Problem", "Total")}


def test_scope_is_production_bugs_and_problems_only():
    issues, _ = mock_issues()
    by_key = {i.key: classify(i) for i in issues}
    assert by_key["L3-301"] == "Production Defect" and by_key["L3-311"] == "Problem"
    assert by_key["L3-305"] is None and by_key["L3-314"] is None and by_key["L3-315"] is None


def test_metrics_for_mock_sprint():
    issues, sprint = mock_issues()
    result = calculate_incident_metrics(issues, tool.sprint_window(sprint, AS_OF))
    assert counts(result, "in_scope") == {"Production Defect": 4, "Problem": 3, "Total": 7}
    assert counts(result, "reported") == {"Production Defect": 2, "Problem": 2, "Total": 4}
    assert counts(result, "addressed") == {"Production Defect": 2, "Problem": 3, "Total": 5}
    assert counts(result, "fixed") == {"Production Defect": 2, "Problem": 1, "Total": 3}
    assert counts(result, "backlog_start") == {"Production Defect": 1, "Problem": 1, "Total": 2}
    assert counts(result, "backlog_end") == {"Production Defect": 2, "Problem": 2, "Total": 4}
    assert counts(result, "reopened") == {"Production Defect": 1, "Problem": 0, "Total": 1}
    assert result["metrics"]["fixed"]["Total"]["pct"] == 42.9


def test_status_at_and_empty_scope_percentages():
    issues, sprint = mock_issues()
    reopened = next(i for i in issues if i.key == "L3-302")
    assert status_at(reopened, datetime(2026, 11, 18, 15, 0, tzinfo=IST)) == "Resolved"
    assert status_at(reopened, AS_OF) == "In Progress"
    empty = calculate_incident_metrics([], tool.sprint_window(sprint, AS_OF))
    assert empty["metrics"]["reported"]["Total"] == {"count": 0, "pct": None}


def test_report_renders_counts_with_percentages():
    report = tool.build_report(tool.MockSprintIncidentSource(tool.MOCK_FILE), 0, AS_OF, "production", "mock")
    assert "| Fixed | 2 (50.0%) | 1 (33.3%) | 3 (42.9%) |" in report
    assert "Sprint 44 (active) | mock data" in report


def test_no_active_sprint_raises_clear_error():
    class Source:
        def active_sprint(self, board_id):
            return None

    try:
        tool.build_report(Source(), 5, AS_OF, "production", "live")
    except tool.JiraError as exc:
        assert "No active sprint" in str(exc)
    else:
        raise AssertionError("expected JiraError")
