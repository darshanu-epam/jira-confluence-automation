"""Minimal Jira Cloud client: JQL search with token pagination and retry on transient errors."""

import time
from typing import Any, Iterator

import requests

from .config import JiraConfig

RETRY_STATUSES = {429, 500, 502, 503, 504}
DEFAULT_FIELDS = [
    "summary", "issuetype", "priority", "status", "created", "resolutiondate",
    "assignee", "labels", "environment",
]


class JiraError(Exception):
    """Raised when a Jira request fails with an actionable message."""


class JiraClient:
    def __init__(self, config: JiraConfig, session: requests.Session | None = None,
                 max_retries: int = 4, backoff_seconds: float = 1.0, timeout: float = 30.0):
        self._base_url = config.base_url
        self._session = session or requests.Session()
        self._session.auth = (config.email, config.api_token)
        self._session.headers.update({"Accept": "application/json"})
        self._max_retries = max_retries
        self._backoff = backoff_seconds
        self._timeout = timeout

    def _request(self, method: str, path: str, **kwargs: Any) -> dict[str, Any]:
        url = f"{self._base_url}{path}"
        for attempt in range(self._max_retries + 1):
            try:
                response = self._session.request(method, url, timeout=self._timeout, **kwargs)
            except requests.RequestException as exc:
                if attempt == self._max_retries:
                    raise JiraError(f"Could not reach Jira at {self._base_url}: {exc.__class__.__name__}") from exc
            else:
                if response.status_code not in RETRY_STATUSES:
                    return self._parse(response)
                if attempt == self._max_retries:
                    raise JiraError(f"Jira returned HTTP {response.status_code} after {attempt + 1} attempts ({path}).")
                retry_after = response.headers.get("Retry-After")
                if retry_after and retry_after.isdigit():
                    time.sleep(int(retry_after))
                    continue
            time.sleep(self._backoff * 2 ** attempt)
        raise JiraError("Unreachable")  # pragma: no cover

    @staticmethod
    def _parse(response: requests.Response) -> dict[str, Any]:
        if response.status_code in (401, 403):
            raise JiraError(f"Jira rejected the credentials (HTTP {response.status_code}). Check JIRA_EMAIL and JIRA_API_TOKEN.")
        if not response.ok:
            raise JiraError(f"Jira request failed: HTTP {response.status_code}: {response.text[:300]}")
        return response.json()

    def get(self, path: str, params: dict[str, Any] | None = None) -> dict[str, Any]:
        """GET a Jira REST path (for example an Agile API endpoint) and return the parsed JSON."""
        return self._request("GET", path, params=params)

    def search_issues(self, jql: str, fields: list[str] | None = None, expand_changelog: bool = False,
                      page_size: int = 100) -> Iterator[dict[str, Any]]:
        """Yield every issue matching the JQL, following nextPageToken pagination."""
        body: dict[str, Any] = {"jql": jql, "fields": fields or DEFAULT_FIELDS, "maxResults": page_size}
        if expand_changelog:
            body["expand"] = "changelog"
        while True:
            data = self._request("POST", "/rest/api/3/search/jql", json=body)
            yield from data.get("issues", [])
            token = data.get("nextPageToken")
            if not token or data.get("isLast", False):
                return
            body["nextPageToken"] = token
