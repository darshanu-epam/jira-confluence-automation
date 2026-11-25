"""Collector: fetch issues from Jira (or mock data) and normalise them into models."""

import json
from pathlib import Path

from .jira_client import JiraClient
from .models import Issue, normalise_issue

MOCK_FILE = Path(__file__).resolve().parent.parent / "data" / "mock_issues.json"


def build_incident_jql(project_key: str, since: str) -> str:
    """JQL for incident-type issues created or resolved since the date (YYYY-MM-DD), plus all open ones."""
    return (
        f'project = "{project_key}" AND issuetype in (Incident, Bug) '
        f'AND (created >= "{since}" OR resolutiondate >= "{since}" OR statusCategory != Done) '
        "ORDER BY created ASC"
    )


def fetch_issues(client: JiraClient, project_key: str, since: str) -> list[Issue]:
    jql = build_incident_jql(project_key, since)
    return [normalise_issue(raw) for raw in client.search_issues(jql, expand_changelog=True)]


def load_mock_issues(path: Path = MOCK_FILE) -> list[Issue]:
    """Load recorded Jira search results for use without API access (--mock)."""
    raw_issues = json.loads(path.read_text(encoding="utf-8"))["issues"]
    return [normalise_issue(raw) for raw in raw_issues]
