"""Configuration loading from environment variables (secrets) and optional .env file."""

import os
from dataclasses import dataclass
from pathlib import Path


class ConfigError(Exception):
    """Raised when required configuration is missing."""


@dataclass(frozen=True)
class JiraConfig:
    base_url: str
    email: str
    api_token: str = ""

    def __repr__(self) -> str:
        return f"JiraConfig(base_url={self.base_url!r}, email={self.email!r}, api_token='***')"


def _load_dotenv(path: Path) -> None:
    """Load KEY=VALUE lines into os.environ without overriding existing values."""
    if not path.is_file():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        os.environ.setdefault(key.strip(), value.strip().strip("\"'"))


def load_jira_config(env_file: Path | None = None) -> JiraConfig:
    _load_dotenv(env_file or Path(__file__).resolve().parent.parent / ".env")
    values = {name: os.environ.get(name, "").strip() for name in ("JIRA_BASE_URL", "JIRA_EMAIL", "JIRA_API_TOKEN")}
    missing = [name for name, value in values.items() if not value]
    if missing:
        raise ConfigError(
            "Missing required setting(s): " + ", ".join(missing) + ". Set them in the environment or in .env."
        )
    return JiraConfig(
        base_url=values["JIRA_BASE_URL"].rstrip("/"),
        email=values["JIRA_EMAIL"],
        api_token=values["JIRA_API_TOKEN"],
    )
