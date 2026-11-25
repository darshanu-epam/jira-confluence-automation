# Project Tasks

## Phase 1: Setup
– [x] Create project repository
– [x] Configure .gitignore
– [x] Set up development environment


## Phase 2: Implementation
– [x] Create data fetching module
– [] Build report template
– [] Add formatting logic

## Progress Notes
_AI updates this section as work progresses_
- Set up development environment: created a Python virtual environment at `.venv` and verified it runs `hello.py` successfully. No external dependencies are needed yet (project only uses the standard library).
- Create data fetching module: added `project-jira-automation/status_report/` (`config.py` for `.env` secrets, `jira_client.py` with token pagination and 429/5xx retry, `models.py` normalising issues/changelog/priority, `collector.py` with JQL builder and `--mock` loader using `data/mock_issues.json`). Tests in `tests/test_data_fetching.py` (7 passing; run `..\.venv\Scripts\python -m pytest` from `project-jira-automation`). Installed `requests` and `pytest` in `.venv`; listed in `requirements.txt`. Not yet verified against a live Jira instance (no credentials). Sprint and Confluence/RAID fetching are not included yet.
- Set up JIRA board: not completed — this requires an actual Jira instance URL and credentials, which aren't available here. Provide access details or let me know if you'd like a documented setup guide instead.