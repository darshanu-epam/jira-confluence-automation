import json
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from status_report.collector import MOCK_FILE, fetch_issues, load_mock_issues  # noqa: E402
from status_report.config import ConfigError, JiraConfig, load_jira_config  # noqa: E402
from status_report.jira_client import JiraClient, JiraError  # noqa: E402

CONFIG = JiraConfig("https://example.atlassian.net", "me@example.com", "secret")


class FakeResponse:
    def __init__(self, status_code, payload=None, headers=None):
        self.status_code = status_code
        self._payload = payload or {}
        self.headers = headers or {}
        self.text = str(self._payload)

    @property
    def ok(self):
        return self.status_code < 400

    def json(self):
        return self._payload


class FakeSession:
    def __init__(self, responses):
        self.responses = list(responses)
        self.calls = []
        self.headers = {}
        self.auth = None

    def request(self, method, url, **kwargs):
        self.calls.append(dict(kwargs.get("json") or {}))
        return self.responses.pop(0)


def make_client(responses, **kwargs):
    return JiraClient(CONFIG, session=FakeSession(responses), backoff_seconds=0, **kwargs)


def test_search_follows_next_page_token():
    client = make_client([
        FakeResponse(200, {"issues": [{"key": "A"}], "nextPageToken": "t1"}),
        FakeResponse(200, {"issues": [{"key": "B"}], "isLast": True}),
    ])
    assert [i["key"] for i in client.search_issues("project = X")] == ["A", "B"]
    assert client._session.calls[1]["nextPageToken"] == "t1"


def test_retries_transient_errors_then_succeeds():
    client = make_client([FakeResponse(503), FakeResponse(429, headers={"Retry-After": "0"}),
                          FakeResponse(200, {"issues": [], "isLast": True})])
    assert list(client.search_issues("project = X")) == []


def test_gives_up_after_max_retries():
    client = make_client([FakeResponse(500)] * 3, max_retries=2)
    with pytest.raises(JiraError, match="HTTP 500"):
        list(client.search_issues("project = X"))


def test_auth_failure_is_actionable():
    client = make_client([FakeResponse(401)])
    with pytest.raises(JiraError, match="credentials"):
        list(client.search_issues("project = X"))


def test_mock_issues_are_normalised():
    first, second = load_mock_issues()
    assert (first.key, first.priority, first.status_category) == ("L3-101", "P1", "done")
    assert first.transitions[0].to_status == "In Progress"
    assert second.resolved is None and second.assignee is None and second.priority == "P3"


def test_fetch_issues_normalises_client_results():
    raw = json.loads(MOCK_FILE.read_text(encoding="utf-8"))["issues"]

    class StubClient:
        def search_issues(self, jql, **kwargs):
            assert kwargs["expand_changelog"] is True
            return iter(raw)

    assert [i.key for i in fetch_issues(StubClient(), "L3", "2026-11-16")] == ["L3-101", "L3-102"]


def test_missing_config_reports_names_and_hides_token(monkeypatch, tmp_path):
    for name in ("JIRA_BASE_URL", "JIRA_EMAIL", "JIRA_API_TOKEN"):
        monkeypatch.delenv(name, raising=False)
    with pytest.raises(ConfigError, match="JIRA_BASE_URL, JIRA_EMAIL, JIRA_API_TOKEN"):
        load_jira_config(tmp_path / ".env")
    assert "secret" not in repr(CONFIG)
